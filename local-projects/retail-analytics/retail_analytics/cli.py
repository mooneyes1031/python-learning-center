"""命令行入口：python -m retail_analytics run"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .pipeline import run_pipeline
from .report import format_percent, format_yuan


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m retail_analytics",
        description="RetailPulse 零售经营分析：清洗脏订单，生成可复现报告。",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)
    run_parser = subparsers.add_parser("run", help="清洗数据、计算指标、生成图表与报告")
    run_parser.add_argument("--data-dir", type=Path, default=Path("data"), help="输入数据目录（默认 data）")
    run_parser.add_argument("--out-dir", type=Path, default=Path("reports"), help="输出目录（默认 reports）")
    run_parser.add_argument("--top-n", type=int, default=5, help="商品排行数量（默认 5）")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command != "run":
        parser.error(f"未知命令：{args.command}")
    try:
        result = run_pipeline(args.data_dir, args.out_dir, top_n=args.top_n)
    except (FileNotFoundError, ValueError, RuntimeError) as exc:
        print(f"运行失败：{exc}", file=sys.stderr)
        return 1

    cleaning = result["cleaning"]
    kpis = result["kpis"]
    verification = result["verification"]
    print("RetailPulse 零售经营分析完成")
    print(
        f"清洗：原始 {cleaning['raw_rows']} 行 → 有效 {kpis['valid_orders']} 笔；"
        f"拒绝 {cleaning['rejected_rows']} 行，移除重复 {cleaning['duplicate_rows_removed']} 行"
    )
    print(
        f"核心指标：净收入 {format_yuan(kpis['net_revenue_cents'])}，"
        f"净毛利率 {format_percent(kpis['net_margin'])}，"
        f"退款率 {format_percent(kpis['refund_rate'])}，"
        f"客单价 {format_yuan(kpis['aov_cents'])}"
    )
    print(f"DuckDB 复算：{'与 pandas 一致' if verification['matched'] else '不一致'}")
    print(f"输出目录：{Path(result['out_dir']).resolve()}")
    print("重点文件：reports/report.md、reports/kpi_summary.json、reports/quality_report.json、reports/figures/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
