from __future__ import annotations

import re
import sqlite3
from collections.abc import Iterator

from fastapi import APIRouter, Depends, Header, Query, Request, Response

from .schemas import AccountCreate, DepositCreate, TransferCreate
from .services import (
    DomainError,
    create_account,
    deposit,
    get_account,
    list_accounts,
    list_entries,
    list_transactions,
    normalize_idempotency_key,
    reconcile,
    transfer,
)

OWNER_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")
router = APIRouter()


def get_db(request: Request) -> Iterator[sqlite3.Connection]:
    connection = request.app.state.db.connect()
    try:
        yield connection
    finally:
        connection.close()


def get_owner(x_owner_id: str | None = Header(default=None, alias="X-Owner-Id")) -> str:
    owner = (x_owner_id or "").strip()
    if not owner:
        raise DomainError(401, "unauthorized", "缺少 X-Owner-Id 请求头")
    if not OWNER_PATTERN.fullmatch(owner):
        raise DomainError(401, "invalid_owner", "X-Owner-Id 格式不合法")
    return owner


def get_idempotency_key(
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> str:
    return normalize_idempotency_key(idempotency_key)


def _mark_replay(response: Response, replayed: bool) -> None:
    if replayed:
        response.headers["Idempotent-Replayed"] = "true"


@router.post("/accounts", status_code=201)
def post_account(
    payload: AccountCreate,
    response: Response,
    owner_id: str = Depends(get_owner),
    idempotency_key: str = Depends(get_idempotency_key),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    result, replayed = create_account(db, owner_id, idempotency_key, payload)
    _mark_replay(response, replayed)
    return result


@router.get("/accounts")
def get_accounts(
    owner_id: str = Depends(get_owner),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    return {"items": list_accounts(db, owner_id)}


@router.get("/accounts/{account_id}")
def get_account_detail(
    account_id: int,
    owner_id: str = Depends(get_owner),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    return get_account(db, owner_id, account_id)


@router.get("/accounts/{account_id}/entries")
def get_account_entries(
    account_id: int,
    cursor: int | None = Query(default=None, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    owner_id: str = Depends(get_owner),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    return list_entries(db, owner_id, account_id, cursor, limit)


@router.post("/deposits", status_code=201)
def post_deposit(
    payload: DepositCreate,
    response: Response,
    owner_id: str = Depends(get_owner),
    idempotency_key: str = Depends(get_idempotency_key),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    result, replayed = deposit(db, owner_id, idempotency_key, payload)
    _mark_replay(response, replayed)
    return result


@router.post("/transfers", status_code=201)
def post_transfer(
    payload: TransferCreate,
    response: Response,
    owner_id: str = Depends(get_owner),
    idempotency_key: str = Depends(get_idempotency_key),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    result, replayed = transfer(db, owner_id, idempotency_key, payload)
    _mark_replay(response, replayed)
    return result


@router.get("/transactions")
def get_transactions(
    cursor: int | None = Query(default=None, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    owner_id: str = Depends(get_owner),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    return list_transactions(db, owner_id, cursor, limit)


@router.get("/reconcile")
def get_reconcile(
    owner_id: str = Depends(get_owner),
    db: sqlite3.Connection = Depends(get_db),
) -> dict:
    return reconcile(db, owner_id)
