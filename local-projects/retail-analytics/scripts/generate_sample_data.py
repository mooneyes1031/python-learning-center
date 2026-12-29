"""生成零售经营分析项目的确定性样例数据。

用法：
    python scripts/generate_sample_data.py

输出 data/products.csv 与 data/orders.csv。orders.csv 中故意混入重复订单、
多种日期/金额格式、大小写不一致、缺失区域以及若干非法行，用来练习清洗与
拒绝报告；固定随机种子保证每次生成结果一致。
"""

from __future__ import annotations

import csv
import random
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"

# sku, product_name, category, unit_cost, list_price
PRODUCTS = [
    ("SKU-1001", "降噪耳机", "数码", 210.00, 399.00),
    ("SKU-1002", "机械键盘", "数码", 180.00, 349.00),
    ("SKU-1003", "移动电源", "数码", 55.00, 129.00),
    ("SKU-1004", "智能手表", "数码", 360.00, 699.00),
    ("SKU-1005", "便携投影仪", "数码", 1150.00, 1999.00),
    ("SKU-2001", "手冲咖啡壶", "家居", 48.00, 119.00),
    ("SKU-2002", "香薰蜡烛", "家居", 22.00, 69.00),
    ("SKU-2003", "收纳箱", "家居", 35.00, 89.00),
    ("SKU-3001", "跑步袜", "运动", 14.00, 39.00),
    ("SKU-3002", "瑜伽垫", "运动", 42.00, 109.00),
    ("SKU-3003", "运动水壶", "运动", 25.00, 69.00),
    ("SKU-4001", "帆布托特包", "服饰", 38.00, 99.00),
    ("SKU-4002", "防晒渔夫帽", "服饰", 24.00, 79.00),
]

REGIONS = [("华东", 0.38), ("华南", 0.25), ("华北", 0.22), ("西南", 0.15)]
CHANNELS = [("online", 0.55), ("offline", 0.30), ("partner", 0.15)]
STATUSES = [("paid", 0.87), ("refunded", 0.08), ("cancelled", 0.05)]

START = date(2026, 1, 5)  # 周一
DAYS = 70  # 10 个完整自然周，到 2026-03-15（周日）


def weighted(rng: random.Random, pairs: list[tuple[str, float]]) -> str:
    values = [item[0] for item in pairs]
    weights = [item[1] for item in pairs]
    return rng.choices(values, weights=weights, k=1)[0]


def format_price(rng: random.Random, value: float) -> str:
    style = rng.random()
    if style < 0.12:
        return f"¥{value:,.2f}"
    if style < 0.18:
        return f"￥{value:,.2f}"
    if style < 0.55 and float(value).is_integer():
        return f"{value:.0f}"
    return f"{value:.2f}"


def build_valid_orders(rng: random.Random) -> list[dict[str, str]]:
    orders: list[dict[str, str]] = []
    sequence = 0
    for day_offset in range(DAYS):
        current = START + timedelta(days=day_offset)
        weekday = current.weekday()
        # 周末略多，工作日 1–2 单，整体约 115 单。
        count = 1
        if weekday >= 5:
            count += 1
        if rng.random() < 0.18:
            count += 1

        # 随时间缓慢变化：运动品类上升，数码稳定，服饰偏弱。
        progress = day_offset / max(DAYS - 1, 1)
        product_weights = []
        for sku, _name, category, _cost, _price in PRODUCTS:
            base = {"数码": 1.25, "家居": 1.0, "运动": 0.95 + 0.55 * progress, "服饰": 0.65}[category]
            if sku == "SKU-1005":
                base *= 0.45  # 高价低频商品
            product_weights.append(base)

        for _ in range(count):
            sequence += 1
            product = rng.choices(PRODUCTS, weights=product_weights, k=1)[0]
            sku, _name, _category, _cost, list_price = product
            region = weighted(rng, REGIONS)
            channel = weighted(rng, CHANNELS)
            status = weighted(rng, STATUSES)

            quantity = 1
            if rng.random() < 0.24:
                quantity = 2
            if list_price <= 120 and rng.random() < 0.12:
                quantity = 3

            discount = rng.choices([1.0, 0.95, 0.9, 0.85], weights=[0.58, 0.18, 0.16, 0.08], k=1)[0]
            unit_price = round(list_price * discount, 2)

            hour = rng.randint(9, 21)
            minute = rng.randint(0, 59)
            placed_at = datetime(current.year, current.month, current.day, hour, minute)
            updated_at = placed_at + timedelta(minutes=rng.randint(5, 360))

            orders.append(
                {
                    "order_id": f"ORD-{sequence:05d}",
                    "order_date": current.strftime("%Y-%m-%d"),
                    "sku": sku,
                    "quantity": str(quantity),
                    "unit_price": f"{unit_price:.2f}",
                    "region": region,
                    "channel": channel,
                    "status": status,
                    "updated_at": updated_at.strftime("%Y-%m-%dT%H:%M:%S"),
                }
            )
    return orders


