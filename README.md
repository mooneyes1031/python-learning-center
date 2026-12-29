# Python 学习中心 · 从语言内功到生产服务

一套中文、可交互、面向真实业务场景的 Python 自学应用。内容从“变量是贴在对象上的名字”讲到 FastAPI 契约、sqlite3 事务、SQL 建模与 Alembic 迁移、CLI / Git / CI 工程协作、asyncio 韧性、pytest 替身、Docker 部署交付、求职冲刺，以及 pandas / DuckDB 数据分析：10 个课程模块、40 节深度课程（506 分钟），9 个题包、48 道在浏览器内由 Pyodide 真实执行并逐条断言的练习任务（共 213 项测试），96 道带解析的测验题与错题本，5 个从需求到验收的项目实战（其中 LedgerFlow 记账 API 与零售经营分析项目附带可在本机 Python 环境直接运行的完整源码，分别有 50 个与 57 个 pytest 用例；3 个规范驱动项目另配 55 条可本机运行的验收测试与最小参考实现），15 个工程专题，以及 7 类 64 条可搜索、可复制的语法速查。全站内容另被重新编排为 5 条主题学习路线（完整进阶、后端服务、数据分析、测试与质量、就业冲刺），每条路线 4 个阶段并给出产出物与下一步推荐。全部学习状态保存在当前浏览器，可导出 JSON 备份、合并导入或覆盖导入；学习进度页还提供每日目标、连续学习、间隔复习、模块掌握度与 Markdown 学习报告。

> 这是独立学习项目，与 Python 软件基金会（PSF）没有关联。Python 是其权利人的商标。项目内容用于学习与演示，不能替代官方文档或生产环境评审。

## 亮点

- **不是 Markdown 阅读器**：课程、练习场、测验、项目步骤、专题动作与速查表都是可交互界面，学习状态会持久化。
- **浏览器内真实运行 Python，也支持本地真实项目**：`/practice` 提供 9 个题包、48 道任务，覆盖全部 40 节课。Pyodide 314.0.8 本地托管在 `public/pyodide/`，不访问公网 CDN；代码在 module Web Worker 中执行，逐条断言并显示期望与实际，支持超时中止与运行时自动重建、异常反馈、草稿保存、提示、参考答案、重置和上一题/下一题。全部通过才记入学习进度。浏览器不提供 `pip install`，所以 pandas、NumPy、matplotlib、DuckDB 不放进浏览器：数据分析方向配套了 `local-projects/retail-analytics/`，按项目页命令即可在本机 Python 环境真实运行整条流水线；后端服务方向配套 `local-projects/ledger-flow/`，可在本机 Python 3.12+ 环境运行 50 条 pytest 用例（含 SQLAlchemy 2.0 与 Alembic 在 SQLite 上的真实迁移链）、CLI 演示与迁移演练，Docker 与 PostgreSQL 配置已做静态校验但未在本机实测。3 个规范驱动项目（QueuePilot / VaultDrop / PulseBoard）在 `local-projects/project-acceptance/` 提供 55 条 pytest 验收测试与最小参考实现（本机实测 54 通过、1 条符号链接用例在无权限的 Windows 上自动跳过），可以用同一套测试验收自己的实现。
- **先用人话讲**：每节课先用一句不含术语的话、一个日常类比和一个常见误区建立直觉；正文最密的段落前插入“说人话 → 术语翻译 → 具体例子”的三步卡片。
- **真实场景驱动**：每节课从“为什么学、一般用在哪、在系统里起什么作用”讲到代码与验收，并附 3 条生产排障（共 120 条）、可勾选的上线检查清单（共 152 项）和 2 道额外练习。
- **练习不直接给答案**：每节课 1 道主练习 + 2 道额外练习（共 120 道），先写思路、再看提示、最后对答案；答案展开后可标记“这题我会了”，自评计入学习进度。
- **收藏与笔记**：课程页可以收藏本节并把理解、疑问写成笔记（单条最多 2000 字），随进度 JSON 导出，并在 `/progress` 汇总成复习清单。
- **测验与错题本**：前 7 个模块各 8 题（Python 基础、函数与迭代器、类与协议、数据与持久化、并发与异步、测试与质量、Web 与工程化），SQL 建模与迁移、工程协作与 CI 各 12 题，数据分析 16 题，共 96 题，另有综合挑战从 10 个模块共 96 题中均衡抽 30 题；每次作答打乱选项顺序，80% 为通过线，提交后立即显示解析。答错自动进入错题本，之后在任意测验或 `/quiz/review` 中答对同一道题会自动移除；重练每次最多 20 道，成绩不计入测验历史。错题按答错次数以 1 / 3 / 7 天间隔到期提醒复习，再次答错会刷新到期时间。
- **项目实战**：LedgerFlow（复式记账与对账 API，可运行仓库）、QueuePilot（可恢复的后台任务队列）、VaultDrop（文件上传、去重与访问控制）、PulseBoard（实时指标看板与 WebSocket 通知）与 RetailPulse（零售经营分析、Parquet + DuckDB 独立复算）共 5 个项目、39 个可勾选步骤，含技术栈、架构与数据模型、带代码示例的步骤、验收清单、常见坑与扩展方向，进度跨刷新保留。LedgerFlow 与 RetailPulse 附带本地完整源码、样例数据与运行命令（分别 50 / 57 个 pytest 用例）；其余 3 个为规范驱动项目，配套 55 条验收测试与最小参考实现位于 `local-projects/project-acceptance/`。
- **工程专题**：`/topics` 按语言内功、并发、工程化、数据、Web、交付 6 类组织 15 个专题，共 71 个分节、75 项可勾选关键动作，并新增 Docker 与生产部署、Python 求职冲刺两个就业专题。每个专题从现场问题开始，给出分节做法、验收标准、常见误区、延伸阅读与相关课程。
- **语法速查**：`/cheatsheet` 按基础语法、容器与迭代、函数与类、异常文件与数据、并发异步与测试、Web 与工具链、数据分析 7 类收录 64 条写法；支持按空白分词搜索、分类筛选、深链接（`/cheatsheet?q=`）和一键复制示例代码。全站 Python 示例由 `npm run test:content` 自动校验：573 个 Python 代码块先通过 `compile()` 语法检查，其中 58 条速查示例逐条比对输出、3 条速查 pytest 用例实跑、3 条 CLI 示例检查非空，全部 40 节课程的 97 段 Python 示例与 4 个专题的 15 段示例实际执行，并真实运行 RetailPulse 流水线对照基准。
- **学习路线**：首页 `#learning-paths` 与 `/paths` 提供完整进阶、后端服务、数据分析、测试与质量、就业冲刺 5 条路线，每条 4 个阶段（共 20 个阶段），阶段引用真实模块、课程、题包、专题、项目与测验，并写清产出物与“下一项”。起点诊断按目标选路线，`/paths?path=analytics` 或 `/paths?path=career` 可深链直达，键盘方向键 / Home / End 可切换；完成度实时由课程、练习场、专题动作、项目步骤与测验通过情况计算，只把当前路线 id 存在本机，切换路线不会打断阅读位置或清空进度。
- **全站搜索**：按 `Ctrl/Cmd+K` 或 `/` 打开，索引课程正文、5 条学习路线、5 个项目、15 个专题、11 个测验题组、练习场概览与 48 道任务、速查表概览与 64 条写法，共 190 条；支持 `↑/↓` 选择、`Enter` 打开、命中上下文高亮。
- **学习闭环**：`/progress` 展示今日学习分钟数与每日目标（10 / 20 / 30 / 45 分钟可切换）、连续学习天数、最近 7 天投入、今日到期错题与模块掌握度；模块掌握度由课程 40%、练习场 20%、测验最佳 20%、上线检查 10% 与练习自评 10% 合成，并给出“已掌握 / 熟练 / 巩固中 / 起步 / 未开始”等级。可一键导出 Markdown 学习报告，包含周概览、课程进度、掌握度表、待复习错题与下一步建议。
- **进度可备份恢复**：`/progress` 支持导出 JSON、重置、合并导入、覆盖导入；导入前预览文件内容与合并后的结果，损坏文件、版本不兼容或其他应用的进度文件会给出明确提示。新增的活动日志与每日目标随进度一起导出/合并，旧版进度文件无需迁移即可继续使用。
- **移动端与无障碍友好**：响应式布局、可见焦点、语义化标签、键盘导航和减少动画偏好支持；窄屏与页头断点区间无横向溢出。E2E 内置 `@axe-core/playwright` 无障碍审计，在桌面 16 个关键页面与移动端 4 个页面/展开菜单检查 WCAG 2 A/AA 严重级别问题；另有构建体积预算（`npm run test:budget`）与 Pyodide 按需从同源懒加载的断言。

