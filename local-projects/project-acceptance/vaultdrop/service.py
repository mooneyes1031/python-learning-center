"""VaultDrop 元数据服务：SQLite 存归属与引用计数，磁盘对象按 SHA-256 内容寻址。"""

from __future__ import annotations

import sqlite3
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, BinaryIO, Callable, Iterator

from .blobs import store_stream
from .signing import signed_download_path, verify

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS blobs (
  sha256 TEXT PRIMARY KEY,
  size INTEGER NOT NULL CHECK (size >= 0),
  ref_count INTEGER NOT NULL DEFAULT 0 CHECK (ref_count >= 0),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  sha256 TEXT NOT NULL REFERENCES blobs(sha256),
  size INTEGER NOT NULL CHECK (size >= 0),
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  created_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS files_owner_idx ON files (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS files_sha_idx ON files (sha256);
"""


def _iso_utc(epoch: float | None = None) -> str:
    moment = time.time() if epoch is None else epoch
    return datetime.fromtimestamp(moment, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def clean_filename(name: str) -> str:
    """只保留文件名本身（去掉任何目录部分），限制长度并拒绝控制字符。"""
    if not isinstance(name, str):
        raise ValueError("invalid filename")
    normalized = name.replace("\\", "/")
    cleaned = normalized.rsplit("/", 1)[-1].strip()
    if (
        not cleaned
        or cleaned in {".", ".."}
        or len(cleaned) > 120
        or any(ord(ch) < 32 or ord(ch) == 127 for ch in cleaned)
    ):
        raise ValueError("invalid filename")
    return cleaned


class VaultService:
    def __init__(
        self,
        data_dir: Path | str,
        secret_key: str,
        *,
        max_bytes: int = 20 * 1024 * 1024,
        now_fn: Callable[[], float] | None = None,
    ) -> None:
        if not isinstance(secret_key, str) or not secret_key:
            raise ValueError("secret_key must be a non-empty string")
        if isinstance(max_bytes, bool) or not isinstance(max_bytes, int) or max_bytes < 0:
            raise ValueError("max_bytes must be a non-negative integer")
        self.root = Path(data_dir)
        self.root.mkdir(parents=True, exist_ok=True)
        (self.root / "objects").mkdir(exist_ok=True)
        (self.root / "tmp").mkdir(exist_ok=True)
        self.secret_key = secret_key
        self.max_bytes = max_bytes
        self.db_path = self.root / "vault.db"
        self._now_fn: Callable[[], float] = now_fn or time.time
        self._init_schema()

    # ------------------------------------------------------------------ 连接与事务
    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=5.0, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("PRAGMA busy_timeout = 5000")
        return conn

    def _init_schema(self) -> None:
        conn = self._connect()
        try:
            conn.execute("PRAGMA journal_mode = WAL")
            conn.executescript(SCHEMA_SQL)
        finally:
            conn.close()

    @contextmanager
    def _tx(self) -> Iterator[sqlite3.Connection]:
        conn = self._connect()
        try:
            conn.execute("BEGIN IMMEDIATE")
            yield conn
            conn.execute("COMMIT")
        except BaseException:
            try:
                conn.execute("ROLLBACK")
            except sqlite3.Error:
                pass
            raise
        finally:
            conn.close()

    # ------------------------------------------------------------------ 对象路径
    def _blob_path(self, sha256: str) -> Path:
        return self.root / "objects" / sha256[:2] / sha256

    # ------------------------------------------------------------------ 上传
    def upload(
        self,
        owner_id: str,
        filename: str,
        stream: BinaryIO,
        content_type: str | None = None,
    ) -> dict[str, Any]:
        if not isinstance(owner_id, str) or not owner_id.strip():
            raise ValueError("owner_id must be a non-empty string")
        cleaned = clean_filename(filename)
        media_type = (content_type or "").strip() or "application/octet-stream"
        sha, size = store_stream(stream, self.root, self.max_bytes)
        file_id = uuid.uuid4().hex
        now = _iso_utc(self._now_fn())
        try:
            with self._tx() as conn:
                conn.execute(
                    "INSERT INTO blobs (sha256, size, ref_count, created_at) VALUES (?, ?, 1, ?) "
                    "ON CONFLICT(sha256) DO UPDATE SET ref_count = ref_count + 1",
                    (sha, size, now),
                )
                conn.execute(
                    "INSERT INTO files "
                    "(id, owner_id, filename, sha256, size, content_type, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (file_id, owner_id, cleaned, sha, size, media_type, now),
                )
        except BaseException:
            # 元数据事务失败时，如果对象是本次新建且无人引用，尽量清理物理对象
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT ref_count FROM blobs WHERE sha256 = ?", (sha,)
                ).fetchone()
                if row is None:
                    self._blob_path(sha).unlink(missing_ok=True)
            finally:
                conn.close()
            raise
        return {
            "id": file_id,
            "owner_id": owner_id,
            "filename": cleaned,
            "sha256": sha,
            "size": size,
            "content_type": media_type,
            "created_at": now,
        }

    # ------------------------------------------------------------------ 查询
    def get_file(self, file_id: str) -> dict[str, Any] | None:
        conn = self._connect()
        try:
            row = conn.execute(
                "SELECT * FROM files WHERE id = ? AND deleted_at IS NULL", (file_id,)
            ).fetchone()
            return dict(row) if row is not None else None
        finally:
            conn.close()

    def blob_info(self, sha256: str) -> dict[str, Any] | None:
        conn = self._connect()
        try:
            row = conn.execute("SELECT * FROM blobs WHERE sha256 = ?", (sha256,)).fetchone()
        finally:
            conn.close()
        if row is None:
            return None
        info = dict(row)
        info["object_exists"] = self._blob_path(sha256).is_file()
        return info

    # ------------------------------------------------------------------ 签名 URL
    def create_signed_url(
        self,
        file_id: str,
        owner_id: str,
        *,
        ttl: int = 300,
        now: int | None = None,
    ) -> str:
        record = self.get_file(file_id)
        if record is None or record["owner_id"] != owner_id:
            raise FileNotFoundError("file not found")
        current = int(self._now_fn()) if now is None else now
        return signed_download_path(
            self.secret_key, file_id, owner_id, ttl=ttl, now=current
        )

    def resolve_download(
        self,
        file_id: str,
        owner: str,
        expires: int,
        sig: str,
        *,
        now: int | None = None,
    ) -> tuple[dict[str, Any], Path]:
        """下载前校验：文件不存在或不属于该 owner 抛 FileNotFoundError（404）；
        签名错误或过期抛 PermissionError（403）；永远通过 sha256 定位磁盘对象。"""
        record = self.get_file(file_id)
        if record is None or record["owner_id"] != owner:
            raise FileNotFoundError("file not found")
        current = int(self._now_fn()) if now is None else now
        if not verify(self.secret_key, file_id, owner, expires, sig, now=current):
            raise PermissionError("invalid or expired signature")
        path = self._blob_path(record["sha256"])
        if not path.is_file():
            raise FileNotFoundError("blob missing")
        return record, path

    # ------------------------------------------------------------------ 删除
    def delete_file(self, owner_id: str, file_id: str) -> bool:
        """软删除文件并递减引用计数；返回 True 表示引用归零并清理了磁盘对象。"""
        sha: str
        remaining: int
        with self._tx() as conn:
            row = conn.execute(
                "SELECT sha256 FROM files WHERE id = ? AND owner_id = ? AND deleted_at IS NULL",
                (file_id, owner_id),
            ).fetchone()
            if row is None:
                raise LookupError("file not found")
            sha = str(row["sha256"])
            conn.execute(
                "UPDATE files SET deleted_at = ? WHERE id = ?",
                (_iso_utc(self._now_fn()), file_id),
            )
            conn.execute(
                "UPDATE blobs SET ref_count = ref_count - 1 WHERE sha256 = ?", (sha,)
            )
            remaining = int(
                conn.execute(
                    "SELECT ref_count FROM blobs WHERE sha256 = ?", (sha,)
                ).fetchone()["ref_count"]
            )
        if remaining > 0:
            return False

        # 提交后再确认一次，避免与并发上传的引用计数更新竞争
        with self._tx() as conn:
            row = conn.execute(
                "SELECT ref_count FROM blobs WHERE sha256 = ?", (sha,)
            ).fetchone()
            if row is None or int(row["ref_count"]) > 0:
                return False
        self._blob_path(sha).unlink(missing_ok=True)
        return True
