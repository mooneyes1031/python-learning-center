from __future__ import annotations

import pytest
import sqlalchemy as sa
from alembic import command
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError

from ledger_flow.cli import alembic_config, main
from ledger_flow.orm import Account, Entry, LedgerTransaction
from ledger_flow.repository import (
    LedgerError,
    account_balances,
    create_account,
    create_engine_for,
    create_session_factory,
    get_transaction_with_entries,
    post_deposit,
    post_transfer,
    reconcile,
    sqlite_url_for,
    validate_amount,
)


@pytest.fixture()
def db_path(tmp_path):
    return tmp_path / "orm-ledger.db"


@pytest.fixture()
def config(db_path):
    return alembic_config(sqlite_url_for(str(db_path)))


@pytest.fixture()
def migrated_engine(config, db_path):
    command.upgrade(config, "head")
    engine = create_engine_for(sqlite_url_for(str(db_path)))
    yield engine
    engine.dispose()


@pytest.fixture()
def session(migrated_engine):
    factory = create_session_factory(migrated_engine)
    with factory() as db_session:
        yield db_session


def test_alembic_upgrade_creates_schema_view_indexes_and_version(migrated_engine):
    inspector = inspect(migrated_engine)
    assert {"accounts", "transactions", "entries", "idempotency_keys"} <= set(inspector.get_table_names())
    assert "account_balances" in inspector.get_view_names()
    columns = {column["name"]: column for column in inspector.get_columns("entries")}
    assert columns["memo"]["nullable"] is True
    index_names = {index["name"] for index in inspector.get_indexes("entries")}
    assert {"entries_tx_idx", "entries_account_idx"} <= index_names
    with migrated_engine.connect() as connection:
        assert connection.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one() == "20261201_add_memo"


def test_alembic_downgrade_one_then_base_and_upgrade_again(config, migrated_engine):
    command.downgrade(config, "20261101_init")
    with migrated_engine.connect() as connection:
        columns = {column["name"] for column in inspect(connection).get_columns("entries")}
        assert "memo" not in columns
        assert connection.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one() == "20261101_init"

    command.upgrade(config, "head")
    with migrated_engine.connect() as connection:
        columns = {column["name"] for column in inspect(connection).get_columns("entries")}
        assert "memo" in columns

    command.downgrade(config, "base")
    inspector = inspect(migrated_engine)
    assert "accounts" not in inspector.get_table_names()
    assert "account_balances" not in inspector.get_view_names()

    command.upgrade(config, "head")
    assert "entries" in inspect(migrated_engine).get_table_names()


def test_cli_migrate_upgrades_target_database(tmp_path, capsys):
    database_url = sqlite_url_for(str(tmp_path / "cli-migrate.db"))
    assert main(["migrate", "--url", database_url]) == 0
    output = capsys.readouterr().out
    assert "Alembic 迁移完成" in output
    assert "head" in output

    engine = create_engine_for(database_url)
    try:
        assert "entries" in inspect(engine).get_table_names()
    finally:
        engine.dispose()


def test_orm_deposit_writes_balanced_entries_and_updates_view(session):
    with session.begin():
        cash = create_account(session, "alice", "现金账户", "CNY")
        transaction = post_deposit(session, "alice", cash.id, 100_000, "首次存入", memo="工资", idempotency_key="dep-1")

    loaded = get_transaction_with_entries(session, transaction.id)
    assert loaded is not None
    assert [(entry.direction, entry.amount_cents, entry.memo) for entry in loaded.entries] == [
        ("debit", 100_000, "工资"),
        ("credit", 100_000, "工资"),
    ]
    assert account_balances(session, "alice") == {cash.id: 100_000}
    report = reconcile(session, "alice")
    assert report["balanced"] is True
    assert report["transaction_count"] == 1
    assert report["total_debit_cents"] == report["total_credit_cents"] == 100_000
    assert report["unbalanced_transaction_ids"] == []


