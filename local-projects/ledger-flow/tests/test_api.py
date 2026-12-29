from __future__ import annotations

import pytest

from conftest import create_account, deposit, owner_headers, transfer


def test_healthz_and_readyz_are_ok(client):
    health = client.get("/healthz")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json() == {"status": "ready", "database": "ok"}


def test_readyz_returns_503_when_database_is_unavailable(client, app, tmp_path):
    original_path = app.state.db.path
    app.state.db.path = str(tmp_path)  # 指向目录：SQLite 无法打开写入
    try:
        response = client.get("/readyz")
    finally:
        app.state.db.path = original_path
    assert response.status_code == 503
    assert response.json() == {"status": "not_ready", "database": "unavailable"}
    assert original_path not in response.text


def test_owner_header_is_required_and_validated(client):
    missing = client.get("/api/accounts")
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "unauthorized"
    assert missing.json()["error"]["request_id"]
    assert missing.headers["X-Request-ID"]

    for bad_owner in ("bad owner", "-leading", "x" * 65, "alice/bob", "alice:bob"):
        response = client.get("/api/accounts", headers=owner_headers(bad_owner))
        assert response.status_code == 401, bad_owner
        assert response.json()["error"]["code"] == "invalid_owner"


def test_missing_idempotency_key_is_rejected_with_400(client):
    response = client.post(
        "/api/accounts",
        json={"name": "现金账户", "currency": "CNY"},
        headers=owner_headers("alice"),
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "missing_idempotency_key"

    blank = client.post(
        "/api/accounts",
        json={"name": "现金账户", "currency": "CNY"},
        headers=owner_headers("alice", "   "),
    )
    assert blank.status_code == 400
    assert blank.json()["error"]["code"] == "missing_idempotency_key"

    too_long = client.post(
        "/api/accounts",
        json={"name": "现金账户", "currency": "CNY"},
        headers=owner_headers("alice", "k" * 81),
    )
    assert too_long.status_code == 400
    assert too_long.json()["error"]["code"] == "invalid_idempotency_key"


def test_create_account_list_and_get(client):
    created = create_account(client, name="  现金账户  ", key="acc-1")
    assert created.status_code == 201
    assert created.headers.get("Idempotent-Replayed") is None
    body = created.json()
    assert body["id"] > 0
    assert body["owner_id"] == "alice"
    assert body["name"] == "现金账户"
    assert body["currency"] == "CNY"
    assert body["balance_cents"] == 0
    assert body["created_at"].endswith("Z")

    listed = client.get("/api/accounts", headers=owner_headers("alice"))
    assert listed.status_code == 200
    assert listed.json()["items"] == [body]

    detail = client.get(f"/api/accounts/{body['id']}", headers=owner_headers("alice"))
    assert detail.status_code == 200
    assert detail.json() == body


def test_account_creation_is_idempotent_and_conflicts_on_different_body(client):
    first = create_account(client, name="现金账户", key="acc-1")
    replay = create_account(client, name="现金账户", key="acc-1")
    assert replay.status_code == 201
    assert replay.headers["Idempotent-Replayed"] == "true"
    assert replay.json() == first.json()

    conflict = client.post(
        "/api/accounts",
        json={"name": "另一个名称", "currency": "CNY"},
        headers=owner_headers("alice", "acc-1"),
    )
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "idempotency_conflict"

    listed = client.get("/api/accounts", headers=owner_headers("alice"))
    assert len(listed.json()["items"]) == 1


def test_duplicate_account_name_returns_409(client):
    assert create_account(client, name="现金账户", key="acc-1").status_code == 201
    duplicate = create_account(client, name="现金账户", key="acc-2")
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "account_exists"


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "现金账户", "currency": "CNY", "extra": 1},
        {"name": "现金账户", "currency": "cny"},
        {"name": "现金账户", "currency": "RMB1"},
        {"name": "   ", "currency": "CNY"},
        {"currency": "CNY"},
    ],
)
def test_account_payload_validation_returns_422(client, payload):
    response = client.post(
        "/api/accounts",
        json=payload,
        headers=owner_headers("alice", "acc-invalid"),
    )
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert error["details"]
    assert error["request_id"] == response.headers["X-Request-ID"]