## 快速开始

环境要求：Node.js 20+（推荐 22 LTS 或 24 LTS）。

```bash
npm install
npm run dev
```

打开 <http://localhost:5180/>。

生产构建与本地预览：

```bash
npm run build
npm run preview
```

预览地址：<http://localhost:4180/>。

### 部署静态站点

`npm run build` 会把生产文件输出到 `dist/`（含 `dist/pyodide/` 运行时）。本站使用 Vue Router 的 History 模式，静态服务器必须把未匹配的路径回退到 `index.html`，否则直接访问 `/learn/python-values-types`、`/practice?task=inspect-value`、`/topics/python-object-model`、`/paths?path=analytics` 等深链接会得到 404。

Nginx 的最小配置示例：

```nginx
server {
  listen 80;
  root /var/www/python-learning-center/dist;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

需要确认 `/pyodide/` 目录可公开访问，且服务器为 `.wasm` 返回 `application/wasm`（主流 Nginx `mime.types` 已包含）。Vercel、Netlify、Cloudflare Pages 等静态托管平台也要开启 SPA 回退（Netlify 可用 `_redirects`，Vercel 可用 `rewrites`）。本站不需要后端；学习进度保存在访问者浏览器。

## 浏览器内 Python 运行时

- **本地托管 Pyodide 314.0.8**：运行时文件位于 `public/pyodide/`（`pyodide.mjs`、`pyodide.asm.mjs`、`pyodide.asm.wasm`、`python_stdlib.zip`、`pyodide-lock.json`、`pyodide.js`），构建时原样复制到 `dist/pyodide/`。首次点击运行练习代码时才会按需加载约 13 MB 的运行时，仅打开页面不会下载；加载完成后复用同一个 Worker。
- **module worker**：`src/workers/pyLab.worker.ts` 通过动态 `import('/pyodide/pyodide.mjs')` 加载 ESM 运行时（Pyodide 314 拒绝 classic worker）。
- **超时与恢复**：`src/lib/pyRunner.ts` 维护常驻单例 Worker 和串行队列；首次加载等待上限 45 秒，代码执行上限 6 秒。超时、Worker 报错或运行时加载失败时会 `terminate()` 当前 Worker，下一次运行自动重建并重新加载运行时。界面会把超时、语法错误、缺少 `entry` 入口、运行时异常分别显示为中文提示。
- **测试协议**：`src/lib/pyLabHarness.ts` 在 Pyodide 中运行 Python 测试脚本，向题目作者提供 `assert_eq(actual, expected)`、`assert_close(actual, expected, tol=1e-9)`、`assert_true(condition)`、`assert_in(member, container)`、`assert_raises(exc_type, fn, *args, **kwargs)`。每个测试在独立的 `dict(user_ns)` 副本中执行，通过 `entry` 或用户定义的名字调用答案；测试期间重定向 stdout/stderr，`input()` 会抛出带中文说明的 `RuntimeError`。语法/导入/运行错误返回编译错误信息，断言失败返回期望与实际值。
- **离线校验**：`npm run test:labs` 使用本机 `python`（3.10+）逐一执行 48 道题的参考代码与测试协议，确认所有参考答案全过、所有初始代码不能全过。

浏览器内运行时只用于练习与验证：不提供 `pip install`、持久化文件系统、真实网络或数据库；真实服务行为请以 [Python 官方文档](https://docs.python.org/3/) 与对应框架文档为准。

## 本地 Python 项目（真实 Python 环境）

下面三个目录都不依赖浏览器，直接在本机 Python 环境运行，各自带有独立的 `README.md`、测试与依赖清单。

### RetailPulse：零售经营分析（pandas / DuckDB）

项目位于 `local-projects/retail-analytics/`，需要 Python 3.11+ 以及 pandas、NumPy、matplotlib、DuckDB 与 pytest。使用独立虚拟环境安装 `requirements.txt` 即可（需要固定版本时可用 `requirements-lock.txt`，要求 Python 3.12+），不会污染系统 Python：

```powershell
cd local-projects\retail-analytics
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m retail_analytics run
python -m pytest -q
```

macOS / Linux 把激活命令换成 `source .venv/bin/activate`。流水线依次完成清洗 → 指标 → 图表 → DuckDB/Parquet 复算 → 质量门禁 → 中文 Markdown 报告，先写入临时目录，全部校验通过后才原子替换 `reports/`（已加入 `.gitignore`），包括 `report.md`、`kpi_summary.json`、`quality_report.json`、`duckdb_verification.json`、`clean_orders.parquet`、`rejected_orders.csv` 和两张 PNG 图表；质量门禁失败时上次成功产物保持不变，本次诊断写入同级的 `reports-failed/` 并返回退出码 1。样例数据固定随机种子生成，重复运行的关键产物字节一致；57 个 pytest 用例覆盖清洗、指标、报告、流水线与 CLI。详细口径、目录结构与扩展建议见 [`local-projects/retail-analytics/README.md`](local-projects/retail-analytics/README.md)。

### LedgerFlow：复式记账与对账 API（FastAPI / sqlite3 / SQLAlchemy 2.0 / Alembic）

项目位于 `local-projects/ledger-flow/`，需要 Python 3.12+。安装依赖后可以运行 50 条 pytest 用例、生成对账报告，并在 SQLite 上真实执行 Alembic 迁移链：

```powershell
cd local-projects\ledger-flow
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pytest -q
python -m ledger_flow demo
python -m ledger_flow migrate --url sqlite:///orm-demo.db
```

`demo` 会在 `reports/` 生成 `reconcile_report.json` 与 `openapi.json`（已加入 `.gitignore`）；`migrate` 在本地 SQLite 上执行 `alembic upgrade head`，`--revision base` 可回退到空库（Alembic 迁移的 downgrade 路径由测试覆盖）。50 条测试（API 41 条 + SQLAlchemy / Alembic 9 条）覆盖复式分录、幂等入账、事务回滚、游标分页、对账 SQL、鉴权与 API 契约，以及 SQLAlchemy 2.0 会话/事务边界与 Alembic 迁移链。仓库还提供 `Dockerfile`、`compose.yaml` 与 `.github/workflows/ci.yml`，并已通过静态解析/配置检查；当前项目验证环境没有 Docker 与 PostgreSQL 服务，**SQLAlchemy 2.0 与 Alembic 仅在本地 SQLite 上实测，镜像构建、Compose 启动、PostgreSQL 实际迁移与锁行为未在本机实测**，相关边界在项目页与课程中明确标注，请在具备 Docker 与 PostgreSQL 的机器上实际演练。详细说明见 [`local-projects/ledger-flow/README.md`](local-projects/ledger-flow/README.md)。

### 规范项目验收测试包：QueuePilot / VaultDrop / PulseBoard

`local-projects/project-acceptance/` 为 3 个规范驱动项目提供可本机运行的 pytest 验收测试与最小参考实现（三个独立顶层包 `queuepilot/`、`vaultdrop/`、`pulseboard/`，避免相互冲突），需要 Python 3.11+，依赖只有 fastapi、httpx、python-multipart 与 pytest：

```powershell
cd local-projects\project-acceptance
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-lock.txt
python -m pytest -q
```

共 55 条用例：QueuePilot 16 条（SQLite 原子抢占、租约与心跳、退避重试、死信、幂等结果与优雅停机）、VaultDrop 9 条（路径穿越与符号链接、流式上传超限早停、内容寻址去重、HMAC 签名 URL、引用计数删除与 FastAPI 接口）、PulseBoard 30 条（一次性票据、滑动窗口 p95、有界发送队列与慢消费者关闭、心跳状态机、房间扇出与游标补发 `resync`、lifespan 停机与 FastAPI/WebSocket 接口）。本机（Windows、Python 3.14）实测 54 passed + 1 skipped：跳过的是 `safe_join` 的符号链接逃逸用例（未开启 Windows 开发者模式时没有创建符号链接的权限，测试自动 skip 并说明原因），在 Linux/macOS 或开启开发者模式后 55 条全部通过。测试全部使用 `asyncio.run`、`TestClient` 与假时钟/毫秒级超时，不需要 Redis、Docker 或真实长等待。

这套测试可以直接验收你自己的实现：保留 `tests/` 与 `pyproject.toml`，按 [`local-projects/project-acceptance/README.md`](local-projects/project-acceptance/README.md) 列出的公开接口实现 `queuepilot/`、`vaultdrop/`、`pulseboard/`，再运行 `python -m pytest -q`。**未实测边界**：本机没有 Docker、PostgreSQL、真实 Redis 与 TLS 终止代理，因此 Dockerfile / Compose 构建、PostgreSQL 版队列、Redis 多实例房间扇出、真实 `wss://` 与 k6 压测均未实测；验收包覆盖的是单进程内存/SQLite 实现与接口契约。PulseBoard 规范步骤 7 的示例在默认 `max_dropped=20` 下 4 次 `offer` 就期望关闭，与“超过阈值才关闭”的文字契约不一致；验收包以文字契约为准，并在测试中显式传入较小的 `max_dropped`（详见验收包 README）。

