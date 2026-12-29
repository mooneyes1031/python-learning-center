"""把 KPI、品类、周度、地区渠道、商品排行与数据质量渲染成中文 Markdown 报告。"""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Any

import pandas as pd

REASON_LABELS = {
    "invalid_order_id": "订单号格式非法",
    "invalid_order_date": "日期非法",
    "invalid_updated_at": "更新时间非法",
    "missing_sku": "缺少 SKU",
    "unknown_sku": "SKU 不在商品目录",
    "invalid_quantity": "数量非法",
    "invalid_unit_price": "单价非法",
    "invalid_status": "状态非法",
}

REGION_ORDER = ["华东", "华南", "华北", "西南", "未知"]
CHANNEL_ORDER = ["online", "offline", "partner", "未知"]


def format_yuan(cents: int) -> str:
    value = Decimal(abs(int(cents))) / Decimal(100)
    sign = "-" if int(cents) < 0 else ""
    return f"{sign}¥{value:,.2f}"


def format_percent(ratio: float | Decimal, digits: int = 1) -> str:
    quantum = Decimal(1).scaleb(-digits)
    value = (Decimal(str(ratio)) * Decimal(100)).quantize(quantum, rounding=ROUND_HALF_UP)
    return f"{value:.{digits}f}%"


def _ordered_labels(present: list[str], preferred: list[str]) -> list[str]:
    ordered = [label for label in preferred if label in present]
    extras = sorted(label for label in present if label not in preferred)
    return ordered + extras


def _round_half_up_cents(value: Decimal) -> int:
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def _trend_sentence(weekly: pd.DataFrame) -> str:
    revenues = [int(value) for value in weekly["net_revenue_cents"].tolist()]
    if not revenues:
        return "没有可比较的周度数据。"
    if len(revenues) >= 8:
        rolling = weekly.get("rolling_4w_revenue_cents")
        if rolling is not None and len(rolling) == len(revenues):
            first_cents = int(rolling.iloc[3])
            last_cents = int(rolling.iloc[-1])
        else:
            first_cents = _round_half_up_cents(Decimal(sum(revenues[:4])) / Decimal(4))
            last_cents = _round_half_up_cents(Decimal(sum(revenues[-4:])) / Decimal(4))
        label = "后 4 周较前 4 周的周均净收入"
    elif len(revenues) >= 2:
        first_cents = revenues[0]
        last_cents = revenues[-1]
        label = "最后一周较首周的净收入"
    else:
        return f"仅有一周数据，净收入为 {format_yuan(revenues[0])}。"
    if first_cents == 0:
        return f"{label}无法计算百分比（基期为 0），从 {format_yuan(first_cents)} 变为 {format_yuan(last_cents)}。"
    change = (
        (Decimal(last_cents) - Decimal(first_cents))
        / Decimal(first_cents)
        * Decimal(100)
    ).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    sign = "+" if change >= 0 else ""
    return (
        f"{label}从 {format_yuan(first_cents)} 变为 {format_yuan(last_cents)}，"
        f"变化 {sign}{change}%。"
    )


def _markdown_table(headers: list[str], rows: list[list[str]], align: list[str] | None = None) -> list[str]:
    if align is None:
        align = ["---"] * len(headers)
    lines = [
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join(align) + " |",
    ]
    lines.extend("| " + " | ".join(row) + " |" for row in rows)
    return lines


