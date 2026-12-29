import type { Project } from '@/types/content'

export const ledgerFlowProject: Project = {
  slug: 'ledger-api',
  title: 'LedgerFlow：复式记账与对账 API',
  subtitle: '从“直接改余额”到可审计的复式账本：幂等入账、事务边界、游标分页、对账报告与 SQLAlchemy/Alembic 迁移',
  level: '实战',
  duration: '6–8 小时',
  stack: ['Python 3.12+', 'FastAPI', 'Pydantic v2', 'sqlite3 / SQLAlchemy 2.0', 'Alembic', 'pytest', 'Docker / Compose'],
  runnable: {
    status: 'ready',
    label: '可运行仓库 · 9 个步骤',
    detail:
      '配套真实可运行仓库 local-projects/ledger-flow：包含 LedgerFlow 的实现、50 条 pytest 用例（API 41 条 + SQLAlchemy 2.0 / Alembic 9 条）、CLI 演示、SQLite 上可真实执行的 Alembic 迁移链、Dockerfile、compose.yaml 与 GitHub Actions 工作流。先完成练习场里的 validate-signup、idempotent-store、parse-pagination 与 apply-transfer，再按下面 9 个步骤阅读源码、运行测试并完成扩展。',
  },
  localRun: {
    path: 'local-projects/ledger-flow',
    commands:
      'python -m pip install -r requirements.txt\npython -m pytest -q\npython -m ledger_flow demo\npython -m ledger_flow migrate --url sqlite:///orm-demo.db',
    outputs: ['reports/reconcile_report.json', 'reports/openapi.json'],
    note:
      '需要 Python 3.12+，可直接在本机 Python 环境运行 50 条 pytest 用例、生成对账报告与 OpenAPI 文档，并在 SQLite 上真实执行 SQLAlchemy 2.0 / Alembic 迁移链（migrate --revision base 可回退）。Docker 与 PostgreSQL 服务未在本站验证环境提供：Dockerfile、compose.yaml 与 .github/workflows/ci.yml 已做静态校验，PostgreSQL 实际连接、迁移与锁行为未实测，请在具备 Docker 与 PostgreSQL 的机器上实际构建镜像并演练迁移。',
  },
  summary:
    '实现一个多账户复式记账服务。重点不是接口数量，而是让每一分钱都有来源和去向：每笔转账生成借贷相等的两条分录，在同一个事务里完成幂等键占位、余额校验与分录写入，并能用对账 SQL 证明任意时刻账本都平。',
  outcomes: [
    '能用复式分录（借贷相等）表达存款与转账，而不是给账户表直接加减余额',
    '能在同一个事务里完成幂等检查、余额校验、分录写入和响应保存，并解释失败时的回滚行为',
    '能用 Pydantic 的严格字段与 extra="forbid" 把不可信 JSON 挡在领域层之外',
    '能实现稳定的游标分页，并在并发入账时保证不漏项、不重复',
    '能用集成测试覆盖成功、余额不足、重复幂等键、冲突请求体与越权访问',
    '能用 SQLAlchemy 2.0 的 Session 事务边界与 Alembic 的可逆迁移管理同一套模型，并写出就绪探针和镜像交付说明',
  ],
  architecture: [
    '应用工厂 create_app(database_path)：测试注入临时数据库文件，生产入口读取 LEDGER_DATABASE_PATH 环境变量并启动 uvicorn；main.py 统一处理异常、请求 ID、结构化日志与健康检查',
    '路由层（routes.py）只做 HTTP 协议转换与依赖取值；领域服务（services.py）不 import FastAPI，直接用 sqlite3 连接即可单元测试',
    'SQL 层维护 accounts、transactions、entries、idempotency_keys 四张表；余额通过 account_balances 视图由分录实时汇总',
    '复式记账：每笔交易至少两条分录，借方（debit）合计必须等于贷方（credit）合计；账户余额 = 贷方合计 − 借方合计；存款的借方来自隐藏的 __system__ 资金账户',
    '幂等层：Idempotency-Key 与 owner_id 联合唯一，并保存带操作类型前缀的规范化请求体哈希；同键同哈希重放首次响应，同键不同哈希返回 409',
    'ORM 与迁移：orm.py / repository.py 用 SQLAlchemy 2.0 声明模型与会话边界，alembic/versions/ 管理版本化迁移（含可逆的 expand 列示例）；SQL 迁移记录在 schema_migrations',
    '可观测性：每个请求带 X-Request-ID，写结构化访问日志；/healthz 只表示进程存活，/readyz 开写事务并回滚验证数据库可写',
  ],
  dataModel: [
    {
      name: 'accounts',
      kind: 'table',
      example: 'id, owner_id, name, currency, created_at',
      purpose: '账户主体；同一 owner 下账户名唯一，currency 限定 3 位大写字母（CHECK + Pydantic 双重校验）',
    },
    {
      name: 'transactions',
      kind: 'table',
      example: 'id, owner_id, idempotency_key, request_hash, description, created_at',
      purpose: '一笔业务交易；owner_id + idempotency_key 唯一约束兜底并发重复提交，request_hash 用于区分同键不同请求',
    },
    {
      name: 'entries',
      kind: 'table',
      example: 'id, transaction_id, account_id, direction, amount_cents, created_at（Alembic 版本另有可空 memo）',
      purpose: '借贷分录，只追加不修改；amount_cents > 0，direction 为 debit 或 credit，transaction 删除时级联清理',
    },
    {
      name: 'idempotency_keys',
      kind: 'table',
      example: 'owner_id, key, request_hash, response_body, created_at',
      purpose: '保存首次成功响应（含重放隔离到 owner）；同键同哈希直接重放，同键不同哈希报冲突',
    },
    {
      name: 'account_balances',
      kind: 'view',
      example: 'id, owner_id, name, currency, created_at, balance_cents',
      purpose: '由 entries 汇总的余额视图：balance = SUM(credit) − SUM(debit)，SQL 层与 SQLAlchemy 层共用',
    },
  ],
  steps: [
    {
      title: '1. 搭出可测试的应用工厂',
      text:
        '先把 `create_app(database_path=None)` 和真正启动服务的入口分开：不传参数时读取环境变量 `LEDGER_DATABASE_PATH`（默认 `ledger-flow.db`），测试则传 `TestClient(create_app(str(tmp_path / "ledger.db")))` 拿到一套全新数据库，不污染开发数据，也不需要 monkeypatch 全局变量。`Database` 只保存路径并按请求创建连接（步骤 5 的依赖负责关闭），所以 `lifespan` 只需在启动时执行尚未应用的迁移，不必管理长连接。实际仓库的 `main.py` 还会在工厂里注册请求 ID/结构化日志中间件、把 `DomainError`、参数校验错误与未捕获异常统一成 JSON 错误体，并暴露 `/healthz`、`/readyz`（步骤 9）。',
      code: {
        lang: 'python',
        title: 'ledger_flow/main.py（核心片段）',
        code: `import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from .db import Database
from .routes import router

def create_app(database_path: str | None = None) -> FastAPI:
    path = database_path or os.getenv("LEDGER_DATABASE_PATH", "ledger-flow.db")
    db = Database(path)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db.migrate()          # 启动时按文件名顺序执行未应用的 SQL 迁移
        yield

    app = FastAPI(title="LedgerFlow", version="1.0.0", lifespan=lifespan)
    app.state.db = db
    # 实际实现还会在这里注册中间件、异常处理器与 /healthz、/readyz
    app.include_router(router, prefix="/api")
    return app

app = create_app()            # uvicorn ledger_flow.main:app 使用`,
      },
    },
    {
      title: '2. 用迁移建立复式账本表',
      text:
        '每张表都把不变量写进约束：金额必须为正整数“分”，方向只能是 debit 或 credit，同一 owner 的幂等键唯一。余额不单独存一列，而是用视图从分录汇总，避免“余额字段和分录对不上”的经典事故。迁移文件本身写成可重复执行（`IF NOT EXISTS`），`Database.migrate()` 再把已应用文件名记入 `schema_migrations`，按文件名顺序每个文件在独立 `BEGIN IMMEDIATE` 事务里执行，重复启动不会重复执行。`entries.created_at` 与 `account_balances` 里的 `currency`、`created_at` 要在建表时就给出，否则分页查询或账户详情会缺列。后续要演进表结构（例如给分录加备注列）时，用步骤 8 的 Alembic 迁移链而不是手改线上表。',
      code: {
        lang: 'sql',
        title: 'ledger_flow/migrations/001_init.sql',
        code: `PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (owner_id, name)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (owner_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  direction TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS entries_tx_idx ON entries (transaction_id);
CREATE INDEX IF NOT EXISTS entries_account_idx ON entries (account_id, id);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  owner_id TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (owner_id, key)
);

CREATE VIEW IF NOT EXISTS account_balances AS
SELECT a.id, a.owner_id, a.name, a.currency, a.created_at,
       COALESCE(SUM(CASE e.direction WHEN 'credit' THEN e.amount_cents ELSE -e.amount_cents END), 0) AS balance_cents
FROM accounts a
LEFT JOIN entries e ON e.account_id = a.id
GROUP BY a.id;`,
      },
    },
    {
      title: '3. 用 Pydantic 定义请求契约',
      text:
        '请求模型只接受约定字段（`extra="forbid"`），金额与账户 ID 都用 `strict=True` 的整数，拒绝 `"100"`、`100.0` 和 `True` 这类会被宽松转换悄悄放过的输入。约束（正数、长度、货币格式、描述长度）直接写在模型里：账户名与描述先去首尾空白，再检查长度；`currency` 只接受 3 位大写字母。路由函数拿到的就是已经清洗过的对象；校验失败由 `RequestValidationError` 处理器统一返回 422 `validation_error`，并附 `details` 列表（`loc`/`msg`/`type`），不会把内部堆栈泄露给调用方。',
      code: {
        lang: 'python',
        title: 'ledger_flow/schemas.py',
        code: `from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

AccountName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]

class AccountCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: AccountName
    currency: str = Field(default="CNY", pattern=r"^[A-Z]{3}$")

class DepositCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    account_id: int = Field(gt=0, strict=True)
    amount_cents: int = Field(gt=0, strict=True)
    description: Description = ""

class TransferCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    from_account_id: int = Field(gt=0, strict=True)
    to_account_id: int = Field(gt=0, strict=True)
    amount_cents: int = Field(gt=0, strict=True)
    description: Description = ""`,
      },
    },
    {
      title: '4. 在一个事务里完成幂等检查与复式分录',
      text:
        '用 `BEGIN IMMEDIATE` 先拿到写锁（拿不到时把 `sqlite3.OperationalError` 映射为 503 `database_busy`），再依次做：查幂等键 → 比对请求哈希（不同则 409 `idempotency_conflict`，相同则回滚并重放首次保存的响应，返回 `(response, True)`）→ 检查同行转账、账户归属、币种一致与余额 → 写入交易与两条借贷分录 → 保存响应 → 提交。任何一步抛异常都整体回滚，不会留下“扣了款没入账”的半笔交易。请求哈希把操作类型（`account.create` / `deposit` / `transfer`）和按固定键序序列化的载荷一起做 SHA-256，所以同一个幂等键不能跨操作复用，也不会因为 JSON 键顺序不同而误判冲突。存款走同一套模式：在事务里创建或复用隐藏的 `__system__` 资金账户 `funding:<currency>` 记借方、用户账户记贷方，保证账本整体借贷平衡，而系统账户不出现在任何用户的账户列表里。',
      code: {
        lang: 'python',
        title: 'ledger_flow/services.py（transfer）',
        code: `import hashlib
import json
from typing import Any
from .schemas import TransferCreate

class DomainError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message

def request_hash(operation: str, payload: dict[str, Any]) -> str:
    canonical = json.dumps(
        {"op": operation, **payload}, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()

def transfer(db, owner_id: str, key: str, payload: TransferCreate):
    digest = request_hash("transfer", payload.model_dump())
    db.execute("BEGIN IMMEDIATE")
    try:
        existing = db.execute(
            'SELECT request_hash, response_body FROM idempotency_keys WHERE owner_id = ? AND "key" = ?',
            (owner_id, key),
        ).fetchone()
        if existing is not None:
            if existing["request_hash"] != digest:
                raise DomainError(409, "idempotency_conflict", "同一个幂等键对应了不同的请求内容")
            db.rollback()
            return json.loads(existing["response_body"]), True

        if payload.from_account_id == payload.to_account_id:
            raise DomainError(422, "same_account", "不能给同一个账户转账")
        accounts = {}
        for account_id in (payload.from_account_id, payload.to_account_id):
            row = db.execute(
                "SELECT id, balance_cents, currency FROM account_balances WHERE id = ? AND owner_id = ?",
                (account_id, owner_id),
            ).fetchone()
            if row is None:
                raise DomainError(404, "account_not_found", "账户不存在")
            accounts[account_id] = row
        source, target = accounts[payload.from_account_id], accounts[payload.to_account_id]
        if source["currency"] != target["currency"]:
            raise DomainError(422, "currency_mismatch", "转出与转入账户币种必须一致")
        if source["balance_cents"] < payload.amount_cents:
            raise DomainError(409, "insufficient_funds", "账户余额不足")

        tx_id = db.execute(
            "INSERT INTO transactions (owner_id, idempotency_key, request_hash, description) VALUES (?, ?, ?, ?)",
            (owner_id, key, digest, payload.description or "账户转账"),
        ).lastrowid
        db.executemany(
            "INSERT INTO entries (transaction_id, account_id, direction, amount_cents) VALUES (?, ?, ?, ?)",
            [
                (tx_id, payload.from_account_id, "debit", payload.amount_cents),
                (tx_id, payload.to_account_id, "credit", payload.amount_cents),
            ],
        )
        response = {
            "transaction_id": tx_id,
            "from_account_id": payload.from_account_id,
            "to_account_id": payload.to_account_id,
            "amount_cents": payload.amount_cents,
            "from_balance": source["balance_cents"] - payload.amount_cents,
            "to_balance": target["balance_cents"] + payload.amount_cents,
            "currency": source["currency"],
        }
        db.execute(
            'INSERT INTO idempotency_keys (owner_id, "key", request_hash, response_body) VALUES (?, ?, ?, ?)',
            (owner_id, key, digest, json.dumps(response, ensure_ascii=False, separators=(",", ":"))),
        )
        db.commit()
        return response, False
    except BaseException:
        if db.in_transaction:
            db.rollback()
        raise`,
      },
    },
    {
      title: '5. 用依赖注入串起请求生命周期',
      text:
        '路由函数通过 `Depends` 拿到数据库连接、当前用户（演示用 `X-Owner-Id` 请求头）和幂等键，自己只做协议转换。`get_db` 用 `yield` 依赖保证每个请求拿到独立连接并在结束时关闭；`get_owner` 去空白后要求 1–64 位 `[A-Za-z0-9_.-]` 且以字母数字开头，否则返回 401 `unauthorized` / `invalid_owner`；`Idempotency-Key` 头默认 `None`，交给 `normalize_idempotency_key` 判断：缺失或空白返回 400 `missing_idempotency_key`，去空白后超过 80 字符返回 400 `invalid_idempotency_key`（不要用 `Header(min_length=1)`，否则缺失会变成 422 而不是契约要求的 400）。重放时服务层返回 `(result, replayed=True)`，路由只补上 `Idempotent-Replayed: true` 响应头。创建账户、存款、转账都复用这套依赖；`DomainError` 由 `main.py` 的异常处理器映射为统一错误体 `{"error": {"code", "message", "request_id"}}`，参数校验错误返回 422 `validation_error`，未捕获异常记日志后返回 500 `internal_error` 且不暴露堆栈。',
      code: {
        lang: 'python',
        title: 'ledger_flow/routes.py（片段）',
        code: `import re
import sqlite3
from collections.abc import Iterator
from fastapi import APIRouter, Depends, Header, Request, Response
from .schemas import TransferCreate
from .services import DomainError, normalize_idempotency_key, transfer

OWNER_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")
router = APIRouter()

def get_db(request: Request) -> Iterator[sqlite3.Connection]:
    connection = request.app.state.db.connect()
    try:
        yield connection
    finally:
        connection.close()

def get_owner(x_owner_id: str | None = Header(default=None, alias="X-Owner-Id")) -> str:
    owner = (x_owner_id or "").strip()
    if not owner:
        raise DomainError(401, "unauthorized", "缺少 X-Owner-Id 请求头")
    if not OWNER_PATTERN.fullmatch(owner):
        raise DomainError(401, "invalid_owner", "X-Owner-Id 格式不合法")
    return owner

def get_idempotency_key(
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> str:
    return normalize_idempotency_key(idempotency_key)

@router.post("/transfers", status_code=201)
def post_transfer(
    payload: TransferCreate,
    response: Response,
    owner_id: str = Depends(get_owner),
    idempotency_key: str = Depends(get_idempotency_key),
    db: sqlite3.Connection = Depends(get_db),
):
    result, replayed = transfer(db, owner_id, idempotency_key, payload)
    if replayed:
        response.headers["Idempotent-Replayed"] = "true"
    return result`,
      },
    },
    {
      title: '6. 稳定游标分页：并发入账也不漏不重',
      text:
        '分录的 `id` 单调递增，用 `id < cursor` 做游标：先确认账户属于当前 owner（否则 404 `account_not_found`，不泄露他人账户），再按 `id DESC` 多查一条判断 `has_more`，只返回前 `limit` 条，并把最后一条的 `id` 作为下一页游标；没有更多时 `next_cursor` 为 `null`。相比 OFFSET，新分录插入不会让第二页出现重复或跳过记录。`limit` 交给 `Query(ge=1, le=100)` 限制在服务端上限内，`cursor` 必须 `>= 1`。交易流水分页 `GET /api/transactions` 复用同样的游标方式，只是每行用 `GROUP BY t.id` 聚合出借方合计 `amount_cents` 与 `entry_count`，避免 N+1 查询。',
      code: {
        lang: 'python',
        title: 'ledger_flow/routes.py（续）+ services.list_entries',
        code: `from fastapi import Query

@router.get("/accounts/{account_id}/entries")
def get_account_entries(
    account_id: int,
    cursor: int | None = Query(default=None, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    owner_id: str = Depends(get_owner),
    db: sqlite3.Connection = Depends(get_db),
):
    owned = db.execute(
        "SELECT 1 FROM accounts WHERE id = ? AND owner_id = ?", (account_id, owner_id)
    ).fetchone()
    if owned is None:
        raise DomainError(404, "account_not_found", "账户不存在")
    rows = db.execute(
        "SELECT e.id, e.transaction_id, e.account_id, e.direction, e.amount_cents, e.created_at "
        "FROM entries e JOIN accounts a ON a.id = e.account_id "
        "WHERE e.account_id = ? AND a.owner_id = ? AND (? IS NULL OR e.id < ?) "
        "ORDER BY e.id DESC LIMIT ?",
        (account_id, owner_id, cursor, cursor, limit + 1),
    ).fetchall()
    has_more = len(rows) > limit
    items = [dict(row) for row in rows[:limit]]
    return {
        "items": items,
        "next_cursor": items[-1]["id"] if has_more and items else None,
    }`,
      },
    },
    {
      title: '7. 集成测试与对账校验',
      text:
        '至少覆盖这些路径：创建两个账户并存入资金后再转账，双方余额正确；相同幂等键和相同请求体返回首次结果（带 `Idempotent-Replayed: true`）且不再生成新交易；相同幂等键配不同金额返回 409 `idempotency_conflict`；余额不足返回 409 `insufficient_funds` 且余额不变；同行转账与跨币种返回 422；他人账户返回 404；分页翻页不漏不重；对账接口返回 `balanced: true` 且借贷合计相等。测试里用 `with TestClient(app)` 触发 lifespan 自动迁移，`tmp_path` 隔离数据库；最后还可以直接查 `entries` 断言所有交易借方合计等于贷方合计，并用手工篡改分录的测试证明对账能发现不平交易。完整仓库的 `tests/test_api.py` 有 41 条用例（含参数化），下面是最小闭环。',
      code: {
        lang: 'python',
        title: 'tests/test_transfers.py',
        code: `from fastapi.testclient import TestClient
from ledger_flow.main import create_app

def test_transfer_flow(tmp_path):
    app = create_app(str(tmp_path / "ledger.db"))
    with TestClient(app) as client:
        base = {"X-Owner-Id": "u1"}
        cash = client.post(
            "/api/accounts", json={"name": "现金账户", "currency": "CNY"},
            headers={**base, "Idempotency-Key": "acc-cash"},
        )
        savings = client.post(
            "/api/accounts", json={"name": "储蓄账户", "currency": "CNY"},
            headers={**base, "Idempotency-Key": "acc-savings"},
        )
        assert cash.status_code == 201 and savings.status_code == 201
        cash_id, savings_id = cash.json()["id"], savings.json()["id"]
        deposit = client.post(
            "/api/deposits", json={"account_id": cash_id, "amount_cents": 100000},
            headers={**base, "Idempotency-Key": "dep-1"},
        )
        assert deposit.status_code == 201

        payload = {"from_account_id": cash_id, "to_account_id": savings_id, "amount_cents": 25000}
        headers = {**base, "Idempotency-Key": "tx-1"}
        first = client.post("/api/transfers", json=payload, headers=headers)
        replay = client.post("/api/transfers", json=payload, headers=headers)
        conflict = client.post(
            "/api/transfers", json={**payload, "amount_cents": 26000}, headers=headers,
        )
        assert first.status_code == 201
        assert replay.status_code == 201
        assert replay.headers["Idempotent-Replayed"] == "true"
        assert replay.json() == first.json()
        assert conflict.status_code == 409
        assert conflict.json()["error"]["code"] == "idempotency_conflict"

        too_much = client.post(
            "/api/transfers", json={**payload, "amount_cents": 999999},
            headers={**base, "Idempotency-Key": "tx-2"},
        )
        assert too_much.status_code == 409
        assert too_much.json()["error"]["code"] == "insufficient_funds"

        report = client.get("/api/reconcile", headers=base).json()
        assert report["balanced"] is True
        assert report["total_debit_cents"] == report["total_credit_cents"] == 125000
        assert report["unbalanced_transaction_ids"] == []

        with app.state.db.connect() as db:
            unbalanced = db.execute(
                "SELECT transaction_id FROM entries GROUP BY transaction_id "
                "HAVING SUM(CASE direction WHEN 'debit' THEN amount_cents ELSE -amount_cents END) != 0"
            ).fetchall()
            assert unbalanced == []`,
      },
    },
    {
      title: '8. 用 SQLAlchemy 2.0 与 Alembic 管理模型演进',
      text:
        'HTTP 层用 `sqlite3` 直写 SQL 便于看清事务；真实业务代码常由 ORM 管理映射与迁移。`ledger_flow/orm.py` 用 SQLAlchemy 2.0 的 `DeclarativeBase` + `Mapped` 声明 `Account`、`LedgerTransaction`、`Entry`、`IdempotencyRecord`，把唯一约束、CHECK、复合索引和 `entries`/`accounts` 关系写进模型；`ledger_flow/repository.py` 的 `post_deposit` / `post_transfer` 只 `flush` 不 `commit`，事务边界交给调用方的 `with session.begin()`，失败时整个上下文回滚、不会留下单边分录；`get_transaction_with_entries` 与 `reconcile` 用 `selectinload` 一次加载分录避免 N+1，`account_balances` 直接读视图。表结构不由 `create_all` 维护，而由 `alembic/versions/` 管理：`20261101_init.py` 建表、索引与视图；`20261201_add_memo.py` 用 `batch_alter_table` 给 `entries` 增加可空 `memo`（expand 阶段，旧代码无需改动即可继续写入），`downgrade` 时先删除依赖 `entries` 的 `account_balances` 视图、重建表后再恢复视图，保证 SQLite 上也能安全回滚。`alembic/env.py` 从 `LEDGER_ALEMBIC_URL` 或 `alembic.ini` 读取地址，并在 SQLite 下自动开启 `render_as_batch`，密码不用写进配置文件。`tests/test_orm_migrations.py` 的 9 条用例在本地 SQLite 上真实覆盖 `upgrade head`、`downgrade -1` 再升级、`downgrade base`、CLI `migrate`、ORM 存取、事务回滚、越权/跨币种/非法金额拒绝与 CHECK 约束。',
      code: {
        lang: 'python',
        title: 'examples/orm_session.py（配合 python -m ledger_flow migrate 使用）',
        code: `from sqlalchemy import select
from sqlalchemy.orm import selectinload
from ledger_flow.orm import LedgerTransaction
from ledger_flow.repository import (
    account_balances, create_account, create_engine_for,
    create_session_factory, post_deposit, post_transfer,
)

# 先执行：python -m ledger_flow migrate --url sqlite:///orm-demo.db
engine = create_engine_for("sqlite:///orm-demo.db")
SessionLocal = create_session_factory(engine)

with SessionLocal() as session:
    with session.begin():          # 事务边界由调用方掌握；异常自动整体回滚
        cash = create_account(session, "alice", "现金账户", "CNY")
        savings = create_account(session, "alice", "储蓄账户", "CNY")
        post_deposit(session, "alice", cash.id, 100_000, idempotency_key="dep-1")
        tx = post_transfer(
            session, "alice", cash.id, savings.id, 25_000,
            memo="还款", idempotency_key="tr-1",
        )
        tx_id = tx.id

    loaded = session.scalar(
        select(LedgerTransaction)
        .options(selectinload(LedgerTransaction.entries))
        .where(LedgerTransaction.id == tx_id)
    )
    assert [(e.direction, e.amount_cents) for e in loaded.entries] == [
        ("debit", 25_000), ("credit", 25_000),
    ]
    assert account_balances(session, "alice") == {cash.id: 75_000, savings.id: 25_000}`,
      },
    },
    {
      title: '9. 交付：就绪探针、优雅关闭与非 root 镜像',
      text:
        '把存活探针 `/healthz` 与就绪探针 `/readyz` 分开：`/healthz` 不访问数据库、始终 200；`/readyz` 在真实数据库上开 `BEGIN IMMEDIATE` 写事务并立即回滚（不是只读查询），失败或不可写时返回 503 `{"status": "not_ready"}`，让编排系统停止向该实例转发流量但不要重启进程。每个响应回写 `X-Request-ID` 并输出一行 JSON 访问日志，未捕获异常只记录类型与请求 ID，不把堆栈返回给客户端。收到 SIGTERM 时 uvicorn 停止接收新连接并等待进行中的请求结束，所以镜像用镜像层缓存依赖、只复制运行与迁移所需文件（含 `alembic.ini` 与 `alembic/`，不带 tests、本地数据库或报告），以非 root 用户运行、声明 `/data` 卷、用 exec 形式 `CMD` 保证信号直达进程，`HEALTHCHECK` 调 `/readyz`。`compose.yaml` 映射 `8010:8000`、只读根文件系统加 `/tmp` tmpfs、`no-new-privileges`，并设置 `LEDGER_ALEMBIC_URL=sqlite:////data/ledger-flow.db`，这样 `docker compose run --rm ledger-flow python -m ledger_flow migrate` 迁移的就是数据卷里的同一个 SQLite。边界说明：本机验证环境没有 Docker 与 PostgreSQL，以上容器配置只做了静态校验；请在具备 Docker 的机器上实际运行 `docker compose up --build -d` 与 `curl http://127.0.0.1:8010/readyz`，并在 PostgreSQL 上单独验证 Alembic 迁移与锁行为。',
      code: {
        lang: 'dockerfile',
        title: 'Dockerfile',
        code: `FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1 \\
    PIP_NO_CACHE_DIR=1 \\
    LEDGER_DATABASE_PATH=/data/ledger-flow.db

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY ledger_flow ./ledger_flow
COPY alembic.ini ./
COPY alembic ./

RUN useradd --system --uid 10001 --create-home ledger \\
    && mkdir -p /data \\
    && chown -R ledger:ledger /data /app
USER ledger

EXPOSE 8000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \\
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/readyz', timeout=2)"

CMD ["uvicorn", "ledger_flow.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]`,
      },
    },
  ],
  checklist: [
    '每笔转账与存款都有两条借贷相等、方向正确的分录，数据库约束禁止非正金额和非法方向',
    '余额来自分录汇总视图，不存在可被直接改写的独立余额字段；隐藏资金账户不出现在用户列表中',
    '幂等键与 owner_id 联合唯一，请求哈希包含操作类型；同键同请求重放首次响应并带 Idempotent-Replayed 头，同键不同请求返回 409',
    '余额不足、账户不存在、同账户转账、跨币种转账都在写入前被拒绝，失败后不留下任何分录',
    '请求体字段多余或类型不符（包括字符串数字与 bool）时返回 422，错误体带 code/message/request_id 与校验 details',
    '游标分页在并发插入时不会重复或漏项，limit 被限制在 1–100；访问他人账户流水返回 404',
    '对账接口与对账 SQL 返回空的不平交易列表，且能发现被手工篡改的不平分录',
    'SQLAlchemy 2.0 路径的 Session 事务边界清晰（Repository 只 flush 不 commit），Alembic 迁移可 upgrade / downgrade / 再 upgrade，PostgreSQL 上的行为已标注未实测边界',
    '/readyz 在数据库不可写时返回 503；SIGTERM 后进行中的请求能完成；容器以非 root 运行且 Docker/Compose 配置已注明未在本机实测',
  ],
  pitfalls: [
    '把余额直接存成 accounts.balance 并原地加减，几天后没人能解释余额和流水为什么对不上',
    '先用 SELECT 查余额，再在应用里判断，最后分开 UPDATE：并发下两个请求可能都通过检查，造成透支',
    '幂等键只在内存字典里记，或没有绑定用户、操作类型和请求体，导致重启后重复扣款、或不同操作错误复用旧结果',
    '金额用 float 或把 "12.50" 直接交给 int()，前者有精度误差，后者会静默丢掉小数',
    '用 OFFSET 做分页且没有稳定排序，新分录插入后翻页出现重复或漏项',
    '把 Idempotency-Key 写成必填 Header 让缺失请求变成 422，或把数据库异常原文和堆栈直接返回给客户端',
    '用 Base.metadata.create_all() 代替 Alembic 管理线上表结构，或 SQLite 降级时先删列再删依赖视图导致迁移失败',
  ],
  extensions: [
    '把存储迁移到 PostgreSQL，用 SERIALIZABLE 或行锁验证同样的并发转账测试，并让 SQLAlchemy Repository 与 Alembic 迁移链直接跑通同一套 pytest',
    '加入账户冻结/解冻与带方向的余额校正单（adjustments），对账时校验所有交易与校正分录的总账恒等式',
    '支持多币种与汇率快照，每笔分录同时记录原币金额和本位币金额',
    '加入审计日志导出与 OpenAPI 客户端生成，并用契约测试固定响应结构；给写接口增加同幂等键并发压测',
    '用 k6 或 locust 压测转账接口，记录 P95、锁等待与幂等重放比例，并把指标接入 Prometheus',
  ],
}
