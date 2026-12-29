"""用 DuckDB 读取 Parquet 并复算核心指标，与 pandas 结果交叉校验。

DuckDB 直接扫描报告目录里的 clean_orders.parquet 和商品目录 CSV：
- 一方面验证 Parquet 导出可用；
- 另一方面用独立 SQL 引擎复算净收入，避免 pandas 管道里的口径或实现错误无人发现。
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import duckdb
import pandas as pd


def _sql_path(path: Path) -> str:
    return path.resolve().as_posix().replace("'", "''")


def export_parquet(clean_csv: Path, parquet_path: Path) -> Path:
    """把清洗后的订单 CSV 导出为 Parquet。"""
    clean_csv = Path(clean_csv)
    parquet_path = Path(parquet_path)
    parquet_path.parent.mkdir(parents=True, exist_ok=True)
    parquet_path.unlink(missing_ok=True)
    with duckdb.connect() as connection:
        connection.execute(
            f"""
            COPY (
                SELECT *
                FROM read_csv_auto('{_sql_path(clean_csv)}', header = true)
            ) TO '{_sql_path(parquet_path)}' (FORMAT PARQUET)
            """
        )
    return parquet_path


def verify_with_duckdb(
    clean_csv: Path,
    parquet_path: Path,
    products_csv: Path,
    kpis: dict[str, Any],
    categories: pd.DataFrame,
) -> dict[str, Any]:
    """导出 Parquet 并用 DuckDB SQL 复算净收入与品类净收入。"""
    export_parquet(clean_csv, parquet_path)
    parquet_sql = _sql_path(parquet_path)
    products_sql = _sql_path(products_csv)

    with duckdb.connect() as connection:
        overall_row = connection.execute(
            f"""
            SELECT
                COUNT(*)::BIGINT AS row_count,
                COALESCE(SUM(
                    CASE
                        WHEN status = 'paid' THEN unit_price_cents * quantity
                        WHEN status = 'refunded' THEN -unit_price_cents * quantity
                        ELSE 0
                    END
                ), 0)::BIGINT AS net_revenue_cents
            FROM read_parquet('{parquet_sql}')
            """
        ).fetchone()
        category_rows = connection.execute(
            f"""
            SELECT
                p.category,
                SUM(
                    CASE
                        WHEN o.status = 'paid' THEN o.unit_price_cents * o.quantity
                        WHEN o.status = 'refunded' THEN -o.unit_price_cents * o.quantity
                        ELSE 0
                    END
                )::BIGINT AS net_revenue_cents
            FROM read_parquet('{parquet_sql}') AS o
            JOIN read_csv_auto('{products_sql}', header = true) AS p
              ON o.sku = p.sku
            GROUP BY p.category
            ORDER BY p.category
            """
        ).fetchall()

    duck_rows = int(overall_row[0])
    duck_net_revenue = int(overall_row[1])
    duck_categories = {str(name): int(value) for name, value in category_rows}
    pandas_categories = {
        str(row.category): int(row.net_revenue_cents)
        for row in categories.itertuples(index=False)
    }
    category_differences = {
        name: {
            "pandas": pandas_categories.get(name),
            "duckdb": duck_categories.get(name),
        }
        for name in sorted(set(pandas_categories) | set(duck_categories))
        if pandas_categories.get(name) != duck_categories.get(name)
    }
    matched = (
        duck_rows == int(kpis["valid_orders"])
        and duck_net_revenue == int(kpis["net_revenue_cents"])
        and not category_differences
    )
    return {
        "engine": f"duckdb {duckdb.__version__}",
        "parquet_file": Path(parquet_path).name,
        "rows_checked": duck_rows,
        "pandas_net_revenue_cents": int(kpis["net_revenue_cents"]),
        "duckdb_net_revenue_cents": duck_net_revenue,
        "categories_checked": len(pandas_categories),
        "category_differences": category_differences,
        "matched": bool(matched),
    }
