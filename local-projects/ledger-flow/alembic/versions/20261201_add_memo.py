"""add nullable memo to entries with safe expand step

Revision ID: 20261201_add_memo
Revises: 20261101_init
Create Date: 2026-12-01 09:00:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "20261201_add_memo"
down_revision = "20261101_init"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # expand 阶段：先加可空列，不阻塞旧代码写入；新代码开始写 memo。
    # 若未来要收紧为 NOT NULL，应另起迁移：分批回填 → CHECK NOT VALID → VALIDATE。
    with op.batch_alter_table("entries") as batch_op:
        batch_op.add_column(sa.Column("memo", sa.String(length=200), nullable=True))


ACCOUNT_BALANCES_VIEW = """
CREATE VIEW account_balances AS
SELECT a.id, a.owner_id, a.name, a.currency, a.created_at,
       COALESCE(SUM(CASE e.direction WHEN 'credit' THEN e.amount_cents ELSE -e.amount_cents END), 0) AS balance_cents
FROM accounts a
LEFT JOIN entries e ON e.account_id = a.id
GROUP BY a.id
"""


def downgrade() -> None:
    # SQLite 的 batch 模式要重建 entries 表；先删掉依赖它的视图，
    # 重建完成后再按同样定义恢复，避免 RENAME 时因视图引用旧表而失败。
    op.execute("DROP VIEW IF EXISTS account_balances")
    with op.batch_alter_table("entries") as batch_op:
        batch_op.drop_column("memo")
    op.execute(ACCOUNT_BALANCES_VIEW)
