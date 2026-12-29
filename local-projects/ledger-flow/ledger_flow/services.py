from __future__ import annotations

import hashlib
import json
import sqlite3
from typing import Any

from .schemas import AccountCreate, DepositCreate, TransferCreate

SYSTEM_OWNER = "__system__"


class DomainError(Exception):
    """可预期的业务错误：由路由层统一映射为 JSON 错误体。"""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def normalize_idempotency_key(raw: str | None) -> str:
    if raw is None or not raw.strip():
        raise DomainError(400, "missing_idempotency_key", "写操作必须带 Idempotency-Key 请求头")
    key = raw.strip()
    if len(key) > 80:
        raise DomainError(400, "invalid_idempotency_key", "Idempotency-Key 长度不能超过 80")
    return key


def request_hash(operation: str, payload: dict[str, Any]) -> str:
    canonical = json.dumps(
        {"op": operation, **payload},
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _begin(connection: sqlite3.Connection) -> None:
    try:
        connection.execute("BEGIN IMMEDIATE")
    except sqlite3.OperationalError as exc:
        raise DomainError(503, "database_busy", "数据库正忙，请稍后重试") from exc


def _replay(
    connection: sqlite3.Connection,
    owner_id: str,
    key: str,
    digest: str,
) -> tuple[dict[str, Any], bool] | None:
    existing = connection.execute(
        'SELECT request_hash, response_body FROM idempotency_keys WHERE owner_id = ? AND "key" = ?',
        (owner_id, key),
    ).fetchone()
    if existing is None:
        return None
    if existing["request_hash"] != digest:
        raise DomainError(409, "idempotency_conflict", "同一个幂等键对应了不同的请求内容")
    connection.rollback()
    return json.loads(existing["response_body"]), True


def _save_replay(
    connection: sqlite3.Connection,
    owner_id: str,
    key: str,
    digest: str,
    response: dict[str, Any],
) -> None:
    connection.execute(
        'INSERT INTO idempotency_keys (owner_id, "key", request_hash, response_body) VALUES (?, ?, ?, ?)',
        (owner_id, key, digest, json.dumps(response, ensure_ascii=False, separators=(",", ":"))),
    )


def _account_or_404(connection: sqlite3.Connection, owner_id: str, account_id: int) -> sqlite3.Row:
    row = connection.execute(
        "SELECT id, owner_id, name, currency, created_at, balance_cents "
        "FROM account_balances WHERE id = ? AND owner_id = ?",
        (account_id, owner_id),
    ).fetchone()
    if row is None:
        raise DomainError(404, "account_not_found", "账户不存在")
    return row


def _funding_account(connection: sqlite3.Connection, currency: str) -> int:
    name = f"funding:{currency}"
    connection.execute(
        "INSERT OR IGNORE INTO accounts (owner_id, name, currency) VALUES (?, ?, ?)",
        (SYSTEM_OWNER, name, currency),
    )
    row = connection.execute(
        "SELECT id FROM accounts WHERE owner_id = ? AND name = ?",
        (SYSTEM_OWNER, name),
    ).fetchone()
    assert row is not None
    return int(row["id"])


def create_account(
    connection: sqlite3.Connection,
    owner_id: str,
    key: str,
    payload: AccountCreate,
) -> tuple[dict[str, Any], bool]:
    digest = request_hash("account.create", payload.model_dump())
    _begin(connection)
    try:
        replay = _replay(connection, owner_id, key, digest)
        if replay is not None:
            return replay

        try:
            cursor = connection.execute(
                "INSERT INTO accounts (owner_id, name, currency) VALUES (?, ?, ?)",
                (owner_id, payload.name, payload.currency),
            )
        except sqlite3.IntegrityError as exc:
            raise DomainError(409, "account_exists", "同名账户已存在") from exc

        row = _account_or_404(connection, owner_id, int(cursor.lastrowid))
        response = {
            "id": row["id"],
            "owner_id": row["owner_id"],
            "name": row["name"],
            "currency": row["currency"],
            "balance_cents": row["balance_cents"],
            "created_at": row["created_at"],
        }
        _save_replay(connection, owner_id, key, digest, response)
        connection.commit()
        return response, False
    except BaseException:
        if connection.in_transaction:
            connection.rollback()
        raise


def list_accounts(connection: sqlite3.Connection, owner_id: str) -> list[dict[str, Any]]:
    rows = connection.execute(
        "SELECT id, owner_id, name, currency, balance_cents, created_at "
        "FROM account_balances WHERE owner_id = ? ORDER BY id",
        (owner_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def get_account(connection: sqlite3.Connection, owner_id: str, account_id: int) -> dict[str, Any]:
    return dict(_account_or_404(connection, owner_id, account_id))


def deposit(
    connection: sqlite3.Connection,
    owner_id: str,
    key: str,
    payload: DepositCreate,
) -> tuple[dict[str, Any], bool]:
    digest = request_hash("deposit", payload.model_dump())
    _begin(connection)
    try:
        replay = _replay(connection, owner_id, key, digest)
        if replay is not None:
            return replay

        account = _account_or_404(connection, owner_id, payload.account_id)
        funding_id = _funding_account(connection, account["currency"])
        cursor = connection.execute(
            "INSERT INTO transactions (owner_id, idempotency_key, request_hash, description) "
            "VALUES (?, ?, ?, ?)",
            (owner_id, key, digest, payload.description or "存入资金"),
        )
        transaction_id = int(cursor.lastrowid)
        connection.executemany(
            "INSERT INTO entries (transaction_id, account_id, direction, amount_cents) VALUES (?, ?, ?, ?)",
            [
                (transaction_id, funding_id, "debit", payload.amount_cents),
                (transaction_id, account["id"], "credit", payload.amount_cents),
            ],
        )
        response = {
            "transaction_id": transaction_id,
            "account_id": account["id"],
            "amount_cents": payload.amount_cents,
            "balance_cents": int(account["balance_cents"]) + payload.amount_cents,
            "currency": account["currency"],
        }
        _save_replay(connection, owner_id, key, digest, response)
        connection.commit()
        return response, False
    except BaseException:
        if connection.in_transaction:
            connection.rollback()
        raise


def transfer(
    connection: sqlite3.Connection,
    owner_id: str,
    key: str,
    payload: TransferCreate,
) -> tuple[dict[str, Any], bool]:
    digest = request_hash("transfer", payload.model_dump())
    _begin(connection)
    try:
        replay = _replay(connection, owner_id, key, digest)
        if replay is not None:
            return replay

        if payload.from_account_id == payload.to_account_id:
            raise DomainError(422, "same_account", "不能给同一个账户转账")

        source = _account_or_404(connection, owner_id, payload.from_account_id)
        target = _account_or_404(connection, owner_id, payload.to_account_id)
        if source["currency"] != target["currency"]:
            raise DomainError(422, "currency_mismatch", "转出与转入账户币种必须一致")
        if int(source["balance_cents"]) < payload.amount_cents:
            raise DomainError(409, "insufficient_funds", "账户余额不足")

        cursor = connection.execute(
            "INSERT INTO transactions (owner_id, idempotency_key, request_hash, description) "
            "VALUES (?, ?, ?, ?)",
            (owner_id, key, digest, payload.description or "账户转账"),
        )
        transaction_id = int(cursor.lastrowid)
        connection.executemany(
            "INSERT INTO entries (transaction_id, account_id, direction, amount_cents) VALUES (?, ?, ?, ?)",
            [
                (transaction_id, source["id"], "debit", payload.amount_cents),
                (transaction_id, target["id"], "credit", payload.amount_cents),
            ],
        )
        response = {
            "transaction_id": transaction_id,
            "from_account_id": source["id"],
            "to_account_id": target["id"],
            "amount_cents": payload.amount_cents,
            "from_balance": int(source["balance_cents"]) - payload.amount_cents,
            "to_balance": int(target["balance_cents"]) + payload.amount_cents,
            "currency": source["currency"],
        }
        _save_replay(connection, owner_id, key, digest, response)
        connection.commit()
        return response, False
    except BaseException:
        if connection.in_transaction:
            connection.rollback()
        raise


def list_entries(
    connection: sqlite3.Connection,
    owner_id: str,
    account_id: int,
    cursor: int | None,
    limit: int,
) -> dict[str, Any]:
    _account_or_404(connection, owner_id, account_id)
    rows = connection.execute(
        "SELECT e.id, e.transaction_id, e.account_id, e.direction, e.amount_cents, e.created_at "
        "FROM entries e JOIN accounts a ON a.id = e.account_id "
        "WHERE e.account_id = ? AND a.owner_id = ? AND (? IS NULL OR e.id < ?) "
        "ORDER BY e.id DESC LIMIT ?",
        (account_id, owner_id, cursor, cursor, limit + 1),
    ).fetchall()
    has_more = len(rows) > limit
    items = [dict(row) for row in rows[:limit]]
    return {
        "items": items,
        "next_cursor": items[-1]["id"] if has_more and items else None,
    }


def list_transactions(
    connection: sqlite3.Connection,
    owner_id: str,
    cursor: int | None,
    limit: int,
) -> dict[str, Any]:
    rows = connection.execute(
        "SELECT t.id, t.description, t.created_at, "
        "COALESCE(SUM(CASE WHEN e.direction = 'debit' THEN e.amount_cents ELSE 0 END), 0) AS amount_cents, "
        "COUNT(e.id) AS entry_count "
        "FROM transactions t JOIN entries e ON e.transaction_id = t.id "
        "WHERE t.owner_id = ? AND (? IS NULL OR t.id < ?) "
        "GROUP BY t.id ORDER BY t.id DESC LIMIT ?",
        (owner_id, cursor, cursor, limit + 1),
    ).fetchall()
    has_more = len(rows) > limit
    items = [dict(row) for row in rows[:limit]]
    return {
        "items": items,
        "next_cursor": items[-1]["id"] if has_more and items else None,
    }


def reconcile(connection: sqlite3.Connection, owner_id: str) -> dict[str, Any]:
    unbalanced = [
        int(row["transaction_id"])
        for row in connection.execute(
            "SELECT t.id AS transaction_id "
            "FROM transactions t JOIN entries e ON e.transaction_id = t.id "
            "WHERE t.owner_id = ? "
            "GROUP BY t.id "
            "HAVING SUM(CASE e.direction WHEN 'debit' THEN e.amount_cents ELSE -e.amount_cents END) != 0 "
            "ORDER BY t.id",
            (owner_id,),
        )
    ]
    totals = connection.execute(
        "SELECT "
        "COUNT(DISTINCT t.id) AS transaction_count, "
        "COUNT(e.id) AS entry_count, "
        "COALESCE(SUM(CASE WHEN e.direction = 'debit' THEN e.amount_cents ELSE 0 END), 0) AS total_debit_cents, "
        "COALESCE(SUM(CASE WHEN e.direction = 'credit' THEN e.amount_cents ELSE 0 END), 0) AS total_credit_cents "
        "FROM transactions t JOIN entries e ON e.transaction_id = t.id "
        "WHERE t.owner_id = ?",
        (owner_id,),
    ).fetchone()
    accounts = list_accounts(connection, owner_id)
    return {
        "owner_id": owner_id,
        "balanced": not unbalanced and totals["total_debit_cents"] == totals["total_credit_cents"],
        "transaction_count": int(totals["transaction_count"]),
        "entry_count": int(totals["entry_count"]),
        "total_debit_cents": int(totals["total_debit_cents"]),
        "total_credit_cents": int(totals["total_credit_cents"]),
        "unbalanced_transaction_ids": unbalanced,
        "accounts": [
            {
                "id": row["id"],
                "name": row["name"],
                "currency": row["currency"],
                "balance_cents": row["balance_cents"],
            }
            for row in accounts
        ],
    }
