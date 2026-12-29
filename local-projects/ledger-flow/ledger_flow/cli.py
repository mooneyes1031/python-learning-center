from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from datetime import UTC, datetime
from pathlib import Path

from fastapi.testclient import TestClient

from .main import create_app


def _owner(user: str) -> dict[str, str]:
    return {"X-Owner-Id": user}


def run_demo(out_dir: Path) -> dict:
    """用固定脚本跑一遍真实 HTTP 路由，生成对账报告与 OpenAPI 文档。"""

    out_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="ledger-flow-demo-") as tmp:
        app = create_app(str(Path(tmp) / "demo.db"))
        with TestClient(app) as client:
            owner = _owner("demo")
            cash = client.post(
                "/api/accounts",
                json={"name": "现金账户", "currency": "CNY"},
                headers={**owner, "Idempotency-Key": "account-cash"},
            )
            savings = client.post(
                "/api/accounts",
                json={"name": "储蓄账户", "currency": "CNY"},
                headers={**owner, "Idempotency-Key": "account-savings"},
            )
            cash.raise_for_status()
            savings.raise_for_status()
            cash_id = cash.json()["id"]
            savings_id = savings.json()["id"]

            deposit_one = client.post(
                "/api/deposits",
                json={"account_id": cash_id, "amount_cents": 100_000, "description": "首次存入"},
                headers={**owner, "Idempotency-Key": "deposit-1"},
            )
            deposit_one.raise_for_status()

            transfer_body = {
                "from_account_id": cash_id,
                "to_account_id": savings_id,
                "amount_cents": 25_000,
                "description": "每月储蓄",
            }
            transfer_one = client.post(
                "/api/transfers",
                json=transfer_body,
                headers={**owner, "Idempotency-Key": "transfer-1"},
            )
            replay = client.post(
                "/api/transfers",
                json=transfer_body,
                headers={**owner, "Idempotency-Key": "transfer-1"},
            )
            deposit_two = client.post(
                "/api/deposits",
                json={"account_id": cash_id, "amount_cents": 50_000, "description": "追加存入"},
                headers={**owner, "Idempotency-Key": "deposit-2"},
            )
            transfer_one.raise_for_status()
            replay.raise_for_status()
            deposit_two.raise_for_status()

            reconcile_response = client.get("/api/reconcile", headers=owner)
            reconcile_response.raise_for_status()
            report = reconcile_response.json()
            report["demo"] = {
                "generated_at": datetime.now(UTC).isoformat(timespec="seconds"),
                "generated_by": "python -m ledger_flow demo",
                "replayed_transaction_id": replay.json()["transaction_id"],
                "replayed_same_body": replay.json() == transfer_one.json(),
                "replay_header": replay.headers.get("Idempotent-Replayed"),
            }
            report["recent_transactions"] = client.get("/api/transactions", headers=owner).json()
            openapi = app.openapi()

    report_path = out_dir / "reconcile_report.json"
    openapi_path = out_dir / "openapi.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    openapi_path.write_text(json.dumps(openapi, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def alembic_config(database_url: str):
    """构造 Alembic Config：显式传入地址优先于环境变量与 alembic.ini。"""

    from alembic.config import Config

    project_root = Path(__file__).resolve().parent.parent
    config = Config(str(project_root / "alembic.ini"))
    config.set_main_option("script_location", str(project_root / "alembic"))
    config.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))
    config.attributes["database_url"] = database_url
    return config


def run_alembic_upgrade(database_url: str, revision: str = "head") -> None:
    from alembic import command

    command.upgrade(alembic_config(database_url), revision)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="ledger_flow", description="LedgerFlow 命令行工具")
    subparsers = parser.add_subparsers(dest="command", required=True)
    demo = subparsers.add_parser("demo", help="运行一次复式记账演示并生成对账报告")
    demo.add_argument("--out-dir", default="reports", help="报告输出目录，默认 reports")
    migrate = subparsers.add_parser("migrate", help="用 Alembic 把 ORM 数据库升级到指定 revision")
    migrate.add_argument(
        "--url",
        default=None,
        help="SQLAlchemy 数据库地址；默认读取 LEDGER_ALEMBIC_URL，否则 sqlite:///ledger-flow.db",
    )
    migrate.add_argument("--revision", default="head", help="目标 revision，默认 head")
    args = parser.parse_args(argv)

    if args.command == "migrate":
        database_url = args.url or os.getenv("LEDGER_ALEMBIC_URL") or "sqlite:///ledger-flow.db"
        run_alembic_upgrade(database_url, args.revision)
        print(f"Alembic 迁移完成：{args.revision}（{database_url}）")
        return 0

    if args.command == "demo":
        out_dir = Path(args.out_dir)
        if not out_dir.is_absolute():
            out_dir = Path.cwd() / out_dir
        report = run_demo(out_dir)
        accounts = "，".join(
            f"{item['name']} ¥{item['balance_cents'] / 100:,.2f}" for item in report["accounts"]
        )
        print("LedgerFlow 演示完成")
        print(
            f"交易 {report['transaction_count']} 笔，分录 {report['entry_count']} 条，"
            f"借方合计 ¥{report['total_debit_cents'] / 100:,.2f}，"
            f"贷方合计 ¥{report['total_credit_cents'] / 100:,.2f}"
        )
        print(f"对账结果：{'账本平衡' if report['balanced'] else '存在不平交易'}")
        print(f"账户余额：{accounts}")
        print(f"重复幂等请求未新增交易：{report['demo']['replayed_same_body']}")
        print(f"输出目录：{out_dir}")
        print("重点文件：reports/reconcile_report.json、reports/openapi.json")
        return 0 if report["balanced"] else 1
    parser.print_help()
    return 2


if __name__ == "__main__":
    sys.exit(main())
