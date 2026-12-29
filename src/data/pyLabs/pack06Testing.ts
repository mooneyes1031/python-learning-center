import type { PyLabTask } from '@/types/content'

export const pack06Testing: PyLabTask[] = [
  {
    id: 'parse-cents',
    packId: 'testing-quality',
    lessonSlug: 'python-pytest-fixtures',
    title: '用严格解析器练边界断言',
    level: '入门',
    minutes: 8,
    prompt:
      '金额输入框允许 "12.50"、"0.5"、"1,234.56" 以及带 ¥ / $ 前缀的写法，但必须拒绝 "-5"、"12.345"、"12,34"、"abc" 等模糊输入。写 parse_cents(text) 把合法的非负金额文本解析成整数“分”，所有非法输入统一抛 ValueError，非字符串抛 TypeError。',
    requirements: [
      'text 必须是 str，否则抛 TypeError；先 strip 首尾空白，再去掉最多一个开头的 ¥ 或 $ 符号，符号后可以再有空白。',
      '去掉符号后为空、带 + / - 符号、包含数字和小数点以外的字符，都抛 ValueError。',
      '整数部分可带千分位逗号：有逗号时第一组 1~3 位数字，之后每组必须恰好 3 位数字；没有逗号时整数部分必须全部是数字。',
      '小数部分可选：有小数点时后面必须恰好 1 或 2 位数字（"12."、".5"、"12.345" 都非法）。',
      '返回整数分，例如 "12.50" → 1250，"0.5" → 50，"42" → 4200；"12.3.4" 抛 ValueError。',
    ],
    entry: 'parse_cents',
    starter: `def parse_cents(text):
    # 1. 校验类型，strip 并去掉可选的货币符号
    # 2. 用 partition('.') 拆出整数部分与小数部分并校验
    # 3. 校验千分位分组，最后换算成整数分
    pass`,
    hint:
      "先用 cleaned = text.strip()，如果 cleaned[:1] in ('¥', '$') 就切掉一个字符并再次 strip。用 cleaned.partition('.') 拆成 whole_text 和 frac_text，注意 '12.' 和 '.5' 都要判非法。千分位用 whole_text.split(',') 分组：多组时首组 1~3 位，其余组必须正好 3 位。小数分 = int((frac_text + '00')[:2])。",
    solution: `def parse_cents(text):
    if not isinstance(text, str):
        raise TypeError('金额必须是字符串')
    cleaned = text.strip()
    if cleaned[:1] in ('¥', '$'):
        cleaned = cleaned[1:].strip()
    if not cleaned:
        raise ValueError('金额不能为空')
    if cleaned.startswith('-') or cleaned.startswith('+'):
        raise ValueError('金额不能带正负号')
    whole_text, dot, frac_text = cleaned.partition('.')
    if dot:
        if not frac_text.isdigit() or len(frac_text) not in (1, 2):
            raise ValueError('小数部分必须是 1 到 2 位数字')
    if not whole_text:
        raise ValueError('缺少整数部分')
    groups = whole_text.split(',')
    if len(groups) == 1:
        if not groups[0].isdigit():
            raise ValueError('金额包含非数字字符')
    else:
        if not 1 <= len(groups[0]) <= 3 or not groups[0].isdigit():
            raise ValueError('千分位格式不正确')
        for group in groups[1:]:
            if len(group) != 3 or not group.isdigit():
                raise ValueError('千分位格式不正确')
    whole = int(''.join(groups))
    cents = int((frac_text + '00')[:2]) if frac_text else 0
    return whole * 100 + cents`,
    explanation:
      '解析外部输入时，“接受什么”往往比“拒绝什么”更难写全。这里用 partition 拆小数、split 拆千分位，并把每种失败对应到明确的检查分支；写测试时就可以按分支列出边界用例：空串、只有符号、小数位数、千分位分组、非字符串。不要用 float(text) 偷懒，既会接受 1e3，也会让 12.345 悄悄变成 1234 或 1235。',
    tests: [
      {
        name: '解析常见金额格式',
        code: `assert_eq(entry('12.50'), 1250)
assert_eq(entry('0.5'), 50)
assert_eq(entry('0.05'), 5)
assert_eq(entry('42'), 4200)
assert_eq(entry('007.50'), 750)`,
      },
      {
        name: '支持千分位、货币符号与首尾空白',
        code: `assert_eq(entry('1,234.56'), 123456)
assert_eq(entry('¥ 1,234.5'), 123450)
assert_eq(entry(' $12 '), 1200)
assert_eq(entry('1,234,567'), 123456700)`,
      },
      {
        name: '小数部分必须恰好 1 到 2 位',
        code: `for bad in ['12.345', '12.', '.5', '12.3.4', '12..5']:
    assert_raises(ValueError, entry, bad)`,
      },
      {
        name: '千分位必须每三位一组',
        code: `for bad in ['12,34', '1234,567', '1,,234', '1,234,56', ',123']:
    assert_raises(ValueError, entry, bad)`,
      },
      {
        name: '拒绝空串、符号、非数字与非字符串',
        code: `for bad in ['', '   ', '¥', 'abc', '12px', '-5', '+5', '1 000', 'NaN']:
    assert_raises(ValueError, entry, bad)
assert_raises(TypeError, entry, 1250)
assert_raises(TypeError, entry, None)`,
      },
    ],
  },
  {
    id: 'fake-clock',
    packId: 'testing-quality',
    lessonSlug: 'python-mocking-boundaries',
    title: '写一个可控的时间替身',
    level: '进阶',
    minutes: 6,
    prompt:
      '业务代码里直接调用 time.time() 或 time.sleep() 会让测试变慢又不稳定。写 FakeClock 类作为时间边界的测试替身：now() 返回当前假时间，advance(seconds) 推进时间并返回新的当前时间，sleep(seconds) 像 time.sleep 一样推进时间但不真正等待、返回 None。',
    requirements: [
      'FakeClock(start=0.0)：start 必须是 int 或 float（bool 不算，抛 TypeError）且 >= 0（否则抛 ValueError）。',
      'now() 返回当前假时间；advance(seconds) 让当前时间增加 seconds 并返回增加后的值；sleep(seconds) 推进同样的时间但返回 None。',
      'seconds 必须是数字（bool 不算，抛 TypeError）且 >= 0（负数抛 ValueError）；校验失败时当前时间不能改变。',
      '不同 FakeClock 实例的状态互相独立；测试里传入同一个 FakeClock 给依赖时间的函数，就能精确控制“现在”。',
    ],
    entry: 'FakeClock',
    starter: `class FakeClock:
    def __init__(self, start=0.0):
        # 校验 start 并保存为内部状态
        pass

    def now(self):
        pass

    def advance(self, seconds):
        pass

    def sleep(self, seconds):
        pass`,
    hint:
      "把数字校验抽成私有方法 _check(self, value, name)。advance 先调用 _check(seconds, 'seconds')，再用 not (seconds >= 0) 判断负数与 NaN，通过后才修改 self._now 并返回。sleep 直接 self.advance(seconds) 即可，不写 return 就返回 None。",
    solution: `class FakeClock:
    def __init__(self, start=0.0):
        self._check(start, 'start')
        if not (start >= 0):
            raise ValueError('start 不能为负数')
        self._now = start

    def _check(self, value, name):
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise TypeError(name + ' 必须是数字')

    def now(self):
        return self._now

    def advance(self, seconds):
        self._check(seconds, 'seconds')
        if not (seconds >= 0):
            raise ValueError('seconds 不能为负数')
        self._now += seconds
        return self._now

    def sleep(self, seconds):
        self.advance(seconds)`,
    explanation:
      '让时间成为可注入的依赖，而不是在函数内部直接调用 time，测试就能在零毫秒内验证超时、重试和过期逻辑。替身的接口要和真实对象一致（now / advance / sleep），同时保持状态简单可预测；每次参数校验都在修改状态之前完成，失败时替身不会停在半更新状态。',
    tests: [
      {
        name: '初始时间与 advance 推进',
        code: `clock = entry()
assert_eq(clock.now(), 0)
assert_eq(clock.advance(10), 10)
assert_eq(clock.advance(2.5), 12.5)
assert_eq(clock.now(), 12.5)`,
      },
      {
        name: '自定义起点与 sleep 推进后返回 None',
        code: `clock = entry(1000)
assert_eq(clock.sleep(30), None)
assert_eq(clock.now(), 1030)
assert_eq(clock.sleep(0), None)
assert_eq(clock.now(), 1030)`,
      },
      {
        name: '两个时钟互不影响',
        code: `a = entry(10)
b = entry(10)
a.advance(5)
assert_eq(a.now(), 15)
assert_eq(b.now(), 10)`,
      },
      {
        name: '负数或 NaN 时间抛 ValueError 且不改变当前时间',
        code: `clock = entry(50)
assert_raises(ValueError, clock.advance, -1)
assert_raises(ValueError, clock.sleep, -5)
assert_eq(clock.now(), 50)
assert_raises(ValueError, entry, -1)
nan = float('nan')
assert_raises(ValueError, entry, nan)
assert_raises(ValueError, clock.advance, nan)
assert_raises(ValueError, clock.sleep, nan)
assert_eq(clock.now(), 50)`,
      },
      {
        name: '非数字或 bool 抛 TypeError',
        code: `clock = entry()
assert_raises(TypeError, clock.advance, '1')
assert_raises(TypeError, clock.advance, True)
assert_raises(TypeError, clock.sleep, None)
assert_raises(TypeError, entry, True)
assert_raises(TypeError, entry, '0')
assert_eq(clock.now(), 0)`,
      },
    ],
  },
  {
    id: 'first-failing-version',
    packId: 'testing-quality',
    lessonSlug: 'python-test-strategy',
    title: '用二分定位第一个失败版本',
    level: '实战',
    minutes: 8,
    prompt:
      '发布列表 versions 按时间从旧到新排列，fails(version) 是回归检查：一旦某个版本开始失败，之后所有版本都会失败。写 first_failing_version(versions, fails)：找出第一个让 fails(version) 返回 True 的版本；如果全部通过返回 None。',
    requirements: [
      'versions 是任意可迭代对象（可转成列表）；为空时抛 ValueError。',
      'fails 必须可调用，否则抛 TypeError。',
      '利用“前段全部通过、后段全部失败”的单调性做二分查找，而不是从头逐个调用 fails。',
      '第一个版本就失败时返回 versions[0]；没有任何版本失败时返回 None；返回值应是列表中的原始元素。',
      '调用 fails 的次数必须是对数级（测试会统计调用次数）。',
    ],
    entry: 'first_failing_version',
    starter: `def first_failing_version(versions, fails):
    items = list(versions)
    # 校验 items 非空、fails 可调用
    # 用 low / high 两个指针做二分，循环结束后判断 low 是否越界
    pass`,
    hint:
      '维护左闭右开的区间 [low, high)：初始 low = 0，high = len(items)。循环条件 while low < high，mid = (low + high) // 2；如果 fails(items[mid]) 为真，答案在左半边，high = mid；否则 low = mid + 1。循环结束时 low 就是第一个失败位置，low == len(items) 说明全部通过。',
    solution: `def first_failing_version(versions, fails):
    items = list(versions)
    if not items:
        raise ValueError('versions 不能为空')
    if not callable(fails):
        raise TypeError('fails 必须是可调用对象')
    low = 0
    high = len(items)
    while low < high:
        mid = (low + high) // 2
        if fails(items[mid]):
            high = mid
        else:
            low = mid + 1
    if low == len(items):
        return None
    return items[low]`,
    explanation:
      '在成百上千次提交里找引入回归的那一次，线性扫描要跑 n 次检查；利用单调性做二分只需要约 log2(n) 次。这类“答案空间有序、能用一次判断排除一半”的问题都适合二分：先定义好区间开闭，再想清楚循环结束时 low 的含义，边界就不容易写错。',
    tests: [
      {
        name: '找到第一个失败的版本',
        code: `versions = list(range(10, 21))
assert_eq(entry(versions, lambda v: v >= 15), 15)
assert_eq(entry((v for v in versions), lambda v: v >= 18), 18)`,
      },
      {
        name: '全部通过返回 None，第一个就失败返回首项',
        code: `assert_eq(entry([1, 2, 3, 4, 5], lambda v: False), None)
assert_eq(entry([1, 2, 3, 4, 5], lambda v: True), 1)`,
      },
      {
        name: '只有一个版本与最后一个版本才失败',
        code: `assert_eq(entry(['1.0.0'], lambda v: False), None)
assert_eq(entry(['1.0.0'], lambda v: True), '1.0.0')
assert_eq(entry(list(range(32)), lambda v: v == 31), 31)`,
      },
      {
        name: '返回原始元素而不是下标',
        code: `versions = ['v1', 'v2', 'v3', 'v4']
assert_eq(entry(versions, lambda v: v in ('v3', 'v4')), 'v3')`,
      },
      {
        name: '调用次数为对数级，空列表与非可调用报错',
        code: `import math

versions = list(range(1000))
calls = []

def fails(version):
    calls.append(version)
    return version >= 731

assert_eq(entry(versions, fails), 731)
assert_true(len(calls) <= math.ceil(math.log2(len(versions) + 1)) + 1)
assert_raises(ValueError, entry, [], lambda v: True)
assert_raises(TypeError, entry, [1, 2], 'not-callable')`,
      },
    ],
  },
]