def test_other_owner_cannot_read_account(client):
    account = create_account(client, owner="alice", name="现金账户").json()
    response = client.get(f"/api/accounts/{account['id']}", headers=owner_headers("bob"))
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "account_not_found"

    entries = client.get(f"/api/accounts/{account['id']}/entries", headers=owner_headers("bob"))
    assert entries.status_code == 404


def test_deposit_creates_balanced_entries_and_hides_system_account(client):
    account = create_account(client).json()
    response = deposit(client, account["id"], 10_000, key="dep-1")
    assert response.status_code == 201
    result = response.json()
    assert result["transaction_id"] == 1
    assert result["account_id"] == account["id"]
    assert result["amount_cents"] == 10_000
    assert result["balance_cents"] == 10_000
    assert result["currency"] == "CNY"

    detail = client.get(f"/api/accounts/{account['id']}", headers=owner_headers("alice")).json()
    assert detail["balance_cents"] == 10_000
    accounts = client.get("/api/accounts", headers=owner_headers("alice")).json()["items"]
    assert [item["id"] for item in accounts] == [account["id"]]

    entries = client.get(
        f"/api/accounts/{account['id']}/entries",
        headers=owner_headers("alice"),
    ).json()["items"]
    assert len(entries) == 1
    assert entries[0]["direction"] == "credit"
    assert entries[0]["amount_cents"] == 10_000
    assert entries[0]["transaction_id"] == result["transaction_id"]

    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["balanced"] is True
    assert report["transaction_count"] == 1
    assert report["entry_count"] == 2
    assert report["total_debit_cents"] == 10_000
    assert report["total_credit_cents"] == 10_000
    assert report["unbalanced_transaction_ids"] == []

    with client.app.state.db.connect() as connection:
        funding_entries = connection.execute(
            "SELECT e.direction, e.amount_cents, a.owner_id FROM entries e "
            "JOIN accounts a ON a.id = e.account_id WHERE e.transaction_id = ? ORDER BY e.id",
            (result["transaction_id"],),
        ).fetchall()
    assert [(row["direction"], row["amount_cents"], row["owner_id"]) for row in funding_entries] == [
        ("debit", 10_000, "__system__"),
        ("credit", 10_000, "alice"),
    ]


def test_deposit_idempotency_replay_and_conflict(client):
    account = create_account(client).json()
    first = deposit(client, account["id"], 10_000, key="dep-1")
    replay = deposit(client, account["id"], 10_000, key="dep-1")
    assert replay.status_code == 201
    assert replay.headers["Idempotent-Replayed"] == "true"
    assert replay.json() == first.json()

    conflict = deposit(client, account["id"], 20_000, key="dep-1")
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "idempotency_conflict"

    detail = client.get(f"/api/accounts/{account['id']}", headers=owner_headers("alice")).json()
    assert detail["balance_cents"] == 10_000
    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["transaction_count"] == 1


