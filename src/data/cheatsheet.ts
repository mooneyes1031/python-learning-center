import type { CheatCategory, CheatEntry } from '@/types/content'

export const cheatCategories: CheatCategory[] = [
  {
    id: 'basics',
    name: '基础语法',
    label: 'BASICS',
    description: '绑定、解包、格式化、推导式与模式匹配：每天都会用到的高频写法。',
    accent: '#2b649b',
    entries: [
      {
        id: 'unpacking',
        title: '解包与星号收集',
        syntax: 'a, *rest = items   |   merged = [*a, *b]',
        description: '一行拆出首项和剩余项，或用星号把可迭代对象展开进列表、元组和调用参数。',
        example: `first, *middle, last = [1, 2, 3, 4, 5]
print(first, middle, last)
print([*middle, *[9, 10]])`,
        output: `1 [2, 3, 4] 5
[2, 3, 4, 9, 10]`,
      },
      {
        id: 'fstring-format',
        title: 'f-string 格式化',
        syntax: 'f"{value:format_spec}"',
        description: '在花括号里直接写表达式和格式说明符：补零、千分位、百分比、小数位与调试输出都靠它。',
        example: `amount = 1234.5
rate = 0.075
print(f"{amount:,.2f}")
print(f"{rate:.2%}")
print(f"{amount=:.0f}")`,
        output: `1,234.50
7.50%
amount=1234`,
      },
      {
        id: 'comprehension',
        title: '列表 / 字典 / 集合推导式',
        syntax: '[expr for x in it if cond]',
        description: '用一行表达式生成新容器；逻辑复杂或需要多个分支时改回普通循环，可读性优先。',
        example: `prices = [120, 80, 200]
print([p * 0.8 for p in prices if p >= 100])
print({p: p * 0.8 for p in prices})
print({p % 7 for p in prices})`,
        output: `[96.0, 160.0]
{120: 96.0, 80: 64.0, 200: 160.0}
{1, 3, 4}`,
      },
      {
        id: 'walrus',
        title: '海象运算符 :=',
        syntax: 'if (n := len(items)) > 10:',
        description: '在表达式里同时赋值并判断，避免先调用一次函数、下一行再重复调用或写临时变量。',
        example: `def load():
    print("loading")
    return [1, 2, 3, 4]

if (items := load()) and len(items) > 2:
    print("count:", len(items))`,
        output: `loading
count: 4`,
      },
      {
        id: 'match-case',
        title: 'match / case 结构模式匹配',
        syntax: 'match value:\n    case {"type": "a", "x": x}: ...',
        description: '按结构解构字典、列表、对象，而不是写一长串 if/elif isinstance。用 case _: 兜底并处理未知情况。',
        example: `def describe(event):
    match event:
        case {"type": "paid", "amount": amount} if amount > 0:
            return f"paid {amount}"
        case {"type": "refund"}:
            return "refund"
        case _:
            return "unknown"

print(describe({"type": "paid", "amount": 25}))
print(describe({"type": "other"}))`,
        output: `paid 25
unknown`,
      },
      {
        id: 'enumerate-zip',
        title: 'enumerate 与 zip',
        syntax: 'for i, x in enumerate(items, start=1)   |   for a, b in zip(xs, ys, strict=True)',
        description: '需要下标时用 enumerate，并行遍历用 zip；strict=True 在长度不一致时报错，避免静默截断数据。',
        example: `names = ["a", "b"]
scores = [90, 85]
for rank, (name, score) in enumerate(zip(names, scores, strict=True), start=1):
    print(rank, name, score)`,
        output: `1 a 90
2 b 85`,
      },
      {
        id: 'conditional-expr',
        title: '三元表达式与 or 默认值',
        syntax: 'a if cond else b   |   value or default',
        description: '条件表达式适合简单的二选一；注意 or 会把 0、空字符串、空列表也当成假值，计数和金额场景要显式判断 is None。',
        example: `count = 0
label = "none" if count is None else str(count)
limit = count if count is not None else 100
print(label, limit)

def find(flag):
    return "x" if flag else None
print(find(False) or "fallback")`,
        output: `0 0
fallback`,
      },
      {
        id: 'slice',
        title: '切片与步长',
        syntax: 'seq[start:stop:step]',
        description: '左闭右开区间，越界不报错；[::-1] 反转，[:] 浅拷贝，切片永远不会修改原序列（可变序列切片赋值除外）。',
        example: `xs = [0, 1, 2, 3, 4, 5]
print(xs[1:4])
print(xs[-2:])
print(xs[::-2])
print(xs[:])
print("python"[0:3])`,
        output: `[1, 2, 3]
[4, 5]
[5, 3, 1]
[0, 1, 2, 3, 4, 5]
pyt`,
      },
    ],
  },
  {
    id: 'collections',
    name: '容器与迭代',
    label: 'COLLECTIONS',
    description: '字典、排序、计数、分组与惰性迭代：把数据处理写得既短又清楚。',
    accent: '#256b62',
    entries: [
      {
        id: 'sorted-key',
        title: 'sorted 与多级排序',
        syntax: 'sorted(items, key=lambda x: (x.a, -x.b))',
        description: 'key 返回用来比较的元组，可正可负实现混合升降序；原列表不变，返回新列表。',
        example: `rows = [("b", 2), ("a", 3), ("a", 1)]
print(sorted(rows))
print(sorted(rows, key=lambda r: (r[0], -r[1])))
print(sorted(rows, key=lambda r: r[1], reverse=True))`,
        output: `[('a', 1), ('a', 3), ('b', 2)]
[('a', 3), ('a', 1), ('b', 2)]
[('a', 3), ('b', 2), ('a', 1)]`,
      },
      {
        id: 'counter',
        title: 'Counter 计数与 Top N',
        syntax: 'Counter(iterable).most_common(n)',
        description: '统计频次、取前 N 名或做多重集合运算；缺失键返回 0，不会抛 KeyError。',
        example: `from collections import Counter

words = "to be or not to be".split()
counts = Counter(words)
print(counts.most_common(2))
print(counts["to"], counts["missing"])
print(Counter("aab") - Counter("ab"))`,
        output: `[('to', 2), ('be', 2)]
2 0
Counter({'a': 1})`,
      },
      {
        id: 'defaultdict',
        title: 'defaultdict 分组',
        syntax: 'defaultdict(list) / defaultdict(set)',
        description: '按键分组时不用手写 if key not in groups，访问缺失键会自动创建空容器。',
        example: `from collections import defaultdict

groups = defaultdict(list)
for name, dept in [("ann", "eng"), ("bob", "ops"), ("cid", "eng")]:
    groups[dept].append(name)
print(dict(groups))
print(groups["missing"])`,
        output: `{'eng': ['ann', 'cid'], 'ops': ['bob']}
[]`,
      },
      {
        id: 'dict-merge',
        title: '字典合并与安全取值',
        syntax: 'merged = defaults | override   |   data.get("key", default)',
        description: '| 返回合并后的新字典（右侧覆盖左侧），|= 原地更新；链式取值可用 get 提供默认值或 try/except KeyError。',
        example: `defaults = {"retries": 3, "timeout": 10}
override = {"timeout": 5}
print(defaults | override)
print(defaults)
print(override.get("retries", 0))`,
        output: `{'retries': 3, 'timeout': 5}
{'retries': 3, 'timeout': 10}
0`,
      },
      {
        id: 'generator',
        title: '生成器函数与 yield',
        syntax: 'def gen():\n    yield item',
        description: '用 yield 逐个产出结果，内存只保留当前状态；适合读大文件、分页拉取和无限序列，注意生成器只能遍历一次。',
        example: `def batches(items, size):
    for start in range(0, len(items), size):
        yield items[start:start + size]

gen = batches([1, 2, 3, 4, 5], 2)
print(next(gen))
print(list(gen))
print(list(gen))`,
        output: `[1, 2]
[[3, 4], [5]]
[]`,
      },
      {
        id: 'genexpr',
        title: '生成器表达式与 any / all',
        syntax: '(expr for x in it if cond)',
        description: '把列表推导式的方括号换成圆括号就是惰性生成器；配合 sum、any、all 可以在找到答案后立刻停止。',
        example: `nums = [4, 8, 15, 16, 23, 42]
print(sum(n * n for n in nums if n % 2 == 0))
print(any(n > 40 for n in nums))
print(all(n > 0 for n in nums))`,
        output: `2100
True
True`,
      },
      {
        id: 'itertools',
        title: 'itertools 常用三件套',
        syntax: 'chain / islice / groupby',
        description: 'chain 串联多个可迭代对象，islice 切片惰性序列，groupby 需要先按同一个 key 排好序才能正确分组。',
        example: `from itertools import chain, islice, groupby

print(list(islice(chain([1, 2], [3, 4]), 3)))
rows = sorted([("a", 1), ("b", 2), ("a", 3)])
for key, group in groupby(rows, key=lambda r: r[0]):
    print(key, [r[1] for r in group])`,
        output: `[1, 2, 3]
a [1, 3]
b [2]`,
      },
      {
        id: 'set-ops',
        title: '集合运算去重与比对',
        syntax: 'a | b, a & b, a - b, a ^ b',
        description: '并集、交集、差集和对称差集用于权限比对、标签筛选；集合元素必须可哈希，不能用列表和字典。',
        example: `old = {"read", "write", "admin"}
new = {"read", "write", "export"}
print(sorted(old - new))
print(sorted(new - old))
print(sorted(old & new))`,
        output: `['admin']
['export']
['read', 'write']`,
      },
    ],
  },
  {
    id: 'functions-oop',
    name: '函数与类',
    label: 'FUNCTIONS & OOP',
    description: '参数、闭包、装饰器、dataclass 与上下文管理器：写出可组合的 Python。',
    accent: '#4c6b9b',
    entries: [
      {
        id: 'default-sentinel',
        title: '默认参数用 None 哨兵',
        syntax: 'def f(items=None):\n    items = [] if items is None else items',
        description: '默认值在函数定义时只求值一次；可变默认参数会在调用之间共享。用 None 表示“未提供”，在函数体内新建容器。',
        example: `def bad(x, bucket=[]):
    bucket.append(x)
    return bucket

def good(x, bucket=None):
    bucket = [] if bucket is None else list(bucket)
    bucket.append(x)
    return bucket

print(bad(1), bad(2))
print(good(1), good(2))`,
        output: `[1, 2] [1, 2]
[1] [2]`,
      },
      {
        id: 'args-kwargs',
        title: '可变参数与仅关键字参数',
        syntax: 'def f(a, *args, flag=False, **kwargs):',
        description: '*args 收集位置参数，**kwargs 收集关键字参数；写在 * 之后的参数只能按关键字传入，适合做布尔开关。',
        example: `def log(level, *messages, sep=" ", **context):
    parts = [str(m) for m in messages]
    print(level, sep.join(parts), context)

log("INFO", "user", "created", user_id=7, ok=True)
log("WARN", "slow", "query", sep=" | ")`,
        output: `INFO user created {'user_id': 7, 'ok': True}
WARN slow | query {}`,
      },
      {
        id: 'closure-nonlocal',
        title: '闭包与 nonlocal',
        syntax: 'def outer():\n    count = 0\n    def inner():\n        nonlocal count\n        count += 1',
        description: '内层函数读取外层变量形成闭包；要重新绑定外层变量必须声明 nonlocal，只读则不需要。',
        example: `def make_counter(start=0):
    count = start
    def inc(step=1):
        nonlocal count
        count += step
        return count
    return inc

counter = make_counter(10)
print(counter(), counter(5))`,
        output: `11 16`,
      },
      {
        id: 'decorator-wraps',
        title: '装饰器与 functools.wraps',
        syntax: '@decorator\ndef f(): ...',
        description: '装饰器接收函数并返回新函数；用 functools.wraps 保留原函数的 __name__、__doc__ 和签名信息。带参数的装饰器要多套一层。',
        example: `import functools
import time

def timed(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return fn(*args, **kwargs)
        finally:
            print(f"{fn.__name__}: {time.perf_counter() - start:.3f}s")
    return wrapper

@timed
def add(a, b):
    return a + b

print(add(2, 3), add.__name__)`,
        output: `add: 0.000s
5 add`,
      },
      {
        id: 'contextmanager',
        title: 'with 与 contextmanager',
        syntax: '@contextmanager\ndef resource():\n    try:\n        yield res\n    finally:\n        cleanup()',
        description: '生成器装饰成上下文管理器：yield 之前是进入逻辑，之后是退出逻辑；用 try/finally 保证 with 块内抛异常时也清理。',
        example: `from contextlib import contextmanager

@contextmanager
def opened(path, mode="w"):
    handle = open(path, mode, encoding="utf-8")
    try:
        yield handle
    finally:
        handle.close()

with opened("demo.txt") as f:
    f.write("hello")
print(open("demo.txt", encoding="utf-8").read())`,
        output: `hello`,
      },
      {
        id: 'dataclass',
        title: 'dataclass：可变与冻结',
        syntax: '@dataclass(slots=True) / @dataclass(frozen=True)',
        description: '自动生成 __init__、__repr__ 和 __eq__；frozen=True 生成不可变对象与哈希；slots=True 减少内存并防止拼错属性。',
        example: `from dataclasses import dataclass, field
from decimal import Decimal

@dataclass(frozen=True)
class Item:
    sku: str
    price: Decimal

@dataclass
class Cart:
    items: list[Item] = field(default_factory=list)

    @property
    def total(self) -> Decimal:
        return sum((item.price for item in self.items), Decimal("0"))

cart = Cart([Item("A1", Decimal("12.50")), Item("B2", Decimal("7.00"))])
print(cart.total, hash(Item("A1", Decimal("12.50"))) == hash(Item("A1", Decimal("12.50"))))`,
        output: `19.50 True`,
      },
      {
        id: 'dunder-context',
        title: '__enter__ / __exit__ 与资源释放',
        syntax: 'def __enter__(self): return self\n    def __exit__(self, exc_type, exc, tb): ...',
        description: '类实现两个魔术方法即可用于 with。__exit__ 返回 True 会吞掉异常，除非明确要抑制，否则返回 None/False 让异常继续传播。',
        example: `class Counter:
    def __init__(self):
        self.value = 0
    def __enter__(self):
        return self
    def __exit__(self, exc_type, exc, tb):
        print("exit, exc:", exc_type.__name__ if exc_type else None)
        return False

with Counter() as c:
    c.value += 1
    print("value:", c.value)`,
        output: `value: 1
exit, exc: None`,
      },
      {
        id: 'super-property',
        title: 'super() 与 property',
        syntax: 'super().__init__(...)   |   @property',
        description: '子类用 super() 按 MRO 调用父类实现；property 把只读计算属性暴露成属性访问，setter 里可以集中校验。',
        example: `class Base:
    def __init__(self, name):
        self.name = name

class Account(Base):
    def __init__(self, name, cents):
        super().__init__(name)
        self._cents = cents

    @property
    def cents(self):
        return self._cents

    @cents.setter
    def cents(self, value):
        if value < 0:
            raise ValueError("negative")
        self._cents = value

acc = Account("cash", 500)
acc.cents = 300
print(acc.name, acc.cents)`,
        output: `cash 300`,
      },
    ],
  },
  {
    id: 'data',
    name: '异常、文件与数据',
    label: 'ERRORS & DATA',
    description: '异常处理、路径与文件、JSON、Decimal 与 sqlite3 事务的常用安全写法。',
    accent: '#775a22',
    entries: [
      {
        id: 'try-except',
        title: 'try / except / else / finally',
        syntax: 'try: ...\nexcept ValueError as exc: ...\nelse: ...\nfinally: ...',
        description: '只捕获预期异常，except 顺序从具体到宽泛；else 只在没有异常时执行，finally 无论成功失败都会执行。',
        example: `def parse(text):
    try:
        value = int(text)
    except ValueError as exc:
        raise ValueError(f"bad int: {text!r}") from exc
    else:
        return value * 2
    finally:
        print("parsed", repr(text))

print(parse("21"))
try:
    parse("x")
except ValueError as exc:
    print(exc)`,
        output: `parsed '21'
42
parsed 'x'
bad int: 'x'`,
      },
      {
        id: 'raise-from',
        title: '自定义异常与异常链',
        syntax: 'class AppError(Exception): ...\nraise AppError("...") from exc',
        description: '定义少量业务异常基类便于统一捕获；raise ... from exc 保留原始原因，不要用裸 except 吞掉异常或丢失堆栈。',
        example: `class DomainError(Exception):
    pass

class InsufficientFunds(DomainError):
    def __init__(self, needed):
        super().__init__(f"need {needed}")
        self.needed = needed

def withdraw(balance, amount):
    if amount > balance:
        raise InsufficientFunds(amount - balance)
    return balance - amount

try:
    withdraw(50, 80)
except DomainError as exc:
    print(type(exc).__name__, exc, exc.needed)`,
        output: `InsufficientFunds need 30 30`,
      },
      {
        id: 'safe-path',
        title: 'pathlib 与路径穿越防护',
        syntax: 'base = Path(root).resolve()\ntarget = (base / rel).resolve()\ntarget.is_relative_to(base)',
        description: '拼接路径用 / 运算符；接收外部相对路径时 resolve() 后用 is_relative_to 检查是否仍在根目录内，不要用字符串 startswith。',
        example: `from pathlib import Path
import tempfile

root = Path(tempfile.mkdtemp())
base = root.resolve()
print((base / "a" / "b.txt").is_relative_to(base))
print((base / ".." / "etc").resolve().is_relative_to(base))
print((base / "x.txt").suffix, (base / "x.txt").stem)`,
        output: `True
False
.txt x`,
      },
      {
        id: 'with-open',
        title: 'with open 与原子写入',
        syntax: 'open(path, "w", encoding="utf-8", newline="")',
        description: '文本读写始终显式指定 encoding="utf-8"；先写同目录临时文件再用 os.replace 原子替换，避免读者看到半截文件。',
        example: `import os
import tempfile
from pathlib import Path

def write_atomic(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise

target = Path(tempfile.mkdtemp()) / "config.json"
write_atomic(target, '{"ok": true}')
print(target.read_text(encoding="utf-8"))`,
        output: `{"ok": true}`,
      },
      {
        id: 'json',
        title: 'json 序列化与容错读取',
        syntax: 'json.loads(text)   |   json.dumps(obj, ensure_ascii=False, sort_keys=True)',
        description: 'ensure_ascii=False 保留中文；需要规范化请求体做哈希时用 sort_keys 和紧凑 separators；解析失败捕获 JSONDecodeError。',
        example: `import json

data = {"name": "订单", "items": [1, 2]}
text = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
print(text)
print(json.loads(text)["name"])
try:
    json.loads("{bad}")
except json.JSONDecodeError as exc:
    print("invalid json at", exc.pos)`,
        output: `{"items":[1,2],"name":"订单"}
订单
invalid json at 1`,
      },
      {
        id: 'decimal',
        title: 'Decimal 处理金额',
        syntax: 'Decimal("0.1") + Decimal("0.2")   |   quantize(Decimal("0.01"))',
        description: '从字符串构造 Decimal，不要从 float 构造；金额统一到“分”或固定小数位，舍入规则显式指定 ROUND_HALF_UP。',
        example: `from decimal import Decimal, ROUND_HALF_UP

price = Decimal("19.9")
count = Decimal("3")
total = (price * count).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
print(total)
print(Decimal("1.005").quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
print(0.1 + 0.2)`,
        output: `59.70
1.01
0.30000000000000004`,
      },
      {
        id: 'sqlite-transaction',
        title: 'sqlite3 参数化查询与事务',
        syntax: 'conn.execute("BEGIN IMMEDIATE")\nconn.execute("UPDATE ... WHERE id = ?", (id,))',
        description: '永远用 ? 占位符传值，不拼 SQL 字符串；写事务用 BEGIN IMMEDIATE 提前拿写锁，异常时 rollback，设置 row_factory 按列名取值。',
        example: `import sqlite3

conn = sqlite3.connect(":memory:", isolation_level=None)
conn.row_factory = sqlite3.Row
conn.execute("CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK (balance >= 0))")
conn.execute("INSERT INTO accounts (id, balance) VALUES (?, ?)", (1, 100))
conn.execute("BEGIN IMMEDIATE")
cur = conn.execute("UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?", (30, 1, 30))
conn.commit()
print(cur.rowcount, conn.execute("SELECT balance FROM accounts WHERE id = ?", (1,)).fetchone()["balance"])`,
        output: `1 70`,
      },
      {
        id: 'csv-dictreader',
        title: 'csv 读写与表头',
        syntax: 'csv.DictReader(text.splitlines())   |   csv.DictWriter(out, fieldnames=...)',
        description: '处理表格数据时用 DictReader / DictWriter，按列名取值更不容易错位；读外部文件时用 newline="" 打开，写入时写表头。',
        example: `import csv
import io

raw = "name,amount\\nalice,10\\nbob,20\\n"
rows = list(csv.DictReader(io.StringIO(raw)))
print([row["name"] for row in rows])

out = io.StringIO()
writer = csv.DictWriter(out, fieldnames=["name", "amount"])
writer.writeheader()
writer.writerows(rows)
print(out.getvalue().strip().replace("\\r\\n", " | "))`,
        output: `['alice', 'bob']
name,amount | alice,10 | bob,20`,
      },
    ],
  },
  {
    id: 'async-testing',
    name: '并发、异步与测试',
    label: 'ASYNC & TEST',
    description: '线程池、asyncio 结构化并发、超时取消，以及 pytest 最常用的断言与 fixture。',
    accent: '#3c6e8f',
    entries: [
      {
        id: 'thread-pool',
        title: 'ThreadPoolExecutor 与 as_completed',
        syntax: 'with ThreadPoolExecutor(max_workers=4) as pool:\n    futures = [pool.submit(fn, x) for x in xs]',
        description: '线程池复用固定数量线程；as_completed 按完成顺序处理结果，单任务异常在 future.result() 时抛出，记得设置 max_workers 上限。',
        example: `from concurrent.futures import ThreadPoolExecutor, as_completed

def square(n):
    if n == 3:
        raise ValueError("bad 3")
    return n * n

results = []
with ThreadPoolExecutor(max_workers=2) as pool:
    futures = {pool.submit(square, n): n for n in [1, 2, 3, 4]}
    for future in as_completed(futures):
        n = futures[future]
        try:
            results.append(f"{n} -> {future.result()}")
        except ValueError as exc:
            results.append(f"{n} error: {exc}")

# as_completed 按完成先后返回；这里排序只是为了让示例输出稳定。
print("\\n".join(sorted(results)))`,
        output: `1 -> 1
2 -> 4
3 error: bad 3
4 -> 16`,
      },
      {
        id: 'asyncio-gather',
        title: 'asyncio.run 与 TaskGroup',
        syntax: 'asyncio.run(main())   |   async with asyncio.TaskGroup() as tg: tg.create_task(coro)',
        description: '入口用 asyncio.run；相关任务优先用 TaskGroup，任一失败会取消其余任务并把异常收进 ExceptionGroup，用 except* 处理。',
        example: `import asyncio

async def fetch(name, delay):
    await asyncio.sleep(delay)
    return f"{name}:{delay}"

async def main():
    results = await asyncio.gather(fetch("a", 0.2), fetch("b", 0.1))
    print(results)

asyncio.run(main())`,
        output: `['a:0.2', 'b:0.1']`,
      },
      {
        id: 'asyncio-timeout',
        title: 'asyncio.timeout 与取消清理',
        syntax: 'async with asyncio.timeout(2.0):\n    await call()',
        description: '超时会在挂起点抛出 TimeoutError 并取消内部任务；清理代码放在 finally，不要吞掉 CancelledError。',
        example: `import asyncio

async def slow():
    try:
        await asyncio.sleep(5)
    finally:
        print("cleanup done")

async def main():
    try:
        async with asyncio.timeout(0.1):
            await slow()
    except TimeoutError:
        print("timed out")

asyncio.run(main())`,
        output: `cleanup done
timed out`,
      },
      {
        id: 'asyncio-to-thread',
        title: 'asyncio.to_thread 与 Semaphore',
        syntax: 'await asyncio.to_thread(blocking_fn, arg)   |   async with sem: ...',
        description: '协程里遇到同步阻塞库时用 to_thread 放进线程池；用 Semaphore 限制并发上限，避免压垮下游。',
        example: `import asyncio
import time

def blocking_double(n):
    time.sleep(0.05)
    return n * 2

async def main():
    sem = asyncio.Semaphore(2)
    async def task(n):
        async with sem:
            return await asyncio.to_thread(blocking_double, n)
    print(await asyncio.gather(*(task(n) for n in range(1, 5))))

asyncio.run(main())`,
        output: `[2, 4, 6, 8]`,
      },
      {
        id: 'pytest-raises',
        title: 'pytest.raises 断言异常',
        syntax: 'with pytest.raises(ValueError, match="positive"):',
        description: '验证异常类型与消息片段；需要检查异常属性时用 as exc_info，然后断言 exc_info.value 的字段。',
        example: `import pytest

def parse_age(text):
    value = int(text)
    if value < 0:
        raise ValueError("age must be positive")
    return value

with pytest.raises(ValueError, match="positive") as exc_info:
    parse_age("-3")
print(type(exc_info.value).__name__)`,
        output: `ValueError`,
      },
      {
        id: 'pytest-parametrize',
        verify: 'pytest',
        title: 'pytest.mark.parametrize 参数化',
        syntax: '@pytest.mark.parametrize("value,expected", [(1, 2), (2, 4)])',
        description: '一组输入输出写成一个测试函数；每个参数组合是独立用例，失败时能单独重跑并显示具体参数值。',
        example: `import pytest

def double(n):
    return n * 2

@pytest.mark.parametrize("value,expected", [(0, 0), (2, 4), (-1, -2)])
def test_double(value, expected):
    assert double(value) == expected`,
        output: `3 passed`,
      },
      {
        id: 'pytest-fixture',
        verify: 'pytest',
        title: 'fixture 与 yield 清理',
        syntax: '@pytest.fixture\ndef resource():\n    yield obj\n    cleanup()',
        description: 'fixture 负责准备与清理测试依赖；默认 function 作用域每个测试都新建，yield 之后的清理在测试结束时总会执行。',
        example: `import pytest

@pytest.fixture
def cart():
    items = []
    yield items
    items.clear()

def test_add(cart):
    cart.append("book")
    assert cart == ["book"]

def test_starts_empty(cart):
    assert cart == []`,
        output: `2 passed`,
      },
      {
        id: 'pytest-tmp-monkeypatch',
        verify: 'pytest',
        title: 'tmp_path 与 monkeypatch',
        syntax: 'def test_x(tmp_path, monkeypatch):\n    monkeypatch.setenv("API_KEY", "test")',
        description: 'tmp_path 为每个测试提供独立临时目录；monkeypatch 自动恢复环境变量、属性与字典修改，适合替换时钟或配置。',
        example: `import os

def test_env(monkeypatch, tmp_path):
    monkeypatch.setenv("APP_ENV", "test")
    assert os.environ["APP_ENV"] == "test"
    target = tmp_path / "out.txt"
    target.write_text("ok", encoding="utf-8")
    assert target.read_text(encoding="utf-8") == "ok"

# 测试结束后环境变量与临时目录自动清理`,
        output: `1 passed`,
      },
    ],
  },
  {
    id: 'web',
    name: 'Web 与工具链',
    label: 'WEB & TOOLING',
    description: 'FastAPI 路由与依赖、Pydantic 严格模型、uv/ruff/mypy/pytest 命令与日志配置。',
    accent: '#7a4d8f',
    entries: [
      {
        id: 'fastapi-route',
        title: 'FastAPI 路由与响应模型',
        syntax: '@app.post("/items", status_code=201, response_model=ItemOut)',
        description: '用 response_model 过滤返回字段；状态码显式声明；路由函数参数即请求契约，Pydantic 模型负责校验。',
        example: `import json

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, ConfigDict, Field

class ItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=40)
    price_cents: int = Field(gt=0, strict=True)

class ItemOut(BaseModel):
    id: int
    name: str
    price_cents: int

app = FastAPI()

@app.post("/items", status_code=201, response_model=ItemOut)
def create_item(payload: ItemIn):
    return {"id": 1, "name": payload.name, "price_cents": payload.price_cents, "internal": "hidden"}

client = TestClient(app)
payload = {"name": "pen", "price_cents": 250}
response = client.post("/items", json=payload)
print(f"POST /items  {json.dumps(payload)}  ->  {response.status_code} {json.dumps(response.json())}")`,
        output: `POST /items  {"name": "pen", "price_cents": 250}  ->  201 {"id": 1, "name": "pen", "price_cents": 250}`,
      },
      {
        id: 'fastapi-depends',
        title: 'Depends 与 yield 依赖',
        syntax: 'def get_db():\n    yield db\n@router.get("/items")\ndef list_items(db=Depends(get_db)): ...',
        description: '依赖注入把鉴权、分页参数、数据库连接做成可复用函数；yield 依赖在请求结束后执行清理。',
        example: `import json
from typing import Annotated
from fastapi import Depends, FastAPI, Query
from fastapi.testclient import TestClient

app = FastAPI()

def pagination(limit: int = Query(default=20, ge=1, le=100), offset: int = Query(default=0, ge=0)):
    return {"limit": limit, "offset": offset}

Page = Annotated[dict, Depends(pagination)]

@app.get("/orders")
def list_orders(page: Page):
    return page

client = TestClient(app)
response = client.get("/orders?limit=10&offset=5")
print(f"GET /orders?limit=10&offset=5  ->  {json.dumps(response.json())}")
# GET /orders?limit=200 -> 422 (limit 超过上限 100)`,
        output: `GET /orders?limit=10&offset=5  ->  {"limit": 10, "offset": 5}`,
      },
      {
        id: 'pydantic-strict',
        title: 'Pydantic v2 严格模型',
        syntax: 'model_config = ConfigDict(extra="forbid")\nField(gt=0, strict=True)',
        description: 'extra="forbid" 拒绝多余字段；strict=True 拒绝 "100"、100.0、True 这类宽松转换；model_validate_json 解析请求体，ValidationError 给出字段级错误。',
        example: `from pydantic import BaseModel, ConfigDict, Field, ValidationError

class Transfer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    amount_cents: int = Field(gt=0, strict=True)
    memo: str = Field(default="", max_length=80)

print(Transfer.model_validate({"amount_cents": 500}))
try:
    Transfer.model_validate({"amount_cents": "500"})
except ValidationError as exc:
    print(exc.error_count(), exc.errors()[0]["loc"], exc.errors()[0]["type"])`,
        output: `amount_cents=500 memo=''
1 ('amount_cents',) int_type`,
      },
      {
        id: 'fastapi-error',
        title: 'HTTPException 与统一错误映射',
        syntax: 'raise HTTPException(status_code=409, detail={"code": "conflict", "message": "..."})',
        description: '业务错误在边界映射为明确状态码；默认 HTTPException 的 detail 结构不统一，生产项目应注册异常处理器输出一致的错误体。',
        example: `import json
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()

class Conflict(Exception):
    pass

@app.exception_handler(Conflict)
async def handle_conflict(request, exc):
    from fastapi.responses import JSONResponse
    return JSONResponse(status_code=409, content={"error": {"code": "conflict", "message": str(exc)}})

@app.get("/orders/{order_id}")
def get_order(order_id: int):
    if order_id == 404:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "order not found"})
    if order_id == 409:
        raise Conflict("duplicate order")
    return {"id": order_id}

client = TestClient(app)
response = client.get("/orders/409")
print(f"{response.status_code} {json.dumps(response.json())}")`,
        output: `409 {"error": {"code": "conflict", "message": "duplicate order"}}`,
      },
      {
        id: 'uv-commands',
        lang: 'bash',
        title: 'uv：初始化、依赖与锁定',
        syntax: 'uv init / uv add / uv lock / uv sync --locked / uv run pytest',
        description: 'uv 用一份 pyproject.toml 管理依赖并生成 uv.lock；CI 使用 --locked 或 --frozen 保证环境可复现，uv run 自动使用项目虚拟环境。',
        example: `uv init --package ledger
cd ledger
uv add fastapi "pydantic>=2"
uv add --dev pytest ruff mypy
uv lock
uv sync --locked
uv run pytest -q`,
        output: `Resolved 24 packages
Installed 24 packages
3 passed in 0.42s`,
      },
      {
        id: 'lint-type',
        lang: 'bash',
        title: 'ruff 与 mypy 常用命令',
        syntax: 'ruff check . --fix   |   ruff format .   |   mypy src',
        description: 'ruff 负责 lint 与格式化，mypy 负责静态类型检查；CI 中用 --check 模式，不自动修改代码，失败即阻断。',
        example: `ruff check .
ruff format --check .
mypy src
pytest -q`,
        output: `All checks passed!
42 files already formatted
Success: no issues found in 18 source files
27 passed in 1.84s`,
      },
      {
        id: 'pytest-cli',
        lang: 'bash',
        title: 'pytest 常用运行方式',
        syntax: 'pytest -q -k pattern --lf --maxfail=1 --cov=app',
        description: '-k 按名称筛选，--lf 只跑上次失败，-x/--maxfail=1 快速失败，-s 显示 print；把 addopts 写进 pyproject 统一默认行为。',
        example: `pytest -q -k "refund or cancel"
pytest --lf
pytest tests/test_orders.py::test_idempotent_replay -q`,
        output: `2 passed, 25 deselected in 0.31s`,
      },
      {
        id: 'json-logging',
        title: '标准库 logging 基础配置',
        syntax: 'logging.basicConfig(level=..., format=...) / logger = logging.getLogger(__name__)',
        description: '每个模块用 __name__ 创建 logger，由应用入口统一配置处理器与级别；库代码不要调用 basicConfig 或 print 日志。',
        example: `import logging

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
logger = logging.getLogger("orders")
logger.info("order created id=%s", 42)
logger.warning("slow query took %d ms", 850)`,
        output: `INFO orders order created id=42
WARNING orders slow query took 850 ms`,
      },
    ],
  },
  {
    id: 'analytics',
    name: '数据分析',
    label: 'ANALYTICS',
    description: 'pandas 读取与清洗、命名聚合、校验连接、透视表、补齐自然周滚动均值、matplotlib Agg 与 DuckDB 复算。',
    accent: '#8c4a22',
    entries: [
      {
        id: 'pandas-read-csv',
        title: 'read_csv：保留原文与显式类型',
        syntax: 'pd.read_csv(path, usecols=[...], dtype=str, keep_default_na=False)',
        description: '读取原始 CSV 时先用字符串原样保留内容并只选需要的列，避免订单号丢前导零、字符串 NA 被当成缺失；之后在清洗层逐列显式解析并记录拒绝原因。',
        example: `import io
import pandas as pd

raw = """order_id,order_date,status,unit_price
ORD-00001,2026/01/05,PAID,"¥1,234.50"
ORD-00002,2026-01-06,refund,99.00
"""

orders = pd.read_csv(io.StringIO(raw), dtype=str, keep_default_na=False)
print(orders.shape)
print(orders.loc[0, "unit_price"], "|", orders.loc[1, "status"])`,
        output: `(2, 4)
¥1,234.50 | refund`,
      },
      {
        id: 'pandas-clean-strings',
        title: '字符串清洗与缺失维度填充',
        syntax: 's.str.strip()   |   s.str.lower()   |   s.mask(s.eq(""), "未知")',
        description: '维度列统一去空白、渠道转小写后再判断缺失并填充“未知”；mask 只替换命中的位置，不丢订单，从而保持金额守恒。',
        example: `import pandas as pd

df = pd.DataFrame({
    "region": [" 华东 ", "", "  ", "华南"],
    "channel": [" ONLINE", "offline ", "", "ONLINE"],
})
region = df["region"].str.strip()
channel = df["channel"].str.strip().str.lower()
df["region"] = region.mask(region.eq(""), "未知")
df["channel"] = channel.mask(channel.eq(""), "未知")
print(df.to_dict("list"))`,
        output: `{'region': ['华东', '未知', '未知', '华南'], 'channel': ['online', 'offline', '未知', 'online']}`,
      },
      {
        id: 'pandas-groupby-agg',
        title: 'groupby 命名聚合与稳定排序',
        syntax: 'df.groupby(key, as_index=False).agg(新列=("列", "sum")).sort_values(..., kind="mergesort")',
        description: '命名聚合把输出列名与聚合方式写在一起；as_index=False 保留分组列，sort_values 加 kind="mergesort" 与业务主键作为第二排序键，保证并列时输出稳定。',
        example: `import pandas as pd

df = pd.DataFrame({
    "category": ["数码", "家居", "数码", "数码"],
    "status": ["paid", "paid", "refunded", "cancelled"],
    "net_revenue_cents": [20000, 6000, -5000, 0],
})
summary = (
    df.groupby("category", as_index=False)
    .agg(净收入=("net_revenue_cents", "sum"), 订单数=("status", "size"))
    .sort_values("净收入", ascending=False, kind="mergesort")
)
print(summary.to_dict("records"))`,
        output: `[{'category': '数码', '净收入': 15000, '订单数': 3}, {'category': '家居', '净收入': 6000, '订单数': 1}]`,
      },
      {
        id: 'pandas-merge-validate',
        title: 'merge 基数校验与 indicator',
        syntax: 'left.merge(right, on="sku", how="left", validate="many_to_one", indicator=True)',
        description: 'validate="many_to_one" 声明右表键必须唯一，不满足立刻抛 MergeError，防止连接膨胀让金额翻倍；indicator=True 追加 _merge 列，用来检查是否有未命中行。',
        example: `import pandas as pd

orders = pd.DataFrame({"order_id": ["A", "B"], "sku": ["SKU-1", "SKU-2"]})
products = pd.DataFrame({
    "sku": ["SKU-1", "SKU-2"],
    "category": ["数码", "家居"],
})
merged = orders.merge(products, on="sku", how="left", validate="many_to_one", indicator=True)
print(merged["_merge"].value_counts().to_dict())
print(merged["category"].tolist())

broken = pd.concat([products, products.iloc[[0]]], ignore_index=True)
try:
    orders.merge(broken, on="sku", how="left", validate="many_to_one")
except pd.errors.MergeError as exc:
    print(type(exc).__name__)`,
        output: `{'both': 2, 'left_only': 0, 'right_only': 0}
['数码', '家居']
MergeError`,
      },
      {
        id: 'pandas-pivot-table',
        title: 'pivot_table 交叉表与行列合计',
        syntax: 'df.pivot_table(index=..., columns=..., values=..., aggfunc="sum", fill_value=0, margins=True, margins_name="合计")',
        description: '把行维度、列维度与度量值交叉汇总；fill_value=0 补齐缺失组合，margins=True 追加行列合计，透视表右下角合计应等于整体 KPI 以便守恒校验。',
        example: `import pandas as pd

df = pd.DataFrame({
    "region": ["华东", "华东", "华南"],
    "channel": ["online", "offline", "online"],
    "net_revenue_cents": [12000, 8000, 5000],
})
matrix = df.pivot_table(
    index="region",
    columns="channel",
    values="net_revenue_cents",
    aggfunc="sum",
    fill_value=0,
    margins=True,
    margins_name="合计",
)
print(matrix.astype("int64").to_dict("index"))`,
        output: `{'华东': {'offline': 8000, 'online': 12000, '合计': 20000}, '华南': {'offline': 0, 'online': 5000, '合计': 5000}, '合计': {'offline': 8000, 'online': 17000, '合计': 25000}}`,
      },
      {
        id: 'pandas-resample-rolling',
        title: '补齐自然周、resample 与 rolling',
        syntax: 'pd.date_range(start, end, freq="7D")   |   s.resample("W-MON", label="left", closed="left").sum()   |   s.rolling(4, min_periods=1).mean()',
        description: '先补完整时间网格再滚动，缺失周记 0 而不是跳过；W-MON 配 label="left"、closed="left" 得到周一到周日且以周一为标签的自然周。金额滚动均值用 Decimal 除法并显式 ROUND_HALF_UP，不要用 float mean().round()。',
        example: `import pandas as pd
from decimal import Decimal, ROUND_HALF_UP

def rolling_mean_cents(values, window=4):
    result = []
    for index in range(len(values)):
        chunk = values[max(0, index - window + 1) : index + 1]
        average = Decimal(sum(chunk)) / Decimal(len(chunk))
        result.append(int(average.quantize(Decimal("1"), rounding=ROUND_HALF_UP)))
    return result

weekly = pd.DataFrame({
    "week_start": pd.to_datetime(["2026-01-05", "2026-01-12", "2026-01-26"]),
    "net_revenue_cents": [40000, -20000, 18000],
})
grid = pd.DataFrame({
    "week_start": pd.date_range(weekly["week_start"].min(), weekly["week_start"].max(), freq="7D"),
})
full = grid.merge(weekly, on="week_start", how="left", validate="one_to_one")
full["net_revenue_cents"] = full["net_revenue_cents"].fillna(0).astype("int64")
full["rolling_4w_cents"] = rolling_mean_cents(full["net_revenue_cents"].tolist())
print(full["week_start"].dt.strftime("%m-%d").tolist())
print(full["rolling_4w_cents"].tolist())

daily = pd.Series([3, 5, 2], index=pd.to_datetime(["2026-01-05", "2026-01-06", "2026-01-08"]))
filled = daily.asfreq("D", fill_value=0)
print(filled.resample("W-MON", label="left", closed="left").sum().tolist())`,
        output: `['01-05', '01-12', '01-19', '01-26']
[40000, 10000, 6667, 9500]
[10]`,
      },
      {
        id: 'matplotlib-agg-savefig',
        title: 'matplotlib：Agg 后端与可复现 PNG',
        syntax: 'matplotlib.use("Agg")\nfig.savefig(path, format="png", metadata={"Software": "..."})\nplt.close(fig)',
        description: '在 import pyplot 之前设置无界面后端；固定 figsize、dpi 与 PNG 元数据，保存后关闭 figure。图表标签用英文避免缺中文字体显示方块，中文结论写进 Markdown 报告。',
        example: `import tempfile
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

with tempfile.TemporaryDirectory() as tmp:
    fig, ax = plt.subplots(figsize=(6, 3), dpi=100)
    ax.plot(["W1", "W2", "W3"], [3200, 4100, 3800], marker="o")
    ax.set_title("Weekly Net Revenue")
    ax.set_ylabel("CNY")
    fig.tight_layout()
    out = Path(tmp) / "weekly.png"
    fig.savefig(out, format="png", metadata={"Software": "RetailPulse pipeline"})
    plt.close(fig)
    print(out.exists(), out.stat().st_size > 0, out.read_bytes()[:8] == b"\\x89PNG\\r\\n\\x1a\\n")`,
        output: `True True True`,
      },
      {
        id: 'duckdb-parquet-sql',
        title: 'DuckDB 直接查询 Parquet 独立复算',
        syntax: 'duckdb.connect().execute("SELECT ... FROM read_parquet(?)", [path]).fetchall()',
        description: 'DuckDB 是进程内分析引擎，无需启动服务即可用 SQL 读 Parquet/CSV；把清洗明细写成 Parquet 后独立复算净收入并与 pandas KPI 比对，差异不为 0 即判定失败。',
        example: `import tempfile
from pathlib import Path
import duckdb

with tempfile.TemporaryDirectory() as tmp:
    parquet_path = Path(tmp) / "orders.parquet"
    con = duckdb.connect()
    try:
        con.execute(
            """
            COPY (
                SELECT * FROM (VALUES
                    ('数码', 'paid', 20000),
                    ('数码', 'refunded', 5000),
                    ('家居', 'paid', 6000),
                    ('数码', 'cancelled', 9999)
                ) AS t(category, status, amount_cents)
            ) TO ? (FORMAT parquet)
            """,
            [str(parquet_path)],
        )
        rows = con.execute(
            """
            SELECT category,
                   SUM(CASE WHEN status = 'paid' THEN amount_cents ELSE 0 END)
                     - SUM(CASE WHEN status = 'refunded' THEN amount_cents ELSE 0 END) AS net_revenue_cents
            FROM read_parquet(?)
            GROUP BY category
            ORDER BY net_revenue_cents DESC
            """,
            [str(parquet_path)],
        ).fetchall()
    finally:
        con.close()

print(rows)`,
        output: `[('数码', 15000), ('家居', 6000)]`,
      },
      {
        id: 'pandas-missing-audit',
        title: '缺失审计：统一识别空值、None 与空白字符串',
        syntax: 'series.isna() | series.fillna("未知").str.strip().replace("", "未知")',
        description: '先统计每列缺失数量与比例，再按业务语义填充。文本空白串不算 NaN，但通常也需要当缺失处理；维度列填“未知”，度量列不要无脑填 0。',
        example: `import pandas as pd

orders = pd.DataFrame({
    "region": ["华东", None, "华南", "   "],
    "amount": [100, 200, 300, 400],
})
is_missing = orders["region"].isna() | orders["region"].fillna("").str.strip().eq("")
print(int(is_missing.sum()), round(float(is_missing.mean()), 2))
cleaned = orders.assign(
    region=orders["region"].fillna("未知").str.strip().replace("", "未知"),
)
print(cleaned["region"].tolist())`,
        output: `2 0.5
['华东', '未知', '华南', '未知']`,
      },
      {
        id: 'pandas-nullable-category',
        title: '可空 dtype 与 category：Int64、boolean、string',
        syntax: 'pd.Series(..., dtype="Int64" / "boolean" / "string" / "category")',
        description: '整数含缺失用 Int64、布尔含缺失用 boolean，保持语义不升级为 float；低基数维度用 category 节省内存，高基数编号保持 string。',
        example: `import pandas as pd

qty = pd.Series([2, None, 3]).astype("Int64")
flag = pd.Series([True, None, False], dtype="boolean")
print(str(qty.dtype), int(qty.sum()), qty.isna().tolist())
print(str(flag.dtype), bool(flag.any()))
region = pd.Series(["华东", "华南", "华东"], dtype="category")
print(sorted(region.cat.categories.tolist()))`,
        output: `Int64 5 [False, True, False]
boolean True
['华东', '华南']`,
      },
      {
        id: 'pandas-merge-indicator',
        title: 'merge 用 validate 与 indicator 审计未命中',
        syntax: 'df.merge(dim, on="sku", how="left", validate="many_to_one", indicator=True)',
        description: '左连接事实表补维度时声明基数并保留 `_merge` 标记：both 为命中、left_only 为未命中。未命中行数和金额要写入质量报告，不能直接 dropna。',
        example: `import pandas as pd

orders = pd.DataFrame({"order_id": ["A1", "A2", "A3"], "sku": ["SKU-1", "SKU-2", "SKU-3"]})
products = pd.DataFrame({"sku": ["SKU-1", "SKU-2"], "category": ["数码", "家居"]})
merged = orders.merge(
    products, on="sku", how="left", validate="many_to_one", indicator=True,
)
print(int((merged["_merge"] == "both").sum()), int((merged["_merge"] == "left_only").sum()))
print(merged.loc[merged["_merge"] == "left_only", "order_id"].tolist())`,
        output: `2 1
['A3']`,
      },
      {
        id: 'pandas-merge-audit',
        title: '连接前查重键，连接后对账行数',
        syntax: 'df.duplicated("key", keep=False) | df.drop_duplicates("key", keep="last")',
        description: '右表同一键重复会让左连接行数膨胀、金额重复计数。先找出重复键，再按明确依据去重并断言唯一，最后比较连接前后行数。',
        example: `import pandas as pd

orders = pd.DataFrame({"order_id": ["A1", "A2"], "sku": ["SKU-1", "SKU-2"]})
products = pd.DataFrame({
    "sku": ["SKU-1", "SKU-1", "SKU-2"],
    "category": ["数码", "家居", "家居"],
})
duplicates = products.loc[products.duplicated("sku", keep=False), "sku"].drop_duplicates().tolist()
expanded = orders.merge(products, on="sku", how="left")
print(duplicates, len(orders), len(expanded), len(expanded) - len(orders))
clean = products.drop_duplicates("sku", keep="last")
print(clean["sku"].is_unique, len(orders.merge(clean, on="sku", how="left", validate="many_to_one")))`,
        output: `['SKU-1'] 2 3 1
True 2`,
      },
      {
        id: 'pandas-timezone-localize',
        title: 'UTC 解析与业务时区换算',
        syntax: 'pd.to_datetime(s, utc=True).dt.tz_convert("Asia/Shanghai")',
        description: '带 Z 的时间戳先按 UTC 解析，再换算到业务时区提取日期或月份。去掉时区标签前必须先 tz_convert，否则保留的是 UTC 钟面时间。',
        example: `import pandas as pd

raw = pd.Series(["2026-01-04T16:10:00Z", "2026-01-04T17:30:00Z"])
utc = pd.to_datetime(raw, utc=True)
cn = utc.dt.tz_convert("Asia/Shanghai")
print(cn.dt.strftime("%Y-%m-%d %H:%M").tolist())
print(cn.dt.tz_localize(None).dt.to_period("M").astype(str).tolist())`,
        output: `['2026-01-05 00:10', '2026-01-05 01:30']
['2026-01', '2026-01']`,
      },
      {
        id: 'pandas-period-comparison',
        title: '补齐月份网格再算环比',
        syntax: 'reindex(pd.period_range(start, end, freq="M"), fill_value=0)',
        description: '分组后的月份可能缺失，直接 shift 会拿错期间。先用 period_range 生成完整自然月网格并补 0，再 shift(1) 算环比、shift(12) 算同比，基期 <= 0 时输出 NaN。',
        example: `import pandas as pd

raw = pd.DataFrame({
    "month": ["2025-12", "2026-01", "2026-02", "2026-04"],
    "value": [100, 125, 100, 150],
})
raw["month"] = raw["month"].astype("period[M]")
grid = raw.set_index("month").reindex(pd.period_range("2025-12", "2026-04", freq="M"), fill_value=0)
grid["prev"] = grid["value"].shift(1)
grid["mom"] = ((grid["value"] - grid["prev"]) / grid["prev"].where(grid["prev"] > 0)).round(4)
print([str(index) for index in grid.index])
print(grid["value"].tolist())
print(grid["mom"].tolist())`,
        output: `['2025-12', '2026-01', '2026-02', '2026-03', '2026-04']
[100, 125, 100, 0, 150]
[nan, 0.25, -0.2, -1.0, nan]`,
      },
      {
        id: 'python-proportion-ci',
        title: '转化率的标准误与 95% 置信区间',
        syntax: 'se = sqrt(p * (1 - p) / n)\nci = p ± 1.96 * se',
        description: '单组比例的不确定性用标准误与置信区间表达，区间截断在 [0, 1]。样本越大区间越窄；报告 A/B 结果时同时给出效应量、区间和样本量，而不是只报一个百分比。',
        example: `import math

def proportion_ci(successes, trials, z=1.96):
    if trials <= 0 or not (0 <= successes <= trials):
        raise ValueError("invalid counts")
    rate = successes / trials
    se = math.sqrt(rate * (1 - rate) / trials)
    return round(rate, 4), round(max(0.0, rate - z * se), 4), round(min(1.0, rate + z * se), 4)

print(proportion_ci(50, 500))
print(proportion_ci(0, 200))`,
        output: `(0.1, 0.0737, 0.1263)
(0.0, 0.0, 0.0)`,
      },
      {
        id: 'duckdb-window-functions',
        title: 'DuckDB 窗口函数：累计、分区累计、密集排名与 lag',
        syntax: 'SUM(x) OVER (ORDER BY id)  |  DENSE_RANK() OVER (PARTITION BY region ORDER BY amount DESC)  |  LAG(x) OVER (ORDER BY id)',
        description: '窗口函数保留明细行同时做跨行计算。显式写 ORDER BY 与 PARTITION BY；并列金额密集排名相同，lag 首行为 NULL。可用于留存、累计、同环比和分区排名复算。',
        example: `import duckdb

con = duckdb.connect()
try:
    rows = con.execute("""
        SELECT region, amount_cents,
               SUM(amount_cents) OVER (ORDER BY id) AS running_total,
               SUM(amount_cents) OVER (PARTITION BY region ORDER BY id) AS region_total,
               DENSE_RANK() OVER (PARTITION BY region ORDER BY amount_cents DESC) AS rank,
               LAG(amount_cents) OVER (ORDER BY id) AS prev_amount
        FROM (VALUES
            (1, '华东', 100),
            (2, '华南', 50),
            (3, '华东', 300),
            (4, '华东', 300),
            (5, '华南', 20)
        ) AS t(id, region, amount_cents)
        ORDER BY id
    """).fetchall()
finally:
    con.close()
print(rows)`,
        output: `[('华东', 100, 100, 100, 2, None), ('华南', 50, 150, 50, 1, 100), ('华东', 300, 450, 400, 1, 50), ('华东', 300, 750, 700, 1, 300), ('华南', 20, 770, 70, 2, 300)]`,
      },
    ],
  },
]

