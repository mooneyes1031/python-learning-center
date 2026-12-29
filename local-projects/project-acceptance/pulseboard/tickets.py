"""一次性 WebSocket 连接票据：HMAC 签名 + 过期时间 + 内存防重放。"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
import time
from typing import Callable


def _validate_secret(secret: str) -> None:
    if not isinstance(secret, str) or not secret:
        raise ValueError("secret must be a non-empty string")


def _validate_user_id(user_id: str) -> str:
    if not isinstance(user_id, str):
        raise ValueError("user_id must be a string")
    if not user_id or len(user_id) > 64 or ":" in user_id:
        raise ValueError("invalid user_id")
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in user_id):
        raise ValueError("invalid user_id")
    return user_id


def _sign(secret: str, payload: str) -> str:
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()


def issue_ticket(
    secret: str,
    user_id: str,
    ttl: int = 30,
    now: int | None = None,
) -> str:
    """签发 `user_id:expires:nonce:sig` 形式的短时票据。"""
    _validate_secret(secret)
    _validate_user_id(user_id)
    if isinstance(ttl, bool) or not isinstance(ttl, int) or ttl <= 0:
        raise ValueError("ttl must be a positive integer")
    current = int(time.time()) if now is None else now
    expires = current + ttl
    nonce = secrets.token_urlsafe(8)
    payload = f"{user_id}:{expires}:{nonce}"
    return f"{payload}:{_sign(secret, payload)}"


def verify_ticket(secret: str, ticket: str, now: int | None = None) -> str | None:
    """校验签名与过期时间；合法返回 user_id，否则返回 None（不区分失败原因）。"""
    if not isinstance(secret, str) or not secret or not isinstance(ticket, str):
        return None
    try:
        user_id, expires_raw, nonce, sig = ticket.split(":", 3)
        expires = int(expires_raw)
    except ValueError:
        return None
    if not user_id or not nonce or not sig:
        return None
    current = int(time.time()) if now is None else now
    # expires == now 仍有效；只有严格过期（expires < now）才拒绝
    if expires < current:
        return None
    payload = f"{user_id}:{expires}:{nonce}"
    expected = _sign(secret, payload)
    try:
        valid = hmac.compare_digest(expected.encode(), sig.encode())
    except (UnicodeError, TypeError):
        return None
    return user_id if valid else None


class TicketStore:
    """线程安全的内存票据仓库：签发、校验并作废 nonce（一次性使用）。

    多进程/多实例部署时需把已用 nonce 换成共享存储（如 Redis SETNX），
    这里为保证本机可独立验收只使用内存 + 锁。
    """

    def __init__(
        self,
        secret: str,
        ttl: int = 30,
        *,
        now_fn: Callable[[], float] | None = None,
    ) -> None:
        _validate_secret(secret)
        if isinstance(ttl, bool) or not isinstance(ttl, int) or ttl <= 0:
            raise ValueError("ttl must be a positive integer")
        self.secret = secret
        self.ttl = ttl
        self._now_fn = now_fn or time.time
        self._lock = threading.Lock()
        self._used: dict[str, int] = {}

    def _now(self, now: int | None) -> int:
        return int(self._now_fn()) if now is None else now

    def _prune(self, current: int) -> None:
        expired = [nonce for nonce, expires in self._used.items() if expires < current]
        for nonce in expired:
            del self._used[nonce]

    def issue(self, user_id: str, *, now: int | None = None) -> str:
        _validate_user_id(user_id)
        return issue_ticket(self.secret, user_id, ttl=self.ttl, now=self._now(now))

    def consume(self, ticket: str, *, now: int | None = None) -> str | None:
        """一次完成校验 + 作废；同一票据第二次调用返回 None（并发下也只有一个成功）。"""
        current = self._now(now)
        user_id = verify_ticket(self.secret, ticket, now=current)
        if user_id is None:
            return None
        try:
            _, expires_raw, nonce, _ = ticket.split(":", 3)
            expires = int(expires_raw)
        except ValueError:
            return None
        with self._lock:
            self._prune(current)
            if nonce in self._used:
                return None
            self._used[nonce] = expires
        return user_id
