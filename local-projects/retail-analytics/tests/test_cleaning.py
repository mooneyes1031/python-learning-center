from __future__ import annotations

from pathlib import Path

import pandas as pd
import pytest

from retail_analytics.cleaning import (
    MISSING_LABEL,
    ORDER_COLUMNS,
    clean_orders,
    parse_order_date,
    parse_price_cents,
    parse_quantity,
    read_orders_raw,
    read_products,
)


def make_products() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "sku": ["SKU-1001", "SKU-2001"],
            "product_name": ["测试耳机", "测试台灯"],
            "category": ["数码", "家居"],
            "unit_cost_cents": [10000, 3000],
            "list_price_cents": [20000, 6000],
        }
    )


def make_raw(rows: list[dict[str, str]]) -> pd.DataFrame:
    frame = pd.DataFrame(rows, columns=ORDER_COLUMNS)
    frame.insert(0, "source_row", range(2, len(frame) + 2))
    return frame


def order_row(**overrides: str) -> dict[str, str]:
    row = {
        "order_id": "ORD-00001",
        "order_date": "2026-01-05",
        "sku": "SKU-1001",
        "quantity": "2",
        "unit_price": "199.00",
        "region": "华东",
        "channel": "online",
        "status": "paid",
        "updated_at": "2026-01-05T10:00:00",
    }
    row.update(overrides)
    return row


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("12.50", 1250),
        ("0.5", 50),
        ("42", 4200),
        ("¥1,234.56", 123456),
        ("￥1,999.00", 199900),
        ("$ 12.3", 1230),
        ("  0  ", 0),
        ("1,234,567", 123456700),
    ],
)
def test_parse_price_cents_accepts_well_formed_prices(raw: str, expected: int) -> None:
    assert parse_price_cents(raw) == expected


@pytest.mark.parametrize(
    "raw",
    [
        None,
        "",
        "   ",
        "abc",
        "-1",
        "12.345",
        "1.005",
        "1e999",
        "1e3",
        "¥",
        "12,34",
        "1.2.3",
        "100000000",
        float("nan"),
    ],
)
def test_parse_price_cents_rejects_invalid_prices(raw: object) -> None:
    with pytest.raises(ValueError):
        parse_price_cents(raw)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [("1", 1), (" 12 ", 12), ("0", None), ("-1", None), ("1.5", None), ("abc", None), ("", None)],
)
def test_parse_quantity(raw: str, expected: int | None) -> None:
    assert parse_quantity(raw) == expected


def test_parse_order_date_accepts_two_strict_formats() -> None:
    assert parse_order_date("2026-01-05").isoformat() == "2026-01-05"
    assert parse_order_date(" 2026/01/05 ").isoformat() == "2026-01-05"
    assert parse_order_date("2026-02-30") is None
    assert parse_order_date("05/01/2026") is None
    assert parse_order_date("2026-1-5") is None


def test_read_products_validates_catalog(tmp_path: Path) -> None:
    path = tmp_path / "products.csv"
    path.write_text(
        "sku,product_name,category,unit_cost,list_price\nsku-1001,耳机,数码,100,199\n",
        encoding="utf-8",
    )
    products = read_products(path)
    assert products.loc[0, "sku"] == "SKU-1001"
    assert products.loc[0, "list_price_cents"] == 19900

    duplicate = tmp_path / "duplicate.csv"
    duplicate.write_text(
        "sku,product_name,category,unit_cost,list_price\nSKU-1,A,数码,1,2\nSKU-1,B,数码,1,2\n",
        encoding="utf-8",
    )
    with pytest.raises(ValueError, match="重复"):
        read_products(duplicate)

    missing_column = tmp_path / "missing.csv"
    missing_column.write_text("sku,product_name\nSKU-1,A\n", encoding="utf-8")
    with pytest.raises(ValueError, match="缺少列"):
        read_products(missing_column)


def test_read_orders_raw_preserves_dirty_strings_and_row_numbers(tmp_path: Path) -> None:
    path = tmp_path / "orders.csv"
    path.write_text(
        "order_id,order_date,sku,quantity,unit_price,region,channel,status,updated_at\n"
        'ORD-00001,2026-01-05,sku-1001, 2 ,"¥1,234.50",,online,PAID,2026-01-05T10:00:00\n',
        encoding="utf-8",
    )
    raw = read_orders_raw(path)
    assert raw.loc[0, "source_row"] == 2
    assert raw.loc[0, "quantity"] == " 2 "
    assert raw.loc[0, "region"] == ""
    assert raw.loc[0, "order_id"] == "ORD-00001"


def test_clean_orders_normalizes_valid_rows_and_imputes_dimensions() -> None:
    raw = make_raw(
        [
            order_row(
                order_id=" ord-00001 ",
                order_date="2026/01/05",
                sku=" sku-1001 ",
                quantity=" 2 ",
                unit_price="¥1,234.50",
                region="  ",
                channel="ONLINE",
                status="PAID",
            )
        ]
    )
    result = clean_orders(raw, make_products())
    assert len(result.orders) == 1
    row = result.orders.iloc[0]
    assert row["order_id"] == "ORD-00001"
    assert row["sku"] == "SKU-1001"
    assert row["quantity"] == 2
    assert row["unit_price_cents"] == 123450
    assert row["status"] == "paid"
    assert row["region"] == MISSING_LABEL
    assert row["channel"] == "online"
    assert row["order_date"].strftime("%Y-%m-%d") == "2026-01-05"
    assert result.stats["imputed_region"] == 1
    assert result.stats["imputed_channel"] == 0
    assert result.stats["valid_orders"] == 1
    assert result.rejected.empty


