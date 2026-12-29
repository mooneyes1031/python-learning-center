"""基于 SQLite 的任务存储：原子抢占、租约续期、重试/死信迁移与事件审计。"""

from __future__ import annotations

import json
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .retry import RetryPolicy

STATUSES = ("queued", "running", "succeeded", "dead")

SCHEMA_SQL = """
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  queue TEXT NOT NULL DEFAULT 'default',
  task TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  run_at TEXT NOT NULL,
  locked_by TEXT,
  lease_expires_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS jobs_claim_idx ON jobs (status, queue, run_at);
CREATE INDEX IF NOT EXISTS jobs_lease_idx ON jobs (status, lease_expires_at);

CREATE TABLE IF NOT EXISTS job_results (
  job_id INTEGER PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 0,
  worker_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);
"""

CLAIM_SQL = """
UPDATE jobs
SET status = 'running',
    locked_by = ?,
    lease_expires_at = ?,
    attempts = attempts + 1,
    updated_at = ?
WHERE id = (
  SELECT id FROM jobs
  WHERE queue = ?
    AND (
      (status = 'queued' AND run_at <= ?)
      OR (status = 'running' AND lease_expires_at <= ?)
    )
  ORDER BY run_at, id
  LIMIT 1
)
RETURNING id, queue, task, payload, attempts, max_attempts, locked_by, lease_expires_at
"""