def test_orm_transfer_moves_balance_and_respects_ownership(session):
    with session.begin():
        cash = create_account(session, "alice", "现金账户", "CNY")
        savings = create_account(session, "alice", "储蓄账户", "CNY")
        post_deposit(session, "alice", cash.id, 100_000, idempotency_key="dep-1")
    with session.begin():
        tx = post_transfer(session, "alice", cash.id, savings.id, 25_000, "每月储蓄", memo="自动转存")

    assert account_balances(session, "alice") == {cash.id: 75_000, savings.id: 25_000}
    entries = session.scalars(select(Entry).where(Entry.transaction_id == tx.id).order_by(Entry.id)).all()
    assert [(entry.account_id, entry.direction, entry.amount_cents) for entry in entries] == [
        (cash.id, "debit", 25_000),
        (savings.id, "credit", 25_000),
    ]
    assert entries[0].transaction is not None

    session.rollback()
    with pytest.raises(LedgerError) as excinfo:
        with session.begin():
            post_transfer(session, "bob", cash.id, savings.id, 1_000, idempotency_key="bob-1")
    assert excinfo.value.code == "account_not_found"
    assert account_balances(session, "alice") == {cash.id: 75_000, savings.id: 25_000}


def test_insufficient_funds_rolls_back_without_partial_entries(session):
    with session.begin():
        cash = create_account(session, "alice", "现金账户", "CNY")
        savings = create_account(session, "alice", "储蓄账户", "CNY")
        post_deposit(session, "alice", cash.id, 10_000, idempotency_key="dep-1")

    with pytest.raises(LedgerError) as excinfo:
        with session.begin():
            post_transfer(session, "alice", cash.id, savings.id, 20_000, idempotency_key="tr-fail")
    assert excinfo.value.code == "insufficient_funds"

    assert account_balances(session, "alice") == {cash.id: 10_000, savings.id: 0}
    assert len(session.scalars(select(LedgerTransaction)).all()) == 1
    assert len(session.scalars(select(Entry)).all()) == 2


def test_same_account_cross_currency_and_invalid_amount_are_rejected(session):
    with session.begin():
        cny = create_account(session, "alice", "现金账户", "CNY")
        usd = create_account(session, "alice", "美元账户", "USD")
        post_deposit(session, "alice", cny.id, 50_000, idempotency_key="dep-1")
        post_deposit(session, "alice", usd.id, 50_000, idempotency_key="dep-2")

    with pytest.raises(LedgerError) as same:
        with session.begin():
            post_transfer(session, "alice", cny.id, cny.id, 100, idempotency_key="same")
    assert same.value.code == "same_account"

    with pytest.raises(LedgerError) as currency:
        with session.begin():
            post_transfer(session, "alice", cny.id, usd.id, 100, idempotency_key="cross")
    assert currency.value.code == "currency_mismatch"

    for bad in (0, -1, True, 12.5, "100"):
        with pytest.raises(ValueError):
            validate_amount(bad)
    assert account_balances(session, "alice") == {cny.id: 50_000, usd.id: 50_000}


def test_duplicate_idempotency_key_hits_unique_constraint_and_keeps_state(session):
    with session.begin():
        cash = create_account(session, "alice", "现金账户", "CNY")
        post_deposit(session, "alice", cash.id, 30_000, idempotency_key="shared-key")

    with pytest.raises(IntegrityError):
        with session.begin():
            post_deposit(session, "alice", cash.id, 30_000, idempotency_key="shared-key")

    assert len(session.scalars(select(LedgerTransaction)).all()) == 1
    assert len(session.scalars(select(Entry)).all()) == 2
    assert account_balances(session, "alice") == {cash.id: 30_000}


def test_database_constraints_reject_bad_direction_and_non_positive_amount(session):
    with session.begin():
        cash = create_account(session, "alice", "现金账户", "CNY")
        transaction = post_deposit(session, "alice", cash.id, 1_000, idempotency_key="dep-1")

    with pytest.raises(IntegrityError):
        with session.begin():
            session.add(
                Entry(
                    transaction_id=transaction.id,
                    account_id=cash.id,
                    direction="sideways",
                    amount_cents=100,
                )
            )
    with pytest.raises(IntegrityError):
        with session.begin():
            session.add(
                Entry(
                    transaction_id=transaction.id,
                    account_id=cash.id,
                    direction="credit",
                    amount_cents=0,
                )
            )
    assert len(session.scalars(select(Account)).all()) == 2