## 可用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器，端口 `5180` |
| `npm run build` | 类型检查并构建生产包到 `dist/` |
| `npm run preview` | 预览生产构建，端口 `4180` |
| `npm run typecheck` | 运行 `vue-tsc --noEmit` |
| `npm run lint` | 运行 ESLint |
| `npm test` | 运行 Vitest 单元测试 |
| `npm run test:labs` | 用本机 Python 实跑 48 道练习题的参考代码与初始代码（48 份题解、213 项测试） |
| `npm run test:content` | 在本地项目依赖环境编译全站 573 个 Python 代码块，实际执行 40 节课程的 97 段示例、4 个专题的 15 段示例与速查示例，并运行 RetailPulse 流水线校验基准文案 |
| `npm run test:budget` | 检查生产构建首屏 JS/CSS、最大分块与全部资源 gzip 预算，并确认 Pyodide 未在首屏预加载（需先 `npm run build`） |
| `npm run test:e2e` | 运行 Playwright 端到端测试与 axe 无障碍审计（自动在 `4181` 启动开发服务器） |
| `npm run test:e2e:preview` | 先生产构建，再用 `vite preview` 跑同一套 E2E 与无障碍审计，验证打包后的 History 路由、Pyodide 资源路径与 Worker 执行 |
| `npm run test:e2e:edge` | 可选：使用系统 Microsoft Edge（Chromium）运行同一套 E2E 与无障碍审计 |
| `npm run test:e2e:firefox` | 可选：使用 Playwright 自带 Firefox 运行同一套 E2E 与无障碍审计（首次需 `npx playwright install firefox`） |
| `npm run test:e2e:webkit` | 可选：使用 Playwright 自带 WebKit 运行同一套 E2E 与无障碍审计（首次需 `npx playwright install webkit`） |

本地 Python 项目各自在目录内运行 pytest：`local-projects/retail-analytics/`（57 条）、`local-projects/ledger-flow/`（50 条）与 `local-projects/project-acceptance/`（55 条，Windows 下 1 条符号链接用例自动跳过）；根目录的 npm 脚本不代跑这些测试。

## 内容清单

### 课程：10 个模块 / 40 节 / 506 分钟

