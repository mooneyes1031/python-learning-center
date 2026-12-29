# LedgerFlow · 复式记账与对账 API（可运行仓库）

配套「Python 学习中心 · 后端服务 / SQL 与数据建模」模块的完整可运行项目。它不是伪代码：克隆目录后安装依赖即可启动 FastAPI 服务、浏览器打开 Swagger 文档、真实存取账户与交易，用 50 条 pytest 用例验证业务规则，并在本地 SQLite 上真实执行 SQLAlchemy 2.0 事务与 Alembic 迁移链（upgrade / downgrade / 再 upgrade）。

> 所有账户、金额与演示数据均为教学用途，不构成真实记账或金融服务。

## 你会得到什么

- **真实可启动的服务**：`FastAPI` + `Pydantic v2` + `sqlite3`，`uvicorn` 启动后自带 `/docs` Swagger UI
- **复式记账内核**：每笔存款或转账在同一个数据库事务里写入两条借贷分录，`account_balances` 视图实时聚合余额；存款通过隐藏的 `__system__` 资金账户保持账本平衡
- **整数“分”口径**：所有金额字段以 `_cents` 整数存储与计算，拒绝浮点、字符串和布尔值，避免精度漂移
- **幂等写入**：写接口要求 `Idempotency-Key` 请求头；同键同请求返回原始响应并带 `Idempotent-Replayed: true`，同键不同请求返回 `409 idempotency_conflict`；重放按 `owner_id` 隔离
- **归属隔离**：所有业务接口要求 `X-Owner-Id`；访问他人账户统一返回 `404 account_not_found`，不泄露资源是否存在
- **游标分页**：账户流水分页与交易流水分页使用“上一页最后一条 id”，翻页期间插入新记录也不会重复或遗漏
- **对账接口**：`/api/reconcile` 用 SQL 聚合校验每笔交易借贷相等，返回总借贷发生额、账户余额与不平交易编号
- **运维基线**：`/healthz` 存活探针、`/readyz` 就绪探针（真实开写事务并回滚）、请求 ID、结构化访问日志、统一 JSON 错误体
- **迁移与部署**：版本化 SQL 迁移记录在 `schema_migrations`，可重复执行；`ledger_flow/orm.py` + `ledger_flow/repository.py` 用 SQLAlchemy 2.0 声明式模型、`Session` 事务边界与 `selectinload` 实现同一套记账约束，由 `alembic/` 迁移链管理（含 expand-contract 的 `memo` 列示例）；提供 `Dockerfile`、`compose.yaml`、`.env.example` 和 GitHub Actions 工作流
- **本地可验证的 SQL 课程示例**：`python -m ledger_flow migrate` 在 SQLite 上真实跑通 `alembic upgrade head`，`alembic downgrade` 验证可逆性；PostgreSQL 与 Docker 配置已做静态校验，但未在本机实测，详见「迁移演练边界」

## 环境要求

- Python 3.12 及以上（开发验证环境为 Python 3.14）
- 依赖见 `requirements.txt`：fastapi、uvicorn、pydantic、sqlalchemy、alembic、pytest、httpx
- 需要固定版本时使用 `requirements-lock.txt`（Python 3.12+ 锁定版本）

## 快速开始

在 `local-projects/ledger-flow/` 目录下执行：

```powershell
# 1. 创建并激活虚拟环境（Windows PowerShell）
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. 安装依赖
python -m pip install -r requirements.txt

# 3. 运行测试（50 条：API 41 条 + SQLAlchemy / Alembic 9 条）
python -m pytest -q

# 4. 用固定脚本跑一遍演示，生成对账报告与 OpenAPI 文档
python -m ledger_flow demo

# 5. 在本地 SQLite 上真实执行 Alembic 迁移链
python -m ledger_flow migrate --url sqlite:///orm-demo.db

# 6. 启动 HTTP 服务
python -m uvicorn ledger_flow.main:app --host 127.0.0.1 --port 8000
```

macOS / Linux 把激活命令换成 `source .venv/bin/activate`。启动后访问：

- Swagger UI：<http://127.0.0.1:8000/docs>
- 健康检查：<http://127.0.0.1:8000/healthz>、<http://127.0.0.1:8000/readyz>