def messy_but_valid(orders: list[dict[str, str]], rng: random.Random) -> list[dict[str, str]]:
    """保留数据含义，但把格式弄乱：斜杠日期、千分位金额、大小写、空白、缺失区域。"""
    messy = [dict(order) for order in orders]
    for index, order in enumerate(messy):
        if index % 9 == 3:
            order["order_date"] = order["order_date"].replace("-", "/")
        if index % 13 == 5:
            order["sku"] = order["sku"].lower()
            order["quantity"] = f" {order['quantity']} "
        if index % 7 == 2:
            price = float(order["unit_price"])
            order["unit_price"] = format_price(rng, price)
        if index % 17 == 4:
            order["status"] = "PAID" if order["status"] == "paid" else order["status"]
        if index % 19 == 6:
            order["status"] = {"refunded": "refund", "cancelled": "canceled"}.get(order["status"], order["status"])
        if index % 23 == 7:
            order["channel"] = order["channel"].upper()
        if index % 29 == 8:
            order["region"] = f" {order['region']} "
        if index % 31 == 9:
            order["region"] = ""
        if index % 37 == 10:
            order["channel"] = ""
    # 强制一条带货币符号和千分位的记录，确保解析分支一定被覆盖。
    for order in messy:
        if order["sku"] == "SKU-1005" and order["order_date"].startswith("2026-02"):
            order["unit_price"] = f"¥{float(order['unit_price']):,.2f}"
            break
    return messy


def main() -> None:
    rng = random.Random(20260315)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    with (DATA_DIR / "products.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["sku", "product_name", "category", "unit_cost", "list_price"])
        for sku, name, category, cost, price in PRODUCTS:
            writer.writerow([sku, name, category, f"{cost:.2f}", f"{price:.2f}"])

    base_orders = build_valid_orders(rng)
    rows = messy_but_valid(base_orders, rng)

    # 1) 重复订单：ORD-00005 在文件末尾被修订为数量 2、状态 paid。
    corrected = next(order for order in rows if order["order_id"] == "ORD-00005")
    corrected = dict(corrected)
    corrected["quantity"] = "2"
    corrected["unit_price"] = "349.00"
    corrected["status"] = "paid"
    corrected["updated_at"] = "2026-01-08T09:30:00"
    rows.append(corrected)

    # 2) 非法行：每条只触发一个拒绝原因，便于核对拒绝报告。
    invalid_rows = [
        {
            "order_id": "ORD-?",
            "order_date": "2026-02-10",
            "sku": "SKU-1001",
            "quantity": "1",
            "unit_price": "399.00",
            "region": "华东",
            "channel": "online",
            "status": "paid",
            "updated_at": "2026-02-10T10:00:00",
        },
        {
            "order_id": "ORD-90002",
            "order_date": "2026/13/40",
            "sku": "SKU-1002",
            "quantity": "1",
            "unit_price": "349.00",
            "region": "华东",
            "channel": "online",
            "status": "paid",
            "updated_at": "2026-02-10T10:05:00",
        },
        {
            "order_id": "ORD-90003",
            "order_date": "2026-02-11",
            "sku": "",
            "quantity": "1",
            "unit_price": "129.00",
            "region": "华南",
            "channel": "offline",
            "status": "paid",
            "updated_at": "2026-02-11T11:00:00",
        },
        {
            "order_id": "ORD-90004",
            "order_date": "2026-02-11",
            "sku": "SKU-9999",
            "quantity": "1",
            "unit_price": "99.00",
            "region": "华北",
            "channel": "online",
            "status": "paid",
            "updated_at": "2026-02-11T11:30:00",
        },
        {
            "order_id": "ORD-90005",
            "order_date": "2026-02-12",
            "sku": "SKU-2001",
            "quantity": "two",
            "unit_price": "119.00",
            "region": "西南",
            "channel": "partner",
            "status": "paid",
            "updated_at": "2026-02-12T09:00:00",
        },
        {
            "order_id": "ORD-90006",
            "order_date": "2026-02-12",
            "sku": "SKU-3001",
            "quantity": "0",
            "unit_price": "39.00",
            "region": "华东",
            "channel": "online",
            "status": "paid",
            "updated_at": "2026-02-12T09:10:00",
        },
        {
            "order_id": "ORD-90007",
            "order_date": "2026-02-13",
            "sku": "SKU-2002",
            "quantity": "1",
            "unit_price": "",
            "region": "华南",
            "channel": "offline",
            "status": "paid",
            "updated_at": "2026-02-13T14:00:00",
        },
        {
            "order_id": "ORD-90008",
            "order_date": "2026-02-13",
            "sku": "SKU-2003",
            "quantity": "1",
            "unit_price": "free",
            "region": "华北",
            "channel": "online",
            "status": "paid",
            "updated_at": "2026-02-13T14:20:00",
        },
        {
            "order_id": "ORD-90009",
            "order_date": "2026-02-14",
            "sku": "SKU-1003",
            "quantity": "1",
            "unit_price": "-99.00",
            "region": "西南",
            "channel": "online",
            "status": "paid",
            "updated_at": "2026-02-14T10:00:00",
        },
        {
            "order_id": "ORD-90010",
            "order_date": "2026-02-14",
            "sku": "SKU-1004",
            "quantity": "1",
            "unit_price": "699.00",
            "region": "华东",
            "channel": "offline",
            "status": "pending",
            "updated_at": "2026-02-14T10:30:00",
        },
    ]
    rows.extend(invalid_rows)

    columns = [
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
    with (DATA_DIR / "orders.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)

    print(
        f"已生成 {DATA_DIR / 'products.csv'}（{len(PRODUCTS)} 个商品）与 "
        f"{DATA_DIR / 'orders.csv'}（{len(rows)} 行原始订单，其中 1 行重复、{len(invalid_rows)} 行非法）"
    )


if __name__ == "__main__":
    main()