| 模块 | 课程 |
| --- | --- |
| Python 基础：对象、文本与容器 | 变量、对象与类型：一切皆对象；字符串与格式化：把数据变成可读文本；列表、元组与切片：有序数据的取舍；字典与集合：用哈希组织数据 |
| 函数、作用域与迭代器 | 分支、循环与推导式：把流程写清楚；函数、作用域与闭包：让行为可组合；迭代器与生成器：按需产出数据流；模块、包与虚拟环境：让项目可复现 |
| 类、协议与组合 | 类与 dataclass：把不变量写进对象；魔术方法与协议：让对象融入语言；继承、组合与接口：把变化关在边界内 |
| 异常、文件与数据持久化 | 文件、路径与编码：把边界处理干净；SQL、sqlite3 与事务：让数据在并发下正确；数据清洗与聚合：从原始行到可信报表 |
| 并发、异步与 GIL | 线程、进程与 GIL：先分清瓶颈在哪；asyncio：用事件循环组织等待；并发控制、重试与背压：让异步系统稳住 |
| 测试、替身与质量策略 | pytest 基础：断言、fixture 与参数化；替身与边界：mock 只放在系统边缘；测试策略：金字塔、契约与属性测试 |
| 类型边界、FastAPI 与请求生命周期 | 类型注解与运行时校验：把边界写清楚；FastAPI 接口：契约、状态码与幂等；依赖注入、中间件与后台任务：管好请求生命周期 |
| 数据分析：从脏数据到可复现结论 | pandas 数据模型：Series、DataFrame 与 Copy-on-Write；读取与清洗：dtype、缺失值与拒绝明细；分组、连接与透视：让指标口径可验证；时间序列：resample、rolling 与补齐空周；可复现交付：matplotlib、Parquet 与 DuckDB 复算；缺失值与 dtype：NaN、NA、Nullable 与内存边界；多表连接校验：validate、indicator 与防行膨胀；时区与期间对比：UTC 存储、自然月与同比环比；统计基础与 A/B 实验：置信区间、效应量与决策 |
| SQL 与数据建模：窗口、索引、ORM 与迁移 | 窗口函数与 CTE：在 SQL 里做排名、累计与留存；关系建模与索引：从 ER 图到查询计划；SQLAlchemy 2.0：会话、事务与查询边界；PostgreSQL 与 Alembic：迁移、锁与线上变更 |
| 工程协作：CLI、Git、依赖与 CI | 命令行与环境变量：写出可自动化的 Python 工具；Git 工作流：小步提交、约定式提交与安全回滚；虚拟环境与依赖锁定：让“我这能跑”变成“到处能跑”；CI 与团队协作：把检查写成流水线，让合并可信任 |

每节课附：学习目标、真实场景、说人话（一句话 / 类比 / 误区）、带“术语翻译 + 例子”的正文卡片、生产排障 3 条（共 120 条）、检查清单 3–5 项（共 152 项）、1 道主练习 + 2 道额外练习（共 120 道）、参考链接与关联练习场任务。

### 学习路线：5 条 / 20 个阶段

- **完整进阶（`full`）**：语言内功与数据基本功 → 并发、异步与工程质量 → Web 契约与服务交付 → 数据分析、SQL 与就业交付，覆盖全部 10 个模块、9 个题包、15 个专题、5 个项目与 11 个测验题组。
- **后端服务（`backend`）**：语言与数据底座 → 并发、异步与质量 → API 契约、SQL 与工程协作 → 服务项目作品集与求职冲刺（LedgerFlow、QueuePilot、VaultDrop、PulseBoard、SQL 与 CI 专题与综合挑战）。
- **数据分析（`analytics`）**：Python 与表格思维 → pandas 清洗、分组与时间序列 → 数据质量、时间口径与实验统计 → 本地流水线与综合验收（RetailPulse、数据质量专题与 DuckDB 独立复算）。
- **测试与质量（`quality`）**：可测试的语言基础 → pytest、替身与并发测试 → 类型边界、SQL 质量与可复现 → 端到端验收与交付（含 5 个项目、SQL 迁移校验与求职专题）。
- **就业冲刺（`career`）**：语言、函数与数据底座 → SQL、FastAPI 与工程协作 → 异步、测试与质量门禁 → 项目作品集与求职冲刺（LedgerFlow、PulseBoard、RetailPulse、求职专题与综合挑战）。

每条路线 4 个阶段、共 20 个阶段；阶段只引用站内真实内容，同一路线内资源不重复。完成度按课程节数、练习场通过任务数、专题有效勾选数、项目有效步骤数与测验通过情况（任意一次得分率 ≥ 80%）实时汇总，阶段内按“课程 → 练习场 → 专题 → 项目 → 测验”推荐第一项未完成内容；项目每步按 20 分钟、测验每组按 6 分钟估算，其余沿用各自标注的预计时长。

### 测验：96 题 / 11 个题组

- 前 7 个模块题组各 8 题（Python 基础、函数与迭代器、类协议与组合、异常文件与数据、并发与异步、测试与质量、Web 与服务），SQL 建模与迁移、工程协作与 CI 各 12 题，数据分析题组 16 题（缺失值与 dtype、merge 校验、时区与期间、A/B 实验统计），共 96 题。
- 综合挑战 `mixed`：从 10 个模块共 96 题中按模块均衡抽取 30 题。
- 错题重练 `review`：按最近答错时间排序，每次最多 20 题；答对即从错题本移除，答错继续保留并累加次数。错题在答错后 1 天首次到期，再次答错按 3 天、7 天顺延，进度页会提示今日待复习数量。

### Python 练习场：9 个题包 / 48 道任务

| 题包 | 任务 |
| --- | --- |
| PACK 01 对象、文本与容器 | 先判断类型与可变性；清洗混杂的标签文本；用切片实现分页；合并多份购物车 |
| PACK 02 流程、函数与迭代器 | 筛选并排序商品列表；用闭包生成密码校验器；惰性计算累计平均值；解析命令行启动参数 |
| PACK 03 类、协议与适配器 | 守住余额不变量的银行账户；实现可比较可求和的 Money 值对象；用组合包一层缓存抓取器；用适配器隔离旧支付网关 |
| PACK 04 文件、事务与数据管道 | 阻止路径穿越的安全拼接；用事务完成原子转账；清洗并聚合销售流水 |
| PACK 05 并发、异步与限流 | 把任务轮询分给多个 worker；估算固定并发槽位的完成时间；计算指数退避的重试间隔；滑动窗口限流决策 |
| PACK 06 测试、替身与二分定位 | 用严格解析器练边界断言；写一个可控的时间替身；用二分定位第一个失败版本 |
| PACK 07 Web 校验、幂等与分页 | 在边界做运行时注册校验；用幂等键避免重复创建；解析分页依赖参数 |
| PACK 08 数据分析：清洗、指标与复算 | 像 DataFrame 一样筛选并派生列；清洗一行订单并只报第一个拒绝原因；用整数分计算经营 KPI 与品类汇总；补齐自然周并计算 4 周滚动均值；实现五项质量门禁与独立复算比对；按列策略处理缺失值并审计影响行数；模拟 left merge 并审计重复键与行膨胀；补齐月份网格并计算环比与同比；计算比例的标准误与置信区间；模拟窗口函数：累计、分区累计与密集排名；用置信证据与护栏指标做 A/B 决策 |
| PACK 09 SQL 与工程协作 | 用窗口函数取每个账户最新一条流水；按最左前缀原则组装复合索引列；模拟条件更新：原子扣款与事务回滚；校验并排序 Alembic 迁移链；解析并校验环境变量配置；校验约定式提交标题；根据约束选择最高兼容版本；汇总 CI 任务状态并给出合并门禁；用显式 ROWS 帧计算逐笔累计余额；用 EXPLAIN QUERY PLAN 验证索引与临时排序；用 argparse 解析部署命令并转成可测返回值；按约定式提交计算下一个语义化版本 |