export const allCheatEntries: CheatEntry[] = cheatCategories.flatMap((category) => category.entries)

export const cheatEntryCount = allCheatEntries.length

export function findCheatEntry(id: string): CheatEntry | undefined {
  return allCheatEntries.find((entry) => entry.id === id)
}

export function cheatsForLesson(lessonSlug: string): CheatEntry[] {
  const map: Record<string, string[]> = {
    'python-values-types': ['unpacking', 'fstring-format', 'slice'],
    'python-strings-formatting': ['fstring-format', 'slice', 'conditional-expr'],
    'python-lists-tuples': ['comprehension', 'slice', 'sorted-key'],
    'python-dicts-sets': ['dict-merge', 'set-ops', 'counter', 'defaultdict'],
    'python-control-flow': ['match-case', 'walrus', 'conditional-expr'],
    'python-functions-closures': ['default-sentinel', 'args-kwargs', 'closure-nonlocal', 'decorator-wraps'],
    'python-iterators-generators': ['generator', 'genexpr', 'itertools'],
    'python-modules-env': ['uv-commands', 'pytest-cli'],
    'python-classes-dataclasses': ['dataclass', 'dunder-context', 'super-property'],
    'python-dunder-protocols': ['dunder-context', 'contextmanager', 'super-property'],
    'python-inheritance-composition': ['super-property', 'dataclass', 'default-sentinel'],
    'python-files-paths': ['safe-path', 'with-open', 'json', 'csv-dictreader'],
    'python-sql-sqlite': ['sqlite-transaction', 'decimal', 'raise-from'],
    'python-data-pipeline': ['csv-dictreader', 'decimal', 'generator'],
    'python-threads-processes': ['thread-pool', 'asyncio-to-thread'],
    'python-asyncio-basics': ['asyncio-gather', 'asyncio-timeout', 'asyncio-to-thread'],
    'python-async-patterns': ['asyncio-timeout', 'asyncio-to-thread', 'asyncio-gather'],
    'python-pytest-fixtures': ['pytest-fixture', 'pytest-raises', 'pytest-parametrize'],
    'python-mocking-boundaries': ['pytest-tmp-monkeypatch', 'pytest-fixture'],
    'python-test-strategy': ['pytest-parametrize', 'pytest-cli', 'pytest-raises'],
    'python-typing-validation': ['pydantic-strict', 'lint-type'],
    'python-fastapi-contracts': ['fastapi-route', 'fastapi-error', 'pydantic-strict'],
    'python-dependency-injection': ['fastapi-depends', 'fastapi-error', 'json-logging'],
    'python-pandas-model': ['pandas-read-csv', 'pandas-clean-strings', 'pandas-groupby-agg'],
    'python-data-cleaning': ['pandas-read-csv', 'pandas-clean-strings'],
    'python-groupby-merge': ['pandas-groupby-agg', 'pandas-merge-validate', 'pandas-pivot-table'],
    'python-time-series': ['pandas-resample-rolling'],
    'python-analytics-delivery': ['matplotlib-agg-savefig', 'duckdb-parquet-sql', 'duckdb-window-functions'],
    'python-missing-values-dtypes': ['pandas-missing-audit', 'pandas-nullable-category'],
    'python-merge-validation': ['pandas-merge-indicator', 'pandas-merge-audit'],
    'python-timezone-comparisons': ['pandas-timezone-localize', 'pandas-period-comparison'],
    'python-experiments-stats': ['python-proportion-ci'],
    'python-sql-window-cte': ['duckdb-window-functions', 'sqlite-transaction'],
    'python-sql-modeling-indexes': ['sqlite-transaction'],
    'python-sqlalchemy-orm': ['sqlite-transaction', 'contextmanager'],
    'python-postgres-alembic': ['sqlite-transaction', 'raise-from'],
    'python-cli-env': ['uv-commands', 'json-logging'],
    'python-git-workflow': ['uv-commands', 'lint-type'],
    'python-venv-deps': ['uv-commands', 'lint-type'],
    'python-ci-collab': ['lint-type', 'pytest-cli'],
  }
  return (map[lessonSlug] ?? []).map((id) => findCheatEntry(id)).filter((entry): entry is CheatEntry => Boolean(entry))
}
