from __future__ import annotations

import pandas as pd

from retail_analytics.report import _trend_sentence, format_percent, format_yuan, render_report


def test_format_helpers() -> None:
    assert format_yuan(3348705) == "¥33,487.05"
    assert format_yuan(-70450) == "-¥704.50"
    assert format_yuan(0) == "¥0.00"
    assert format_percent(0.4835) == "48.4%"
    assert format_percent(0.4835, 2) == "48.35%"
    # 0.0015 * 100 = 0.15：旧 float 格式化给 0.1%，Decimal ROUND_HALF_UP 给 0.2%。
    assert format_percent(0.0015) == "0.2%"
    assert format_percent(0.005, 0) == "1%"


def test_render_report_contains_all_sections() -> None:
    categories = pd.DataFrame(
        [
            {
                "category": "数码",
                "orders": 10,
                "sale_orders": 9,
                "gross_units": 12,
                "net_units": 10,
                "gross_revenue_cents": 100000,
                "refunded_amount_cents": 20000,
                "net_revenue_cents": 80000,
                "gross_profit_cents": 50000,
                "net_profit_cents": 30000,
                "net_margin": 0.375,
            }
        ]
    )
    weekly = pd.DataFrame(
        [
            {
                "week_start": pd.Timestamp("2026-01-05"),
                "paid_orders": 3,
                "refunded_orders": 0,
                "cancelled_orders": 1,
                "net_units": 4,
                "net_revenue_cents": 80000,
                "net_profit_cents": 30000,
                "rolling_4w_revenue_cents": 80000,
            }
        ]
    )
    matrix = pd.DataFrame(
        {"online": [80000, 80000], "合计": [80000, 80000]},
        index=pd.Index(["华东", "合计"], name="region"),
    )
    matrix.columns.name = "channel"
    top = pd.DataFrame(
        [
            {
                "sku": "SKU-1",
                "product_name": "耳机",
                "category": "数码",
                "sale_orders": 9,
                "net_units": 10,
                "net_revenue_cents": 80000,
                "net_profit_cents": 30000,
                "net_margin": 0.375,
            }
        ]
    )
    text = render_report(
        kpis={
            "valid_orders": 11,
            "paid_orders": 10,
            "refunded_orders": 1,
            "cancelled_orders": 1,
            "gross_units": 12,
            "net_units": 10,
            "paid_revenue_cents": 100000,
            "refunded_amount_cents": 20000,
            "gross_revenue_cents": 120000,
            "net_revenue_cents": 80000,
            "gross_profit_cents": 50000,
            "net_profit_cents": 30000,
            "aov_cents": 10909,
            "refund_rate": 0.1667,
            "net_margin": 0.375,
        },
        cleaning_stats={
            "raw_rows": 13,
            "rejected_rows": 1,
            "duplicate_rows_removed": 1,
            "valid_orders": 11,
            "date_min": "2026-01-05",
            "date_max": "2026-01-11",
            "imputed_region": 0,
            "imputed_channel": 1,
            "rejected_by_reason": {"invalid_quantity": 1},
        },
        categories=categories,
        weekly=weekly,
        region_matrix=matrix,
        top_products=top,
        verification={
            "engine": "duckdb 2.0.1",
            "parquet_file": "clean_orders.parquet",
            "rows_checked": 11,
            "duckdb_net_revenue_cents": 80000,
            "matched": True,
        },
        quality_checks={"duckdb_matches_pandas": True},
    )
    for heading in (
        "## 1. 核心结论",
        "## 2. 指标口径",
        "## 3. 整体经营 KPI",
        "## 4. 品类表现",
        "## 5. 周度趋势",
        "## 6. 地区 × 渠道（净收入）",
        "## 7. 商品净收入 Top 5",
        "## 8. 数据质量与拒绝明细",
        "## 9. 交叉校验与复现",
    ):
        assert heading in text
    assert "¥800.00" in text
    assert "数量非法" in text
    assert "校验 `duckdb_matches_pandas`：通过" in text
    assert "python -m retail_analytics run" in text


def test_trend_sentence_uses_rolling_values_without_truncation() -> None:
    weekly = pd.DataFrame(
        {
            "net_revenue_cents": [
                468230,
                150795,
                161815,
                549335,
                584135,
                655365,
                400370,
                324385,
                -70450,
                124725,
            ],
            "rolling_4w_revenue_cents": [
                468230,
                309513,
                260280,
                332544,
                361520,
                487663,
                547301,
                491064,
                327418,
                194758,
            ],
        }
    )
    sentence = _trend_sentence(weekly)
    assert "从 ¥3,325.44 变为 ¥1,947.58" in sentence
    assert "变化 -41.4%" in sentence

    # 没带滚动列时走 Decimal 回退计算，同样按 ROUND_HALF_UP 舍入而不是截断。
    fallback = pd.DataFrame(
        {
            "net_revenue_cents": [
                40000,
                40001,
                40000,
                40001,
                30000,
                30001,
                30000,
                30001,
            ]
        }
    )
    fallback_sentence = _trend_sentence(fallback)
    assert "从 ¥400.01 变为 ¥300.01" in fallback_sentence

    # 2–7 周只比较首尾周；基期为 0 时明确说明无法计算百分比。
    short = pd.DataFrame({"net_revenue_cents": [0, 25000, 50000]})
    short_sentence = _trend_sentence(short)
    assert "无法计算百分比（基期为 0）" in short_sentence
    assert "从 ¥0.00 变为 ¥500.00" in short_sentence
    two_weeks = pd.DataFrame({"net_revenue_cents": [40000, 50000]})
    assert "变化 +25.0%" in _trend_sentence(two_weeks)
