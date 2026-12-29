"""分析流水线：清洗 → 指标 → 图表 → DuckDB 复算 → 质量报告 → Markdown 报告。

发布是原子的：本次运行先写入同文件系统下的临时目录，五项质量校验全部通过后才
整体替换输出目录；任何失败都不会覆盖上次成功产物，质量门禁失败的诊断产物会写入
同级目录 ``<out_dir>-failed/``。
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any
from uuid import uuid4

import pandas as pd

from .charts import plot_category_revenue, plot_weekly_revenue
from .cleaning import clean_orders, read_orders_raw, read_products
from .duckdb_check import verify_with_duckdb
from .metrics import (
    category_performance,
    compute_kpis,
    enrich_orders,
    region_channel_matrix,
    region_channel_performance,
    top_products,
    weekly_trend,
)
from .report import render_report


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def _write_csv(frame: pd.DataFrame, path: Path, *, float_format: str | None = None) -> None:
    frame.to_csv(
        path,
        index=False,
        encoding="utf-8",
        lineterminator="\n",
        float_format=float_format,
    )


def failure_dir_for(out_dir: Path | str) -> Path:
    """质量门禁失败时保存诊断产物的目录，与成功输出目录同级。"""
    resolved = Path(out_dir)
    return resolved.parent / f"{resolved.name}-failed"


def _rename_path(source: Path, target: Path) -> None:
    source.rename(target)


def _sync_directory(staging: Path, target: Path) -> None:
    """逐文件把 staging 同步进 target 并清理 staging 中多余条目。

    当 Windows 上目录被文件监听器或编辑器持有句柄、无法整体重命名时作为回退路径。
    """
    target.mkdir(parents=True, exist_ok=True)
    staged_entries = {entry.name: entry for entry in staging.iterdir()}
    for existing in list(target.iterdir()):
        if existing.name not in staged_entries:
            if existing.is_dir():
                shutil.rmtree(existing)
            else:
                existing.unlink()
    for name, staged in staged_entries.items():
        dest = target / name
        if staged.is_dir():
            if dest.exists() and not dest.is_dir():
                dest.unlink()
            _sync_directory(staged, dest)
            shutil.rmtree(staged, ignore_errors=True)
        else:
            if dest.exists() and dest.is_dir():
                shutil.rmtree(dest)
            os.replace(staged, dest)
    staging.rmdir()


def _replace_directory(staging: Path, target: Path) -> None:
    """用 staging 替换 target；目录无法整体重命名时退化为逐文件原子替换。"""
    if target.exists() and not target.is_dir():
        raise NotADirectoryError(f"输出路径已存在且不是目录：{target}")
    backup = target.parent / f".{target.name}.backup-{uuid4().hex}"
    moved_existing = False
    if target.exists():
        try:
            _rename_path(target, backup)
        except OSError:
            # Windows 上目录被监听器/编辑器持有句柄时无法整体改名，逐文件替换仍保持发布完整。
            _sync_directory(staging, target)
            shutil.rmtree(staging, ignore_errors=True)
            return
        moved_existing = True
    try:
        _rename_path(staging, target)
    except OSError:
        if moved_existing and target.exists():
            shutil.rmtree(target, ignore_errors=True)
        if moved_existing:
            _rename_path(backup, target)
            moved_existing = False
        _sync_directory(staging, target)
        shutil.rmtree(staging, ignore_errors=True)
    except BaseException:
        if moved_existing and not target.exists():
            _rename_path(backup, target)
        raise
    else:
        if moved_existing:
            shutil.rmtree(backup, ignore_errors=True)


def _publish_failure(staging: Path, failure_dir: Path) -> None:
    if failure_dir.exists():
        shutil.rmtree(failure_dir)
    staging.rename(failure_dir)


def run_pipeline(
    data_dir: Path | str = "data",
    out_dir: Path | str = "reports",
    *,
    figures_dir: Path | str | None = None,
    top_n: int = 5,
) -> dict[str, Any]:
    """运行完整分析流水线，返回 KPI、质量校验与产物清单。"""
    if top_n < 1:
        raise ValueError("top_n 必须是正整数")
    data_dir = Path(data_dir)
    out_dir = Path(out_dir)
    products_path = data_dir / "products.csv"
    orders_path = data_dir / "orders.csv"
    if not products_path.exists():
        raise FileNotFoundError(f"找不到商品目录：{products_path}")
    if not orders_path.exists():
        raise FileNotFoundError(f"找不到订单文件：{orders_path}")

    if figures_dir is None:
        figures_rel = Path("figures")
    else:
        try:
            figures_rel = Path(figures_dir).resolve().relative_to(out_dir.resolve())
        except ValueError as exc:
            raise ValueError("figures_dir 必须位于 out_dir 目录内") from exc

    out_dir.parent.mkdir(parents=True, exist_ok=True)
    failure_dir = failure_dir_for(out_dir)
    if failure_dir.exists():
        shutil.rmtree(failure_dir)
    staging = Path(tempfile.mkdtemp(prefix=f".{out_dir.name}.staging-", dir=out_dir.parent))
    staging_published = False
    try:
        figures_path = staging / figures_rel
        figures_path.mkdir(parents=True, exist_ok=True)

        # 1. 读取与清洗
        products = read_products(products_path)
        raw_orders = read_orders_raw(orders_path)
        cleaning = clean_orders(raw_orders, products)
        if cleaning.orders.empty:
            raise ValueError("清洗后没有有效订单，无法生成报告")

        # 2. 指标计算
        enriched = enrich_orders(cleaning.orders, cleaning.products)
        kpis = compute_kpis(enriched)
        categories = category_performance(enriched)
        weekly = weekly_trend(enriched)
        regions = region_channel_performance(enriched)
        matrix = region_channel_matrix(enriched)
        top = top_products(enriched, limit=top_n)

        # 3. 写出表格产物（clean_orders.csv 同时作为 DuckDB 的 Parquet 输入）
        clean_export = cleaning.orders.copy()
        clean_export["order_date"] = clean_export["order_date"].dt.strftime("%Y-%m-%d")
        clean_export["updated_at"] = clean_export["updated_at"].dt.strftime("%Y-%m-%dT%H:%M:%S")
        clean_csv = staging / "clean_orders.csv"
        _write_csv(clean_export, clean_csv, float_format="%.2f")
        _write_csv(cleaning.rejected, staging / "rejected_orders.csv")

        weekly_export = weekly.copy()
        weekly_export["week_start"] = weekly_export["week_start"].dt.strftime("%Y-%m-%d")
        _write_csv(weekly_export, staging / "weekly_trend.csv")
        _write_csv(categories, staging / "category_performance.csv", float_format="%.4f")
        _write_csv(regions, staging / "region_channel.csv")
        _write_csv(top, staging / "top_products.csv", float_format="%.4f")
        _write_json(staging / "kpi_summary.json", kpis)

        # 4. 图表
        weekly_png = plot_weekly_revenue(weekly, figures_path / "weekly_revenue.png")
        category_png = plot_category_revenue(categories, figures_path / "category_revenue.png")

        # 5. DuckDB 导出 Parquet 并独立复算
        verification = verify_with_duckdb(
            clean_csv=clean_csv,
            parquet_path=staging / "clean_orders.parquet",
            products_csv=products_path,
            kpis=kpis,
            categories=categories,
        )
        _write_json(staging / "duckdb_verification.json", verification)

        # 6. 守恒与一致性校验
        checks = {
            "category_net_revenue_matches_kpi": int(categories["net_revenue_cents"].sum())
            == int(kpis["net_revenue_cents"]),
            "weekly_net_revenue_matches_kpi": int(weekly["net_revenue_cents"].sum())
            == int(kpis["net_revenue_cents"]),
            "region_channel_net_revenue_matches_kpi": int(regions["net_revenue_cents"].sum())
            == int(kpis["net_revenue_cents"]),
            "revenue_identity_holds": int(kpis["paid_revenue_cents"])
            - int(kpis["refunded_amount_cents"])
            == int(kpis["net_revenue_cents"]),
            "duckdb_matches_pandas": bool(verification["matched"]),
        }
        quality_report = {
            "cleaning": cleaning.stats,
            "checks": checks,
            "all_passed": all(checks.values()),
            "lineage": {
                "orders_file": orders_path.name,
                "orders_sha256": _sha256(orders_path),
                "products_file": products_path.name,
                "products_sha256": _sha256(products_path),
            },
        }
        _write_json(staging / "quality_report.json", quality_report)

        failed = [name for name, passed in checks.items() if not passed]
        if failed:
            _publish_failure(staging, failure_dir)
            staging_published = True
            raise RuntimeError(
                f"数据校验未通过：{', '.join(failed)}；"
                f"上次成功产物保持不变，本次诊断产物见 {failure_dir}"
            )

        # 7. Markdown 报告
        report_text = render_report(
            kpis=kpis,
            cleaning_stats=cleaning.stats,
            categories=categories,
            weekly=weekly,
            region_matrix=matrix,
            top_products=top,
            verification=verification,
            quality_checks=checks,
            top_n=top_n,
        )
        (staging / "report.md").write_text(report_text, encoding="utf-8", newline="\n")

        _replace_directory(staging, out_dir)
        staging_published = True

        outputs = sorted(
            {
                "clean_orders.csv",
                "clean_orders.parquet",
                "rejected_orders.csv",
                "weekly_trend.csv",
                "category_performance.csv",
                "region_channel.csv",
                "top_products.csv",
                "kpi_summary.json",
                "quality_report.json",
                "duckdb_verification.json",
                "report.md",
            }
            | {
                weekly_png.relative_to(staging).as_posix(),
                category_png.relative_to(staging).as_posix(),
            }
        )
        return {
            "kpis": kpis,
            "cleaning": cleaning.stats,
            "checks": checks,
            "verification": verification,
            "outputs": outputs,
            "out_dir": str(out_dir),
        }
    finally:
        if not staging_published and staging.exists():
            shutil.rmtree(staging, ignore_errors=True)
