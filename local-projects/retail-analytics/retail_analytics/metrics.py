"""基于干净订单计算经营指标：净收入、毛利、周度趋势、地区渠道与商品排行。

口径（与报告中的定义保持一致）：
- paid（已支付）：计入收入、销量与毛利；
- refunded（已退款）：按成交金额与成本冲减收入和毛利，并计入退款金额；
- cancelled（已取消）：不产生任何收入、销量或毛利，只保留订单计数；
- 净收入 = 已支付金额 - 已退款金额；
- 成交额（gross revenue）= 已支付金额 + 已退款金额，即曾经成交的金额；
- 客单价 AOV = 成交额 / 成交订单数（paid + refunded）；
- 退款率 = 已退款金额 / 成交额；
- 净毛利率 = 净毛利 / 净收入。

所有金额以整数“分”存储与聚合，避免浮点累计误差；只有比率使用浮点数并四舍五入到 4 位。
"""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Any

import pandas as pd

SALE_STATUSES = ("paid", "refunded")


def round_half_up_int(value: Decimal) -> int:
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def round_half_up_ratio(numerator: int, denominator: int, places: int = 4) -> float:
    """把整数分子/分母的比率用 Decimal 四舍五入到 places 位；分母为 0 返回 0.0。"""
    if denominator == 0:
        return 0.0
    quantum = Decimal(1).scaleb(-places)
    value = (Decimal(int(numerator)) / Decimal(int(denominator))).quantize(
        quantum, rounding=ROUND_HALF_UP
    )
    return float(value)


def enrich_orders(orders: pd.DataFrame, products: pd.DataFrame) -> pd.DataFrame:
    """把订单与商品目录连接，校验 sku 全部命中且商品主键唯一。"""
    catalog = products[["sku", "product_name", "category", "unit_cost_cents"]].copy()
    if catalog["sku"].duplicated().any():
        raise ValueError("商品目录 sku 不唯一，无法按 many_to_one 连接")
    merged = orders.merge(catalog, on="sku", how="left", validate="many_to_one")
    unmatched = merged.loc[merged["product_name"].isna(), "sku"]
    if len(unmatched) > 0:
        raise ValueError(f"订单引用了商品目录中不存在的 sku：{', '.join(sorted(unmatched.unique()))}")

    merged["order_date"] = pd.to_datetime(merged["order_date"])
    sign = merged["status"].map({"paid": 1, "refunded": -1, "cancelled": 0}).fillna(0).astype("int64")
    is_sale = merged["status"].isin(SALE_STATUSES)
    merged["is_sale"] = is_sale
    merged["sign"] = sign
    merged["gross_amount_cents"] = (merged["unit_price_cents"] * merged["quantity"]).astype("int64")
    merged["cost_cents"] = (merged["unit_cost_cents"] * merged["quantity"]).astype("int64")
    merged["gross_profit_cents"] = merged["gross_amount_cents"] - merged["cost_cents"]
    merged["sale_amount_cents"] = merged["gross_amount_cents"].where(is_sale, 0).astype("int64")
    merged["sale_profit_cents"] = merged["gross_profit_cents"].where(is_sale, 0).astype("int64")
    merged["net_revenue_cents"] = (merged["gross_amount_cents"] * sign).astype("int64")
    merged["net_profit_cents"] = (merged["gross_profit_cents"] * sign).astype("int64")
    merged["net_units"] = (merged["quantity"] * sign).astype("int64")
    merged["week_start"] = (
        merged["order_date"].dt.normalize()
        - pd.to_timedelta(merged["order_date"].dt.day_of_week, unit="D")
    )
    return merged


