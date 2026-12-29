"""initial ledger schema

Revision ID: 20261101_init
Revises:
Create Date: 2026-11-01 09:00:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "20261101_init"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "accounts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("owner_id", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("owner_id", "name", name="uq_accounts_owner_name"),
        sa.CheckConstraint("length(currency) = 3", name="ck_accounts_currency_len"),
    )
    op.create_table(
        "transactions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("owner_id", sa.String(length=80), nullable=False),
        sa.Column("idempotency_key", sa.String(length=120), nullable=False),
        sa.Column("request_hash", sa.String(length=64), nullable=False),
        sa.Column("description", sa.String(length=200), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "owner_id", "idempotency_key", name="uq_transactions_owner_idempotency"
        ),
    )
    op.create_table(
        "entries",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("transaction_id", sa.Integer(), nullable=False),
        sa.Column("account_id", sa.Integer(), nullable=False),
        sa.Column("direction", sa.String(length=6), nullable=False),
        sa.Column("amount_cents", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.CheckConstraint("direction IN ('debit', 'credit')", name="ck_entries_direction"),
        sa.CheckConstraint("amount_cents > 0", name="ck_entries_amount_positive"),
        sa.ForeignKeyConstraint(["account_id"], ["accounts.id"]),
        sa.ForeignKeyConstraint(["transaction_id"], ["transactions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("entries_tx_idx", "entries", ["transaction_id"], unique=False)
    op.create_index("entries_account_idx", "entries", ["account_id", "id"], unique=False)
    op.create_table(
        "idempotency_keys",
        sa.Column("owner_id", sa.String(length=80), nullable=False),
        sa.Column("key", sa.String(length=120), nullable=False),
        sa.Column("request_hash", sa.String(length=64), nullable=False),
        sa.Column("response_body", sa.Text(), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("owner_id", "key"),
    )
    op.execute(
        """
        CREATE VIEW account_balances AS
        SELECT a.id, a.owner_id, a.name, a.currency, a.created_at,
               COALESCE(SUM(CASE e.direction WHEN 'credit' THEN e.amount_cents ELSE -e.amount_cents END), 0) AS balance_cents
        FROM accounts a
        LEFT JOIN entries e ON e.account_id = a.id
        GROUP BY a.id
        """
    )


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS account_balances")
    op.drop_table("idempotency_keys")
    op.drop_index("entries_account_idx", table_name="entries")
    op.drop_index("entries_tx_idx", table_name="entries")
    op.drop_table("entries")
    op.drop_table("transactions")
    op.drop_table("accounts")