每题包含业务场景、验收要求、初始代码、提示、参考答案、解释和 3–5 项可执行测试（共 213 项）；48 道题全部映射到真实课程，并接入搜索索引、课程页入口、首页与进度页统计。PACK 08 用纯 Python 模拟 pandas 的数据模型与指标口径，真实的 pandas / DuckDB 版本在本地项目中运行；PACK 09 用标准库 sqlite3 与纯 Python 覆盖窗口函数、显式 ROWS 帧、EXPLAIN QUERY PLAN、事务、Alembic 迁移链、argparse CLI、语义化版本与 CI 门禁，SQLAlchemy / PostgreSQL 的真实驱动与迁移在本地 `ledger-flow` 项目中演示。

### 项目实战：5 个项目 / 39 个步骤

- **LedgerFlow**：复式记账与对账 API（`ledger-api`，9 步，可运行仓库，50 个 pytest 用例）
- **QueuePilot**：可恢复的后台任务队列（`job-queue`，7 步，规范驱动，验收包 16 条）
- **VaultDrop**：文件上传、去重与访问控制服务（`vaultdrop`，8 步，规范驱动，验收包 9 条）
- **PulseBoard**：实时指标看板与 WebSocket 通知（`pulseboard`，7 步，规范驱动，验收包 30 条）
- **RetailPulse**：零售经营分析与 DuckDB 复算（`retail-analytics`，8 步，本地可运行，57 个 pytest 用例）

每个项目包含业务问题与学习目标、技术栈、架构与数据模型、带代码示例的分步实现、验收清单、常见坑与扩展方向。LedgerFlow 与 RetailPulse 标注为“本地可运行”，项目页提供 `local-projects/ledger-flow/` 与 `local-projects/retail-analytics/` 的安装与运行命令、预期产物清单和本地测试数量；LedgerFlow 页面明确说明 Docker / PostgreSQL 未在本机实测的边界。其余 3 个项目标注为规范驱动（spec），项目页会提示 `local-projects/project-acceptance/` 的验收测试包与最小参考实现（共 55 条用例，可用同一套测试验收自己的实现），并标注 Docker、PostgreSQL、Redis 多实例与 TLS/压测未实测的边界。步骤勾选保存在本机进度中。

### 工程专题：15 个专题 / 6 个类别 / 71 个分节 / 75 项动作

- **语言内功**：Python 对象模型：可变性、身份与协议
- **工程化**：类型注解与运行时边界；Python 项目工程化：uv、ruff、mypy、pytest 与 CI 门禁
- **并发**：并发选型：GIL、线程、进程与 asyncio；asyncio 韧性：超时、取消、重试与背压
- **数据**：数据完整性：事务、幂等、迁移与数据管道；pandas 性能与内存：dtype、向量化、分块与引擎选型；数据分析可复现交付：口径契约、质量门禁与独立复算；pandas 数据质量：dtype 契约、主键审计、连接对账与质量报告；时间口径与实验统计：时区、期间对比与 A/B 决策
- **Web**：Python API 契约：边界校验、错误模型、分页与幂等
- **交付**：可观测性与 SLO；Python 服务交付：容器、配置、迁移、优雅停机与发布；Docker 与生产部署：镜像、健康检查、配置与发布；Python 求职冲刺：项目作品集、简历、面试与复盘

每个专题包含现场问题、可衡量结果、分节做法与验收标准、代码示例、常见误区、可勾选关键动作、延伸阅读与相关课程。

### 语法速查：7 个类别 / 64 条

- 基础语法：解包与星号收集、f-string 格式化、列表 / 字典 / 集合推导式、海象运算符、`match / case` 结构模式匹配、`enumerate` 与 `zip`、三元表达式与 `or` 默认值、切片与步长。
- 容器与迭代：`sorted` 与多级排序、`Counter` 计数与 Top N、`defaultdict` 分组、字典合并与安全取值、生成器函数与 `yield`、生成器表达式与 `any / all`、`itertools` 常用三件套、集合运算去重与比对。
- 函数与类：默认参数用 `None` 哨兵、可变参数与仅关键字参数、闭包与 `nonlocal`、装饰器与 `functools.wraps`、`with` 与 `contextmanager`、dataclass 可变与冻结、`__enter__ / __exit__` 与资源释放、`super()` 与 `property`。
- 异常、文件与数据：`try / except / else / finally`、自定义异常与异常链、`pathlib` 与路径穿越防护、`with open` 与原子写入、`json` 序列化与容错读取、`Decimal` 处理金额、`sqlite3` 参数化查询与事务、`csv` 读写与表头。
- 并发、异步与测试：`ThreadPoolExecutor` 与 `as_completed`、`asyncio.run` 与 `TaskGroup`、`asyncio.timeout` 与取消清理、`asyncio.to_thread` 与 `Semaphore`、`pytest.raises` 断言异常、`pytest.mark.parametrize` 参数化、fixture 与 `yield` 清理、`tmp_path` 与 `monkeypatch`。
- Web 与工具链：FastAPI 路由与响应模型、`Depends` 与 `yield` 依赖、Pydantic v2 严格模型、`HTTPException` 与统一错误映射、`uv` 初始化/依赖与锁定、`ruff` 与 `mypy` 常用命令、`pytest` 常用运行方式、标准库 `logging` 基础配置。
- 数据分析（16 条）：`read_csv` 保留原文与显式类型、字符串清洗与缺失维度填充、`groupby` 命名聚合与稳定排序、`merge(validate=...)` 基数校验与 `indicator`、`pivot_table` 交叉表与行列合计、补齐自然周与 `resample` / `rolling`、matplotlib Agg 后端与可复现 PNG、DuckDB 直接查询 Parquet 独立复算、缺失审计统一识别空值、可空 dtype 与 `category`、`merge` 未命中审计、连接前后对账行数、UTC 解析与业务时区换算、补齐月份网格再算环比、转化率标准误与 95% 置信区间、DuckDB 窗口函数。

每条包含语法、说明、可运行示例与示例输出；示例代码由 `npm run test:content` 自动校验输出，也可复制到练习场或本机 Python 中验证。

### 全站搜索：190 条索引

- 40 节课（标题、摘要、正文、表格、代码示例、说人话卡片与生产深挖）
- 5 条学习路线（目标、受众、产出、核心能力与各阶段文本）
- 5 个项目、15 个专题
- 11 个测验题组
- 49 条练习场索引（总入口 + 48 道任务）
- 65 条速查索引（总入口 + 64 条写法）

## 路由