def format_ts(epoch: float) -> str:
    """把 epoch 秒转成定宽 UTC ISO 字符串，保证 SQLite 字符串比较与时间顺序一致。"""
    return datetime.fromtimestamp(epoch, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def parse_ts(value: str) -> float:
    """解析 `format_ts` 生成的 UTC 时间字符串为 epoch 秒。"""
    return (
        datetime.strptime(value, "%Y-%m-%dT%H:%M:%S.%fZ")
        .replace(tzinfo=timezone.utc)
        .timestamp()
    )


def _now(now: float | None) -> float:
    return time.time() if now is None else float(now)


class QueueStore:
    """每个实例持有独立 SQLite 连接；并发 worker 各自创建实例指向同一数据库文件。"""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = str(db_path)
        self._conn = sqlite3.connect(self.db_path, isolation_level=None, timeout=5.0)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA busy_timeout = 5000")
        self._conn.execute("PRAGMA foreign_keys = ON")
        self._conn.executescript(SCHEMA_SQL)

    def close(self) -> None:
        self._conn.close()

    def __enter__(self) -> "QueueStore":
        return self

    def __exit__(self, *exc_info: object) -> None:
        self.close()

    # ------------------------------------------------------------------ 内部工具
    def _event(
        self,
        job_id: int,
        event_type: str,
        attempt: int,
        worker_id: str | None,
        detail: str | None,
        created_at: str,
    ) -> None:
        self._conn.execute(
            "INSERT INTO job_events (job_id, type, attempt, worker_id, detail, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (job_id, event_type, attempt, worker_id, detail, created_at),
        )

    def _job_from_row(self, row: sqlite3.Row | None) -> dict[str, Any] | None:
        if row is None:
            return None
        job = dict(row)
        job["payload"] = json.loads(job["payload"])
        return job

    # ------------------------------------------------------------------ 生产者
    def enqueue(
        self,
        task: str,
        payload: dict[str, Any] | None = None,
        *,
        queue: str = "default",
        max_attempts: int = 5,
        run_at: float | None = None,
        now: float | None = None,
    ) -> int:
        if not isinstance(task, str) or not task.strip():
            raise ValueError("task must be a non-empty string")
        if not isinstance(queue, str) or not queue.strip():
            raise ValueError("queue must be a non-empty string")
        if isinstance(max_attempts, bool) or not isinstance(max_attempts, int) or max_attempts < 1:
            raise ValueError("max_attempts must be an integer >= 1")
        now_epoch = _now(now)
        run_epoch = now_epoch if run_at is None else float(run_at)
        now_s = format_ts(now_epoch)
        payload_text = json.dumps(
            {} if payload is None else payload, ensure_ascii=False, sort_keys=True
        )
        conn = self._conn
        conn.execute("BEGIN IMMEDIATE")
        try:
            cur = conn.execute(
                "INSERT INTO jobs "
                "(queue, task, payload, status, attempts, max_attempts, run_at, created_at, updated_at) "
                "VALUES (?, ?, ?, 'queued', 0, ?, ?, ?, ?)",
                (queue, task, payload_text, max_attempts, format_ts(run_epoch), now_s, now_s),
            )
            job_id = int(cur.lastrowid)
            self._event(job_id, "enqueued", 0, None, None, now_s)
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        return job_id

    # ------------------------------------------------------------------ 查询
    def get_job(self, job_id: int) -> dict[str, Any] | None:
        row = self._conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        return self._job_from_row(row)

    def get_result(self, job_id: int) -> Any | None:
        row = self._conn.execute(
            "SELECT value FROM job_results WHERE job_id = ?", (job_id,)
        ).fetchone()
        if row is None:
            return None
        return json.loads(row["value"])

    def events(self, job_id: int | None = None) -> list[dict[str, Any]]:
        if job_id is None:
            rows = self._conn.execute("SELECT * FROM job_events ORDER BY id").fetchall()
        else:
            rows = self._conn.execute(
                "SELECT * FROM job_events WHERE job_id = ? ORDER BY id", (job_id,)
            ).fetchall()
        return [dict(row) for row in rows]

    # ------------------------------------------------------------------ 抢占与租约
    def claim_next(
        self,
        worker_id: str,
        queue: str = "default",
        *,
        now: float | None = None,
        lease_seconds: float = 30.0,
    ) -> dict[str, Any] | None:
        """原子抢占：到点的 queued 任务，或租约已过期的 running 任务。"""
        if lease_seconds <= 0:
            raise ValueError("lease_seconds must be positive")
        now_epoch = _now(now)
        now_s = format_ts(now_epoch)
        lease_until = format_ts(now_epoch + lease_seconds)
        conn = self._conn
        conn.execute("BEGIN IMMEDIATE")
        try:
            previous = conn.execute(
                "SELECT id, status FROM jobs "
                "WHERE queue = ? AND ("
                "(status = 'queued' AND run_at <= ?) "
                "OR (status = 'running' AND lease_expires_at <= ?)"
                ") ORDER BY run_at, id LIMIT 1",
                (queue, now_s, now_s),
            ).fetchone()
            row = conn.execute(
                CLAIM_SQL, (worker_id, lease_until, now_s, queue, now_s, now_s)
            ).fetchone()
            if row is None:
                conn.rollback()
                return None
            if previous is not None and previous["status"] == "running":
                self._event(row["id"], "lease_expired", row["attempts"], None, None, now_s)
            self._event(row["id"], "claimed", row["attempts"], worker_id, None, now_s)
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        claimed = self._job_from_row(row)
        assert claimed is not None
        claimed["worker_id"] = claimed.pop("locked_by")
        return claimed

    def renew_lease(
        self,
        job_id: int,
        worker_id: str,
        *,
        now: float | None = None,
        lease_seconds: float = 30.0,
    ) -> bool:
        """只有当前租约持有者能续期；返回 False 表示租约已被接管或任务已结束。"""
        if lease_seconds <= 0:
            raise ValueError("lease_seconds must be positive")
        now_epoch = _now(now)
        cur = self._conn.execute(
            "UPDATE jobs SET lease_expires_at = ?, updated_at = ? "
            "WHERE id = ? AND status = 'running' AND locked_by = ?",
            (format_ts(now_epoch + lease_seconds), format_ts(now_epoch), job_id, worker_id),
        )
        return cur.rowcount == 1

    def release_lease(self, job_id: int, worker_id: str, *, now: float | None = None) -> bool:
        """优雅停机时主动把未完成任务退回 queued，让其他 worker 立即接管。"""
        now_s = format_ts(_now(now))
        conn = self._conn
        conn.execute("BEGIN IMMEDIATE")
        try:
            cur = conn.execute(
                "UPDATE jobs SET status = 'queued', locked_by = NULL, lease_expires_at = NULL, "
                "updated_at = ? WHERE id = ? AND status = 'running' AND locked_by = ?",
                (now_s, job_id, worker_id),
            )
            if cur.rowcount != 1:
                conn.rollback()
                return False
            row = conn.execute("SELECT attempts FROM jobs WHERE id = ?", (job_id,)).fetchone()
            self._event(job_id, "released", int(row["attempts"]), worker_id, None, now_s)
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        return True

    # ------------------------------------------------------------------ 结果与失败迁移
    def record_result(self, job_id: int, value: Any, *, now: float | None = None) -> bool:
        """幂等写入结果：job_id 主键冲突时不覆盖已有结果，返回 False。"""
        now_s = format_ts(_now(now))
        cur = self._conn.execute(
            "INSERT INTO job_results (job_id, value, created_at) VALUES (?, ?, ?) "
            "ON CONFLICT(job_id) DO NOTHING",
            (job_id, json.dumps(value, ensure_ascii=False, sort_keys=True), now_s),
        )
        return cur.rowcount == 1

    def complete(
        self,
        job_id: int,
        worker_id: str,
        value: Any = None,
        *,
        now: float | None = None,
    ) -> bool:
        """持有租约的 worker 标记成功，并在同一事务里幂等写入结果。"""
        now_s = format_ts(_now(now))
        conn = self._conn
        conn.execute("BEGIN IMMEDIATE")
        try:
            row = conn.execute(
                "SELECT attempts FROM jobs WHERE id = ? AND status = 'running' AND locked_by = ?",
                (job_id, worker_id),
            ).fetchone()
            if row is None:
                conn.rollback()
                return False
            conn.execute(
                "INSERT INTO job_results (job_id, value, created_at) VALUES (?, ?, ?) "
                "ON CONFLICT(job_id) DO NOTHING",
                (job_id, json.dumps(value, ensure_ascii=False, sort_keys=True), now_s),
            )
            cur = conn.execute(
                "UPDATE jobs SET status = 'succeeded', locked_by = NULL, lease_expires_at = NULL, "
                "updated_at = ? WHERE id = ? AND status = 'running' AND locked_by = ?",
                (now_s, job_id, worker_id),
            )
            if cur.rowcount != 1:
                conn.rollback()
                return False
            self._event(job_id, "succeeded", int(row["attempts"]), worker_id, None, now_s)
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        return True

    def fail(
        self,
        job_id: int,
        worker_id: str,
        error: BaseException | str,
        *,
        retryable: bool,
        policy: RetryPolicy,
        now: float | None = None,
        rand: float = 0.5,
    ) -> str | None:
        """持有租约的 worker 记录失败：可重试且未达上限回 queued，否则进 dead。"""
        now_epoch = _now(now)
        now_s = format_ts(now_epoch)
        detail = f"{type(error).__name__}: {error}" if isinstance(error, BaseException) else str(error)
        conn = self._conn
        conn.execute("BEGIN IMMEDIATE")
        try:
            row = conn.execute(
                "SELECT attempts, max_attempts FROM jobs "
                "WHERE id = ? AND status = 'running' AND locked_by = ?",
                (job_id, worker_id),
            ).fetchone()
            if row is None:
                conn.rollback()
                return None
            attempts = int(row["attempts"])
            if retryable and attempts < int(row["max_attempts"]):
                delay = policy.delay_for(attempts, rand)
                cur = conn.execute(
                    "UPDATE jobs SET status = 'queued', locked_by = NULL, lease_expires_at = NULL, "
                    "run_at = ?, last_error = ?, updated_at = ? "
                    "WHERE id = ? AND status = 'running' AND locked_by = ?",
                    (format_ts(now_epoch + delay), detail, now_s, job_id, worker_id),
                )
                if cur.rowcount != 1:
                    conn.rollback()
                    return None
                self._event(
                    job_id, "retried", attempts, worker_id, f"{detail} (delay={delay:.2f}s)", now_s
                )
                conn.commit()
                return "queued"
            cur = conn.execute(
                "UPDATE jobs SET status = 'dead', locked_by = NULL, lease_expires_at = NULL, "
                "last_error = ?, updated_at = ? "
                "WHERE id = ? AND status = 'running' AND locked_by = ?",
                (detail, now_s, job_id, worker_id),
            )
            if cur.rowcount != 1:
                conn.rollback()
                return None
            self._event(job_id, "dead", attempts, worker_id, detail, now_s)
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        return "dead"

    # ------------------------------------------------------------------ 可观测性
    def stats(self, *, now: float | None = None) -> dict[str, Any]:
        now_epoch = _now(now)
        counts = {status: 0 for status in STATUSES}
        for row in self._conn.execute("SELECT status, COUNT(*) AS n FROM jobs GROUP BY status"):
            counts[row["status"]] = int(row["n"])
        row = self._conn.execute(
            "SELECT MIN(created_at) AS oldest FROM jobs WHERE status = 'queued'"
        ).fetchone()
        oldest = row["oldest"] if row is not None else None
        return {
            "counts": counts,
            "oldest_queued_seconds": None if oldest is None else max(0.0, now_epoch - parse_ts(oldest)),
        }
