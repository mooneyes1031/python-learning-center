import type { Lesson } from '@/types/content'

export const webLessons: Lesson[] = [
  {
    slug: 'python-typing-validation',
    moduleId: 'web',
    order: 1,
    title: '类型注解与运行时校验：把边界写清楚',
    summary:
      '类型注解让编辑器和静态检查器在开发期发现错误，但它们不会在运行时自动校验外部输入。用 TypedDict、Protocol 和泛型表达内部契约，用 Pydantic 在 API、配置、消息等入口做运行时验证。',
    minutes: 13,
    level: '进阶',
    tags: ['typing', 'Protocol', 'TypedDict', 'Pydantic'],
    objectives: [
      '为函数、容器和回调写出清晰且可检查的类型注解',
      '区分静态类型检查与运行时校验，知道各自应该放在哪一层',
      '用 Pydantic 模型在系统边界校验、转换并规范化外部数据',
    ],
    context: {
      scene: '订单 API 收到前端传来的 `{\"quantity\": \"2\", \"price\": \"19.9\"}`。函数签名写着 `quantity: int`，但 Python 运行时并不检查，代码把 `\"2\"` 当数字运算直到库存扣减时才崩；另一个团队发现把字段 `total` 改成 `amount` 后，静态检查器没有报错，因为中间传的是裸 dict。',
      why: '类型把约定写在代码里，让重构和协作更安全；外部数据永远不可信，必须在入口转换和校验。两者结合，内部代码可以信任类型，边界代码负责证明输入合法。',
      where: 'API 请求与响应、配置文件、环境变量、消息队列、第三方 SDK 返回值和公共库接口。',
      role: '类型系统负责在开发期约束内部形状，运行时校验器负责把不可信输入变成类型可靠的对象。',
    },
    plain: {
      oneLiner: '类型注解是给代码看的说明书，Pydantic 是门口的安检机：一个提醒开发者别写错，一个拦住真实进来的坏数据。',
      analogy: '餐厅菜单写着“微辣”，这是注解；后厨收到食材时逐项检查新鲜度，这是运行时校验。光有菜单不能保证食材没坏。',
      misconception: '以为加了类型注解 Python 就会自动检查参数。CPython 默认完全忽略注解，`def add(n: int)` 仍然可以传字符串；静态检查器和 Pydantic 才是真正检查的地方。',
    },
    blocks: [
      {
        type: 'p',
        text: 'Python 3.10+ 支持 `X | None` 这种联合写法。容器、回调和自定义结构应尽量参数化：`list[str]`、`dict[str, int]`、`Callable[[str], bool]`。在 `pyproject.toml` 配置 mypy 或 pyright，并在 CI 里运行，类型注解才有意义。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'TypedDict、Protocol 与泛型函数',
          code: `from typing import TypedDict, Protocol, TypeVar
from decimal import Decimal

class OrderRow(TypedDict):
    id: str
    customer: str
    total: Decimal

class Clock(Protocol):
    def now_iso(self) -> str: ...

class SystemClock:
    def now_iso(self) -> str:
        from datetime import datetime, timezone
        return datetime.now(timezone.utc).isoformat()

T = TypeVar('T')

def first_or_none(items: list[T]) -> T | None:
    return items[0] if items else None

def serialize_order(row: OrderRow, clock: Clock) -> dict[str, str]:
    return {
        'id': row['id'],
        'customer': row['customer'],
        'total': str(row['total']),
        'created_at': clock.now_iso(),
    }

row: OrderRow = {'id': 'A-1', 'customer': 'Ada', 'total': Decimal('99.50')}
print(serialize_order(row, SystemClock())['total'])  # 99.50`,
        },
      },
      {
        type: 'plain',
        focus: '注解和运行时校验的分界线在哪里？',
        text: '程序内部、由你自己构造的对象可以依赖注解和静态检查；从网络、文件、环境变量、用户输入进来的数据必须在入口做一次运行时校验并转换成明确类型。过了边界以后，代码才可以把字段当作一定存在、类型一定正确来写。',
        terms: [
          { term: '静态类型检查', meaning: 'mypy/pyright 在不运行程序时分析类型，找出参数错用、缺失属性和不可达分支。' },
          { term: 'TypedDict', meaning: '描述字典应有的键和值类型，运行时仍然是普通 dict，不提供校验。' },
          { term: 'Protocol', meaning: '结构化接口：只要对象有指定方法就满足协议，不要求继承。' },
          { term: 'Pydantic', meaning: '基于类型注解的运行时数据校验与序列化库，常用于 FastAPI 与配置模型。' },
        ],
        example: 'def handler(payload: dict[str, object]) 里的 payload 只是“一个字典”；换成 `OrderIn.model_validate(payload)` 后每个字段都被检查、转换并带有错误详情。',
      },
      {
        type: 'h2',
        text: 'Pydantic：在边界把字典变成可信对象',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'Pydantic v2 模型与字段约束',
          code: `from decimal import Decimal
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

class OrderIn(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

    customer_id: Annotated[str, Field(min_length=1, max_length=64)]
    quantity: Annotated[int, Field(gt=0, le=999)]
    unit_price: Annotated[Decimal, Field(ge=0, decimal_places=2)]
    channel: Literal['web', 'app', 'partner'] = 'web'

    @field_validator('customer_id')
    @classmethod
    def customer_id_must_be_ascii(cls, value: str) -> str:
        if not value.isascii():
            raise ValueError('customer_id 只允许 ASCII 字符')
        return value

try:
    order = OrderIn.model_validate(
        {'customer_id': 'C-1001', 'quantity': '2', 'unit_price': '19.90'}
    )
    print(order.quantity, order.unit_price * order.quantity)  # 2 39.80
except ValidationError as exc:
    print(exc.errors()[0]['loc'], exc.errors()[0]['msg'])

try:
    bad = OrderIn.model_validate({'customer_id': 'C-1001', 'quantity': 0, 'unit_price': '9.999'})
except ValidationError as exc:
    print([error['loc'] for error in exc.errors()])  # [('quantity',), ('unit_price',)]

# Pydantic 默认会把字符串数字转成 int/Decimal，但非法值（0、三位小数）会抛出 ValidationError；
# 生产代码应在入口捕获并转换成 422 响应，而不是把异常直接抛给调用方。`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '默认宽松转换是双刃剑',
        text: 'Pydantic 默认会把 `\"2\"` 转成 `2`，这对表单和查询参数很方便；但如果你要求金额字段必须来自 JSON number，或者布尔值不能从 `\"yes\"` 随意转换，请使用 `StrictInt`、`StrictStr` 或自定义校验器明确语义。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用 model_dump 输出稳定的响应',
          code: `from datetime import datetime, timezone
from decimal import Decimal
from pydantic import BaseModel, Field

class OrderOut(BaseModel):
    id: str
    total: Decimal = Field(decimal_places=2)
    created_at: datetime
    tags: list[str] = Field(default_factory=list)

order = OrderOut(
    id='A-1',
    total=Decimal('39.80'),
    created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
)
print(order.model_dump(mode='json'))
# {'id': 'A-1', 'total': '39.8', 'created_at': '2026-01-01T00:00:00Z', 'tags': []}

# 响应序列化也走模型，避免 Decimal、datetime 混进 JSON 导致序列化错误。
# 对金额展示要求两位小数时，在接口层显式格式化为字符串或 quantize 后再输出。`,
        },
      },
      {
        type: 'table',
        head: ['场景', '类型工具', '校验方式'],
        rows: [
          ['内部函数参数与返回', '注解 + mypy/pyright', '不需要运行时校验'],
          ['结构化字典（内部）', 'TypedDict', '构造时由代码保证'],
          ['可替换依赖（DB/HTTP/时钟）', 'Protocol 或 ABC', '测试传替身'],
          ['HTTP/消息入口', 'Pydantic BaseModel', 'model_validate + 统一 422 处理器'],
          ['配置与环境变量', 'pydantic-settings', '启动时一次校验，失败即退出'],
        ],
      },
      {
        type: 'list',
        items: [
          '不要在业务函数里到处写 `isinstance` 防御；在入口用模型转换一次，内部信任类型。',
          '使用 `model_config = ConfigDict(extra="forbid")` 让拼错的字段直接报错，而不是被静默忽略。',
          '公共 API 的响应也用 Pydantic 模型定义，避免意外泄露数据库字段（如密码哈希）。',
          '使用 `Annotated[..., Field(...)]` 把约束和类型放在一起，可复用且能生成 OpenAPI。',
        ],
      },
    ],
    exercise: {
      question: '一个函数签名是 `def charge(amount: Decimal) -> str`，上游通过 HTTP 传入 `\"amount\": \"abc\"`。只靠类型注解能防住吗？应该在哪一层处理？',
      hint: '注解在运行时会检查传入的字符串吗？',
      answer: '不能。类型注解不会在运行时校验，`\"abc\"` 会作为字符串进入函数并在计算时抛错或产生错误结果。应在 HTTP 入口用 Pydantic 模型校验并转换为 `Decimal`，失败统一返回 422 和字段级错误信息；通过模型后的内部函数才直接接收 `Decimal`。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '一个支付回调接口直接把 `await request.json()` 的结果传给业务服务，某次上游把 `amount` 从分改成字符串元，服务把 `\"19.90\"` 当成金额乘 100，扣款变成 1990 元；另一个服务响应模型没声明 `response_model`，数据库里的 `password_hash` 被意外返回给前端。',
      troubleshooting: [
        {
          symptom: '类型检查全通过，上线后仍出现字段类型错误',
          likelyCause: '静态类型检查只覆盖有注解的代码，`Any`、裸 dict 和第三方库返回的数据可能没有真正校验。',
          action: '在边界为每个外部输入定义 Pydantic 模型并 `model_validate`；避免 `Any` 扩散；对第三方 SDK 返回值写适配器转换为内部类型。',
        },
        {
          symptom: '前端偶尔收到 500 而不是 422，日志里是 ValidationError',
          likelyCause: '没有注册统一的请求校验异常处理器，或校验发生在业务代码深处而不是入口。',
          action: '在 FastAPI 中注册 RequestValidationError 处理器，把错误映射为 422 与字段路径；配置模型的 `extra="forbid"` 和范围约束。',
        },
        {
          symptom: '接口响应暴露了内部字段',
          likelyCause: '直接返回 ORM 对象或完整字典，没有声明响应模型。',
          action: '为每个响应定义输出模型并设置 `response_model`；使用 `model_config` 和显式字段白名单；在测试中断言响应不包含敏感字段。',
        },
      ],
      checklist: [
        { text: '所有外部输入都有运行时模型', note: '请求体、查询参数、消息、配置、文件头都算边界。' },
        { text: 'CI 运行 mypy 或 pyright', note: '从严格模式逐步收紧，至少检查业务核心模块。' },
        { text: '响应模型是显式白名单', note: '不返回 ORM 对象；测试断言不含密码哈希、内部备注等字段。' },
        { text: '校验错误信息包含字段位置和原因', note: '不要直接返回 Python traceback；构造可操作的错误响应。' },
      ],
      exercises: [
        {
          question: '为什么在配置加载时要用 Pydantic Settings 在启动阶段校验环境变量，而不是第一次用到时再读？',
          hint: '什么时候发现配置错误成本最低？',
          answer: '启动时校验可以让缺失或错误配置立即让进程启动失败并打印字段名，避免服务看似启动成功、直到某个请求触发才崩溃。配置对象作为依赖注入到各处，也让测试可以直接替换。',
        },
        {
          question: '`TypedDict` 和 `dataclass` 都能描述字段，应该怎么选？',
          hint: '运行时表示和校验能力。',
          answer: 'TypedDict 在运行时仍然是普通 dict，适合描述来自 JSON 的字典形状，静态检查器能发现键写错；dataclass 会真正创建对象、有运行时行为和校验逻辑。需要把值传给外部且只做静态约束时用 TypedDict；需要真实对象与不变量时用 dataclass 或 Pydantic。',
        },
      ],
      references: [
        { label: 'Pydantic 文档', url: 'https://docs.pydantic.dev/latest/' },
        { label: 'Python typing 指南', url: 'https://docs.python.org/3/library/typing.html' },
      ],
    },
  },
  {
    slug: 'python-fastapi-contracts',
    moduleId: 'web',
    order: 2,
    title: 'FastAPI 接口：契约、状态码与幂等',
    summary:
      'FastAPI 用类型注解和 Pydantic 模型生成校验、文档与序列化。设计接口时先定契约：资源路径、请求与响应模型、状态码、分页和错误格式，再实现幂等键与唯一约束，避免重复创建。',
    minutes: 14,
    level: '实战',
    tags: ['FastAPI', 'REST', '幂等', '状态码'],
    objectives: [
      '用 FastAPI 路由与 Pydantic 模型定义清晰的接口契约',
      '正确使用状态码、错误响应与响应模型，避免泄露内部信息',
      '通过幂等键与数据库唯一约束实现安全的重复请求处理',
    ],
    context: {
      scene: '移动端在网络不好时点击“提交订单”没反应，用户又点了一次，结果创建了两个订单并扣了两次款。接口文档里 POST 永远返回 200，错误时返回 500 和 Python 异常文本；前端无法区分“参数错了”还是“服务器炸了”。',
      why: '接口是前后端、上下游之间的合同。状态码、模型和幂等语义不清楚，客户端只能猜测和重试，系统在超时和重试下变得不可靠。',
      where: 'Web API、移动端接口、第三方集成、Webhook 回调、微服务之间和内部管理后台。',
      role: 'FastAPI 负责路由、校验、依赖注入和文档生成；业务层负责实现幂等、事务和权限；契约层负责把结果稳定地映射成状态码与模型。',
    },
    plain: {
      oneLiner: 'REST 接口像餐厅点单：菜单（文档）写清能点什么，点单（POST）重复提交同一张小票只能出一份菜，出错要告诉客人是菜名写错了还是厨房没食材。',
      analogy: '状态码是服务员的回答：201 是“新订单已创建”，200 是“这笔订单早就有”，422 是“你点的菜名不对”，409 是“和当前状态冲突”。',
      misconception: '以为 POST 都不安全所以不能重试。允许客户端带幂等键重试，服务端用唯一约束保证只生效一次，是支付、下单、消息投递的标准做法。',
    },
    blocks: [
      {
        type: 'p',
        text: '一个清晰的接口先从资源和动词开始：`POST /orders` 创建、`GET /orders/{id}` 查询、`GET /orders` 列表分页。请求体用 `OrderIn`，响应体用 `OrderOut` 并在路由上声明 `response_model=OrderOut`，这样未声明的字段不会泄露。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'FastAPI 路由与统一错误',
          code: `from typing import Annotated
from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, Field
from decimal import Decimal

# OrderService、get_order_service、InsufficientCredit 由服务层提供（见下方幂等示例），这里只聚焦路由层

class OrderIn(BaseModel):
    model_config = ConfigDict(extra='forbid')
    customer: str = Field(min_length=1, max_length=80)
    amount: Decimal = Field(gt=0, decimal_places=2)

class OrderOut(BaseModel):
    id: str
    customer: str
    amount: Decimal
    status: str

router = APIRouter(prefix='/orders', tags=['orders'])

@router.post('', response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    payload: OrderIn,
    response: Response,
    service: Annotated[OrderService, Depends(get_order_service)],
    idempotency_key: Annotated[str | None, Header(alias='Idempotency-Key')] = None,
) -> OrderOut:
    try:
        order, created = await service.create(
            customer=payload.customer,
            amount=payload.amount,
            idempotency_key=idempotency_key,
        )
    except InsufficientCredit as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='额度不足') from exc
    if not created:
        response.status_code = status.HTTP_200_OK
    return OrderOut.model_validate(order)`,
        },
      },
      {
        type: 'plain',
        focus: '幂等键怎么工作？',
        text: '客户端为一次业务操作生成唯一的 `Idempotency-Key`，重试时带同一个键。服务端在数据库中对这个键加唯一约束：第一次请求创建订单并记录键和响应；重复请求查回同一结果，不再扣款也不新建订单。',
        terms: [
          { term: '幂等', meaning: '同一个请求执行一次和执行多次，对系统状态产生的效果相同。' },
          { term: 'Idempotency-Key', meaning: '客户端生成的请求唯一标识，服务端用它识别并复用第一次请求结果。' },
          { term: '422 Unprocessable Entity', meaning: '请求格式正确但字段校验失败，FastAPI 默认用于请求体验证错误。' },
          { term: '409 Conflict', meaning: '请求与当前资源状态冲突，例如重复唯一键、额度不足或版本过期。' },
        ],
        example: 'POST /payments 带 Idempotency-Key: pay-7f3a；网络超时后客户端用同一个键重试，服务端返回第一次的支付结果而不是再扣一次。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '服务层幂等：唯一约束兜底',
          code: `import sqlite3
from decimal import Decimal

class OrderService:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn
        self._conn.execute('''
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer TEXT NOT NULL,
                amount TEXT NOT NULL,
                idempotency_key TEXT UNIQUE
            )
        ''')

    async def create(self, *, customer: str, amount: Decimal, idempotency_key: str | None):
        if idempotency_key:
            existing = self._conn.execute(
                'SELECT id, customer, amount FROM orders WHERE idempotency_key = ?',
                (idempotency_key,),
            ).fetchone()
            if existing:
                return existing, False
        try:
            with self._conn:
                cursor = self._conn.execute(
                    'INSERT INTO orders (customer, amount, idempotency_key) VALUES (?, ?, ?)',
                    (customer, str(amount), idempotency_key),
                )
        except sqlite3.IntegrityError:
            # 并发同时到达：另一请求已插入同一个幂等键，读取并返回同一订单
            existing = self._conn.execute(
                'SELECT id, customer, amount FROM orders WHERE idempotency_key = ?',
                (idempotency_key,),
            ).fetchone()
            return existing, False
        return (
            {'id': cursor.lastrowid, 'customer': customer, 'amount': str(amount)},
            True,
        )`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '幂等记录与业务写入必须在同一个事务里',
        text: '如果先写订单再记幂等键，或者先记键再写订单，进程在中途崩溃会留下“有键无单”或“有单无键”。把业务行和幂等键放在同一个事务，或者用业务唯一约束（例如订单号的唯一索引）一起兜底。',
      },
      {
        type: 'table',
        head: ['情况', '状态码', '响应体'],
        rows: [
          ['创建成功', '201 Created', '新资源 OrderOut'],
          ['幂等重放命中已有结果', '200 OK', '原资源，可加响应头说明是重放'],
          ['字段校验失败', '422 Unprocessable Entity', '字段路径 + 原因列表'],
          ['未登录或凭证无效', '401 Unauthorized', '统一错误体'],
          ['无权限访问该资源', '403 Forbidden', '不泄露资源是否存在'],
          ['资源不存在', '404 Not Found', '统一错误体'],
          ['唯一键/状态冲突', '409 Conflict', '可操作的冲突原因'],
        ],
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '游标分页与统一错误体',
          code: `from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

app = FastAPI()

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            'error': {'code': 'validation_error', 'message': '请求参数不合法'},
            'fields': [
                {'path': '.'.join(str(part) for part in error['loc']), 'message': error['msg']}
                for error in exc.errors()
            ],
        },
    )

@app.get('/orders')
async def list_orders(cursor: int = 0, limit: int = 20, service=Depends(get_order_service)):
    limit = min(max(limit, 1), 100)          # 限制最大页大小，避免一次拉爆
    rows, next_cursor = await service.list_after(after_id=cursor, limit=limit)
    return {'items': rows, 'next_cursor': next_cursor}`,
        },
      },
      {
        type: 'list',
        items: [
          '用 `response_model` 或返回类型声明输出模型；不要直接 return ORM 对象。',
          '错误信息里不要包含 SQL、堆栈、文件路径或内部服务名。',
          '列表接口必须限制页大小，并优先使用基于稳定排序键的游标分页，而不是大 OFFSET。',
          '为 201 创建成功返回资源或 `Location` 头，让客户端知道新资源在哪里。',
          '为每个写接口写至少三个测试：成功、校验失败、重复请求/冲突。',
        ],
      },
    ],
    exercise: {
      question: '如果客户端在超时后用同一个 `Idempotency-Key` 重试 `POST /orders`，第一次请求实际上已经成功写入数据库，接口应返回什么？为什么不能直接返回 500？',
      hint: '服务端应该能查到这个键对应的结果。',
      answer: '服务端应查询该幂等键已保存的结果，返回 200 和同一个订单（或约定的 200/201 语义），而不是重复创建或抛唯一键错误变成 500。返回 500 会诱导客户端继续重试或认为下单失败；幂等重放应让客户端明确知道第一次已经成功。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '支付接口上线后遇到偶发重复扣款：客户端超时自动重试，服务端每次 POST 都创建新订单；同时列表接口在订单超过 50 万条后 `OFFSET 300000` 查询越来越慢，返回的字段还包含了内部风控评分。',
      troubleshooting: [
        {
          symptom: '网络抖动后同一用户出现两笔相同扣款',
          likelyCause: '写接口没有幂等键，或者幂等键只存在内存里，重启/多实例后失效。',
          action: '要求写请求携带幂等键；在数据库中为幂等键加唯一约束并和业务写入同事务；测试并发重放、超时重试和服务重启后的重放。',
        },
        {
          symptom: '深分页越来越慢，翻到后面超时',
          likelyCause: '`OFFSET` 需要扫描并丢弃前面所有行，数据量大时成本线性增长。',
          action: '改用基于稳定排序键的游标分页，例如 `WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT ?`，并建立匹配的复合索引。',
        },
        {
          symptom: '接口响应里出现内部字段或堆栈',
          likelyCause: '没有声明响应模型，或异常处理器直接返回 `str(exc)`。',
          action: '所有响应使用 Pydantic 输出模型并设置 `response_model`；注册统一异常处理器，只返回错误码和可读消息，详细堆栈只写日志并带请求 ID。',
        },
      ],
      checklist: [
        { text: '写接口支持幂等并持久化幂等记录', note: '数据库唯一约束兜底，不能只靠内存或缓存。' },
        { text: '每个接口都有请求与响应模型', note: '`extra="forbid"` 或明确忽略策略，响应不直接暴露 ORM 字段。' },
        { text: '错误响应格式统一且不泄露内部细节', note: '422/409/500 都符合统一错误结构，日志带请求 ID。' },
        { text: '列表接口有页大小上限与游标分页', note: '不提供无限制的 limit，不使用深 OFFSET。' },
      ],
      exercises: [
        {
          question: '为什么注册接口对“邮箱已存在”通常返回 409，而登录失败返回 401 且不说明账号是否存在？',
          hint: '业务体验与账号枚举风险。',
          answer: '注册时告知冲突可以让用户直接换邮箱或去登录，体验更好；登录时若明确提示“该邮箱不存在”，攻击者可以批量枚举已注册账号，因此统一返回“邮箱或密码错误”。',
        },
        {
          question: 'FastAPI 依赖注入中的 `Depends(get_order_service)` 对测试有什么好处？',
          hint: '测试时如何替换成内存实现？',
          answer: '路由不自己创建数据库连接，而是从依赖获取服务。测试可以用 `app.dependency_overrides[get_order_service] = lambda: fake_service` 注入内存服务，验证路由、校验和状态码映射；集成测试再使用真实 SQLite。',
        },
      ],
      references: [
        { label: 'FastAPI 官方文档', url: 'https://fastapi.tiangolo.com/' },
        { label: 'Stripe API 幂等请求设计', url: 'https://docs.stripe.com/api/idempotent_requests' },
      ],
    },
  },
  {
    slug: 'python-dependency-injection',
    moduleId: 'web',
    order: 3,
    title: '依赖注入、中间件与后台任务：管好请求生命周期',
    summary:
      '用 FastAPI 的 Depends 把数据库会话、当前用户和配置注入路由，用 yield 依赖确保每个请求正确释放资源；用中间件负责请求 ID、耗时与异常日志；长任务交给后台任务或队列，不阻塞响应。',
    minutes: 13,
    level: '实战',
    tags: ['Depends', '中间件', 'lifespan', '后台任务'],
    objectives: [
      '用 Depends 与 yield 管理请求级资源，避免连接泄漏和跨请求共享状态',
      '用中间件记录请求 ID、耗时与统一异常，区分可重试错误',
      '判断哪些工作放在请求内、后台任务或外部队列，并理解关闭时的资源释放',
    ],
    context: {
      scene: '一个接口在处理请求时创建数据库连接却忘记关闭，流量上来后数据库连接池耗尽；另一个请求把发送邮件直接放在接口里，邮件服务慢时下单接口也超时。还有人把数据库连接放在全局变量里，两个并发请求把同一个事务提交混在一起。',
      why: 'Web 服务是并发处理请求的。每个请求都需要自己的资源生命周期、可追踪的请求 ID，以及清晰的“什么时候算完成”。',
      where: '认证鉴权、数据库会话、租户隔离、请求日志、限流、审计、邮件通知、导出报表和后台任务投递。',
      role: '依赖注入负责装配请求所需对象并管理资源释放，中间件处理横切关注点，后台任务承接可在响应后完成的工作。',
    },
    plain: {
      oneLiner: 'Depends 像每位客人入座时发的专属餐具，吃完就收走；中间件像门口的迎宾，给每桌编号并记录进出时间；后台任务像把洗碗交给后厨，不用客人站在门口等。',
      analogy: '不要把同一双公筷放在大厅让所有桌共用——数据库连接、事务和用户身份都必须按请求隔离。',
      misconception: '以为用了 `async def` 就自动高并发。如果在协程里用同步数据库驱动或同步 HTTP 客户端，整个事件循环会被阻塞，必须使用异步驱动或把阻塞函数放到线程池。',
    },
    blocks: [
      {
        type: 'p',
        text: 'FastAPI 的 `Depends` 会解析依赖图并缓存同一请求内的依赖结果。用 `yield` 的依赖会在响应完成后继续执行 `finally` 中的清理，适合数据库会话、临时文件和租户上下文。注意：不要在依赖里保存跨请求可变状态。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'yield 依赖：每请求独立数据库会话',
          code: `from typing import Annotated, Iterator
from fastapi import Depends, FastAPI, Header, HTTPException, status
from sqlalchemy.orm import Session

app = FastAPI()

def get_db() -> Iterator[Session]:
    session = SessionLocal()
    try:
        yield session
        session.commit()          # 成功则提交
    except Exception:
        session.rollback()        # 任何异常都回滚
        raise
    finally:
        session.close()           # 一定归还连接

async def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, '缺少登录凭证')
    user = authenticate(db, authorization.removeprefix('Bearer '))
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, '登录已失效')
    return user

# 别名必须定义在 get_current_user 之后，否则注解会引用尚未存在的函数
CurrentUser = Annotated[User, Depends(get_current_user)]

@app.get('/me')
def me(user: CurrentUser, db: Session = Depends(get_db)) -> dict[str, str]:
    # 同一请求内 get_db 默认被缓存，user 和 me 拿到的是同一个 Session
    return {'id': str(user.id), 'name': user.name}`,
        },
      },
      {
        type: 'plain',
        focus: '为什么不能把 Session 做成全局变量？',
        text: 'Session 代表一个数据库事务和连接，多个并发请求同时使用会互相提交、回滚或看到对方未提交的数据。每个请求必须有自己的 Session，由依赖创建并在请求结束时关闭。',
        terms: [
          { term: '依赖注入', meaning: '对象不自行创建依赖，而由框架或调用方从外部传入。' },
          { term: 'yield 依赖', meaning: '在 yield 前提供资源，请求结束后在 yield 后执行清理的 FastAPI 依赖。' },
          { term: '中间件', meaning: '包裹请求处理过程的函数，可读取请求并在响应前后执行逻辑。' },
          { term: 'lifespan', meaning: '应用启动和关闭时的生命周期钩子，用于创建/释放连接池等全局资源。' },
        ],
        example: 'with lifespan: pool = await create_pool(); yield; await pool.close() —— 全局只初始化一次，关闭时统一释放。',
      },
      {
        type: 'h2',
        text: '中间件：请求 ID、耗时与异常边界',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用 contextvars 传递请求 ID',
          code: `import logging
import time
import uuid
from contextvars import ContextVar

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

request_id: ContextVar[str] = ContextVar('request_id', default='-')
logger = logging.getLogger('app.request')

app = FastAPI()

@app.middleware('http')
async def observe_requests(request: Request, call_next):
    rid = request.headers.get('X-Request-ID') or uuid.uuid4().hex[:12]
    token = request_id.set(rid)
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception('未处理异常 request_id=%s path=%s', rid, request.url.path)
        response = JSONResponse(
            status_code=500,
            content={'error': {'code': 'internal_error', 'request_id': rid}},
        )
    finally:
        request_id.reset(token)
    elapsed_ms = (time.perf_counter() - started) * 1000
    response.headers['X-Request-ID'] = rid
    logger.info('request_id=%s method=%s path=%s status=%s duration_ms=%.1f',
                rid, request.method, request.url.path, response.status_code, elapsed_ms)
    return response`,
        },
      },
      {
        type: 'callout',
        tone: 'tip',
        title: '用请求 ID 把日志串起来',
        text: '客户端传入合法格式的 `X-Request-ID` 时沿用它，否则生成新 ID，并把它放进响应头、日志和错误响应。排查问题时一个 ID 就能串起网关、应用和下游调用。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'lifespan 与后台任务',
          code: `from contextlib import asynccontextmanager
from fastapi import BackgroundTasks, FastAPI

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pool = await create_http_pool()   # 启动时创建共享连接池
    try:
        yield
    finally:
        await app.state.pool.close()            # 关闭应用时释放

app = FastAPI(lifespan=lifespan)

def write_audit_log(order_id: str, action: str) -> None:
    # 同步函数会被 FastAPI 放到线程池执行，避免阻塞事件循环
    with open('audit.log', 'a', encoding='utf-8') as handle:
        handle.write(f'{order_id},{action}\\n')

@app.post('/orders/{order_id}/confirm')
async def confirm_order(order_id: str, tasks: BackgroundTasks) -> dict[str, str]:
    # 响应发送后执行；只适合可丢弃、失败可接受或已有持久化的短任务
    tasks.add_task(write_audit_log, order_id, 'confirmed')
    return {'status': 'confirmed'}`,
        },
      },
      {
        type: 'table',
        head: ['工作类型', '放在哪里', '失败后果与要求'],
        rows: [
          ['权限检查、参数校验', '依赖 / 请求内', '失败立即返回 401/403/422'],
          ['数据库写入与幂等', '请求内事务', '必须成功返回后才能认为完成'],
          ['发欢迎邮件、写审计', 'BackgroundTasks 或队列', '后台任务失败不影响响应，但需记录；重要任务用持久队列'],
          ['导出大报表、调用慢 API', '任务队列 + worker', '需要重试、状态查询和超时控制'],
          ['共享连接池、配置', 'lifespan 启动时创建', '关闭时释放，不能按请求重复创建'],
        ],
      },
      {
        type: 'list',
        items: [
          '依赖函数尽量小而专一：`get_db`、`get_current_user`、`get_tenant`，便于覆盖测试。',
          '不要在 `async def` 依赖里执行同步阻塞 I/O；使用异步驱动，或用普通 `def` 让 FastAPI 放进线程池。',
          'BackgroundTasks 不是可靠队列：进程崩溃会丢失任务。需要可靠投递时先写入 outbox 表或消息队列。',
          '中间件里不要吞掉异常不记录；要么记录并返回统一错误，要么继续抛出交给上层处理器。',
        ],
      },
    ],
    exercise: {
      question: '为什么把数据库 Session 放在全局变量里会在并发下出问题？应该怎样提供 Session？',
      hint: '事务、连接和请求是一一对应的吗？',
      answer: '全局 Session 被多个请求共享，一个请求的提交/回滚会影响其他请求，并发使用还可能触发驱动层线程安全错误。应在 `get_db` 这样的 yield 依赖中为每个请求创建独立 Session，成功提交、异常回滚、最后关闭；同一请求内通过依赖缓存复用。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '上线后监控显示 P99 延迟周期性飙到 5 秒，CPU 不高。排查发现一个 `async def` 接口里调用了同步数据库驱动；另一个接口每次请求都新建 HTTP 连接池且从不关闭，文件句柄数缓慢增长；邮件服务超时导致下单接口一直挂起直到网关超时。',
      troubleshooting: [
        {
          symptom: '并发不高但所有请求都变慢，CPU 使用率却很低',
          likelyCause: '事件循环被同步阻塞调用占住（time.sleep、同步数据库/HTTP、大文件读写、CPU 重计算）。',
          action: '替换为异步驱动；无法替换时使用普通 def 路由或 `await asyncio.to_thread(...)`；加事件循环延迟监控，压测时观察。',
        },
        {
          symptom: '运行几天后连接池或文件句柄耗尽',
          likelyCause: 'yield 依赖缺少 finally 清理，或每次请求创建全局资源却没有关闭。',
          action: '所有 yield 依赖用 try/finally 关闭；共享连接池放在 lifespan 中创建和关闭；加连接使用数和打开句柄指标。',
        },
        {
          symptom: '下单响应被邮件/审计等辅助步骤拖慢甚至超时',
          likelyCause: '非关键路径工作同步放在请求内，且外部服务没有超时。',
          action: '可丢弃任务放 BackgroundTasks；重要异步工作先写 outbox 表再由 worker 投递并重试；所有外部调用设置连接与读取超时，失败降级而不阻塞主流程。',
        },
      ],
      checklist: [
        { text: '每个请求的数据库会话由 yield 依赖管理', note: '成功的提交在依赖中统一处理，路由里不手动 commit 混乱边界。' },
        { text: '请求路径没有同步阻塞调用', note: '检查同步驱动、requests、time.sleep 和大循环。' },
        { text: '所有外部客户端都有超时和连接池', note: '连接池在 lifespan 中创建和关闭。' },
        { text: '日志与错误响应都有请求 ID', note: '客户端传入的 ID 校验格式后沿用或重新生成。' },
      ],
      exercises: [
        {
          question: '发送“订单已确认”短信失败时，应该让确认订单接口返回 500 吗？',
          hint: '短信属于主流程还是辅助流程？失败如何补偿？',
          answer: '通常不应该。订单确认和库存扣减是主流程，短信通知是辅助流程；短信失败应记录日志和指标并进入重试队列，接口仍返回成功，用户可在订单页看到状态。若业务要求必须先发短信才能确认，则应设计为可重试步骤并明确失败语义，而不是简单抛 500。',
        },
        {
          question: '`BackgroundTasks` 和消息队列有什么区别，什么时候必须用队列？',
          hint: '进程崩溃后任务还在吗？',
          answer: 'BackgroundTasks 在响应发送后由当前进程执行，进程退出或崩溃时任务会丢失，没有持久化、重试和跨实例分发。需要可靠执行、延迟/定时、失败重试、削峰或跨进程消费的任务必须使用消息队列或数据库 outbox，并保证消费端幂等。',
        },
      ],
      references: [
        { label: 'FastAPI 依赖注入', url: 'https://fastapi.tiangolo.com/tutorial/dependencies/' },
        { label: 'FastAPI lifespan 事件', url: 'https://fastapi.tiangolo.com/advanced/events/' },
      ],
    },
  },
]