def compute_kpis(enriched: pd.DataFrame) -> dict[str, Any]:
    """计算整体经营 KPI，返回可 JSON 序列化的字典。"""
    status = enriched["status"]
    paid_mask = status == "paid"
    refunded_mask = status == "refunded"
    cancelled_mask = status == "cancelled"

    paid_orders = int(paid_mask.sum())
    refunded_orders = int(refunded_mask.sum())
    cancelled_orders = int(cancelled_mask.sum())
    sale_orders = paid_orders + refunded_orders

    paid_revenue_cents = int(enriched.loc[paid_mask, "gross_amount_cents"].sum())
    refunded_amount_cents = int(enriched.loc[refunded_mask, "gross_amount_cents"].sum())
    gross_revenue_cents = paid_revenue_cents + refunded_amount_cents
    net_revenue_cents = paid_revenue_cents - refunded_amount_cents

    gross_profit_cents = int(enriched["sale_profit_cents"].sum())
    net_profit_cents = int(enriched["net_profit_cents"].sum())

    gross_units = int(enriched.loc[enriched["is_sale"], "quantity"].sum())
    net_units = int(enriched["net_units"].sum())

    aov_cents = (
        round_half_up_int(Decimal(gross_revenue_cents) / Decimal(sale_orders)) if sale_orders else 0
    )
    refund_rate = round_half_up_ratio(refunded_amount_cents, gross_revenue_cents)
    net_margin = round_half_up_ratio(net_profit_cents, net_revenue_cents)

    return {
        "valid_orders": int(len(enriched)),
        "paid_orders": paid_orders,
        "refunded_orders": refunded_orders,
        "cancelled_orders": cancelled_orders,
        "gross_units": gross_units,
        "net_units": net_units,
        "paid_revenue_cents": paid_revenue_cents,
        "refunded_amount_cents": refunded_amount_cents,
        "gross_revenue_cents": gross_revenue_cents,
        "net_revenue_cents": net_revenue_cents,
        "gross_profit_cents": gross_profit_cents,
        "net_profit_cents": net_profit_cents,
        "aov_cents": aov_cents,
        "refund_rate": refund_rate,
        "net_margin": net_margin,
    }


def category_performance(enriched: pd.DataFrame) -> pd.DataFrame:
    """按品类汇总净收入、毛利、销量与退款金额，按净收入降序。"""
    grouped = (
        enriched.groupby("category", as_index=False, sort=True)
        .agg(
            orders=("order_id", "size"),
            sale_orders=("is_sale", "sum"),
            net_units=("net_units", "sum"),
            gross_revenue_cents=("sale_amount_cents", "sum"),
            net_revenue_cents=("net_revenue_cents", "sum"),
            gross_profit_cents=("sale_profit_cents", "sum"),
            net_profit_cents=("net_profit_cents", "sum"),
        )
    )
    refunded = (
        enriched.loc[enriched["status"] == "refunded"]
        .groupby("category")["sale_amount_cents"]
        .sum()
    )
    gross_units = (
        enriched.loc[enriched["is_sale"]].groupby("category")["quantity"].sum().astype("int64")
    )
    grouped["gross_units"] = grouped["category"].map(gross_units).fillna(0).astype("int64")
    grouped["refunded_amount_cents"] = (
        grouped["category"].map(refunded).fillna(0).astype("int64")
    )
    grouped["sale_orders"] = grouped["sale_orders"].astype("int64")
    grouped["net_margin"] = pd.Series(
        [
            round_half_up_ratio(int(profit), int(revenue))
            for profit, revenue in zip(
                grouped["net_profit_cents"], grouped["net_revenue_cents"], strict=True
            )
        ],
        index=grouped.index,
        dtype="float64",
    )
    grouped = grouped.sort_values(
        ["net_revenue_cents", "category"], ascending=[False, True], kind="mergesort"
    ).reset_index(drop=True)
    return grouped[
        [
            "category",
            "orders",
            "sale_orders",
            "gross_units",
            "net_units",
            "gross_revenue_cents",
            "refunded_amount_cents",
            "net_revenue_cents",
            "gross_profit_cents",
            "net_profit_cents",
            "net_margin",
        ]
    ]