| 路径 | 页面 |
| --- | --- |
| `/` | 首页：学习路线、练习场入口、语法速查分类、项目、专题、测验入口 |
| `/paths` | 学习路线：起点诊断、5 条路线详情、阶段时间轴与规则说明（`?path=full\|backend\|analytics\|quality\|career`） |
| `/learn` | 课程总览、模块筛选与关键词搜索（`/learn?module=basics` 只看指定模块） |
| `/learn/:slug` | 课程详情：说人话、场景、正文、生产排障、检查清单、练习、收藏与笔记、关联练习与专题 |
| `/practice` | Python 练习场：题包/状态筛选、浏览器内运行测试、提示、参考答案与草稿（`?pack=`、`?task=`） |
| `/quiz` | 测验中心、错题本与历史成绩 |
| `/quiz/:setId` | 答题、结果与逐题复盘（`setId` 为 10 个模块、`mixed` 或 `review`） |
| `/projects` | 项目实战列表与进度 |
| `/projects/:slug` | 项目架构、分步任务与验收；LedgerFlow 与零售分析项目含本地运行命令与产物清单，3 个规范驱动项目提示验收测试包位置 |
| `/topics` | 工程专题列表、分类筛选与进度 |
| `/topics/:slug` | 专题场景、分节做法、验收、关键动作与相关课程 |
| `/cheatsheet` | 语法速查表：搜索、分类筛选、深链接与复制（`?q=`） |
| `/progress` | 今日学习目标、连续学习、间隔复习队列、模块掌握度、收藏与笔记、测验记录、错题本、Markdown 学习报告、导入导出与重置 |
| 其他路径 | 404 页面 |

## 学习状态

学习状态保存在浏览器 `localStorage`，键名为：

```text
python-learning-center-progress-v1
```

包含：

- 已完成课程
- 收藏的课程与每节课的笔记（单条最多 2000 字）
- 每节课检查清单勾选与练习自评
- 工程专题关键动作勾选
- 每个项目的步骤完成状态
- Python 练习场已通过的任务 id
- 测验记录（题组、分数、题数、时间）
- 错题本（题目、来源题组、最近答错时间、答错次数）
- 学习活动日志（课程、检查清单、练习自评、练习场、测验、专题、项目等动作的分钟数与时间，按本地日期 + 动作去重，最多保留 500 条）
- 每日学习目标分钟数（默认 20，可在 10 / 20 / 30 / 45 之间切换）

草稿与路线选择单独保存：

- 练习场代码草稿：`python-learning-center-py-lab-draft-v1:<taskId>`（`localStorage`）
- 课程练习思路草稿：`python-learning-center-exercise-draft-v1:<lessonSlug>:<index>`（`sessionStorage`）
- 当前选中的学习路线：`python-learning-center-learning-path-v1`（`localStorage`，仅保存路线 id `full` / `backend` / `analytics` / `quality` / `career`，不包含学习进度，也不随进度 JSON 导出；切换路线、重置学习进度都不会清空已有学习记录，`/paths?path=...` 深链接会同步更新该值）

学习进度页可以导出 JSON 备份，文件名形如 `python-learning-center-progress-2026-12-21.json`，内容结构为 `{ app: "python-learning-center", version: 1, exportedAt, progress }`。导入前会预览文件内容和合并后的结果：

- **合并导入**：课程、检查清单、练习自评、专题动作、项目步骤、练习场通过记录取并集；测验记录去重；同一道错题取较新的记录；活动日志按“本地日期 + 动作 id”去重合并，每日目标取两边较大值；同一节课的两段笔记拼接（不超过 2000 字）。
- **覆盖导入**：用文件里的进度替换当前进度。
- **拒绝导入**：非 JSON、缺少进度、版本不兼容、不是 Python 学习中心导出的文件都会给出中文提示且不修改现有进度。缺少活动日志或每日目标的旧进度文件会自动回退默认值，无需手动迁移。

此外，`/progress` 可以把当前学习情况导出为 Markdown 报告（`python-learning-center-report-YYYY-MM-DD.md`），包含生成时间、最近 7 天概览、课程进度与下一节、模块掌握度表、今日待复习与即将到期错题、练习场/项目/专题/检查统计、本周每日记录与下一步建议。

清除站点数据或点击“重置学习进度”可以恢复初始状态。除 Pyodide 运行时文件外，本站不发起业务网络请求。

## 技术栈与结构

Vue 3 + TypeScript + Vite + Pinia + Vue Router，自定义 CSS，无 UI 框架；Pyodide 314.0.8 本地托管。

```text
public/pyodide/  Pyodide 运行时（ESM、WASM、标准库与 lock 文件）
local-projects/
  retail-analytics/    本地 Python 数据分析项目（源码、样例数据、57 条 pytest 用例与独立 README）
  ledger-flow/         本地 Python 记账 API 项目（FastAPI / sqlite3 / SQLAlchemy 2.0 / Alembic、50 条 pytest、CLI 演示、Docker/CI 配置与独立 README）
  project-acceptance/  3 个规范驱动项目的验收测试包（55 条 pytest 用例）与最小参考实现（queuepilot / vaultdrop / pulseboard）
src/
  components/    通用组件：导航、搜索、代码块、练习卡、速查卡等
  data/          课程（courses/）、练习场（pyLabs/）、测验（quizzes/）、项目（projects/）、专题、速查表、学习路线与内容完整性测试
  layouts/       应用外壳
  lib/           纯函数：搜索、测验抽题、进度与导入导出、学习路线计算、Markdown、语法高亮、Pyodide 测试协议与执行器
  stores/        Pinia 持久化状态
  styles/        设计 token、基础样式、布局、组件与页面样式
  views/         14 个页面视图（含 404）
  workers/       运行 Pyodide 的 module Web Worker
e2e/             Playwright 端到端冒烟测试与 axe 无障碍审计
scripts/         练习实跑校验、内容示例全量执行校验、构建体积预算检查、生产预览与 Edge / Firefox / WebKit E2E 启动器
.github/         GitHub Actions CI：前端检查与体积预算、数据分析项目多版本矩阵、内容示例、LedgerFlow、规范项目验收测试与 E2E
```

## 测试与质量

```bash
npm run lint
npm run typecheck
npm test
npm run test:labs
npm run test:content
npm run build
npm run test:budget
npm run test:e2e
npm run test:e2e:preview
```

`npm run test:e2e` 默认使用本机 Chrome（`channel: 'chrome'`），并在 `4181` 端口自动启动开发服务器；`npm run test:e2e:edge` 用系统 Microsoft Edge（`channel: 'msedge'`）跑同一套测试，也可以直接设置 `PLAYWRIGHT_CHANNEL=msedge`；`npm run test:e2e:firefox` 与 `npm run test:e2e:webkit` 分别使用 Playwright 自带的 Firefox 与 WebKit（首次需 `npx playwright install firefox webkit`），也可设置 `PLAYWRIGHT_BROWSER=firefox` 或 `PLAYWRIGHT_BROWSER=webkit` 直接运行。`npm run test:e2e:preview` 会先执行生产构建，再用 `vite preview` 启动同一套测试，适合发布前验证打包结果。E2E 同时包含 axe 无障碍审计（桌面 16 个关键页面、移动端 4 个页面与展开的导航菜单）以及“首次点击运行前不下载 Pyodide、运行后只从同源 `/pyodide/` 加载”的断言。