默认数据库文件是当前目录的 `ledger-flow.db`，可用环境变量 `LEDGER_DATABASE_PATH` 指定路径（目录不存在会自动创建）。

## 5 分钟 API 走查（PowerShell）

```powershell
$owner = @{ "X-Owner-Id" = "alice" }

# 创建两个账户（写操作必须带 Idempotency-Key）
$cash = Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/accounts `
  -Headers ($owner + @{ "Idempotency-Key" = "acc-cash" }) `
  -ContentType "application/json" `
  -Body '{"name":"现金账户","currency":"CNY"}'
$savings = Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/accounts `
  -Headers ($owner + @{ "Idempotency-Key" = "acc-savings" }) `
  -ContentType "application/json" `
  -Body '{"name":"储蓄账户","currency":"CNY"}'

# 存入 1000.00 元，再转 250.00 元到储蓄账户
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/deposits `
  -Headers ($owner + @{ "Idempotency-Key" = "dep-1" }) `
  -ContentType "application/json" `
  -Body "{`"account_id`":$($cash.id),`"amount_cents`":100000,`"description`":`"首次存入`"}"
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/transfers `
  -Headers ($owner + @{ "Idempotency-Key" = "tr-1" }) `
  -ContentType "application/json" `
  -Body "{`"from_account_id`":$($cash.id),`"to_account_id`":$($savings.id),`"amount_cents`":25000}"

