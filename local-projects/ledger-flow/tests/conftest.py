from __future__ import annotations

import hashlib

import pytest
from fastapi.testclient import TestClient

from ledger_flow.main import create_app


def stable_key(*parts: object) -> str:
    """HTTP 头必须是 ASCII，测试默认幂等键用摘要生成而不是直接拼接中文。"""

    raw = "|".join(str(part) for part in parts)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


@pytest.fixture()
def app(tmp_path):
    return create_app(str(tmp_path / "ledger.db"))


@pytest.fixture()
def client(app):
    with TestClient(app) as test_client:
        yield test_client


def owner_headers(owner: str = "alice", key: str | None = None, **extra: str) -> dict[str, str]:
    headers = {"X-Owner-Id": owner, **extra}
    if key is not None:
        headers["Idempotency-Key"] = key
    return headers


def create_account(
    client: TestClient,
    owner: str = "alice",
    name: str = "现金账户",
    key: str | None = None,
    currency: str = "CNY",
):
    return client.post(
        "/api/accounts",
        json={"name": name, "currency": currency},
        headers=owner_headers(owner, key or f"account-{stable_key(owner, name, currency)}"),
    )


def deposit(
    client: TestClient,
    account_id: int,
    amount_cents: int,
    owner: str = "alice",
    key: str | None = None,
    description: str = "测试存入",
):
    return client.post(
        "/api/deposits",
        json={"account_id": account_id, "amount_cents": amount_cents, "description": description},
        headers=owner_headers(owner, key or f"dep-{stable_key(account_id, amount_cents, description)}"),
    )


def transfer(
    client: TestClient,
    from_account_id: int,
    to_account_id: int,
    amount_cents: int,
    owner: str = "alice",
    key: str | None = None,
    description: str = "测试转账",
):
    return client.post(
        "/api/transfers",
        json={
            "from_account_id": from_account_id,
            "to_account_id": to_account_id,
            "amount_cents": amount_cents,
            "description": description,
        },
        headers=owner_headers(
            owner,
            key
            or f"tr-{stable_key(from_account_id, to_account_id, amount_cents, description)}",
        ),
    )
