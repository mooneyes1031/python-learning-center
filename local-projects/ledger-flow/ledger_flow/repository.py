"""SQLAlchemy 2.0 服务层。

这里刻意把事务边界放在调用方（session.begin() / commit / rollback），
Repository 函数只做校验、查询与 flush，不私自 commit：
- 每个请求或后台任务通过 sessionmaker 创建独立 Session；
- 查询用 select() 风格，列表/详情用 selectinload 预加载分录，避免 N+1；
- 余额校验与写分录在同一事务里完成，失败时整体回滚，不会留下单边分录。

真实 PostgreSQL 环境下可把余额判断写成带条件的 UPDATE ... WHERE balance >= ?
并检查 rowcount；本项目在 SQLite 上用分录聚合演示同一业务约束，
对应的条件更新模式见课程「SQLAlchemy 2.0：会话、事务与查询边界」。
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import Engine, case, create_engine, event, func, select, text
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session, sessionmaker, selectinload

from .orm import Account, Entry, LedgerTransaction, utc_now_iso

SYSTEM_OWNER = "__system__"


class LedgerError(Exception):
    """可预期的业务错误，code 与 HTTP 层的错误码保持一致。"""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def create_engine_for(url: str) -> Engine:
    """创建 Engine，并为 SQLite 打开外键约束。"""

    engine = create_engine(url, pool_pre_ping=True)
    if engine.dialect.name == "sqlite":

        @event.listens_for(engine, "connect")
        def _enable_sqlite_foreign_keys(dbapi_connection: Any, _connection_record: Any) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys = ON")
            cursor.close()

    return engine


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)


def sqlite_url_for(path: str) -> str:
    """把文件路径转成 SQLAlchemy 的 sqlite URL（兼容 Windows 盘符与空格）。"""

    return URL.create("sqlite", database=str(path)).render_as_string(hide_password=False)


def validate_amount(amount_cents: Any) -> int:
    if isinstance(amount_cents, bool) or not isinstance(amount_cents, int) or amount_cents <= 0:
        raise ValueError("amount_cents must be a positive integer")
    return amount_cents


def create_account(session: Session, owner_id: str, name: str, currency: str) -> Account:
    clean_name = name.strip()
    if not 1 <= len(clean_name) <= 60:
        raise LedgerError("invalid_account_name", "账户名长度必须在 1 到 60 之间")
    if not (isinstance(currency, str) and len(currency) == 3 and currency.isupper() and currency.isalpha()):
        raise LedgerError("invalid_currency", "币种必须是 3 位大写字母")
    account = Account(
        owner_id=owner_id,
        name=clean_name,
        currency=currency,
        created_at=utc_now_iso(),
    )
    session.add(account)
    session.flush()
    return account


def _owned_account(session: Session, owner_id: str, account_id: int) -> Account:
    account = session.scalar(
        select(Account).where(Account.id == account_id, Account.owner_id == owner_id)
    )
    if account is None:
        raise LedgerError("account_not_found", "账户不存在")
    return account


def _funding_account(session: Session, currency: str) -> Account:
    name = f"funding:{currency}"
    account = session.scalar(
        select(Account).where(Account.owner_id == SYSTEM_OWNER, Account.name == name)
    )
    if account is None:
        account = Account(
            owner_id=SYSTEM_OWNER,
            name=name,
            currency=currency,
            created_at=utc_now_iso(),
        )
        session.add(account)
        session.flush()
    return account


def _balance_cents(session: Session, account_id: int) -> int:
    signed = case((Entry.direction == "credit", Entry.amount_cents), else_=-Entry.amount_cents)
    balance = session.scalar(
        select(func.coalesce(func.sum(signed), 0)).where(Entry.account_id == account_id)
    )
    return int(balance or 0)


def _new_transaction(
    session: Session,
    owner_id: str,
    idempotency_key: str | None,
    description: str,
) -> LedgerTransaction:
    transaction = LedgerTransaction(
        owner_id=owner_id,
        idempotency_key=idempotency_key or uuid.uuid4().hex,
        request_hash="",
        description=description,
        created_at=utc_now_iso(),
    )
    session.add(transaction)
    return transaction


def post_deposit(
    session: Session,
    owner_id: str,
    account_id: int,
    amount_cents: int,
    description: str = "",
    memo: str | None = None,
    idempotency_key: str | None = None,
) -> LedgerTransaction:
    validate_amount(amount_cents)
    account = _owned_account(session, owner_id, account_id)
    funding = _funding_account(session, account.currency)
    transaction = _new_transaction(session, owner_id, idempotency_key, description or "存入资金")
    created_at = utc_now_iso()
    session.add_all(
        [
            Entry(
                transaction=transaction,
                account_id=funding.id,
                direction="debit",
                amount_cents=amount_cents,
                memo=memo,
                created_at=created_at,
            ),
            Entry(
                transaction=transaction,
                account_id=account.id,
                direction="credit",
                amount_cents=amount_cents,
                memo=memo,
                created_at=created_at,
            ),
        ]
    )
    session.flush()
    return transaction


def post_transfer(
    session: Session,
    owner_id: str,
    from_account_id: int,
    to_account_id: int,
    amount_cents: int,
    description: str = "",
    memo: str | None = None,
    idempotency_key: str | None = None,
) -> LedgerTransaction:
    validate_amount(amount_cents)
    if from_account_id == to_account_id:
        raise LedgerError("same_account", "不能在同一账户内转账")
    source = _owned_account(session, owner_id, from_account_id)
    target = _owned_account(session, owner_id, to_account_id)
    if source.currency != target.currency:
        raise LedgerError("currency_mismatch", "不支持跨币种转账")
    if _balance_cents(session, source.id) < amount_cents:
        raise LedgerError("insufficient_funds", "账户余额不足")

    transaction = _new_transaction(session, owner_id, idempotency_key, description or "转账")
    created_at = utc_now_iso()
    session.add_all(
        [
            Entry(
                transaction=transaction,
                account_id=source.id,
                direction="debit",
                amount_cents=amount_cents,
                memo=memo,
                created_at=created_at,
            ),
            Entry(
                transaction=transaction,
                account_id=target.id,
                direction="credit",
                amount_cents=amount_cents,
                memo=memo,
                created_at=created_at,
            ),
        ]
    )
    session.flush()
    return transaction


def get_transaction_with_entries(session: Session, transaction_id: int) -> LedgerTransaction | None:
    """用 selectinload 一次预加载分录，避免访问 tx.entries 时触发 N+1 查询。"""

    return session.scalar(
        select(LedgerTransaction)
        .options(selectinload(LedgerTransaction.entries))
        .where(LedgerTransaction.id == transaction_id)
    )


def account_balances(session: Session, owner_id: str) -> dict[int, int]:
    """读取数据库视图 account_balances，返回 {account_id: balance_cents}。"""

    rows = session.execute(
        text(
            "SELECT id, balance_cents FROM account_balances "
            "WHERE owner_id = :owner_id ORDER BY id"
        ),
        {"owner_id": owner_id},
    ).all()
    return {int(row.id): int(row.balance_cents) for row in rows}


def reconcile(session: Session, owner_id: str) -> dict[str, Any]:
    """按用户汇总借贷发生额，并找出借贷不平的交易。"""

    transactions = session.scalars(
        select(LedgerTransaction)
        .options(selectinload(LedgerTransaction.entries))
        .where(LedgerTransaction.owner_id == owner_id)
        .order_by(LedgerTransaction.id)
    ).all()
    total_debit = 0
    total_credit = 0
    unbalanced: list[int] = []
    for transaction in transactions:
        debit = sum(entry.amount_cents for entry in transaction.entries if entry.direction == "debit")
        credit = sum(entry.amount_cents for entry in transaction.entries if entry.direction == "credit")
        total_debit += debit
        total_credit += credit
        if debit != credit:
            unbalanced.append(transaction.id)
    return {
        "transaction_count": len(transactions),
        "total_debit_cents": total_debit,
        "total_credit_cents": total_credit,
        "unbalanced_transaction_ids": unbalanced,
        "balanced": not unbalanced and total_debit == total_credit,
        "account_balances": account_balances(session, owner_id),
    }