@pytest.mark.parametrize("amount", ["100", 100.0, True, 0, -5, None])
def test_deposit_rejects_non_strict_or_non_positive_amounts(client, amount):
    account = create_account(client).json()
    response = client.post(
        "/api/deposits",
        json={"account_id": account["id"], "amount_cents": amount},
        headers=owner_headers("alice", "dep-bad"),
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_deposit_rejects_unknown_account(client):
    response = deposit(client, 999, 100, key="dep-missing")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "account_not_found"


def test_transfer_moves_money_and_updates_balances(client):
    cash = create_account(client, name="现金账户").json()
    savings = create_account(client, name="储蓄账户").json()
    assert deposit(client, cash["id"], 10_000, key="dep-1").status_code == 201

    response = transfer(client, cash["id"], savings["id"], 2_500, key="tr-1")
    assert response.status_code == 201
    assert response.headers.get("Idempotent-Replayed") is None
    result = response.json()
    assert result["from_account_id"] == cash["id"]
    assert result["to_account_id"] == savings["id"]
    assert result["amount_cents"] == 2_500
    assert result["from_balance"] == 7_500
    assert result["to_balance"] == 2_500

    cash_detail = client.get(f"/api/accounts/{cash['id']}", headers=owner_headers("alice")).json()
    savings_detail = client.get(f"/api/accounts/{savings['id']}", headers=owner_headers("alice")).json()
    assert cash_detail["balance_cents"] == 7_500
    assert savings_detail["balance_cents"] == 2_500

    cash_entries = client.get(
        f"/api/accounts/{cash['id']}/entries", headers=owner_headers("alice")
    ).json()["items"]
    assert [(item["direction"], item["amount_cents"]) for item in cash_entries] == [
        ("debit", 2_500),
        ("credit", 10_000),
    ]

    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["balanced"] is True
    assert report["transaction_count"] == 2
    assert report["entry_count"] == 4
    assert report["total_debit_cents"] == report["total_credit_cents"] == 12_500
    assert [item["balance_cents"] for item in report["accounts"]] == [7_500, 2_500]


def test_transfer_insufficient_funds_leaves_no_partial_writes(client):
    cash = create_account(client, name="现金账户").json()
    savings = create_account(client, name="储蓄账户").json()
    deposit(client, cash["id"], 1_000, key="dep-1")

    response = transfer(client, cash["id"], savings["id"], 1_001, key="tr-fail")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "insufficient_funds"

    cash_detail = client.get(f"/api/accounts/{cash['id']}", headers=owner_headers("alice")).json()
    savings_detail = client.get(f"/api/accounts/{savings['id']}", headers=owner_headers("alice")).json()
    assert cash_detail["balance_cents"] == 1_000
    assert savings_detail["balance_cents"] == 0

    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["transaction_count"] == 1
    assert report["entry_count"] == 2
    with client.app.state.db.connect() as connection:
        failed_rows = connection.execute(
            "SELECT COUNT(*) AS count FROM transactions WHERE idempotency_key = 'tr-fail'"
        ).fetchone()
        keys = connection.execute(
            'SELECT COUNT(*) AS count FROM idempotency_keys WHERE "key" = ?',
            ("tr-fail",),
        ).fetchone()
    assert failed_rows["count"] == 0
    assert keys["count"] == 0


def test_transfer_same_account_is_rejected(client):
    cash = create_account(client).json()
    deposit(client, cash["id"], 5_000, key="dep-1")
    response = transfer(client, cash["id"], cash["id"], 100, key="tr-same")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "same_account"
    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["transaction_count"] == 1


def test_transfer_rejects_missing_or_foreign_target(client):
    alice_cash = create_account(client, owner="alice", name="现金账户").json()
    bob_cash = create_account(client, owner="bob", name="现金账户").json()
    deposit(client, alice_cash["id"], 5_000, key="dep-1")

    for target in (999, bob_cash["id"]):
        response = transfer(client, alice_cash["id"], target, 100, key=f"tr-missing-{target}")
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "account_not_found"

    assert client.get(f"/api/accounts/{bob_cash['id']}", headers=owner_headers("bob")).json()["balance_cents"] == 0
    assert client.get("/api/reconcile", headers=owner_headers("alice")).json()["transaction_count"] == 1


def test_transfer_rejects_currency_mismatch(client):
    cny = create_account(client, name="人民币账户", currency="CNY").json()
    usd = create_account(client, name="美元账户", currency="USD").json()
    deposit(client, cny["id"], 5_000, key="dep-cny")
    deposit(client, usd["id"], 5_000, key="dep-usd")

    response = transfer(client, cny["id"], usd["id"], 100, key="tr-mixed")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "currency_mismatch"

    assert client.get(f"/api/accounts/{cny['id']}", headers=owner_headers("alice")).json()["balance_cents"] == 5_000
    assert client.get(f"/api/accounts/{usd['id']}", headers=owner_headers("alice")).json()["balance_cents"] == 5_000


def test_transfer_idempotency_replays_stored_response_even_after_balance_changes(client):
    cash = create_account(client, name="现金账户").json()
    savings = create_account(client, name="储蓄账户").json()
    deposit(client, cash["id"], 10_000, key="dep-1")
    first = transfer(client, cash["id"], savings["id"], 10_000, key="tr-1")
    assert first.status_code == 201
    assert first.json()["from_balance"] == 0

    deposit(client, cash["id"], 5_000, key="dep-2")
    replay = transfer(client, cash["id"], savings["id"], 10_000, key="tr-1")
    assert replay.status_code == 201
    assert replay.headers["Idempotent-Replayed"] == "true"
    assert replay.json() == first.json()

    conflict = transfer(client, cash["id"], savings["id"], 9_999, key="tr-1")
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "idempotency_conflict"

    # 同一个幂等键跨操作类型也不允许复用
    cross_op = deposit(client, cash["id"], 100, key="tr-1")
    assert cross_op.status_code == 409
    assert cross_op.json()["error"]["code"] == "idempotency_conflict"

    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["transaction_count"] == 3
    assert [item["balance_cents"] for item in report["accounts"]] == [5_000, 10_000]


def test_accounts_and_reports_are_isolated_between_owners(client):
    alice = create_account(client, owner="alice", name="现金账户").json()
    bob = create_account(client, owner="bob", name="现金账户").json()
    assert alice["id"] != bob["id"]
    assert alice["owner_id"] == "alice"
    deposit(client, alice["id"], 10_000, owner="alice", key="shared-key")
    deposit(client, bob["id"], 20_000, owner="bob", key="shared-key")

    alice_report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    bob_report = client.get("/api/reconcile", headers=owner_headers("bob")).json()
    assert alice_report["accounts"][0]["balance_cents"] == 10_000
    assert bob_report["accounts"][0]["balance_cents"] == 20_000
    assert [item["id"] for item in client.get("/api/accounts", headers=owner_headers("alice")).json()["items"]] == [
        alice["id"]
    ]


def test_entries_cursor_pagination_returns_every_entry_once(client):
    cash = create_account(client).json()
    savings = create_account(client, name="储蓄账户").json()
    for index in range(5):
        deposit(client, cash["id"], 1_000 + index, key=f"dep-{index}")
    transfer(client, cash["id"], savings["id"], 500, key="tr-1")
    deposit(client, cash["id"], 2_000, key="dep-last")

    seen: list[int] = []
    cursor: int | None = None
    pages = 0
    while True:
        params = {"limit": 2}
        if cursor is not None:
            params["cursor"] = cursor
        response = client.get(
            f"/api/accounts/{cash['id']}/entries",
            params=params,
            headers=owner_headers("alice"),
        )
        assert response.status_code == 200
        body = response.json()
        pages += 1
        seen.extend(item["id"] for item in body["items"])
        cursor = body["next_cursor"]
        if cursor is None:
            break
        assert pages < 10

    assert pages == 4
    assert len(seen) == 7
    assert seen == sorted(seen, reverse=True)
    assert len(set(seen)) == 7

    # 在翻页过程中插入新分录，也不会重复或跳过旧数据
    first_page = client.get(
        f"/api/accounts/{cash['id']}/entries",
        params={"limit": 2},
        headers=owner_headers("alice"),
    ).json()
    deposit(client, cash["id"], 9_999, key="dep-concurrent")
    second_page = client.get(
        f"/api/accounts/{cash['id']}/entries",
        params={"limit": 2, "cursor": first_page["next_cursor"]},
        headers=owner_headers("alice"),
    ).json()
    overlap = {item["id"] for item in first_page["items"]} & {item["id"] for item in second_page["items"]}
    assert overlap == set()
    assert second_page["items"][0]["id"] < first_page["next_cursor"]


@pytest.mark.parametrize("query", [{"limit": 0}, {"limit": 101}, {"cursor": 0}, {"limit": "abc"}])
def test_entries_query_validation_returns_422(client, query):
    cash = create_account(client).json()
    response = client.get(
        f"/api/accounts/{cash['id']}/entries",
        params=query,
        headers=owner_headers("alice"),
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_transactions_pagination_includes_amount_and_entry_count(client):
    cash = create_account(client).json()
    savings = create_account(client, name="储蓄账户").json()
    deposit(client, cash["id"], 10_000, key="dep-1", description="首次存入")
    transfer(client, cash["id"], savings["id"], 2_500, key="tr-1", description="储蓄")
    deposit(client, savings["id"], 3_000, key="dep-2", description="追加")

    first = client.get("/api/transactions", params={"limit": 2}, headers=owner_headers("alice")).json()
    assert len(first["items"]) == 2
    assert first["items"][0]["amount_cents"] == 3_000
    assert first["items"][0]["entry_count"] == 2
    assert first["items"][1]["amount_cents"] == 2_500
    assert first["next_cursor"] == first["items"][-1]["id"]

    second = client.get(
        "/api/transactions",
        params={"limit": 2, "cursor": first["next_cursor"]},
        headers=owner_headers("alice"),
    ).json()
    assert len(second["items"]) == 1
    assert second["items"][0]["description"] == "首次存入"
    assert second["next_cursor"] is None


def test_reconcile_empty_ledger_is_balanced(client):
    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report == {
        "owner_id": "alice",
        "balanced": True,
        "transaction_count": 0,
        "entry_count": 0,
        "total_debit_cents": 0,
        "total_credit_cents": 0,
        "unbalanced_transaction_ids": [],
        "accounts": [],
    }


def test_reconcile_detects_tampered_transaction(client, app):
    cash = create_account(client).json()
    savings = create_account(client, name="储蓄账户").json()
    deposit(client, cash["id"], 10_000, key="dep-1")
    transfer(client, cash["id"], savings["id"], 2_500, key="tr-1")

    with app.state.db.connect() as connection:
        connection.execute(
            "INSERT INTO entries (transaction_id, account_id, direction, amount_cents) VALUES (2, ?, 'credit', 100)",
            (cash["id"],),
        )

    report = client.get("/api/reconcile", headers=owner_headers("alice")).json()
    assert report["balanced"] is False
    assert report["unbalanced_transaction_ids"] == [2]
    assert report["total_credit_cents"] - report["total_debit_cents"] == 100


def test_migrations_are_recorded_and_idempotent(client, app):
    assert app.state.db.migrate() == []
    with app.state.db.connect() as connection:
        rows = connection.execute("SELECT version FROM schema_migrations ORDER BY version").fetchall()
        assert [row["version"] for row in rows] == ["001_init.sql"]
        indexes = {
            row["name"]
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'entries'"
            )
        }
    assert {"entries_tx_idx", "entries_account_idx"} <= indexes


def test_request_id_is_echoed_or_generated_on_errors(client):
    custom = client.get("/healthz", headers={"X-Request-ID": "trace-123"})
    assert custom.headers["X-Request-ID"] == "trace-123"

    generated = client.get("/healthz")
    assert len(generated.headers["X-Request-ID"]) == 16

    error = client.get("/api/accounts", headers={"X-Request-ID": "trace-error"})
    assert error.status_code == 401
    assert error.headers["X-Request-ID"] == "trace-error"
    assert error.json()["error"]["request_id"] == "trace-error"


def test_openapi_documents_core_routes(client):
    schema = client.get("/openapi.json").json()
    assert schema["info"]["title"] == "LedgerFlow"
    for path in (
        "/healthz",
        "/readyz",
        "/api/accounts",
        "/api/accounts/{account_id}",
        "/api/accounts/{account_id}/entries",
        "/api/deposits",
        "/api/transfers",
        "/api/transactions",
        "/api/reconcile",
    ):
        assert path in schema["paths"], path


def test_demo_cli_writes_balanced_reports(tmp_path, capsys):
    from ledger_flow.cli import main

    out_dir = tmp_path / "reports"
    exit_code = main(["demo", "--out-dir", str(out_dir)])
    assert exit_code == 0

    report = json.loads((out_dir / "reconcile_report.json").read_text(encoding="utf-8"))
    assert report["balanced"] is True
    assert report["transaction_count"] == 3
    assert report["entry_count"] == 6
    assert report["total_debit_cents"] == report["total_credit_cents"] == 175_000
    assert [(item["name"], item["balance_cents"]) for item in report["accounts"]] == [
        ("现金账户", 125_000),
        ("储蓄账户", 25_000),
    ]
    assert report["demo"]["replayed_same_body"] is True
    assert report["demo"]["replay_header"] == "true"
    assert report["demo"]["replayed_transaction_id"] == 2
    assert report["recent_transactions"]["items"][0]["amount_cents"] == 50_000
    assert len(report["recent_transactions"]["items"]) == 3

    openapi = json.loads((out_dir / "openapi.json").read_text(encoding="utf-8"))
    assert "/api/transfers" in openapi["paths"]
    output = capsys.readouterr().out
    assert "LedgerFlow 演示完成" in output
    assert "账本平衡" in output
    assert "125,000" not in output  # 金额按元展示，不直接暴露“分”
    assert "1,250.00" in output


import json  # noqa: E402  （放在末尾便于阅读，供 demo 测试读取 JSON）