# 对账与分页查询
Invoke-RestMethod http://127.0.0.1:8000/api/reconcile -Headers $owner | ConvertTo-Json -Depth 5
Invoke-RestMethod "http://127.0.0.1:8000/api/accounts/$($cash.id)/entries?limit=1" -Headers $owner | ConvertTo-Json -Depth 5
```

## 接口一览

| 方法与路径 | 作用 | 关键规则 |
| --- | --- | --- |
| `GET /healthz` | 存活探针 | 不访问数据库，始终 `200` |
| `GET /readyz` | 就绪探针 | 打开 `BEGIN IMMEDIATE` 写事务并回滚验证；失败返回 `503` |
| `POST /api/accounts` | 创建账户 | `name` 去空白后 1–60 字符；`currency` 3 位大写字母；同用户重名 `409 account_exists` |
| `GET /api/accounts` | 当前用户账户列表 | 余额来自 `account_balances` 视图 |
| `GET /api/accounts/{id}` | 账户详情 | 非本人账户返回 `404 account_not_found` |
| `GET /api/accounts/{id}/entries` | 账户流水分页 | `cursor`（上一页最后一条 id）+ `limit`（1–100） |
| `POST /api/deposits` | 存款 | `amount_cents` 严格正整数；系统资金账户记借方 |
| `POST /api/transfers` | 转账 | 禁止同行转账、跨币种转账；余额不足 `409 insufficient_funds` |
| `GET /api/transactions` | 交易流水分页 | 每笔返回借方合计 `amount_cents` 与分录数 `entry_count` |
| `GET /api/reconcile` | 对账报告 | `balanced`、总借贷发生额、不平交易编号、账户余额 |

所有写接口要求 `X-Owner-Id` 与 `Idempotency-Key`。错误统一为：

```json
{
  "error": {
    "code": "insufficient_funds",
    "message": "账户余额不足",
    "request_id": "9f2c1d7a4b3e5f60"
  }
}
```

参数校验失败（`422`）还会带 `details`，逐条列出 `loc`、`msg`、`type`；不会回显内部堆栈或数据库路径。

## 数据库设计与迁移

`ledger_flow/migrations/001_init.sql` 定义了 4 张表、2 个索引与 1 个视图：

- `accounts`：`(owner_id, name)` 唯一，`currency` 限定 3 位
- `transactions`：`(owner_id, idempotency_key)` 唯一，`request_hash` 记录请求指纹用于冲突检测
- `entries`：`direction IN ('debit','credit')`、`amount_cents > 0`；`entries_account_idx (account_id, id)` 支撑账户流水倒序游标分页
- `idempotency_keys`：保存请求摘要与响应 JSON，重放时不重新计算余额
- `account_balances` 视图：按账户聚合 `credit` 减 `debit`

`Database.migrate()` 按文件名顺序执行未应用的 `*.sql`，每个迁移文件在独立 `BEGIN IMMEDIATE` 事务中提交并写入 `schema_migrations`，重复启动不会重复执行。每个请求拿到独立连接，写事务先用 `BEGIN IMMEDIATE` 拿写锁再读余额，并设置 `busy_timeout = 5000` 与 `PRAGMA foreign_keys = ON`。

### SQLAlchemy 2.0 与 Alembic 迁移链

同一套业务约束还有一条可在本地真实运行的 ORM 路径，对应课程「SQLAlchemy 2.0：会话、事务与查询边界」与「PostgreSQL 与 Alembic：迁移、锁与线上变更」：

- `ledger_flow/orm.py`：`DeclarativeBase` + `Mapped` 声明式模型（`Account`、`LedgerTransaction`、`Entry`、`IdempotencyRecord`），带唯一约束、CHECK 约束、复合索引与 `entries`/`accounts` 关系。
- `ledger_flow/repository.py`：`create_engine_for()`、`create_session_factory()` 与 `create_account()`、`post_deposit()`、`post_transfer()`、`get_transaction_with_entries()`、`account_balances()`、`reconcile()`。事务边界由调用方的 `with session.begin()` 控制，Repository 只 `flush` 不 `commit`；`get_transaction_with_entries()` 与 `reconcile()` 用 `selectinload` 预加载分录，避免 N+1；`account_balances()` 读取迁移创建的 `account_balances` 视图。
- `alembic/versions/20261101_init.py`：创建 4 张表、2 个索引与 `account_balances` 视图；`20261201_add_memo.py` 用 `batch_alter_table` 给 `entries` 增加可空 `memo` 列（expand 阶段，旧代码无需改动），`downgrade` 时先删除依赖视图、重建表后再恢复视图，保证 SQLite 下也能安全回滚。
- `alembic/env.py` 从 `LEDGER_ALEMBIC_URL` 或 `alembic.ini` 读取数据库地址，SQLite 下自动开启 `render_as_batch`；不需要把密码写进 `alembic.ini`。

```powershell
# CLI 等价于 alembic -c alembic.ini upgrade head（自动定位 alembic.ini 与脚本目录）
python -m ledger_flow migrate --url sqlite:///orm-demo.db
# 也可用官方命令；先设置 LEDGER_ALEMBIC_URL 或修改 alembic.ini 的 sqlalchemy.url
$env:LEDGER_ALEMBIC_URL = "sqlite:///orm-demo.db"
alembic upgrade head
alembic downgrade -1
alembic upgrade head
```

`tests/test_orm_migrations.py` 共 9 条用例，真实覆盖：`upgrade head` 建表/视图/索引/`alembic_version`；`downgrade -1` 删除 `memo` 后再次升级恢复；`downgrade base` 清空后重新升级；CLI `migrate`；ORM 存款/转账与视图余额一致；余额不足时整体回滚不留单边分录；同一账户、跨币种与非法金额拒绝；重复幂等键触发唯一约束且状态不变；数据库 CHECK 约束拒绝非法方向与非正金额。

> **迁移演练边界**：以上 ORM 与 Alembic 流程在本地 SQLite 上真实执行；`Dockerfile`、`compose.yaml`、`alembic` 连接 PostgreSQL 的路径与 `alembic upgrade` 在 PostgreSQL 上的锁行为只做了静态设计与课程说明。当前验证环境没有 Docker 与 PostgreSQL 服务，请在具备服务的机器上自行演练 `docker compose up --build` 与 PostgreSQL 迁移。

## 演示脚本与产物

```powershell
python -m ledger_flow demo --out-dir reports
```

脚本用临时数据库走真实 HTTP 路由：创建 2 个账户、存入 1000 元、转出 250 元并**重放一次相同幂等请求**、再存入 500 元，最后调用对账与交易列表接口，输出：

- `reports/reconcile_report.json`：对账报告、最近交易与幂等重放摘要
- `reports/openapi.json`：应用 OpenAPI 契约快照

最近一次本地验证结果：交易 3 笔、分录 6 条，借方合计 = 贷方合计 = ¥1,750.00，现金账户 ¥1,250.00、储蓄账户 ¥250.00，账本平衡。

## 测试覆盖

`tests/test_api.py` 共 41 条用例（含参数化），`tests/test_orm_migrations.py` 共 9 条用例，合计 50 条，覆盖：

- 健康检查 `200` 与数据库不可写时 `/readyz` 返回 `503`
- `X-Owner-Id` 缺失/非法、`Idempotency-Key` 缺失/空白/超长
- 账户创建、重名冲突、幂等重放、同键不同请求冲突、字段校验
- 存款生成平衡分录、隐藏系统资金账户、非严格金额与未知账户拒绝
- 转账余额变化、余额不足无部分写入、同行转账、跨币种、跨用户越权
- 幂等重放在余额变化后仍返回最初响应，且不能跨操作类型复用
- 账户与对账按用户隔离、流水游标分页不重不漏、交易分页聚合
- 对账能发现被手工篡改的不平分录
- 迁移幂等与索引存在性、请求 ID 透传、OpenAPI 路由完整性、CLI 演示产物
- SQLAlchemy 2.0 + Alembic（`tests/test_orm_migrations.py`，9 条）：SQLite 上真实 `upgrade` / `downgrade`、`memo` expand 迁移可逆性、CLI `migrate`、ORM 存款/转账与视图余额、事务回滚、越权/同账户/跨币种/非法金额拒绝、幂等键唯一约束、CHECK 约束

## 持续集成

`.github/workflows/ci.yml` 在 Ubuntu + Python 3.12 上按 `requirements-lock.txt` 安装依赖，依次运行 50 条 pytest、`python -m ledger_flow demo --out-dir reports`、SQLite 上的 `python -m ledger_flow migrate --url sqlite:///ci-migrate.db`，并静态检查 `compose.yaml` 的基本结构。根目录的 `.github/workflows/ci.yml` 还会额外跑内容代码块校验与前端检查；云端运行未在本机实际触发，已用相同命令在本地等价验证。