def render_report(
    *,
    kpis: dict[str, Any],
    cleaning_stats: dict[str, Any],
    categories: pd.DataFrame,
    weekly: pd.DataFrame,
    region_matrix: pd.DataFrame,
    top_products: pd.DataFrame,
    verification: dict[str, Any],
    quality_checks: dict[str, bool],
    top_n: int = 5,
) -> str:
    lines: list[str] = []
    add = lines.append

    date_min = cleaning_stats.get("date_min") or "—"
    date_max = cleaning_stats.get("date_max") or "—"
    weeks = int(len(weekly))
    add("# RetailPulse 零售经营分析报告")
    add("")
    add(
        f"> 数据区间：{date_min} 至 {date_max}（{weeks} 个自然周） · "
        f"有效订单 {kpis['valid_orders']} 笔 · 金额单位：人民币元"
    )
    add(">")
    add(
        "> 本报告由 `python -m retail_analytics run` 自动生成；重复运行产物一致，"
        "输入文件指纹与全部校验结果见 `quality_report.json`。"
    )
    add("")

    # 1. 核心结论
    top_category = categories.iloc[0]
    top_share = (
        top_category["net_revenue_cents"] / kpis["net_revenue_cents"]
        if kpis["net_revenue_cents"]
        else 0.0
    )
    region_totals = region_matrix.drop(index="合计", errors="ignore").drop(columns="合计", errors="ignore")
    top_region = str(region_totals.sum(axis=1).idxmax()) if not region_totals.empty else "—"
    top_channel = str(region_totals.sum(axis=0).idxmax()) if not region_totals.empty else "—"
    top_product = top_products.iloc[0] if not top_products.empty else None
    top_product_text = (
        f"{top_product['product_name']}（{top_product['sku']}，净收入 {format_yuan(int(top_product['net_revenue_cents']))}）"
        if top_product is not None
        else "—"
    )
    checks_passed = sum(1 for value in quality_checks.values() if value)
    checks_total = len(quality_checks)
    rejected_total = int(cleaning_stats["rejected_rows"])

    add("## 1. 核心结论")
    add("")
    add(
        f"- **净收入与利润**：成交额 {format_yuan(kpis['gross_revenue_cents'])}，退款冲减 "
        f"{format_yuan(kpis['refunded_amount_cents'])}，净收入 {format_yuan(kpis['net_revenue_cents'])}；"
        f"净毛利 {format_yuan(kpis['net_profit_cents'])}，净毛利率 {format_percent(kpis['net_margin'])}。"
    )
    add(f"- **周度趋势**：{_trend_sentence(weekly)}")
    add(
        f"- **品类结构**：{top_category['category']} 净收入最高，为 "
        f"{format_yuan(int(top_category['net_revenue_cents']))}，占整体净收入 "
        f"{format_percent(top_share)}；净毛利率 {format_percent(float(top_category['net_margin']))}。"
    )
    add(f"- **商品与渠道**：净收入最高的商品是 {top_product_text}；{top_region} 是净收入最高的地区，{top_channel} 是贡献最大的渠道。")
    add(
        f"- **数据质量**：原始 {cleaning_stats['raw_rows']} 行，清洗后 {kpis['valid_orders']} 笔有效订单；"
        f"拒绝 {rejected_total} 行，移除重复订单 {cleaning_stats['duplicate_rows_removed']} 行；"
        f"缺失地区、渠道分别填充 {cleaning_stats['imputed_region']}、{cleaning_stats['imputed_channel']} 行；"
        f"自动校验 {checks_passed}/{checks_total} 项通过，DuckDB 复算{'一致' if verification['matched'] else '不一致'}。"
    )
    add("")

    # 2. 口径
    add("## 2. 指标口径")
    add("")
    add("- **订单状态**：`paid` 计入收入、销量与毛利；`refunded` 按原成交金额与成本冲减；`cancelled` 不产生收入、销量或毛利。")
    add("- **净收入** = 已支付金额 − 已退款金额；**成交额** = 已支付金额 + 已退款金额（曾经成交的金额）。")
    add("- **客单价 AOV** = 成交额 ÷ 成交订单数（`paid` + `refunded`），四舍五入到分。")
    add("- **退款率** = 已退款金额 ÷ 成交额；**净毛利率** = 净毛利 ÷ 净收入，保留 4 位小数参与计算、展示为 1 位小数百分比。")
    add("- **自然周**：周一至周日；滚动均值是截至当周（含）最近 4 个自然周净收入的算术平均，不足 4 周按实际周数计算。")
    add("- **缺失维度**：地区或渠道为空时填充为“未知”，不丢弃订单，保证金额守恒。")
    add("")

    # 3. KPI
    add("## 3. 整体经营 KPI")
    add("")
    kpi_rows = [
        ["有效订单", f"{kpis['valid_orders']} 笔", "清洗与去重后的订单行数"],
        ["已支付 / 已退款 / 已取消", f"{kpis['paid_orders']} / {kpis['refunded_orders']} / {kpis['cancelled_orders']} 笔", "按最终状态统计"],
        ["成交额", format_yuan(kpis["gross_revenue_cents"]), "已支付金额 + 已退款金额"],
        ["退款冲减", format_yuan(kpis["refunded_amount_cents"]), "已退款订单的原成交金额"],
        ["净收入", format_yuan(kpis["net_revenue_cents"]), "已支付金额 − 已退款金额"],
        ["净毛利", format_yuan(kpis["net_profit_cents"]), "净收入 − 对应商品成本"],
        ["净毛利率", format_percent(kpis["net_margin"]), "净毛利 ÷ 净收入"],
        ["客单价 AOV", format_yuan(kpis["aov_cents"]), "成交额 ÷ 成交订单数"],
        ["金额退款率", format_percent(kpis["refund_rate"]), "已退款金额 ÷ 成交额"],
        ["成交销量 / 净销量", f"{kpis['gross_units']} / {kpis['net_units']} 件", "成交销量含后续退款，净销量已冲减退款"],
    ]
    lines.extend(_markdown_table(["指标", "数值", "口径"], kpi_rows, ["---", "---:", "---"]))
    add("")

    # 4. 品类
    add("## 4. 品类表现")
    add("")
    category_rows = []
    for row in categories.itertuples(index=False):
        category_rows.append(
            [
                str(row.category),
                format_yuan(int(row.gross_revenue_cents)),
                format_yuan(int(row.refunded_amount_cents)),
                format_yuan(int(row.net_revenue_cents)),
                format_yuan(int(row.net_profit_cents)),
                format_percent(float(row.net_margin)),
                str(int(row.net_units)),
                str(int(row.sale_orders)),
            ]
        )
    lines.extend(
        _markdown_table(
            ["品类", "成交额", "退款冲减", "净收入", "净毛利", "净毛利率", "净销量", "成交订单"],
            category_rows,
            ["---", "---:", "---:", "---:", "---:", "---:", "---:", "---:"],
        )
    )
    add("")
    add("![各品类净收入](figures/category_revenue.png)")
    add("")

    # 5. 周度趋势
    add("## 5. 周度趋势")
    add("")
    weekly_rows = []
    for row in weekly.itertuples(index=False):
        weekly_rows.append(
            [
                row.week_start.strftime("%Y-%m-%d"),
                format_yuan(int(row.net_revenue_cents)),
                format_yuan(int(row.rolling_4w_revenue_cents)),
                format_yuan(int(row.net_profit_cents)),
                str(int(row.paid_orders)),
                str(int(row.refunded_orders)),
                str(int(row.cancelled_orders)),
                str(int(row.net_units)),
            ]
        )
    lines.extend(
        _markdown_table(
            ["周起始（周一）", "净收入", "4 周滚动均值", "净毛利", "支付订单", "退款订单", "取消订单", "净销量"],
            weekly_rows,
            ["---", "---:", "---:", "---:", "---:", "---:", "---:", "---:"],
        )
    )
    add("")
    add("![周度净收入与 4 周滚动均值](figures/weekly_revenue.png)")
    add("")

    # 6. 地区 × 渠道
    add("## 6. 地区 × 渠道（净收入）")
    add("")
    present_channels = _ordered_labels(
        [str(column) for column in region_matrix.columns if str(column) != "合计"], CHANNEL_ORDER
    )
    present_regions = _ordered_labels(
        [str(index) for index in region_matrix.index if str(index) != "合计"], REGION_ORDER
    )
    matrix_columns = present_channels + (["合计"] if "合计" in region_matrix.columns else [])
    matrix_rows = []
    for region in present_regions + (["合计"] if "合计" in region_matrix.index else []):
        row_values = [format_yuan(int(region_matrix.loc[region, column])) for column in matrix_columns]
        matrix_rows.append([region, *row_values])
    lines.extend(
        _markdown_table(
            ["地区", *matrix_columns],
            matrix_rows,
            ["---", *["---:"] * len(matrix_columns)],
        )
    )
    add("")
    add("缺失地区或渠道的订单归入“未知”，因此矩阵合计与 KPI 净收入保持一致。")
    add("")

    # 7. 商品 Top N
    add(f"## 7. 商品净收入 Top {top_n}")
    add("")
    product_rows = []
    for rank, row in enumerate(top_products.itertuples(index=False), start=1):
        product_rows.append(
            [
                str(rank),
                str(row.sku),
                str(row.product_name),
                str(row.category),
                format_yuan(int(row.net_revenue_cents)),
                format_yuan(int(row.net_profit_cents)),
                format_percent(float(row.net_margin)),
                str(int(row.net_units)),
            ]
        )
    lines.extend(
        _markdown_table(
            ["排名", "SKU", "商品", "品类", "净收入", "净毛利", "净毛利率", "净销量"],
            product_rows,
            ["---:", "---", "---", "---", "---:", "---:", "---:", "---:"],
        )
    )
    add("")

    # 8. 数据质量
    add("## 8. 数据质量与拒绝明细")
    add("")
    add(f"- 原始订单行数：{cleaning_stats['raw_rows']}")
    add(f"- 有效订单：{cleaning_stats['valid_orders']}")
    add(f"- 拒绝行：{cleaning_stats['rejected_rows']}（明细见 `rejected_orders.csv`）")
    add(f"- 重复订单移除：{cleaning_stats['duplicate_rows_removed']}（同一订单号保留 `updated_at` 最新的一条）")
    add(f"- 缺失值填充：地区 {cleaning_stats['imputed_region']} 行、渠道 {cleaning_stats['imputed_channel']} 行 → “未知”")
    add(f"- 日期范围：{date_min} 至 {date_max}")
    add("")
    reason_rows = []
    rejected_by_reason: dict[str, int] = cleaning_stats.get("rejected_by_reason", {})
    for code in sorted(rejected_by_reason):
        reason_rows.append([REASON_LABELS.get(code, code), f"`{code}`", str(rejected_by_reason[code])])
    if reason_rows:
        lines.extend(_markdown_table(["拒绝原因", "代码", "行数"], reason_rows, ["---", "---", "---:"]))
        add("")

    # 9. 交叉校验与复现
    add("## 9. 交叉校验与复现")
    add("")
    add(
        f"- DuckDB 引擎：`{verification['engine']}`；读取 `{verification['parquet_file']}` 复算 "
        f"{verification['rows_checked']} 行，净收入 {format_yuan(verification['duckdb_net_revenue_cents'])}，"
        f"与 pandas 结果{'一致' if verification['matched'] else '不一致'}。"
    )
    for name, passed in quality_checks.items():
        add(f"- 校验 `{name}`：{'通过' if passed else '失败'}")
    add("")
    add("在项目根目录复现：")
    add("")
    add("```bash")
    add("python -m pip install -r requirements.txt")
    add("python -m retail_analytics run")
    add("python -m pytest -q")
    add("```")
    add("")
    add("图表使用英文标签，避免在缺少中文字体的环境里显示方块字；中文口径与结论以本报告为准。")
    add("")
    return "\n".join(lines)
