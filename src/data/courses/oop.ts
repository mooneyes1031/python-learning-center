import type { Lesson } from '@/types/content'

export const oopLessons: Lesson[] = [
  {
    slug: 'python-classes-dataclasses',
    moduleId: 'oop',
    order: 1,
    title: '类与 dataclass：把不变量写进对象',
    summary:
      '用类封装状态和行为，用 dataclass 减少样板代码。重点不是语法，而是让非法对象根本创建不出来，并控制可变状态的所有权。',
    minutes: 12,
    level: '入门',
    tags: ['class', 'dataclass', '不变量', 'slots'],
    objectives: [
      '写出带类型注解、默认工厂和校验逻辑的 dataclass',
      '解释实例属性、类属性与可变默认值之间的区别',
      '用 frozen、__post_init__ 和 slots 表达并保护业务不变量',
    ],
    context: {
      scene: '订单对象在三个服务之间传来传去，某个入口把 quantity 写成了 -2，直到财务对账才发现负数订单；另一个入口给两个订单共享了同一个商品列表。',
      why: '对象一旦允许非法状态存在，后续每段代码都要重复防御；把校验放在创建边界，系统会简单很多。',
      where: '领域模型、配置对象、API 请求响应、任务参数、测试夹具和数据库映射。',
      role: '类负责把“一组相关的数据 + 允许的操作”封装成一个可验证的单元，是业务规则落地的最小边界。',
    },
    plain: {
      oneLiner: '类是一张自定义表单项，dataclass 是帮你自动生成填表、比较和打印代码的工具。',
      analogy: '普通字典像随手写在便签上的订单；dataclass 像一张有字段名、必填项和校验规则的正式单据。',
      misconception: '以为 dataclass 只是少写 __init__。它真正有价值的地方是把字段声明、默认值、比较和不可变选项统一起来，让对象结构可读、可测试。',
    },
    blocks: [
      {
        type: 'p',
        text: '类把数据（实例属性）和行为（方法）放在一起。`__init__` 负责在对象创建时建立有效状态；如果参数非法，应立刻抛异常，而不是创建一个“半坏”的对象等待后面某处爆炸。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '一个会自我校验的 dataclass',
          code: `from dataclasses import dataclass, field
from decimal import Decimal

@dataclass(frozen=True, slots=True)
class OrderLine:
    sku: str
    quantity: int
    unit_price: Decimal

    def __post_init__(self) -> None:
        if not self.sku.strip():
            raise ValueError('sku 不能为空')
        if self.quantity <= 0:
            raise ValueError('quantity 必须大于 0')
        if self.unit_price < 0:
            raise ValueError('单价不能为负数')

    @property
    def total(self) -> Decimal:
        return self.unit_price * self.quantity

line = OrderLine('PY-BOOK', 2, Decimal('59.00'))
print(line.total)          # 118.00
# line.quantity = 3        # frozen=True：不允许原地修改

# 需要修改时创建一个新对象，原对象保持不变
updated = OrderLine(line.sku, 3, line.unit_price)
print(updated.total)       # 177.00`,
        },
      },
      {
        type: 'plain',
        focus: '为什么默认值不能直接写 []？',
        text: '默认参数和类属性在定义时只计算一次，所有实例会共享同一个列表。dataclass 要求可变默认值用 default_factory 声明，每次创建对象时调用工厂生成新容器。',
        terms: [
          { term: '实例属性', meaning: '每个对象各自拥有的一份数据，例如 self.balance。' },
          { term: '类属性', meaning: '所有实例共享的数据；修改它会影响整个类。' },
          { term: 'default_factory', meaning: 'dataclass 字段的默认值工厂，例如 field(default_factory=list)。' },
          { term: 'frozen', meaning: '禁止给实例属性重新赋值，用于表达不可变值对象。' },
        ],
        example: '@dataclass\nclass Cart:\n    items: list[str] = field(default_factory=list) 每次创建 Cart 都会得到独立列表。',
      },
      {
        type: 'h2',
        text: '什么时候用普通类，什么时候用 dataclass',
      },
      {
        type: 'table',
        head: ['需求', '推荐写法', '原因'],
        rows: [
          ['主要承载数据，行为很少', 'dataclass', '自动生成初始化、比较和 repr，字段一目了然'],
          ['需要复杂初始化或依赖注入', '普通类', '可以自定义 __init__、工厂方法或连接池'],
          ['值对象，不允许修改', 'frozen=True dataclass', '用新对象表达变化，避免共享状态'],
          ['大量小对象，关注内存', 'slots=True dataclass', '去掉每实例的 __dict__，减少内存占用'],
          ['需要校验输入', '__post_init__ + 类型注解', '创建时就失败，而不是把坏数据传下去'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '类型注解不会在运行时自动校验',
        text: '`quantity: int` 只是给读者和静态检查器看的。外部 JSON 传进来 `"2"` 仍然是字符串；需要在边界用 Pydantic、显式转换或 `__post_init__` 做运行时校验。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用 replace 派生新状态',
          code: `from dataclasses import replace

order = OrderLine('PY-BOOK', 2, Decimal('59.00'))
bigger = replace(order, quantity=5)
print(order.quantity, bigger.quantity)  # 2 5

# 不要为了“方便”把 frozen 对象塞进可变全局缓存后原地改字段；
# 需要更新时替换整个对象，让引用它的人明确看到新版本。`,
        },
      },
      {
        type: 'steps',
        items: [
          { title: '先列字段和不变量', text: '这个对象必须满足什么条件？哪些字段组合是非法的？把它们写成测试用例。' },
          { title: '在创建时校验', text: '在 `__post_init__` 或工厂函数里拒绝非法值，异常信息要能指导调用方修正。' },
          { title: '控制可变性', text: '值对象优先 frozen；需要集合字段时用 default_factory，避免共享。' },
          { title: '把行为放在对象附近', text: '只和这些字段有关、且不依赖外部 I/O 的计算，做成方法或 property。' },
        ],
      },
    ],
    exercise: {
      question: '为什么 `@dataclass class Cart: items: list[str] = []` 是危险的？应该怎么改？',
      hint: '想想所有 Cart 实例是否共享同一个列表对象。',
      answer: '类定义时只创建了一个列表，所有 Cart 实例的 items 都指向它，一个购物车追加商品会影响其他购物车。应写成 `items: list[str] = field(default_factory=list)`，让每个实例在创建时得到独立列表。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '一个订单导入脚本用 dataclass 接收外部数据，但没有校验 quantity。上游把数量字段改成了字符串，脚本一路把 `"2"` 当数量乘单价，最终在数据库写入时才报类型错误，几千条订单已经部分入库。',
      troubleshooting: [
        {
          symptom: '所有实例的列表字段互相影响',
          plain: '大家共用同一张购物清单，一个人划掉一项，其他人看到的也变了。',
          likelyCause: 'dataclass 字段直接使用了可变默认值，或者普通类的默认参数写了 `[]`。',
          action: '使用 `field(default_factory=list)`；普通类使用 `None` 哨兵；增加一个测试：创建两个实例，修改其中一个，断言另一个不变。',
        },
        {
          symptom: '对象创建成功，但后续计算出现负数或 None',
          likelyCause: '只写了类型注解，没有在边界做运行时校验；外部数据不会遵守 Python 类型提示。',
          action: '在 `__post_init__` 或 Pydantic 模型中校验必填、范围、枚举；把非法输入在入口拒绝，并在错误里带上字段名和值。',
        },
        {
          symptom: '需要修改 frozen 对象时直接报 FrozenInstanceError',
          likelyCause: '把不可变值对象当成可变实体使用，或在缓存中保存后又试图原地更新。',
          action: '用 `dataclasses.replace(obj, field=value)` 创建新版本并替换引用；如果确实需要长期变化的状态，改用普通类并明确谁拥有它。',
        },
      ],
      checklist: [
        { text: '所有集合字段使用 default_factory', note: '搜索 `= []`、`= {}`、`= set()`，尤其是 dataclass 和函数默认参数。' },
        { text: '创建边界有运行时校验', note: 'API、CSV、环境变量进入系统时先转换和校验，不能只依赖类型注解。' },
        { text: '不可变对象用 replace 派生新状态', note: '不要让多个模块共享一个可变对象再各自修改。' },
      ],
      exercises: [
        {
          question: '`frozen=True` 的 dataclass 里如果有一个 list 字段，这个对象真的完全不可变吗？',
          hint: 'frozen 限制的是字段重新绑定，还是列表内容？',
          answer: '不是。frozen 只禁止给字段重新赋值，列表本身仍然可以 append。要真正不可变，使用 tuple、frozenset，或者在文档和测试中明确该字段不得修改，并在边界转换为不可变结构。',
        },
        {
          question: '什么情况下不建议用 dataclass，而应该写普通类？',
          hint: '初始化需要连接、资源或复杂逻辑时。',
          answer: '当对象需要管理连接、文件句柄、线程池，或者初始化流程需要多步校验和依赖注入时，普通类更合适。dataclass 适合以数据为中心、初始化简单的值对象。',
        },
      ],
      references: [
        { label: 'dataclasses 官方文档', url: 'https://docs.python.org/3/library/dataclasses.html' },
        { label: 'Python 教程：类', url: 'https://docs.python.org/3/tutorial/classes.html' },
      ],
    },
  },
  {
    slug: 'python-dunder-protocols',
    moduleId: 'oop',
    order: 2,
    title: '魔术方法与协议：让对象融入语言',
    summary:
      '__repr__、__eq__、__hash__、__iter__、__enter__ 等魔术方法让自定义对象获得内置类型的使用体验。学会用协议表达能力，而不是滥用运算符重载。',
    minutes: 12,
    level: '进阶',
    tags: ['dunder', '协议', 'repr', '上下文管理器'],
    objectives: [
      '实现可调试的 __repr__ 和一致的 __eq__ / __hash__',
      '让对象支持迭代、长度、上下文管理等常用协议',
      '区分 duck typing、Protocol 和继承，并避免过度重载运算符',
    ],
    context: {
      scene: '调试时打印订单只看到 `<Order object at 0x...>`；把对象放进 set 后又发现两个内容相同的订单没有被去重，排查半天才知道自定义了 __eq__ 却忘了 __hash__。',
      why: '对象能否被顺利打印、比较、遍历和清理资源，直接决定它在真实代码里好不好用。',
      where: '领域对象、资源包装器、测试断言、缓存键、集合去重、with 语句和序列化。',
      role: '魔术方法把自定义类型接入 Python 的通用协议，让调用方不需要记住特殊 API。',
    },
    plain: {
      oneLiner: '魔术方法是 Python 预留的“插座”，插上之后，你的对象就能用 len()、for、with、== 这些通用操作。',
      analogy: '普通家电各有各的开关；符合标准的插头才能插进墙上插座。协议就是这套标准。',
      misconception: '以为魔术方法越多越高级。真正重要的是实现与语义匹配的最少协议，并保持行为可预测；为了炫技重载 + 和 * 往往让代码更难懂。',
    },
    blocks: [
      {
        type: 'p',
        text: '`__repr__` 面向开发者，目标是尽量给出能重建对象的表达；`__str__` 面向用户。没有 `__str__` 时 `print` 会退回 `__repr__`。调试日志里优先用 `!r`，能看见字符串引号和对象类型。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'repr、eq 与 hash 保持一致',
          code: `from dataclasses import dataclass

@dataclass(frozen=True)
class Point:
    x: int
    y: int

# dataclass 已生成 __repr__、__eq__ 和 __hash__（frozen=True 时）
a = Point(1, 2)
b = Point(1, 2)
print(a)                 # Point(x=1, y=2)
print(a == b)            # True
print({a, b})            # {Point(x=1, y=2)}：值相同，集合去重

class ManualPoint:
    def __init__(self, x: int, y: int) -> None:
        self.x, self.y = x, y

    def __repr__(self) -> str:
        return f'ManualPoint(x={self.x!r}, y={self.y!r})'

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, ManualPoint):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)

    def __hash__(self) -> int:
        return hash((self.x, self.y))`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '定义了 __eq__ 却没有 __hash__，对象就不能进 set',
        text: 'Python 会把 `__hash__` 设为 None，除非对象被明确标记为不可变。可哈希对象参与哈希后如果内容又变了，字典和集合会找不到它。规则：可变对象不要做键；要做键就冻结。',
      },
      {
        type: 'plain',
        focus: '协议和抽象基类有什么区别？',
        text: '协议只关心“你有没有某个方法”，不要求继承关系；抽象基类可以共享实现并强制子类实现方法。静态类型检查里的 Protocol 更像一张能力清单，运行时通常不做检查。',
        terms: [
          { term: 'duck typing', meaning: '只要对象有需要的方法就能用，不关心它是什么类。' },
          { term: 'Protocol', meaning: 'typing 中的结构化类型，用方法签名描述能力，不需要显式继承。' },
          { term: '上下文管理器', meaning: '实现 __enter__ / __exit__，可用于 with 语句自动释放资源。' },
          { term: 'NotImplemented', meaning: '二元魔术方法里表示“我不支持与这个类型比较”，让 Python 尝试另一侧。' },
        ],
        example: '任何实现 read() 的对象都可以被函数当作文件使用；用 Protocol 把这个要求写进类型签名，mypy 就能检查。',
      },
      {
        type: 'h2',
        text: '迭代、长度与上下文管理',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '一个可迭代、可计数的资源包装器',
          code: `from collections.abc import Iterator
from contextlib import contextmanager

class Batch:
    def __init__(self, rows: list[dict]) -> None:
        self._rows = rows

    def __len__(self) -> int:
        return len(self._rows)

    def __iter__(self) -> Iterator[dict]:
        return iter(self._rows)

    def __getitem__(self, index: int) -> dict:
        return self._rows[index]

batch = Batch([{'id': 1}, {'id': 2}])
print(len(batch), batch[0])     # 2 {'id': 1}
for row in batch:
    print(row['id'])

@contextmanager
def temporary_setting(settings: dict, key: str, value: object):
    previous = settings.get(key, ...)
    settings[key] = value
    try:
        yield settings
    finally:
        if previous is ...:
            settings.pop(key, None)
        else:
            settings[key] = previous

settings = {'debug': False}
with temporary_setting(settings, 'debug', True):
    print(settings)             # {'debug': True}
print(settings)                 # {'debug': False}`,
        },
      },
      {
        type: 'table',
        head: ['协议', '需要实现', '常见用途'],
        rows: [
          ['可打印', '__repr__ / __str__', '日志、调试、错误信息'],
          ['可比较', '__eq__ / __lt__', '值对象、排序、测试断言'],
          ['可哈希', '__hash__', '字典键、集合元素、缓存键'],
          ['可迭代', '__iter__ / __next__', 'for 循环、推导式、流式处理'],
          ['上下文管理', '__enter__ / __exit__', '文件、锁、连接、临时状态'],
          ['可调用', '__call__', '带状态的函数、装饰器、策略对象'],
        ],
      },
      {
        type: 'list',
        items: [
          '不要为了“支持 +”而重载运算符，除非语义像数字或字符串一样自然。',
          '`__eq__` 遇到未知类型返回 `NotImplemented`，不要直接抛异常或返回 False。',
          '资源类对象优先用 `contextlib.contextmanager` 或 `ExitStack`，少写重复的 try/finally。',
          '对象的 `__repr__` 不应执行昂贵 I/O，也不应泄露密钥或完整用户隐私。',
        ],
      },
    ],
    exercise: {
      question: '一个 frozen dataclass 有两个字段 name 和 tags，其中 tags 是 list。它能安全地作为字典键吗？',
      hint: 'frozen 能阻止字段重新赋值，但能阻止 list 内容变化吗？',
      answer: '不能。frozen 只禁止重新绑定字段，tags 列表仍可 append；哈希值会随内容变化，导致字典找不到原来的键。应把 tags 存成 tuple 或 frozenset，或者不要让这个对象做键。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '缓存服务把自定义的 Query 对象当字典键。某次为了支持动态过滤，代码给对象加了一个可变列表字段，随后缓存命中率骤降，偶尔还出现 KeyError。日志里对象的 repr 又只显示内存地址，无法定位。',
      troubleshooting: [
        {
          symptom: '对象放进 set 后没有按预期去重',
          likelyCause: '只实现了 `__eq__` 没有实现 `__hash__`，或者两个对象的哈希值不一致。',
          action: '让参与相等比较的字段同时参与哈希；使用 frozen dataclass 或 tuple 作为稳定键；测试断言 `a == b` 时 `hash(a) == hash(b)`。',
        },
        {
          symptom: '字典或缓存偶尔找不到刚放进去的键',
          likelyCause: '对象作为键之后其内容被修改，哈希值变了。',
          action: '键对象必须不可变；把可变集合转换为 tuple/frozenset；不要在对象进入字典后再改参与哈希的字段。',
        },
        {
          symptom: '日志里只有 `<Order object at 0x...>`，无法定位数据',
          likelyCause: '没有实现 `__repr__`，或 `__repr__` 里只写了固定文本。',
          action: '实现包含关键字段的 repr，并注意脱敏；日志里使用 `logger.info("%r", obj)`；给 repr 写一个简单单测，防止字段改动后遗漏。',
        },
      ],
      checklist: [
        { text: '值对象的 repr 能看出关键字段', note: '不要包含密码、token 和完整身份证号。' },
        { text: 'eq 与 hash 使用同一组字段', note: 'frozen dataclass 是更安全的默认选择。' },
        { text: '资源释放走 with 或 contextmanager', note: '确保异常路径也会执行 finally。' },
      ],
      exercises: [
        {
          question: '为什么 `__eq__` 对未知类型返回 `NotImplemented` 而不是 `False`？',
          hint: 'Python 会尝试让另一侧对象处理比较。',
          answer: '返回 NotImplemented 表示当前类型不支持这次比较，Python 会尝试另一侧的 __eq__，或退回身份比较。直接返回 False 会阻止对方表达兼容语义。',
        },
        {
          question: '什么时候应该用 Protocol，而不是抽象基类？',
          hint: '你只是想描述“长得像什么”，还是想共享实现？',
          answer: '当你只关心对象是否具备某些方法，且不希望强制继承时，用 Protocol；当需要共享部分实现、强制子类实现模板方法时，用 ABC。',
        },
      ],
      references: [
        { label: 'Python 数据模型参考', url: 'https://docs.python.org/3/reference/datamodel.html' },
        { label: 'contextlib：上下文管理器工具', url: 'https://docs.python.org/3/library/contextlib.html' },
      ],
    },
  },
  {
    slug: 'python-inheritance-composition',
    moduleId: 'oop',
    order: 3,
    title: '继承、组合与接口：把变化关在边界内',
    summary:
      '继承适合表达“是一种”，组合适合表达“有一个”。用抽象基类或 Protocol 定义稳定接口，把第三方依赖、数据库和外部服务放在可替换的适配器后面。',
    minutes: 12,
    level: '进阶',
    tags: ['继承', '组合', 'ABC', '依赖倒置'],
    objectives: [
      '判断什么时候该用继承，什么时候用组合',
      '用 ABC 与 Protocol 定义可测试的接口边界',
      '理解 MRO 与 super() 的协作方式，避免脆弱的菱形继承',
    ],
    context: {
      scene: '支付模块最初只有 Stripe，代码里到处是 if provider == "stripe"。后来接入第二个支付商，所有分支都要改；测试还得真的连外网，导致 CI 又慢又偶发失败。',
      why: '业务变化不可避免，关键是让变化集中在一个适配器里，而不是扩散到每个调用点。',
      where: '支付/短信/对象存储适配器、仓储层、策略选择、插件系统、测试替身和框架扩展点。',
      role: '接口定义“系统需要什么能力”，适配器负责“某个外部实现怎么做”，业务层只依赖前者。',
    },
    plain: {
      oneLiner: '继承是“儿子继承父亲”，组合是“汽车有一个发动机”；大多数业务变化更适合换零件，而不是改族谱。',
      analogy: '插座标准是接口，不同品牌的电器是适配器；墙里的线不需要知道今天插的是哪台设备。',
      misconception: '以为代码复用就必须继承。继承会把父类的实现细节绑定进子类；组合只暴露明确的方法，更容易替换和测试。',
    },
    blocks: [
      {
        type: 'p',
        text: '继承的语义是“子类是一种父类”，并且子类要遵守父类的行为契约。只为了复用几行代码而继承，往往会在父类变化时把子类弄坏。组合把另一个对象作为属性，通过明确的方法调用协作，耦合更小。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '抽象接口 + 组合',
          code: `from abc import ABC, abstractmethod
from dataclasses import dataclass
from decimal import Decimal

class PaymentGateway(ABC):
    @abstractmethod
    def charge(self, amount: Decimal, reference: str) -> str:
        """扣款并返回支付商流水号。失败时抛 PaymentError。"""

class StripeGateway(PaymentGateway):
    def charge(self, amount: Decimal, reference: str) -> str:
        # 真实实现会调用 SDK；这里用确定性返回值便于测试
        return f'stripe-{reference}-{amount}'

class FakeGateway(PaymentGateway):
    def __init__(self) -> None:
        self.calls: list[tuple[Decimal, str]] = []

    def charge(self, amount: Decimal, reference: str) -> str:
        self.calls.append((amount, reference))
        return f'fake-{reference}'

@dataclass
class CheckoutService:
    gateway: PaymentGateway

    def checkout(self, amount: Decimal, reference: str) -> str:
        if amount <= 0:
            raise ValueError('金额必须大于 0')
        return self.gateway.charge(amount, reference)

fake = FakeGateway()
service = CheckoutService(fake)
print(service.checkout(Decimal('99.00'), 'order-1'))
print(fake.calls)`,
        },
      },
      {
        type: 'plain',
        focus: '为什么要让业务层依赖抽象，而不是直接 new Stripe？',
        text: '如果业务代码直接创建具体支付商，测试就不得不连真实网络，换供应商也要改业务代码。依赖抽象后，生产注入真实适配器，测试注入假对象，行为可控。',
        terms: [
          { term: '抽象基类 (ABC)', meaning: '不能直接实例化，要求子类实现 abstractmethod 的类。' },
          { term: 'Protocol', meaning: '结构化接口，只描述方法签名，不要求继承。' },
          { term: '依赖注入', meaning: '由外部把依赖对象传进来，而不是在内部硬编码创建。' },
          { term: 'MRO', meaning: '方法解析顺序，决定多继承时先找哪个父类。' },
        ],
        example: '测试里传 FakeGateway，生产里传 StripeGateway；CheckoutService 不需要知道两者的区别。',
      },
      {
        type: 'h2',
        text: 'super() 与多继承：只在必要时使用',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '协作式初始化',
          code: `class Base:
    def __init__(self) -> None:
        print('Base')
        super().__init__()

class LoggerMixin:
    def __init__(self) -> None:
        print('LoggerMixin')
        super().__init__()

class Service(LoggerMixin, Base):
    def __init__(self) -> None:
        print('Service')
        super().__init__()

print(Service.__mro__)
# (<class 'Service'>, <class 'LoggerMixin'>, <class 'Base'>, <class 'object'>)
Service()  # Service -> LoggerMixin -> Base

# 组合通常更直观：
class ReportService:
    def __init__(self, repo, clock) -> None:
        self.repo = repo
        self.clock = clock`,
        },
      },
      {
        type: 'table',
        head: ['关系', '推荐方式', '例子'],
        rows: [
          ['子类型是父类型的一种', '继承 + ABC/Protocol', 'CsvExporter 是一种 Exporter'],
          ['对象使用另一个对象的能力', '组合', 'OrderService 有一个 PaymentGateway'],
          ['多个实现可替换', 'Protocol 或 ABC + 依赖注入', '生产/测试/降级网关'],
          ['只复用工具函数', '普通函数或模块', '格式化、校验、重试'],
          ['横切能力（日志、计时）', '装饰器或中间件', 'retry、timing'],
        ],
      },
      {
        type: 'callout',
        tone: 'tip',
        title: '优先面向接口写业务，面向实现写适配器',
        text: '业务层只依赖 `PaymentGateway`、`UserRepository` 这类窄接口；适配器层负责 SDK、SQL 和 HTTP。接口越窄，替换和测试越容易。',
      },
      {
        type: 'list',
        items: [
          '不要在子类里偷偷改变父类方法的语义；子类型必须能替代父类型使用。',
          '多继承只用于明确的 mixin 组合，并确保每一层都调用 super()。',
          '用 `isinstance(x, Protocol)` 做运行时检查需要 `@runtime_checkable`，但优先让类型检查器在开发期发现问题。',
          '接口不要暴露数据库连接、SDK 响应对象等实现细节，否则抽象形同虚设。',
        ],
      },
    ],
    exercise: {
      question: '一个 `ReportService` 需要在生产写 S3、测试写内存。你会怎样设计依赖关系？',
      hint: '业务需要的是“保存报表”这个能力，还是“S3 客户端”？',
      answer: '定义窄接口 `ReportStore.save(name, data)`，生产实现 S3ReportStore，测试实现 InMemoryReportStore；ReportService 通过构造函数接收 ReportStore。这样业务层不依赖 S3 SDK，测试也不需要网络。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '团队为一个“导出器”设计了五层继承：BaseExporter → CsvExporter → EncryptedCsvExporter → CompressedEncryptedCsvExporter。新增 Excel 导出时无法复用，最后复制粘贴出第二套代码，两个版本的分隔符和编码规则逐渐不一致。',
      troubleshooting: [
        {
          symptom: '新增一个供应商实现要改很多业务分支',
          likelyCause: '业务层直接判断具体类型，而不是依赖统一接口。',
          action: '抽出窄接口，把每个供应商封装成适配器；用工厂或依赖注入选择实现；业务代码只调用接口方法。',
        },
        {
          symptom: '修改父类后子类行为异常',
          likelyCause: '子类依赖了父类的实现细节，或重写方法时没有遵守契约。',
          action: '让父类只保留稳定契约；优先组合；为接口写契约测试，所有实现共用同一组行为测试。',
        },
        {
          symptom: '测试必须连真实外部服务，偶发失败',
          likelyCause: '业务对象在内部直接创建了具体客户端，没有注入点。',
          action: '通过构造函数注入接口；测试使用内存实现或 stub；把真实适配器的集成测试单独标记，不放进每个单元测试。',
        },
      ],
      checklist: [
        { text: '业务层不导入具体 SDK', note: '检查 service 模块的 import，只允许抽象接口和标准库。' },
        { text: '接口方法足够窄', note: '不要暴露整个 ORM 或 HTTP 客户端，只暴露业务需要的操作。' },
        { text: '所有实现通过同一组契约测试', note: '内存实现和真实实现行为一致，测试才有意义。' },
      ],
      exercises: [
        {
          question: '为什么“为了复用代码”而继承往往会导致问题？',
          hint: '复用实现和表达类型关系是两件事。',
          answer: '继承会把子类和父类的实现细节绑定在一起，父类内部变化可能破坏子类；同时子类被迫继承不需要的方法。复用代码更适合用组合、函数或 mixin。',
        },
        {
          question: '一个接口有 12 个方法，但业务只用到 2 个，这说明什么？',
          hint: '想想接口隔离原则：调用方不该被迫依赖用不到的方法。',
          answer: '接口太宽，调用方被迫依赖不需要的能力，测试替身也要实现大量空方法。应拆成多个窄接口，按调用方需要组合。',
        },
      ],
      references: [
        { label: 'abc：抽象基类', url: 'https://docs.python.org/3/library/abc.html' },
        { label: 'typing.Protocol', url: 'https://docs.python.org/3/library/typing.html#typing.Protocol' },
      ],
    },
  },
]