## Docker 与 Compose

提供 `Dockerfile`（非 root 用户、依赖层缓存、`HEALTHCHECK` 调 `/readyz`、exec 形式启动让 `uvicorn` 收到 `SIGTERM`，并把 `alembic.ini` 与 `alembic/` 一并打进镜像）与 `compose.yaml`（映射 `8010:8000`、数据卷 `/data`、只读根文件系统、`no-new-privileges`，并设置 `LEDGER_ALEMBIC_URL=sqlite:////data/ledger-flow.db` 指向同一数据卷）。

```powershell
docker compose up --build -d
docker compose ps
curl.exe http://127.0.0.1:8010/readyz
# 可选：在容器内对数据卷中的 SQLite 执行 Alembic 迁移/回退
docker compose run --rm ledger-flow python -m ledger_flow migrate
docker compose run --rm ledger-flow python -m ledger_flow migrate --revision base
docker compose down
```

> 说明：本项目开发机未安装 Docker，`Dockerfile` 与 `compose.yaml` 已做配置与语法静态检查，但未在本机实际执行 `docker build` / `docker compose up`。镜像内执行 `migrate` 的路径与上面的 `compose.yaml` 环境变量是新增配置，同样尚未在真实 Docker 环境验证；首次在有 Docker 的环境运行时如遇问题，优先检查端口占用、数据卷权限与镜像内 `/app/alembic` 是否存在。

## 配置项

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `LEDGER_DATABASE_PATH` | `ledger-flow.db` | SQLite 文件路径；容器内设为 `/data/ledger-flow.db` |
| `LEDGER_LOG_LEVEL` | `INFO` | 结构化访问日志级别 |

## 下一步练习

1. 增加账户冻结/解冻接口，并在转账时返回 `409 account_frozen`
2. 增加带方向的余额校正单（`adjustments`），对账时校验 `transactions` 与 `entries` 的总账恒等式
3. 把 SQLite 替换为 PostgreSQL（`psycopg` + 连接池），让现有 SQLAlchemy Repository 与 Alembic 迁移链在 PostgreSQL 上跑通同一套 pytest（含迁移锁与并发转账）
4. 给写接口增加并发压力测试，验证同一幂等键并发提交时只产生一笔交易