`npm run test:content` 需要 pandas / matplotlib / DuckDB / pytest / FastAPI / SQLAlchemy / Alembic：先在 `local-projects/retail-analytics/` 激活虚拟环境再执行，或用 `PYTHON=/path/to/python` 指定解释器（建议同时安装 `local-projects/retail-analytics/requirements.txt` 与 `local-projects/ledger-flow/requirements.txt`，可用 `requirements-lock.txt` 固定版本）。它会转译整棵 `src/data` 模块树，先编译全站所有 Python 代码块（语法错误直接失败；练习场参考/初始代码与带 `lang: 'sql'` 的测验代码单独校验），再逐条执行速查示例并比对输出（58 条直接执行并比对输出、3 条运行 pytest、3 条 CLI 命令仅检查示例与输出非空），按顺序执行全部 40 节课程的 97 段 Python 示例（多文件测试示例落盘后用 pytest 运行、`python -m` 模块入口与独立脚本实跑、Alembic `env.py` 在临时项目里真实执行 `upgrade head`，pandas 课程复用 `local-projects/retail-analytics/data/` 的样例数据与项目函数生成上下文）与 4 个专题的 15 段示例，最后真实运行一次 RetailPulse 流水线并对照样例基准。

`npm run test:budget` 的预算定义在 `scripts/check-build-budget.mjs`：首屏 JS、首屏 CSS、最大单个 JS 分块与全部 JS/CSS 分块按 gzip 计，分别不超过 560 kB、40 kB、200 kB 与 680 kB；`index.html` 按原始字节不超过 5 kB。当前构建实测为 467.5 kB、24.8 kB、172.8 kB、569.8 kB 与 1.6 kB；Pyodide 运行时（约 12.9 MB）不在首屏加载，首次点击运行后从同源 `/pyodide/` 懒加载。

CI 配置在 `.github/workflows/ci.yml`：`web` 跑 lint / typecheck / Vitest / 练习场离线校验 / build / 构建体积预算；`retail-analytics` 在 Python 3.11、3.12（锁定依赖）与 3.14 上安装依赖并连续运行两次流水线；`content-examples` 安装 retail-analytics 与 ledger-flow 两份锁定依赖后跑内容示例校验；`ledger-flow` 在 Python 3.12 上安装锁定依赖并运行 pytest（50 条）、CLI 演示与 SQLite 上的 Alembic 迁移；`project-acceptance` 在 Python 3.12 上安装验收包锁定依赖并运行 55 条规范项目验收测试；`e2e` 用 Playwright 自带 Chromium 分别跑开发服务器与生产预览两套端到端测试（含 axe 无障碍审计）。GitHub Actions 云端运行无法在本机实际触发，已用相同命令在本地等价验证（含全新 venv 按 `requirements-lock.txt` 安装）；同一套 20 项 E2E 与无障碍审计另已在本机 Windows 上分别用 Chrome、Edge、Firefox 与 WebKit 四个引擎跑通。

### 单元测试（122 项）

- 进度计算、持久化序列化、错题记录与清除、收藏与笔记的增删与长度限制
- 进度 JSON 导出/导入往返、版本校验、其他应用文件拒绝、合并导入规则（并集、去重、较新错题、笔记拼接、活动日志按日期去重与每日目标取大）
- 学习闭环：活动日志幂等记录与解析、每日目标边界、今日摘要与最近 7 天统计、连续学习（今日未活动不打断）、错题 1 / 3 / 7 天间隔与到期队列、模块掌握度权重与等级、Markdown 学习报告内容、旧进度文件缺字段回退默认
- 学习路线：5 条路线 / 20 个阶段的数据稳定性与引用完整性、路线内资源不重复、完整路线覆盖全站内容、测验 80% 阈值、专题与项目有效索引计数、阶段推荐顺序（课程 → 练习场 → 专题 → 项目 → 测验）、路线选择的 localStorage 读写与异常回退、各路线进度汇总与 100% 完成态
- 测验抽题、判分、通过线、选项随机化与错题重练题目构建
- 搜索索引、正文命中、测验题干命中、结果片段截断与关键词高亮（含正则特殊字符）
- Markdown 渲染、语法高亮与格式化工具
- Pyodide 测试协议（`assert_*`、独立命名空间、`input()` 拒绝、编译/运行错误分类）
- 内容完整性：10 个模块 / 40 节课 / 506 分钟、每节课的人话卡片、场景、排障、检查清单、练习与参考、152 项清单与 120 道练习
- Python 练习场：9 个题包 / 48 道任务（含 PACK 09 的 12 道 SQL 与工程协作题）的唯一性、字段完整性、40 节课全覆盖、题包与课程映射、搜索索引
- 测验：96 道题（analytics 16、sql 12、workflow 12、其余各 8）、11 个题组、单选/多选答案有效性与综合挑战抽题
- 项目：5 个项目、39 个步骤、验收清单、`ledger-api` 与 `retail-analytics` 的本地运行信息、3 个规范驱动项目的验收包路径提示与搜索索引
- 工程专题：15 个专题、6 个类别、71 个分节、75 项动作、相邻导航、相关课程有效性与搜索关键词
- 速查表：7 类 64 条、字段完整性与课程关联
- 全站搜索索引 190 条（40 + 5 + 5 + 15 + 11 + 49 + 65）、路线可搜索性及链接唯一性
- 本地项目 `local-projects/ledger-flow/` 另有 50 个 pytest 用例、`local-projects/retail-analytics/` 另有 57 个 pytest 用例、`local-projects/project-acceptance/` 另有 55 条验收用例（本机 54 通过 + 1 条 Windows 符号链接权限用例跳过），独立于前端单测运行；`npm run test:content` 额外编译全站 573 个 Python 代码块、实际执行 40 节课程 97 段示例、4 个专题 15 段示例与速查示例，并校验真实流水线输出；`npm run test:budget` 校验构建产物 gzip 体积预算与 Pyodide 未首屏预加载

### 端到端测试（20 项，Playwright；默认 Chrome，可切换 Edge / Firefox / WebKit）

