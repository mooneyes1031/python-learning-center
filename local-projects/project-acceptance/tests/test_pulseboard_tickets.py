"""PulseBoard 票据验收：HMAC 签名、过期边界、字段篡改与一次性作废。"""

from __future__ import annotations

import threading
import time
from concurrent.futures import ThreadPoolExecutor

import pytest

from pulseboard import TicketStore, issue_ticket, verify_ticket

NOW = 1_800_000_000


def test_ticket_round_trip_expiry_boundary_and_tamper_rejection() -> None:
    secret = "pulse-secret"
    ticket = issue_ticket(secret, "u1", ttl=30, now=NOW)
    parts = ticket.split(":")
    assert len(parts) == 4
    user_id, expires_raw, nonce, sig = parts
    assert user_id == "u1"
    assert int(expires_raw) == NOW + 30
    assert len(nonce) >= 8
    assert len(sig) == 64

    assert verify_ticket(secret, ticket, now=NOW) == "u1"
    # 到期边界：expires == now 仍然有效；再过一秒拒绝
    assert verify_ticket(secret, ticket, now=NOW + 30) == "u1"
    assert verify_ticket(secret, ticket, now=NOW + 31) is None

    # 换密钥、改 user_id / expires / nonce / 签名都不能通过
    assert verify_ticket("another-secret", ticket, now=NOW) is None
    assert verify_ticket(secret, f"u2:{expires_raw}:{nonce}:{sig}", now=NOW) is None
    assert verify_ticket(secret, f"u1:{int(expires_raw) + 1}:{nonce}:{sig}", now=NOW) is None
    assert verify_ticket(secret, f"u1:{expires_raw}:{nonce}x:{sig}", now=NOW) is None
    tampered = sig[:-1] + ("0" if sig[-1] != "0" else "1")
    assert verify_ticket(secret, f"u1:{expires_raw}:{nonce}:{tampered}", now=NOW) is None

    # 同一用户每次签发的 nonce 不同
    other = issue_ticket(secret, "u1", ttl=30, now=NOW)
    assert other != ticket
    assert verify_ticket(secret, other, now=NOW) == "u1"


def test_ticket_validates_arguments_and_rejects_malformed_input() -> None:
    secret = "pulse-secret"
    for bad_ticket in [
        "",
        "abc",
        "u1:123:nonce",
        "u1:not-an-int:nonce:sig",
        "u1:99999999999:nonce:签名",
        ":99999999999:nonce:sig",
        "u1:99999999999::sig",
        None,
        123,
    ]:
        assert verify_ticket(secret, bad_ticket, now=NOW) is None  # type: ignore[arg-type]

    with pytest.raises(ValueError):
        issue_ticket(secret, "bad:id", now=NOW)
    with pytest.raises(ValueError):
        issue_ticket(secret, "", now=NOW)
    with pytest.raises(ValueError):
        issue_ticket(secret, "u1", ttl=0, now=NOW)
    with pytest.raises(ValueError):
        issue_ticket(secret, "u1", ttl=-5, now=NOW)
    with pytest.raises(ValueError):
        issue_ticket("", "u1", now=NOW)
    with pytest.raises(ValueError):
        TicketStore("pulse-secret", ttl=0)


def test_ticket_store_consumes_once_and_rejects_expired() -> None:
    clock = {"now": float(NOW)}
    store = TicketStore("pulse-secret", ttl=30, now_fn=lambda: clock["now"])

    ticket = store.issue("u1")
    assert verify_ticket("pulse-secret", ticket, now=int(clock["now"])) == "u1"
    assert store.consume(ticket) == "u1"
    assert store.consume(ticket) is None

    # 过期票据直接拒绝，不进入已用集合
    expired = store.issue("u2")
    clock["now"] += 31.0
    assert store.consume(expired) is None
    clock["now"] = float(NOW)
    assert store.consume(expired) == "u2"

    # 已用集合按过期时间清理：时间推进到过期之后，旧票据仍被拒绝，新票据可正常使用
    clock["now"] += 40.0
    assert store.consume(ticket) is None
    fresh = store.issue("u3")
    assert store.consume(fresh) == "u3"


def test_ticket_store_consume_is_atomic_across_threads() -> None:
    store = TicketStore("pulse-secret", ttl=30, now_fn=lambda: float(NOW))
    ticket = store.issue("alice")
    barrier = threading.Barrier(4)

    def worker() -> str | None:
        barrier.wait(timeout=2)
        return store.consume(ticket)

    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(worker) for _ in range(4)]
        results = [future.result(timeout=5) for future in futures]

    assert results.count("alice") == 1
    assert results.count(None) == 3
    # 真实时钟下签发的票据（不注入 now_fn）也能正常使用
    live_store = TicketStore("pulse-secret")
    live_ticket = live_store.issue(f"user-{int(time.time())}")
    assert live_store.consume(live_ticket).startswith("user-")
