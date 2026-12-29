from __future__ import annotations

import pandas as pd
import pytest

from retail_analytics.cleaning import clean_orders
from retail_analytics.metrics import (
    category_performance,
    compute_kpis,
    enrich_orders,
    region_channel_matrix,
    region_channel_performance,
    round_half_up_ratio,
    top_products,
    weekly_trend,
)


@pytest.fixture()
def products() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "sku": ["SKU-1", "SKU-2"],
            "product_name": ["耳机", "台灯"],
            "category": ["数码", "家居"],
            "unit_cost_cents": [10000, 3000],
            "list_price_cents": [20000, 6000],
        }
    )


@pytest.fixture()
def enriched(products: pd.DataFrame) -> pd.DataFrame:
    rows = [
        # 第 1 周：paid 2 * 200.00 = 400.00，成本 200.00；cancelled 不计
        ("ORD-00001", "2026-01-05", "SKU-1", 2, 20000, "华东", "online", "paid"),
        ("ORD-00002", "2026-01-06", "SKU-2", 1, 6000, "华东", "online", "cancelled"),
        # 第 2 周：refunded 1 * 200.00 = 200.00，成本 100.00
        ("ORD-00003", "2026-01-13", "SKU-1", 1, 20000, "华南", "offline", "refunded"),
        # 第 4 周（第 3 周为空周）：paid 3 * 60.00 = 180.00，成本 90.00
        ("ORD-00004", "2026-01-27", "SKU-2", 3, 6000, "未知", "online", "paid"),
    ]
    frame = pd.DataFrame(
        rows,
        columns=[
            "order_id",
            "order_date",
            "sku",
            "quantity",
            "unit_price_cents",
            "region",
            "channel",
            "status",
        ],
    )
    frame["source_row"] = range(2, len(frame) + 2)
    frame["order_date"] = pd.to_datetime(frame["order_date"])
    frame["updated_at"] = frame["order_date"] + pd.Timedelta(hours=12)
    frame["unit_price"] = frame["unit_price_cents"] / 100
    return enrich_orders(frame, products)


def test_enrich_orders_joins_catalog_and_rejects_unknown_sku(products: pd.DataFrame) -> None:
    with pytest.raises(ValueError, match="不存在的 sku"):
        bad = pd.DataFrame(
            [
                {
                    "order_id": "ORD-00001",
                    "order_date": pd.Timestamp("2026-01-05"),
                    "sku": "SKU-404",
                    "quantity": 1,
                    "unit_price_cents": 100,
                    "region": "华东",
                    "channel": "online",
                    "status": "paid",
                }
            ]
        )
        enrich_orders(bad, products)

    duplicated = pd.concat([products, products.iloc[[0]]], ignore_index=True)
    with pytest.raises(ValueError, match="不唯一"):
        enrich_orders(bad.assign(sku="SKU-1"), duplicated)


def test_compute_kpis_uses_net_revenue_and_cost_definitions(enriched: pd.DataFrame) -> None:
    kpis = compute_kpis(enriched)
    assert kpis["valid_orders"] == 4
    assert (kpis["paid_orders"], kpis["refunded_orders"], kpis["cancelled_orders"]) == (2, 1, 1)
    assert kpis["paid_revenue_cents"] == 58000
    assert kpis["refunded_amount_cents"] == 20000
    assert kpis["gross_revenue_cents"] == 78000
    assert kpis["net_revenue_cents"] == 38000
    assert kpis["gross_profit_cents"] == 39000  # 成交毛利：200.00 + 100.00 + 90.00
    assert kpis["net_profit_cents"] == 19000  # 退款冲减 100.00 后
    assert kpis["gross_units"] == 6
    assert kpis["net_units"] == 4
    assert kpis["aov_cents"] == 26000  # 780.00 / 3 笔成交订单
    assert kpis["refund_rate"] == round_half_up_ratio(20000, 78000)
    assert kpis["refund_rate"] == 0.2564
    assert kpis["net_margin"] == 0.5
    # 493 / 20000 = 0.02465：float round() 得到 0.0246，Decimal ROUND_HALF_UP 得到 0.0247。
    assert round_half_up_ratio(493, 20000) == 0.0247
    assert round_half_up_ratio(1, 0) == 0.0


def test_category_performance_ranks_by_net_revenue(enriched: pd.DataFrame) -> None:
    categories = category_performance(enriched)
    assert list(categories["category"]) == ["数码", "家居"]
    digital = categories.iloc[0]
    assert digital["orders"] == 2
    assert digital["sale_orders"] == 2
    assert digital["gross_units"] == 3
    assert digital["net_units"] == 1
    assert digital["gross_revenue_cents"] == 60000
    assert digital["refunded_amount_cents"] == 20000
    assert digital["net_revenue_cents"] == 20000
    assert digital["net_profit_cents"] == 10000
    assert digital["net_margin"] == 0.5
    home = categories.iloc[1]
    assert home["orders"] == 2
    assert home["sale_orders"] == 1
    assert home["gross_units"] == 3
    assert home["net_units"] == 3
    assert home["gross_revenue_cents"] == 18000
    assert home["refunded_amount_cents"] == 0
    assert home["net_revenue_cents"] == 18000
    assert home["net_profit_cents"] == 9000
    assert home["net_margin"] == 0.5
    assert int(categories["net_revenue_cents"].sum()) == 38000


