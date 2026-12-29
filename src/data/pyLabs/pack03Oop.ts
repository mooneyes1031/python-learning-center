import type { PyLabTask } from '@/types/content'

export const pack03Oop: PyLabTask[] = [
  {
    id: 'bank-account',
    packId: 'oop-protocols',
    lessonSlug: 'python-classes-dataclasses',
    title: '守住余额不变量的银行账户',
    level: '入门',
    minutes: 7,
    prompt:
      '写一个 BankAccount 类：用 owner 和 balance 初始化，提供 deposit(amount) 与 withdraw(amount)，返回变动后的余额。重点不是存取款本身，而是让非法状态根本创建不出来：不能有负余额、不能存负数、余额不足时不能扣款。',
    requirements: [
      'owner 必须是非空、非纯空白的 str，否则抛 ValueError；保存时去掉首尾空白。',
      'balance 默认 0，必须是 int（bool 不算 int，抛 TypeError）且 >= 0（否则抛 ValueError）。',
      'deposit(amount) 与 withdraw(amount) 的 amount 必须是正整数：非 int 或 bool 抛 TypeError，<= 0 抛 ValueError。',
      'deposit 与 withdraw 都返回操作后的 self.balance。',
      'withdraw 金额超过余额时抛 ValueError，且余额保持不变。',
    ],
    entry: 'BankAccount',
    starter: `class BankAccount:
    def __init__(self, owner, balance=0):
        # 先校验 owner 与 balance，再赋值给 self
        pass

    def deposit(self, amount):
        pass

    def withdraw(self, amount):
        pass`,
    hint:
      '把金额校验抽成一个私有方法 _check_amount(self, amount)，deposit 和 withdraw 都先调用它。withdraw 在扣款之前先判断 amount > self.balance，抛异常时还没有改 self.balance，账户自然保持原状。',
    solution: `class BankAccount:
    def __init__(self, owner, balance=0):
        if not isinstance(owner, str) or not owner.strip():
            raise ValueError('owner 必须是非空字符串')
        if isinstance(balance, bool) or not isinstance(balance, int):
            raise TypeError('balance 必须是整数')
        if balance < 0:
            raise ValueError('balance 不能为负数')
        self.owner = owner.strip()
        self.balance = balance

    def _check_amount(self, amount):
        if isinstance(amount, bool) or not isinstance(amount, int):
            raise TypeError('amount 必须是整数')
        if amount <= 0:
            raise ValueError('amount 必须大于 0')

    def deposit(self, amount):
        self._check_amount(amount)
        self.balance += amount
        return self.balance

    def withdraw(self, amount):
        self._check_amount(amount)
        if amount > self.balance:
            raise ValueError('余额不足')
        self.balance -= amount
        return self.balance`,
    explanation:
      '不变量（invariant）是对象在任何公开方法返回后都必须成立的条件。这里的不变量是 owner 非空且 balance >= 0：构造函数负责建立它，每个修改状态的方法负责在校验通过后才更新它，所以外部永远拿不到一个“欠费”的账户。',
    tests: [
      {
        name: '开户与存取款返回最新余额',
        code: `account = entry('小明', 100)
assert_eq(account.owner, '小明')
assert_eq(account.balance, 100)
assert_eq(account.deposit(50), 150)
assert_eq(account.withdraw(30), 120)
assert_eq(account.balance, 120)`,
      },
      {
        name: 'owner 首尾空白被清理，默认余额为 0',
        code: `account = entry('  小红  ')
assert_eq(account.owner, '小红')
assert_eq(account.balance, 0)`,
      },
      {
        name: '余额不足抛 ValueError 且余额不变',
        code: `account = entry('小刚', 50)
assert_raises(ValueError, account.withdraw, 51)
assert_eq(account.balance, 50)
assert_eq(account.withdraw(50), 0)`,
      },
      {
        name: '构造参数校验',
        code: `assert_raises(ValueError, entry, '', 10)
assert_raises(ValueError, entry, '   ', 10)
assert_raises(ValueError, entry, None, 10)
assert_raises(ValueError, entry, 123, 10)
assert_raises(TypeError, entry, 'x', 1.5)
assert_raises(TypeError, entry, 'x', True)
assert_raises(ValueError, entry, 'x', -1)`,
      },
      {
        name: '存取金额必须为正整数',
        code: `account = entry('x', 10)
assert_raises(ValueError, account.deposit, 0)
assert_raises(ValueError, account.deposit, -5)
assert_raises(TypeError, account.deposit, 1.5)
assert_raises(TypeError, account.deposit, True)
assert_raises(TypeError, account.withdraw, 1.5)
assert_raises(TypeError, account.withdraw, True)
assert_raises(ValueError, account.withdraw, 0)
assert_raises(ValueError, account.withdraw, -1)
assert_eq(account.balance, 10)`,
      },
    ],
  },
  {
    id: 'money-protocol',
    packId: 'oop-protocols',
    lessonSlug: 'python-dunder-protocols',
    title: '实现可比较可求和的 Money 值对象',
    level: '进阶',
    minutes: 9,
    prompt:
      '金额用整数“分”存进 Money(cents)，但希望它用起来像数字：能 ==、能放进 set 和字典键、能相加相减、能排序、repr 直接显示成元。请实现 Money 类，用魔术方法接入 Python 的协议。',
    requirements: [
      'cents 必须是 int（bool 不算），否则抛 TypeError；允许负数（退款）。',
      'repr(Money(1250)) 为 "Money(12.50)"，repr(Money(-1205)) 为 "Money(-12.05)"，始终保留两位小数。',
      '__eq__ 只与另一个 Money 比较，相等比较 cents；与其他类型比较返回 NotImplemented（因此 Money(100) == 100 为 False）。',
      '__hash__ 与 __eq__ 保持一致，使 Money 可以作为 set 成员与 dict 的键。',
      '支持 + 与 -，返回新的 Money；支持 < 以便 sorted() 排序；与不支持的类型运算时返回 NotImplemented，让 Python 抛 TypeError。',
    ],
    entry: 'Money',
    starter: `class Money:
    def __init__(self, cents):
        # 校验并保存 self.cents
        pass

    # 需要实现 __repr__、__eq__、__hash__、__add__、__sub__、__lt__`,
    hint:
      "元与分用 divmod(abs(self.cents), 100) 拆开再 f-string 格式化。每个比较/运算方法先写 if not isinstance(other, Money): return NotImplemented，这样 Python 会尝试另一侧或抛出标准 TypeError。",
    solution: `class Money:
    def __init__(self, cents):
        if isinstance(cents, bool) or not isinstance(cents, int):
            raise TypeError('cents 必须是整数')
        self.cents = cents

    def __repr__(self):
        sign = '-' if self.cents < 0 else ''
        whole, frac = divmod(abs(self.cents), 100)
        return f'Money({sign}{whole}.{frac:02d})'

    def __eq__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        return self.cents == other.cents

    def __hash__(self):
        return hash(self.cents)

    def __add__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        return Money(self.cents + other.cents)

    def __sub__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        return Money(self.cents - other.cents)

    def __lt__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        return self.cents < other.cents`,
    explanation:
      '魔术方法是 Python 数据模型的协议入口：== 调用 __eq__，sorted 调用 __lt__，作为字典键依赖 __hash__ 与 __eq__ 一致。返回 NotImplemented 不是“失败”，而是告诉解释器“我不认识这个类型，请换另一侧试试”，最终没人处理时 Python 会自动抛 TypeError。',
    tests: [
      {
        name: 'repr 用元显示两位小数',
        code: `assert_eq(repr(entry(1250)), 'Money(12.50)')
assert_eq(repr(entry(-1205)), 'Money(-12.05)')
assert_eq(repr(entry(0)), 'Money(0.00)')
assert_eq(repr(entry(7)), 'Money(0.07)')`,
      },
      {
        name: '相等与哈希：可放进 set 和字典键',
        code: `assert_true(entry(150) == entry(150))
assert_true(entry(150) != entry(151))
assert_eq(len({entry(150), entry(150), entry(200)}), 2)
assert_eq({entry(150): 'a'}[entry(150)], 'a')`,
      },
      {
        name: '与其他类型不相等且返回 NotImplemented',
        code: `assert_true(entry(100) != 100)
assert_eq(entry(100).__eq__(100), NotImplemented)
assert_eq(entry(100).__add__(1), NotImplemented)
assert_eq(entry(100).__sub__(1), NotImplemented)
assert_raises(TypeError, lambda: entry(100) < 1)
assert_raises(TypeError, lambda: entry(100) - 1)`,
      },
      {
        name: '加减返回新对象且支持排序',
        code: `a = entry(500)
b = entry(250)
assert_eq(a + b, entry(750))
assert_eq(a - b, entry(250))
assert_true((a + entry(0)) is not a)
assert_true((a - entry(0)) is not a)
assert_eq(a.cents, 500)
assert_eq(sorted([a, b, entry(-100)]), [entry(-100), b, a])`,
      },
      {
        name: '构造参数必须是整数',
        code: `assert_raises(TypeError, entry, 1.5)
assert_raises(TypeError, entry, True)
assert_raises(TypeError, entry, '100')`,
      },
    ],
  },
  {
    id: 'cached-fetcher',
    packId: 'oop-protocols',
    lessonSlug: 'python-inheritance-composition',
    title: '用组合包一层缓存抓取器',
    level: '进阶',
    minutes: 8,
    prompt:
      '外部抓取函数 fetch(key) 很慢，你不想改它，也不想继承它。写 CachedFetcher(fetch)，把抓取函数作为依赖组合进来：第一次取某个 key 时调用 fetch 并缓存结果，之后再取直接返回缓存，同时记录命中与未命中次数。',
    requirements: [
      '构造函数接收 fetch，必须可调用，否则抛 TypeError；把命中次数和未命中次数分别暴露为 self.hits 与 self.misses（初始为 0）。',
      'get(key) 的 key 必须是非空、非纯空白的 str，否则抛 ValueError。',
      '未命中时调用 self.fetch(key)，成功返回后写入缓存并让 misses 加 1；命中缓存时让 hits 加 1，不调用 fetch。',
      'None、0、""、False、空列表等假值也必须被缓存，不能靠真假判断是否命中。',
      'fetch 抛异常时不要把结果写入缓存，也不增加 misses；下次同一个 key 还要重新调用 fetch。',
    ],
    entry: 'CachedFetcher',
    starter: `class CachedFetcher:
    def __init__(self, fetch):
        # 校验 fetch，初始化缓存字典与 hits / misses
        pass

    def get(self, key):
        # 先校验 key，再判断是否命中缓存
        pass`,
    hint:
      '判断命中用 if key in self._cache，不要写 if self._cache.get(key)。未命中时先 value = self.fetch(key)，等它成功返回后再写缓存并 self.misses += 1，这样异常会自然向上抛出，不会留下脏缓存。',
    solution: `class CachedFetcher:
    def __init__(self, fetch):
        if not callable(fetch):
            raise TypeError('fetch 必须是可调用对象')
        self.fetch = fetch
        self._cache = {}
        self.hits = 0
        self.misses = 0

    def get(self, key):
        if not isinstance(key, str) or not key.strip():
            raise ValueError('key 必须是非空字符串')
        if key in self._cache:
            self.hits += 1
            return self._cache[key]
        value = self.fetch(key)
        self._cache[key] = value
        self.misses += 1
        return value`,
    explanation:
      '这里用的是组合：CachedFetcher “有一个” fetch 依赖，而不是“是一种” fetcher。任何可调用对象都能注入进来，真实网络请求在测试里可以换成字典查找或假函数。缓存命中判断必须用 key in 字典，因为缓存的值本身可能是 None 或 0，用真假值判断会把它们误当成未命中。',
    tests: [
      {
        name: '首次未命中调用 fetch，再取命中缓存',
        code: `calls = []

def fetch(key):
    calls.append(key)
    return 'value-' + key

fetcher = entry(fetch)
assert_eq(fetcher.get('a'), 'value-a')
assert_eq(fetcher.get('a'), 'value-a')
assert_eq(calls, ['a'])
assert_eq(fetcher.hits, 1)
assert_eq(fetcher.misses, 1)`,
      },
      {
        name: 'None、0、空串等假值也会被缓存',
        code: `values = {'none': None, 'zero': 0, 'empty': '', 'no': False, 'blank': []}
calls = []

def fetch(key):
    calls.append(key)
    return values[key]

fetcher = entry(fetch)
for name in ['none', 'none', 'zero', 'zero', 'empty', 'empty', 'no', 'no', 'blank', 'blank']:
    fetcher.get(name)
assert_eq(calls, ['none', 'zero', 'empty', 'no', 'blank'])
assert_eq(fetcher.misses, 5)
assert_eq(fetcher.hits, 5)`,
      },
      {
        name: 'fetch 抛异常时不写缓存，下次重新尝试',
        code: `attempts = []

def fetch(key):
    attempts.append(key)
    if len(attempts) == 1:
        raise RuntimeError('临时失败')
    return 'ok'

fetcher = entry(fetch)
assert_raises(RuntimeError, fetcher.get, 'k')
assert_eq(fetcher.hits, 0)
assert_eq(fetcher.misses, 0)
assert_eq(fetcher.get('k'), 'ok')
assert_eq(fetcher.get('k'), 'ok')
assert_eq(len(attempts), 2)
assert_eq(fetcher.misses, 1)
assert_eq(fetcher.hits, 1)`,
      },
      {
        name: '不同 key 分别缓存',
        code: `seen = []

def fetch(key):
    seen.append(key)
    return key.upper()

fetcher = entry(fetch)
assert_eq(fetcher.get('a'), 'A')
assert_eq(fetcher.get('b'), 'B')
assert_eq(fetcher.get('a'), 'A')
assert_eq(seen, ['a', 'b'])
assert_eq(fetcher.hits, 1)
assert_eq(fetcher.misses, 2)`,
      },
      {
        name: '校验构造参数与 key',
        code: `assert_raises(TypeError, entry, 'not-callable')
fetcher = entry(lambda key: key)
assert_raises(ValueError, fetcher.get, '')
assert_raises(ValueError, fetcher.get, '   ')
assert_raises(ValueError, fetcher.get, None)`,
      },
    ],
  },
  {
    id: 'payment-adapter',
    packId: 'oop-protocols',
    lessonSlug: 'python-inheritance-composition',
    title: '用适配器隔离旧支付网关',
    level: '实战',
    minutes: 9,
    prompt:
      '旧支付客户端只有一个 pay(cents, currency) 方法：成功返回 {"ok": True, "tx_id": "..."}，失败返回 {"ok": False, "message": "..."}，还经常直接抛异常。写 LegacyPaymentAdapter(client) 与自定义异常 PaymentError，把旧接口翻译成统一的 charge(amount_cents, currency="CNY") 结果，让业务代码不直接接触旧客户端。',
    requirements: [
      'PaymentError 继承 Exception。构造函数要求 client 具有可调用的 pay 属性，否则抛 TypeError。',
      'charge(amount_cents, currency="CNY")：amount_cents 必须是正整数（非 int 或 bool 抛 TypeError，<= 0 抛 ValueError）；currency 必须是 3 个大写英文字母 A-Z，否则抛 ValueError。',
      '调用 self.client.pay(amount_cents, currency)。成功时返回 {"status": "paid", "transaction_id": tx_id, "amount_cents": amount_cents, "currency": currency}。',
      '客户端返回字典且 ok 为假时，返回 {"status": "failed", "transaction_id": None, "reason": message 或 "unknown", "amount_cents": amount_cents, "currency": currency}：message 取自 response["message"]，缺键时用 "unknown"。',
      '客户端抛任何异常，或返回的不是字典，一律转成 PaymentError（保留原始错误信息）。',
    ],
    entry: 'LegacyPaymentAdapter',
    starter: `class PaymentError(Exception):
    pass


class LegacyPaymentAdapter:
    def __init__(self, client):
        # 校验 client 具有可调用的 pay
        pass

    def charge(self, amount_cents, currency='CNY'):
        # 校验参数 → 调用 self.client.pay → 翻译结果或异常
        pass`,
    hint:
      '用 getattr(client, "pay", None) 再 callable(...) 检查客户端。调用 self.client.pay 时用 try/except Exception as exc 包住，再 raise PaymentError(...) from exc。返回结果先用 isinstance(response, dict) 检查，再用 response.get("ok") 分支。',
    solution: `class PaymentError(Exception):
    pass


class LegacyPaymentAdapter:
    def __init__(self, client):
        if client is None or not callable(getattr(client, 'pay', None)):
            raise TypeError('client 需要提供 pay(amount_cents, currency) 方法')
        self.client = client

    def charge(self, amount_cents, currency='CNY'):
        if isinstance(amount_cents, bool) or not isinstance(amount_cents, int):
            raise TypeError('amount_cents 必须是整数')
        if amount_cents <= 0:
            raise ValueError('amount_cents 必须大于 0')
        if not isinstance(currency, str) or len(currency) != 3 or not all('A' <= ch <= 'Z' for ch in currency):
            raise ValueError('currency 必须是三个大写字母')
        try:
            response = self.client.pay(amount_cents, currency)
        except Exception as exc:
            raise PaymentError('支付网关调用失败：' + str(exc)) from exc
        if not isinstance(response, dict):
            raise PaymentError('支付网关返回了无法识别的结果')
        if response.get('ok'):
            return {
                'status': 'paid',
                'transaction_id': response.get('tx_id'),
                'amount_cents': amount_cents,
                'currency': currency,
            }
        return {
            'status': 'failed',
            'transaction_id': None,
            'reason': response.get('message', 'unknown'),
            'amount_cents': amount_cents,
            'currency': currency,
        }`,
    explanation:
      '适配器模式做两件事：参数校验和协议翻译。业务层只认识 status 为 paid / failed 的统一结构，旧客户端的 ok / tx_id / message 以及各种异常都被关在适配器里面。将来换成新网关，只需要再写一个适配器，业务代码和测试都不用改。',
    tests: [
      {
        name: '成功支付转换成统一结果',
        code: `class FakeClient:
    def __init__(self):
        self.calls = []

    def pay(self, cents, currency):
        self.calls.append((cents, currency))
        return {'ok': True, 'tx_id': 'TX-1001'}

client = FakeClient()
adapter = entry(client)
assert_eq(adapter.charge(9900), {'status': 'paid', 'transaction_id': 'TX-1001', 'amount_cents': 9900, 'currency': 'CNY'})
assert_eq(adapter.charge(500, 'USD'), {'status': 'paid', 'transaction_id': 'TX-1001', 'amount_cents': 500, 'currency': 'USD'})
assert_eq(client.calls, [(9900, 'CNY'), (500, 'USD')])`,
      },
      {
        name: '网关拒绝时返回 failed 与原因',
        code: `class DecliningClient:
    def pay(self, cents, currency):
        return {'ok': False, 'message': 'card_declined'}

class SilentClient:
    def pay(self, cents, currency):
        return {'ok': False}

adapter = entry(DecliningClient())
assert_eq(adapter.charge(1200), {'status': 'failed', 'transaction_id': None, 'reason': 'card_declined', 'amount_cents': 1200, 'currency': 'CNY'})
assert_eq(entry(SilentClient()).charge(100)['reason'], 'unknown')`,
      },
      {
        name: '网关抛异常时统一转成 PaymentError',
        code: `class BrokenClient:
    def pay(self, cents, currency):
        raise RuntimeError('gateway timeout')

adapter = entry(BrokenClient())
try:
    adapter.charge(100)
    assert_true(False, '应该抛出 PaymentError')
except PaymentError as exc:
    assert_in('gateway timeout', str(exc))`,
      },
      {
        name: '网关返回非字典时抛 PaymentError',
        code: `class WeirdClient:
    def pay(self, cents, currency):
        return 'ok'

assert_raises(PaymentError, entry(WeirdClient()).charge, 100)`,
      },
      {
        name: '校验金额、币种与 client',
        code: `class Dummy:
    def pay(self, cents, currency):
        return {'ok': True, 'tx_id': 'T'}

adapter = entry(Dummy())
assert_raises(ValueError, adapter.charge, 0)
assert_raises(ValueError, adapter.charge, -100)
assert_raises(TypeError, adapter.charge, 12.5)
assert_raises(TypeError, adapter.charge, True)
assert_raises(ValueError, adapter.charge, 100, 'cny')
assert_raises(ValueError, adapter.charge, 100, 'CN')
assert_raises(ValueError, adapter.charge, 100, 'C1Y')
assert_raises(ValueError, adapter.charge, 100, None)
assert_raises(TypeError, entry, object())

class NotCallable:
    pay = 123

assert_raises(TypeError, entry, NotCallable())`,
      },
    ],
  },
]
