from __future__ import annotations

import sqlite3
from pathlib import Path

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


class Database:
    """SQLite 连接工厂与迁移执行器。

    每个请求调用 connect() 拿到独立连接，避免多线程共享同一连接；
    所有写事务使用 BEGIN IMMEDIATE，在并发下先拿写锁再读余额。
    """

    def __init__(self, path: str | Path) -> None:
        self.path = str(path)
        if self.path != ":memory:":
            Path(self.path).expanduser().resolve().parent.mkdir(parents=True, exist_ok=True)

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path, timeout=5.0, isolation_level=None)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 5000")
        return connection

    def migrate(self) -> list[str]:
        """按文件名顺序执行尚未应用的迁移，每个迁移文件在独立事务中提交。"""

        applied_now: list[str] = []
        connection = self.connect()
        try:
            connection.execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations ("
                "version TEXT PRIMARY KEY, "
                "applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))"
            )
            applied = {
                row["version"] for row in connection.execute("SELECT version FROM schema_migrations")
            }
            for migration in sorted(MIGRATIONS_DIR.glob("*.sql")):
                if migration.name in applied:
                    continue
                sql = migration.read_text(encoding="utf-8")
                version = migration.name.replace("'", "''")
                try:
                    connection.executescript(
                        "BEGIN IMMEDIATE;\n"
                        f"{sql}\n"
                        f"INSERT INTO schema_migrations (version) VALUES ('{version}');\n"
                        "COMMIT;"
                    )
                except sqlite3.Error:
                    if connection.in_transaction:
                        connection.rollback()
                    raise
                applied_now.append(migration.name)
        finally:
            connection.close()
        return applied_now

    def check_writable(self) -> None:
        """就绪探针：在真实数据库上开写事务并回滚，确认可写。"""

        connection = self.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("CREATE TABLE IF NOT EXISTS _readiness_probe (id INTEGER PRIMARY KEY)")
            connection.execute("INSERT INTO _readiness_probe DEFAULT VALUES")
            connection.rollback()
        finally:
            connection.close()