def test_weekly_trend_fills_missing_weeks_and_computes_rolling_average(enriched: pd.DataFrame) -> None:
    weekly = weekly_trend(enriched)
    assert [day.strftime("%Y-%m-%d") for day in weekly["week_start"]] == [
        "2026-01-05",
        "2026-01-12",
        "2026-01-19",
        "2026-01-26",
    ]
    assert list(weekly["net_revenue_cents"]) == [40000, -20000, 0, 18000]
    # 第 1 周：40000/1；第 2 周：(40000-20000)/2；第 3 周：(40000-20000+0)/3；第 4 周：(40000-20000+0+18000)/4
    assert list(weekly["rolling_4w_revenue_cents"]) == [40000, 10000, 6667, 9500]
    assert list(weekly["paid_orders"]) == [1, 0, 0, 1]
    assert list(weekly["refunded_orders"]) == [0, 1, 0, 0]
    assert list(weekly["cancelled_orders"]) == [1, 0, 0, 0]
    assert list(weekly["net_units"]) == [2, -1, 0, 3]


def test_weekly_trend_handles_empty_frame() -> None:
    empty = pd.DataFrame(
        columns=[
            "order_id",
            "order_date",
            "updated_at",
            "sku",
            "quantity",
            "unit_price_cents",
            "region",
            "channel",
            "status",
            "product_name",
            "category",
            "unit_cost_cents",
            "is_sale",
            "sign",
            "gross_amount_cents",
            "cost_cents",
            "gross_profit_cents",
            "sale_amount_cents",
            "sale_profit_cents",
            "net_revenue_cents",
            "net_profit_cents",
            "net_units",
            "week_start",
        ]
    )
    weekly = weekly_trend(empty)
    assert weekly.empty
    assert list(weekly.columns) == [
        "week_start",
        "paid_orders",
        "refunded_orders",
        "cancelled_orders",
        "net_units",
        "net_revenue_cents",
        "net_profit_cents",
        "rolling_4w_revenue_cents",
    ]


def test_region_channel_performance_and_matrix_totals(enriched: pd.DataFrame) -> None:
    regions = region_channel_performance(enriched)
    assert list(zip(regions["region"], regions["channel"])) == [
        ("华东", "online"),
        ("华南", "offline"),
        ("未知", "online"),
    ]
    assert list(regions["net_revenue_cents"]) == [40000, -20000, 18000]
    assert list(regions["sale_orders"]) == [1, 1, 1]

    matrix = region_channel_matrix(enriched)
    assert matrix.loc["华东", "online"] == 40000
    assert matrix.loc["华南", "offline"] == -20000
    assert matrix.loc["未知", "online"] == 18000
    assert matrix.loc["合计", "online"] == 58000
    assert matrix.loc["合计", "offline"] == -20000
    assert matrix.loc["合计", "合计"] == 38000


def test_top_products_orders_by_net_revenue_then_sku(enriched: pd.DataFrame) -> None:
    top = top_products(enriched, limit=5)
    assert list(top["sku"]) == ["SKU-1", "SKU-2"]
    assert list(top["net_revenue_cents"]) == [20000, 18000]
    assert list(top["net_units"]) == [1, 3]
    assert list(top["sale_orders"]) == [2, 1]
    assert list(top["net_margin"]) == [0.5, 0.5]


def test_sample_metrics_match_report_figures(
    sample_products: pd.DataFrame, sample_raw_orders: pd.DataFrame
) -> None:
    cleaning = clean_orders(sample_raw_orders, sample_products)
    data = enrich_orders(cleaning.orders, sample_products)
    kpis = compute_kpis(data)
    assert kpis["net_revenue_cents"] == 3348705
    assert kpis["net_profit_cents"] == 1619005
    assert kpis["aov_cents"] == 43880
    assert kpis["refund_rate"] == 0.1106
    assert kpis["net_margin"] == 0.4835
    categories = category_performance(data)
    assert list(categories["category"]) == ["数码", "家居", "运动", "服饰"]
    assert int(categories["net_revenue_cents"].sum()) == kpis["net_revenue_cents"]
    weekly = weekly_trend(data)
    assert len(weekly) == 10
    assert int(weekly["net_revenue_cents"].sum()) == kpis["net_revenue_cents"]
    assert int(weekly.iloc[-1]["rolling_4w_revenue_cents"]) == 194758
