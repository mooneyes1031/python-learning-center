import type { Lesson } from '@/types/content'

export const basicsLessons: Lesson[] = [
  {
    slug: 'python-values-types',
    moduleId: 'basics',
    order: 1,
    title: '变量、对象与类型：一切皆对象',
    summary:
      '从“名字绑定对象”出发，分清可变与不可变、身份与相等、浮点与 Decimal，避开共享引用和隐式转换带来的真实故障。',
    minutes: 12,
    level: '入门',
    tags: ['对象模型', '可变性', '数值'],
    objectives: [
      '解释赋值、对象身份与类型之间的关系，区分 is 与 == 的适用场景',
      '判断常见内置类型是否可变，并说明浅拷贝与深拷贝的边界',
      '在金额与计数的场景里选择合适的数值类型，避免浮点误差',
    ],
    context: {
      scene: '订单服务里，apply_discount(order, 0.8) 运行后，调用方发现自己手里的原始订单也被改写了，日志里同一笔订单出现两个不同总价。',
      why: '不理解“名字指向对象”，就很难解释为什么改一处会影响另一处，也无法判断什么时候必须复制数据。',
      where: '函数参数传递、配置合并、缓存对象、金额计算和导入数据清洗都会遇到。',
      role: '对象模型是 Python 语义的地基：后面学默认参数、闭包、类和并发共享状态，都建立在这一层判断上。',
    },
    plain: {
      oneLiner: '变量不是装数据的盒子，而是贴在对象上的一张名字标签。',
      analogy: '超市储物柜里放着物品，变量是你贴在柜门上的便签。a = b 不是把物品复印一份，而是给同一个柜子再贴一张便签。',
      misconception: '很多人以为 a = b 会复制数据。对整数、字符串这类不可变对象看起来像复制；对列表、字典等可变对象，两个名字指向同一个对象，一方修改另一方也看得到。',
    },
    blocks: [
      {
        type: 'p',
        text: '执行 `price = 199` 时，Python 先创建整数对象 `199`，再把名字 `price` 绑定到它上面。对象有身份（`id()`）、类型（`type()`）和值。再次执行 `price = price * 0.8`，只是把 `price` 改绑到一个新的浮点对象上，原来的 `199` 没有被修改。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '名字、身份与重新绑定',
          code: `price = 199
first = price
price = price * 0.8

print(price)            # 159.2
print(first)            # 199
print(type(price))      # <class 'float'>
print(first == 199)     # True：比较值
print(first is 199)     # 不要这样用 is 比较整数`,
        },
      },
      {
        type: 'plain',
        focus: '为什么改了 b，a 也变了？',
        text: '当两个名字指向同一个可变对象时，通过任何一个名字“原地修改”，看到的都是同一个对象的变化。想互不影响，就要创建新对象，而不是多贴一张标签。',
        terms: [
          { term: '对象 (object)', meaning: '内存里真实存在的数据，拥有身份、类型和值。' },
          { term: '绑定 (binding)', meaning: '把名字指向某个对象；赋值就是重新绑定。' },
          { term: '可变 (mutable)', meaning: '对象创建后还能原地修改内容，例如 list、dict、set。' },
          { term: '不可变 (immutable)', meaning: '对象创建后值不能变，例如 int、str、tuple、frozenset。' },
        ],
        example: 'a = [1, 2]; b = a; b.append(3) 之后 a 也是 [1, 2, 3]；写成 b = a.copy() 才是两个独立列表。',
      },
      {
        type: 'h2',
        text: '可变与不可变，决定了函数会不会改到调用方',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '共享引用、浅拷贝与深拷贝',
          code: `import copy

tags = ['urgent', 'vip']
alias = tags
alias.append('archived')
print(tags)                 # ['urgent', 'vip', 'archived']

shallow = tags.copy()       # 等价于 list(tags) 或 tags[:]
shallow.append('new')
print(tags)                 # 原列表不受影响

matrix = [[0, 0], [0, 0]]
deep = copy.deepcopy(matrix)
deep[0][0] = 1
print(matrix)               # [[0, 0], [0, 0]]：嵌套对象也被复制`,
        },
      },
      {
        type: 'table',
        head: ['类型', '可变？', '典型用途', '常见坑'],
        rows: [
          ['int / float / Decimal', '不可变', '计数、金额、统计', '金额直接用 float 累加'],
          ['str', '不可变', '文本、标识符、JSON 片段', '循环里不断 += 拼接'],
          ['list', '可变', '有序集合、队列、分页结果', '函数里原地修改参数'],
          ['tuple', '不可变（内部元素可能可变）', '固定记录、字典键', '里面放列表后仍可能被改'],
          ['dict', '可变', '按 key 查表、配置、JSON 对象', '迭代时增删 key'],
          ['set / frozenset', '可变 / 不可变', '去重、成员判断、集合运算', '空集合写成 {}（那是字典）'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'is 只用来判断“是不是同一个对象”',
        text: '判断值是否相等用 `==`；只有和 `None`、`True`、`False` 或自己创建的哨兵对象比较时才用 `is`。小整数和短字符串可能被驻留复用，用 `is` 写值比较会得到时对时错的测试结果。',
      },
      {
        type: 'h2',
        text: '数值与布尔：别让浮点误差进入金额',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '浮点、Decimal 与真值判断',
          code: `from decimal import Decimal

print(0.1 + 0.2)                       # 0.30000000000000004
print(0.1 + 0.2 == 0.3)                # False
print(Decimal('0.1') + Decimal('0.2')) # 0.3

# 金额：从字符串构造 Decimal，不要从 float 构造
price = Decimal('19.90')
tax = (price * Decimal('0.08')).quantize(Decimal('0.01'))
print(price + tax)                     # 21.39

print(bool([]), bool([0]), bool('0'))  # False True True
print(True + True)                     # 2：bool 是 int 的子类`,
        },
      },
      {
        type: 'callout',
        tone: 'info',
        title: '显式转换，别依赖隐式真值',
        text: '`bool("false")` 的结果是 `True`，因为非空字符串都是真值。解析用户输入时写清规则：空串、缺失、非法值分别怎么处理，而不是靠 `if value:` 一把梭。',
      },
      {
        type: 'list',
        items: [
          '需要精确十进制的场景：金额、税率、发票，使用 `Decimal` 并从字符串构造。',
          '二进制浮点适合科学计算、统计与图形；写测试时用 `pytest.approx` 或 `math.isclose` 处理误差。',
          '`None` 表示“没有值”，和 `0`、空字符串、空列表是不同语义；API 字段设计时不要混用。',
        ],
      },
    ],
    exercise: {
      question:
        '执行 a = [1, 2]; b = a; b.append(3) 之后 a 是什么？如果不希望 b 的修改影响 a，应该怎么写？',
      hint: '先判断 b = a 复制的是对象还是名字绑定，再想用哪个方法创建外层副本。',
      answer:
        'a 会变成 [1, 2, 3]，因为 a 和 b 指向同一个列表对象。写成 b = a.copy()（或 list(a)、a[:]）可以创建外层独立的新列表；如果列表里还有嵌套列表或字典，需要 copy.deepcopy(a) 才能完全隔离。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '支付服务把账户配置缓存成字典并在多个请求间共享。某次测试里一个用例为了“方便”直接往缓存字典里写入了测试汇率，后续用例和线上新用户都读到了这笔脏数据，表现为“新用户看到上一个用户的配置”。',
      troubleshooting: [
        {
          symptom: '调用函数后，传入的列表或字典被意外修改',
          plain: '函数里没打招呼就改了别人递进来的数据，调用方还以为是只读的。',
          likelyCause: '函数内部对可变参数做了原地操作（append、update、sort、赋值下标），或者直接把参数存进缓存后又改写。',
          action: '如果不打算修改调用方数据，在入口复制一份（items = list(items)），或者改用推导式返回新对象；在测试里断言调用前后原对象保持不变。',
        },
        {
          symptom: '两个看起来相等的值，用 is 比较时结果时对时错',
          likelyCause: '把 `is` 当成值相等来用；小整数和短字符串的驻留复用让部分测试碰巧通过。',
          action: '值比较一律用 `==`；只有 `is None`、`is True`、`is False` 和自定义哨兵对象才用 `is`，并在代码审查里统一这条规则。',
        },
        {
          symptom: '金额汇总结果偶尔相差 0.01',
          likelyCause: '二进制浮点无法精确表示 0.1 等十进制小数，多次累加后误差跨过四舍五入边界。',
          action: '金额改为 `Decimal`（从字符串构造）或整数“分”；如果统计必须保留 float，就在展示层统一量化，并给测试设置明确容差。',
        },
      ],
      checklist: [
        { text: '对外函数不悄悄修改传入的可变对象', note: '确实需要原地修改时，用 update_、mutate_ 之类命名并在 docstring 写清楚。' },
        { text: '金额与计数使用精确类型', note: '金额：Decimal 或整数分；计数：int；比例和统计：float 并允许明确容差。' },
        { text: '用 is None 判断缺失，其余值比较用 ==', note: 'None 是单例；整数和字符串即使被缓存，也不要依赖 `is` 的偶然结果。' },
        { text: '理解浅拷贝与深拷贝的边界', note: 'list.copy() 只复制最外层；嵌套列表、字典仍然共享。' },
      ],
      exercises: [
        {
          question: '以下表达式分别输出什么？bool([])、bool([0])、bool("False")、bool(None)。',
          hint: '容器看是否为空，字符串看是否非空，None 永远是假。',
          answer: 'False、True（列表里有一个元素 0）、True（非空字符串）、False。',
        },
        {
          question: '为什么 0.1 + 0.2 == 0.3 是 False？在记账系统里你会怎么避免？',
          hint: '想想二进制浮点能表示哪些小数。',
          answer: '0.1、0.2、0.3 都无法被二进制浮点精确表示，相加结果是 0.30000000000000004。记账时用 Decimal("0.1") 等从字符串构造，或者用整数“分”存储，只在展示时格式化为两位小数。',
        },
      ],
      references: [
        { label: 'Python 教程：内置类型', url: 'https://docs.python.org/3/library/stdtypes.html' },
        { label: 'decimal：十进制定点与浮点运算', url: 'https://docs.python.org/3/library/decimal.html' },
      ],
    },
  },
  {
    slug: 'python-strings-formatting',
    moduleId: 'basics',
    order: 2,
    title: '字符串与格式化：把数据变成可读文本',
    summary:
      '字符串不可变，所有“修改”都会返回新串。学会用 f-string、join 与明确的编码边界处理报表、日志和外部文本。',
    minutes: 11,
    level: '入门',
    tags: ['字符串', 'f-string', '编码'],
    objectives: [
      '熟练使用切片与常用字符串方法，并知道它们都返回新字符串',
      '用 f-string 的格式说明控制金额、百分比、对齐和日期输出',
      '在读写边界明确使用 UTF-8，并用 join 与 csv 模块处理拼接',
    ],
    context: {
      scene: '月底导出财务 CSV 时列数错位：客户名称里带逗号和换行，金额格式不统一，空值被拼成了字面量 None，下游对账程序直接解析失败。',
      why: '文本是系统与外部世界交换数据的主要形式；不会控制格式和编码，就会把脏数据带进下游。',
      where: '报表导出、日志、模板消息、URL 与文件名处理、读取 CSV 和 HTTP 响应。',
      role: '输入时解析成结构，输出时格式化成文本；字符串这一层决定边界是否干净、可预测。',
    },
    plain: {
      oneLiner: '字符串像印好的纸条：不能改字，只能剪下一段或拼出新纸条。',
      analogy: 'f-string 是一张带填空位的模板，冒号后面的格式说明是在告诉排版工人“这里留几位、怎么对齐”。',
      misconception: '以为 text.replace("a", "b") 会修改 text。实际上它返回一个新字符串，不接住返回值就等于没做。',
    },
    blocks: [
      {
        type: 'p',
        text: '`str` 是不可变的 Unicode 文本序列。`strip()`、`lower()`、`replace()`、切片都不会修改原字符串，而是返回结果。因此必须把返回值接住，或者继续链式调用。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '常见字符串方法与“返回新串”',
          code: `raw = '  Alice@Example.COM  '
email = raw.strip().lower()
print(email)                    # alice@example.com

text = 'order-2026-0142'
print(text.removeprefix('order-'))   # 2026-0142
print(text.startswith('order-'), text.endswith('0142'))  # True True

clean = 'a,b,,c'.split(',')     # ['a', 'b', '', 'c']
print([part for part in clean if part])  # 过滤空段

# find 找不到返回 -1；index 找不到抛 ValueError
print(text.find('2027'))        # -1`,
        },
      },
      {
        type: 'table',
        head: ['需求', '推荐写法', '说明'],
        rows: [
          ['去掉首尾空白', 'text.strip()', '还有 lstrip / rstrip；默认去掉空白与换行'],
          ['按分隔符拆分', 'text.split(",", maxsplit=2)', 'maxsplit 限制拆分次数，保留剩余部分'],
          ['把多段拼成一个串', '"".join(parts)', '不要在大循环里用 +='],
          ['替换前后缀', 'removeprefix / removesuffix', '比 replace 更精确，不会误伤中间内容'],
          ['检查前缀后缀', 'startswith / endswith', '支持字符串元组，一次检查多种可能'],
          ['定位子串', 'find 或 index', 'find 返回 -1；index 抛 ValueError'],
        ],
      },
      {
        type: 'plain',
        focus: 'f-string 里的冒号后面是什么？',
        text: '花括号里可以写表达式，冒号后面写“格式说明”：先说要什么样式（千分位、百分号、小数位），再说宽度和对齐。它只决定怎么显示，不改变原来的数值。',
        terms: [
          { term: '格式说明 (format spec)', meaning: '冒号后面的迷你语言，例如 ,.2f、.1%、>10、%Y-%m-%d。' },
          { term: '千分位 (,)', meaning: '每三位插入逗号：f"{1234567:,.2f}" 得到 1,234,567.00。' },
          { term: '转换标记 (!r / !s)', meaning: '先对值调用 repr() 或 str() 再格式化；调试时 !r 能看见引号。' },
          { term: '原始字符串 (r"...")', meaning: '反斜杠不被当作转义符，常用于正则和 Windows 路径。' },
        ],
        example: 'amount = 1234.5; rate = 0.085 时，f"¥{amount:,.2f}（税率 {rate:.1%}）" 会得到 "¥1,234.50（税率 8.5%）"。',
      },
      {
        type: 'h2',
        text: 'f-string：把格式说明写进模板',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '金额、百分比、对齐与调试',
          code: `from datetime import date

amount = 1234.5
rate = 0.085
name = 'Ada'
today = date(2026, 12, 18)

print(f'¥{amount:,.2f}')       # ¥1,234.50
print(f'税率 {rate:.1%}')       # 税率 8.5%
print(f'{name:>8}')             #      Ada（右对齐，宽 8）
print(f'{today:%Y-%m-%d}')      # 2026-12-18
print(f'{amount=}')             # amount=1234.5（调试输出）

# 动态宽度：宽度来自变量时用嵌套花括号
width = 10
print(f'{"total":<{width}}|')   # total     |`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要把外部文本当成格式模板',
        text: 'f-string 里的表达式是当前代码的一部分，不是用户输入。反过来，也不要把用户提供的字符串直接拿去 `eval` 或当作模板执行。拼日志时优先用 `logging` 的惰性参数：`logger.info("user=%s", user_id)`，避免注入与无谓拼接。',
      },
      {
        type: 'h2',
        text: '拼接、编码与多行文本',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'join、UTF-8 与原始字符串',
          code: `rows = ['alice', 'bob', 'carol']
line = ', '.join(rows)            # 'alice, bob, carol'
print(len(line))                  # 16：长度按字符/码点计

# 边界处显式编码：str <-> bytes
data = '中文'.encode('utf-8')     # b'\\xe4\\xb8\\xad\\xe6\\x96\\x87'
print(len(data), len('中文'))      # 6 2
print(data.decode('utf-8'))      # 中文

# 多行文本 + 去掉公共缩进，写模板和 SQL 时更整齐
import textwrap
sql = textwrap.dedent("""
    SELECT id, name
    FROM users
    WHERE active = true
""").strip()

# 原始字符串：反斜杠不转义
import re
pattern = r'\\d{4}-\\d{2}-\\d{2}'`,
        },
      },
      {
        type: 'steps',
        items: [
          { title: '在入口处解码', text: '文件、网络、终端输入到达时立刻按 UTF-8 解码为 `str`；内部逻辑只处理 `str`。' },
          { title: '先清洗再结构化', text: '`strip()`、规范化空白、拆分成字段；不要把原始整段文本直接拼进 SQL、CSV 或 HTML。' },
          { title: '输出交给专业模块', text: 'CSV 用 `csv` 模块，路径用 `pathlib`，SQL 用参数化查询，JSON 用 `json.dumps`。' },
          { title: '用测试锁住边界', text: '至少覆盖 `None`、空串、中文、带分隔符的字段，以及超长文本。' },
        ],
      },
    ],
    exercise: {
      question: '已知 amount = 1234.5、rate = 0.085，用一条 f-string 输出：¥1,234.50（税率 8.5%）。',
      hint: '金额用 ,.2f，百分比用 .1%，注意全角括号只是普通文本。',
      answer: 'f"¥{amount:,.2f}（税率 {rate:.1%}）"。其中 , 表示千分位，.2f 表示两位小数；.1% 会把 0.085 变成 8.5% 并保留一位小数。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '财务报表服务把客户名称直接拼进 CSV 行。某企业客户名称含有逗号和引号，导出文件列数错位；另一个接口把 EUR 金额以 float 直接 str() 输出，导致对齐和两位小数都不稳定。',
      troubleshooting: [
        {
          symptom: 'CSV 列错位，客户名称里有逗号或换行时整行解析失败',
          plain: '拿逗号当分隔符手工拼字符串，却没给字段加引号转义。',
          likelyCause: '用 `",".join(row)` 手工拼 CSV，没有处理分隔符、引号和换行，也没有把 None 转成空串。',
          action: '改用 `csv.writer` / `csv.DictWriter` 并设置 `newline=""`；输出前把 `None` 显式转为空串或按业务规则处理；测试覆盖含逗号、引号、换行的字段。',
        },
        {
          symptom: '中文输出变成 \\xe4\\xb8\\xad 或出现乱码',
          likelyCause: '把 `bytes` 当 `str` 处理，或者读写文件时没指定编码，依赖了系统默认编码。',
          action: '在边界处用 UTF-8 显式 encode/decode；`open(..., encoding="utf-8", newline="")`；内部统一使用 `str`，并在日志里打印类型排查。',
        },
        {
          symptom: '处理大文件时字符串拼接非常慢，内存飙升',
          likelyCause: '字符串不可变，循环里 `text += line` 每次都要复制整段已有内容。',
          action: '把片段收进列表后 `"".join(parts)`；文件输出用流式写入，不要先拼成一个巨大字符串再写。',
        },
      ],
      checklist: [
        { text: '文本边界统一 UTF-8', note: '文件读写显式写 encoding="utf-8"；网络响应确认字符集后再解码。' },
        { text: '输出 CSV / JSON / SQL 时使用对应模块', note: '不手拼 CSV、不字符串拼接 SQL；JSON 用 json.dumps 并处理非 ASCII 与日期。' },
        { text: '展示格式集中在 formatter 或模板里', note: '金额、百分比、时间各有一个格式化函数，避免页面各处规则不一致。' },
        { text: '不把 None 静默拼进面向用户的文本', note: '要么显示“— / 未填写”，要么在导出时转成空串，由业务规则明确决定。' },
      ],
      exercises: [
        {
          question: 'text = "  Hello  "; text.strip() 之后原变量 text 会变吗？为什么？',
          hint: '回忆字符串的可变性。',
          answer: '不会。strip() 返回去掉首尾空白的新字符串，原变量不变；必须写成 text = text.strip() 才更新名字绑定。',
        },
        {
          question: '把 ["alice", "bob", "carol"] 拼成 "alice | bob | carol"，应怎么写？',
          hint: '用分隔符调用 join，分隔符写在前面。',
          answer: '" | ".join(["alice", "bob", "carol"])，结果是 "alice | bob | carol"。',
        },
      ],
      references: [
        { label: '格式说明迷你语言', url: 'https://docs.python.org/3/library/string.html#format-specification-mini-language' },
        { label: 'Unicode 使用指南', url: 'https://docs.python.org/3/howto/unicode.html' },
      ],
    },
  },
  {
    slug: 'python-lists-tuples',
    moduleId: 'basics',
    order: 3,
    title: '列表、元组与切片：有序数据的取舍',
    summary:
      '列表可变、元组固定、切片左闭右开且返回浅拷贝。理解排序返回值、二维列表构造和分页边界，写出不共享状态的代码。',
    minutes: 12,
    level: '入门',
    tags: ['list', 'tuple', '切片', '排序'],
    objectives: [
      '准确预测切片的起止、步长与越界行为，并区分浅拷贝与原地修改',
      '正确使用 list.sort / sorted / key 做单条件和多条件排序',
      '避开二维列表乘法共享、忽略 sort 返回值等高频错误',
    ],
    context: {
      scene: '报表接口做分页时，前端发现第二页和第一页数据一样；另一个看板里改了一个单元格，整列数据同时变了。',
      why: '有序集合是业务代码里最常见的结构，切片和排序的细节直接决定分页、排行榜和批处理是否正确。',
      where: '分页查询、Top N 排行、批量处理、二维表格、配合 enumerate 和 zip 的循环。',
      role: '列表与元组承接数据的“顺序”和“不可变记录”两种需求，是推导式、迭代器和数据管道的输入输出形态。',
    },
    plain: {
      oneLiner: '列表像可以插队的排队队伍，元组像已经打印好的车票存根；切片是复印其中一段。',
      analogy: 'range 和切片都遵守“左闭右开”：从第 1 站上车，到第 4 站之前下车，实际经过 1、2、3 站。',
      misconception: '以为 b = a[:] 会连同里面的嵌套列表一起复制，或者以为 a.sort() 会返回排序后的新列表。实际上切片只复制外层，sort() 原地排序并返回 None。',
    },
    blocks: [
      {
        type: 'p',
        text: '列表适合频繁在末尾追加、需要修改顺序的数据；元组适合“一条记录”或需要作为字典键、集合元素的不可变组合。`append` 和 `pop()` 在末尾是均摊 O(1)，而 `insert(0, x)`、`remove(x)`、`x in list` 都是 O(n)。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '常用操作与复杂度直觉',
          code: `queue = ['a', 'b']
queue.append('c')          # ['a', 'b', 'c']     末尾 O(1)
last = queue.pop()         # 'c'，同时修改列表
queue.extend(['d', 'e'])   # 一次追加多个
queue.insert(0, 'first')   # O(n)：后面的元素都要挪位

point = (10, 20)           # 元组：固定记录
x, y = point               # 解包
single = (42,)             # 单元素元组必须带逗号

print('a' in queue)        # O(n) 查找；频繁判断改用 set`,
        },
      },
      {
        type: 'table',
        head: ['结构', '可变', '能否做字典键', '典型用途'],
        rows: [
          ['list', '是', '否', '需要增删改的有序集合、批处理结果'],
          ['tuple', '否（元素本身可变时内部仍可变）', '元素都可哈希时可以', '固定记录、坐标、多返回值、复合排序键'],
          ['range', '否', '可以', '惰性表示整数区间，循环和切片下标'],
        ],
      },
      {
        type: 'h2',
        text: '切片：左闭右开、步长与复制',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '切片的边界行为',
          code: `nums = [0, 1, 2, 3, 4, 5]

print(nums[1:4])      # [1, 2, 3]：包含起点，不包含终点
print(nums[:3])       # [0, 1, 2]
print(nums[-2:])      # [4, 5]
print(nums[::2])      # [0, 2, 4]
print(nums[::-1])     # [5, 4, 3, 2, 1]
print(nums[10:20])    # []：越界不报错，直接给空

copy_layer = nums[:]  # 浅拷贝外层
nums[1:3] = [9]       # 切片赋值可以改变长度：换成 [0, 9, 3, 4, 5]
del nums[1:3]         # 删除切片

# 分页：第 page 页（从 1 开始），每页 size 条
page, size = 2, 2
start = (page - 1) * size
end = start + size
print([10, 20, 30, 40, 50][start:end])  # [30, 40]`,
        },
      },
      {
        type: 'plain',
        focus: '为什么 [[0] * 3] * 2 会互相影响？',
        text: '[0] * 3 先创建一个内部列表；再乘以 2 时，外层两个位置放的是同一个内部列表的引用。改第一行，第二行自然也变。',
        terms: [
          { term: '左闭右开', meaning: '切片 [start:end] 包含 start，不包含 end；所以 nums[:3] 是前三个元素。' },
          { term: '浅拷贝', meaning: '只复制最外层容器，内部元素仍是同一批对象的引用。' },
          { term: '原地操作', meaning: '直接修改原对象，例如 append、sort、切片赋值；通常返回 None。' },
          { term: '解包 (unpacking)', meaning: '把序列按位置拆给多个变量，如 first, *rest = items。' },
        ],
        example: 'matrix = [[0] * 3 for _ in range(2)] 会为每一行创建独立列表；matrix[0][0] = 1 只影响第一行。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '二维列表：逐行创建',
          code: `bad = [[0] * 3] * 2
bad[0][0] = 1
print(bad)             # [[1, 0, 0], [1, 0, 0]] 两行是同一个列表

good = [[0] * 3 for _ in range(2)]
good[0][0] = 1
print(good)            # [[1, 0, 0], [0, 0, 0]]`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'sort() 返回 None，sorted() 返回新列表',
        text: '`result = nums.sort()` 之后 result 是 `None`，nums 已经被原地排序。需要保留原列表时用 `result = sorted(nums)`；不要写 `sorted(nums)` 然后继续用 nums。',
      },
      {
        type: 'h2',
        text: '排序、解包与常用模式',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '多条件排序与解包',
          code: `rows = [
    {'name': 'Ada', 'score': 92},
    {'name': 'Bob', 'score': 95},
    {'name': 'Cara', 'score': 92},
]

# 分数降序；同分按名字升序。key 对每条记录只调用一次
ranked = sorted(rows, key=lambda row: (-row['score'], row['name']))
print([row['name'] for row in ranked])   # ['Bob', 'Ada', 'Cara']

# 原地排序，不接返回值
rows.sort(key=lambda row: row['name'])

first, *others = [10, 20, 30, 40]
print(first, others)                    # 10 [20, 30, 40]

for index, row in enumerate(ranked, start=1):
    print(index, row['name'])

names = ['a', 'b', 'c']
scores = [90, 85, 88]
print(list(zip(names, scores)))         # [('a', 90), ('b', 85), ('c', 88)]`,
        },
      },
      {
        type: 'list',
        items: [
          'Python 的排序是稳定的：key 相等的元素保持原有相对顺序，适合“先按次要条件排，再按主要条件排”。',
          '`max(rows, key=...)`、`min(...)` 与排序共用 key 规则；求 Top N 用 `heapq.nlargest` 在海量数据上更省内存。',
          '不要在排序 key 里做重复的昂贵计算；需要的话先构造 `(key, item)` 列表或使用 `functools.cache`。',
        ],
      },
    ],
    exercise: {
      question: '执行 nums = [3, 1, 2]; result = nums.sort() 后，result 和 nums 分别是什么？如果想让 nums 保持原样并得到新列表呢？',
      hint: '区分原地排序和返回新列表的函数。',
      answer: 'result 是 None，nums 变成 [1, 2, 3]。要保持原列表并得到新列表，应写 result = sorted(nums)，此时 nums 仍是 [3, 1, 2]，result 是 [1, 2, 3]。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '内容平台的分页接口返回文章列表。第一版代码用 `page_rows = all_rows[page * size:(page + 1) * size]`，但页码从 1 传入，导致第一页从第二条开始、最后一页永远取不到；同时一个运营配置表用 `[[False] * 7] * 4` 初始化，改周一一列，整周都被勾选。',
      troubleshooting: [
        {
          symptom: '改二维列表的一行，其他行跟着变',
          likelyCause: '用 `[[0] * n] * m` 初始化，复用了同一个内部列表引用。',
          action: '改为 `[[0] * n for _ in range(m)]` 逐行创建；测试里断言 `rows[0] is not rows[1]`，并验证只改一行不影响另一行。',
        },
        {
          symptom: '分页在首页、末页或越界页丢记录、重复记录',
          likelyCause: '页码从 0 还是从 1 开始没有统一，offset 换算错误；或者切片边界写成了 `start:size`。',
          action: '统一公式 `start = (page - 1) * size; end = start + size`，对外校验 page >= 1；参数化测试覆盖首页、末页、超出总页数和空列表。',
        },
        {
          symptom: '列表去重后顺序变了，或者抛 TypeError: unhashable type',
          likelyCause: '直接 `set(items)` 会丢失顺序；列表里是 dict/list 时不可哈希，不能放进 set。',
          action: '可哈希元素保序去重用 `list(dict.fromkeys(items))`；不可哈希记录（如字典）用某个唯一字段构造 seen 集合，或写显式的保序去重循环。',
        },
      ],
      checklist: [
        { text: '切片边界、空列表、单元素都有测试', note: '至少覆盖首页、末页、越界页，以及 `[][0:10]` 这种空输入。' },
        { text: '不依赖 list.sort() 的返回值', note: '分别记住：list.sort() 原地返回 None；sorted(iterable) 返回新列表。' },
        { text: '二维列表用推导式逐行创建', note: '任何 `[[]] * n` 或 `[[0] * m] * n` 写法都要停下来检查共享引用。' },
        { text: '把“是否需要保留原顺序”写进需求', note: '去重、排序、分组之前先确认：原顺序是业务契约的一部分吗？' },
      ],
      exercises: [
        {
          question: '用切片把 [0, 1, 2, 3, 4, 5] 变成 [5, 3, 1]（从后往前取奇数），应写什么？',
          hint: '步长为 -1，起点在末尾，终点在 -1（不包含），步长 -2。',
          answer: 'nums[::-2] 得到 [5, 3, 1]。',
        },
        {
          question: '把 [{name:"Ada",score:92},{name:"Bob",score:95},{name:"Cara",score:92}] 按分数降序、同分按名字升序排，写出 key。',
          hint: '用元组把“降序”转成负数，或对字符串直接升序。',
          answer: 'key=lambda row: (-row["score"], row["name"])，结果顺序为 Bob、Ada、Cara。',
        },
      ],
      references: [
        { label: '序列类型：list、tuple、range', url: 'https://docs.python.org/3/library/stdtypes.html#sequence-types-list-tuple-range' },
        { label: '排序技巧', url: 'https://docs.python.org/3/howto/sorting.html' },
      ],
    },
  },
  {
    slug: 'python-dicts-sets',
    moduleId: 'basics',
    order: 4,
    title: '字典与集合：用哈希组织数据',
    summary:
      '字典按 key 快速查找并保留插入顺序，集合负责去重与成员判断。掌握计数、分组、合并和安全遍历，写出接近 O(1) 的查找代码。',
    minutes: 12,
    level: '入门',
    tags: ['dict', 'set', '哈希表', 'Counter'],
    objectives: [
      '区分 dict 的查找语义与顺序语义，正确使用 get、defaultdict 与 Counter',
      '用 set 完成去重、成员判断和交并差运算，理解可哈希条件',
      '避开迭代中修改容器、key 规范化不一致等数据和内存问题',
    ],
    context: {
      scene: '日志统计接口最初用 list 保存已访问用户 ID，用户量到十万后每次请求都变慢；另一个缓存服务在遍历字典时删除过期项，随机抛出 RuntimeError。',
      why: '大部分业务逻辑都是“按某个键查找、计数、分组或去重”，选错结构会让代码从 O(1) 退化成 O(n²)。',
      where: '请求计数与限流、配置合并、按用户分组、权限集合、缓存、JSON 对象处理。',
      role: '字典和集合是哈希表在语言层的接口，负责把“找某条数据”从遍历问题变成直接定位问题。',
    },
    plain: {
      oneLiner: '字典是按 key 直接查值的索引表，集合是只记录“有没有”的签到表。',
      analogy: '字典像图书馆的索书号：管理员不会从第一本书开始找，而是按编号直接走到对应书架。',
      misconception: '以为字典“有序”就等于可以像列表一样按下标访问，或者以为两个 key 的拼写稍微不同也没关系。字典的核心是按 key 查找；key 必须先规范化，且不能拿未哈希的对象做键。',
    },
    blocks: [
      {
        type: 'p',
        text: '字典保存“键 → 值”的映射，自 Python 3.7 起保证按插入顺序迭代。查找、插入、删除平均是 O(1)，但 key 必须是可哈希对象，且相等性判断要稳定。集合是只有 key、没有 value 的哈希表，同样平均 O(1) 判断成员。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '查找、默认值与计数',
          code: `from collections import Counter, defaultdict

stock = {'apple': 12, 'pear': 4}
print(stock.get('banana', 0))      # 0：缺失时给默认值
print('apple' in stock)            # True：成员判断 O(1)

# 计数：先想到 Counter
words = ['py', 'js', 'py', 'go', 'py']
counts = Counter(words)
print(counts.most_common(2))       # [('py', 3), ('js', 1)]

# 分组：defaultdict 自动创建默认容器
orders = [
    {'user': 'ada', 'amount': 120},
    {'user': 'bob', 'amount': 80},
    {'user': 'ada', 'amount': 60},
]
by_user = defaultdict(list)
for order in orders:
    by_user[order['user']].append(order['amount'])
print(dict(by_user))               # {'ada': [120, 60], 'bob': [80]}`,
        },
      },
      {
        type: 'plain',
        focus: '字典为什么查得快？',
        text: '字典不按顺序一个个比 key。它先对 key 做哈希计算，得到一个“大概在哪个柜子”的编号，再去对应位置核对。只要哈希函数把 key 分散得好，一次查找就不需要翻整个表。',
        terms: [
          { term: '哈希表 (hash table)', meaning: '通过哈希函数定位存储位置的结构，平均查找 O(1)。' },
          { term: '可哈希 (hashable)', meaning: '对象的哈希值在其生命周期内不变；不可变类型通常可哈希，list、dict、set 不可哈希。' },
          { term: '插入顺序', meaning: '字典迭代按 key 首次插入的顺序；修改已有 key 的值不会改变位置。' },
          { term: 'defaultdict', meaning: '访问缺失 key 时自动调用工厂函数创建默认值，例如 list、int。' },
        ],
        example: '如果用户 ID 是字符串，先统一写成 user_id.strip().lower() 再作为 key，避免 "Ada" 和 "ada " 被统计成两个人。',
      },
      {
        type: 'h2',
        text: '合并、规范化与复合 key',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '合并字典与规范化 key',
          code: `defaults = {'host': '127.0.0.1', 'port': 8000, 'debug': False}
overrides = {'port': 9000}

# 合并：右边覆盖左边，返回新字典（浅合并）
config = defaults | overrides          # Python 3.9+
print(config)                          # host 127.0.0.1, port 9000, debug False
print(defaults['port'])                # 8000：原字典未变

# 嵌套配置需要逐层合并或使用专门的配置库
# key 规范化 + 复合 key
def normalize(name: str) -> str:
    return name.strip().lower()

seen = {}
for raw in ['Ada@Example.com', ' ada@example.com ', 'BOB@example.com']:
    key = normalize(raw)
    seen[key] = seen.get(key, 0) + 1

stats = {(normalize('Ada'), '2026-12'): 3}   # 元组作为复合 key
print(stats[('ada', '2026-12')])             # 3`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要在遍历字典或集合时增删元素',
        text: '`for key in cache: del cache[key]` 会抛出 `RuntimeError: dictionary changed size during iteration`。先用列表推导式收集待删 key，再统一删除；或者直接构造一个新字典。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '安全清理过期缓存',
          code: `cache = {
    'a': {'expires': 100, 'value': 1},
    'b': {'expires': 50, 'value': 2},
    'c': {'expires': 120, 'value': 3},
}

now = 80
expired = [key for key, entry in cache.items() if entry['expires'] <= now]
for key in expired:
    cache.pop(key)

# 或者直接生成新字典，语义更清晰
cache = {key: entry for key, entry in cache.items() if entry['expires'] > now}`,
        },
      },
      {
        type: 'h2',
        text: '集合：去重、成员判断与集合运算',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'set 运算与不可变集合',
          code: `required = {'read', 'write'}
granted = {'read', 'write', 'admin'}

print(granted >= required)        # True：包含所有要求
print(required - granted)         # set()：还缺哪些权限
print(granted - required)         # {'admin'}：多出来的权限
print(required & granted)         # {'read', 'write'}

print(set([1, 2, 2, 3]))          # {1, 2, 3}
print(set() )                     # 空集合；{} 是空字典

permissions = frozenset({'read', 'write'})
policy = {permissions: 'editor'}  # frozenset 可哈希，能做字典键`,
        },
      },
      {
        type: 'table',
        head: ['操作', 'list', 'dict / set', '说明'],
        rows: [
          ['判断 x 是否存在', 'O(n)', '平均 O(1)', '白名单、去重、权限检查优先用 set'],
          ['按 key 取值', '需要遍历', '平均 O(1)', '字典按语义 key 直接定位'],
          ['保持插入顺序去重', '需手写', 'dict.fromkeys(items)', '可哈希元素一行完成'],
          ['计数', '遍历 + 判断', 'Counter', '标准库已优化，支持 most_common'],
          ['不可哈希的元素', '可以', '不能直接作为 key/元素', '转成 tuple 或选唯一标识字段'],
        ],
      },
      {
        type: 'list',
        items: [
          '字典推导式 `{key: value for ...}` 适合转换结构，但不要在里面塞入多步副作用。',
          '`d.get(k, default)` 不会把缺失 key 写回字典；`defaultdict` 会创建并写入，查内存占用时要留意。',
          '超大字典不能再需要时，及时 `pop` 或改用有界缓存（例如 `functools.lru_cache(maxsize=...)`）。',
        ],
      },
    ],
    exercise: {
      question: 'base = {"host": "127.0.0.1", "port": 8000}，override = {"port": 9000}。如何得到新字典且不修改 base？结果是什么？',
      hint: '用字典合并运算符或解包。',
      answer: 'merged = base | override（或 {**base, **override}），结果是 {"host": "127.0.0.1", "port": 9000}，base 保持不变。注意这是浅合并；如果值本身是嵌套字典，嵌套对象仍然共享。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一个用户行为统计任务读取 80 万条事件，用 `if user in list_of_users` 判断新用户，跑了十几分钟；另一个缓存清理任务一边遍历字典一边删除过期 key，偶尔在线上抛出 RuntimeError，却无法稳定复现。',
      troubleshooting: [
        {
          symptom: 'RuntimeError: dictionary changed size during iteration',
          plain: '一边点名一边把队伍里的人拉走，名单长度变了，点名的人就乱了。',
          likelyCause: '在遍历字典或集合时直接删除/新增元素。',
          action: '先收集待删 key，例如 `expired = [k for k, v in cache.items() if v.expired]`，循环结束后再删除；或者用推导式生成新字典并整体替换。',
        },
        {
          symptom: '同一个用户被统计成多个 key（"Alice"、"alice "、"ALICE" 各算一次）',
          likelyCause: 'key 没有在入口规范化，不同来源的格式差异被当成不同实体。',
          action: '在入口统一规范化规则并写成函数与测试；对结构化实体用 `dataclass(frozen=True)` 或元组作复合 key，避免手工拼字符串。',
        },
        {
          symptom: '数据量变大后 CPU 飙升，接口超时',
          likelyCause: '用 list 做成员判断或计数（O(n²)），或者每次请求都完整复制一个大字典。',
          action: '成员判断和去重改用 set/dict；计数用 `Counter`；合并改成增量更新或只复制需要的层；用基准数据测量优化前后的耗时。',
        },
      ],
      checklist: [
        { text: '空集合用 set() 表示', note: '{} 是空字典；这是一个很常见但隐蔽的类型错误。' },
        { text: '从外部进入的 key 先规范化', note: '大小写、首尾空白、全角半角、路径分隔符都要有明确规则。' },
        { text: '迭代过程中不改变容器大小', note: '需要过滤时优先生成新字典，或者先收集再修改。' },
        { text: '合并默认配置时确认浅合并是否足够', note: '嵌套配置要么逐层合并，要么明确约定只替换整块。' },
      ],
      exercises: [
        {
          question: '用 Counter 统计 ["py","js","py","go","py"] 并取出出现次数最多的前两项，应怎么写？',
          hint: 'Counter(words).most_common(2)。',
          answer: 'from collections import Counter; Counter(["py","js","py","go","py"]).most_common(2) 得到 [("py", 3), ("js", 1)]。',
        },
        {
          question: ' granted = {"read","write","admin"}，required = {"read","write"}。如何判断 granted 是否覆盖 required？多出的权限是什么？',
          hint: '用集合比较和差集。',
          answer: 'granted >= required（或 required <= granted）返回 True；granted - required 得到 {"admin"}。',
        },
      ],
      references: [
        { label: '映射类型 dict', url: 'https://docs.python.org/3/library/stdtypes.html#mapping-types-dict' },
        { label: 'collections：Counter、defaultdict 等', url: 'https://docs.python.org/3/library/collections.html' },
      ],
    },
  },
]
