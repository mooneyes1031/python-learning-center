import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const projectDir = path.join(root, 'local-projects', 'retail-analytics')
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'py-content-examples-'))
const moduleDir = path.join(tmpRoot, 'modules')

function transpile(sourcePath, outPath) {
  const source = fs.readFileSync(sourcePath, 'utf8')
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: sourcePath,
  }).outputText
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(
    outPath,
    output.replace(/from\s+['"](\.[^'"]+?)['"]/g, (match, specifier) => {
      if (specifier.endsWith('.mjs') || specifier.endsWith('.js')) return match
      return `from '${specifier}.mjs'`
    }),
    'utf8',
  )
}

function transpileTree(sourceDir, relativeDir = '') {
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const sourcePath = path.join(sourceDir, entry.name)
    if (entry.isDirectory()) {
      transpileTree(sourcePath, path.join(relativeDir, entry.name))
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      const outPath = path.join(moduleDir, relativeDir, entry.name.replace(/\.ts$/, '.mjs'))
      transpile(sourcePath, outPath)
    }
  }
}

function findPython() {
  if (process.env.PYTHON) return process.env.PYTHON
  const localVenvs = [
    path.join(projectDir, '.venv', 'Scripts', 'python.exe'),
    path.join(projectDir, '.venv', 'bin', 'python'),
  ]
  for (const candidate of localVenvs) {
    if (fs.existsSync(candidate)) return candidate
  }
  return process.platform === 'win32' ? 'python' : 'python3'
}

