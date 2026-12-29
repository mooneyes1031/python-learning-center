"""HMAC 签名下载 URL：绑定 file_id、owner_id 与过期时间，恒定时间比较。"""

from __future__ import annotations

import hashlib
import hmac
import time
from urllib.parse import urlencode


def sign(secret: str, file_id: str, owner_id: str, expires: int) -> str:
    message = f"{file_id}:{owner_id}:{expires}".encode()
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def verify(
    secret: str,
    file_id: str,
    owner_id: str,
    expires: int,
    sig: str,
    *,
    now: int | None = None,
) -> bool:
    """校验签名与过期时间；过期（expires < now）或任何字段被改动都返回 False。"""
    if isinstance(expires, bool) or not isinstance(expires, int):
        return False
    if not isinstance(sig, str):
        return False
    current = int(time.time()) if now is None else now
    if expires < current:
        return False
    expected = sign(secret, file_id, owner_id, expires)
    return hmac.compare_digest(expected, sig)


def signed_download_path(
    secret: str,
    file_id: str,
    owner_id: str,
    ttl: int = 300,
    *,
    now: int | None = None,
) -> str:
    """生成 `/files/<file_id>/content?owner=&expires=&sig=` 形式的只读下载路径。"""
    if isinstance(ttl, bool) or not isinstance(ttl, int) or ttl <= 0:
        raise ValueError("ttl must be a positive integer")
    current = int(time.time()) if now is None else now
    expires = current + ttl
    query = urlencode(
        {
            "owner": owner_id,
            "expires": expires,
            "sig": sign(secret, file_id, owner_id, expires),
        }
    )
    return f"/files/{file_id}/content?{query}"
