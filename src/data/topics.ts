import type { Topic, TopicCategory } from '@/types/content'

/**
 * 工程专题库。
 *
 * 课程解决“这个知识点是什么”，专题解决“把一组知识放进生产现场之后，
 * 怎么判断做得够不够好”。每个专题都包含：典型场景、分节做法、验收标准、
 * 可勾选动作、常见误区和延伸阅读。
 */
export const topicCategories: TopicCategory[] = ['语言内功', '并发', '工程化', '数据', 'Web', '交付']

export const engineeringTopics: Topic[] = [
  {
    slug: 'python-object-model',
    order: 1,
    category: '语言内功',
    title: 'Python 对象模型：可变性、身份与协议',
    subtitle: '用名字绑定、魔术方法和不变量，把“诡异 Bug”变成可推理的规则',
    level: '进阶',
    minutes: 24,
    summary:
      'Python 里的变量是贴在对象上的名字，参数传递的是对象引用，魔术方法决定对象如何参与语言运算。把这套对象模型想清楚，可变默认参数、浅拷贝、is 与 ==、上下文管理器这些问题就不再是需要背的规则，而是同一条规则的自然推论。',
    scenario:
      '支付服务把账户配置缓存成字典并在请求间共享。某次测试为了“方便”直接往字典里写入了测试汇率，后续用例和线上新用户都读到了这笔脏数据，表现为“新用户看到上一个用户的配置”。代码里没有一行显式赋值给配置变量，问题出在大家都以为传进来的是副本。',
    outcomes: [
      '解释名字绑定、对象身份与可变性之间的关系，区分 is 与 == 的适用场景',
      '判断浅拷贝与深拷贝的边界，为默认参数和函数入参选择正确的复制策略',
      '用 __iter__、__len__、__enter__ 等协议让自定义对象自然融入 Python',
      '用 frozen dataclass 与 __post_init__ 守住值对象不变量，并理解对哈希的影响',
      '用上下文管理器保证文件、锁和事务在异常路径上也被正确释放',
    ],
    sections: [
      {
        id: 'binding-mutability',
        title: '名字绑定、可变与不可变',
        why: '把变量当成装数据的盒子，就会以为 a = b 复制了数据；实际只是给同一个对象多贴了一张名字标签。对列表、字典、集合这些可变对象，通过任何一个名字修改都会影响另一个。',
        how: [
          '赋值永远只绑定名字，不复制对象；函数参数也是绑定，调用方和函数体内的名字指向同一个对象。',
          '不可变对象（int、str、tuple、frozenset）无法原地修改，+= 或重新赋值只会绑定新对象，看起来安全。',
          '需要独立副本时明确选择：list(x)、dict(x)、x[:] 或 copy.copy() 只做浅拷贝；嵌套结构要 copy.deepcopy() 或手写构造式逐层复制。',
          '函数如果不打算修改入参，在入口复制一份，或在文档与类型上明确“会原地修改”，不要含糊。',
        ],
        accept:
          '能给出一段共享可变对象的代码，指出两个名字何时指向同一对象；新增函数要么不修改入参并有测试断言原对象不变，要么在名字和文档里写明会原地修改。',
        code: {
          lang: 'python',
          title: '浅拷贝只复制外层容器',
          code: `import copy

config = {"limits": {"daily": 100}}
alias = config
shallow = config.copy()
deep = copy.deepcopy(config)

config["limits"]["daily"] = 999

print(alias["limits"]["daily"])    # 999：同一个字典
print(shallow["limits"]["daily"])  # 999：内层仍然是共享的
print(deep["limits"]["daily"])     # 100：完全隔离`,
        },
      },
      {
        id: 'identity-equality',
        title: '身份、相等与哈希',
        why: 'is 比较的是两个名字是否指向同一个对象，== 比较的是值是否相等。混用两者会产生“测试时对、线上偶尔错”的难查问题，常见于 None、bool/int 和字符串驻留。',
        how: [
          '值比较一律用 ==；只有和 None、True、False 或自定义哨兵对象比较时才用 is。',
          '自定义类默认按身份比较；用 @dataclass 会自动生成 __eq__，frozen=True 时同时生成 __hash__，才能放进 set 或做字典键。',
          '一旦自定义 __eq__ 而没有定义 __hash__，Python 会把 __hash__ 设为 None，对象不可哈希——这是有意的保护。',
          '注意 True == 1、False == 0 为真且哈希相同，字典里按 bool 判断分支时不要用数值键混用。',
        ],
        accept:
          '代码库搜索 is 只出现在 None/bool/哨兵比较中；放进集合或作为字典键的值对象都是不可变的，并有相等即同哈希的测试。',
        code: {
          lang: 'python',
          title: '值对象：相等与哈希成对出现',
          code: `from dataclasses import dataclass

@dataclass(frozen=True)
class Point:
    x: int
    y: int

a = Point(1, 2)
b = Point(1, 2)
print(a == b, a is b)          # True False
print(len({a, b}))             # 1：相等且同哈希
print({a: "origin"}[b])        # origin`,
        },
      },
      {
        id: 'data-invariants',
        title: '用 dataclass 与校验守住不变量',
        why: '金额、货币、页码这些值一旦构造出来就不应该再被改；如果构造时也不校验，负数金额或空货币就会流进领域层，最后在每个使用点重复 if 判断。',
        how: [
          '值对象优先用 @dataclass(frozen=True)；需要规范化或校验时在 __post_init__ 里检查，并用 object.__setattr__ 写入规范化后的值。',
          '金额用 Decimal 或整数“分”，在构造时拒绝 float、NaN 和负值；不要把校验散落在业务函数里。',
          '校验失败抛 ValueError 并写清哪个字段、期望是什么；不要静默修正成另一个值。',
          '如果对象需要在原地更新，就返回新实例（替换），而不是把 frozen 打开变成可变对象。',
        ],
        accept:
          '关键值对象无法被重新赋值；非法值在构造阶段就抛错，并有参数化测试覆盖负数、空值、错误类型和边界值。',
        code: {
          lang: 'python',
          title: '构造即合法',
          code: `from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

@dataclass(frozen=True)
class Money:
    amount: Decimal
    currency: str

    def __post_init__(self):
        if not isinstance(self.amount, Decimal):
            raise TypeError("amount must be Decimal")
        if not self.amount.is_finite() or self.amount <= 0:
            raise ValueError("amount must be positive")
        currency = self.currency.strip().upper()
        if len(currency) != 3 or not currency.isalpha():
            raise ValueError("currency must be 3 letters")
        object.__setattr__(self, "currency", currency)

    def __add__(self, other: "Money") -> "Money":
        if self.currency != other.currency:
            raise ValueError("currency mismatch")
        return Money(self.amount + other.amount, self.currency)`,
        },
      },
      {
        id: 'protocols',
        title: '魔术方法就是协议',
        why: 'Python 的多态不靠继承某个基类，而靠实现同一组协议方法：可迭代、可计数、可比较、可作为上下文管理器。理解这一点，就能让自定义对象像内置对象一样被 for、with、len 使用。',
        how: [
          '只为真正需要的协议实现方法：可迭代实现 __iter__，可能要多次遍历时返回新的迭代器；容器按需实现 __len__、__getitem__、__contains__。',
          '上下文管理器实现 __enter__ / __exit__，在 __exit__ 里释放资源；不要吞掉异常，除非有明确理由并记录日志。',
          '__repr__ 给开发者看，尽量包含能重建对象的关键字段；不要在 __repr__ 里访问网络或数据库。',
          '不要为了“语法糖”堆叠魔术方法；一个类里出现十几个 dunder 时，先问它是否承担了太多职责。',
        ],
        accept:
          '自定义容器可以直接用于 for、len、in；所有上下文管理器在异常路径下也释放资源，并有测试让 with 块主动抛异常验证。',
        code: {
          lang: 'python',
          title: '一个最小可迭代批次',
          code: `class Batch:
    def __init__(self, items):
        self._items = tuple(items)

    def __len__(self):
        return len(self._items)

    def __iter__(self):
        return iter(self._items)

    def __repr__(self):
        return f"Batch({list(self._items)!r})"

batch = Batch([1, 2, 3])
print(len(batch), list(batch), 2 in batch)
for item in batch:
    print(item)`,
        },
      },
      {
        id: 'resource-lifecycle',
        title: '异常路径上的资源释放',
        why: '手写 open() 和 try/finally 容易漏掉分支；数据库事务在异常时若只回滚一半，就会留下半截写入。资源释放逻辑必须在正常返回、业务异常和取消三种路径上都成立。',
        how: [
          '优先使用 with 语句管理文件、锁、数据库事务和临时目录；标准库的 contextlib.contextmanager 可以把“进入-产出-清理”写成生成器。',
          '清理逻辑放在 finally 或 __exit__ 中，并保证清理本身抛出的异常不会掩盖原始异常。',
          '数据库事务的上下文管理器在异常时回滚、正常退出时提交，提交失败也要回滚并向上抛出。',
          '需要返回资源对象给调用方时，让调用方负责 with，而不是在函数内部关闭后返回一个已失效的句柄。',
        ],
        accept:
          '搜索手写的 acquire/release 成对调用，确认都有 with 或 try/finally 包裹；新增的资源封装有正常路径与异常路径两类测试。',
        code: {
          lang: 'python',
          title: '用 contextmanager 封装事务',
          code: `from contextlib import contextmanager

@contextmanager
def transaction(conn):
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
    except BaseException:
        conn.rollback()
        raise
    else:
        conn.commit()

with transaction(conn) as tx:
    tx.execute("UPDATE accounts SET balance = balance - ? WHERE id = ?", (100, 1))
    tx.execute("UPDATE accounts SET balance = balance + ? WHERE id = ?", (100, 2))`,
        },
      },
    ],
    checklist: [
      {
        title: '默认参数全部不可变',
        detail: '函数定义里没有 []、{}、set() 这类默认值；需要累积时用 None 哨兵并在函数体内新建对象。',
      },
      {
        title: '入参复制策略明确',
        detail: '不修改调用方数据的函数在入口复制可变参数，嵌套结构使用 deepcopy 或逐层构造。',
      },
      {
        title: 'is 只用于 None / bool / 哨兵',
        detail: '值比较统一用 ==；代码审查里能把误用 is 比较数字或字符串的地方全部改掉。',
      },
      {
        title: '值对象不可变且构造即校验',
        detail: '金额、ID、分页参数等值对象使用 frozen dataclass 并在 __post_init__ 中拒绝非法值。',
      },
      {
        title: '资源释放覆盖异常路径',
        detail: '文件、锁、事务、临时目录都通过 with 或 contextmanager 释放，并有异常路径测试。',
      },
    ],
    pitfalls: [
      '把可变对象（列表、字典、集合）直接写成函数默认参数，多次调用之间共享同一份数据。',
      '以为 dict.copy() 或切片能隔离嵌套结构，结果内层列表或字典仍然被两个对象共享。',
      '用 is 比较整数或字符串，在小整数驻留时测试通过，换个大数或运行环境就失败。',
      '给 dataclass 写了自定义 __eq__ 却忘了处理哈希，或者把可变对象放进 set 后原地修改。',
      '在 __del__ 里做关键清理或依赖它提交事务，解释器退出顺序不可控，应该用 with 显式管理。',
    ],
    references: [
      { label: 'Python Data Model', url: 'https://docs.python.org/3/reference/datamodel.html' },
      { label: 'copy — 浅拷贝与深拷贝', url: 'https://docs.python.org/3/library/copy.html' },
      { label: 'dataclasses 文档', url: 'https://docs.python.org/3/library/dataclasses.html' },
      { label: 'contextlib 文档', url: 'https://docs.python.org/3/library/contextlib.html' },
    ],
    relatedLessons: [
      'python-values-types',
      'python-lists-tuples',
      'python-classes-dataclasses',
      'python-dunder-protocols',
    ],
  },
  {
    slug: 'python-typing-runtime',
    order: 2,
    category: '工程化',
    title: '类型注解与运行时边界：让 mypy 和 Pydantic 各司其职',
    subtitle: '注解负责开发期约束，边界解析负责运行时真相',
    level: '进阶',
    minutes: 22,
    summary:
      'Python 的类型注解不会在运行时自动生效，它的价值在于让 mypy / pyright 在合并代码之前拦住整类错误；而来自 HTTP、环境变量、消息队列和第三方接口的数据必须经过运行时解析。把两者放在正确的位置，既不会出现“写了类型就以为安全”，也不会在每个函数里重复校验。',
    scenario:
      '接口文档写着 amount_cents: int，客户端发来字符串 "100" 或布尔值 true，服务端因为“函数签名有类型”而放心地写进数据库，直到对账时才发现流水里混进了浮点数和字符串金额。注解没有失效，它只是从来不在运行时执行。',
    outcomes: [
      '区分静态类型检查与运行时校验的职责，不在业务层重复做边界校验',
      '用 mypy 或 pyright 的严格配置与渐进迁移策略，把 Any 挡在领域层之外',
      '在 HTTP、环境变量、第三方响应边界使用 Pydantic v2 或等价解析库，失败时给出字段级错误',
      '用 NewType、Literal、Enum 和 frozen dataclass 表达领域不变量，减少原始类型泛滥',
      '把 lint、类型检查和契约测试一起放进 CI 门禁，并跟踪 Any 数量基线',
    ],
    sections: [
      {
        id: 'static-typing',
        title: '静态类型检查：给开发期用的安全网',
        why: '没有类型检查，注解只是注释；开启严格模式后，None 解引用、参数拼错、返回值不匹配会在提交前暴露，而不是等线上日志报 AttributeError。',
        how: [
          '在 pyproject.toml 配置 mypy 或 pyright，新项目直接开启 strict；老项目按目录逐步收紧，先锁住新代码。',
          '公共函数和领域对象写完整注解；第三方库没有类型信息时用 types-* 存根包，确实没有就集中写最小 Protocol 并隔离在一个模块里。',
          '用 Protocol 描述“只需要这些方法”的接口，而不是为了类型去强迫所有实现继承同一个基类。',
          '把类型检查放进 CI，与测试同级；不要依赖某个人记得在本地运行。',
        ],
        accept:
          'CI 中 mypy 或 pyright 失败会阻止合并；领域层没有显式的 Any；新增公共函数都有参数和返回值注解。',
      },
      {
        id: 'runtime-boundary',
        title: '运行时解析：真相只在边界确认',
        why: '类型注解在运行时不存在，JSON、环境变量、表单和第三方响应都不会自动符合它。只写类型不写运行时校验，等于把最危险的数据直接放进了最信任的领域层。',
        how: [
          '在 HTTP 请求体、查询参数、环境变量、队列消息和外部 API 响应这些边界使用 Pydantic v2 等解析库，解析成功后才构造领域对象。',
          '写入接口的请求模型使用 extra="forbid" 暴露字段拼写错误；金额等敏感数字字段使用 strict 约束，拒绝 "100"、100.0 和 true。',
          '解析失败时只返回字段路径和可读原因，不回显内部堆栈或数据库结构；把 422 或启动失败做成统一格式。',
          '优先 schema-first：先定义运行时模型，再从模型推导类型，避免类型注解和校验规则各维护一份。',
        ],
        accept:
          '传入多余字段、缺失字段或错误类型时，接口返回明确的 4xx 并指出字段；缺少必需环境变量时应用在启动阶段就失败。',
        code: {
          lang: 'python',
          title: '在边界解析，而不是到处判断',
          code: `from pydantic import BaseModel, ConfigDict, Field

class TransferCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    from_account_id: int = Field(gt=0)
    to_account_id: int = Field(gt=0)
    amount_cents: int = Field(gt=0, strict=True)
    description: str = Field(default="", max_length=120)

payload = TransferCreate.model_validate_json(
    '{"from_account_id": 1, "to_account_id": 2, "amount_cents": 2500}'
)
print(payload.amount_cents)  # 2500`,
        },
      },
      {
        id: 'domain-types',
        title: '用类型表达不变量',
        why: '用 str、int 和 bool 拼出来的接口，很容易出现“订单已取消却有完成时间”“账户 ID 和用户 ID 互相传错”这类问题。类型系统可以帮你排除其中一部分，而且不需要运行时开销。',
        how: [
          '状态用 Literal 或 Enum 表示，配合 match 的穷尽检查；新增状态时所有分支都会被提醒。',
          '给语义不同的字符串起名字：NewType("AccountId", str) 或 frozen dataclass 包装，避免把用户 ID 当账户 ID 传。',
          '把“已校验”“已解析”体现在类型里：边界函数返回领域模型，内部函数只接收领域模型。',
          '不要为了类型而类型：复杂的泛型体操如果团队读不懂，维护成本会高于收益。',
        ],
        accept:
          '状态字段不再是任意字符串；关键 ID 不会和普通字符串混用；新增一个状态后编译器会指出所有未处理分支。',
        code: {
          lang: 'python',
          title: 'NewType 让 ID 不再混用',
          code: `from typing import Literal, NewType

AccountId = NewType("AccountId", int)
UserId = NewType("UserId", int)
TransferStatus = Literal["pending", "posted", "failed"]

def post_transfer(account_id: AccountId, status: TransferStatus) -> None:
    match status:
        case "pending":
            ...
        case "posted":
            ...
        case "failed":
            ...
        case _:
            raise AssertionError(f"unexpected status: {status}")`,
        },
      },
      {
        id: 'ci-guardrails',
        title: '渐进迁移与 CI 门禁',
        why: '一次性给老项目补全类型通常会被业务需求打断，最后留下半套规则；没有门禁，新代码又会慢慢退回 Any 和未注解函数。',
        how: [
          '先在新模块和领域层启用严格检查，记录 Any 与 type: ignore 的数量，按周只降不升。',
          '每个 type: ignore 必须写明原因或错误码；能用 cast 的地方优先改成显式解析或类型收窄。',
          '把 ruff、mypy/pyright、pytest 与构建放在同一条 CI 流水线：lint 不过不检查类型，类型不过不跑发布。',
          '用契约测试固定请求和响应结构，模型字段变更时同时更新文档与测试。',
        ],
        accept:
          '合并请求必须通过 lint、类型检查和测试；Any 数量有基线且不会上升；公开模型字段变更有对应测试。',
      },
    ],
    checklist: [
      {
        title: '领域层没有 Any',
        detail: 'mypy/pyright 严格检查通过；必要的类型忽略只存在于适配器文件并写明原因。',
      },
      {
        title: '所有外部输入先解析',
        detail: 'HTTP、环境变量、队列消息和第三方响应都经过 Pydantic 等运行时模型，解析失败明确报错。',
      },
      {
        title: '写接口拒绝多余字段',
        detail: '请求模型开启 extra="forbid"，金额、数量等关键数字拒绝宽松字符串转换。',
      },
      {
        title: '状态与 ID 有专门类型',
        detail: '状态使用 Literal 或 Enum，关键 ID 使用 NewType 或值对象，不直接传裸字符串。',
      },
      {
        title: 'CI 守住类型与契约',
        detail: 'lint、类型检查、pytest 失败都会阻止合并；Any 数量与类型忽略都有基线。',
      },
    ],
    pitfalls: [
      '以为写了类型注解，运行时就会拒绝错误参数；Python 不会自动校验或转换。',
      '用 Any 或 type: ignore 让检查通过，结果只是把错误推迟到线上。',
      '类型注解和 Pydantic 模型各维护一份，字段改名时只改了一边。',
      '在领域层里到处写 isinstance 防御式判断，边界已经解析过却仍然不信任类型。',
      '把所有字段都设成宽松模式，字符串数字和布尔值悄悄变成了整数。',
    ],
    references: [
      { label: 'typing 文档', url: 'https://docs.python.org/3/library/typing.html' },
      { label: 'Pydantic v2 文档', url: 'https://docs.pydantic.dev/latest/' },
      { label: 'mypy 文档', url: 'https://mypy.readthedocs.io/' },
      { label: 'Ruff 文档', url: 'https://docs.astral.sh/ruff/' },
    ],
    relatedLessons: ['python-typing-validation', 'python-fastapi-contracts', 'python-modules-env'],
  },
  {
    slug: 'python-concurrency-model',
    order: 3,
    category: '并发',
    title: '并发选型：GIL、线程、进程与 asyncio',
    subtitle: '先判断瓶颈是等待还是计算，再选并发模型，而不是先写 asyncio 再说',
    level: '进阶',
    minutes: 26,
    summary:
      'Python 的并发工具很多：线程、进程、asyncio、信号量、队列。真正需要先回答的是两个问题——任务在等 I/O 还是在算 CPU，以及共享状态是否可变。选错模型，压测时要么 QPS 上不去，要么 CPU 跑满却都在抢同一把锁。',
    scenario:
      '一个 FastAPI 接口在协程里直接调用 requests.get() 和 time.sleep()，本地测一个请求 200ms 看起来没问题；压测 50 并发时 QPS 只有个位数，事件循环被一个又一个阻塞调用串行卡住，连健康检查都开始超时。',
    outcomes: [
      '能解释 GIL 保护什么、不保护什么，以及为什么有了 GIL 仍然需要锁',
      '能按 I/O 密集与 CPU 密集选择 asyncio、线程池或进程池，并估算并发上限',
      '能识别协程里的阻塞调用，用 asyncio.to_thread 或进程池把它移出事件循环',
      '能正确处理取消、超时和 TaskGroup 的结构化并发，不在 finally 里吞掉 CancelledError',
      '能用 Semaphore、有界队列和连接池给并发加上限，避免把下游一起打垮',
    ],
    sections: [
      {
        id: 'gil-reality',
        title: 'GIL 的真面目',
        why: '很多人把 GIL 当成“Python 不能并发”的同义词，或者相反，以为有 GIL 就不用加锁。两种理解都会导致错误选型或数据竞争。',
        how: [
          'CPython 的全局解释器锁保证同一时刻只有一个线程执行 Python 字节码，I/O 等待时会释放，所以线程适合 I/O 密集任务。',
          'GIL 不保证业务操作的原子性：读-改-写（如 balance -= amount）在字节码之间都可能切换线程，共享可变状态仍然需要 Lock 或干脆不共享。',
          'CPU 密集任务用多线程通常不会更快，应该用 ProcessPoolExecutor 或把热点计算交给 C/Rust 扩展；注意进程间数据传输的序列化成本。',
          '自由线程（free-threaded）构建仍在演进，不要把“未来没有 GIL”当作现在可以忽略同步的理由。',
        ],
        accept:
          '团队能画出一次请求里哪些步骤在等 I/O、哪些在算 CPU；共享可变状态都有锁或改成消息传递，并有并发测试验证结果。',
      },
      {
        id: 'workload-choice',
        title: '按瓶颈选模型',
        why: '并发模型没有绝对优劣，只有匹配不匹配。I/O 密集任务用进程池是浪费内存，CPU 密集任务用 asyncio 只会把事件循环卡死。',
        how: [
          '大量网络等待、连接数高：优先 asyncio + 异步客户端（httpx、asyncpg 等）；已有同步 SDK 时放进 asyncio.to_thread。',
          '少量阻塞调用或 CPU 中等：线程池简单直接，但池大小要有上限，并给每次外部调用设超时。',
          '纯 CPU 计算、数据处理、加密压缩：用进程池，按 os.cpu_count() 设置 worker 数，避免超卖。',
          '无论哪种模型，并发数都要受控：信号量、池大小、队列长度都是背压手段，不是可选项。',
        ],
        accept:
          '每类任务都有明确选型理由并写在文档里；压测时 CPU、内存和下游连接数都在预期范围内，没有无限增长的协程或线程。',
      },
      {
        id: 'event-loop-rules',
        title: '事件循环的三条纪律',
        why: 'asyncio 是协作式调度：只有遇到 await 才会切换。一个忘了 await 的阻塞调用会让整个循环停摆，所有并发请求一起排队。',
        how: [
          '协程里只调用异步版本的库：用 httpx.AsyncClient 而不是 requests，用 asyncio.sleep 而不是 time.sleep。',
          '不得不调用同步阻塞函数时，用 await asyncio.to_thread(func, *args) 或 loop.run_in_executor 放进线程池，不要在事件循环线程里直接跑。',
          '重 CPU 的解析、压缩、签名计算交给进程池或专门的 worker，协程只负责编排 I/O。',
          '用事件循环调试模式或慢回调日志（slow callback duration）在开发期发现阻塞调用。',
        ],
        accept:
          '协程代码里搜索不到 requests、time.sleep、同步文件大读写；压测时健康检查延迟保持稳定，慢回调告警没有出现。',
        code: {
          lang: 'python',
          title: '把阻塞调用移出事件循环',
          code: `import asyncio
import time

def blocking_hash(data: bytes) -> str:
    time.sleep(0.2)  # 模拟同步阻塞
    return str(len(data))

async def handle(data: bytes) -> str:
    # 不要直接 blocking_hash(data)：事件循环会被卡住 0.2 秒
    return await asyncio.to_thread(blocking_hash, data)

async def main() -> None:
    results = await asyncio.gather(*(handle(b"x" * i) for i in range(1, 6)))
    print(results)`,
        },
      },
      {
        id: 'cancellation-timeouts',
        title: '取消、超时与结构化并发',
        why: '外部服务变慢时，如果没有超时和取消，请求会一直挂着并占住连接和内存；而随意 create_task 的后台协程在异常发生时无人知晓，停机时也收不回来。',
        how: [
          '每次网络调用、数据库查询和子任务都设超时：单个调用用客户端超时或 asyncio.timeout，整批任务用总的截止时间。',
          '用 asyncio.TaskGroup 管理一组相关任务：任一任务失败会取消其余任务，异常通过 ExceptionGroup 统一处理。',
          '不要吞掉 asyncio.CancelledError（它是 BaseException），在 finally 里做清理后重新抛出，除非确实要阻止取消。',
          '避免“发射后不管”的 create_task：要么保存任务引用并在停机时取消等待，要么交给有界的队列和 worker 管理。',
        ],
        accept:
          '代码中每个外部调用都有超时；后台任务有明确的所有者和关闭流程；测试里能验证超时触发取消、资源得到释放。',
        code: {
          lang: 'python',
          title: 'TaskGroup 一损俱损',
          code: `import asyncio

async def fetch(name: str, delay: float) -> str:
    await asyncio.sleep(delay)
    if name == "bad":
        raise RuntimeError(f"{name} failed")
    return name

async def main() -> None:
    try:
        async with asyncio.TaskGroup() as tg:
            tasks = [
                tg.create_task(fetch("fast", 0.1)),
                tg.create_task(fetch("bad", 0.2)),
                tg.create_task(fetch("slow", 5.0)),
            ]
    except* RuntimeError as group:
        print("failed:", [str(err) for err in group.exceptions])
    # fast 可能完成；bad 失败后 slow 会被取消，不会白等 5 秒

asyncio.run(main())`,
        },
      },
      {
        id: 'bounded-concurrency',
        title: '有界并发与背压',
        why: '并发不是越大越好。没有上限的 gather 或 create_task 会在下游变慢时瞬间堆积数千个等待中的任务，把连接池、内存和下游服务一起拖垮。',
        how: [
          '用 asyncio.Semaphore 限制同时访问某个下游的协程数量，大小按下游容量和压测结果设定。',
          '生产-消费场景使用有界 asyncio.Queue：队列满时生产者 await put 自然减速，或按业务选择丢弃最旧数据并计数。',
          '设置连接池上限与获取连接超时，避免请求在池上无限等待；监控队列深度和等待时间。',
          '压测时逐步提高并发直到延迟或错误率明显上升，把那个拐点作为并发上限，而不是凭感觉写 1000。',
        ],
        accept:
          '每个外部依赖都有并发上限配置；压测时队列长度和连接等待时间可观测，下游过载时本服务能稳定降级而不是雪崩。',
        code: {
          lang: 'python',
          title: 'Semaphore 限制下游并发',
          code: `import asyncio

async def limited_fetch(client, url: str, sem: asyncio.Semaphore) -> bytes:
    async with sem:
        response = await client.get(url, timeout=2.0)
        response.raise_for_status()
        return response.content

async def fetch_all(client, urls: list[str], limit: int = 8) -> list[bytes]:
    sem = asyncio.Semaphore(limit)
    tasks = [limited_fetch(client, url, sem) for url in urls]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    return [item for item in results if isinstance(item, bytes)]`,
        },
      },
    ],
    checklist: [
      {
        title: '协程里没有阻塞调用',
        detail: '代码扫描确认协程路径不使用 requests、time.sleep 或同步大文件读写；不得已时走 asyncio.to_thread 或进程池。',
      },
      {
        title: '共享可变状态有保护',
        detail: '多线程访问的计数器、字典、缓存使用 Lock 或换成线程安全结构，并有并发测试验证。',
      },
      {
        title: '外部调用全部有超时',
        detail: 'HTTP、数据库、队列调用都设置连接与读取超时，整批任务有总截止时间。',
      },
      {
        title: '后台任务有所有者和关闭流程',
        detail: '没有裸 asyncio.create_task；后台协程保存在集合里，停机时取消并 await 到结束。',
      },
      {
        title: '并发有上限与监控',
        detail: '信号量、连接池、队列长度都有上限；压测记录拐点，并能看到队列深度和等待时间。',
      },
    ],
    pitfalls: [
      '在 async def 里调用 requests.get 或 time.sleep，事件循环被阻塞而没有任何报错。',
      '以为有 GIL 就不用锁，结果多个线程同时做 read-modify-write 造成计数丢失。',
      '用 asyncio.gather 无上限地发几千个请求，把下游和本机连接池一起打满。',
      '在 except Exception 里把 CancelledError 当作普通错误吞掉，超时后任务还在后台运行。',
      'CPU 密集任务直接塞进协程或线程池，CPU 跑满但吞吐没有提升。',
      'create_task 之后不保存引用、不等待、不处理异常，任务被垃圾回收或异常静默丢失。',
    ],
    references: [
      { label: 'asyncio 文档', url: 'https://docs.python.org/3/library/asyncio.html' },
      { label: 'asyncio 任务与 TaskGroup', url: 'https://docs.python.org/3/library/asyncio-task.html' },
      { label: 'concurrent.futures 文档', url: 'https://docs.python.org/3/library/concurrent.futures.html' },
      { label: 'subprocess / multiprocessing 文档', url: 'https://docs.python.org/3/library/multiprocessing.html' },
    ],
    relatedLessons: ['python-threads-processes', 'python-asyncio-basics', 'python-async-patterns'],
  },
  {
    slug: 'python-async-resilience',
    order: 4,
    category: '并发',
    title: 'asyncio 韧性：超时、取消、重试与背压',
    subtitle: '外部依赖一定会慢、会挂、会返回半截数据，韧性要写进代码而不是靠运气',
    level: '实战',
    minutes: 24,
    summary:
      '异步代码能同时发出很多请求，也能同时放大故障：下游慢 2 秒，重试三次再乘上并发，很快就把对方和自己一起拖垮。韧性不是加一个 try/except，而是把超时预算、取消传播、幂等前提、指数退避和背压一起设计进调用链。',
    scenario:
      '一个聚合接口并发调用三个下游，其中一个超时后请求一直挂到网关 60 秒超时，客户端重试又触发了三份重复写入；排查时发现重试没有退避、没有上限，也没有区分“可重试的超时”与“不可重试的 422”。',
    outcomes: [
      '为每个外部调用设置单次超时与整批任务的总截止时间，避免无限等待',
      '用 TaskGroup 管理相关并发任务，正确传播取消并释放连接和临时资源',
      '只对可重试错误做带上限、抖动和总预算的指数退避，且仅在操作幂等时重试',
      '用幂等键与去重表把“至少一次”投递变成“至多一次生效”',
      '用有界队列、信号量与丢弃策略实现背压，并监控队列深度与降级次数',
    ],
    sections: [
      {
        id: 'timeout-budget',
        title: '超时要有预算',
        why: '没有超时的等待会把线程、连接和内存一直占住；只有单次超时没有总预算，重试叠加后总耗时仍然可能超过网关限制，用户早已离开而服务还在算。',
        how: [
          '每个外部调用都传超时：HTTP 客户端设置连接、读取和总超时，数据库设置语句超时，asyncio 用 asyncio.timeout 包住一段操作。',
          '请求入口先确定总预算（例如 3 秒），下游超时按剩余预算递减；预算耗尽直接返回 504 或降级结果，不启动新的重试。',
          '超时后不要假设下游没有执行：写操作可能已经在对方成功，只是响应没回来，所以重试必须配合幂等。',
          '把超时次数与耗时做成指标，区分“下游慢”与“下游不可达”。',
        ],
        accept:
          '每个外部调用都有明确超时与总预算；测试中下游延迟超过预算时请求在预期时间内返回，且没有遗留未完成的任务。',
        code: {
          lang: 'python',
          title: '用 asyncio.timeout 控制整段操作',
          code: `import asyncio

async def call_llm(client, prompt: str) -> str:
    try:
        async with asyncio.timeout(2.5):
            response = await client.post("/generate", json={"prompt": prompt})
            response.raise_for_status()
            return response.json()["text"]
    except TimeoutError as exc:
        raise RuntimeError("llm timeout") from exc`,
        },
      },
      {
        id: 'cancellation',
        title: '取消要干净地传播',
        why: 'asyncio 的取消是通过在挂起点抛出 CancelledError 实现的。如果被 except Exception 吞掉，或者清理代码没有放在 finally 里，连接和锁就可能泄漏，任务也停不下来。',
        how: [
          '只捕获你真正能处理的异常；CancelledError 继承自 BaseException，不要用宽泛的 except 吞掉它。',
          '在 finally 里释放资源（关闭文件、归还连接、释放锁）；清理过程中的异常不要覆盖原始异常。',
          '使用 TaskGroup 让相关任务共进退；需要等到清理完成再退出时，用 asyncio.shield 保护关键清理，但要清楚 shield 不阻止外层等待被取消。',
          '不要在 finally 里再做没有超时的远程调用，取消路径上的清理必须是快速且本地的。',
        ],
        accept:
          '超时或上游取消时，子任务全部结束、连接归还、临时文件清理；代码里没有吞掉 CancelledError 的裸 except。',
      },
      {
        id: 'retry-backoff',
        title: '该不该重试、怎么重试',
        why: '重试能掩盖一次偶发抖动，也能把一次局部故障放大成雪崩。没有退避和上限的重试会持续敲打已经过载的下游；对 422 这类确定性错误重试永远不会成功。',
        how: [
          '只重试瞬时错误：连接重置、超时、429、502/503/504；4xx 校验错误、认证失败、业务冲突一律不重试。',
          '等待时间用指数退避加随机抖动，并设置上限与最大次数；尊重 Retry-After 响应头。',
          '只有幂等操作才能自动重试；非幂等写入要么不重试，要么先拿到幂等键并在服务端去重。',
          '重试次数与最终失败做成指标；重试耗尽后把错误分类清楚地返回或交给队列延迟重试。',
        ],
        accept:
          '重试策略有单元测试覆盖退避序列、上限和抖动范围；日志能区分首次失败与重试成功；下游 422 不会触发重试。',
        code: {
          lang: 'python',
          title: '带上限与抖动的指数退避',
          code: `import asyncio
import random

def backoff_delays(attempts: int, base: float = 0.2, factor: float = 2.0, cap: float = 5.0, rng=random.random) -> list[float]:
    delays = []
    for attempt in range(1, attempts + 1):
        raw = min(cap, base * factor ** (attempt - 1))
        delays.append(raw * (0.5 + 0.5 * rng()))
    return delays

async def retry_async(operation, *, attempts: int = 3, retry_on=(TimeoutError, ConnectionError)):
    delays = backoff_delays(attempts)
    for index in range(attempts):
        try:
            return await operation()
        except retry_on:
            if index == attempts - 1:
                raise
            await asyncio.sleep(delays[index])`,
        },
      },
      {
        id: 'idempotency',
        title: '重试的前提是幂等',
        why: '客户端超时后重发请求，服务端可能已经处理过第一次；如果每次请求都新建订单或扣一次款，重试就变成了重复扣费。',
        how: [
          '写接口要求客户端带 Idempotency-Key；服务端用唯一约束把 owner_id、key 和请求体哈希存入幂等表，并在同一事务里写业务数据和响应快照。',
          '同键同哈希重放首次响应；同键不同哈希返回 409，说明客户端错误复用了键。',
          '并发重复提交由数据库唯一约束兜底：插入冲突时读取已提交的结果，而不是先查后插。',
          '队列消费者同样要幂等：每个消息带唯一 ID，处理结果以消息 ID 为主键落库，重复投递时直接返回已有结果。',
        ],
        accept:
          '同一个幂等键重复提交 N 次只产生一条业务记录；并发提交同一键不会报 500；不同请求体复用同一键返回 409。',
      },
      {
        id: 'backpressure',
        title: '背压：让慢下来的信号传回去',
        why: '当下游变慢，如果上游继续按原速率生产任务，内存和连接会持续堆积，最终整个进程崩溃。背压是把“我处理不过来”诚实地传回上游。',
        how: [
          '用有界 asyncio.Queue 连接生产者和消费者：队列满时生产者 await put 自然减速，或按业务选择丢弃最旧/最新并计数。',
          '并发上限用信号量或固定数量的 worker 显式控制，不要每个请求都 create_task 一个后台任务。',
          '过载时返回 429 或 503 并带 Retry-After，比无限排队后超时更友好；同时监控队列深度、等待时间和丢弃数。',
          '降级策略要提前设计：缓存旧值、返回部分结果或关闭非核心功能，而不是等故障时临场发挥。',
        ],
        accept:
          '资源都有界（队列、连接池、worker 数）；压测到过载时服务能稳定拒绝或降级，恢复后不出现内存持续上涨。',
      },
    ],
    checklist: [
      {
        title: '每次外部调用都有超时',
        detail: 'HTTP、数据库、队列和子任务都有连接/读取/总超时，请求入口有总预算并向下传递。',
      },
      {
        title: '取消路径干净',
        detail: 'CancelledError 不被吞掉；finally 中释放资源；停机时所有后台任务被取消并等待结束。',
      },
      {
        title: '重试策略可测试',
        detail: '只重试瞬时错误；退避序列、抖动范围、上限和 Retry-After 有单元测试。',
      },
      {
        title: '写操作幂等',
        detail: '非幂等接口不自动重试；支持重试的写接口实现幂等键 + 请求哈希 + 唯一约束，并有并发测试。',
      },
      {
        title: '背压与降级可观测',
        detail: '队列长度、丢弃数、重试次数、超时次数都有指标；过载时的拒绝/降级行为经过压测验证。',
      },
    ],
    pitfalls: [
      '捕获 Exception 后在循环里无脑重试，把 422 和 401 也重试了三遍。',
      '重试没有退避或没有抖动，多个客户端同时重试形成惊群，把刚恢复的下游再次打挂。',
      '对非幂等写操作做自动重试，超时后重复下单、重复扣款。',
      '后台任务用 asyncio.create_task 发出后不管，停机时被直接杀掉，数据写到一半。',
      '队列不设上限，下游变慢时内存持续增长直到 OOM。',
      '超时只设在网关层，服务内部调用没有超时，请求在内部无限等待占满 worker。',
    ],
    references: [
      { label: 'asyncio 超时与取消', url: 'https://docs.python.org/3/library/asyncio-task.html' },
      { label: 'httpx 超时配置', url: 'https://www.python-httpx.org/advanced/timeouts/' },
      { label: 'AWS 指数退避与抖动', url: 'https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/' },
      { label: 'Stripe 幂等键设计', url: 'https://docs.stripe.com/api/idempotent_requests' },
    ],
    relatedLessons: ['python-asyncio-basics', 'python-async-patterns', 'python-test-strategy'],
  },
  {
    slug: 'python-packaging-quality',
    order: 5,
    category: '工程化',
    title: 'Python 项目工程化：uv、ruff、mypy、pytest 与 CI 门禁',
    subtitle: '让新同事一条命令跑起项目，让合并请求自动回答“能不能上”',
    level: '进阶',
    minutes: 22,
    summary:
      '一个可维护的 Python 项目，不靠某个人本地环境里碰巧装对了包，而靠明确的依赖声明、统一的格式化与 lint、类型检查、自动化测试和可复现的构建。工具链可以替换，原则不变：本地与 CI 一致、新代码有门禁、构建产物不可变。',
    scenario:
      '同一个仓库在三个人电脑上有三种行为：有人用系统 Python 3.10，有人用 conda 的 3.11，CI 用 3.12；依赖写在 requirements.txt 里但没人锁定版本，某天上游发布新版本后 CI 突然全红，而本地因为旧缓存仍然通过。',
    outcomes: [
      '用 pyproject.toml 统一声明项目元数据、依赖与工具配置，并用 lock 文件锁定解析结果',
      '用 uv 或 pip-tools 建立可复现的本地与 CI 环境，区分运行依赖与开发依赖',
      '用 ruff 统一 lint 与格式化，用 mypy 或 pyright 做渐进式类型检查',
      '把 lint、类型检查、测试、构建串成一条快速且必过的 CI 流水线',
      '构建 wheel/sdist 并理解版本号、变更日志和不可变发布制品的意义',
    ],
    sections: [
      {
        id: 'layout-deps',
        title: '项目布局与依赖锁定',
        why: '没有标准的布局和锁文件，包导入会依赖当前工作目录，依赖版本会在不同机器上漂移，测试通过与否变成环境问题而不是代码问题。',
        how: [
          '使用 src 布局（src/package_name/）与 tests 目录，避免测试直接 import 到当前目录的源码；pyproject.toml 作为唯一配置入口。',
          '用 uv（uv init / uv add / uv lock / uv sync）或 pip-tools 生成并提交锁文件，CI 使用 --frozen 或 --locked 确保可复现。',
          '运行时依赖与开发依赖分组声明（如 [project.optional-dependencies] 或 dependency-groups），生产镜像不安装 pytest、ruff。',
          '统一 Python 版本并在 pyproject 中写明 requires-python；本地用 uv python install 或 .python-version 固定版本。',
        ],
        accept:
          '新机器按 README 三条命令内能跑起测试；CI 使用锁文件安装；requirements 或锁文件变更会在代码审查中被认真检查。',
        code: {
          lang: 'toml',
          title: 'pyproject.toml（节选）',
          code: `[project]
name = "ledgerflow"
version = "0.4.0"
requires-python = ">=3.12"
dependencies = [
  "fastapi>=0.115",
  "pydantic>=2.7",
  "uvicorn[standard]>=0.30",
]

[dependency-groups]
dev = [
  "pytest>=8.2",
  "pytest-asyncio>=0.23",
  "ruff>=0.6",
  "mypy>=1.11",
]

[tool.ruff]
line-length = 100
target-version = "py312"

[tool.mypy]
python_version = "3.12"
strict = true

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-q --strict-markers"`,
        },
      },
      {
        id: 'lint-format',
        title: 'Lint 与格式化：只留一套规则',
        why: '代码风格争论消耗审查精力，还会掩盖真正的逻辑问题。把格式化和机械性检查交给工具，人只审查命名、边界和设计。',
        how: [
          'ruff 一个工具同时负责 lint 与 format，替代 flake8、isort、pyupgrade 等；在 pyproject 里固定规则集与行宽。',
          '把 ruff check 与 ruff format --check 放进 CI，并在编辑器里配置保存时自动格式化，避免提交时大范围格式 diff。',
          '为确实需要豁免的行写 noqa 并注明原因；不要整文件关闭规则。',
          'pre-commit 可以作为本地加速手段，但 CI 必须独立运行同样的命令，不能依赖钩子。',
        ],
        accept:
          'CI 中 ruff check 与 ruff format --check 失败会阻止合并；仓库里没有整文件级别的大范围忽略。',
      },
      {
        id: 'tests-gates',
        title: '测试与 CI 门禁',
        why: '门禁太慢没人愿意等，门禁太松又拦不住回归。把最便宜、最快的检查放前面，失败时尽早给出清晰信号。',
        how: [
          'CI 按顺序：uv sync --locked → ruff check → ruff format --check → mypy → pytest → 构建镜像或包；前一步失败立刻停止。',
          '测试按层级运行：单元测试毫秒级、集成测试用 tmp_path 或临时 SQLite；外部服务用容器或替身在 CI 中可控。',
          '缓存 UV 缓存与依赖目录以缩短流水线；固定 action 版本，避免上游变更导致构建不可复现。',
          '覆盖率关注新增代码与关键模块，不追求单一百分比；把 flaky 测试当作缺陷修复，而不是重跑。',
        ],
        accept:
          '任何合并请求都触发同一套检查；主干分支禁止绕过门禁合并；CI 在合理时间内完成，flaky 测试有记录并修复。',
        code: {
          lang: 'yaml',
          title: '.github/workflows/ci.yml（节选）',
          code: `name: ci
on: [push, pull_request]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v5
        with:
          enable-cache: true
      - run: uv sync --locked
      - run: uv run ruff check .
      - run: uv run ruff format --check .
      - run: uv run mypy src
      - run: uv run pytest`,
        },
      },
      {
        id: 'packaging-release',
        title: '构建、版本与发布',
        why: '源码能跑不等于能发布。构建产物不可复现、版本号随意改、发布后无法追溯，是很多内部工具难以维护的原因。',
        how: [
          '用标准构建后端（hatchling、uv_build 等）生成 wheel 与 sdist，并在 CI 中验证 wheel 可安装、可导入、包含预期文件。',
          '版本号遵循语义化规则或由发布工具自动生成，变更日志写清破坏性变更；打 tag 与发布产物一一对应。',
          '服务类项目构建不可变容器镜像，用 git sha 或版本号打标签，不用 latest 作为唯一标识。',
          '发布流程先在测试环境跑冒烟测试；生产发布保留旧版本镜像与回滚步骤。',
        ],
        accept:
          'CI 能产出 wheel/sdist 或镜像并在临时环境安装冒烟；每次发布能对应到确定的提交、版本号和变更说明。',
      },
    ],
    checklist: [
      {
        title: '依赖已锁定且可复现',
        detail: 'pyproject.toml 声明依赖，锁文件已提交，CI 使用 locked/frozen 模式安装，新环境一次安装成功。',
      },
      {
        title: 'lint 与格式统一',
        detail: 'ruff check 与 ruff format --check 在本地和 CI 使用同一配置并通过，没有整文件忽略。',
      },
      {
        title: '类型检查进入门禁',
        detail: 'mypy 或 pyright 在 CI 中运行，核心模块开启严格模式，Any 数量有基线。',
      },
      {
        title: 'CI 快速且必过',
        detail: 'lint → 类型 → 测试 → 构建按序执行，主干合并必须通过；flaky 测试被记录与修复。',
      },
      {
        title: '发布产物可追溯',
        detail: 'wheel/sdist 或镜像由 CI 构建并带版本标签，版本号与变更日志对应，具备回滚方案。',
      },
    ],
    pitfalls: [
      '只维护 requirements.txt 不锁版本，上游一发布新版本，CI 或生产就出现不可复现的差异。',
      '开发依赖和运行依赖混在一起，生产镜像里装进了 pytest、ruff 甚至浏览器驱动。',
      '在 CI 里不锁定 Python 版本或 action 版本，某天 runner 升级导致流水线突然失败。',
      '用 pre-commit 代替 CI 检查，有人跳过钩子或本地没装钩子，问题照样合入主干。',
      '构建产物里漏掉包数据文件，或者 wheel 装完 import 失败，发布前没有安装冒烟测试。',
    ],
    references: [
      { label: 'uv 文档', url: 'https://docs.astral.sh/uv/' },
      { label: 'Ruff 文档', url: 'https://docs.astral.sh/ruff/' },
      { label: 'Python Packaging User Guide', url: 'https://packaging.python.org/' },
      { label: 'pytest 文档', url: 'https://docs.pytest.org/' },
    ],
    relatedLessons: ['python-modules-env', 'python-pytest-fixtures', 'python-test-strategy'],
  },
  {
    slug: 'python-data-integrity',
    order: 6,
    category: '数据',
    title: '数据完整性：事务、幂等、迁移与数据管道',
    subtitle: '钱、库存、状态机都不能“差不多写进去了”，用约束和对账证明数据是对的',
    level: '实战',
    minutes: 28,
    summary:
      '应用代码可以有 Bug，但数据不能悄悄坏掉。事务边界、唯一约束、幂等键、可重复执行的迁移和对账 SQL，是把数据完整性从“相信代码”变成“数据库能证明”的五件工具。对 Python 服务来说，这些原则在 sqlite3 和 PostgreSQL 上同样适用。',
    scenario:
      '转账接口先 SELECT 查余额，再在 Python 里判断，最后分两条 UPDATE 写回；并发压测下两个请求同时通过余额检查，账户被透支。另一个接口把 JSON 金额直接交给 int()，"12.50" 被静默截成 12，直到财务对账才发现成千上万条流水各少了五毛。',
    outcomes: [
      '能为一次业务操作划出最小事务边界，并解释为什么并发下“先查后改”会丢失更新',
      '能用唯一约束 + 幂等键 + 请求哈希实现重放安全且能识别冲突的写入接口',
      '能写出可重复执行、向前兼容的数据库迁移，并规划 expand → migrate → contract 的发布顺序',
      '能用生成器与分批处理构建可断点续跑、可对账的数据管道，金额使用 Decimal 或整数分',
      '能写出对账 SQL 验证核心不变量（如借贷相等、余额非负），并把异常变成告警',
    ],
    sections: [
      {
        id: 'transactions',
        title: '事务边界与并发写',
        why: '把“读余额—判断—写回”拆在多个事务或应用代码里，两个并发请求会读到同一个旧余额并各自扣款，造成丢失更新。事务不只是回滚，更是并发控制的边界。',
        how: [
          '一次业务操作涉及的多张表写入必须在同一个事务里；入口显式开启（SQLite 用 BEGIN IMMEDIATE 先拿写锁），任何异常整体回滚。',
          '并发更新用数据库能力解决：行锁（SELECT ... FOR UPDATE）、乐观锁版本号（UPDATE ... WHERE version = ? 并检查影响行数）或条件更新（UPDATE ... WHERE balance >= ?）。',
          '事务尽量短：不要在持有事务时调用外部 HTTP、发消息或等待用户输入；长事务会阻塞其他写入并放大锁冲突。',
          'SQLite 对并发写敏感，Python 的 sqlite3 连接设置 busy_timeout 与 WAL 模式；不要在多线程间共享同一个连接对象。',
        ],
        accept:
          '并发测试（多线程或多连接同时执行）下不变量始终成立；不存在“先 SELECT 判断再无条件 UPDATE”的代码路径。',
        code: {
          lang: 'python',
          title: '用条件更新防止透支',
          code: `def withdraw(conn, account_id: int, amount_cents: int) -> bool:
    if amount_cents <= 0:
        raise ValueError("amount must be positive")
    with conn:
        cursor = conn.execute(
            "UPDATE accounts SET balance_cents = balance_cents - ? "
            "WHERE id = ? AND balance_cents >= ?",
            (amount_cents, account_id, amount_cents),
        )
    return cursor.rowcount == 1`,
        },
      },
      {
        id: 'idempotent-writes',
        title: '幂等写入：唯一约束兜底',
        why: '网络超时让客户端不知道请求是否成功，重试是必然发生的。没有幂等键，重试就会重复创建资源；只在内存里记已处理的请求，进程重启就失效。',
        how: [
          '客户端生成 Idempotency-Key；服务端在同一个事务里先插入幂等记录（owner_id + key 唯一），冲突时读取现有记录。',
          '保存规范化请求体的 SHA-256 哈希：同键同哈希返回首次响应快照；同键不同哈希返回 409，不复用也不覆盖。',
          '用 INSERT ... ON CONFLICT 或捕获唯一约束异常处理并发首次提交，而不是先 SELECT 再 INSERT 的竞态写法。',
          '幂等记录设置合理的保留期（如 24 小时）；响应快照保存状态码与响应体，保证重放结果完全一致。',
        ],
        accept:
          '同一键重复提交只产生一次业务副作用且响应一致；并发提交同一键不出现 500 或重复记录；不同请求体复用同一键返回 409。',
        code: {
          lang: 'sql',
          title: '幂等表与唯一约束',
          code: `CREATE TABLE idempotency_keys (
  owner_id TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, key)
);`,
        },
      },
      {
        id: 'migrations',
        title: '迁移：可重复、向前兼容、能回滚',
        why: '直接把 ALTER TABLE 和代码一起发布，遇到线上大表锁表或旧版本实例仍引用已删列时，回滚镜像也救不了数据。迁移必须当作独立的、向前兼容的发布步骤。',
        how: [
          '每次结构变更是独立迁移文件，带版本号与校验和，迁移工具记录已执行版本；迁移脚本尽量幂等（IF NOT EXISTS）。',
          '大改动用 expand → migrate → contract：先加新列/新表并双写，再迁移数据与切读，确认无旧代码依赖后再删旧列。',
          '上线前在接近生产数据量的副本上跑迁移并计时；避免在迁移中做长时间锁表的 UPDATE，必要时分批执行。',
          '应用启动时不自动跑破坏性迁移；迁移作为发布流水线中单独步骤，并提前备份或确认可恢复。',
        ],
        accept:
          '新环境能从零执行全部迁移；重复执行不报错；回滚应用版本不需要回滚数据库结构（向前兼容）。',
      },
      {
        id: 'streaming-pipelines',
        title: '数据管道：流式、可校验、可重跑',
        why: '把整个 CSV 或查询结果 read() 进内存，文件一大就 OOM；解析时悄悄丢行或把金额转成 float，错误会静默传播到下游报表。',
        how: [
          '用生成器逐行/分批读取和写入，内存占用与文件大小无关；每批提交并记录检查点，失败后能从断点继续。',
          '金额用 Decimal 从字符串构造，或统一转成整数“分”；拒绝 NaN、空字符串和隐式四舍五入，解析失败带行号报错。',
          '记录输入行数、成功行数、跳过行数与校验和；结束时对账，不一致就让任务失败而不是“尽力而为”。',
          '输出写入先写临时文件或临时表，校验通过后原子替换/切换，避免下游读到半截数据。',
        ],
        accept:
          '处理大文件时内存保持平稳；坏行有明确错误报告；任务重跑不会产生重复数据，输入输出行数与金额总数能对上。',
        code: {
          lang: 'python',
          title: '逐行解析金额，拒绝静默截断',
          code: `from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

def parse_amount(raw: str) -> Decimal:
    text = raw.strip().replace(",", "")
    if not text:
        raise ValueError("empty amount")
    try:
        value = Decimal(text)
    except InvalidOperation as exc:
        raise ValueError(f"invalid amount: {raw!r}") from exc
    if not value.is_finite() or value < 0:
        raise ValueError(f"invalid amount: {raw!r}")
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)`,
        },
      },
      {
        id: 'reconciliation',
        title: '对账：用 SQL 证明不变量',
        why: '代码里的不变量只存在于运行时，数据被脚本、手工 SQL 或历史 Bug 改坏后没人知道。对账把“应该永远成立”的规则变成可重复执行的查询。',
        how: [
          '为每个核心表写出不变量查询，例如复式记账中每笔交易的借贷合计必须为零、账户余额必须等于分录汇总、订单状态不能跳过已支付直接发货。',
          '把这些查询做成定时任务或日终任务，返回非空结果就告警并带上样本 ID，便于排查。',
          '关键数字保留审计轨迹：只追加不可变的流水/分录表，余额和汇总从流水推导或用对账验证。',
          '对账失败时提供修复脚本或人工流程，但修复动作本身也要留痕，不能直接改库了事。',
        ],
        accept:
          '每个核心不变量都有对应 SQL 查询；在测试数据中故意制造一笔不平衡交易，对账查询能立即发现。',
        code: {
          lang: 'sql',
          title: '借贷不平的交易必须为空',
          code: `SELECT transaction_id
FROM entries
GROUP BY transaction_id
HAVING SUM(CASE direction WHEN 'debit' THEN amount_cents ELSE -amount_cents END) != 0;

-- 账户余额视图必须与分录汇总一致
SELECT a.id, a.balance_cents, COALESCE(SUM(CASE e.direction
         WHEN 'credit' THEN e.amount_cents ELSE -e.amount_cents END), 0) AS derived
FROM accounts a
LEFT JOIN entries e ON e.account_id = a.id
GROUP BY a.id
HAVING a.balance_cents != derived;`,
        },
      },
    ],
    checklist: [
      {
        title: '事务边界清晰且尽量短',
        detail: '一次业务操作的多表写入在同一事务；事务内没有外部网络调用；并发写使用锁、版本号或条件更新。',
      },
      {
        title: '写接口幂等',
        detail: '幂等键与 owner 联合唯一，保存请求哈希与响应快照；同键同体重放、同键异体返回 409。',
      },
      {
        title: '迁移可重复且向前兼容',
        detail: '迁移有版本记录，可在空库重放；破坏性变更遵循 expand → migrate → contract 并有备份。',
      },
      {
        title: '数据管道可校验可重跑',
        detail: '流式处理不一次性读入内存；金额用 Decimal 或整数分；行数与金额对账失败时任务失败。',
      },
      {
        title: '不变量有对账查询',
        detail: '每个核心业务不变量都有 SQL 对账查询，定时运行，异常结果会告警并附样本 ID。',
      },
    ],
    pitfalls: [
      '先 SELECT 查余额，再在 Python 里判断，最后无条件 UPDATE，并发下两个请求都通过检查。',
      '幂等键只存在内存字典里，服务重启或换实例后重复请求照样创建新记录。',
      '为了省事直接调 int("12.50") 或 float 处理金额，静默截断或累积精度误差。',
      '把破坏性迁移和应用发布绑在同一个自动步骤里，旧实例还在跑时列已经被删掉。',
      '数据管道失败后“跳过坏行继续跑”，没有对账，最后下游报表少了数据却没人发现。',
      '在 SQLite 事务中执行慢速网络调用，导致其他写入全部等待 busy_timeout 后失败。',
    ],
    references: [
      { label: 'sqlite3 事务文档', url: 'https://docs.python.org/3/library/sqlite3.html#sqlite3-controlling-transactions' },
      { label: 'SQLite 事务', url: 'https://www.sqlite.org/lang_transaction.html' },
      { label: 'decimal 文档', url: 'https://docs.python.org/3/library/decimal.html' },
      { label: 'PostgreSQL 并发控制', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
    ],
    relatedLessons: ['python-sql-sqlite', 'python-data-pipeline', 'python-files-paths'],
  },
  {
    slug: 'python-api-contracts',
    order: 7,
    category: 'Web',
    title: 'Python API 契约：边界校验、错误模型、分页与幂等',
    subtitle: '把每个接口当成一份可测试的合同：输入怎么校验、失败怎么表达、列表怎么翻页、重试怎么安全',
    level: '实战',
    minutes: 26,
    summary:
      '用 FastAPI 写接口很快，但能长期演进的 API 靠的是清晰契约：请求模型拒绝未声明字段，错误体让客户端能区分该重试还是该修改请求，分页在并发写入下不漏不重，写接口用幂等键抵御重试。把这些做成可复用的依赖和模型，而不是每个路由各写一套。',
    scenario:
      '同一个服务里，有的路由缺字段返回 FastAPI 默认的 422 结构，有的返回 {"error": "bad request"}；客户端只能靠字符串匹配判断错误。列表接口用 OFFSET 分页，翻页过程中新数据插入导致第二页出现重复项；创建订单的重试又生成了两笔订单。',
    outcomes: [
      '用 Pydantic v2 请求模型在入口完成字段校验、额外字段拒绝与严格类型约束',
      '设计统一错误体与业务错误码，在 HTTP 边界把领域异常映射为正确状态码且不泄露堆栈',
      '实现稳定游标分页，限制 limit 上限，并在并发插入下不漏项、不重复',
      '用 Idempotency-Key、请求哈希与唯一约束让写接口具备重放安全的幂等性',
      '正确使用依赖注入管理数据库连接、鉴权与请求级资源，并区分同步后台任务与可靠队列',
    ],
    sections: [
      {
        id: 'request-models',
        title: '请求模型：入口就拒绝坏数据',
        why: '路由函数里拿到的对象应该是已经清洗过的。如果在业务逻辑里还在判断“这个字段有没有、是不是数字”，说明边界校验缺失或位置不对。',
        how: [
          '每个写接口定义独立的请求模型：开启 extra="forbid"，字段用 Field 声明范围、长度与格式，金额与计数使用 strict 模式。',
          '查询参数与路径参数同样要有约束（Query(ge=1, le=100)、Path(gt=0)），不要信任客户端传来的 limit 与页码。',
          '响应使用独立的响应模型，只暴露需要返回的字段，避免内部字段或敏感字段被顺手序列化出去。',
          '错误结构统一：422 返回字段路径、错误码和可读信息，而不是把 Pydantic 原始错误直接暴露。',
        ],
        accept:
          '传入多余字段、错误类型或越界值时接口返回 422 且指出具体字段；路由函数内部没有手工类型转换与存在性判断。',
        code: {
          lang: 'python',
          title: '请求模型与严格字段',
          code: `from pydantic import BaseModel, ConfigDict, Field

class PageQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cursor: int | None = Field(default=None, ge=1)
    limit: int = Field(default=20, ge=1, le=100)

class CreateOrder(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sku: str = Field(min_length=1, max_length=40)
    quantity: int = Field(ge=1, le=99, strict=True)
    note: str = Field(default="", max_length=200)`,
        },
      },
      {
        id: 'error-model',
        title: '错误模型：客户端能据此行动',
        why: '客户端需要知道：是改请求（400/422）、补权限（401/403）、换幂等键（409）、等一下重试（429/503），还是别重试了。混成一团 500 或在错误体里塞数据库原文，既无法处理也不安全。',
        how: [
          '定义少量业务错误码（如 validation_failed、insufficient_funds、idempotency_conflict、rate_limited），每个错误码对应固定状态码和错误体结构。',
          '在领域层抛不带 HTTP 概念的领域异常，在 HTTP 边界统一映射；不要在每个路由重复 try/except。',
          '错误体包含 code、message、details（字段或上下文）与 request_id；不返回堆栈、SQL 或内部路径。',
          '为错误映射写测试：同一领域错误在不同路由返回一致状态码；非法输入不返回 500。',
        ],
        accept:
          '所有错误响应结构一致并带 request_id；客户端能只凭 code 决定重试或修改请求；日志里有完整异常但响应体里没有内部细节。',
        code: {
          lang: 'python',
          title: '统一错误体与异常映射',
          code: `from fastapi import Request
from fastapi.responses import JSONResponse

class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, details: dict | None = None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details or {}

def install_error_handlers(app):
    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, exc: ApiError):
        request_id = getattr(request.state, "request_id", "")
        return JSONResponse(
            status_code=exc.status,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                    "request_id": request_id,
                }
            },
        )`,
        },
      },
      {
        id: 'cursor-pagination',
        title: '游标分页：稳定排序键才是不漏不重的关键',
        why: 'OFFSET 分页在翻页期间有新记录插入或删除时会重复或跳过；而且深分页 OFFSET 很大时数据库要扫描并丢弃前面所有行，越翻越慢。',
        how: [
          '选定唯一且单调的排序键（如自增 id 或 (created_at, id)），用 WHERE key < cursor ORDER BY key DESC LIMIT limit + 1 查询。',
          '多查一条判断 has_more，只返回前 limit 条；next_cursor 取返回记录的最后一条排序键，而不是 offset + limit。',
          'limit 上限写在服务端（如 100），超过时要么校验失败，要么截断并在文档中写明；客户端不需要知道总数时不要算 COUNT(*)。',
          '需要按非唯一字段排序时把唯一键作为第二排序键，并用元组游标编码，避免同一时间戳的记录被跳过。',
        ],
        accept:
          '翻页过程中并发插入新记录，客户端不会看到重复项；limit 超限被拒绝或截断；测试覆盖空结果、恰好整页与最后一页不满三种情况。',
        code: {
          lang: 'python',
          title: '多查一条判断 has_more',
          code: `def list_orders(conn, owner_id: str, cursor: int | None, limit: int):
    rows = conn.execute(
        "SELECT id, sku, quantity, created_at FROM orders "
        "WHERE owner_id = ? AND (? IS NULL OR id < ?) "
        "ORDER BY id DESC LIMIT ?",
        (owner_id, cursor, cursor, limit + 1),
    ).fetchall()
    has_more = len(rows) > limit
    items = rows[:limit]
    return {
        "items": [dict(row) for row in items],
        "next_cursor": items[-1]["id"] if has_more and items else None,
    }`,
        },
      },
      {
        id: 'idempotent-writes',
        title: '幂等写入与并发安全',
        why: '客户端超时重试、网关重发、用户连点两次，都会让同一个创建请求到达多次。没有幂等机制，重复创建和重复扣款只是时间问题。',
        how: [
          '写接口要求 Idempotency-Key 请求头（限制长度），缺省返回 400；在同一个事务里写入幂等记录与业务数据。',
          '使用 INSERT ... ON CONFLICT DO NOTHING 或捕获唯一约束异常处理并发首次提交；冲突时读取已有记录比对请求哈希。',
          '首次响应（状态码与响应体）随幂等记录一起保存；同键同哈希直接重放首次响应，不再执行副作用。',
          '确认幂等判断条件在写锁内或依赖唯一约束：先 SELECT 再 INSERT 在两个并发请求间存在竞态。',
        ],
        accept:
          '同一幂等键重复提交返回相同响应且只有一个业务记录；并发提交同一键不会出现 500 或重复数据；同键不同请求体返回 409。',
      },
      {
        id: 'dependencies-lifecycle',
        title: '依赖注入与请求生命周期',
        why: '数据库连接、鉴权、限流这些横切逻辑如果散落在路由函数里，既难复用也难测试。FastAPI 的依赖注入能统一处理，但资源什么时候释放、哪些依赖会被缓存必须弄清楚。',
        how: [
          '用 yield 依赖管理需要清理的资源：yield 之前建立连接或开启会话，finally 中关闭；同一请求内相同依赖默认复用结果。',
          '鉴权依赖只负责解析身份与权限，失败抛统一的领域异常；把 owner_id 作为后续查询条件传下去，避免每条 SQL 忘记过滤。',
          '需要每次新建的依赖显式设置 use_cache=False；不要把请求级连接缓存成模块级全局变量。',
          'BackgroundTasks 只适合响应后的轻量收尾（如写审计日志），进程崩溃会丢失；关键任务写入 outbox 表或交给持久化队列。',
        ],
        accept:
          '每个请求结束后连接被归还；鉴权失败返回一致的 401/403；关键后台任务不依赖进程内 BackgroundTasks 保证送达。',
      },
    ],
    checklist: [
      {
        title: '请求模型拒绝多余字段',
        detail: '写接口使用 extra="forbid"，关键数字字段使用严格模式；查询与路径参数声明范围约束。',
      },
      {
        title: '错误体统一且可行动',
        detail: '错误响应包含 code、message、details、request_id；不泄露堆栈和 SQL；状态码映射有测试。',
      },
      {
        title: '分页稳定且有上限',
        detail: '列表接口使用游标分页与唯一排序键，limit 有服务端上限，并发插入时不漏不重。',
      },
      {
        title: '写接口幂等',
        detail: '需要 Idempotency-Key，幂等记录与业务写入在同一事务，唯一约束兜底并发，重放响应一致。',
      },
      {
        title: '依赖与后台任务边界清楚',
        detail: '请求级资源由 yield 依赖释放；关键后台任务进入持久化队列而不是进程内 BackgroundTasks。',
      },
    ],
    pitfalls: [
      '直接把 ORM 或数据库行对象当响应返回，内部字段和敏感列一起泄露。',
      '每个路由各写一套 try/except，同一类错误在不同接口返回不同状态码和错误结构。',
      '用 OFFSET 分页且没有稳定排序，翻页时新数据插入造成重复或漏项。',
      '幂等键只在应用层先查后插，并发请求同时查不到，最终创建两条记录。',
      '把数据库连接或用户身份缓存在模块级变量里，请求之间串数据或连接泄漏。',
      '在请求内用 BackgroundTasks 跑关键写操作，进程重启后任务丢失却以为已经送达。',
    ],
    references: [
      { label: 'FastAPI 文档', url: 'https://fastapi.tiangolo.com/' },
      { label: 'Pydantic v2 文档', url: 'https://docs.pydantic.dev/latest/' },
      { label: 'FastAPI 依赖注入', url: 'https://fastapi.tiangolo.com/tutorial/dependencies/' },
      { label: 'FastAPI 后台任务', url: 'https://fastapi.tiangolo.com/tutorial/background-tasks/' },
    ],
    relatedLessons: ['python-typing-validation', 'python-fastapi-contracts', 'python-dependency-injection'],
  },
  {
    slug: 'python-observability',
    order: 8,
    category: '交付',
    title: '可观测性与 SLO：结构化日志、指标、追踪和告警',
    subtitle: '线上出问题时，先能回答“哪个请求、哪一步、多严重”，再谈怎么修',
    level: '实战',
    minutes: 24,
    summary:
      '可观测性不是多打几行 print，而是让系统自己回答三个问题：现在健康吗、哪里慢了或错了、某个具体请求经历了什么。结构化日志、指标、链路追踪三大信号各司其职，再由 SLI/SLO 与多窗口告警决定什么时候叫醒人。',
    scenario:
      '用户反馈“下单偶尔很慢”，日志里只有一行行没有 request_id 的文本，指标只有 CPU 和内存，追踪没接。团队只能靠猜：是数据库慢、下游超时还是 GC 停顿？最后发现是一个没加索引的查询在高峰期变慢，但排查花了整整一天。',
    outcomes: [
      '输出带 request_id 与业务上下文的结构化 JSON 日志，不记录密钥等敏感信息',
      '定义并采集请求率、错误率、延迟直方图与饱和度指标，控制标签基数',
      '用 OpenTelemetry 为关键路径建立 span，并在异步任务与线程间正确传播上下文',
      '定义 SLI/SLO 与错误预算，用多窗口燃烧率告警替代“CPU 超过 80% 就报警”',
      '区分存活探针与就绪探针，并为关键告警编写可执行的排障手册',
    ],
    sections: [
      {
        id: 'structured-logs',
        title: '结构化日志：让日志可被查询',
        why: '非结构化文本难以按 request_id 聚合，也难以统计某个错误码出现的次数。更危险的是，随手把请求体或请求头打进日志，密钥和密码就一起落盘了。',
        how: [
          '每条日志是一行 JSON，包含 timestamp、level、event、service、request_id，以及业务字段（user_id、order_id、duration_ms、status）。',
          '在请求入口生成或透传 request_id（尊重上游的 X-Request-Id），通过 contextvars 传递到日志与下游调用中。',
          '用 logging 配置或 structlog 统一输出；异常用 exc_info 记录完整堆栈，但响应体只返回 request_id。',
          '建立敏感字段黑名单（authorization、password、token、idempotency 响应体等），在日志过滤器里统一脱敏。',
        ],
        accept:
          '能按 request_id 查出一个请求的完整日志链路；日志格式为 JSON；敏感字段扫描确认没有明文凭据落盘。',
        code: {
          lang: 'python',
          title: 'JSON 日志带 request_id',
          code: `import json
import logging

class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "level": record.levelname,
            "logger": record.name,
            "event": record.getMessage(),
        }
        extra = getattr(record, "fields", None)
        if extra:
            payload.update(extra)
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False, default=str)

handler = logging.StreamHandler()
handler.setFormatter(JsonFormatter())
logger = logging.getLogger("app")
logger.addHandler(handler)
logger.setLevel(logging.INFO)
logger.info("order_created", extra={"fields": {"request_id": "req-1", "order_id": 42, "duration_ms": 18}})`,
        },
      },
      {
        id: 'metrics',
        title: '指标：用 RED 与 USE 看健康度',
        why: '日志告诉你单个请求发生了什么，指标告诉你整体趋势和是否越过了阈值。没有延迟直方图，只看平均延迟会被少量慢请求掩盖。',
        how: [
          '服务层用 RED：请求速率（Rate）、错误率（Errors）、延迟分布（Duration 直方图，用 rate() 与 histogram_quantile 计算 P95/P99）。',
          '资源层用 USE：利用率、饱和度、错误；重点看连接池等待、队列深度、CPU 限流与内存水位。',
          '控制标签基数：不要把 user_id、request_id、原始 URL 当标签；用路由模板（/orders/{id}）而不是真实路径。',
          '同时在客户端与关键下游调用上做指标：下游错误率和超时率上升通常是自身故障的前兆。',
        ],
        accept:
          '核心接口都有请求量、错误率与延迟分位数看板；标签组合数量可控；每个告警阈值都能在看板上找到依据。',
      },
      {
        id: 'tracing',
        title: '追踪：跨服务与异步任务串起一条链',
        why: '一次请求可能经过 HTTP 路由、后台任务、队列消费者和多个下游服务。没有 trace 上下文，只能靠时间戳猜哪个环节慢；异步和线程切换时上下文更容易丢失。',
        how: [
          '用 OpenTelemetry 自动埋点 FastAPI、httpx、sqlite3/数据库驱动，再为关键业务步骤手动加 span，并记录关键属性（order_id、row_count）。',
          '跨进程调用通过 W3C traceparent 头传播，HTTP 客户端自动注入；时间较长或失败的 span 记录事件与错误状态。',
          '协程任务使用 contextvars 自动复制上下文；用 asyncio.to_thread 时确认上下文被复制，或显式传递 trace 上下文。',
          '对外部请求做采样（如 10% 基础 + 错误和慢请求全采），避免高流量下追踪成本失控。',
        ],
        accept:
          '能在追踪系统里按 trace id 找到一次请求的完整 span 树；能定位最慢的 span；队列消费者生成的 span 与原请求关联。',
      },
      {
        id: 'slo-alerting',
        title: 'SLO 与告警：只叫醒能行动的人',
        why: 'CPU 超过 80% 不一定是故障，错误率 0.5% 也可能已经违背对用户的承诺。基于症状而不是原因的告警，配合错误预算，才能减少噪音又不漏掉真正的问题。',
        how: [
          '为关键用户路径定义 SLI（如“下单请求 1 秒内成功返回的比例”）与 SLO（如 99.9% / 30 天），并算出错误预算。',
          '用多窗口多燃烧率告警：短时间内消耗大量预算（如 1 小时燃烧 14.4 倍）立即告警，慢速燃烧只开工单。',
          '告警必须附带可执行手册：现象、影响、首先查看哪些看板与日志查询、回滚或降级步骤、升级联系人。',
          '定期做故障复盘，把新发现转化为看板、告警或测试；删除从未被采取行动的告警。',
        ],
        accept:
          '每个告警都能指向一个 SLO 或明确的不变量；每条告警有对应排障手册；过去一个季度的告警大多被证明需要行动。',
      },
      {
        id: 'health-probes',
        title: '健康探针与请求上下文',
        why: '把存活探针和就绪探针混为一谈，数据库短暂不可用时编排系统会重启所有实例，反而造成更大故障；探针本身做太多事也会拖慢恢复。',
        how: [
          '/healthz（liveness）只表示进程活着且事件循环能响应，不检查下游，失败才重启。',
          '/readyz（readiness）检查能否接收流量：数据库可读写、必要迁移已应用、未处于关闭中；失败时从负载均衡摘除但不重启。',
          '就绪检查使用短超时与缓存结果，避免每个探针都打重查询；关闭开始时先把 readyz 置为 503。',
          '让 request_id 出现在日志和错误响应里，排障时用户报出的编号能直接定位链路。',
        ],
        accept:
          '存活与就绪探针分离；数据库不可用时 readiness 返回 503 而 liveness 保持 200；关闭期间新流量不再进入该实例。',
      },
    ],
    checklist: [
      {
        title: '日志结构化且带 request_id',
        detail: '所有服务日志为 JSON，包含 request_id 与关键业务字段；异常有堆栈；敏感字段统一脱敏。',
      },
      {
        title: '核心接口有 RED 指标',
        detail: '每个公开接口都有请求量、错误率与延迟直方图，能查询 P95/P99；标签基数有上限。',
      },
      {
        title: '关键路径有追踪',
        detail: 'HTTP 入口、数据库与下游调用、后台任务能串成同一 trace，跨进程传播 traceparent。',
      },
      {
        title: 'SLO 与告警可行动',
        detail: '关键用户路径有 SLI/SLO 与错误预算；告警基于症状与燃烧率，每条告警有排障手册。',
      },
      {
        title: '存活与就绪探针分离',
        detail: '/healthz 不依赖下游，/readyz 检查数据库可写并在关闭时返回 503。',
      },
    ],
    pitfalls: [
      '日志只打文本且没有 request_id，排障时无法把同一请求的多条日志串起来。',
      '把 Authorization、密码或完整请求体打进日志，排查方便了，凭据也泄露了。',
      '把 user_id、request_id 作为指标标签，时间序列数量爆炸拖垮监控系统。',
      '只告警 CPU 和内存，不告警用户可感知的错误率与延迟，资源正常但用户已经在报错。',
      '存活探针里检查数据库，数据库一抖动所有实例被重启，短暂故障被放大成雪崩。',
      '追踪只在 HTTP 入口埋点，异步任务与队列消费者成为链路黑盒。',
    ],
    references: [
      { label: 'OpenTelemetry Python', url: 'https://opentelemetry.io/docs/languages/python/' },
      { label: 'OpenTelemetry 概念', url: 'https://opentelemetry.io/docs/concepts/signals/' },
      { label: 'Google SRE：告警基于 SLO', url: 'https://sre.google/workbook/alerting-on-slos/' },
      { label: 'logging 文档', url: 'https://docs.python.org/3/library/logging.html' },
    ],
    relatedLessons: ['python-fastapi-contracts', 'python-dependency-injection', 'python-async-patterns'],
  },
  {
    slug: 'python-delivery-operations',
    order: 9,
    category: '交付',
    title: 'Python 服务交付：容器、配置、迁移、优雅停机与发布',
    subtitle: '代码写完只完成了三分之一：让它在生产环境里可配置、可重启、可回滚地运行',
    level: '实战',
    minutes: 26,
    summary:
      '交付阶段出的事故往往和业务逻辑无关：镜像里写死了测试环境的数据库地址、SIGTERM 被 shell 吞掉导致请求被硬中断、迁移先于新代码执行把旧实例打挂。把这些运行时的约定写进镜像、启动流程和发布步骤，服务才真正可运维。',
    scenario:
      '发布新版本时，容器启动命令写成 shell 形式，SIGTERM 只发给了 shell 而没有传给 uvicorn；滚动发布开始后旧实例要等 30 秒强制被杀，进行中的订单请求全部失败。与此同时新镜像启动时自动执行了删列迁移，而旧实例还在读那一列。',
    outcomes: [
      '用 12-factor 方式读取配置并在启动时校验，密钥不进入镜像与代码仓库',
      '编写多阶段、非 root、固定基础镜像摘要且正确传递信号的 Dockerfile',
      '实现 SIGTERM 优雅停机：停止接收新流量、排空进行中请求、释放连接池与后台任务',
      '把数据库迁移作为独立发布步骤并遵循向前兼容，支持应用快速回滚',
      '为服务建立发布前检查清单、就绪探针与基本故障演练流程',
    ],
    sections: [
      {
        id: 'config-secrets',
        title: '配置与密钥：环境注入，启动校验',
        why: '把数据库地址、调试开关和密钥写进代码或镜像，会导致同一镜像无法在环境间晋升，密钥还会留在镜像层和 Git 历史里。等到运行时才发现缺配置，又会让容器反复崩溃重启。',
        how: [
          '使用环境变量或挂载的配置文件注入配置，代码里只保留默认值安全的开发配置；12-factor 原则下配置不随代码打包。',
          '在启动阶段用 Pydantic Settings（pydantic-settings）一次性读取并校验全部配置，缺少或格式错误立即失败并打印清晰字段名，不打印值。',
          '密钥由部署平台的 secret 机制注入，不进仓库、不进镜像、不进日志；区分开发、测试、生产环境并防止生产误连测试库。',
          '提供 /config 或启动日志摘要（不含敏感值）说明当前环境、版本与关键开关，便于确认部署是否正确。',
        ],
        accept:
          '同一镜像不改一行代码即可在测试与生产运行；缺失必需环境变量时启动即失败并指出变量名；仓库与镜像历史中扫描不到密钥。',
        code: {
          lang: 'python',
          title: '启动时校验配置',
          code: `from functools import lru_cache
from pydantic import Field, PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="LEDGER_", extra="ignore")
    database_url: PostgresDsn
    secret_key: str = Field(min_length=32)
    log_level: str = "INFO"
    graceful_timeout_seconds: float = 20.0

@lru_cache
def get_settings() -> Settings:
    return Settings()

settings = get_settings()`,
        },
      },
      {
        id: 'container-image',
        title: '容器镜像：小、非 root、信号能送达',
        why: '臃肿的基础镜像拉取慢、攻击面大；root 进程一旦被攻破影响整个容器主机；shell 形式的启动命令会让 PID 1 变成 shell，SIGTERM 传不到 Python 进程。',
        how: [
          '使用多阶段构建或 uv 的镜像能力：构建阶段装依赖，运行阶段只复制虚拟环境与源码；用 .dockerignore 排除 .venv、.git、测试缓存与本地数据。',
          '固定基础镜像的版本甚至 digest；创建非 root 用户并以 USER 运行；只暴露必要端口。',
          '使用 exec 形式的启动命令（CMD ["uvicorn", ...]）或 tini/dumb-init，确保 PID 1 就是 Python 进程并能收到信号。',
          '把可变数据（SQLite 文件、上传目录）放到挂载卷，镜像本身只读；健康检查命令不依赖镜像里没有的 curl。',
        ],
        accept:
          '镜像以非 root 运行，大小可控且不含开发依赖；docker stop 能在超时内触发应用的优雅停机日志；数据目录挂载后重启数据不丢。',
        code: {
          lang: 'dockerfile',
          title: 'Dockerfile（多阶段 + 非 root + exec 形式）',
          code: `FROM python:3.12-slim AS builder
ENV UV_COMPILE_BYTECODE=1
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN pip install --no-cache-dir uv && uv sync --frozen --no-dev

FROM python:3.12-slim
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
RUN useradd --system --uid 10001 --create-home appuser
COPY --from=builder /app/.venv /app/.venv
COPY app ./app
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]`,
        },
      },
      {
        id: 'graceful-shutdown',
        title: '优雅停机：收到 SIGTERM 之后做什么',
        why: '滚动发布、缩容和节点维护都会发送 SIGTERM。如果进程立刻退出或忽略信号，进行中的请求被硬中断，用户看到 502，后台任务写到一半。',
        how: [
          '收到 SIGTERM 后先让就绪探针返回 503，停止接收新请求；给负载均衡一点时间把实例摘除。',
          '等待进行中的请求完成，最多等到宽限时间（小于编排系统的 terminationGracePeriodSeconds）；uvicorn 默认会处理信号并等待现有连接关闭，不要自己用 shell 包住进程。',
          '在应用关闭阶段停止后台任务和队列消费者：不再抢占新任务，当前任务在宽限期内完成或释放租约；关闭连接池与文件句柄。',
          '超过宽限期仍未完成的请求应被取消并清理；用集成测试或演练验证整个停机过程有日志、耗时在预期内、无半截写入。',
        ],
        accept:
          '向容器发送 SIGTERM 后日志显示停止接收新流量、等待在途请求并在超时内退出；滚动发布期间客户端没有因连接重置而失败。',
        code: {
          lang: 'python',
          title: 'lifespan：关闭时排空',
          code: `import asyncio
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app):
    app.state.draining = False
    pool = await create_pool(app.state.settings.database_url)
    app.state.pool = pool
    worker = asyncio.create_task(run_worker(app.state))
    try:
        yield
    finally:
        app.state.draining = True          # /readyz 从此返回 503
        worker.cancel()                    # 停止抢占新任务
        await asyncio.gather(worker, return_exceptions=True)
        await pool.close()                 # 释放数据库连接`,
        },
      },
      {
        id: 'migrations-deploy',
        title: '迁移与发布顺序：先兼容，再切换，最后清理',
        why: '新旧实例在滚动发布期间会同时运行。如果新版本启动时立即删掉旧列或改列类型，旧实例会当场报错，而镜像回滚并不能把数据变回来。',
        how: [
          '迁移作为发布流水线中的独立步骤，在应用新版本部署之前执行；应用启动时不自动跑破坏性 DDL。',
          '每次发布保持“新代码能跑在旧结构上、旧代码能跑在新结构上”：先加列（可空或带默认值）、双写、迁移数据，确认无旧实例后再删旧列。',
          '数据库变更向前兼容，应用回滚只是回滚镜像；不可逆的数据变更必须提前备份并有明确的恢复演练。',
          '滚动发布配合就绪探针与合理的 maxUnavailable，观察错误率与延迟，异常时立即暂停或回滚。',
        ],
        accept:
          '滚动发布过程中新旧版本同时在线不报错；回滚镜像不需要回滚数据库；迁移脚本在接近生产数据量的副本上验证过耗时与锁行为。',
        code: {
          lang: 'bash',
          title: '发布流水线顺序',
          code: `# 1. 备份或确认可恢复点
# 2. 执行向前兼容的迁移（独立步骤，失败则停止发布）
uv run alembic upgrade head

# 3. 滚动部署新版本镜像（就绪探针通过后才接流量）
# 4. 观察错误率、延迟与关键日志 10 分钟
# 5. 确认旧实例全部下线后，再单独发布"清理旧列"的迁移`,
        },
      },
      {
        id: 'runbooks',
        title: '发布检查清单与故障演练',
        why: '事故现场最缺的是冷静的顺序。把发布前检查、回滚步骤和常见故障的处置写成清单，能显著缩短恢复时间，也能暴露流程里缺失的自动化。',
        how: [
          '发布前检查：配置与密钥已注入、迁移已在预发验证、依赖服务健康、回滚版本可用、关键指标看板就绪。',
          '为常见故障准备手册：数据库连接耗尽、下游超时、磁盘写满、队列积压、误发布。每条手册写清确认信号与前三步操作。',
          '定期演练：主动发 SIGTERM 测试停机、断开数据库测试就绪探针、停掉一个 worker 观察任务重分配、回滚一次镜像。',
          '事故后做无责复盘，把根因转化为测试、告警、文档或流程改动，并跟踪到完成。',
        ],
        accept:
          '每个服务有至少一份发布检查清单与回滚步骤；最近一次停机与回滚演练有记录；复盘产生的行动项有负责人和截止时间。',
      },
    ],
    checklist: [
      {
        title: '配置来自环境且启动即校验',
        detail: '同一镜像可在多环境运行；缺失或非法配置启动失败并指出变量名；仓库与镜像里没有密钥。',
      },
      {
        title: '镜像非 root 且信号可达',
        detail: '多阶段构建、不含开发依赖与 .git；以非 root 运行；exec 形式启动命令；数据目录使用卷。',
      },
      {
        title: 'SIGTERM 优雅停机',
        detail: '停机时就绪探针返回 503，停止接收新请求并排空在途请求，后台任务与连接池有序关闭并在宽限期内退出。',
      },
      {
        title: '迁移与发布向前兼容',
        detail: '迁移是独立步骤，旧代码能跑在新结构上，滚动发布期间新旧版本并存无错误，应用回滚不需要回滚数据库。',
      },
      {
        title: '有发布清单与故障演练',
        detail: '发布前检查项、回滚步骤和常见故障手册齐全；至少演练过停机、依赖不可用与回滚。',
      },
    ],
    pitfalls: [
      '把密钥或生产数据库地址写进镜像或默认配置，镜像被推到公共仓库后凭据泄露。',
      '容器以 root 运行且 CMD 写成 shell 形式，SIGTERM 只发给 shell，进程被硬杀导致请求中断。',
      '应用启动时自动执行删列或改类型的迁移，滚动发布中旧实例还在线直接报错。',
      '把数据库文件放在容器可写层，容器重建后数据全部丢失。',
      '健康检查只返回 200 而不检查任何东西，或者检查太重导致高峰期探针本身超时。',
      '发布后没有观察窗口就宣布完成，异常在几分钟后才被用户发现。',
    ],
    references: [
      { label: 'Docker Python 指南', url: 'https://docs.docker.com/language/python/' },
      { label: 'The Twelve-Factor App', url: 'https://12factor.net/' },
      { label: 'uv Docker 指南', url: 'https://docs.astral.sh/uv/guides/integration/docker/' },
      { label: 'Python signal 文档', url: 'https://docs.python.org/3/library/signal.html' },
    ],
    relatedLessons: ['python-modules-env', 'python-dependency-injection', 'python-threads-processes'],
  },
  {
    slug: 'python-pandas-performance',
    order: 10,
    category: '数据',
    title: 'pandas 性能与内存：dtype、向量化、分块与引擎选型',
    subtitle: '先量再改：让分析脚本在真实数据量下仍然跑得动、看得懂、查得到瓶颈',
    level: '进阶',
    minutes: 24,
    summary:
      '教学数据只有 114 行时怎么写都快，数据涨到 500 万行后内存和耗时才会暴露问题。大多数“pandas 很慢”并不是 pandas 本身慢，而是 object 列、逐行 apply、无意复制整张宽表和反复重读 CSV 造成的。先学会测量，再按 dtype、向量化、读取边界与聚合顺序逐项优化，最后知道什么时候该换 DuckDB 或 Polars。',
    scenario:
      '一份 300 万行的订单明细让分析脚本在 16 GB 内存的机器上直接 OOM。排查发现：所有列都用默认类型读入，商品名与地区变成高内存 object；新增“星期几”时写了 df.apply(lambda row: row["order_date"].weekday(), axis=1)；为了加一列又对整张 40 列宽表做了三次 copy()；中间结果每次运行都重新 read_csv 一遍。把列类型收紧、改成向量化计算、只保留需要的列并用 Parquet 缓存后，内存降到原来的四分之一，运行时间从 8 分钟降到 25 秒。',
    outcomes: [
      '用 info(memory_usage="deep")、df.memory_usage 与时间测量定位内存与耗时瓶颈，而不是凭感觉优化',
      '为低基数字符串列选择 category、为整数与浮点选择最小够用 dtype、为时间列选择 datetime，并理解可空类型的代价',
      '用向量化表达式、where / mask、cut 与 groupby 命名聚合替代逐行 apply 与 Python 循环',
      '按分析目标只读需要的列与行，使用 usecols、dtype、分块读取与 Parquet 列裁剪',
      '理解 pandas、Polars 与 DuckDB 的适用边界，能为“中等数据单机分析”选择合理引擎并交叉验证结果',
    ],
    sections: [
      {
        id: 'dtypes-memory',
        title: '先量再改：看懂 dtype 与内存占用',
        why: 'pandas 的 object 列每个元素都是指向 Python 对象的指针，字符串还带完整对象头；一个 300 万行的短字符串列能吃掉几百 MB。不先看 dtype 和内存分布就动手优化，往往优化了不占内存的列，却留下真正的瓶颈。',
        how: [
          '读取后立即运行 df.info(memory_usage="deep") 与 df.memory_usage(deep=True).sort_values(ascending=False)，确认哪几列占用最多。',
          '低基数且重复率高的字符串列（地区、渠道、状态、品类）转成 category；高基数列（订单号、SKU）保持字符串，不要转 category。',
          '数值列选择最小够用的 dtype：小整数用 int8 / int16，可能缺失的整数用 Int64 可空类型，避免所有整数都默认 int64；浮点列确认精度需求后再考虑 float32。',
          '把优化前后封装成一个小基准函数，同时记录 shape、内存与关键步骤耗时，避免“感觉变快了”却没有数据支撑。',
        ],
        accept:
          '脚本开头打印或记录深内存占用，优化后同一输入的内存与耗时可量化对比；category 列集合在数据字典中有明确枚举，数值列不会因 dtype 溢出或丢失精度。',
        code: {
          lang: 'python',
          title: '内存体检与 dtype 收紧',
          code: `import pandas as pd

orders = pd.read_csv("data/orders.csv", dtype=str, keep_default_na=False)
before = orders.memory_usage(deep=True).sort_values(ascending=False)
print(before.head(5))

for column in ("region", "channel", "status"):
    orders[column] = orders[column].str.strip().str.lower().astype("category")

orders["quantity"] = pd.to_numeric(orders["quantity"], errors="coerce").astype("Int16")
orders["order_date"] = pd.to_datetime(
    orders["order_date"].str.replace("/", "-", regex=False), errors="coerce"
)
after = orders.memory_usage(deep=True).sum()
print(f"memory: {before.sum() / 1024:.1f} KB -> {after / 1024:.1f} KB")`,
        },
      },
      {
        id: 'vectorized-ops',
        title: '向量化：让循环留在底层数组',
        why: 'apply(axis=1) 每行都要把 Series 包装成 Python 对象、调用一次函数、再拼回结果，耗时通常是向量化表达式的几十到上百倍；行循环还迫使 pandas 在 object 与数值类型之间反复转换。',
        how: [
          '优先用列级运算、布尔掩码、where / mask、clip、between 与内置字符串/时间访问器（.str、.dt）。',
          '多条件分段用 np.select 或 pd.cut 替代逐行 if/elif；日期特征直接用 .dt.day_of_week、.dt.month，不要 apply 取属性。',
          '确实需要复杂逐行逻辑时，先看能否写成少量列运算；只有调用外部库或跨多列强耦合的计算才考虑 apply，或改用列表推导后一次性构造列。',
          '注意链式赋值在 Copy-on-Write 下不生效；修改列用 df.loc[mask, col] = ... 或 assign 生成新表。',
        ],
        accept:
          '热点路径中没有 apply(axis=1) 与 iterrows；派生列全部来自列级表达式或映射字典；有测试对比向量化结果与小样本逐行参考实现一致。',
        code: {
          lang: 'python',
          title: '从 apply 改成向量化',
          code: `import numpy as np

# 慢：逐行 apply，每次都要构造 Series
# orders["weekday"] = orders.apply(lambda row: row["order_date"].weekday(), axis=1)

# 快：直接使用 dt 访问器与向量化条件
orders["weekday"] = orders["order_date"].dt.day_of_week
orders["amount_cents"] = (
    pd.to_numeric(orders["unit_price"], errors="coerce") * 100
).round().astype("Int64") * orders["quantity"]

conditions = [
    orders["status"].eq("paid"),
    orders["status"].eq("refunded"),
]
orders["sign"] = np.select(conditions, [1, -1], default=0).astype("int8")`,
        },
      },
      {
        id: 'chunked-io',
        title: '读取边界：少读、早停、换格式',
        why: '很多脚本 80% 的时间花在读 CSV 上：读入了 40 列却只用 6 列、每次运行都重读原始文本、把中间结果反复 parse 成对象。CSV 是行式文本，没有 schema，也没有压缩，不适合作为分析管线的中间层。',
        how: [
          '用 usecols 只读需要的列，用 dtype 显式指定列类型避免推断，用 nrows 做小样本试跑；需要按条件抽样时用 chunksize 逐块过滤后拼接。',
          '大文件转成 Parquet 作为中间产物：带 schema、列裁剪与谓词下推，DuckDB、pandas、Polars 都能直接读，读取速度通常比 CSV 快一个数量级。',
          '原始 CSV 只读一次；清洗后的结果写 Parquet，后续聚合从 Parquet 读，避免每次重跑都重新解析脏文本。',
          '按需排序并设置索引只对过滤/连接真正受益的场景有意义；不要盲目 set_index，索引本身也占内存。',
        ],
        accept:
          '读取原始 CSV 时列出 usecols 与 dtype；分析中间层使用 Parquet；有测试确认列裁剪后结果与全量读取一致，分块读取与一次性读取的行数、金额合计相同。',
        code: {
          lang: 'python',
          title: '列裁剪、分块与 Parquet 缓存',
          code: `import pandas as pd

# 1) 只读需要的列，显式声明 dtype
usecols = ["order_id", "order_date", "sku", "quantity", "unit_price", "status"]
orders = pd.read_csv("data/orders.csv", usecols=usecols, dtype=str, keep_default_na=False)

# 2) 超大文件按块处理，块内先过滤再拼接
kept = []
for chunk in pd.read_csv("orders_2025.csv", usecols=usecols, dtype=str, chunksize=200_000):
    kept.append(chunk.loc[chunk["status"].str.lower().eq("paid")])
paid = pd.concat(kept, ignore_index=True)

# 3) 清洗结果写 Parquet，后续直接从列式文件读取
paid.to_parquet("cache/paid_orders.parquet", index=False)
again = pd.read_parquet("cache/paid_orders.parquet", columns=["order_id", "quantity"])
assert len(again) == len(paid)`,
        },
      },
      {
        id: 'groupby-optimization',
        title: '聚合与连接的性能陷阱',
        why: 'groupby 本身通常很快，慢在 Python 自定义聚合函数、在 groupby 里反复过滤、以及连接时键的 dtype 不一致导致无法高效哈希甚至悄悄膨胀。更隐蔽的是连接前没有检查主键唯一性，结果错了却以为只是慢。',
        how: [
          '优先使用内置聚合（sum、count、size、nunique、min、max）与命名聚合；必须自定义时先尝试向量化派生列再 sum/mean，把 Python 函数留给真正的最后一步。',
          '连接键两侧保持相同 dtype（例如都是 category 或都是 string），连接前检查右表主键唯一并写 validate="many_to_one"；大表连接前先用 usecols 去掉无关列。',
          '高基数分组（如按订单号）尽量先聚合到目标粒度，再做多对一连接；需要透视时先用 groupby + unstack 替代带复杂 aggfunc 的 pivot_table 以减少重复计算。',
          '对同一张表的多步派生使用 assign 链或显式中间变量，避免为了加一列反复复制整张宽表；只保留后续需要的列。',
        ],
        accept:
          '聚合热点中没有 lambda 或 Python 函数形式的 sum/mean；所有连接都声明 validate 并通过主键唯一性断言；优化前后的 KPI 与各维度合计完全一致。',
        code: {
          lang: 'python',
          title: '命名聚合替代 apply',
          code: `# 慢：每个分组都执行一次 Python 函数
# result = orders.groupby("region").apply(lambda g: g.loc[g["status"] == "paid", "amount"].sum())

# 快：先派生符号列，再用内置 sum 聚合
summary = (
    orders.groupby("region", observed=True, as_index=False)
    .agg(
        orders=("order_id", "size"),
        paid_orders=("is_paid", "sum"),
        net_revenue_cents=("net_revenue_cents", "sum"),
        net_profit_cents=("net_profit_cents", "sum"),
    )
    .sort_values("net_revenue_cents", ascending=False, kind="mergesort")
)
assert int(summary["net_revenue_cents"].sum()) == int(orders["net_revenue_cents"].sum())`,
        },
      },
      {
        id: 'polars-duckdb-choice',
        title: '选型：pandas、Polars 与 DuckDB 各管哪一段',
        why: '把所有问题都塞进 pandas 会写出大量内存副本，把所有问题都推给数据库又会让简单清洗变得笨重。理解三者的执行模型与边界，才能在“单机中等数据”场景下选对工具，并用交叉验证保证结果一致。',
        how: [
          'pandas：生态最广、交互式探索和小到中等数据（能舒适放进内存）的首选，配合 NumPy、matplotlib 和各类文件格式；多线程受 Python 层限制，复杂链式操作容易产生中间副本。',
          'Polars：列式、多线程、惰性查询（LazyFrame），适合单机较大数据与链式表达式清洗，内存控制更好；API 与 pandas 不同，团队需要适应成本。',
          'DuckDB：用 SQL 直接查 Parquet/CSV，聚合与连接由向量化执行引擎完成，适合“SQL 更自然”的汇总、跨文件扫描与独立复算；不需要启动服务。',
          '无论选谁，都用小样本手算结果或另一引擎做交叉验证；关键指标必须一致，差异要能解释到具体订单或行。',
        ],
        accept:
          '团队在 README 或数据字典里写明主引擎与适用边界；关键指标至少有一条独立路径复算（如 DuckDB SQL 对 pandas）；新成员能按文档在 10 分钟内跑出相同结果。',
        code: {
          lang: 'python',
          title: '用 DuckDB 直接汇总 Parquet',
          code: `import duckdb

con = duckdb.connect()
result = con.execute(
    """
    SELECT category,
           SUM(CASE WHEN status = 'paid' THEN amount_cents ELSE 0 END)
             - SUM(CASE WHEN status = 'refunded' THEN amount_cents ELSE 0 END) AS net_revenue_cents
    FROM read_parquet('reports/clean_orders.parquet')
    GROUP BY category
    ORDER BY net_revenue_cents DESC
    """
).fetchdf()
print(result)`,
        },
      },
    ],
    checklist: [
      {
        title: '先测量再优化',
        detail: '记录优化前后的 shape、深内存占用与关键步骤耗时；优化目标来自数据而不是直觉。',
      },
      {
        title: 'dtype 收紧且可解释',
        detail: '低基数字符串列为 category，数值列选最小够用类型，时间列为 datetime；可空类型不会悄悄溢出或丢精度。',
      },
      {
        title: '热点路径向量化',
        detail: '清洗与派生列不使用 apply(axis=1) 或 iterrows；自定义聚合已改写为派生列 + 内置聚合。',
      },
      {
        title: '读取边界清晰',
        detail: '原始 CSV 只读一次并显式声明 usecols 与 dtype；分析中间层使用 Parquet；分块读取结果与全量一致。',
      },
      {
        title: '引擎选型有依据并交叉验证',
        detail: '明确 pandas / Polars / DuckDB 的分工；关键指标至少有一条独立路径复算且结果一致。',
      },
    ],
    pitfalls: [
      '只凭“感觉慢”就上多进程或换引擎，没有先看 dtype 与内存占用，结果瓶颈其实在读 CSV 或逐行 apply。',
      '把订单号、SKU 这类高基数字符串列转成 category，类别数爆炸反而更慢、更占内存。',
      '用 float32 存金额或大整数 ID 导致精度丢失，对账时出现几分钱或编号对不上的差异。',
      '在 groupby 里对每个分组调用 Python 函数并做过滤，数据量一大就退化成慢速行循环。',
      '连接键两侧 dtype 不一致（category 与 object、int 与 str），导致报错、隐式转换或连接结果异常。',
      '用 Polars 或 DuckDB 重写后没有和原 pandas 指标交叉验证，优化了速度却改了口径。',
    ],
    references: [
      { label: 'pandas 用户指南：Scaling to large datasets', url: 'https://pandas.pydata.org/docs/user_guide/scale.html' },
      { label: 'pandas 用户指南：Categorical data', url: 'https://pandas.pydata.org/docs/user_guide/categorical.html' },
      { label: 'Polars 用户指南：Lazy API', url: 'https://docs.pola.rs/user-guide/lazy/' },
      { label: 'DuckDB 官方文档：查询 Parquet', url: 'https://duckdb.org/docs/stable/data/parquet/overview' },
    ],
    relatedLessons: ['python-pandas-model', 'python-data-cleaning', 'python-groupby-merge'],
  },
  {
    slug: 'python-analytics-reproducibility',
    order: 11,
    category: '数据',
    title: '数据分析可复现交付：口径契约、质量门禁与独立复算',
    subtitle: '从“我电脑上跑出来了”到“任何人任何时候跑出来都一样，而且能被验证”',
    level: '实战',
    minutes: 25,
    summary:
      '分析结果要被业务和财务信任，必须回答三个问题：输入是哪一版、口径是什么、结果有没有被独立方法验证。把指标口径写成文档与测试，把金额、时间窗口和舍入规则固定下来，用质量门禁与独立复算拦住错误，再通过确定性产物与输入指纹让每次运行都可追溯、可复现。',
    scenario:
      '周会上两个团队对同一周的净收入给出了相差 4,757.75 元的两个数字。一个团队把退款订单整行剔除，另一个团队按“支付减退款”冲减；一个用成交额做 AOV 分母，另一个用了全部有效订单。更糟的是，报告里的图表在同事电脑上中文全是方块，重跑后滚动均值末位还差 1 分，没人能说清哪份报告对应哪一版原始 CSV。',
    outcomes: [
      '把净收入、成交额、AOV、退款率、净毛利率等指标写成明确的契约：公式、状态口径、分母、舍入与边界处理',
      '用整数分、Decimal 与固定排序规则消除浮点误差和不确定性，让同一输入重复运行产物字节一致',
      '设计质量门禁：维度守恒、恒等式与独立复算全部通过才允许生成最终报告，失败即非零退出',
      '用 Parquet + DuckDB 建立与 pandas 独立的复算路径，并记录输入文件 SHA-256 等血缘信息',
      '把运行命令、测试、产物清单与调度方式写进 README 和报告，让交付可交接、可审计、可自动化',
    ],
    sections: [
      {
        id: 'metric-contract',
        title: '指标契约：把口径写在代码之前',
        why: '“净收入”三个字在不同团队脑子里可能是完全不同的公式：是否扣退款、取消订单算不算、退款要不要冲成本、AOV 分母是谁。口径只存在于某个人脑子里或散落在多个 if 里，换个人重写就一定会出现第二个版本。',
        how: [
          '为每个指标写一张口径卡片：业务含义、公式、包含哪些状态、分母是什么、金额单位、舍入方式、分母为零时返回什么。',
          '把状态映射集中到一处（如 SIGN 字典与 is_sale 布尔列），所有聚合从派生列出发，不在每个报表函数里重复判断状态。',
          '比率一律先聚合分子与分母、最后一步再相除；禁止对分组比率再取平均，也禁止用订单数代替金额做金额口径的分母。',
          '为每个指标写至少一个可以手算的小样本测试，并给样例数据记录基准数字；口径变更必须同时改文档、测试与基准。',
        ],
        accept:
          'README 或数据字典中能找到每个对外指标的完整定义与示例；代码中状态口径只有一个来源；核心指标有手算单元测试与样例数据基准断言。',
        code: {
          lang: 'python',
          title: '把口径写成可执行断言',
          code: `from decimal import Decimal, ROUND_HALF_UP

paid = df["status"] == "paid"
refunded = df["status"] == "refunded"
paid_revenue = int(df.loc[paid, "gross_amount_cents"].sum())
refunded_amount = int(df.loc[refunded, "gross_amount_cents"].sum())

gross_revenue = paid_revenue + refunded_amount   # 成交额：曾经成交的金额
net_revenue = paid_revenue - refunded_amount     # 净收入：支付减退款
sale_orders = int((paid | refunded).sum())       # AOV 分母：成交订单数

aov_cents = int((Decimal(gross_revenue) / Decimal(sale_orders)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))

def ratio(numerator: int, denominator: int) -> float:
    if denominator == 0:
        return 0.0
    value = Decimal(numerator) / Decimal(denominator)
    return float(value.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP))

refund_rate = ratio(refunded_amount, gross_revenue)
net_margin = ratio(net_profit_cents, net_revenue)

# 样例数据基准：口径一旦变化，这些断言会立刻提醒你
assert net_revenue == 3_348_705
assert aov_cents == 43_880
assert refund_rate == 0.1106
assert net_margin == 0.4835`,
        },
      },
      {
        id: 'deterministic-artifacts',
        title: '确定性产物：整数分、Decimal 与固定元数据',
        why: '同一份代码、同一份输入，两次运行生成的文件哈希不同，就无法用字节比较证明“结果没变”。不稳定的来源通常藏在细节里：浮点累加与舍入、并列排序不稳定、JSON/PNG 写入当前时间、CSV 换行符随平台变化。',
        how: [
          '金额全程以整数“分”存储和聚合，乘除与展示时才用 Decimal 并显式指定 ROUND_HALF_UP；不要用 float 做最终金额累计或滚动均值。',
          '所有排序都带确定性 tie-break 键（如金额降序 + SKU 升序），使用稳定排序；去重排序带 updated_at 与源行号。',
          '不把当前时间、随机数或本机路径写进可复现产物；需要血缘时写输入文件名与 SHA-256、依赖版本和固定参数。',
          '固定输出格式：CSV 用 UTF-8 与 lineterminator="\\n"，JSON 用 ensure_ascii=False、indent=2 与固定键顺序，matplotlib 用 Agg 后端并固定 PNG 元数据，保存后关闭 figure。',
        ],
        accept:
          '连续运行两次流水线，报告、JSON、CSV、Parquet 与 PNG 的关键产物字节一致，并有自动化测试做字节比较；滚动均值等含除法的计算有 .5 分边界测试。',
        code: {
          lang: 'python',
          title: '稳定排序与固定输出',
          code: `import json
import matplotlib
matplotlib.use("Agg")          # 在 import pyplot 之前设置
import matplotlib.pyplot as plt

# 确定性排序：主键 + tie-break
top = (
    products.sort_values(["net_revenue_cents", "sku"], ascending=[False, True], kind="mergesort")
    .head(5)
    .reset_index(drop=True)
)

# 不写运行时间，只写固定结构
summary = json.dumps({"kpis": kpis, "top_products": top.to_dict("records")}, ensure_ascii=False, indent=2)

fig, ax = plt.subplots(figsize=(9, 4.5), dpi=120)
ax.plot(labels, revenue_yuan, marker="o")
ax.set_title("Weekly Net Revenue")
fig.tight_layout()
fig.savefig("reports/figures/weekly_revenue.png", format="png", metadata={"Software": "RetailPulse pipeline"})
plt.close(fig)`,
        },
      },
      {
        id: 'quality-gates',
        title: '质量门禁：不通过就不发布',
        why: '报表算错时最危险的不是报错，而是它看起来一切正常。连接膨胀、漏掉一列、空周被跳过、退款没冲成本，这些错误都不会让程序崩溃，只会安静地给出一个“合理的”错误数字。',
        how: [
          '为每个维度汇总写守恒断言：品类、周度、地区渠道、透视表合计的净收入之和必须等于整体 KPI；清洗前后满足 有效 + 拒绝 + 去重 = 原始行数。',
          '校验收入恒等式与关键边界：paid − refunded = net，分母为 0 时比率为 0，空周补 0 且周网格连续。',
          '把所有校验结果写入 quality_report.json（布尔值 + all_passed），并附上清洗统计与输入文件指纹；校验先于最终报告生成。',
          '任一校验失败立即抛错并让 CLI 返回非零退出码；报告只在全部校验通过后原子发布，失败时保留上次成功产物，本次诊断写入同级 `<out_dir>-failed/`（默认 `reports-failed/`）目录，不生成最终报告。',
        ],
        accept:
          '质量报告列出全部校验项且每项可解释；人为破坏任一维度合计或收入恒等式时流水线失败并返回非零退出码；CI 或调度器根据退出码阻止发布。',
        code: {
          lang: 'python',
          title: '守恒校验与质量报告',
          code: `kpi_net = int(kpis["net_revenue_cents"])
checks = {
    "category_net_revenue_matches_kpi": int(categories["net_revenue_cents"].sum()) == kpi_net,
    "weekly_net_revenue_matches_kpi": int(weekly["net_revenue_cents"].sum()) == kpi_net,
    "region_channel_net_revenue_matches_kpi": int(regions["net_revenue_cents"].sum()) == kpi_net,
    "revenue_identity_holds": int(kpis["paid_revenue_cents"]) - int(kpis["refunded_amount_cents"]) == kpi_net,
    "duckdb_matches_pandas": bool(verification["matched"]),
}
quality_report = {
    "cleaning": cleaning.stats,
    "checks": checks,
    "all_passed": all(checks.values()),
    "lineage": {"orders_sha256": sha256_file(orders_path), "products_sha256": sha256_file(products_path)},
}
failed = [name for name, passed in checks.items() if not passed]
if failed:
    raise RuntimeError(f"数据校验未通过：{', '.join(failed)}")`,
        },
      },
      {
        id: 'independent-recompute',
        title: '独立复算：换一条路径再算一遍',
        why: '用同一个 pandas 函数把同一份 CSV 算两遍，只能证明结果可重复，不能证明口径正确。如果代码本身把退款算错了，跑一百遍还是同一个错误数字。独立复算要求换引擎、换实现，让两条路径互相纠错。',
        how: [
          '共享经过验证的清洗明细（CSV 与 Parquet）和商品目录，但从这里分叉：pandas 路径负责指标与报告，DuckDB 路径用 SQL 独立重算。',
          'DuckDB 直接 read_parquet 读列式明细，重新按状态计算净收入，并连接商品目录复算品类净收入；不要复用 pandas 的派生结果列，否则错误会一起被带过去。',
          '把两边的结果与差异写入 duckdb_verification.json，包括引擎版本、校验行数、双方数值与 matched 布尔值；差异不为 0 即失败。',
          '独立复算只用于关键口径与合计，不必重写所有报表；把复算 SQL 当作可执行的口径文档，与指标契约保持一致。',
        ],
        accept:
          'DuckDB 从 Parquet 独立复算的整体与品类净收入与 pandas 完全一致；差异出现时校验失败；复算 SQL 在仓库中可读、可单独运行并附在报告或文档里。',
        code: {
          lang: 'python',
          title: 'DuckDB 读 Parquet 独立复算',
          code: `import duckdb

con = duckdb.connect()
try:
    row = con.execute(
        """
        WITH orders AS (
            SELECT * FROM read_parquet(?)
        )
        SELECT
            COUNT(*) AS rows_checked,
            CAST(SUM(CASE WHEN status = 'paid' THEN unit_price_cents * quantity ELSE 0 END) AS BIGINT)
              - CAST(SUM(CASE WHEN status = 'refunded' THEN unit_price_cents * quantity ELSE 0 END) AS BIGINT)
                AS net_revenue_cents
        FROM orders
        """,
        ["reports/clean_orders.parquet"],
    ).fetchone()
finally:
    con.close()

rows_checked, duckdb_net = int(row[0]), int(row[1])
assert rows_checked == kpis["valid_orders"]
assert duckdb_net == kpis["net_revenue_cents"]`,
        },
      },
      {
        id: 'delivery-runbook',
        title: '交付清单与自动化：让下一个人能复现',
        why: '分析交付最常见的失败不是算错，而是“只有作者能跑”：依赖没写版本、运行命令只在聊天记录里、Notebook 要按乱序执行、输入文件没有留指纹。一周后数据更新，没人能重现当初那份报告。',
        how: [
          '把运行方式写进 README 与报告：环境要求、安装命令、一条命令跑流水线、一条命令跑测试、产物清单与每项产物说明。',
          '用 pyproject.toml 固定 pytest 配置与依赖下限，提供 requirements.txt 或锁文件；CI 中执行测试 + 流水线 + 关键产物字节一致性检查。',
          '输出目录（如 reports/）视为可重新生成的产物，加入 .gitignore；需要归档时按日期或输入指纹保存目录，而不是把最新结果硬编码进代码。',
          '把流水线接入调度器（CI 定时任务、任务计划程序或 Airflow 等）时，以退出码判断成功与否，失败告警并保留质量报告与拒绝明细。',
        ],
        accept:
          '新成员按 README 从零创建虚拟环境后能跑出与样例基准一致的结果；CI 自动跑测试与流水线；报告与 README 写清全部命令、产物与已知边界。',
        code: {
          lang: 'bash',
          title: '交付命令清单',
          code: `# 1. 创建环境并安装依赖
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\\Scripts\\Activate.ps1
python -m pip install -r requirements.txt

# 2. 运行测试（清洗、指标、报告、流水线与 CLI）
python -m pytest -q

# 3. 运行完整流水线，产物写入 reports/
python -m retail_analytics run

# 4. 检查关键产物
ls reports/report.md reports/kpi_summary.json reports/quality_report.json reports/duckdb_verification.json`,
        },
      },
    ],
    checklist: [
      {
        title: '指标口径写成契约',
        detail: '每个对外指标有公式、状态范围、分母、金额单位、舍入与零分母处理；状态映射集中在唯一位置。',
      },
      {
        title: '产物确定性可验证',
        detail: '金额用整数分与 Decimal；排序有 tie-break；产物不写运行时间；连续两次运行关键文件字节一致。',
      },
      {
        title: '质量门禁先于报告',
        detail: '三个维度守恒、收入恒等式与独立复算全部通过才生成并原子发布最终报告；失败抛错、返回非零退出码，并在独立失败目录保留诊断。',
      },
      {
        title: '独立复算换引擎换实现',
        detail: 'DuckDB 直接读 Parquet 复算整体与品类净收入，不复用 pandas 派生列；复算结果写入 JSON 并断言一致。',
      },
      {
        title: '交付可交接可自动化',
        detail: 'README 写明环境、安装、运行与测试命令及产物清单；CI 跑测试与流水线；reports/ 可重新生成并忽略提交。',
      },
    ],
    pitfalls: [
      '口径只存在于口头或某个 Notebook 单元格，代码里多处重复 if 判断状态，改了一处漏了另一处。',
      '用 float 累计金额或对滚动均值直接 round()，重复运行末位差 1 分，却找不到是哪一步引入的。',
      '把当前时间戳写进 JSON、PNG 元数据或报告，导致每次运行产物哈希都不同，无法用字节比较验证。',
      '先写最终报告再做校验，校验失败时错误报告已经被转发或归档。',
      '只用 pandas 自己再算一遍就宣称完成独立复算，系统性口径错误被原样复制。',
      '把 reports/ 提交进仓库或把某次运行结果硬编码进代码，输入更新后无人知道当前数字来自哪一版数据。',
    ],
    references: [
      { label: 'DuckDB 官方文档：Parquet 概览', url: 'https://duckdb.org/docs/stable/data/parquet/overview' },
      { label: 'pandas 用户指南：Copy-on-Write', url: 'https://pandas.pydata.org/docs/user_guide/copy_on_write.html' },
      { label: 'matplotlib 官方文档：后端与保存图形', url: 'https://matplotlib.org/stable/users/explain/figure/backends.html' },
      { label: 'The Twelve-Factor App：可复现构建与配置', url: 'https://12factor.net/' },
    ],
    relatedLessons: [
      'python-analytics-delivery',
      'python-data-cleaning',
      'python-time-series',
      'python-test-strategy',
    ],
  },
  {
    slug: 'python-pandas-data-quality',
    order: 12,
    category: '数据',
    title: 'pandas 数据质量：缺失值、dtype 与连接基数',
    subtitle: '把“悄悄变错”的脏数据拦在聚合之前：缺失审计、可空类型、主键契约与行膨胀对账',
    level: '进阶',
    minutes: 22,
    summary:
      '数据质量问题最危险的地方在于它往往不报错：一个空值把整数列变成 float64，一次无约束的 left merge 让金额翻倍，一次 dropna 又悄悄丢掉了未命中订单。这个专题把缺失值、dtype 与连接基数当作可执行契约：先审计数量与比例，再按列策略处理缺失并声明可空类型；连接前规范化并唯一性校验主键，连接后用 indicator 与行数、金额守恒对账，最后把清洗统计写进质量报告和测试。',
    scenario:
      '月底对账时，品类净收入比整体 KPI 多了 4,200 元，可脚本没有任何报错。排查发现商品目录里同一个 SKU 被录入了两次，左连接把 12 笔订单复制成了 24 行；同时订单表里一个空 quantity 把计数列推成了 float64，渠道列被整表 fillna(0) 后汇总表里凭空多出一个“渠道 0”；还有 3 个带尾随空格的 SKU 没匹配上，被后续 dropna 静默删除。行膨胀和行丢失同时发生，直到逐项对账才找到源头。',
    outcomes: [
      '用 isna 与空串审计把缺失量化到列，并按度量、维度、主键分别制定丢弃、填充或保留策略',
      '用 Int64、boolean、string 与 category 固定 dtype 边界，避免空值导致整数、编号和金额类型失真',
      '在连接前规范化连接键并检查右表主键唯一性，用 validate 把连接基数写成运行时可执行契约',
      '用 indicator、行数差与金额合计守恒发现行膨胀、未命中和重复计数，并保留可追溯的去重依据',
      '把缺失率、拒绝行数、去重行数与连接审计写入 quality report 与自动化测试',
    ],
    sections: [
      {
        id: 'missing-audit',
        title: '缺失审计：先量化，再决定丢弃、填充还是保留',
        why: '缺失值不是一种值：None、NaN、pd.NA 和去空白后为空的字符串，在业务上可能代表“没采到”“不适用”或“用户未填”。不先统计每列缺失数量与比例就直接 fillna(0)，会把“不知道”变成真实的 0 元、0 件，悄悄改变均值、退款率与渠道分布。',
        how: [
          '读取后立即输出每列缺失数量、缺失比例与 dtype，并把比例异常（如超过 20%）的列列为质量问题，而不是静默填补。',
          '按列角色制定策略：主键或时间戳缺失直接进入拒绝明细；维度缺失填“未知”并记录填充行数；度量缺失只有业务确认“无发生额”时才填 0。',
          '文本列同时检查 None、空白字符串与字面量 “NA”/“null”，统一规范化后再判断是否缺失。',
          '需要区分“真实值”与“填充值”时新增 was_missing 布尔列，不要填完之后再也无法追溯。',
        ],
        accept:
          '每张原始表都有一份缺失审计结果；每列缺失都有明确业务策略与测试覆盖；填充后能报告填充行数与比例，且没有出现 0、空串或 “nan” 这样的假维度成员。',
        code: {
          lang: 'python',
          title: '逐列缺失数量、比例与 dtype 审计',
          code: `import pandas as pd

orders = pd.DataFrame(
    {
        "order_id": ["A1", "A2", "A3", "A4"],
        "region": ["华东", None, "华南", "   "],
        "channel": ["online", "offline", None, "online"],
        "quantity": [2, None, 3, 1],
        "amount_cents": [19900, 8500, None, 12000],
    }
)
missing = pd.DataFrame(
    {
        "missing": orders.isna().sum(),
        "rate": orders.isna().mean().round(4),
        "dtype": orders.dtypes.astype(str),
    }
)
print(missing.loc[["region", "quantity", "amount_cents"]].to_dict("index"))`,
        },
      },
      {
        id: 'nullable-dtypes',
        title: 'dtype 契约：Int64、boolean、string 与 category',
        why: '旧式 int64 和 bool 不能表示缺失，只要混进一个 None，整数列就会被提升为 float64，订单号、数量甚至金额都可能带小数点；object 列则混合了字符串、数字与空值，排序、比较和导出都可能出现意外结果。',
        how: [
          '读取时先显式声明文本与主键列为 string，避免前导零丢失与编号被推断成数值；解析失败的值进入拒绝明细。',
          '可能包含缺失的整数与布尔列使用扩展 dtype：Int64、boolean；它们保留整数/布尔语义，同时允许 pd.NA。',
          'category 只用于取值集合稳定、低基数的维度（地区、渠道、状态）；高基数编号保持 string，转换前后用 memory_usage(deep=True) 实测内存。',
          '在流水线入口对关键列 dtype 写断言，合并或导出前检查 dtype 未被意外改写。',
        ],
        accept:
          '关键整数、布尔和编号列在包含缺失时仍保持明确 dtype；导出结果中编号不出现 .0；category 仅用于低基数列，并有内存对比记录与新增类别时的刷新策略。',
        code: {
          lang: 'python',
          title: '可空整数与类别维度显式声明',
          code: `import pandas as pd

orders = pd.DataFrame(
    {
        "order_id": ["ORD-001", "ORD-002", "ORD-003"],
        "region": ["华东", None, "华南"],
        "quantity": [2, None, 3],
    }
)
orders["order_id"] = orders["order_id"].astype("string")
orders["region"] = orders["region"].fillna("未知").astype("category")
orders["quantity"] = pd.to_numeric(orders["quantity"], errors="coerce").astype("Int64")
print(orders.dtypes.astype(str).to_dict())
print(int(orders["quantity"].sum()))`,
        },
      },
      {
        id: 'merge-keys',
        title: '连接前审计主键：唯一性、空键与格式规范化',
        why: 'pandas 的 merge 默认不做基数校验：右表同一个键出现两行，左表对应行会被复制两份；两个 NaN 键还会彼此匹配，把两条毫不相干的记录连在一起。键的格式差异（大小写、空格、前导零）则会造成大量未命中，却不会报错。',
        how: [
          '连接前统一规范化连接键：去首尾空格、统一大小写、统一前导零规则，并把空白串视为缺失。',
          '断言右表（维表）连接键非空且唯一；对一张多行明细表，声明它按连接键的预期粒度。',
          '检查左表连接键缺失比例，缺失键的行进入拒绝明细，不参与连接，也不依赖 NaN 匹配行为。',
          '发现重复键时输出重复键清单与行数，交由数据源或明确去重规则处理，不在 merge 里随手 drop_duplicates。',
        ],
        accept:
          '每次 merge 前都有键规范化与唯一性检查；重复键能被定位到具体键值并触发失败或拒绝；连接键缺失行有拒绝原因，且没有 NaN 与 NaN 相互匹配的记录。',
        code: {
          lang: 'python',
          title: '规范化商品键并定位重复 SKU',
          code: `import pandas as pd

orders = pd.DataFrame({"order_id": ["A1", "A2", "A3"], "sku": ["SKU-1", "sku-2 ", "SKU-3"]})
products = pd.DataFrame({"sku": ["SKU-1", "SKU-2", "SKU-1"], "category": ["数码", "家居", "配件"]})

def normalize_key(series: pd.Series) -> pd.Series:
    return series.astype("string").str.strip().str.upper()

orders["sku_key"] = normalize_key(orders["sku"])
products["sku_key"] = normalize_key(products["sku"])
assert products["sku_key"].notna().all()
duplicates = (
    products.loc[products["sku_key"].duplicated(keep=False), "sku_key"].drop_duplicates().tolist()
)
print(duplicates)
print(orders["sku_key"].tolist())`,
        },
      },
      {
        id: 'fanout-reconciliation',
        title: '连接后对账：行数、金额守恒与未命中',
        why: '行膨胀往往不会抛错，只会让下游汇总“看起来合理”地变大；而 inner join 或连接后的 dropna 又会悄悄丢掉未命中行。只检查结果非空远远不够，必须把连接前后的行数、金额与未命中一起对账。',
        how: [
          '连接时显式写 validate="many_to_one" 或 "one_to_one"，让重复键在运行时立刻抛出 MergeError。',
          '左连接加 indicator=True，统计 both、left_only 行数与金额；未命中行保留并写入质量问题，不直接丢弃。',
          '连接前后断言左表行数与金额合计守恒；如果业务确实是一对多展开，先计算期望行数，并把金额先聚合到目标粒度再连接。',
          '确需去重时写明保留依据（如更新时间最新、源行号靠后）、丢弃行数与金额差，并写入清洗统计。',
        ],
        accept:
          '所有事实表补维度的连接都有基数声明、未命中统计与行数/金额守恒断言；人为在维表复制一行会让流水线立即失败，而不是生成翻倍报表。',
        code: {
          lang: 'python',
          title: 'validate 拦截重复键并用 indicator 审计未命中',
          code: `import pandas as pd

orders = pd.DataFrame(
    {
        "order_id": ["A1", "A2", "A3"],
        "sku": ["SKU-1", "SKU-2", "SKU-3"],
        "amount_cents": [10000, 5000, 7000],
    }
)
products = pd.DataFrame(
    {
        "sku": ["SKU-1", "SKU-2", "SKU-2", "SKU-4"],
        "category": ["数码", "家居", "配件", "服饰"],
    }
)
before_rows, before_amount = len(orders), int(orders["amount_cents"].sum())
products_unique = products.sort_values("sku").drop_duplicates("sku", keep="last")
assert products_unique["sku"].is_unique
merged = orders.merge(products_unique, on="sku", how="left", validate="many_to_one", indicator=True)
assert len(merged) == before_rows
assert int(merged["amount_cents"].sum()) == before_amount
print(merged.loc[merged["_merge"] == "left_only", "order_id"].tolist())
print(merged["category"].fillna("未知").tolist())
try:
    orders.merge(products, on="sku", how="left", validate="many_to_one")
except pd.errors.MergeError as exc:
    print(type(exc).__name__)`,
        },
      },
      {
        id: 'quality-report',
        title: '把数据质量写进报告与测试',
        why: '如果缺失率、拒绝行数、去重数量与连接审计只存在于一次性的排查脚本里，下一次数据更新就没人能判断结果是否可信。数据质量本身也是交付产物，需要像指标一样被断言、被记录。',
        how: [
          '用不可变结构保存清洗统计：原始行数、有效行数、拒绝行数、去重行数必须满足守恒等式，缺失率必须在 [0, 1]。',
          '为每个质量规则写单元测试与样例基准：重复目录、空主键、空白字符串、行膨胀、金额守恒都应能在测试中复现。',
          '把清洗统计、未命中统计、重复键清单写入 quality_report.json，与指标报告一起发布，但不要把当前时间写进可复现产物。',
          '在 CI 或调度器中以质量门禁结果和退出码决定是否发布报告；失败时保留诊断目录而不是发出错误报表。',
        ],
        accept:
          '质量报告包含清洗守恒、缺失率与连接审计；每条规则都有自动化测试；人为注入脏数据时流水线返回非零退出码并留下可定位的诊断信息。',
        code: {
          lang: 'python',
          title: '用不变量约束清洗统计',
          code: `from dataclasses import dataclass

@dataclass(frozen=True)
class QualitySummary:
    raw_rows: int
    valid_rows: int
    rejected_rows: int
    duplicate_rows: int
    missing_rates: dict[str, float]

    def __post_init__(self) -> None:
        if self.valid_rows + self.rejected_rows + self.duplicate_rows != self.raw_rows:
            raise ValueError("清洗前后行数不守恒")
        if any(not 0 <= rate <= 1 for rate in self.missing_rates.values()):
            raise ValueError("缺失率必须在 [0, 1]")

summary = QualitySummary(
    raw_rows=114,
    valid_rows=103,
    rejected_rows=10,
    duplicate_rows=1,
    missing_rates={"region": 0.0, "channel": 0.0097},
)
assert summary.valid_rows == 103
print(summary)`,
        },
      },
    ],
    checklist: [
      {
        title: '缺失先审计再处理',
        detail: '读取后输出每列缺失数量、比例和 dtype；按度量、维度、主键分别决策，填充前后都能追溯影响行数。',
      },
      {
        title: 'dtype 显式且不被空值改写',
        detail: '编号用 string、可空整数用 Int64、可空布尔用 boolean；流水线入口有 dtype 断言，导出不出现 .0。',
      },
      {
        title: '连接键规范化并校验唯一',
        detail: 'merge 前统一去空格与大小写，检查右表主键唯一、左表空键进拒绝明细；绝不依赖 NaN 相互匹配。',
      },
      {
        title: '每次连接都有基数声明',
        detail: '使用 validate="many_to_one" 或 "one_to_one"；重复键在运行时立即失败，而不是让下游金额翻倍。',
      },
      {
        title: '对账结果写进质量报告',
        detail: '用 indicator 统计未命中，连接前后断言行数与金额守恒，并把缺失率、拒绝明细与清洗守恒写入质量报告。',
      },
    ],
    pitfalls: [
      '对整张表执行 df.fillna(0)，把缺失的维度填成 0、缺失的金额当成真实零值，汇总表里多出假类别。',
      '读取时不指定 dtype，编号或计数列因为一个空值被提升为 float64，导出后末尾出现 .0。',
      '直接 merge 一张未校验唯一性的维表，右表重复一行就让相关订单金额翻倍。',
      '使用内连接或连接后 dropna 处理未命中，悄悄丢掉订单，直到对账时才发现收入少了一块。',
      '把空字符串或 “NA” 当成正常维度值，缺失率统计为 0，后续分组和筛选结果都对不上。',
      '为省事把高基数列转成 category 或随手 drop_duplicates 却不记录依据，埋下类别集合漂移和不可追溯问题。',
    ],
    references: [
      { label: 'pandas 用户指南：Working with missing data', url: 'https://pandas.pydata.org/docs/user_guide/missing_data.html' },
      { label: 'pandas 用户指南：Merge, join, concatenate and compare', url: 'https://pandas.pydata.org/docs/user_guide/merging.html' },
      { label: 'pandas API：DataFrame.merge 与 validate', url: 'https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.merge.html' },
      { label: 'pandas 用户指南：Categorical data', url: 'https://pandas.pydata.org/docs/user_guide/categorical.html' },
    ],
    relatedLessons: [
      'python-missing-values-dtypes',
      'python-merge-validation',
      'python-data-cleaning',
      'python-groupby-merge',
    ],
  },
  {
    slug: 'python-experiment-time-stats',
    order: 13,
    category: '数据',
    title: '时间口径与实验统计：时区、期间对比与 A/B 决策',
    subtitle: '让同比环比不再“差一期”，让实验结论同时说清效应量、区间与护栏',
    level: '实战',
    minutes: 24,
    summary:
      '时间与统计是数据分析里最容易“看起来对”的两类结论：一个 UTC 与本地时区混用就会把凌晨订单记到前一天，稀疏月份直接 shift(12) 会让同比对到 13 个月前；A/B 实验里 12.1% 对 11.2% 可能只是抽样波动，提前偷看 p 值还会放大假阳性。这个专题把时间轴固定为 UTC 存储、业务时区取日历、完整期间网格上做 shift；把实验结论升级为置信区间、效应量、护栏指标与上线/继续/回滚决策。',
    scenario:
      '跨境业务的“今日订单”连续三天少了凌晨那一批，因为时间戳按 UTC 截取日期，北京时间 00:10 的订单被记到了前一天；月度同比表中间有两个月没有订单，直接按行 shift(12) 对到了更早的月份。与此同时，产品拿着 400 人一组的实验数据（12.1% 对 11.2%）要求全量，但置信区间横跨 0，而且实验组退款率和客诉率更高，只因为第 4 天“显著”就提前停止了实验。',
    outcomes: [
      '区分 naive 与 timezone-aware 时间，用 UTC 解析、tz_convert 到业务时区和 tz_localize(None) 固定日报口径',
      '在自然周与自然月完整网格上补齐缺失期间，避免稀疏分组导致 shift 对比错位',
      '计算并解释比例的标准误与置信区间，区分统计显著、业务显著与“证据不足”',
      '为 A/B 实验预先定义主指标、护栏指标、样本量与实验周期，识别偷看、分流失衡与辛普森悖论',
      '用效应量、置信区间、分层结果与回滚阈值形成可执行的上线/继续/回滚决策',
    ],
    sections: [
      {
        id: 'utc-business-timezone',
        title: '统一存 UTC，分析时显式换算业务时区',
        why: '同一时刻在不同时区属于不同日期：北京时间 00:10 的订单在 UTC 仍属于前一天。时间戳不带时区时，字符串截取、日期比较和跨系统拼接都会产生“差一天”的争议；直接对 aware 时间调用 tz_localize(None) 还会只删标签不换算钟面数字。',
        how: [
          '解析时间戳时立即声明时区：带 Z 或偏移量的字符串用 pd.to_datetime(series, utc=True)，不要先按 naive 解析再补救。',
          '存储与分析中间层统一使用 UTC；生成日报、周报、月报前用 .dt.tz_convert("Asia/Shanghai") 换算到业务时区再取日期或期间。',
          '需要去掉时区标签参与日历运算时，先 tz_convert 再 dt.tz_localize(None)，不要对 UTC 时间直接去标签。',
          '在报告口径中写明存储时区与业务时区，并为 00:10、跨日边界等情况准备样例测试。',
        ],
        accept:
          '所有入口时间字段均为 timezone-aware UTC；业务日/周/月切分都在业务时区完成；报告写明时区口径，并用跨日边界样本测试锁定行为。',
        code: {
          lang: 'python',
          title: 'UTC 解析、业务时区日期与安全去时区',
          code: `import pandas as pd

raw = pd.DataFrame(
    {
        "order_id": ["A1", "A2", "A3"],
        "ordered_at": ["2026-01-04T16:10:00Z", "2026-01-04T17:30:00Z", "2026-01-05T01:00:00Z"],
    }
)
utc = pd.to_datetime(raw["ordered_at"], utc=True)
cn = utc.dt.tz_convert("Asia/Shanghai")
naive_cn = cn.dt.tz_localize(None)
wrong_naive = utc.dt.tz_localize(None)
print([ts.strftime("%Y-%m-%d %H:%M") for ts in utc])
print([ts.strftime("%Y-%m-%d %H:%M") for ts in cn])
print([str(day) for day in wrong_naive.dt.date])
print([str(day) for day in naive_cn.dt.date])`,
        },
      },
      {
        id: 'week-month-boundaries',
        title: '自然周与自然月：先定义边界，再分组',
        why: '“上周”“本月”如果边界不统一，同一批订单在日报、周报和财务月报里会落入不同分组。按字符串截前 10 位取日期、用周序号排序或直接 resample("W") 都可能让周一/周日错位，跨年时周序号还会重复或跳跃。',
        how: [
          '自然周统一定义为周一到周日：用日期减去 weekday 天数得到 week_start（周一），以 week_start 作为分组键与排序键。',
          '自然月用 dt.to_period("M") 或 resample("MS")，并在报告中说明月份标签是月初还是月末，避免 Period 与 Timestamp 混比。',
          '先按业务时区取日期再算 week_start / month；跨年周报按 week_start 排序，不依赖周序号。',
          '分组后补齐从最早到最晚的完整周/月网格并断言行差恒为 7 天或 1 个月，缺失期间明确补 0 或标注缺失。',
        ],
        accept:
          '周报以周一日期为 week_start 且相邻四周恒差 7 天；月报月份连续无缺口；跨年边界有测试覆盖，报告写明周与月的边界定义。',
        code: {
          lang: 'python',
          title: '补齐自然周与自然月网格',
          code: `import pandas as pd

orders = pd.DataFrame(
    {
        "ordered_at": ["2026-01-05 09:00", "2026-01-11 23:30", "2026-01-14 10:00", "2026-02-02 08:00"],
        "amount_cents": [12000, 8000, 15000, 9000],
    }
)
ts = pd.to_datetime(orders["ordered_at"])
orders["week_start"] = (ts - pd.to_timedelta(ts.dt.day_of_week, unit="D")).dt.normalize()
orders["month"] = ts.dt.to_period("M")
weekly = orders.groupby("week_start", as_index=False)["amount_cents"].sum()
full_weeks = pd.date_range(weekly["week_start"].min(), weekly["week_start"].max(), freq="7D")
weekly = pd.DataFrame({"week_start": full_weeks}).merge(weekly, on="week_start", how="left", validate="one_to_one")
weekly["amount_cents"] = weekly["amount_cents"].fillna(0).astype("int64")
assert (weekly["week_start"].diff().dropna() == pd.Timedelta(days=7)).all()
monthly = orders.groupby("month", as_index=False)["amount_cents"].sum()
full_months = pd.period_range(monthly["month"].min(), monthly["month"].max(), freq="M")
monthly = pd.DataFrame({"month": full_months}).merge(monthly, on="month", how="left", validate="one_to_one")
monthly["amount_cents"] = monthly["amount_cents"].fillna(0).astype("int64")
print([str(day.date()) for day in weekly["week_start"]])
print(weekly["amount_cents"].tolist())
print([str(month) for month in monthly["month"]])
print(monthly["amount_cents"].tolist())`,
        },
      },
      {
        id: 'period-comparison',
        title: '完整月份网格上的环比、同比与零分母',
        why: 'shift(1) 和 shift(12) 移动的是行，不是日历：如果中间有一个月完全没有订单，那个月没有行，往前第 12 行可能已经是 13 个月前的月份，同比就会悄悄错位。基期为 0 或负数时，除法结果还会变成 inf 或反转符号。',
        how: [
          '先按最早到最晚月份生成完整 period_range 网格并 left merge，把缺失月份补 0 并标记为 gap，再做 shift(1) 与 shift(12)。',
          '基期缺失、为 0 或 <= 0 时变化率输出空值并在报告里标注原因，不要写入 inf；负基期同时展示绝对差额。',
          '同比至少需要完整 12 个月历史（361 天以上跨度），样本不足时返回空值并明确写“样本不足”。',
          '报告结论同时给出本期、基期、绝对差额与变化率，避免小基数或负值造成的百分比误读。',
        ],
        accept:
          '环比、同比只在完整网格上计算并断言月份连续；基期为 0 或负值时输出空值且有标注；跨年与缺失月份都有单元测试覆盖。',
        code: {
          lang: 'python',
          title: '补齐月份后计算环比与同比',
          code: `import pandas as pd

monthly = pd.DataFrame(
    {
        "month": pd.PeriodIndex(["2025-12", "2026-01", "2026-02", "2026-04"], freq="M"),
        "value": [100, 125, 100, 150],
    }
)
grid = pd.period_range(monthly["month"].min(), monthly["month"].max(), freq="M")
monthly = pd.DataFrame({"month": grid}).merge(monthly, on="month", how="left", validate="one_to_one")
monthly["value"] = monthly["value"].fillna(0).astype("int64")
monthly["prev"] = monthly["value"].shift(1)
monthly["prev_year"] = monthly["value"].shift(12)
monthly["mom"] = ((monthly["value"] - monthly["prev"]) / monthly["prev"].where(monthly["prev"] > 0)).round(4)
monthly["yoy"] = ((monthly["value"] - monthly["prev_year"]) / monthly["prev_year"].where(monthly["prev_year"] > 0)).round(4)
print([str(month) for month in monthly["month"]])
print(monthly["value"].tolist())
print(monthly["mom"].tolist())
print(monthly["yoy"].tolist())`,
        },
      },
      {
        id: 'experiment-design',
        title: '实验设计：主指标、护栏、样本量与周期',
        why: '实验上线前如果没定清楚主指标、护栏指标和样本量，上线后就会变成“看哪个指标涨了就汇报哪个”。样本量不足时微小差异只是抽样波动；中途反复偷看显著性，看到显著就停止、不显著就继续加样本，会把假阳性率抬高好几倍。',
        how: [
          '实验前写下假设、主指标、护栏指标（退款率、客诉率、延迟、毛利）、最小可检测效应（MDE）与样本量计算。',
          '根据基线转化率、显著性水平与检验效能估算每组所需样本量，实验周期至少覆盖 1–2 个完整自然周。',
          '固定样本量与实验周期，不因主指标显著提前停止；中途查看只用于护栏监控，异常时按预案回滚。',
          '若必须提前判断，使用序贯检验或 alpha spending 方案，而不是普通 p 值阈值反复比较。',
        ],
        accept:
          '每个实验都有书面设计：主指标、护栏、MDE、所需样本量与周期、上线/继续/回滚规则；实验结束前不会因主指标显著而提前全量。',
        code: {
          lang: 'python',
          title: '估算两组所需样本量',
          code: `import math

def required_sample_per_group(
    baseline: float,
    mde_relative: float,
    z_alpha: float = 1.96,
    z_beta: float = 0.84,
) -> int:
    if not 0 < baseline < 1 or mde_relative <= 0:
        raise ValueError("baseline 必须在 (0, 1)，mde_relative 必须为正")
    target = baseline * (1 + mde_relative)
    if target >= 1:
        raise ValueError("目标比例必须小于 1")
    pooled = (baseline + target) / 2
    numerator = (
        z_alpha * math.sqrt(2 * pooled * (1 - pooled))
        + z_beta * math.sqrt(baseline * (1 - baseline) + target * (1 - target))
    ) ** 2
    return math.ceil(numerator / (target - baseline) ** 2)

sample = required_sample_per_group(0.10, 0.10)
assert sample > 0
print(sample)`,
        },
      },
      {
        id: 'decision-evidence',
        title: '证据呈现：置信区间、分层与决策规则',
        why: '“p < 0.05 = 上线，p > 0.05 = 无效”是对统计最常见的误读。小样本的置信区间可能非常宽，既不排除无差异，也不排除很大的业务提升；而整体提升还可能来自渠道结构变化（辛普森悖论）或牺牲退款率、毛利等护栏换来的转化率。',
        how: [
          '同时报告绝对提升、相对提升、95% 置信区间与样本量；p 值只作为证据强度参考，不单独作为上线理由。',
          '先检查样本比例失衡（SRM）与两组在渠道、新老用户等关键维度上的分布，必要时按渠道分层看结果。',
          '把护栏指标与回滚阈值写进决策表：护栏不通过直接回滚；主指标证据足且达到业务阈值才上线；否则继续收集或停止。',
          '对多重比较和探索性分层结论做校正或标记为“待验证”，不要把事后挑出的最显著结果当作确认性结论。',
        ],
        accept:
          '实验报告包含两组比率、绝对/相对提升、置信区间、样本量、实验周期、护栏结果与分层结果；决策规则在实验前确定并能解释每种结论。',
        code: {
          lang: 'python',
          title: '用效应量、z 值与护栏输出决策',
          code: `import math

def two_proportion_summary(
    control: tuple[int, int],
    treatment: tuple[int, int],
) -> dict[str, float | str | None]:
    (c_conv, c_n), (t_conv, t_n) = control, treatment
    for successes, visitors in (control, treatment):
        if visitors <= 0 or not 0 <= successes <= visitors:
            raise ValueError("invalid group counts")
    c_rate, t_rate = c_conv / c_n, t_conv / t_n
    pooled = (c_conv + t_conv) / (c_n + t_n)
    se_diff = math.sqrt(pooled * (1 - pooled) * (1 / c_n + 1 / t_n))
    z_score = (t_rate - c_rate) / se_diff if se_diff > 0 else 0.0
    lift = (t_rate - c_rate) / c_rate if c_rate > 0 else None
    if c_rate > 0 and z_score >= 1.96 and lift is not None and lift >= 0.05:
        decision = "rollout"
    else:
        decision = "continue"
    return {
        "control_rate": round(c_rate, 4),
        "treatment_rate": round(t_rate, 4),
        "absolute_lift": round(t_rate - c_rate, 4),
        "relative_lift": round(lift, 4) if lift is not None else None,
        "z_score": round(z_score, 2),
        "decision": decision,
    }

print(two_proportion_summary((400, 4000), (500, 4000)))
print(two_proportion_summary((45, 400), (48, 400)))`,
        },
      },
    ],
    checklist: [
      {
        title: '时间统一 UTC、展示换算业务时区',
        detail: '入口时间戳用 utc=True 解析，日报/月报先 tz_convert 到 Asia/Shanghai 再取日期或 Period，口径写入报告。',
      },
      {
        title: '自然周与自然月补齐完整网格',
        detail: '周以周一为 week_start 并断言恒差 7 天，月用 period_range 补齐并断言连续，缺失期间明确补 0 或标记。',
      },
      {
        title: '同比环比只在完整时间轴上计算',
        detail: '补齐月份后再 shift(1) 与 shift(12)；基期 <= 0 或历史不足 12 个月时输出空值并标注原因。',
      },
      {
        title: '实验前固定口径、样本量与周期',
        detail: '写明主指标、护栏、MDE、所需样本量与完整自然周周期；不因主指标显著提前停止或反复偷看。',
      },
      {
        title: '结论同时报告效应量、区间与分层',
        detail: '给出绝对/相对提升、95% 置信区间、样本量与护栏结果；检查 SRM 与渠道分层，按预设规则做上线/继续/回滚决策。',
      },
    ],
    pitfalls: [
      '按 UTC 直接截取日期做北京时间日报，凌晨订单被记到前一天，运营每天都说少了一批单。',
      '对未指定时区的字符串调用 tz_convert 报错，或对 UTC 时间直接 tz_localize(None) 把钟面数字当成北京时间。',
      '稀疏月份直接 shift(12) 计算同比，缺失月份没有行，同比实际对到了 13 个月甚至更早。',
      '基期为 0 或负数时直接相除，报告里出现 inf 或把亏损转盈写成“下降”。',
      '小样本实验看到 0.9 个百分点差异就全量，置信区间横跨 0；或者中途看到 p < 0.05 就提前停止。',
      '只汇报涨了的转化率，忽略退款率、客诉率与毛利恶化，或把渠道结构变化带来的整体提升当作版本效果。',
    ],
    references: [
      { label: 'pandas 用户指南：Time series / date functionality', url: 'https://pandas.pydata.org/docs/user_guide/timeseries.html' },
      { label: 'pandas 用户指南：Time zone handling', url: 'https://pandas.pydata.org/docs/user_guide/timeseries.html#time-zone-handling' },
      { label: 'Kohavi et al.：Trustworthy Online Controlled Experiments', url: 'https://experimentguide.com/' },
      { label: 'Microsoft Research：Experimentation Platform', url: 'https://www.microsoft.com/en-us/research/group/experimentation-platform-exp/' },
    ],
    relatedLessons: [
      'python-timezone-comparisons',
      'python-experiments-stats',
      'python-time-series',
      'python-analytics-delivery',
    ],
  },
  {
    slug: 'python-docker-deployment',
    order: 14,
    category: '交付',
    title: 'Docker 与生产部署：镜像、健康检查、配置与发布',
    subtitle: '把 Python 服务装进可复现镜像，分清存活与就绪，用配置注入和渐进发布守住上线安全',
    level: '实战',
    minutes: 32,
    summary:
      'Docker 解决的是“构建一次，到处运行”的交付问题，但一个能上线的镜像远不止把代码 COPY 进去：要利用分层缓存、以非 root 用户运行、把配置与密钥从镜像中剥离、区分存活与就绪探针，并设计可回滚的发布步骤。这一专题把 Dockerfile、docker compose、健康检查与发布策略连成一条可执行的交付链路。',
    scenario:
      '一个 FastAPI 服务在开发机上直接运行正常，打成镜像后在预发环境反复重启：Dockerfile 以 root 运行且把 .env 和本地数据库一起 COPY 进了镜像；健康检查只访问 /healthz，数据库已经不可写却仍被负载均衡转发流量；一次发布同时执行数据库迁移和代码更新，旧版本 Pod 因新列约束立刻报错。',
    outcomes: [
      '写出利用分层缓存、最小上下文、非 root 用户和明确启动命令的 Python 服务 Dockerfile',
      '把环境相关配置与密钥从镜像中剥离，用环境变量与 .env.example 管理多环境差异',
      '区分存活探针与就绪探针，并让就绪检查真实反映数据库与迁移状态',
      '用 docker compose 描述服务、卷与安全选项，并能说明哪些内容适合放 compose、哪些必须上生产编排',
      '设计包含备份、迁移兼容窗口、灰度观察与回滚条件的发布步骤，诚实标注本地未实测的边界',
    ],
    sections: [
      {
        id: 'image-layers',
        title: 'Dockerfile：分层缓存、非 root 与 exec 启动',
        why: '把整个目录 COPY 进去再安装依赖，会让任何源码改动都触发依赖重装；以 root 运行容器会放大逃逸风险；shell 形式启动会让 PID 1 收不到 SIGTERM，优雅关闭和滚动发布都会失效。镜像构建的每个细节都会在生产环境被放大。',
        how: [
          '先只 COPY requirements 或锁文件并安装依赖，再 COPY 源码，让依赖层在源码变化时仍然命中缓存；用 .dockerignore 排除 .git、.venv、缓存、测试报告、本地数据库与真实 .env。',
          '选择明确的 Python 基础镜像版本（如 python:3.12-slim），设置 PYTHONDONTWRITEBYTECODE=1 与 PYTHONUNBUFFERED=1，避免 .pyc 污染与日志缓冲丢失。',
          '创建专用非 root 用户（如 uid 10001），只把数据目录与必要文件 chown 给它；固定 EXPOSE 端口并用 exec 形式的 CMD 启动 uvicorn，让 SIGTERM 直接送达进程。',
          '把可变数据放到命名卷或外部数据库，不写进镜像层；Dockerfile 中不声明密钥，构建参数也不应传入敏感值。',
        ],
        accept:
          'Dockerfile 只 COPY 运行所需文件，依赖层先于源码层；容器以非 root 用户运行且使用 exec 形式 CMD；.dockerignore 排除了虚拟环境、Git、本地数据和报告；即使没有本机 Docker 环境，也完成了静态审查并在具备 Docker 的机器上计划 smoke test。',
        code: {
          lang: 'dockerfile',
          title: 'Dockerfile：缓存友好、非 root、exec 启动',
          code: `FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1 \\
    PIP_NO_CACHE_DIR=1 \\
    LEDGER_DATABASE_PATH=/data/ledger-flow.db

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY ledger_flow ./ledger_flow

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
      {
        id: 'config-secrets',
        title: '配置与密钥：镜像只带代码，环境注入一切差异',
        why: '同一个镜像应该能依次部署到测试、预发和生产，差异只来自运行时配置。如果把数据库地址、日志级别或密钥写进镜像，构建产物就会与特定环境绑定，泄露后还需要重新构建和轮换镜像。',
        how: [
          '代码启动时从环境变量读取配置并在缺失或非法时立即失败；仓库只提交 .env.example，列出变量名、含义和示例占位值，绝不提交真实 .env。',
          '日志与异常输出对密钥做脱敏：只打印变量名或主机信息，不打印完整连接串、Authorization 头或 Token；在 CI 中同样避免把 secrets 回显到日志。',
          '本地开发用 docker compose 的 environment 或 env_file 注入，生产环境由编排平台或密钥管理服务注入；镜像本身不包含 .env 文件。',
          '为不同环境准备显式配置清单，并把配置项变化当作需要评审与回滚的变更，而不是偷偷改服务器上的文件。',
        ],
        accept:
          '镜像中搜索不到真实密钥或 .env；缺少必需配置时服务启动即报清晰错误；日志脱敏测试通过；.env.example 与实际读取的变量一一对应。',
        code: {
          lang: 'python',
          title: '日志脱敏：只展示变量名与占位符',
          code: `def redact_config(env):
    secret_markers = ("SECRET", "TOKEN", "PASSWORD", "KEY", "DATABASE_URL")
    result = {}
    for name in sorted(env):
        value = env[name]
        if any(marker in name.upper() for marker in secret_markers):
            result[name] = "***" if value else ""
        else:
            result[name] = value
    return result


print(redact_config({
    "APP_ENV": "prod",
    "DATABASE_URL": "postgresql://ledger:secret@db:5432/ledger",
    "LOG_LEVEL": "INFO",
}))`,
        },
      },
      {
        id: 'health-readiness',
        title: '存活探针与就绪探针：不要用重启解决不可用',
        why: '存活探针回答“进程是不是卡死了”，就绪探针回答“现在能不能接流量”。如果两者混在一起，数据库短暂不可写会让编排系统不断重启本来健康的进程，反而延长故障；如果就绪探针只返回固定的 ok，流量又会被送进无法服务的实例。',
        how: [
          '/healthz 只检查进程与事件循环是否正常，不依赖外部服务，避免数据库抖动导致进程被误杀；/readyz 检查服务真正处理请求所需的依赖，例如数据库可写、迁移版本已就绪。',
          '就绪检查要有明确超时与轻量查询，例如在事务中执行一次只读或写入并回滚的探测，不能每次扫描大表；失败时返回 503 并记录结构化原因。',
          '滚动发布期间，编排系统先从负载均衡摘除未就绪实例，再等待进程优雅退出；应用必须处理 SIGTERM，停止接收新请求并等待进行中的请求结束。',
          '为存活与就绪分别配置合理的 initialDelay、period 与 failureThreshold，并在故障演练中验证数据库停掉时实例是被摘流而不是被无限重启。',
        ],
        accept:
          '/healthz 不依赖数据库；/readyz 在数据库不可写或迁移未完成时返回 503，恢复后自动返回 200；SIGTERM 后进程能在超时内完成优雅关闭；监控能区分存活失败与就绪失败。',
        code: {
          lang: 'python',
          title: '就绪状态汇总：明确哪些依赖导致未就绪',
          code: `def readiness(checks):
    failing = sorted(name for name, ok in checks.items() if not ok)
    return {"ready": not failing, "failing": failing}


print(readiness({"database_writable": True, "migrations_current": True, "disk_available": True}))
print(readiness({"database_writable": False, "migrations_current": True, "disk_available": True}))`,
        },
      },
      {
        id: 'release-rollout',
        title: '发布与回滚：备份、兼容窗口与灰度观察',
        why: '部署事故往往不是单个镜像的问题，而是代码、数据库结构、配置和流量切换没有按兼容顺序推进。一次把加载新代码和新迁移同时发布，旧实例可能因删列或非空约束立刻崩溃，回滚也会因为数据库已变更而失败。',
        how: [
          '发布前先备份数据库或确认可恢复点，并把迁移拆成 expand 与 contract 两个阶段：先加兼容结构，再发布能读写新旧结构的代码，确认稳定后再清理旧结构。',
          '使用滚动或蓝绿发布先放少量流量（canary），观察错误率、P95 延迟、就绪状态与关键业务指标；阈值与回滚条件必须在发布前写进清单。',
          '镜像用不可变标签（版本号或提交 SHA）而不是 latest，保证回滚能精确指回上一版本；配置与密钥变更同样纳入版本化或审计记录。',
          '准备回滚命令与验证步骤，回滚后检查数据是否被新版本写坏；如果迁移不可逆，发布说明必须标注并提前演练恢复流程。',
        ],
        accept:
          '发布清单包含备份、兼容迁移、灰度阈值、回滚命令与验证项；任何一步指标越过阈值都有明确动作；回滚流程在预发或本地演练过，不可逆步骤有显式标注。',
        code: {
          lang: 'python',
          title: '灰度阶段判定：错误率与延迟双阈值',
          code: `def rollout_decision(metrics, error_limit=0.01, latency_p95_limit=500.0):
    errors_ok = metrics["error_rate"] <= error_limit
    latency_ok = metrics["latency_p95_ms"] <= latency_p95_limit
    if errors_ok and latency_ok:
        action = "promote"
    else:
        reasons = []
        if not errors_ok:
            reasons.append("error_rate")
        if not latency_ok:
            reasons.append("latency_p95_ms")
        action = "rollback"
    return {"action": action, "error_ok": errors_ok, "latency_ok": latency_ok}


print(rollout_decision({"error_rate": 0.002, "latency_p95_ms": 180.0}))
print(rollout_decision({"error_rate": 0.04, "latency_p95_ms": 180.0}))`,
        },
      },
    ],
    checklist: [
      {
        title: '镜像最小化与非 root 运行',
        detail: '多阶段或 slim 基础镜像、.dockerignore 排除本地文件，创建专用用户并以 exec 形式 CMD 启动服务。',
      },
      {
        title: '配置与密钥全部运行时注入',
        detail: '仓库只有 .env.example；镜像与日志不包含真实密钥，缺少必需配置时启动立即失败并给出清晰原因。',
      },
      {
        title: '存活与就绪探针分离且可验证',
        detail: '/healthz 不依赖外部服务；/readyz 真实检查数据库可写与迁移版本，失败返回 503，恢复后自动转好。',
      },
      {
        title: '发布包含备份、灰度阈值与回滚步骤',
        detail: '使用不可变镜像标签；数据库迁移与代码发布按 expand-contract 排序，指标越界时按预设动作回滚并验证数据。',
      },
      {
        title: '本地边界如实标注并在预发补齐验证',
        detail: '没有 Docker/PostgreSQL 环境时，只能确认配置静态合法与本地进程行为；镜像构建、compose 启动与迁移演练必须在具备服务的环境实际执行。',
      },
    ],
    pitfalls: [
      'Dockerfile 先 COPY 整个项目再 pip install，导致每次改代码都重装依赖，构建时间从几十秒变成十几分钟。',
      '容器用 root 运行，或 CMD 使用 shell 形式导致 uvicorn 收不到 SIGTERM，滚动发布时请求被硬切断。',
      '把 .env、本地数据库和测试报告 COPY 进镜像，既泄露密钥又让镜像体积膨胀、环境不可复现。',
      '/readyz 永远返回 ok 或与 /healthz 完全相同，数据库不可写时流量仍被转发，故障期间大量 500。',
      '发布时同时执行删列/非空迁移与代码更新，旧实例立即报错，想回滚又发现数据库结构已经不兼容。',
      '只依赖 latest 标签，回滚时无法确定上一版本镜像；发布后不观察关键指标就一次放全量。',
    ],
    references: [
      { label: 'Docker 文档：Dockerfile reference', url: 'https://docs.docker.com/reference/dockerfile/' },
      { label: 'Docker 文档：Compose file reference', url: 'https://docs.docker.com/reference/compose-file/' },
      { label: 'Kubernetes 文档：Configure Liveness, Readiness and Startup Probes', url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/' },
      { label: 'The Twelve-Factor App', url: 'https://12factor.net/' },
    ],
    relatedLessons: [
      'python-postgres-alembic',
      'python-venv-deps',
      'python-cli-env',
      'python-ci-collab',
      'python-dependency-injection',
    ],
  },
  {
    slug: 'python-job-search',
    order: 15,
    category: '交付',
    title: 'Python 求职冲刺：项目作品集、简历、面试与复盘',
    subtitle: '把学过的课程与项目翻译成招聘方看得懂的证据，用作品集、量化简历和结构化复盘提高面试转化率',
    level: '实战',
    minutes: 30,
    summary:
      '会写代码和拿到 offer 之间还差一层“证据表达”：招聘方需要快速判断你能否独立交付、是否理解生产边界、能否沟通清楚。这一专题把项目作品集、STAR 量化简历、技术面与项目深挖、行为面准备以及投递漏斗复盘串成可执行的求职流程，所有材料都指向真实项目与可验证的代码链接。',
    scenario:
      '一位自学者完成了多个练习项目，简历上写着“熟悉 Python、FastAPI、pandas、Docker”，投递两个月回复寥寥。面试官问“你做过的最难排查的问题是什么”，他只能笼统说“学过异步和数据库”；作品集里的 LedgerFlow 没有 README 运行步骤、没有测试说明，也没有说明哪些环境未实测，招聘方无法判断哪些是真正做过的。',
    outcomes: [
      '从课程与项目中选出 2–3 个能证明岗位能力的作品，并写出包含运行步骤、测试证据与边界说明的 README',
      '把项目经历改写成带动作、技术选择、量化结果与反思的 STAR 简历要点，避免“熟悉/负责”式空话',
      '针对 Python 后端、数据或质量岗位准备项目深挖、SQL/编码、系统设计与行为面问题，并能诚实回答未知与边界',
      '用投递漏斗和面试复盘表持续定位转化瓶颈，调整作品集、简历或面试准备而不是盲目海投',
      '在求职材料中如实标注本地验证与未实测范围，不夸大、不造假，用可复现证据建立信任',
    ],
    sections: [
      {
        id: 'portfolio-evidence',
        title: '作品集：用 README 和测试建立可信证据链',
        why: '招聘方通常只会花几分钟浏览一个仓库。如果 README 不能让他快速看到问题、运行命令、测试结果和关键设计，代码再多也可能被当成教程复刻。作品集的价值在于证明你能独立定位问题、做取舍并交付可运行结果。',
        how: [
          '精选 2–3 个项目而不是堆十个半成品：后端方向突出 LedgerFlow 的复式记账、幂等、事务与测试；数据方向突出 RetailPulse 的清洗口径、质量门禁与 DuckDB 独立复算；再配一个能体现工程协作的 CLI 或 CI 配置。',
          'README 按“问题与目标 → 快速开始命令 → 架构与关键取舍 → 测试与验收证据 → 已知边界与后续改进”组织；命令必须能在干净环境直接复制运行，测试数量与输出要与仓库一致。',
          '把最值得讲的排障写成短案例：现象、如何定位、根因、修复、如何防止回归；同时保留真实 commit 历史，体现小步提交与可回滚交付。',
          '诚实标注未实测范围，例如 Docker 镜像与 PostgreSQL 迁移只做了静态校验，需要目标环境验证；面试官更信任能说清边界的候选人，而不是声称“全部上线可用”。',
        ],
        accept:
          '每个作品有清晰 README、可复制的运行与测试命令、真实测试结果、架构取舍说明与已知边界；链接可公开访问或能在面试时现场演示；简历中的每个数字都能在仓库或报告中找到依据。',
      },
      {
        id: 'resume-star',
        title: '简历：把项目改写成可验证的 STAR 要点',
        why: '“熟悉 FastAPI”“负责后端开发”无法让招聘方判断你的贡献和水平。好的简历要点在有限篇幅里交代情境、任务、行动与结果，用技术选择与量化证据展示你为什么这样做，而不是罗列关键词。',
        how: [
          '每条要点遵循“动作 + 技术选择 + 量化结果”：例如“在 SQLite 事务中用 BEGIN IMMEDIATE 与幂等键占位实现原子转账，覆盖 50 条 pytest 用例，保证并发重复请求不产生双扣”。',
          '数字必须真实且可解释：测试数量、接口校验项、数据清洗前后行数、报告基准值、延迟或吞吐改进；没有性能数据时用边界覆盖、质量门禁与错误率等可验证指标，不要编造百分比。',
          '把“熟悉”换成证据：与其写“熟悉 Docker”，不如写“为 FastAPI 服务编写非 root Dockerfile、compose 配置与健康检查，并在无 Docker 环境下明确标注未实测边界”。',
          '按目标岗位调整顺序与关键词：后端岗把数据库、API、并发、测试放前面；数据岗把清洗、指标口径、可复现报告与统计实验放前面；一页纸、无错别字、链接可点击。',
        ],
        accept:
          '简历中的每条项目要点都包含具体动作、技术选择与可验证结果；没有“精通/熟悉”空话堆砌；每个数字能对应仓库测试、报告或代码；针对不同岗位有可复用的版本而不是一份简历海投所有方向。',
        code: {
          lang: 'python',
          title: '自查简历要点：是否有量化证据、是否用了弱动词开头',
          code: `def audit_bullet(text):
    stripped = text.strip()
    weak_openers = ("负责", "参与", "协助", "熟悉", "了解")
    has_metric = any(char.isdigit() for char in stripped)
    starts_weak = stripped.startswith(weak_openers)
    return {
        "has_metric": has_metric,
        "starts_weak": starts_weak,
        "needs_revision": (not has_metric) or starts_weak,
    }


print(audit_bullet("重构 FastAPI 转账接口，用条件 UPDATE 消除并发超扣，补充 12 条集成测试"))
print(audit_bullet("负责后端开发，熟悉 Python"))`,
        },
      },
      {
        id: 'interview-loop',
        title: '面试：项目深挖、SQL、系统设计与行为面',
        why: '面试不是背诵题库，而是验证你能否在信息不完整时讲清思路、写出可运行代码并反思取舍。项目深挖通常占最大比重：面试官会沿着简历上的技术点不断追问“为什么这样设计、出问题怎么定位、如果数据量变大怎么办”。',
        how: [
          '为每个简历项目准备 2 分钟讲述与 10 分钟深挖：能画出请求流、事务边界与数据模型，能解释幂等键、索引选择、回滚策略与测试分层，并诚实说出未实测部分与下一步验证计划。',
          'SQL 与编码题先复述口径和边界，再写最小可运行版本并主动补测试用例：空输入、并列值、重复提交、越界参数；写完口述复杂度与可能的索引或并发问题。',
          '系统设计题按“需求与约束 → 数据模型与 API → 一致性与失败处理 → 观测与扩展”推进，先问清 QPS、数据量、一致性要求，不要一上来堆中间件。',
          '行为面用 STAR 准备 5–6 个真实故事：最难排查的 bug、与他人意见不一致、时间紧张如何取舍、一次失败与复盘、主动改进流程；重点讲你的具体行动与学到什么，而不是把团队成果说成个人成果。',
        ],
        accept:
          '能在白板或共享编辑器画出 LedgerFlow 与 RetailPulse 的核心流程并回答三层追问；SQL 窗口函数、索引与事务题能写出可执行答案；每个行为问题都有真实、具体、带反思的 STAR 故事；遇到不会的问题能说明思路与验证方式而不是硬编。',
      },
      {
        id: 'job-search-funnel',
        title: '投递漏斗与复盘：用数据定位卡点',
        why: '海投最大的问题是不知道自己在哪一步被淘汰：简历没回复、笔试没过、一面挂掉还是终面差一点，对应的改进动作完全不同。把投递过程当成一个小型数据项目记录，才能把时间投入到转化率最高的环节。',
        how: [
          '用一张表记录每条投递：日期、公司/岗位、方向、渠道、简历版本、当前阶段、反馈原因、下一步动作；每周统计各阶段数量与转化率，不凭感觉判断“市场不好”或“简历没问题”。',
          '常见卡点与动作：投递到笔试/一面转化低，优先改简历与作品集 README；一面转化低，补项目深挖与 SQL/编码表达；终面转化低，补系统设计、行为面与业务理解；长期无反馈则检查岗位匹配度与投递渠道。',
          '每次面试后 24 小时内写复盘：被问到的题目、答得不好的点、面试官关注的能力、下一次如何改进；把重复出现的问题加入下周练习计划，而不是立刻海投下一批。',
          '控制节奏与精力：每周固定投递量、复盘时间与项目迭代时间；把面试当作反馈来源，保持诚实与长期主义，不因短期拒绝否定已掌握的能力。',
        ],
        accept:
          '有持续更新的投递记录表，能算出至少各阶段转化率；每场面试都有复盘记录与改进动作；能根据数据说清当前主要瓶颈和下周调整计划，而不是只记录投递数量。',
        code: {
          lang: 'python',
          title: '用 Python 计算各阶段转化率',
          code: `def funnel_rates(stages):
    result = {}
    previous = None
    for name, count in stages.items():
        if previous is None:
            conversion = None
        else:
            conversion = round(count / previous, 4) if previous else None
        result[name] = {"count": count, "conversion": conversion}
        previous = count
    return result


print(funnel_rates({"投递": 60, "笔试": 24, "一面": 12, "二面": 6, "offer": 2}))`,
        },
      },
    ],
    checklist: [
      {
        title: '精选 2–3 个有证据链的作品',
        detail: '每个作品 README 有运行命令、测试证据、架构取舍与已知边界；简历数字能在仓库或报告中找到依据，并如实标注未实测环境。',
      },
      {
        title: '简历要点使用 STAR 与量化结果',
        detail: '每条要点写清动作、技术选择与可验证结果，按目标岗位调整顺序；删除“熟悉/负责”式空话，控制在一页并检查链接可访问。',
      },
      {
        title: '准备项目深挖与 SQL、系统设计、行为面',
        detail: '能画出核心请求流与数据模型，回答三层追问；准备 5–6 个真实 STAR 故事，并练习先澄清约束再给方案。',
      },
      {
        title: '建立投递漏斗与面试复盘表',
        detail: '记录每个阶段转化率与反馈原因，每场面试 24 小时内复盘并列出下周改进动作，用数据决定改简历、补项目还是练面试。',
      },
      {
        title: '诚实表达边界与未知',
        detail: '不会的问题说明思路与验证方式；未在本机实测的 Docker、PostgreSQL 或压测结果明确标注，不把计划说成已完成。',
      },
    ],
    pitfalls: [
      '简历写满“精通 Python、FastAPI、Docker、大数据”，却没有一个可运行项目、测试数字或真实取舍能支撑。',
      '作品集堆了十几个教程复刻，README 没有运行命令与边界说明，面试官无法判断哪些是你独立完成的。',
      '面试时把团队成果全部说成个人贡献，或遇到不会的问题硬编；被追问两层就露出矛盾。',
      '只记录投递数量，不复盘在哪一阶段被淘汰，导致一直用同一份简历和同一种准备方式重复失败。',
      '为了显得完整而声称 Docker/PostgreSQL 已上线验证，面试现场无法解释细节，反而失去信任。',
    ],
    references: [
      { label: 'GitHub Docs：About READMEs', url: 'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes' },
      { label: 'Python 官方招聘板', url: 'https://www.python.org/jobs/' },
      { label: 'The Twelve-Factor App', url: 'https://12factor.net/' },
      { label: 'pytest 文档：测试实践与组织', url: 'https://docs.pytest.org/en/stable/how-to/index.html' },
    ],
    relatedLessons: [
      'python-cli-env',
      'python-git-workflow',
      'python-venv-deps',
      'python-ci-collab',
      'python-fastapi-contracts',
    ],
  },
]

export const topicSectionCount = engineeringTopics.reduce(
  (sum, topic) => sum + topic.sections.length,
  0,
)

export const topicActionCount = engineeringTopics.reduce(
  (sum, topic) => sum + topic.checklist.length,
  0,
)

export function findTopic(slug: string): Topic | undefined {
  return engineeringTopics.find((topic) => topic.slug === slug)
}

export function topicsForLesson(lessonSlug: string): Topic[] {
  return engineeringTopics.filter((topic) => topic.relatedLessons.includes(lessonSlug))
}

export function topicNeighbors(slug: string): { previous: Topic | null; next: Topic | null } {
  const index = engineeringTopics.findIndex((topic) => topic.slug === slug)
  if (index < 0) return { previous: null, next: null }
  return {
    previous: engineeringTopics[index - 1] ?? null,
    next: engineeringTopics[index + 1] ?? null,
  }
}