def test_clean_orders_imputes_empty_channel_after_lowercasing() -> None:
    raw = make_raw(
        [
            order_row(order_id="ORD-00001", channel="  "),
            order_row(order_id="ORD-00002", channel=" OFFLINE "),
        ]
    )
    result = clean_orders(raw, make_products())
    by_id = result.orders.set_index("order_id")
    assert by_id.loc["ORD-00001", "channel"] == MISSING_LABEL
    assert by_id.loc["ORD-00002", "channel"] == "offline"
    assert result.stats["imputed_channel"] == 1


def test_clean_orders_rejects_bad_rows_with_first_reason_and_source_row() -> None:
    raw = make_raw(
        [
            order_row(order_id="BAD", order_date="not-a-date", quantity="0", unit_price="abc", sku="NOPE", status="weird"),
            order_row(order_id="ORD-00002", sku="SKU-9999", quantity="-1"),
            order_row(order_id="ORD-00003", quantity="1.5", status="refund"),
            order_row(order_id="ORD-00004", unit_price="-5", updated_at="bad-time"),
            order_row(order_id="ORD-00005", sku="SKU-1001", status="cancelled", quantity="1"),
        ]
    )
    result = clean_orders(raw, make_products())
    assert len(result.orders) == 1
    assert result.orders.iloc[0]["order_id"] == "ORD-00005"
    rejected = result.rejected.set_index("source_row")
    assert rejected.loc[2, "reason"] == "invalid_order_id"
    assert rejected.loc[3, "reason"] == "unknown_sku"
    assert rejected.loc[4, "reason"] == "invalid_quantity"
    assert rejected.loc[5, "reason"] == "invalid_updated_at"
    assert result.stats["rejected_by_reason"] == {
        "invalid_order_id": 1,
        "invalid_quantity": 1,
        "invalid_updated_at": 1,
        "unknown_sku": 1,
    }
    assert result.stats["raw_rows"] == 5
    assert result.stats["rejected_rows"] == 4


def test_clean_orders_keeps_latest_updated_at_and_later_row_on_tie() -> None:
    raw = make_raw(
        [
            order_row(order_id="ORD-00001", quantity="1", updated_at="2026-01-06T10:00:00"),
            order_row(order_id="ORD-00001", quantity="2", updated_at="2026-01-05T10:00:00"),
            order_row(order_id="ORD-00002", quantity="3", updated_at="2026-01-05T10:00:00"),
            order_row(order_id="ORD-00002", quantity="4", updated_at="2026-01-05T10:00:00"),
            order_row(order_id="ORD-00003", quantity="5", updated_at="2026-01-05T10:00:00"),
            order_row(order_id="ORD-00003", quantity="6", updated_at="2026-01-07T10:00:00"),
        ]
    )
    result = clean_orders(raw, make_products())
    by_id = result.orders.set_index("order_id")
    assert list(result.orders["order_id"]) == ["ORD-00001", "ORD-00002", "ORD-00003"]
    assert by_id.loc["ORD-00001", "quantity"] == 1
    assert by_id.loc["ORD-00002", "quantity"] == 4
    assert by_id.loc["ORD-00003", "quantity"] == 6
    assert result.stats["duplicate_rows_removed"] == 3
    assert result.stats["valid_orders"] == 3


def test_clean_orders_rejects_updated_at_outside_zero_padded_format() -> None:
    raw = make_raw(
        [
            order_row(order_id="ORD-00001", updated_at="2026-1-5T9:00:00"),
            order_row(order_id="ORD-00002", updated_at="2026-01-05 10:00:00"),
            order_row(order_id="ORD-00003", updated_at="2026-02-30T10:00:00"),
            order_row(order_id="ORD-00004", updated_at="2026-01-05T24:00:00"),
            order_row(order_id="ORD-00005", updated_at="2026-01-05T10:00:60"),
            order_row(order_id="ORD-00006", updated_at=" 2026-01-05T10:00:00 "),
        ]
    )
    result = clean_orders(raw, make_products())
    assert list(result.orders["order_id"]) == ["ORD-00006"]
    assert result.stats["rejected_by_reason"] == {"invalid_updated_at": 5}


def test_clean_orders_handles_empty_valid_set() -> None:
    raw = make_raw([order_row(order_id="BAD")])
    result = clean_orders(raw, make_products())
    assert result.orders.empty
    assert list(result.orders.columns) == [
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
    assert result.stats["valid_orders"] == 0
    assert result.stats["date_min"] is None
    assert result.stats["duplicate_rows_removed"] == 0


def test_sample_data_cleaning_counts(sample_products: pd.DataFrame, sample_raw_orders: pd.DataFrame) -> None:
    result = clean_orders(sample_raw_orders, sample_products)
    assert result.stats["raw_rows"] == 114
    assert result.stats["rejected_rows"] == 10
    assert result.stats["duplicate_rows_removed"] == 1
    assert result.stats["valid_orders"] == 103
    assert result.stats["date_min"] == "2026-01-05"
    assert result.stats["date_max"] == "2026-03-15"
    assert result.orders["order_id"].is_unique
    assert set(result.orders["status"]) == {"paid", "refunded", "cancelled"}
    assert set(result.orders["region"]) == {"华东", "华南", "华北", "西南", "未知"}
    assert set(result.orders["channel"]) == {"online", "offline", "partner", "未知"}
    assert result.rejected["source_row"].is_monotonic_increasing
    assert result.rejected["reason"].notna().all()