def weekly_trend(enriched: pd.DataFrame) -> pd.DataFrame:
    """按自然周（周一至周日）汇总，补齐空周并计算 4 周滚动平均净收入。"""
    columns = [
        "week_start",
        "paid_orders",
        "refunded_orders",
        "cancelled_orders",
        "net_units",
        "net_revenue_cents",
        "net_profit_cents",
        "rolling_4w_revenue_cents",
    ]
    if enriched.empty:
        return pd.DataFrame(columns=columns)

    grouped = (
        enriched.groupby("week_start", as_index=False, sort=True)
        .agg(
            paid_orders=("status", lambda values: int((values == "paid").sum())),
            refunded_orders=("status", lambda values: int((values == "refunded").sum())),
            cancelled_orders=("status", lambda values: int((values == "cancelled").sum())),
            net_units=("net_units", "sum"),
            net_revenue_cents=("net_revenue_cents", "sum"),
            net_profit_cents=("net_profit_cents", "sum"),
        )
    )
    first_week = enriched["week_start"].min()
    last_week = enriched["week_start"].max()
    all_weeks = pd.DataFrame({"week_start": pd.date_range(first_week, last_week, freq="7D")})
    weekly = all_weeks.merge(grouped, on="week_start", how="left", validate="one_to_one")
    fill_zero = [
        "paid_orders",
        "refunded_orders",
        "cancelled_orders",
        "net_units",
        "net_revenue_cents",
        "net_profit_cents",
    ]
    weekly[fill_zero] = weekly[fill_zero].fillna(0).astype("int64")

    rolling_values: list[int] = []
    revenues = weekly["net_revenue_cents"].astype("int64").tolist()
    for index in range(len(revenues)):
        window = revenues[max(0, index - 3) : index + 1]
        average = Decimal(sum(window)) / Decimal(len(window))
        rolling_values.append(round_half_up_int(average))
    weekly["rolling_4w_revenue_cents"] = rolling_values
    return weekly[columns]


def region_channel_performance(enriched: pd.DataFrame) -> pd.DataFrame:
    """按地区 × 渠道汇总净收入、净销量与成交订单数。"""
    grouped = (
        enriched.groupby(["region", "channel"], as_index=False, sort=True)
        .agg(
            sale_orders=("is_sale", lambda values: int(values.sum())),
            net_units=("net_units", "sum"),
            net_revenue_cents=("net_revenue_cents", "sum"),
            net_profit_cents=("net_profit_cents", "sum"),
        )
        .sort_values(["region", "channel"], kind="mergesort")
        .reset_index(drop=True)
    )
    return grouped


def region_channel_matrix(enriched: pd.DataFrame) -> pd.DataFrame:
    """地区为行、渠道为列的净收入（分）透视表，缺失组合填 0。"""
    matrix = (
        enriched.pivot_table(
            index="region",
            columns="channel",
            values="net_revenue_cents",
            aggfunc="sum",
            fill_value=0,
            margins=True,
            margins_name="合计",
        )
        .round(0)
        .astype("int64")
    )
    matrix.index.name = "region"
    matrix.columns.name = "channel"
    return matrix


def top_products(enriched: pd.DataFrame, limit: int = 5) -> pd.DataFrame:
    """按净收入排序的商品排行，并列时按 sku 升序保证输出稳定。"""
    grouped = (
        enriched.groupby(["sku", "product_name", "category"], as_index=False, sort=True)
        .agg(
            sale_orders=("is_sale", lambda values: int(values.sum())),
            net_units=("net_units", "sum"),
            net_revenue_cents=("net_revenue_cents", "sum"),
            net_profit_cents=("net_profit_cents", "sum"),
        )
        .sort_values(
            ["net_revenue_cents", "sku"], ascending=[False, True], kind="mergesort"
        )
        .head(limit)
        .reset_index(drop=True)
    )
    grouped["net_margin"] = pd.Series(
        [
            round_half_up_ratio(int(profit), int(revenue))
            for profit, revenue in zip(
                grouped["net_profit_cents"], grouped["net_revenue_cents"], strict=True
            )
        ],
        index=grouped.index,
        dtype="float64",
    )
    return grouped[
        [
            "sku",
            "product_name",
            "category",
            "sale_orders",
            "net_units",
            "net_revenue_cents",
            "net_profit_cents",
            "net_margin",
        ]
    ]
