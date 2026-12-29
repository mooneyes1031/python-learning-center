"""读取商品目录与原始订单，并把脏订单清洗成可分析的明细表。

设计原则：
- 原始文件只读，所有修正都发生在内存副本里；
- 坏行不拖垮整批：每条被拒绝的记录只记录第一个拒绝原因，并保留源文件行号；
- 金额一律转换为整数“分”，后续聚合不依赖浮点误差；
- 同一订单号出现多次时，保留 updated_at 最新的一条（时间相同则保留文件中靠后的一条）。
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from typing import Any

import pandas as pd

ORDER_COLUMNS = [
    "order_id",
    "order_date",
    "sku",
    "quantity",
    "unit_price",
    "region",
    "channel",
    "status",
    "updated_at",
]
PRODUCT_COLUMNS = ["sku", "product_name", "category", "unit_cost", "list_price"]

ORDER_ID_PATTERN = re.compile(r"^ORD-\d{5}$")
QUANTITY_PATTERN = re.compile(r"^[0-9]+$")
PRICE_PATTERN = re.compile(r"^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$")
DATE_PATTERNS = (
    (re.compile(r"^\d{4}-\d{2}-\d{2}$"), "%Y-%m-%d"),
    (re.compile(r"^\d{4}/\d{2}/\d{2}$"), "%Y/%m/%d"),
)
UPDATED_AT_PATTERN = re.compile(
    r"^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$"
)
MAX_PRICE_YUAN = Decimal("100000000")

STATUS_ALIASES = {
    "paid": "paid",
    "refunded": "refunded",
    "refund": "refunded",
    "cancelled": "cancelled",
    "canceled": "cancelled",
}

MISSING_LABEL = "未知"

CLEAN_ORDER_COLUMNS = [
    "source_row",
    "order_id",
    "order_date",
    "updated_at",
    "sku",
    "quantity",
    "unit_price_cents",
    "unit_price",
    "region",
    "channel",
    "status",
]


@dataclass
class CleaningResult:
    """清洗结果：干净订单、拒绝明细、商品目录与可写入 JSON 的质量统计。"""

    orders: pd.DataFrame
    rejected: pd.DataFrame
    products: pd.DataFrame
    stats: dict[str, Any]


def parse_price_cents(raw: object) -> int:
    """把 "¥1,234.50"、"129" 等价格文本解析成整数分，非法输入抛 ValueError。

    只接受普通十进制写法：千分位必须是每三位一组，最多两位小数；
    科学计数法、负数和三位以上小数一律拒绝，避免脏输入被悄悄接受。
    """
    if raw is None:
        raise ValueError("价格为空")
    text = str(raw).strip()
    for symbol in ("¥", "￥", "$"):
        text = text.replace(symbol, "")
    text = text.strip()
    if not text:
        raise ValueError("价格为空")
    if not PRICE_PATTERN.fullmatch(text):
        raise ValueError(f"无法解析价格：{raw!r}")
    try:
        value = Decimal(text.replace(",", ""))
    except InvalidOperation as exc:  # pragma: no cover - 正则已挡住非法字符
        raise ValueError(f"无法解析价格：{raw!r}") from exc
    if value < 0 or value >= MAX_PRICE_YUAN:
        raise ValueError(f"价格超出允许范围：{raw!r}")
    return int((value * 100).to_integral_value(rounding=ROUND_HALF_UP))


def parse_quantity(raw: object) -> int | None:
    """数量必须是纯数字字符串且大于 0，否则返回 None。"""
    text = str(raw).strip()
    if not QUANTITY_PATTERN.fullmatch(text):
        return None
    value = int(text)
    return value if value > 0 else None


def parse_order_date(raw: object) -> date | None:
    """只接受零填充的 YYYY-MM-DD 与 YYYY/MM/DD 两种日期格式，非法日期返回 None。"""
    text = str(raw).strip()
    for pattern, date_format in DATE_PATTERNS:
        if not pattern.fullmatch(text):
            continue
        try:
            return datetime.strptime(text, date_format).date()
        except ValueError:
            return None
    return None


def _parse_price_or_none(raw: object) -> int | None:
    try:
        return parse_price_cents(raw)
    except ValueError:
        return None


def read_products(path: Path) -> pd.DataFrame:
    """读取商品目录并校验主键、价格与必填列。"""
    frame = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8")
    missing = [column for column in PRODUCT_COLUMNS if column not in frame.columns]
    if missing:
        raise ValueError(f"商品目录缺少列：{', '.join(missing)}")
    frame = frame[PRODUCT_COLUMNS].copy()
    for column in PRODUCT_COLUMNS:
        frame[column] = frame[column].astype(str).str.strip()
    frame["sku"] = frame["sku"].str.upper()
    if (frame["sku"] == "").any():
        raise ValueError("商品目录存在空 sku")
    if frame["sku"].duplicated().any():
        duplicated = sorted(frame.loc[frame["sku"].duplicated(), "sku"].unique())
        raise ValueError(f"商品目录 sku 重复：{', '.join(duplicated)}")
    for column in ("product_name", "category"):
        if (frame[column] == "").any():
            raise ValueError(f"商品目录存在空 {column}")

    cost_cents: list[int] = []
    price_cents: list[int] = []
    for sku, cost, price in zip(frame["sku"], frame["unit_cost"], frame["list_price"], strict=True):
        try:
            cost_cents.append(parse_price_cents(cost))
            price_cents.append(parse_price_cents(price))
        except ValueError as exc:
            raise ValueError(f"商品 {sku} 价格非法：{exc}") from exc
    frame["unit_cost_cents"] = cost_cents
    frame["list_price_cents"] = price_cents
    frame["unit_cost"] = (frame["unit_cost_cents"] / 100).round(2)
    frame["list_price"] = (frame["list_price_cents"] / 100).round(2)
    return frame.sort_values("sku").reset_index(drop=True)


def read_orders_raw(path: Path) -> pd.DataFrame:
    """按字符串读取原始订单，避免 pandas 自动把脏值转成 NaN 或丢失前导零。"""
    frame = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8")
    missing = [column for column in ORDER_COLUMNS if column not in frame.columns]
    if missing:
        raise ValueError(f"订单文件缺少列：{', '.join(missing)}")
    frame = frame[ORDER_COLUMNS].copy()
    # CSV 第 1 行是表头，因此第一条数据对应源文件第 2 行。
    frame.insert(0, "source_row", range(2, len(frame) + 2))
    return frame


def clean_orders(raw: pd.DataFrame, products: pd.DataFrame) -> CleaningResult:
    """清洗原始订单：规范化字段、拒绝坏行、按 updated_at 去重。"""
    missing = [column for column in ORDER_COLUMNS if column not in raw.columns]
    if missing:
        raise ValueError(f"原始订单缺少列：{', '.join(missing)}")

    original = raw.copy()
    if "source_row" not in original.columns:
        original.insert(0, "source_row", range(2, len(original) + 2))
    work = original.copy()
    reason = pd.Series("", index=work.index, dtype="object")

    def mark(mask: pd.Series, code: str) -> None:
        nonlocal reason
        reason = reason.mask((reason == "") & mask.fillna(False), code)

    work["order_id"] = work["order_id"].astype(str).str.strip().str.upper()
    mark(~work["order_id"].str.fullmatch(ORDER_ID_PATTERN.pattern), "invalid_order_id")

    parsed_dates = work["order_date"].astype(str).str.strip().map(parse_order_date)
    mark(parsed_dates.isna(), "invalid_order_date")
    work["order_date"] = pd.to_datetime(parsed_dates, errors="coerce")

    updated_text = work["updated_at"].astype(str).str.strip()
    updated_well_formed = updated_text.str.fullmatch(UPDATED_AT_PATTERN.pattern).fillna(False)
    work["updated_at"] = pd.to_datetime(
        updated_text.where(updated_well_formed),
        format="%Y-%m-%dT%H:%M:%S",
        errors="coerce",
    )
    mark(work["updated_at"].isna(), "invalid_updated_at")

    work["sku"] = work["sku"].astype(str).str.strip().str.upper()
    mark(work["sku"] == "", "missing_sku")
    valid_skus = set(products["sku"].astype(str))
    mark(~work["sku"].isin(valid_skus), "unknown_sku")

    parsed_quantities = work["quantity"].astype(str).str.strip().map(parse_quantity)
    mark(parsed_quantities.isna(), "invalid_quantity")
    work["quantity"] = parsed_quantities

    parsed_prices = work["unit_price"].astype(str).map(_parse_price_or_none)
    mark(parsed_prices.isna(), "invalid_unit_price")
    work["unit_price_cents"] = parsed_prices

    mapped_status = work["status"].astype(str).str.strip().str.lower().map(STATUS_ALIASES)
    mark(mapped_status.isna(), "invalid_status")
    work["status"] = mapped_status

    region_text = work["region"].astype(str).str.strip()
    channel_text = work["channel"].astype(str).str.strip().str.lower()
    region_missing = region_text == ""
    channel_missing = channel_text == ""
    work["region"] = region_text.mask(region_missing, MISSING_LABEL)
    work["channel"] = channel_text.mask(channel_missing, MISSING_LABEL)
    work["_region_missing"] = region_missing
    work["_channel_missing"] = channel_missing

    invalid_mask = reason != ""
    rejected = original.loc[invalid_mask].copy()
    rejected["reason"] = reason.loc[invalid_mask].to_numpy()
    rejected = rejected.sort_values("source_row", kind="mergesort").reset_index(drop=True)

    clean = work.loc[~invalid_mask].copy()
    if clean.empty:
        empty = pd.DataFrame(columns=CLEAN_ORDER_COLUMNS)
        stats = {
            "raw_rows": int(len(raw)),
            "rejected_rows": int(len(rejected)),
            "duplicate_rows_removed": 0,
            "valid_orders": 0,
            "date_min": None,
            "date_max": None,
            "imputed_region": 0,
            "imputed_channel": 0,
            "rejected_by_reason": {},
        }
        return CleaningResult(empty, rejected, products.copy(), stats)

    clean["quantity"] = clean["quantity"].astype("int64")
    clean["unit_price_cents"] = clean["unit_price_cents"].astype("int64")
    clean["unit_price"] = (clean["unit_price_cents"] / 100).round(2)

    # 同一订单号：updated_at 最新的胜出；时间相同则源文件中靠后的行胜出。
    clean = clean.sort_values(["updated_at", "source_row"], kind="mergesort")
    before_dedupe = len(clean)
    clean = clean.drop_duplicates(subset=["order_id"], keep="last")
    duplicates_removed = before_dedupe - len(clean)

    imputed_region = int(clean["_region_missing"].sum())
    imputed_channel = int(clean["_channel_missing"].sum())
    clean = clean.drop(columns=["_region_missing", "_channel_missing"])
    clean = clean.sort_values(["order_date", "order_id"], kind="mergesort").reset_index(drop=True)
    clean = clean[CLEAN_ORDER_COLUMNS]

    rejected_counts = {
        str(key): int(value)
        for key, value in rejected["reason"].value_counts().sort_index().items()
    }
    stats = {
        "raw_rows": int(len(raw)),
        "rejected_rows": int(len(rejected)),
        "duplicate_rows_removed": int(duplicates_removed),
        "valid_orders": int(len(clean)),
        "date_min": clean["order_date"].min().date().isoformat(),
        "date_max": clean["order_date"].max().date().isoformat(),
        "imputed_region": imputed_region,
        "imputed_channel": imputed_channel,
        "rejected_by_reason": rejected_counts,
    }
    return CleaningResult(clean, rejected, products.copy(), stats)
