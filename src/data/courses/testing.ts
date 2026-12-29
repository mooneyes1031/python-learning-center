import type { Lesson } from '@/types/content'

export const testingLessons: Lesson[] = [
  {
    slug: 'python-pytest-fixtures',
    moduleId: 'testing',
    order: 1,
    title: 'pytest 基础：断言、fixture 与参数化',
    summary:
      '用 assert 和 pytest.raises 写可读的断言，用 fixture 管理测试依赖与清理，用 parametrize 把边界条件摊开。测试的价值不在数量，而在失败时能迅速指向原因。',
    minutes: 12,
    level: '入门',
    tags: ['pytest', 'fixture', 'parametrize', 'tmp_path'],
    objectives: [
      '写出聚焦行为的 pytest 测试，而不是复述实现步骤',
      '用 fixture（含 yield 清理）和 conftest.py 复用测试依赖',
      '用 parametrize 覆盖边界值，用 raises 与 tmp_path 控制异常和文件系统',
    ],
    context: {
      scene: '团队决定给计价模块补测试。第一版测试复制了函数里的每一步计算，函数一重构测试就全红；另一个测试直接往真实 data/ 目录写文件，本地跑完留下垃圾文件，CI 上又因为权限失败。',
      why: '测试也是要长期维护的代码。只验证“输出是否符合业务规则”，依赖通过 fixture 注入并在结束时清理，测试才能在重构时保护你而不是拖住你。',
      where: '单元测试、接口测试、数据校验、CI 流水线、重构前的安全网和缺陷复现。',
      role: 'pytest 负责发现测试、管理夹具生命周期并报告失败；开发者负责用最小、独立的用例描述系统应有的行为。',
    },
    plain: {
      oneLiner: '测试就是一段会自动执行的验收清单：给输入，检查输出，不对就报错。',
      analogy: 'fixture 像实验课前准备好的器材和试剂，做完还要负责收拾干净；parametrize 像同一张表格换几组数据反复核对。',
      misconception: '以为测试要一行行跟着实现写。真正好的测试只关心输入和可观察结果，内部怎么实现可以随时替换。',
    },
    blocks: [
      {
        type: 'p',
        text: 'pytest 会自动发现 `test_*.py` 里的 `test_*` 函数。测试函数里直接写 `assert`，pytest 会在失败时展示左右两边的值；不要用 `assert result == True` 这类写法，直接 `assert result` 或比较真实结果。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '一个聚焦行为的测试文件',
          code: `# tests/test_pricing.py
from decimal import Decimal
import pytest
from shop.pricing import apply_discount, DiscountError

def test_apply_discount_rounds_to_cents():
    assert apply_discount(Decimal('100.00'), 15) == Decimal('85.00')

@pytest.mark.parametrize(
    ('percent', 'expected'),
    [(0, Decimal('99.99')), (10, Decimal('89.99')), (100, Decimal('0.00'))],
)
def test_apply_discount_boundaries(percent: int, expected: Decimal):
    assert apply_discount(Decimal('99.99'), percent) == expected

@pytest.mark.parametrize('percent', [-1, 101])
def test_apply_discount_rejects_invalid_percent(percent: int):
    with pytest.raises(DiscountError, match='折扣必须在 0 到 100 之间'):
        apply_discount(Decimal('10.00'), percent)`,
        },
      },
      {
        type: 'plain',
        focus: 'fixture 到底是什么？',
        text: 'fixture 是 pytest 在测试运行前准备好、运行后负责清理的依赖。测试函数把 fixture 名字写成参数就能拿到它；用 yield 的 fixture 会在 yield 之前准备、测试结束后继续执行清理代码，即使测试失败也会清理。',
        terms: [
          { term: 'fixture', meaning: '由 pytest 管理的测试依赖，通过参数名注入到测试函数里。' },
          { term: 'conftest.py', meaning: '目录级的 pytest 配置文件，同目录及子目录的测试自动共享里面的 fixture。' },
          { term: 'parametrize', meaning: '把一组输入与期望值展开成多个独立测试用例，每个用例单独报告通过或失败。' },
          { term: 'tmp_path', meaning: 'pytest 内置的临时目录 fixture，每个测试拿到独立目录，结束后自动清理。' },
        ],
        example: '@pytest.fixture\ndef db():\n    conn = connect(":memory:")\n    yield conn\n    conn.close()',
      },
      {
        type: 'h2',
        text: '用 fixture 管理依赖与清理',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'conftest.py 与 yield fixture',
          code: `# tests/conftest.py
import pytest
from shop.orders import OrderService, MemoryOrderStore

@pytest.fixture
def store():
    store = MemoryOrderStore()
    yield store
    store.assert_clean()        # 测试结束后检查没有残留锁或连接

@pytest.fixture
def service(store):
    return OrderService(store)

# tests/test_orders.py
import pytest

def test_create_order(service, store):
    order = service.create(customer='Ada', amount=1000)
    assert order.status == 'pending'
    assert store.get(order.id).amount == 1000

def test_duplicate_reference_is_rejected(service):
    service.create(customer='Ada', amount=1000, reference='R-1')
    with pytest.raises(ValueError, match='重复的订单号'):
        service.create(customer='Ada', amount=1000, reference='R-1')`,
        },
      },
      {
        type: 'callout',
        tone: 'tip',
        title: 'fixture 默认是函数作用域',
        text: '每个测试都会得到新的 fixture 实例，测试之间互不影响。只有确认依赖只读且创建昂贵时，才用 `scope="module"` 或 `scope="session"`，并在注释里说明为什么共享是安全的。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '文件依赖用 tmp_path',
          code: `from pathlib import Path
from shop.reports import write_report, read_report

def test_report_round_trip(tmp_path: Path):
    target = tmp_path / 'reports' / 'daily.csv'
    write_report(target, [{'id': 1, 'amount': '99.50'}])
    rows = read_report(target)
    assert rows == [{'id': '1', 'amount': '99.50'}]

def test_report_does_not_write_outside_tmp(tmp_path: Path, monkeypatch):
    monkeypatch.chdir(tmp_path)      # 相对路径也落在临时目录里
    write_report(Path('out.csv'), [])
    assert (tmp_path / 'out.csv').read_text(encoding='utf-8').startswith('id,amount')`,
        },
      },
      {
        type: 'table',
        head: ['常见需求', '推荐工具', '注意点'],
        rows: [
          ['正常路径断言', 'assert + parametrize', '每个参数组合单独报告，失败能直接看到输入'],
          ['预期抛异常', 'pytest.raises(Exc, match=...)', 'match 是正则，错误信息要能指导调用方'],
          ['数据库或服务替身', 'fixture + 内存实现', '不要连接共享环境；测试结束清理'],
          ['临时文件', 'tmp_path', '不要写进仓库目录或真实用户目录'],
          ['环境变量与时间', 'monkeypatch.setenv / 注入 clock', '改完自动恢复，避免污染其他测试'],
        ],
      },
      {
        type: 'list',
        items: [
          '测试名字写清“在什么条件下应该怎样”，失败时不用读代码也知道哪里错。',
          '一个测试只验证一个行为；多个 assert 可以针对同一个结果的不同侧面。',
          '不要在测试里复制生产实现的计算公式，否则实现写错测试也一起错。',
          'fixture 的清理代码放在 yield 之后，不要只在测试末尾写清理逻辑。',
        ],
      },
    ],
    exercise: {
      question: '一个测试先写入临时 JSON 文件再读取校验，你会用哪个 fixture 创建路径？如何保证测试不会写到项目仓库里？',
      hint: 'pytest 自带临时目录 fixture，并且在测试结束后自动清理。',
      answer: '使用 `tmp_path` fixture，基于它构造路径，例如 `path = tmp_path / "out.json"`。把路径作为参数传给被测函数，不要在函数内部硬编码项目相对路径；如果被测函数必须用相对路径，配合 `monkeypatch.chdir(tmp_path)`。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '一个测试套件从 120 个增长到 600 个，运行时间从 10 秒涨到 6 分钟。原因不是业务复杂，而是大量测试在测试体里初始化完整数据库、重复读取大文件，而且都使用 session 级别的共享数据库，某天一个测试插入的数据让另一个测试偶尔失败。',
      troubleshooting: [
        {
          symptom: '测试单独跑能过，整套一起跑就偶尔失败',
          plain: '大家共用的桌面上留下了上一位的草稿，下一位误以为是自己的。',
          likelyCause: '测试之间共享了可变状态：session 级 fixture、全局变量、固定数据库文件或环境变量没恢复。',
          action: '默认用函数级 fixture；共享依赖保持只读；写入类依赖用事务回滚、独立 tmp_path 或临时数据库；把失败测试单独跑再成对跑，定位污染来源。',
        },
        {
          symptom: '一个小改动导致几十个测试同时变红',
          likelyCause: '测试断言了过多实现细节、内部调用顺序或冗余字段。',
          action: '改为断言可观察行为：返回值、持久化结果、抛出的异常；用 parametrize 明确业务规则；对内部结构只保留会破坏契约的断言。',
        },
        {
          symptom: 'fixture 清理没有执行，残留临时文件或连接',
          likelyCause: '清理代码写在测试体末尾，测试中途失败就跳过了；或者 fixture 用了 return 而不是 yield。',
          action: '把清理放在 yield 之后并放在 try/finally 语义中；pytest 保证在测试结束后继续执行 yield 之后的代码；数据库连接、文件句柄和 mock 都交给 fixture 管理。',
        },
      ],
      checklist: [
        { text: '测试体不依赖执行顺序，可单独运行', note: '每个测试都可以用 `pytest tests/test_x.py::test_name` 单独通过。' },
        { text: '所有写文件操作落在 tmp_path', note: '搜索测试目录里的固定相对路径，改成 tmp_path 或参数注入。' },
        { text: 'fixture 使用 yield 保证清理', note: '连接、锁、环境变量、mock 在 yield 之后恢复。' },
      ],
      exercises: [
        {
          question: '为什么 fixture 默认是函数作用域，而不是整个测试会话只创建一次？',
          hint: '测试之间如果共享可变对象会发生什么？',
          answer: '每个测试拿到新实例，彼此隔离，失败可以复现且不受顺序影响。共享昂贵依赖需要用 module/session 作用域时，必须保证依赖只读或在每个测试前重置；优化运行时间前先确认隔离性没有被破坏。',
        },
        {
          question: '测试期望函数抛出 `ValueError`，除了检查异常类型还应该检查什么？',
          hint: '错误信息也是接口的一部分。',
          answer: '用 `pytest.raises(ValueError, match=...)` 检查关键错误信息，确保调用方能区分原因并得到可操作的提示；同时确认没有抛出其他异常类型。',
        },
      ],
      references: [
        { label: 'pytest 官方文档', url: 'https://docs.pytest.org/en/stable/' },
        { label: 'pytest fixtures 指南', url: 'https://docs.pytest.org/en/stable/how-to/fixtures.html' },
      ],
    },
  },
  {
    slug: 'python-mocking-boundaries',
    moduleId: 'testing',
    order: 2,
    title: '替身与边界：mock 只放在系统边缘',
    summary:
      '把时间、随机数、网络、数据库和第三方 SDK 放在可替换的边界上，测试时用 fake 或 monkeypatch 控制它们。少 mock 内部函数，多用依赖注入和小型假实现。',
    minutes: 12,
    level: '进阶',
    tags: ['mock', 'monkeypatch', 'fake', '依赖注入'],
    objectives: [
      '区分 stub、fake、spy 与 mock，按可读性选择替身',
      '用依赖注入或 monkeypatch 把非确定性依赖移出测试核心',
      '识别过度 mock 的信号，写出在重构后仍然有意义的测试',
    ],
    context: {
      scene: '一个支付测试用 `patch("app.payments.stripe.Client")` 打桩，结果重构时把 import 从模块级别改到函数内部，所有测试报找不到属性；更糟的是测试断言了内部调用了两个私有方法，业务逻辑坏了测试仍然是绿的。',
      why: '测试卡在实现细节上会阻碍重构，而完全不控制外部依赖又会让测试变慢、变得不稳定。关键是只在边界做替身，并断言最终结果而不是内部调用顺序。',
      where: '调用第三方 API、发送邮件/短信、读写对象存储、读取当前时间、生成随机数、数据库事务和消息队列。',
      role: '替身负责替代不可控的外部世界，让测试可重复、快速且能构造失败场景；业务代码通过接口边界接受替身。',
    },
    plain: {
      oneLiner: 'mock 是拍电影时的替身演员：危险或难请的镜头让替身来，但观众看到的剧情必须还是同一个。',
      analogy: '假牙医模型可以让医学生反复练习，但考的是看诊流程，而不是模型里塞了哪根弹簧。',
      misconception: '以为把依赖都 patch 掉就是单元测试。如果替身替换的是内部私有函数、又断言了调用次数，测试只是在复述实现，重构时必然痛苦。',
    },
    blocks: [
      {
        type: 'p',
        text: '先问：这个依赖真的不可控吗？如果可以直接传一个内存实现（fake），优先用它；需要临时替换环境变量、当前工作目录或模块属性时，用 `monkeypatch`；必须验证对外部系统的调用契约时，才用 `unittest.mock` 的 mock/spy，并把它放在最外层边界。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '通过构造参数注入 fake',
          code: `# shop/notifications.py
from typing import Protocol
from dataclasses import dataclass

class EmailSender(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...

class OrderNotifier:
    def __init__(self, sender: EmailSender) -> None:
        self._sender = sender

    def order_paid(self, customer_email: str, order_id: str, amount: str) -> None:
        self._sender.send(
            to=customer_email,
            subject=f'订单 {order_id} 已支付',
            body=f'我们已收到 {amount}，正在为你备货。',
        )

# tests/test_notifications.py
from shop.notifications import OrderNotifier

class RecordingSender:
    def __init__(self) -> None:
        self.messages: list[dict[str, str]] = []

    def send(self, to: str, subject: str, body: str) -> None:
        self.messages.append({'to': to, 'subject': subject, 'body': body})

def test_order_paid_sends_receipt():
    sender = RecordingSender()
    notifier = OrderNotifier(sender)
    notifier.order_paid('ada@example.com', 'A-1001', '¥99.00')
    assert len(sender.messages) == 1
    message = sender.messages[0]
    assert message['to'] == 'ada@example.com'
    assert 'A-1001' in message['subject']
    assert '¥99.00' in message['body']`,
        },
      },
      {
        type: 'plain',
        focus: 'stub、fake、spy 和 mock 有什么区别？',
        text: '它们都是替身，区别在“有多聪明”和“用来验证什么”。stub 只返回预设值；fake 是有简化逻辑的可用实现（例如内存仓储）；spy 记录调用；mock 可以预设返回并断言调用方式。优先用简单、可读的替身。',
        terms: [
          { term: 'stub', meaning: '只提供固定返回值的替身，例如永远返回库存充足的库存服务。' },
          { term: 'fake', meaning: '有真实逻辑但简化实现的替身，例如内存数据库。' },
          { term: 'spy', meaning: '包住真实对象并记录调用信息，便于事后断言。' },
          { term: 'monkeypatch', meaning: 'pytest 内置工具，用于临时修改属性、环境变量和工作目录并在测试后恢复。' },
        ],
        example: 'notifier = OrderNotifier(FailingSender()) 可以稳定测试邮件发送失败时的补偿逻辑，而不需要真的断网。',
      },
      {
        type: 'h2',
        text: 'patch 应该打在哪里',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'patch 查找的是“被使用的位置”',
          code: `# weather/service.py
from weather.client import WeatherClient

def should_take_umbrella(city: str) -> bool:
    client = WeatherClient(timeout=3)
    return client.precipitation_chance(city) >= 40

# tests/test_weather_service.py
from unittest.mock import patch
import weather.service as service

def test_should_take_umbrella_when_rain_likely():
    # 错误位置：patch('weather.client.WeatherClient') 不会替换已导入到 service 的名字
    with patch.object(service, 'WeatherClient') as client_cls:
        client_cls.return_value.precipitation_chance.return_value = 80
        assert service.should_take_umbrella('上海') is True

def test_should_not_take_umbrella_when_clear():
    with patch.object(service, 'WeatherClient') as client_cls:
        client_cls.return_value.precipitation_chance.return_value = 5
        assert service.should_take_umbrella('上海') is False`,
        },
      },
      {
        type: 'callout',
        tone: 'tip',
        title: '更好的做法：让客户端从外面传进来',
        text: '在模块内部 `WeatherClient()` 硬编码会让测试必须 patch 模块属性。把 `client` 作为参数或通过工厂注入，测试直接传 stubbed 对象，代码也更容易替换供应商。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'monkeypatch 控制时间与环境',
          code: `# reports/aging.py
from datetime import datetime, timezone

def is_overdue(created_at: datetime, now: datetime | None = None) -> bool:
    current = now or datetime.now(timezone.utc)
    return (current - created_at).days > 7

# tests/test_aging.py
from datetime import datetime, timedelta, timezone
from reports.aging import is_overdue

def test_overdue_uses_injected_now():
    created = datetime(2026, 1, 1, tzinfo=timezone.utc)
    now = created + timedelta(days=8)
    assert is_overdue(created, now=now) is True

def test_env_flag(monkeypatch):
    monkeypatch.setenv('REPORT_DRY_RUN', '1')
    from reports.config import dry_run_enabled
    assert dry_run_enabled() is True

# 说明：模块级读取环境变量仍会在首次导入时固化，配置应封装成函数或在启动时加载。`,
        },
      },
      {
        type: 'table',
        head: ['场景', '推荐替身', '不要这样做'],
        rows: [
          ['数据库', '内存仓储 fake 或事务回滚', '每个测试连接共享开发数据库后清空整库'],
          ['第三方 HTTP', '注入 stub 客户端 / 录制回放', '在业务函数内部 patch requests.get'],
          ['时间', '参数注入 now/clock', '依赖真实系统时间做日期断言'],
          ['环境变量', 'monkeypatch.setenv', '修改后不恢复，影响其他测试'],
          ['日志/告警', '内存 Handler / 记录器 fake', '断言日志字符串的完整格式'],
        ],
      },
      {
        type: 'list',
        items: [
          '不要 patch 标准库底层（如 builtins.open）来测试业务；把文件路径或读写对象作为参数传入。',
          '不要断言调用次数到具体数字，除非协议本身要求“只调用一次”（例如扣款），并优先用状态验证。',
          '使用 `autospec=True` 让 mock 校验函数签名，减少参数写错却测试通过的情况。',
          '测试失败路径（超时、限流、返回非法数据）时，替身比真实服务更容易构造。',
        ],
      },
    ],
    exercise: {
      question: '为什么 `patch("weather.client.WeatherClient")` 常常替换不到 `weather.service` 里已经导入的 `WeatherClient`？应该怎样改？',
      hint: 'Python 的 import 把对象绑定到了使用模块的命名空间。',
      answer: '`from weather.client import WeatherClient` 在导入时就把类对象绑定到了 `weather.service` 的名字上，之后再替换原模块里的属性不会影响它。应 patch 使用位置 `weather.service.WeatherClient`，更推荐通过参数注入客户端或工厂，测试直接传入替身。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '订单服务测试有 40 个 mock，重命名一个内部辅助函数后全部失败；同时生产代码因为没测试真实的序列化步骤，把 `Decimal` 直接写进 JSON 的 bug 上线了。mock 全绿，却没有人发现真实边界坏了。',
      troubleshooting: [
        {
          symptom: '重构内部实现后大量测试失败，但行为没变',
          likelyCause: '测试 patch 了内部函数或断言了私有方法调用顺序。',
          action: '把 mock 限制在外部边界（IO、网络、时间、随机数）；内部协作改为真实对象；用输入输出和状态断言替代调用断言。',
        },
        {
          symptom: '单元测试全绿，集成后却返回 500',
          likelyCause: '所有外部边界都被 mock 掉了，真实序列化、数据库约束或 SDK 行为从未被验证。',
          action: '保留少量针对真实依赖的集成测试：SQLite 内存库验证 SQL、真实序列化往返测试；对第三方契约使用录制回放或契约测试。',
        },
        {
          symptom: '测试结果随运行顺序或日期变化',
          likelyCause: '依赖真实当前时间、随机数、临时目录或环境变量而没有隔离。',
          action: '注入 clock 或 now 参数；随机数使用固定 seed 或在测试中替换；monkeypatch 环境变量并通过 fixture 恢复；日期相关测试使用固定时区和明确日期。',
        },
      ],
      checklist: [
        { text: 'mock 只出现在系统边界', note: '检查 patch 目标：是外部 IO/时间/随机数，还是内部私有函数？' },
        { text: '每个 fake 都有明确定义的行为', note: 'fake 越像真实实现越容易发现契约差异；记录其与真实实现的差异点。' },
        { text: '关键边界至少有真实往返测试', note: 'JSON 序列化、数据库约束、SDK 参数构造不能只靠 mock 验证。' },
        { text: '测试里没有真实网络或真实时钟依赖', note: '搜索 `requests.`、`time.sleep`、`datetime.now` 并替换或注入。' },
      ],
      exercises: [
        {
          question: '测试“扣款失败三次后停止重试”，用 mock 还是 fake 更好？如何验证行为？',
          hint: '最终需要验证的是谁被调用、调用了几次及结果状态。',
          answer: '可以用记录调用的 fake 网关：每次 charge 记录参数并抛出异常，重试逻辑真实运行。验证最终抛出异常且调用次数等于上限、每次参数一致；如果使用 mock，也只为边界网关创建，不要 mock 重试器内部的等待函数，等待函数用可注入的 sleep 替身避免真的等待。',
        },
        {
          question: '为什么用 `monkeypatch.setenv` 修改环境变量比直接 `os.environ[...] = ...` 更好？',
          hint: '测试结束后由谁恢复？',
          answer: 'monkeypatch 会在测试结束后自动恢复原来的值，即使测试失败也会还原；直接修改会泄漏到后续测试，造成顺序相关的偶发失败。',
        },
      ],
      references: [
        { label: 'unittest.mock 官方文档', url: 'https://docs.python.org/3/library/unittest.mock.html' },
        { label: 'pytest monkeypatch', url: 'https://docs.pytest.org/en/stable/how-to/monkeypatch.html' },
      ],
    },
  },
  {
    slug: 'python-test-strategy',
    moduleId: 'testing',
    order: 3,
    title: '测试策略：金字塔、契约与属性测试',
    summary:
      '测试不是越多越好，而是用不同层次回答不同问题：单元测试定位逻辑，集成测试验证边界，契约测试保护协作，少量 E2E 证明关键路径。理解覆盖率能说明什么、不能说明什么。',
    minutes: 13,
    level: '实战',
    tags: ['测试金字塔', '覆盖率', '契约测试', '属性测试'],
    objectives: [
      '按失败成本与运行速度分配单元、集成和端到端测试',
      '用覆盖率找出未覆盖分支，而不是把覆盖率当作质量指标',
      '写出契约测试与属性测试，覆盖边界和通用规则',
    ],
    context: {
      scene: '团队被要求“覆盖率 90%”，于是给简单 getter 写了大量断言，却没人测试并发退款；一次改动把退款重复执行了两次。CI 里 2000 个慢速端到端测试跑 40 分钟，开发者开始批量跳过测试。',
      why: '测试组合决定反馈速度和信心。把测试放在正确层次，既能在几秒内定位问题，也能证明模块之间真的能协作。',
      where: '持续集成、重构、发布前验收、接口联调、数据库迁移和第三方服务接入。',
      role: '测试策略为不同风险分配合适的测试类型；覆盖率是发现遗漏的工具，契约测试保护跨团队边界，属性测试寻找反例。',
    },
    plain: {
      oneLiner: '测试像体检：血常规快速又便宜，CT 贵但查得深，最后还要医生综合判断，不是每项都做全套。',
      analogy: '金字塔底层是大量便宜的单元测试，中间是接口和数据库集成测试，塔尖是少量关键流程的端到端测试。',
      misconception: '以为覆盖率高就等于没 bug。覆盖率只说明代码被执行过，不说明断言检查了关键结果，也不说明并发、时序和外部契约被测试到。',
    },
    blocks: [
      {
        type: 'p',
        text: '单元测试验证纯业务规则，速度快、定位准；集成测试使用真实数据库、文件系统或 HTTP 框架，验证序列化、SQL 和事务边界；端到端测试只保留少数高价值用户旅程，例如“下单 → 支付 → 收到通知”。越往上越慢、越脆弱，数量应越少。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用 TestClient 做接口集成测试',
          code: `# tests/test_orders_api.py
from fastapi.testclient import TestClient
from app.main import create_app
from app.store import MemoryStore

def make_client() -> TestClient:
    app = create_app(store=MemoryStore())
    return TestClient(app)

def test_create_order_is_idempotent():
    client = make_client()
    headers = {'Idempotency-Key': 'order-1001'}
    payload = {'customer': 'Ada', 'amount': '99.00'}

    first = client.post('/orders', json=payload, headers=headers)
    second = client.post('/orders', json=payload, headers=headers)

    assert first.status_code == 201
    assert second.status_code == 200
    assert first.json()['id'] == second.json()['id']

def test_order_validation_returns_422():
    client = make_client()
    response = client.post('/orders', json={'customer': '', 'amount': '-1'})
    assert response.status_code == 422
    assert {error['loc'][-1] for error in response.json()['detail']} == {'customer', 'amount'}`,
        },
      },
      {
        type: 'plain',
        focus: '契约测试保护的是什么？',
        text: '当你依赖另一个服务或前端时，单元测试用替身无法证明双方对字段、状态码和错误格式的理解一致。契约测试用双方共享的约定（Pydantic 模型、OpenAPI 示例或录制响应）验证提供方和消费方不会单方面破坏约定。',
        terms: [
          { term: '测试金字塔', meaning: '大量快速单元测试、适量集成测试、少量端到端测试的分层策略。' },
          { term: '行覆盖率', meaning: '执行过的代码行占总行数比例；不代表断言正确或边界已覆盖。' },
          { term: '契约测试', meaning: '验证接口双方在字段、状态码和错误格式上保持一致的测试。' },
          { term: '属性测试', meaning: '描述对任意输入都应成立的规则，由工具生成大量输入寻找反例。' },
        ],
        example: '共享的 OpenAPI schema 或 Pydantic 模型在 CI 中同时校验提供方响应和消费方解析，就是轻量契约测试。',
      },
      {
        type: 'h2',
        text: '属性测试：描述规则，让机器找反例',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '不依赖第三方库的最小属性测试',
          code: `from decimal import Decimal
from itertools import product

def split_amount(total: Decimal, parts: int) -> list[Decimal]:
    base = (total / parts).quantize(Decimal('0.01'))
    result = [base] * parts
    remainder = total - base * parts
    result[0] += remainder
    return result

# 属性：任意金额、任意份数，拆分结果之和必须等于原金额，且份数不变
tens = [Decimal(0), Decimal('0.01'), Decimal('9.99'), Decimal('100.00')]
for total, parts in product(tens, [1, 2, 3, 7]):
    parts_result = split_amount(total, parts)
    assert sum(parts_result) == total
    assert len(parts_result) == parts

# 若安装 hypothesis，可以这样写：
# from hypothesis import given, strategies as st
# @given(st.decimals(min_value=0, max_value=10000, places=2), st.integers(min_value=1, max_value=50))
# def test_split_preserves_total(total, parts):
#     assert sum(split_amount(total, parts)) == total`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '覆盖率是雷达，不是奖杯',
        text: '用 `pytest --cov=shop --cov-report=term-missing` 找到从未执行的分支、异常处理和边界，再决定补哪些测试。不要为了数字给简单赋值写无意义断言，更不要把 `# pragma: no cover` 当成习惯。',
      },
      {
        type: 'table',
        head: ['风险类型', '最合适的测试', '为什么'],
        rows: [
          ['金额计算、状态机规则', '单元测试 + 属性测试', '输入空间大，规则可独立验证'],
          ['SQL、事务、序列化', '集成测试（真实 SQLite/容器）', 'mock 会掩盖约束和类型转换错误'],
          ['跨服务字段与错误格式', '契约测试', '防止一方单方面改字段或状态码'],
          ['并发重复扣款/重复下单', '并发集成测试 + 唯一约束', '需要真实事务和并发时序'],
          ['登录、下单、支付主流程', '少量 E2E', '证明整体可用，但慢且难定位'],
        ],
      },
      {
        type: 'list',
        items: [
          '修复一个线上 bug 时，先写一个能复现它的失败测试，再修复。',
          '对偶发失败的测试零容忍：要么修好隔离性，要么删除；不要让团队习惯重跑。',
          'CI 分阶段：快速单元测试每次提交运行，集成与 E2E 在合并前或定时运行。',
          '测试命名用业务语言，例如 `test_duplicate_payment_is_rejected_within_24_hours`。',
        ],
      },
    ],
    exercise: {
      question: '一个模块的行覆盖率是 95%，但上线后仍然出现“退款接口被重复调用”的故障。覆盖率漏掉了什么？',
      hint: '覆盖率只统计执行了哪些行，不统计哪些组合与断言。',
      answer: '覆盖率没有反映断言的强度，也没有覆盖并发时序、幂等键和重复请求组合。代码行可能被执行但断言没检查调用次数；并发路径和外部重试路径可能未被触发。需要补幂等性集成测试、唯一约束测试和并发/重试路径的契约测试，而不是继续追求行覆盖率数字。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '发布日 CI 全部通过，但上线后用户反馈“优惠券叠加后金额为负”。测试里只有 `discount` 的单元测试和下单接口的正常路径测试，没有组合优惠、100% 折扣加运费、数量为 0 的边界；也没有任何属性测试验证“应付金额始终大于等于 0”。',
      troubleshooting: [
        {
          symptom: '测试很多但线上仍出现明显边界 bug',
          likelyCause: '只测了正常路径和单个函数，没有测试输入组合与不变量（金额非负、总额守恒、幂等）。',
          action: '为核心规则写属性测试和参数化边界表：0、1、最大值、负数、空集合、重复项；为多步骤流程增加组合集成测试。',
        },
        {
          symptom: 'CI 跑 40 分钟，开发者绕过或忽略失败',
          likelyCause: '测试层次失衡：大量慢速 E2E 或重复集成测试占满流水线。',
          action: '把逻辑下推到单元测试；同一场景只保留一条关键 E2E；集成测试复用 fixture；按快慢分层并在合并前并行运行。',
        },
        {
          symptom: '偶发失败的测试越来越多，大家开始点“重跑”',
          likelyCause: '测试依赖共享环境、真实时间、网络或未隔离的并发数据。',
          action: '禁止共享可变环境；隔离每个测试的数据；注入时钟和随机数；统计 flaky 测试并设置修复期限，超过期限直接隔离删除。',
        },
      ],
      checklist: [
        { text: '核心业务不变量至少有一个属性测试', note: '例如金额守恒、状态只向前、库存不超卖、列表排序稳定。' },
        { text: 'CI 有快速反馈层（数分钟内）', note: '单元测试与纯逻辑测试先跑，慢测试分层执行。' },
        { text: '线上 bug 都有回归测试', note: '每个修复对应一个先失败后通过的用例。' },
        { text: '没有长期被忽略的 flaky 测试', note: '记录偶发失败频率，隔离并修复而不是习惯性重跑。' },
      ],
      exercises: [
        {
          question: '“创建订单”接口应该更侧重单元测试还是集成测试？为什么？',
          hint: '这个接口依赖哪些真实组件？哪些规则是纯逻辑？',
          answer: '两者都需要但各有侧重：状态机、金额计算和权限判断用单元测试快速覆盖；接口序列化、校验、数据库唯一约束、事务回滚和幂等键必须用集成测试验证。端到端只保留一条完整下单主流程。',
        },
        {
          question: '契约测试和集成测试有什么区别？',
          hint: '是在验证两个服务的真实连接，还是验证对约定的理解一致？',
          answer: '集成测试让系统与真实依赖一起运行，验证实际交互；契约测试关注双方约定的结构、字段、状态码和错误格式，不需要启动全部真实服务。契约测试能更快发现“对方改了字段名”，集成测试能发现真实环境中的配置和网络问题。',
        },
      ],
      references: [
        { label: 'Hypothesis 属性测试', url: 'https://hypothesis.readthedocs.io/' },
        { label: 'pytest 覆盖率插件', url: 'https://pytest-cov.readthedocs.io/' },
      ],
    },
  },
]