- 主要路由渲染、页面标题、404 页面，且无控制台或运行时错误（含学习路线 `/paths?path=career`、SQL 与工程协作课程、LedgerFlow 与零售分析本地项目、Docker 与求职专题、SQL / 工程协作 / 综合测验）
- Python 基础模块闭环：模块筛选、课程人话/场景/排障/清单/练习、收藏与笔记、检查清单、练习自评与草稿、刷新恢复、进度页汇总、学习路线完成度与进度页当前路线卡、搜索命中、测验答错进入错题本并在重练清空
- Python 练习场闭环：初始代码运行失败且不记进度、提示/参考答案、填入参考代码后 5 项测试全过并写入 `pyLabs`、刷新后草稿与已通过状态保留、题包筛选（含 PACK 08 数据题包与 PACK 09 SQL/工程协作题包）、首页/进度页/课程列表/课程详情入口
- Pyodide 运行时：首次点击运行前不请求运行时、运行后只从同源 `/pyodide/` 懒加载；死循环触发运行超时、Worker 重建后恢复正常、不写入通过记录
- 无障碍审计（`@axe-core/playwright`，WCAG 2 A/AA critical / serious）：桌面 16 个关键页面、移动端 4 个页面与展开的导航菜单均无违规；审计在减少动画偏好下进行，覆盖对比度、可访问名称、可聚焦滚动区域等规则
- 错题本：答错入本、重练答对清空且不污染测验历史、空态展示
- 学习闭环：今日学习分钟数与每日目标切换并跨刷新保留、连续学习天数与最近 7 天记录、错题到期列表与 `/quiz/review` 入口、模块掌握度显示、Markdown 学习报告下载与内容校验、0 / 48 练习场统计口径
- 学习路线：首页与 `/paths` 渲染 5 条路线与 4 个阶段、起点诊断按目标切换路线（含就业冲刺）、`?path=` 深链与刷新保留、localStorage 持久化、Tab 键盘方向键 / Home / End 切换、路线内容 chip 跳转、注入真实进度后完成度与下一项更新、阶段完成态与整条路线 100% 完成态、进度页当前路线卡与搜索命中路线
- 进度导出、重置、合并导入、覆盖导入、非法文件拒绝与错题移除/清空
- 专题关键动作勾选刷新后保留与清空、专题分类筛选（含数据类 5 个专题、交付类 Docker 与求职专题）
- 课程收藏与笔记保存、刷新后恢复、进度页汇总与删除
- 速查页：首页 7 类入口、搜索、分类筛选（含数据分析）、清除筛选、深链接、复制示例代码与空态
- 项目页：5 个项目（3 个规范驱动 + LedgerFlow 与 RetailPulse 2 个本地可运行）与步骤数、RetailPulse 与 LedgerFlow 本地运行区块、命令与产物清单、步骤勾选、刷新保留与列表进度
- 全站搜索：`Ctrl+K` 开关、快速搜索词、`↑/↓/Enter` 键盘导航、课程/路线/练习/项目/专题/速查结果跳转与高亮（含 RetailPulse、LedgerFlow、DuckDB 速查与学习路线）
- 从主要入口递归访问站内链接，确认没有 404 或渲染失败的页面
- 1440px 桌面宽度、390px 移动端宽度及 1041–1201px 页头断点区间下关键页面无横向溢出（含 `/paths?path=career`、`/learn/python-sql-window-cte`、`/learn/python-ci-collab`、`/quiz/sql`、`/quiz/workflow`、`/topics/python-docker-deployment`、`/topics/python-job-search` 与 `/practice?task=latest-entry-per-account`）
- 320px 超窄屏下含长代码片段的课程、项目、专题、测验详情页与学习路线页无横向溢出（含全部数据分析课程、SQL 与工程协作课程、LedgerFlow 与 RetailPulse 本地项目页）

### 版本管理与本地 Git 基线

- 根目录是本地 Git 仓库（`main` 分支），整个项目（含 `local-projects/`）由根仓库统一跟踪，不再包含嵌套 Git 仓库；`node_modules/`、`dist/`、Playwright 测试产物、Python 虚拟环境与缓存、运行报告目录以及 `.env` 已写入 `.gitignore`。
- 基线提交覆盖前端源码、课程/专题/速查数据、练习场、E2E 与校验脚本、本地 Python 项目以及 `.github/workflows/ci.yml`；当前仅有本地提交，未配置远端仓库，也未推送到任何托管平台。
- 提交前建议在本地完整运行上文“测试与质量”中的命令与三个本地 Python 项目的 pytest；GitHub Actions 工作流只在云端运行，本地以相同命令等价验证。

## 说明

- 本站没有后端；学习进度、笔记、收藏与草稿只保存在当前浏览器，清理站点数据前请先导出备份。
- 首次在练习场点击运行代码时才会按需加载本地 Pyodide 运行时（约 13 MB），加载完成后的执行都在浏览器 Web Worker 内完成，不访问网络。
- 浏览器内练习只用 Python 标准库；需要 pandas、NumPy、matplotlib、DuckDB 的数据分析项目在 `local-projects/retail-analytics/` 用本机 Python 运行，需要 FastAPI / Pydantic / SQLAlchemy / Alembic / pytest 的记账 API 项目在 `local-projects/ledger-flow/` 用本机 Python 3.12+ 运行；QueuePilot / VaultDrop / PulseBoard 的验收测试与最小参考实现位于 `local-projects/project-acceptance/`（Python 3.11+，仅依赖 fastapi、httpx、python-multipart 与 pytest），依赖都安装在各自目录的 `.venv` 中。
- `local-projects/ledger-flow/` 的 SQLAlchemy 2.0 与 Alembic 迁移链已在本地 SQLite 上实测；`Dockerfile`、`compose.yaml`、GitHub Actions 工作流、PostgreSQL 连接与实际迁移仅做过静态校验与配置检查：当前验证环境没有 Docker 与 PostgreSQL 服务，镜像构建、Compose 启动、PostgreSQL 实际迁移与锁行为未在本机实测。`local-projects/project-acceptance/` 的参考实现为单进程 SQLite/内存模型，Docker 构建、PostgreSQL 版队列、真实 Redis 多实例扇出、`wss://`/TLS 终止与 k6 压测同样未在本机实测；根目录与项目内 GitHub Actions 工作流也无法在本机云端触发，已用相同命令在本地等价验证。相关边界在项目页、课程与各项目 README 中明确标注。
- 无障碍审计是自动化的 WCAG 2 A/AA 严重级别回归检查，不等同于完整人工无障碍认证。端到端与审计默认在本机 Chrome 上运行，也可通过 `npm run test:e2e:edge`、`npm run test:e2e:firefox`、`npm run test:e2e:webkit` 在系统 Edge、Playwright Firefox 与 Playwright WebKit 上复跑同一套 20 项测试；本机 Windows 已验证这四个引擎全部通过，CI 使用 Playwright Chromium 运行开发与生产预览两套测试。Safari 真机、macOS / Linux 桌面与移动端真机未在本机实测。构建体积预算按 gzip 后的 JS/CSS 统计，Pyodide 运行时（约 13 MB）按需加载、不计入首屏预算。
- 示例代码、速查输出与项目代码以教学为目的，落地前请结合业务压测、容量评估、监控和故障演练。
- 非官方学习项目，与 Python 软件基金会（PSF）无关联。
