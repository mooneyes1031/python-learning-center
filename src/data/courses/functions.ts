import type { Lesson } from '@/types/content'

export const functionsLessons: Lesson[] = [
  {
    slug: 'python-control-flow',
    moduleId: 'functions',
    order: 1,
    title: '分支、循环与推导式：把流程写清楚',
    summary:
      '条件从上到下短路匹配，for 沿着可迭代对象逐项处理。学会用推导式做筛选转换，也知道什么时候该退回普通循环。',
    minutes: 11,
    level: '入门',
    tags: ['if', 'for', '推导式', 'match'],
    objectives: [
      '写出条件顺序正确、覆盖边界值的分支，并理解真值与短路求值',
      '正确使用 for / while、enumerate、zip 与循环控制语句',
      '用列表、字典、集合推导式表达筛选转换，判断何时不适合用推导式',
    ],
    context: {
      scene: '批量导入用户数据时，只要遇到一行日期格式错误，整个五万行的导入任务就回滚；后来加了一个宽泛的 except 继续循环，结果坏数据没报错，却悄悄丢了一大半。',
      why: '业务流程的正确性体现在分支顺序、循环退出和错误处理上；控制流写不清楚，边界数据就会变成线上事故。',
      where: '数据清洗、批量任务、规则判断、命令解析、状态机与重试逻辑。',
      role: '控制流把数据结构的静态形状变成可执行流程，是后面函数、推导式和异步逻辑的共同语法基础。',
    },
    plain: {
      oneLiner: '控制流决定哪些代码执行、执行几次；推导式是“筛选并转换一串数据”的紧凑写法。',
      analogy: 'if 是岔路口，for 是拿着清单逐项打勾，while 是“只要锅里还有水就继续煮”。',
      misconception: '以为推导式越短越好，把所有循环都改写成一行。实际上带副作用、异常处理或超过两层的嵌套循环，用普通 for 更清楚，也更好调试。',
    },
    blocks: [
      {
        type: 'p',
        text: '`if / elif / else` 从上到下依次判断，命中一个分支后其余分支不再执行，所以条件顺序很重要。条件表达式会按真值规则求值：`None`、`False`、`0`、空字符串和空容器为假，其余大多为真。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '条件顺序与边界值',
          code: `def shipping_fee(total: float, vip: bool = False) -> float:
    if total <= 0:
        raise ValueError('订单金额必须大于 0')
    if vip or total >= 199:
        return 0.0
    if total >= 99:
        return 8.0
    return 15.0

print(shipping_fee(99))        # 8.0
print(shipping_fee(199, False))  # 0.0
print(shipping_fee(10, True))    # 0.0
# shipping_fee(0) -> ValueError：不合法输入用异常，不要混进运费分支`,
        },
      },
      {
        type: 'plain',
        focus: '为什么条件顺序会影响结果？',
        text: '程序遇到第一个为真的条件就执行它并跳过后面所有分支。如果先写“大于 0”再写“大于 100”，那么大于 100 的分支永远轮不到。把范围更窄、更特殊的条件放在前面。',
        terms: [
          { term: '真值 (truthiness)', meaning: '对象在布尔语境下的真假：空容器、0、None、False 为假，非空字符串即使内容是 "0" 也为真。' },
          { term: '短路求值', meaning: 'and / or 在结果已确定时不再计算右侧，例如 user is not None and user.active。' },
          { term: '海象运算符 (:=)', meaning: '在表达式里同时赋值并返回该值，例如 if (match := pattern.search(text)): ...。' },
          { term: '推导式 (comprehension)', meaning: '用一行表达“遍历 + 筛选 + 转换”并生成 list、dict、set 或生成器。' },
        ],
        example: '把 `if total > 0 and total >= 199` 中多余的 `total > 0` 去掉，只保留 `if total >= 199`，语义相同但更难读错。',
      },
      {
        type: 'h2',
        text: 'for、while 与循环控制',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '遍历、索引与提前退出',
          code: `names = ['ada', 'bob', 'cara']
scores = [92, 85, 88]

for rank, (name, score) in enumerate(zip(names, scores), start=1):
    print(rank, name, score)

# while 适合不知道要循环多少次的场景；一定要有让条件变化的语句
pending = [3, 2, 1]
while pending:
    task = pending.pop()
    if task == 2:
        continue          # 跳过本次剩余逻辑，进入下一轮
    print('处理', task)

# for ... else：只有循环没有被 break 打断时才执行 else
def find_first_negative(values: list[int]) -> int | None:
    for value in values:
        if value < 0:
            return value
    return None

# 更 Pythonic 的写法：直接 return，避免让读者去想 for-else
print(find_first_negative([3, 5, -2, 7]))   # -2`,
        },
      },
      {
        type: 'h2',
        text: 'match：按结构匹配，而不是写一串 if',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '3.10+ 结构化模式匹配',
          code: `def handle_command(command: dict) -> str:
    match command:
        case {'action': 'create', 'name': str(name)}:
            return f'创建 {name}'
        case {'action': 'delete', 'id': int(item_id)} if item_id > 0:
            return f'删除 #{item_id}'
        case {'action': 'list'}:
            return '列出全部'
        case _:
            return '未知命令'

print(handle_command({'action': 'create', 'name': '发票'}))  # 创建 发票
print(handle_command({'action': 'delete', 'id': 7}))        # 删除 #7`,
        },
      },
      {
        type: 'h2',
        text: '推导式：筛选与转换',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'list / dict / set / generator 推导式',
          code: `nums = [1, 2, 3, 4, 5, 6]

evens_squared = [x * x for x in nums if x % 2 == 0]
print(evens_squared)                 # [4, 16, 36]

# 字典翻转：值 -> 键（要求值唯一）
by_id = {'a': 1, 'b': 2, 'c': 3}
print({value: key for key, value in by_id.items()})  # {1: 'a', 2: 'b', 3: 'c'}

# 集合推导式自动去重
words = ['Py', 'py', 'JS', 'js', 'go']
print({word.lower() for word in words})              # {'py', 'js', 'go'}

# 生成器表达式配合 sum/max：不创建中间列表
print(sum(x * x for x in nums if x % 2 == 1))        # 35

# 嵌套推导式：按书写顺序从外到内，结果与普通双层循环一致
matrix = [[1, 2], [3, 4]]
print([n for row in matrix for n in row])            # [1, 2, 3, 4]

# 带条件转换：用三元表达式放在 for 前面
print([x if x % 2 else -x for x in range(1, 6)])     # [1, -2, 3, -4, 5]`,
        },
      },
      {
        type: 'callout',
        tone: 'tip',
        title: '推导式的边界：超过两层就换回普通循环',
        text: '推导式适合“遍历 + 简单筛选 + 简单转换”。如果需要 try/except、写日志、提前 break、或在多个容器间做复杂状态更新，普通 for 循环更清晰，也更容易设置断点。',
      },
      {
        type: 'steps',
        items: [
          { title: '先写清楚输入与输出', text: '每一行数据进来是什么类型？合法输出长什么样？非法数据应该跳过、修复还是报错？先写测试样例。' },
          { title: '解析与校验分开', text: '解析负责把原始行变成字段，校验负责判断字段是否符合业务规则，两者不要揉在一个巨大的 if 里。' },
          { title: '在循环里收集结果与错误', text: '有效行进入输出列表，非法行附带行号和原因进入错误报告；不要用一个宽泛的 except 把系统错误也吞掉。' },
          { title: '用计数与样例断言结果', text: '断言成功数 + 失败数 = 总行数，并检查前几条错误原因，避免“看似跑完其实全丢了”。' },
        ],
      },
    ],
    exercise: {
      question: '把下面的循环改写成列表推导式：result = []; for x in nums: if x % 2 == 0: result.append(x * x)。',
      hint: '先写输出表达式，再写 for，最后写 if。',
      answer: '[x * x for x in nums if x % 2 == 0]。输出表达式 x * x 在前，for x in nums 居中，筛选条件 if x % 2 == 0 在后。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '数据导入任务读取合作方 CSV。第一版遇到一行日期非法就整批失败；第二版为了“提高成功率”加了 `except Exception: continue`，结果某次上游改了列名，五万行全部被跳过，任务却显示成功完成 0 条。',
      troubleshooting: [
        {
          symptom: '循环跳过了某些元素，或者报 IndexError',
          plain: '在队伍里一边点名一边把人拉走，后面的人就会往前挪，点名的人不知不觉漏掉一个。',
          likelyCause: '遍历列表的同时删除元素，导致索引前移、下一项被跳过。',
          action: '用推导式或新列表过滤：`valid = [x for x in items if keep(x)]`；如果必须原地删除，反向遍历或先收集待删项再删；不要修改正在遍历的容器大小。',
        },
        {
          symptom: '某个 elif 分支似乎永远不会执行',
          likelyCause: '前面的条件太宽泛或顺序不对，例如先判断 `total > 0` 再判断 `total >= 199`，或者用真值判断把合法的 0 当成缺失。',
          action: '把范围更窄的条件放前面；对 `None` 使用 `is None` 判断；用参数化测试覆盖 0、空串、边界金额等值。',
        },
        {
          symptom: '导入任务显示成功，但实际没有任何数据进入系统',
          likelyCause: '宽泛的 `except Exception: continue` 把字段缺失、类型错误、甚至代码 bug 都当成坏数据跳过，且没有计数和日志。',
          action: '只捕获预期的数据异常（如 ValueError、KeyError 包装后的 RowError），记录行号与原因；系统异常让它暴露；输出成功/失败计数，超过阈值时让任务失败。',
        },
      ],
      checklist: [
        { text: '循环都有明确退出条件', note: 'while 循环里至少有一条让条件最终为假的语句，或者有界遍历与超时保护。' },
        { text: '不吞掉非预期异常', note: '只捕获你知道如何处理的异常类型；记录错误数量、样例与行号。' },
        { text: '边界值有参数化测试', note: '0、空列表、None、刚好等于阈值的值、超过上限的值都值得单独断言。' },
        { text: '推导式保持单层可读', note: '看到两层以上 for 或带副作用的表达式时，改回普通循环或拆成小函数。' },
      ],
      exercises: [
        {
          question: '把下面代码改成生成器表达式：squares = []; for x in range(10): if x % 2 == 0: squares.append(x * x)，并求总和。',
          hint: '把方括号改成圆括号，传给 sum。',
          answer: 'sum(x * x for x in range(10) if x % 2 == 0)，结果是 0 + 4 + 16 + 36 + 64 = 120。',
        },
        {
          question: 'match 分支 case {"action": "delete", "id": int(item_id)} if item_id > 0 中，如果 id 是字符串 "7" 会匹配吗？',
          hint: 'int(item_id) 模式要求值本身就是整数。',
          answer: '不会匹配。结构模式中的 int(item_id) 只在值确实是 int 类型时匹配，字符串 "7" 不会通过；这样可以把类型校验写进模式里。',
        },
      ],
      references: [
        { label: 'Python 教程：更多控制流工具', url: 'https://docs.python.org/3/tutorial/controlflow.html' },
        { label: '复合语句：match', url: 'https://docs.python.org/3/reference/compound_stmts.html#the-match-statement' },
      ],
    },
  },
  {
    slug: 'python-functions-closures',
    moduleId: 'functions',
    order: 2,
    title: '函数、作用域与闭包：让行为可组合',
    summary:
      '掌握参数设计、LEGB 作用域、闭包与装饰器。理解可变默认参数和晚绑定这两个经典坑，写出可测试、可复用的函数。',
    minutes: 13,
    level: '入门',
    tags: ['函数', '闭包', '装饰器', '作用域'],
    objectives: [
      '设计清晰的位置参数、仅关键字参数与默认值，避开可变默认参数陷阱',
      '解释 LEGB 作用域、nonlocal 与闭包的捕获机制，修复循环晚绑定问题',
      '写出保留元信息的装饰器，并判断什么时候用 functools 工具',
    ],
    context: {
      scene: '重试装饰器上线后，监控里所有函数名都变成了 wrapper，接口文档里的参数也消失了；另一个事件总线在循环里注册 lambda，结果所有事件都调用了最后一个处理器。',
      why: '函数是组织逻辑的最小单元；闭包与装饰器让行为可以组合，但捕获规则搞错时会制造极难定位的共享状态。',
      where: 'Web 框架依赖注入与中间件、重试与限流装饰器、回调注册、缓存、测试夹具与工厂函数。',
      role: '函数把数据流封装成可测试的边界；闭包和装饰器在框架层负责把横切能力（日志、鉴权、重试）附加到业务函数上。',
    },
    plain: {
      oneLiner: '函数是一段有名字的行为；闭包是函数随身记住了它被创建时所在作用域里的变量。',
      analogy: '普通食谱只列步骤；闭包像一份便当食谱，它自带创建时厨房里的那瓶调料，之后不管拿到哪里做，用的都是同一瓶。',
      misconception: '以为循环里写的每个 lambda 都记住了当时的循环变量。闭包捕获的是变量本身而不是那一刻的值，循环结束后它们看到的都是最后一个值；需要固定值就要用默认参数或 partial。',
    },
    blocks: [
      {
        type: 'p',
        text: '定义函数时，默认参数的值只计算一次并绑定在函数对象上。如果默认值是列表、字典等可变对象，所有调用会共享它。正确做法是用 `None` 作哨兵，在函数体内创建新容器。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '参数设计：默认值、仅关键字参数与可变参数',
          code: `def add_tag(tag: str, tags: list[str] | None = None) -> list[str]:
    # None 哨兵：每次调用得到独立列表
    result = [] if tags is None else list(tags)
    result.append(tag)
    return result

print(add_tag('python'))        # ['python']
print(add_tag('web'))           # ['web']：不会累积

# * 之后是仅关键字参数：调用时必须写名字，防止位置参数传错
def fetch(url: str, *, timeout: float = 5.0, retries: int = 2) -> str:
    return f'GET {url} (timeout={timeout}, retries={retries})'

print(fetch('/users', retries=4))   # GET /users (timeout=5.0, retries=4)

# *args 收集多余位置参数，**kwargs 收集多余关键字参数
def log(level: str, message: str, **fields: object) -> None:
    print(level, message, fields)

log('INFO', 'order paid', order_id=42, amount=99.5)`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '永远不要把 []、{}、set() 直接写成默认值',
        text: '`def add(item, bucket=[])` 的 bucket 在函数定义时只创建一次，多次调用会在同一个列表上累积。改成 `bucket=None`，在函数体里 `if bucket is None: bucket = []`。',
      },
      {
        type: 'plain',
        focus: '闭包到底“闭”住了什么？',
        text: '内部函数用到了外部函数的变量，外部函数返回后这个变量不会被销毁，而是被内部函数随身带着，这就是闭包。它带的是变量这个“格子”，不是创建那一刻拍下的快照。',
        terms: [
          { term: 'LEGB 规则', meaning: '名字查找顺序：Local 局部 → Enclosing 外层函数 → Global 模块 → Builtins 内置。' },
          { term: 'nonlocal', meaning: '在内部函数里声明要修改外层函数的变量，而不是新建一个局部变量。' },
          { term: '闭包 (closure)', meaning: '引用了外层作用域变量的内部函数，连同这些变量的绑定一起存在。' },
          { term: '晚绑定 (late binding)', meaning: '闭包在调用时才去读取自由变量的值；循环变量的最终值会被所有闭包看到。' },
        ],
        example: 'counter = make_counter() 里的 count 只属于这个 counter；再调用一次 make_counter() 会得到另一个独立的 count。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '闭包与 late binding',
          code: `def make_counter(start: int = 0):
    count = start
    def increment(step: int = 1) -> int:
        nonlocal count
        count += step
        return count
    return increment

tick = make_counter()
print(tick(), tick(5))     # 1 6
other = make_counter(10)
print(other())             # 11：和 tick 互不影响

# 反例：所有 lambda 都捕获同一个变量 i
handlers = [lambda event: f'handler-{i}:{event}' for i in range(3)]
print([h('x') for h in handlers])   # 都是 handler-2:x

# 修复 1：默认参数在创建时求值，固定当前 i
handlers = [lambda event, i=i: f'handler-{i}:{event}' for i in range(3)]
print([h('x') for h in handlers])   # handler-0:x handler-1:x handler-2:x`,
        },
      },
      {
        type: 'h2',
        text: '一等函数、partial 与装饰器',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'functools：partial、wraps 与 cache',
          code: `from functools import cache, partial, wraps
import time

def retry(times: int = 3):
    def decorator(func):
        @wraps(func)                  # 保留 __name__、__doc__、参数签名信息
        def wrapper(*args, **kwargs):
            last_error: Exception | None = None
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except ConnectionError as exc:
                    last_error = exc
                    print(f'{func.__name__} 第 {attempt} 次失败')
            raise last_error
        return wrapper
    return decorator

@retry(times=2)
def ping() -> str:
    raise ConnectionError('network down')

print(ping.__name__)    # ping；没有 wraps 时这里会是 wrapper

# partial 固定部分参数
def power(base: int, exponent: int) -> int:
    return base ** exponent

square = partial(power, exponent=2)
print(square(9))        # 81

# cache：纯函数的记忆化，参数必须可哈希
@cache
def fib(n: int) -> int:
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(60))          # 1548008755920，瞬间返回`,
        },
      },
      {
        type: 'table',
        head: ['工具', '解决什么问题', '使用边界'],
        rows: [
          ['默认参数 None 哨兵', '避免每次调用共享同一个可变对象', 'None 是合法值时改用自定义哨兵对象'],
          ['仅关键字参数 *', '强制调用方写明参数名，减少位置传参错误', '参数较多、存在布尔开关时特别有用'],
          ['闭包 + nonlocal', '在函数之间封装一份私有状态', '状态复杂或需要并发保护时改用类'],
          ['functools.partial', '固定部分参数，生成新可调用对象', '需要修改函数签名元数据时注意 __name__'],
          ['functools.wraps', '让装饰器后的函数保留原函数元信息', '始终写在 wrapper 上，框架和测试工具依赖它'],
          ['functools.cache', '缓存纯函数结果，避免重复计算', '参数必须可哈希；有副作用或依赖外部状态时不要用'],
        ],
      },
      {
        type: 'callout',
        tone: 'tip',
        title: '先写纯函数，再包一层边界',
        text: '计算逻辑尽量写成“输入决定输出、不改外部状态”的纯函数，好测试也好缓存；文件、网络、时间、随机数这些副作用放到外层壳里。这样 80% 的逻辑可以用普通单元测试覆盖。',
      },
    ],
    exercise: {
      question: '为什么 def add(item, bucket=[]) 会在多次调用之间累积元素？应该怎么改？',
      hint: '默认值是在什么时候计算的？',
      answer: '默认参数在函数定义执行时只求值一次，bucket 绑定到同一个列表对象上，每次调用 append 都改它。改成 def add(item, bucket=None): if bucket is None: bucket = []; bucket.append(item); return bucket，每次调用都会创建新列表（或者由调用方传入自己的列表）。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '任务服务里有一个 retry 装饰器，上线后发现 APM 里所有任务都叫 wrapper，参数信息也丢了；同时事件总线用 `for name in names: bus.on(name, lambda e: handle(name, e))` 注册监听器，结果不管收到什么事件，都只执行最后一个 name 的处理函数。',
      troubleshooting: [
        {
          symptom: '被装饰的函数 __name__ 都变成 wrapper，pytest 收集不到多个测试',
          plain: '包装纸把礼物原来的标签盖住了，点名时只看到“包装纸”。',
          likelyCause: '装饰器里的 wrapper 没有使用 `@functools.wraps(func)`，原函数的名字、文档和参数元信息丢失。',
          action: '在 wrapper 上加 `@wraps(func)`；需要保留签名供 FastAPI 等框架检查时，确保包装链每一层都用 wraps；写单测断言装饰后 `__name__` 与原函数相同。',
        },
        {
          symptom: '循环里注册的回调全部执行同一个处理函数',
          likelyCause: '闭包晚绑定：lambda 在调用时才读取循环变量 name，此时它已经是最后一个值。',
          action: '用默认参数固定：`lambda e, name=name: handle(name, e)`；或用 `functools.partial(handle, name)`；或者把注册逻辑提取成函数，让每次循环产生独立的局部作用域。',
        },
        {
          symptom: '多次调用函数时，上一次的数据出现在下一次结果里',
          likelyCause: '使用了可变默认参数，或者把可变状态放在模块级/类属性上被所有实例共享。',
          action: '用 None 哨兵在函数体内新建容器；状态要么通过参数显式传入，要么封装进实例属性并在 `__init__` 中创建；为重复调用写测试断言两次结果互不影响。',
        },
      ],
      checklist: [
        { text: '审查每个函数的可变默认参数', note: '搜索 `=[]`、`={}`、`=set()`；有则改成 None 哨兵或不可变默认值。' },
        { text: '所有装饰器都使用 functools.wraps', note: '包括重试、计时、鉴权、缓存等横切装饰器。' },
        { text: '闭包捕获的是值还是变量要明确', note: '循环里创建闭包时，用默认参数或 partial 固定当前值，并写测试验证。' },
        { text: '共享状态有明确的所有者', note: '闭包/类各自持有一份状态，实例之间互不影响；需要并发时考虑加锁或无共享设计。' },
      ],
      exercises: [
        {
          question: '写一个 make_multiplier(factor) 返回函数，使 double = make_multiplier(2) 时 double(21) 返回 42。',
          hint: '内部函数读取外层变量 factor。',
          answer: 'def make_multiplier(factor): return lambda value: value * factor。double = make_multiplier(2)，double(21) 得到 42。',
        },
        {
          question: '@cache 装饰的函数如果接收一个 list 参数会发生什么？为什么？',
          hint: '缓存需要用参数做字典的 key。',
          answer: '会抛 TypeError: unhashable type: "list"。cache 内部用参数作缓存键，而 list 不可哈希；可以改成传入 tuple，或把逻辑改成接收不可变的参数组合。',
        },
      ],
      references: [
        { label: 'Python 教程：定义函数', url: 'https://docs.python.org/3/tutorial/controlflow.html#defining-functions' },
        { label: 'functools：wraps、cache、partial', url: 'https://docs.python.org/3/library/functools.html' },
      ],
    },
  },
  {
    slug: 'python-iterators-generators',
    moduleId: 'functions',
    order: 3,
    title: '迭代器与生成器：按需产出数据流',
    summary:
      '区分可迭代对象与迭代器，用 yield 写出惰性管线。理解单次消费、StopIteration 与流式聚合，避免大文件处理时内存被打满。',
    minutes: 13,
    level: '进阶',
    tags: ['迭代器', '生成器', 'itertools', '惰性求值'],
    objectives: [
      '解释 for 循环背后的 iter / next 协议，并手写一个迭代器',
      '用生成器函数与生成器表达式搭建流式过滤管线，理解单次消费语义',
      '使用 itertools.islice、batched 等工具处理大文件、分页与批处理',
    ],
    context: {
      scene: '日志分析脚本用列表推导式把所有行解析后放进内存，遇到 8GB 的日志文件直接被容器 OOM 杀掉；改成生成器后，又在同一个生成器上做了两次汇总，第二份报表全是 0。',
      why: '数据量一大，“先把全部结果放进列表”就不可行；惰性数据流让内存只和当前元素有关，同时代码仍然清晰可组合。',
      where: '大文件逐行处理、日志管道、分页拉取、流式聚合、测试数据生成、批量请求。',
      role: '迭代协议是 for、推导式、解包、zip、map 等所有遍历语法的共同底座；生成器是构建内存友好型数据处理管线的核心工具。',
    },
    plain: {
      oneLiner: '迭代器是“记得下一次取哪”的游标；生成器是用 yield 写出来的惰性数据流。',
      analogy: '列表像把整箱水果一次性搬回家；生成器像传送带，需要一颗才送一颗，仓库里不需要同时堆下整箱。',
      misconception: '以为生成器可以像列表一样反复遍历。生成器只能消费一次，遍历完就耗尽；如果需要再次使用，要么重新调用生成器函数，要么明确地 list() 物化。',
    },
    blocks: [
      {
        type: 'p',
        text: '可迭代对象实现 `__iter__`，每次调用返回一个迭代器；迭代器实现 `__next__`，返回下一个元素，没有更多元素时抛出 `StopIteration`。`for x in obj` 的本质就是先 `iter(obj)`，再不断 `next()`，直到捕获 `StopIteration`。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '手写迭代器与耗尽语义',
          code: `class Countdown:
    def __init__(self, start: int):
        self.current = start

    def __iter__(self):
        return self            # 迭代器返回自己

    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        value = self.current
        self.current -= 1
        return value

for n in Countdown(3):
    print(n)                   # 3 2 1

it = iter([10, 20])
print(next(it))                # 10
print(next(it, 'done'))        # 20
print(next(it, 'done'))        # done：耗尽后用默认值，不抛异常`,
        },
      },
      {
        type: 'plain',
        focus: 'yield 到底做了什么？',
        text: '普通函数 return 一次就结束；含 yield 的函数调用时并不执行函数体，而是返回一个生成器。每次向它要下一个值，函数就运行到下一个 yield，把值交出去并暂停，下次再从这里继续。',
        terms: [
          { term: '可迭代对象 (iterable)', meaning: '能交给 for 遍历的对象，如 list、dict、文件对象、生成器。' },
          { term: '迭代器 (iterator)', meaning: '同时实现 __iter__ 和 __next__ 的对象，记录当前遍历位置。' },
          { term: '生成器 (generator)', meaning: '由含 yield 的函数或生成器表达式创建的迭代器，惰性产出值。' },
          { term: '惰性求值', meaning: '只有被请求下一个元素时才执行计算，没请求的部分不会运行。' },
        ],
        example: '读取文件时，for line in file 每次只读入一行，所以几十 GB 的日志也能用几乎固定的内存逐行处理。',
      },
      {
        type: 'h2',
        text: '生成器函数与流式管线',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用生成器搭建日志聚合管线',
          code: `from collections.abc import Iterable, Iterator

def parse_lines(lines: Iterable[str]) -> Iterator[dict]:
    for line_no, raw in enumerate(lines, start=1):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        try:
            method, path, status, ms = line.split()
            yield {'line': line_no, 'method': method, 'path': path,
                   'status': int(status), 'ms': int(ms)}
        except ValueError as exc:
            raise ValueError(f'第 {line_no} 行格式错误: {raw!r}') from exc

def only_errors(records: Iterable[dict]) -> Iterator[dict]:
    for record in records:
        if record['status'] >= 500:
            yield record

lines = [
    'GET /health 200 4',
    'POST /orders 500 820',
    'GET /users 200 12',
    'POST /pay 503 1500',
]

errors = only_errors(parse_lines(lines))
# 逐条消费，内存里最多一个元素
for error in errors:
    print(error['path'], error['ms'])

# 生成器表达式 + itertools：取前 2 条、分批
from itertools import batched, islice

slow = (f'{r["path"]} {r["ms"]}ms' for r in parse_lines(lines) if r['ms'] > 100)
print(list(islice(slow, 2)))                    # ['/orders 820ms', '/pay 1500ms']

records = parse_lines(lines)
for batch in batched(records, 2):
    print('batch size =', len(batch))           # 2 2`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '生成器只能遍历一次',
        text: '`errors = only_errors(parse_lines(lines))` 是一个一次性游标。第一次 `for` 消费完后它就耗尽了，第二次再遍历得到空结果。需要多次使用时，请重新调用生成器函数，或者在内存允许时显式物化为列表。',
      },
      {
        type: 'table',
        head: ['维度', 'list', '生成器'],
        rows: [
          ['内存占用', '与元素总数成正比', '通常只保留当前元素与少量状态'],
          ['能否重复遍历', '可以', '不可以，耗尽后为空'],
          ['len / 下标访问', '支持', '不支持'],
          ['适用场景', '需要排序、随机访问、多次复用', '大文件、流式 ETL、一次性聚合、无限序列'],
          ['调试难度', '可直接打印整个列表', '需要逐个 next 或先 islice 取样'],
        ],
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'yield from 与一次性聚合',
          code: `def read_pages(pages: list[list[dict]]):
    # yield from 把子迭代器的元素逐个交出去
    for page in pages:
        yield from page

def top_slow(records, limit: int = 3):
    import heapq
    # 只保留最大的 limit 条，内存 O(limit)
    return heapq.nlargest(limit, records, key=lambda item: item['ms'])

pages = [[{'path': '/a', 'ms': 5}], [{'path': '/b', 'ms': 90}, {'path': '/c', 'ms': 30}]]
print([item['path'] for item in top_slow(read_pages(pages), 2)])  # ['/b', '/c']`,
        },
      },
    ],
    exercise: {
      question: 'squares = (x * x for x in range(5))，两次执行 sum(squares) 分别得到什么？为什么？',
      hint: '生成器的状态在两次 sum 之间如何变化？',
      answer: '第一次得到 0 + 1 + 4 + 9 + 16 = 30；第二次得到 0，因为生成器已经耗尽，不会重新开始。若想多次求和，应定义生成器函数并在每次需要时调用，或写成列表。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '运营日报脚本要读取 Nginx 日志并输出“错误数、最慢路径 Top 10、按小时错误分布”。第一版用 `read().splitlines()` 加列表推导式，大日志直接 OOM；第二版改成生成器后，发现最慢路径列表是空的，因为错误统计已经先把记录消费完了。',
      troubleshooting: [
        {
          symptom: '第二次遍历生成器结果为空，汇总恒为 0',
          plain: '传送带上的货已经被第一轮拿光了，第二轮再等也等不到。',
          likelyCause: '生成器/迭代器已被第一次循环消费完，后续代码复用了同一个生成器对象。',
          action: '为每个统计目的重新调用生成器函数得到新游标，或只遍历一次并在单次循环里同时更新多个聚合器（计数、堆、按小时字典）；若数据量小且需多次复用，显式 list() 物化并注明内存代价。',
        },
        {
          symptom: '处理大文件时内存持续上涨，最终被 OOM 杀掉',
          likelyCause: '调用 read()/readlines()/splitlines() 把整个文件读入内存，或把每条解析结果都 append 进列表。',
          action: '直接迭代文件对象或按固定大小分块读取；每一层只 yield 转换后的元素；聚合法只保留计数、累加器或 `heapq.nlargest(limit, ...)`。',
        },
        {
          symptom: '错误堆栈指向消费处，看不出是哪一行数据导致的问题',
          likelyCause: '生成器在真正被消费时才执行，异常抛出位置在调用方循环处。',
          action: '在解析生成器内部捕获并附加上下文（行号、原始文本）后用 `raise ... from exc` 抛出；日志记录行号；必要时把坏行写入单独的错误文件继续处理。',
        },
      ],
      checklist: [
        { text: '一次性消费的接口在命名与文档里写清楚', note: '例如用 iterator / stream 命名，docstring 标明“只能遍历一次”。' },
        { text: '大文件处理不使用 read() / readlines()', note: '优先 `for line in file` 或分块读取；需要随机访问时才考虑 mmap 或数据库索引。' },
        { text: '生成器函数返回惰性产出的值', note: '不要在生成器函数里先构建一个大列表再 yield；那样内存优势就消失了。' },
        { text: '管线每一步只做一件事', note: '解析、过滤、转换、聚合分开成小函数，方便单独测试和复用。' },
      ],
      exercises: [
        {
          question: '写一个生成器函数 take(items, n)，只产出 items 的前 n 个元素。',
          hint: '用 enumerate 计数，到 n 就 return。',
          answer: 'def take(items, n):\n    for index, item in enumerate(items):\n        if index >= n:\n            return\n        yield item。更简洁的版本是 from itertools import islice; return islice(items, n)，注意它是普通函数返回迭代器。',
        },
        {
          question: '一个函数返回迭代器，调用方打印它两次得到不同的地址和空结果。请指出两个最可能的原因。',
          hint: '迭代器 vs 可迭代对象；一次性消费。',
          answer: '第一，返回值是生成器/迭代器而不是列表，已被第一次消费；第二，需要多次读取时应返回列表，或让调用方每次重新调用生成器函数。另外注意两个不同的生成器对象即使使用同一函数也互不共享状态。',
        },
      ],
      references: [
        { label: '迭代器类型与生成器', url: 'https://docs.python.org/3/library/stdtypes.html#iterator-types' },
        { label: 'itertools：高效循环迭代工具', url: 'https://docs.python.org/3/library/itertools.html' },
      ],
    },
  },
  {
    slug: 'python-modules-env',
    moduleId: 'functions',
    order: 4,
    title: '模块、包与虚拟环境：让项目可复现',
    summary:
      '理解 import 搜索路径、包结构与 __main__ 保护，用虚拟环境隔离依赖。解决“我电脑能跑”的经典问题，为工程化项目打底。',
    minutes: 12,
    level: '入门',
    tags: ['import', '包', 'venv', '可复现'],
    objectives: [
      '解释模块与包的结构、import 查找顺序以及 __name__ == "__main__" 的作用',
      '创建和使用虚拟环境，确认命令运行在正确的解释器与依赖集合里',
      '识别循环导入、遮蔽标准库和运行方式不一致等常见导入故障',
    ],
    context: {
      scene: '新同事拉下项目后运行 pytest 报 ModuleNotFoundError: No module named shop；另一位同事把脚本命名为 platform.py，结果第三方库运行异常，排查了半天才发现它遮蔽了标准库。',
      why: '代码在谁的电脑上、用哪个解释器、装了哪些版本，决定了它能不能复现；环境问题往往伪装成代码 bug。',
      where: '每个 Python 项目的起点：目录结构、虚拟环境、入口脚本、导入关系、CI 安装依赖。',
      role: '模块系统决定代码如何被组织和复用，虚拟环境决定运行时依赖从哪里来；两者共同保证“在本机、在 CI、在服务器上跑的是同一套东西”。',
    },
    plain: {
      oneLiner: '模块是一个 .py 文件，包是放模块的目录；虚拟环境是专门给一个项目用的独立 Python 与依赖房间。',
      analogy: '系统 Python 像公共厨房，谁都能用，但调料版本容易打架；虚拟环境像给每个项目配的小厨房，按项目清单装调料，互不干扰。',
      misconception: '以为 pip install 一定装进了当前项目。实际上它可能装到了全局环境或另一个虚拟环境；用 `python -m pip` 并核对 `sys.executable` 才能确认。',
    },
    blocks: [
      {
        type: 'p',
        text: 'import 时 Python 会按 `sys.path` 的顺序查找模块：运行入口所在目录、当前工作目录（取决于运行方式）、PYTHONPATH、标准库、site-packages。导入包时执行包的 `__init__.py`（普通包），所以 `__init__.py` 里不要放重逻辑。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'text',
          title: '一个清晰的包结构',
          code: `shop/
  __init__.py          # 可以留空，或只暴露公共 API
  pricing.py           # 业务逻辑
  cli.py               # 入口：python -m shop.cli
tests/
  test_pricing.py`,
        },
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '模块入口与 python -m 执行',
          code: `# shop/pricing.py
def total_with_tax(subtotal: float, rate: float) -> float:
    return round(subtotal * (1 + rate), 2)

# shop/cli.py
from shop.pricing import total_with_tax

def main() -> None:
    print(total_with_tax(100, 0.08))

if __name__ == '__main__':   # 被 import 时不自动执行，只有直接运行才执行
    main()`,
        },
      },
      {
        type: 'plain',
        focus: '为什么 python -m 比直接运行文件更可靠？',
        text: '直接运行 `python app/main.py` 时，Python 把 `app/` 目录放在搜索路径第一位，项目根目录不在里面，所以 `from app.config import settings` 会找不到包。用 `python -m app.main` 则以模块方式从当前目录导入，包结构和相对导入都能正常工作。',
        terms: [
          { term: '模块 (module)', meaning: '一个 .py 文件，导入后是一个 module 对象，拥有自己的命名空间。' },
          { term: '包 (package)', meaning: '包含 __init__.py 的目录（或命名空间包），用来组织多个模块。' },
          { term: 'sys.path', meaning: 'import 查找模块时依次搜索的目录列表。' },
          { term: '虚拟环境 (venv)', meaning: '一套独立的 Python 可执行文件和 site-packages，按项目安装依赖。' },
        ],
        example: '在项目根目录运行 `python -m venv .venv`，激活后 `python -m pytest`，这样 pytest 和项目代码一定来自同一套环境。',
      },
      {
        type: 'h2',
        text: '虚拟环境与依赖安装',
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '创建、激活与验证虚拟环境',
          code: `# 在项目根目录：创建名为 .venv 的虚拟环境
python -m venv .venv

# 激活（三选一，按系统）
source .venv/bin/activate          # macOS / Linux
.venv\\Scripts\\activate             # Windows CMD / PowerShell（旧版）
.venv\\Scripts\\Activate.ps1         # Windows PowerShell

# 确认当前 python 指向 .venv 里的解释器
python -c "import sys; print(sys.executable)"

# 始终用 python -m pip，保证安装到当前解释器
python -m pip install -U pip
python -m pip install pytest
python -m pytest

# 退出虚拟环境
deactivate`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要用标准库的名字给自己的文件命名',
        text: '项目里出现 `logging.py`、`json.py`、`types.py`、`platform.py` 等文件时，Python 会优先导入你的文件，导致标准库或第三方库行为异常。模块命名要具体，例如 `log_config.py`、`json_utils.py`。',
      },
      {
        type: 'table',
        head: ['导入写法', '示例', '建议'],
        rows: [
          ['绝对导入', 'from shop.pricing import total_with_tax', '首选，清晰且不依赖当前文件位置'],
          ['包内相对导入', 'from .pricing import total_with_tax', '适合深层包内引用兄弟模块，别在脚本入口文件里用'],
          ['导入模块对象', 'import shop.pricing as pricing', '避免同名冲突，明确来源'],
          ['星号导入', 'from shop.pricing import *', '不推荐；污染命名空间，难看出符号来源'],
          ['运行包内模块', 'python -m shop.cli', '推荐；直接在包目录外 python shop/cli.py 容易导入失败'],
        ],
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '排查环境：先看解释器和路径',
          code: `which python            # macOS / Linux；Windows 用 where python 或 Get-Command python
python -c "import sys; print(sys.executable)"
python -c "import sys; print(*sys.path, sep='\\n')"
python -m pip list       # 当前环境已安装包
python -m pip check      # 依赖版本冲突检查`,
        },
      },
      {
        type: 'list',
        items: [
          '把 `.venv/` 写进 `.gitignore`；不要提交虚拟环境目录。',
          '依赖声明写进 `pyproject.toml`（下一阶段工程化课程会详细讲），锁定文件提交到版本库。',
          '容器和 CI 里也使用同一套 `python -m ...` 命令，避免“本机全局装过所以能跑”。',
          '包与测试目录同级：`shop/` 和 `tests/` 都放在项目根目录下，测试里直接 `from shop...` 导入。',
        ],
      },
    ],
    exercise: {
      question: '为什么在项目根目录直接运行 python app/main.py 时 from app.config import settings 可能报 ModuleNotFoundError，而 python -m app.main 可以？',
      hint: '比较 sys.path[0] 分别是哪个目录。',
      answer: '直接运行文件时 sys.path[0] 是脚本所在目录 app/，项目根目录不在 sys.path 中，所以找不到名为 app 的包。python -m app.main 以模块方式运行，sys.path[0] 是当前工作目录（项目根），因此可以正确导入 app.config。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '团队在 CI 上运行测试全部通过，但新同事本地执行 `pytest` 却报找不到包。后来发现 CI 脚本用的是 `python -m pytest` 并先安装了项目，而同事直接用了全局环境里的 pytest，且项目根目录存在一个名为 `types.py` 的旧文件。',
      troubleshooting: [
        {
          symptom: 'ModuleNotFoundError: No module named "shop"，但在 IDE 里可以点进去',
          plain: '运行时解释器找模块的地图里，没有项目根本这个地点。',
          likelyCause: 'pytest/脚本在错误的目录启动，或项目没有以可编辑方式安装到当前环境，或者用的是项目外的全局解释器。',
          action: '在项目根目录执行并统一用 `python -m pytest`；把项目安装进当前虚拟环境（`python -m pip install -e .`）；确认 `sys.executable` 指向 `.venv`；测试目录保持与包同级。',
        },
        {
          symptom: '标准库或第三方库出现奇怪的 AttributeError / ImportError',
          likelyCause: '项目文件或包名与标准库模块同名（如 `types.py`、`logging.py`、`json.py`），遮蔽了正常模块。',
          action: '改名文件；检查 `python -c "import types; print(types.__file__)"` 确认导入来源；在代码规范里禁止用标准库名命名模块。',
        },
        {
          symptom: '循环导入：ImportError: cannot import name ... from partially initialized module',
          likelyCause: '模块 A 在顶层导入 B，B 又导入 A，其中一个在初始化完成前就被使用。',
          action: '理清依赖方向，把共用类型或函数下沉到独立模块（如 `models.py`）；把一方导入移到函数内部延迟执行；用接口/协议解耦，避免包 `__init__.py` 里导入所有子模块。',
        },
      ],
      checklist: [
        { text: '命令统一使用 python -m 形式', note: '尤其是 pip、pytest、venv、mypy、ruff；这样总是作用于当前解释器。' },
        { text: '依赖声明与锁定文件都在版本库里', note: 'pyproject.toml 声明直接依赖，锁文件固定可复现的版本；不在 README 里写“先全局 pip install 一堆”。' },
        { text: '.venv 不提交，IDE 解释器指向 .venv', note: '提交 .gitignore；在新机器上按 README 三条命令即可重建环境。' },
        { text: '没有与标准库同名的模块或包', note: '新增文件前先想一下是否与常用标准库重名。' },
        { text: '包内模块通过 python -m 运行', note: '入口模块写 if __name__ == "__main__": main()，并使用绝对导入。' },
      ],
      exercises: [
        {
          question: '当前终端里运行 python -m pip list 看不到 pytest，但 pytest --version 有输出版本。最可能发生了什么？',
          hint: '两个 pytest 可能来自不同环境。',
          answer: 'pytest 命令来自另一个环境（全局安装或别的虚拟环境），而当前 python 是 .venv 里的解释器。应该统一用 `python -m pytest`，或先 `python -m pip install pytest` 把依赖装进当前环境。',
        },
        {
          question: 'shop/__init__.py 里写了 from .pricing import total_with_tax，shop/cli.py 写了 from shop.pricing import total_with_tax。模块加载顺序大致是什么？',
          hint: '导入子模块会先初始化父包。',
          answer: '导入 shop.cli 时先初始化包 shop，执行 shop/__init__.py，它又导入 shop.pricing 并绑定 total_with_tax；之后加载 shop.cli。这样能工作，但 __init__.py 里放导入会拉长启动路径，也更容易引发循环导入，建议保持 __init__.py 轻量。',
        },
      ],
      references: [
        { label: 'Python 教程：模块', url: 'https://docs.python.org/3/tutorial/modules.html' },
        { label: 'venv：创建虚拟环境', url: 'https://docs.python.org/3/library/venv.html' },
      ],
    },
  },
]