try {
  // 1. 转译整棵 src/data 数据模块树（保持相对 import 结构并补 .mjs 后缀）
  transpileTree(path.join(root, 'src', 'data'))
  const data = {}
  for (const name of ['cheatsheet', 'courses', 'topics', 'projects', 'quizzes', 'pyLabs']) {
    data[name] = await import(pathToFileURL(path.join(moduleDir, `${name}.mjs`)).href)
  }

  const pythonSnippets = []
  const addSnippet = (category, id, code) => {
    if (typeof code !== 'string' || !code.trim()) {
      throw new Error(`空 Python 代码块：${category} / ${id}`)
    }
    pythonSnippets.push({ category, id, code })
  }

  // 2. 收集全站 Python 代码块
  const cheatsheets = []
  let shellExampleCount = 0
  for (const category of data.cheatsheet.cheatCategories) {
    for (const entry of category.entries) {
      const id = `${category.id}/${entry.id}`
      if (entry.lang === 'bash') {
        if (!entry.example.trim() || !entry.output.trim()) {
          throw new Error(`CLI 速查示例缺少示例或输出：${id}`)
        }
        shellExampleCount += 1
        continue
      }
      addSnippet('cheatsheet', id, entry.example)
      cheatsheets.push({
        id,
        example: entry.example,
        output: entry.output,
        verify: entry.verify ?? 'exec',
      })
    }
  }

  for (const lesson of data.courses.allLessons) {
    lesson.blocks.forEach((block, index) => {
      if (block.type === 'code' && block.snippet?.lang === 'python') {
        addSnippet(
          'course',
          `${lesson.slug}#${index}${block.snippet.title ? `:${block.snippet.title}` : ''}`,
          block.snippet.code,
        )
      }
    })
  }

  for (const topic of data.topics.engineeringTopics) {
    for (const section of topic.sections) {
      if (section.code?.lang === 'python') {
        addSnippet('topic', `${topic.slug}#${section.id}`, section.code.code)
      }
    }
  }

  for (const project of data.projects.projects) {
    project.steps.forEach((step, index) => {
      if (step.code?.lang === 'python') {
        addSnippet('project', `${project.slug}#${index}:${step.title}`, step.code.code)
      }
    })
  }

  for (const question of data.quizzes.quizQuestions) {
    if (question.code && (!question.lang || question.lang === 'python')) {
      addSnippet('quiz', question.id, question.code)
    }
  }

  for (const task of data.pyLabs.pyLabTasks) {
    addSnippet('practice', `${task.id}/starter`, task.starter)
    addSnippet('practice', `${task.id}/solution`, task.solution)
    task.tests.forEach((test, index) => {
      addSnippet('practice', `${task.id}/test-${index + 1}:${test.name}`, test.code)
    })
  }

  // 3. 全站课程 Python 示例实际执行（自包含示例共享命名空间；
  //    依赖项目文件/测试夹具的示例在沙箱中落盘并用 pytest / CLI / Alembic 运行）
  const lessonRuns = data.courses.allLessons
    .map((lesson) => ({
      slug: lesson.slug,
      snippets: lesson.blocks
        .filter((block) => block.type === 'code' && block.snippet?.lang === 'python')
        .map((block) => ({
          title: block.snippet.title ?? '',
          code: block.snippet.code,
        })),
    }))
    .filter((lesson) => lesson.snippets.length > 0)

  const topicRunSlugs = [
    'python-pandas-data-quality',
    'python-experiment-time-stats',
    'python-docker-deployment',
    'python-job-search',
  ]
  const topicRuns = topicRunSlugs.map((slug) => {
    const topic = data.topics.engineeringTopics.find((item) => item.slug === slug)
    if (!topic) throw new Error(`找不到专题 ${slug}`)
    return {
      slug,
      sections: topic.sections
        .filter((section) => section.code?.lang === 'python')
        .map((section) => ({ title: section.id, code: section.code.code })),
    }
  })

  // 4. 原有基准文案、滚动均值与本地项目输出现场校验
  const timeSeriesLesson = data.courses.allLessons.find(
    (lesson) => lesson.slug === 'python-time-series',
  )
  if (!timeSeriesLesson) throw new Error('找不到 python-time-series 课程')
  const rollingBlock = timeSeriesLesson.blocks.find(
    (block) => block.type === 'code' && block.snippet?.title === '含当周的 4 周滚动均值',
  )
  if (!rollingBlock) throw new Error('找不到课程滚动均值示例')

  const reproducibilityTopic = data.topics.engineeringTopics.find(
    (topic) => topic.slug === 'python-analytics-reproducibility',
  )
  if (!reproducibilityTopic) throw new Error('找不到数据分析可复现交付专题')

  const project = data.projects.projects.find((item) => item.slug === 'retail-analytics')
  if (!project) throw new Error('找不到 RetailPulse 项目')

  const payload = {
    projectDir,
    cheatsheets,
    shellExampleCount,
    pythonSnippets,
    lessonRuns,
    topicRuns,
    rollingSnippet: rollingBlock.snippet.code,
    localRunOutputs: project.localRun?.outputs ?? [],
    analyticsCourseText: JSON.stringify(
      data.courses.allLessons.filter((lesson) => lesson.moduleId === 'analytics'),
    ),
    retailProjectText: JSON.stringify(project),
    topicText: JSON.stringify(reproducibilityTopic),
  }
  const payloadPath = path.join(tmpRoot, 'payload.json')
  fs.writeFileSync(payloadPath, JSON.stringify(payload), 'utf8')

  const driverPath = path.join(tmpRoot, 'validate_examples.py')
  fs.writeFileSync(
    driverPath,
    String.raw`from __future__ import annotations

import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import traceback
from pathlib import Path

payload = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
project_root = Path(payload["projectDir"])
sys.path.insert(0, str(project_root))

try:
    from retail_analytics.pipeline import run_pipeline
except ModuleNotFoundError as exc:
    print(
        f"缺少本地项目依赖：{exc}。请先在本机 Python 环境安装 requirements.txt，或激活 local-projects/retail-analytics/.venv 后重试。",
        file=sys.stderr,
    )
    raise SystemExit(2)

failures: list[str] = []

with tempfile.TemporaryDirectory(prefix="retail-content-") as tmp_dir:
    tmp = Path(tmp_dir)
    os.environ.setdefault("MPLCONFIGDIR", str(tmp / "mpl-config"))

    # A. 本地项目流水线、KPI 基准、产物清单与报告文案
    out_dir = tmp / "reports"
    result = run_pipeline(data_dir=project_root / "data", out_dir=out_dir)
    kpis = result["kpis"]
    expected_kpis = {
        "valid_orders": 103,
        "paid_orders": 94,
        "refunded_orders": 4,
        "cancelled_orders": 5,
        "net_revenue_cents": 3348705,
        "net_profit_cents": 1619005,
        "aov_cents": 43880,
        "refund_rate": 0.1106,
        "net_margin": 0.4835,
    }
    for key, expected in expected_kpis.items():
        if kpis.get(key) != expected:
            failures.append(f"样例 KPI 基准不一致：{key} 期望 {expected!r}，实际 {kpis.get(key)!r}")

    import pandas as pd

    weekly = pd.read_csv(out_dir / "weekly_trend.csv")
    if len(weekly) != 10:
        failures.append(f"样例周度应为 10 周，实际 {len(weekly)} 周")
    else:
        if int(weekly["rolling_4w_revenue_cents"].iloc[3]) != 332544:
            failures.append("第 4 周滚动均值应为 332544 分")
        if int(weekly["rolling_4w_revenue_cents"].iloc[-1]) != 194758:
            failures.append("最后一周滚动均值应为 194758 分")

    report_text = (out_dir / "report.md").read_text(encoding="utf-8")
    for needle in ("¥3,325.44", "¥1,947.58", "-41.4%", "-¥704.50"):
        if needle not in report_text:
            failures.append(f"报告缺少经校验的文案：{needle}")
    quality = json.loads((out_dir / "quality_report.json").read_text(encoding="utf-8"))
    if quality.get("all_passed") is not True:
        failures.append("样例流水线质量门禁未全部通过")

    for relative in payload["localRunOutputs"]:
        normalized = relative.removeprefix("reports/")
        if not (out_dir / normalized).is_file():
            failures.append(f"localRun.outputs 中的产物不存在：{relative}")

    # B. 全站 Python 代码块语法检查（课程、专题、项目、测验、练习场、速查）
    for item in payload["pythonSnippets"]:
        filename = f"{item['category']}:{item['id']}"
        try:
            compile(item["code"], filename, "exec")
        except SyntaxError as exc:
            failures.append(
                f"Python 语法检查失败 [{item['category']}] {item['id']}（第 {exc.lineno} 行）：{exc.msg}"
            )

    # C. 速查表示例全部实际执行并比对输出
    OPTIONAL_MODULES = {"fastapi", "pydantic"}
    pytest_checks = 0
    skipped_optional: list[str] = []
    for entry in payload["cheatsheets"]:
        workdir = tmp / ("cheat-" + entry["id"].replace("/", "-"))
        workdir.mkdir(parents=True, exist_ok=True)
        if entry.get("verify") == "pytest":
            test_file = workdir / "test_example.py"
            test_file.write_text(entry["example"], encoding="utf-8")
            proc = subprocess.run(
                [sys.executable, "-m", "pytest", "-q", "test_example.py"],
                cwd=workdir,
                capture_output=True,
                text=True,
                encoding="utf-8",
            )
            combined = (proc.stdout + proc.stderr).strip()
            passed_token = entry["output"].strip().split()[0]
            summary_line = next(
                (line for line in reversed(combined.splitlines()) if "passed" in line), ""
            )
            if proc.returncode != 0 or f"{passed_token} passed" not in summary_line:
                failures.append(
                    f"速查示例 {entry['id']} pytest 校验失败（期望 {entry['output'].strip()}）：\n{combined}"
                )
            else:
                pytest_checks += 1
            continue

        previous_cwd = Path.cwd()
        stdout = io.StringIO()
        stderr = io.StringIO()
        try:
            os.chdir(workdir)
            with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
                exec(compile(entry["example"], f"cheatsheet:{entry['id']}", "exec"), {"__name__": "__main__"})
        except ModuleNotFoundError as exc:
            root_module = (exc.name or "").split(".")[0]
            if root_module in OPTIONAL_MODULES:
                skipped_optional.append(f"{entry['id']}（缺 {root_module}）")
                continue
            failures.append(f"速查示例 {entry['id']} 执行失败：\n{traceback.format_exc()}")
            continue
        except Exception:
            failures.append(f"速查示例 {entry['id']} 执行失败：\n{traceback.format_exc()}")
            continue
        finally:
            os.chdir(previous_cwd)
        actual = (stdout.getvalue() + stderr.getvalue()).strip()
        expected = entry["output"].strip()
        if actual != expected:
            failures.append(
                f"速查示例 {entry['id']} 输出不一致：\n期望：{expected}\n实际：{actual}"
            )

    # D. 全站课程 Python 示例：自包含示例按课程顺序共享命名空间；
    #    依赖项目文件/测试夹具的示例在沙箱中落盘，再用 pytest / CLI / Alembic 实跑。
    import re
    import shutil
    import sqlite3
    import types

    def write_files(base: Path, files: dict[str, str]) -> None:
        for relative, content in files.items():
            target = base / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8", newline="\n")

    SHOP_FIXTURE = {
        "shop/__init__.py": "",
        "shop/pricing.py": """\
from decimal import Decimal, ROUND_HALF_UP


class DiscountError(ValueError):
    pass


def apply_discount(amount: Decimal, percent: int) -> Decimal:
    if not 0 <= percent <= 100:
        raise DiscountError('折扣必须在 0 到 100 之间')
    factor = (Decimal(100) - Decimal(percent)) / Decimal(100)
    return (amount * factor).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
""",
        "shop/orders.py": """\
from dataclasses import dataclass


@dataclass
class Order:
    id: int
    customer: str
    amount: int
    status: str = 'pending'
    reference: str | None = None


class MemoryOrderStore:
    def __init__(self) -> None:
        self._orders: dict[int, Order] = {}
        self._references: set[str] = set()
        self._next_id = 1

    def new_id(self) -> int:
        order_id = self._next_id
        self._next_id += 1
        return order_id

    def save(self, order: Order) -> None:
        self._orders[order.id] = order

    def get(self, order_id: int) -> Order:
        return self._orders[order_id]

    def has_reference(self, reference: str) -> bool:
        return reference in self._references

    def add_reference(self, reference: str) -> None:
        self._references.add(reference)

    def assert_clean(self) -> None:
        return None


class OrderService:
    def __init__(self, store: MemoryOrderStore) -> None:
        self._store = store

    def create(self, *, customer: str, amount: int, reference: str | None = None) -> Order:
        if reference is not None:
            if self._store.has_reference(reference):
                raise ValueError(f'重复的订单号：{reference}')
            self._store.add_reference(reference)
        order = Order(
            id=self._store.new_id(),
            customer=customer,
            amount=amount,
            reference=reference,
        )
        self._store.save(order)
        return order
""",
        "shop/reports.py": """\
import csv
from pathlib import Path

FIELDS = ['id', 'amount']


def write_report(path, rows) -> None:
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open('w', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS)
        writer.writeheader()
        for row in rows:
            writer.writerow({field: str(row[field]) for field in FIELDS})


def read_report(path) -> list[dict[str, str]]:
    with Path(path).open(encoding='utf-8', newline='') as handle:
        return [{field: row[field] for field in FIELDS} for row in csv.DictReader(handle)]
""",
    }

    WEATHER_FIXTURE = {
        "weather/__init__.py": "",
        "weather/client.py": """\
class WeatherClient:
    def __init__(self, timeout: float = 3) -> None:
        self.timeout = timeout

    def precipitation_chance(self, city: str) -> int:
        return 0
""",
    }

    REPORTS_FIXTURE = {
        "reports/__init__.py": "",
        "reports/config.py": """\
import os


def dry_run_enabled() -> bool:
    return os.environ.get('REPORT_DRY_RUN', '0') == '1'
""",
    }

    APP_FIXTURE = {
        "app/__init__.py": "",
        "app/store.py": """\
from dataclasses import dataclass


@dataclass
class Order:
    id: int
    customer: str
    amount: str


class MemoryStore:
    def __init__(self) -> None:
        self._next_id = 1
        self._orders: dict[int, Order] = {}
        self._by_key: dict[str, int] = {}

    def create(self, customer: str, amount: str, key: str | None):
        if key is not None and key in self._by_key:
            return self._orders[self._by_key[key]], False
        order = Order(id=self._next_id, customer=customer, amount=amount)
        self._next_id += 1
        self._orders[order.id] = order
        if key is not None:
            self._by_key[key] = order.id
        return order, True
""",
        "app/main.py": """\
from decimal import Decimal

from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from .store import MemoryStore


class OrderIn(BaseModel):
    model_config = ConfigDict(extra='forbid')

    customer: str = Field(min_length=1)
    amount: Decimal = Field(gt=0, decimal_places=2)


def create_app(store: MemoryStore) -> FastAPI:
    app = FastAPI()

    @app.post('/orders')
    def create_order(
        payload: OrderIn,
        idempotency_key: str | None = Header(default=None, alias='Idempotency-Key'),
    ) -> JSONResponse:
        order, created = store.create(payload.customer, str(payload.amount), idempotency_key)
        return JSONResponse(
            status_code=201 if created else 200,
            content={'id': order.id, 'customer': order.customer, 'amount': order.amount},
        )

    return app
""",
    }

    ALEMBIC_FIXTURE = {
        "alembic.ini": """\
[alembic]
script_location = alembic
prepend_sys_path = .
sqlalchemy.url = sqlite:///unused.db

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic

[logger_root]
level = WARNING
handlers = console
qualname =

[logger_sqlalchemy]
level = WARNING
handlers =
qualname = sqlalchemy.engine

[logger_alembic]
level = INFO
handlers =
qualname = alembic

[handler_console]
class = StreamHandler
args = (sys.stderr,)
level = NOTSET
formatter = generic

[formatter_generic]
format = %(levelname)-5.5s [%(name)s] %(message)s
datefmt = %H:%M:%S
""",
        "alembic/versions/0001_init.py": """\
from alembic import op
import sqlalchemy as sa

revision = '0001_init'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'entries',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('memo', sa.String(length=200), nullable=True),
    )


def downgrade() -> None:
    op.drop_table('entries')
""",
        "ledger_flow/__init__.py": "",
        "ledger_flow/models.py": """\
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass
""",
    }

    LESSON_FIXTURES = {
        "python-pytest-fixtures": SHOP_FIXTURE,
        "python-mocking-boundaries": {**SHOP_FIXTURE, **WEATHER_FIXTURE, **REPORTS_FIXTURE},
        "python-test-strategy": APP_FIXTURE,
        "python-postgres-alembic": ALEMBIC_FIXTURE,
    }
    MULTI_FILE_KEYS = {
        ("python-modules-env", "模块入口与 python -m 执行"),
        ("python-pytest-fixtures", "一个聚焦行为的测试文件"),
        ("python-pytest-fixtures", "conftest.py 与 yield fixture"),
        ("python-pytest-fixtures", "文件依赖用 tmp_path"),
        ("python-mocking-boundaries", "通过构造参数注入 fake"),
        ("python-mocking-boundaries", "patch 查找的是“被使用的位置”"),
        ("python-mocking-boundaries", "monkeypatch 控制时间与环境"),
        ("python-test-strategy", "用 TestClient 做接口集成测试"),
    }
    SCRIPT_BLOCK_KEYS = {("python-threads-processes", "CPU 任务使用进程池")}
    ALEMBIC_ENV_KEYS = {("python-postgres-alembic", "alembic/env.py：从环境变量读取数据库地址")}
    PANDAS_LESSONS = {
        "python-pandas-model",
        "python-data-cleaning",
        "python-groupby-merge",
        "python-time-series",
        "python-analytics-delivery",
    }
    LESSON_SETUPS = {
        "python-fastapi-contracts": """\
class InsufficientCredit(Exception):
    pass


class OrderService:
    async def create(self, **kwargs):
        return {
            'id': 'A-1',
            'customer': kwargs['customer'],
            'amount': str(kwargs['amount']),
            'status': 'pending',
        }, True

    async def list_after(self, **kwargs):
        return [], None


def get_order_service():
    return OrderService()
""",
        "python-dependency-injection": """\
class User:
    def __init__(self, id: int = 1, name: str = 'Ada') -> None:
        self.id = id
        self.name = name


class _StubSession:
    def commit(self):
        return None

    def rollback(self):
        return None

    def close(self):
        return None


def SessionLocal():
    return _StubSession()


def authenticate(db, token):
    return User() if token == 'demo-token' else None


class _StubPool:
    async def close(self):
        return None


async def create_http_pool():
    return _StubPool()
""",
        "python-time-series": """\
import pandas as pd
from retail_analytics.cleaning import clean_orders as _pkg_clean_orders
from retail_analytics.cleaning import read_orders_raw as _pkg_read_orders_raw
from retail_analytics.cleaning import read_products as _pkg_read_products
from retail_analytics.metrics import enrich_orders as _pkg_enrich_orders

_cleaning = _pkg_clean_orders(
    _pkg_read_orders_raw("data/orders.csv"),
    _pkg_read_products("data/products.csv"),
)
enriched = _pkg_enrich_orders(_cleaning.orders, _cleaning.products)
""",
    }
    BEFORE_BLOCKS = {
        ("python-data-cleaning", "按更新时间保留最新记录"): """\
products = pd.read_csv("data/products.csv", dtype=str, keep_default_na=False)
raw = read_orders_raw("data/orders.csv")
clean, rejected, _ = clean_orders(raw, products)
""",
        ("python-groupby-merge", "地区 × 渠道矩阵与守恒断言"): """\
from retail_analytics.cleaning import clean_orders as _pkg_clean_orders
from retail_analytics.cleaning import read_orders_raw as _pkg_read_orders_raw
from retail_analytics.cleaning import read_products as _pkg_read_products
from retail_analytics.metrics import compute_kpis as _pkg_compute_kpis
from retail_analytics.metrics import enrich_orders as _pkg_enrich_orders
from retail_analytics.metrics import region_channel_performance as _pkg_region_channel
from retail_analytics.metrics import weekly_trend as _pkg_weekly_trend

_cleaning = _pkg_clean_orders(
    _pkg_read_orders_raw("data/orders.csv"),
    _pkg_read_products("data/products.csv"),
)
df = _pkg_enrich_orders(_cleaning.orders, _cleaning.products)
kpis = _pkg_compute_kpis(df)
categories = category_performance(df)
weekly = _pkg_weekly_trend(df)
regions = _pkg_region_channel(df)
""",
        ("python-analytics-delivery", "五项校验，失败即中止"): """\
import json as _json
from pathlib import Path as _Path
from types import SimpleNamespace as _SimpleNamespace

import pandas as _pd
from retail_analytics.pipeline import _sha256 as sha256_file
from retail_analytics.pipeline import run_pipeline as _run_pipeline

orders_path = _Path("data/orders.csv")
products_path = _Path("data/products.csv")
_result = _run_pipeline(data_dir="data", out_dir="reports")
_quality = _json.loads(_Path("reports/quality_report.json").read_text(encoding="utf-8"))
cleaning = _SimpleNamespace(stats=_quality["cleaning"])
kpi_net = _result["kpis"]["net_revenue_cents"]
paid_revenue = _result["kpis"]["paid_revenue_cents"]
refunded_amount = _result["kpis"]["refunded_amount_cents"]
verification = _result["verification"]
categories = _pd.read_csv("reports/category_performance.csv")
weekly = _pd.read_csv("reports/weekly_trend.csv")
regions = _pd.read_csv("reports/region_channel.csv")
""",
    }
    EXPECTED_LAST_LINE = {
        ("python-time-series", "含当周的 4 周滚动均值"): "3325.44 1947.58 -0.4143",
        ("python-async-patterns", "信号量限制并发"): "7 ['临时网络错误']",
        ("python-async-patterns", "生产者-消费者 + 有界队列"): "20 [0, 2, 4, 6]",
    }

    FILE_HEADER = re.compile(r"^# ([A-Za-z0-9_./-]+\.py)\s*$", re.M)

    def split_snippet_files(code: str) -> list[tuple[str, str]]:
        matches = list(FILE_HEADER.finditer(code))
        if not matches:
            return [("tests/test_snippet.py", code)]
        parts = []
        for index, match in enumerate(matches):
            end = matches[index + 1].start() if index + 1 < len(matches) else len(code)
            parts.append((match.group(1), code[match.end():end].strip("\n") + "\n"))
        return parts

    def run_multi_file_sandbox(workdir: Path, slug: str, code: str) -> tuple[bool, str]:
        parts = split_snippet_files(code)
        write_files(workdir, dict(parts))
        env = {
            **os.environ,
            "PYTHONPATH": str(workdir),
            "PYTHONIOENCODING": "utf-8",
        }
        if slug == "python-modules-env":
            proc = subprocess.run(
                [sys.executable, "-m", "shop.cli"],
                cwd=workdir,
                env=env,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=60,
            )
            if proc.returncode != 0 or proc.stdout.strip() != "108.0":
                detail = (proc.stdout + proc.stderr).strip()[-800:]
                return False, f"python -m shop.cli 未输出 108.0（rc={proc.returncode}）：{detail}"
            return True, ""
        test_files = [
            relative
            for relative, _ in parts
            if (relative.startswith("tests/") or Path(relative).name.startswith("test_"))
            and Path(relative).name != "conftest.py"
        ]
        if not test_files:
            return False, f"多文件示例未找到测试文件：{[relative for relative, _ in parts]}"
        proc = subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", *test_files],
            cwd=workdir,
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
        if proc.returncode != 0:
            detail = (proc.stdout + proc.stderr).strip()[-1600:]
            return False, f"pytest 失败（{test_files}）：\n{detail}"
        return True, ""

    def run_alembic_env(workdir: Path, code: str) -> tuple[bool, str]:
        (workdir / "alembic").mkdir(parents=True, exist_ok=True)
        (workdir / "alembic" / "env.py").write_text(code, encoding="utf-8", newline="\n")
        env = {
            **os.environ,
            "DATABASE_URL": "sqlite:///env-demo.db",
            "PYTHONIOENCODING": "utf-8",
        }
        proc = subprocess.run(
            [sys.executable, "-m", "alembic", "-c", "alembic.ini", "upgrade", "head"],
            cwd=workdir,
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
        if proc.returncode != 0:
            detail = (proc.stdout + proc.stderr).strip()[-1600:]
            return False, f"课程 env.py 驱动 alembic 失败（rc={proc.returncode}）：\n{detail}"
        connection = sqlite3.connect(workdir / "env-demo.db")
        try:
            tables = {
                row[0]
                for row in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
            }
            version = connection.execute("SELECT version_num FROM alembic_version").fetchone()
        finally:
            connection.close()
        if "entries" not in tables or version is None or version[0] != "0001_init":
            return False, f"代码块 env.py 执行后的表或版本不符合预期：tables={tables} version={version}"
        return True, ""

    for lesson in payload["lessonRuns"]:
        slug = lesson["slug"]
        workdir = tmp / ("lesson-" + slug)
        workdir.mkdir(parents=True, exist_ok=True)
        fixture = LESSON_FIXTURES.get(slug)
        if fixture is not None:
            write_files(workdir, fixture)
        if slug in PANDAS_LESSONS:
            (workdir / "data").mkdir(parents=True, exist_ok=True)
            for name in ("orders.csv", "products.csv"):
                shutil.copyfile(project_root / "data" / name, workdir / "data" / name)
        # 用真实 module 承载课程命名空间：Python 3.14 的延迟注解（PEP 649）
        # 需要从 sys.modules[cls.__module__] 解析 Mapped 等名字（SQLAlchemy 依赖）。
        module = types.ModuleType("__main__")
        namespace = module.__dict__
        previous_main = sys.modules.get("__main__")
        previous_cwd = Path.cwd()
        sys.path.insert(0, str(workdir))
        sys.modules["__main__"] = module
        try:
            os.chdir(workdir)
            setup_code = LESSON_SETUPS.get(slug)
            if setup_code:
                exec(compile(setup_code, f"course-fixture:{slug}", "exec"), namespace)
            for snippet in lesson["snippets"]:
                title = snippet["title"]
                key = (slug, title)
                label = f"课程示例 {slug}#{title}"
                try:
                    setup = BEFORE_BLOCKS.get(key)
                    if setup:
                        exec(compile(setup, f"course-fixture:{slug}#{title}", "exec"), namespace)
                    if key in MULTI_FILE_KEYS:
                        ok, detail = run_multi_file_sandbox(workdir, slug, snippet["code"])
                        if not ok:
                            failures.append(f"{label} 执行失败：\n{detail}")
                    elif key in SCRIPT_BLOCK_KEYS:
                        script_path = workdir / "_script_block.py"
                        script_path.write_text(snippet["code"], encoding="utf-8", newline="\n")
                        proc = subprocess.run(
                            [sys.executable, str(script_path)],
                            cwd=workdir,
                            capture_output=True,
                            text=True,
                            encoding="utf-8",
                            errors="replace",
                            timeout=60,
                        )
                        if proc.returncode != 0:
                            detail = (proc.stdout + proc.stderr).strip()[-800:]
                            failures.append(f"{label} 脚本执行失败（rc={proc.returncode}）：\n{detail}")
                    elif key in ALEMBIC_ENV_KEYS:
                        ok, detail = run_alembic_env(workdir, snippet["code"])
                        if not ok:
                            failures.append(f"{label} 执行失败：\n{detail}")
                    else:
                        stdout = io.StringIO()
                        with contextlib.redirect_stdout(stdout):
                            exec(
                                compile(snippet["code"], f"course:{slug}#{title}", "exec"),
                                namespace,
                            )
                        expected_line = EXPECTED_LAST_LINE.get(key)
                        if expected_line is not None:
                            lines = [line for line in stdout.getvalue().splitlines() if line.strip()]
                            actual_line = lines[-1] if lines else ""
                            if actual_line != expected_line:
                                failures.append(
                                    f"{label} 输出不一致：期望 {expected_line!r}，实际 {actual_line!r}"
                                )
                except Exception:
                    failures.append(f"{label} 执行失败：\n{traceback.format_exc()}")
        finally:
            os.chdir(previous_cwd)
            sys.path.remove(str(workdir))
            if previous_main is not None:
                sys.modules["__main__"] = previous_main

    # E. 新增专题的分节示例：每节在干净命名空间中执行
    for topic in payload["topicRuns"]:
        for section in topic["sections"]:
            workdir = tmp / ("topic-" + topic["slug"] + "-" + section["title"])
            workdir.mkdir(parents=True, exist_ok=True)
            stdout = io.StringIO()
            previous_cwd = Path.cwd()
            try:
                os.chdir(workdir)
                with contextlib.redirect_stdout(stdout):
                    exec(
                        compile(section["code"], f"topic:{topic['slug']}#{section['title']}", "exec"),
                        {"__name__": "__main__"},
                    )
            except Exception:
                failures.append(
                    f"专题示例 {topic['slug']}#{section['title']} 执行失败：\n{traceback.format_exc()}"
                )
            finally:
                os.chdir(previous_cwd)

    # F. 课程滚动均值片段：注入真实周度表后运行，输出应与注释一致
    course_ns = {"weekly": pd.read_csv(out_dir / "weekly_trend.csv")}
    stdout = io.StringIO()
    try:
        with contextlib.redirect_stdout(stdout):
            exec(
                compile(payload["rollingSnippet"], "course:python-time-series", "exec"),
                course_ns,
            )
    except Exception:
        failures.append(f"课程滚动均值示例执行失败：\n{traceback.format_exc()}")
    else:
        actual_lines = stdout.getvalue().strip().splitlines()
        expected_line = "3325.44 1947.58 -0.4143"
        if not actual_lines or actual_lines[-1] != expected_line:
            failures.append(
                f"课程滚动均值示例输出不一致：期望 {expected_line!r}，实际 {actual_lines!r}"
            )

    # G. 课程、专题、项目文案中的基准数字与发布策略必须与真实结果一致
    required_text = {
        "课程数据分析": ["3325.44 1947.58 -0.4143"],
        "可复现专题": ["3_348_705", "43_880", "0.1106", "0.4835", "reports-failed", "原子发布"],
        "RetailPulse 项目": ["¥33,487.05", "48.35%", "48.4%", "reports-failed", "原子替换"],
    }
    text_by_label = {
        "课程数据分析": payload["analyticsCourseText"],
        "可复现专题": payload["topicText"],
        "RetailPulse 项目": payload["retailProjectText"],
    }
    for label, needles in required_text.items():
        for needle in needles:
            if needle not in text_by_label[label]:
                failures.append(f"{label} 缺少基准文案：{needle}")

if failures:
    print("内容示例校验失败：", file=sys.stderr)
    for item in failures:
        print(f"- {item}", file=sys.stderr)
    raise SystemExit(1)

lesson_snippets = sum(len(lesson["snippets"]) for lesson in payload["lessonRuns"])
topic_sections = sum(len(topic["sections"]) for topic in payload["topicRuns"])
executed_cheatsheets = len(payload["cheatsheets"]) - pytest_checks - len(skipped_optional)
skipped_note = (
    f"，{len(skipped_optional)} 条依赖 FastAPI/Pydantic 的可选示例仅做语法检查（{'、'.join(skipped_optional)}）"
    if skipped_optional
    else ""
)
print(
    f"内容示例校验通过：{len(payload['pythonSnippets'])} 个 Python 代码块通过 compile() 语法检查，"
    f"{executed_cheatsheets} 条速查示例实际执行且输出一致、{pytest_checks} 条 pytest 速查用例运行通过"
    f"{skipped_note}，{payload['shellExampleCount']} 条 CLI 速查命令仅检查示例与输出非空；"
    f"{len(payload['lessonRuns'])} 节课程（{lesson_snippets} 段 Python 示例）与 "
    f"{len(payload['topicRuns'])} 个专题（{topic_sections} 段示例）实际执行通过；"
    "项目 KPI/周度基准、产物清单与发布文案一致。"
)
`,
    'utf8',
  )

  const python = findPython()
  const run = spawnSync(python, [driverPath, payloadPath], {
    cwd: projectDir,
    stdio: 'inherit',
    env: { ...process.env, PYTHONUTF8: '1', PYTHONWARNINGS: 'ignore' },
  })
  if (run.error) {
    console.error(
      `无法启动 Python（${python}）：${run.error.message}。请激活 local-projects/retail-analytics/.venv 或设置 PYTHON 环境变量。`,
    )
    process.exitCode = 1
  } else {
    process.exitCode = run.status ?? 1
  }
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
