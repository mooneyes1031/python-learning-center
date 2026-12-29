import type { PyLabTask } from '@/types/content'

export const pack02Functions: PyLabTask[] = [
  {
    id: 'pick-products',
    packId: 'functions-flow',
    lessonSlug: 'python-control-flow',
    title: '筛选并排序商品列表',
    level: '入门',
    minutes: 6,
    prompt:
      '商品列表里每项是 {"name": str, "price": 整数元, "rating": 评分, "in_stock": bool}。写 pick_products(products, budget, min_rating=4.0)，筛出有货、价格不超过预算、评分不低于 min_rating 的商品，按“评分从高到低、价格从低到高、名称从 A 到 Z”排序，只返回名称列表。',
    requirements: [
      '只保留 in_stock 为 True、price <= budget、rating >= min_rating 的商品（边界值包含在内）。',
      '用筛选和推导式收集候选，不要一边遍历一边删除原列表元素。',
      '排序优先级：rating 降序 → price 升序 → name 升序。',
      'budget 与 min_rating 必须是数字（bool 不算），否则抛 TypeError；budget < 0 抛 ValueError。',
      '不修改传入的商品列表。',
    ],
    entry: 'pick_products',
    starter: `def pick_products(products, budget, min_rating=4.0):
    # 先做 budget / min_rating 校验
    # 用列表推导式筛选，再用带元组 key 的 sorted 排序
    pass`,
    hint:
      "列表推导式里写三个条件：product['in_stock'] is True、product['price'] <= budget、product['rating'] >= min_rating。排序 key 用 lambda：(-product['rating'], product['price'], product['name'])，取负号就能把评分变成升序。",
    solution: `def pick_products(products, budget, min_rating=4.0):
    if isinstance(budget, bool) or not isinstance(budget, (int, float)):
        raise TypeError('budget 必须是数字')
    if budget < 0:
        raise ValueError('budget 不能为负数')
    if isinstance(min_rating, bool) or not isinstance(min_rating, (int, float)):
        raise TypeError('min_rating 必须是数字')
    picked = [
        product
        for product in products
        if product['in_stock'] is True
        and product['price'] <= budget
        and product['rating'] >= min_rating
    ]
    picked.sort(key=lambda product: (-product['rating'], product['price'], product['name']))
    return [product['name'] for product in picked]`,
    explanation:
      '筛选和排序拆成两步，每一步都容易单独验证。排序 key 返回元组时，Python 按元素依次比较：先把 rating 取负变成降序，相同评分再比价格，最后用名称打破平局，结果完全确定。',
    tests: [
      {
        name: '按评分降序、价格升序、名称升序排序',
        code: `products = [
    {'name': 'B', 'price': 100, 'rating': 4.5, 'in_stock': True},
    {'name': 'A', 'price': 100, 'rating': 4.5, 'in_stock': True},
    {'name': 'C', 'price': 80, 'rating': 4.5, 'in_stock': True},
    {'name': 'D', 'price': 50, 'rating': 4.9, 'in_stock': True},
    {'name': 'E', 'price': 10, 'rating': 5.0, 'in_stock': False},
    {'name': 'F', 'price': 200, 'rating': 5.0, 'in_stock': True},
    {'name': 'G', 'price': 120, 'rating': 3.9, 'in_stock': True},
]
assert_eq(entry(products, 150), ['D', 'C', 'A', 'B'])`,
      },
      {
        name: '预算与评分的边界值包含在内',
        code: `item = {'name': 'X', 'price': 100, 'rating': 4.0, 'in_stock': True}
assert_eq(entry([item], 100, 4.0), ['X'])
assert_eq(entry([item], 99.99, 4.0), [])
assert_eq(entry([item], 100, 4.01), [])`,
      },
      {
        name: '没有符合条件或没有商品时返回空列表',
        code: `assert_eq(entry([], 10), [])
assert_eq(entry([{'name': 'Y', 'price': 5, 'rating': 5.0, 'in_stock': False}], 10), [])`,
      },
      {
        name: '非法参数抛出异常',
        code: `assert_raises(ValueError, entry, [], -1)
assert_raises(TypeError, entry, [], True)
assert_raises(TypeError, entry, [], '10')
assert_raises(TypeError, entry, [], 10, True)`,
      },
      {
        name: '不修改传入的商品列表',
        code: `products = [
    {'name': 'B', 'price': 50, 'rating': 4.2, 'in_stock': True},
    {'name': 'A', 'price': 50, 'rating': 4.8, 'in_stock': True},
]
before = [dict(item) for item in products]
assert_eq(entry(products, 100), ['A', 'B'])
assert_eq(products, before)`,
      },
    ],
  },
  {
    id: 'make-password-validator',
    packId: 'functions-flow',
    lessonSlug: 'python-functions-closures',
    title: '用闭包生成密码校验器',
    level: '入门',
    minutes: 8,
    prompt:
      '写 make_password_validator(min_length=8, require_digit=True, require_upper=False, require_lower=False)，它返回一个校验函数 check(password)。check 返回未满足的规则代码列表，空列表表示通过；每次调用 make_password_validator 得到的校验器互相独立。',
    requirements: [
      'check(password) 中 password 必须是 str，否则抛 TypeError。',
      '规则代码固定为 "too_short"、"missing_digit"、"missing_upper"、"missing_lower"，并按这个顺序追加。只返回已启用且未满足的规则。',
      '数字、大写、小写分别用 any(ch.isdigit() ...)、any(ch.isupper() ...)、any(ch.islower() ...) 判断。',
      'min_length 必须是 int（bool 不算），否则抛 TypeError；min_length < 1 抛 ValueError，在创建校验器时就报错。',
      '返回的是闭包函数，内部状态不使用可变的共享默认参数。',
    ],
    entry: 'make_password_validator',
    starter: `def make_password_validator(min_length=8, require_digit=True, require_upper=False, require_lower=False):
    # 先校验 min_length
    # 在函数内部定义 check(password) 并 return check
    pass`,
    hint:
      '在 make_password_validator 里先校验配置，再定义 def check(password): ...，最后 return check。check 直接读取外层的 min_length 和三个开关，不需要 nonlocal，因为它们只读不写。',
    solution: `def make_password_validator(min_length=8, require_digit=True, require_upper=False, require_lower=False):
    if isinstance(min_length, bool) or not isinstance(min_length, int):
        raise TypeError('min_length 必须是整数')
    if min_length < 1:
        raise ValueError('min_length 必须大于 0')

    def check(password):
        if not isinstance(password, str):
            raise TypeError('password 必须是字符串')
        errors = []
        if len(password) < min_length:
            errors.append('too_short')
        if require_digit and not any(ch.isdigit() for ch in password):
            errors.append('missing_digit')
        if require_upper and not any(ch.isupper() for ch in password):
            errors.append('missing_upper')
        if require_lower and not any(ch.islower() for ch in password):
            errors.append('missing_lower')
        return errors

    return check`,
    explanation:
      'check 函数捕获了外层调用时的配置参数，每次调用 make_password_validator 都会创建一套新的局部变量，所以不同校验器互不干扰。相比把配置存进模块级变量或使用可变默认参数，闭包让状态天然隔离，也不会出现“上一次配置串到下一次”的问题。',
    tests: [
      {
        name: '默认规则：至少 8 位且包含数字',
        code: `check = entry()
assert_eq(check('abcdefgh'), ['missing_digit'])
assert_eq(check('abc12345'), [])
assert_eq(check('a1'), ['too_short'])`,
      },
      {
        name: '同时缺少多项时按固定顺序返回',
        code: `check = entry(6, True, True, True)
assert_eq(check('abc'), ['too_short', 'missing_digit', 'missing_upper'])
assert_eq(check('!@#$'), ['too_short', 'missing_digit', 'missing_upper', 'missing_lower'])
assert_eq(check('Abcdef1'), [])
assert_eq(check('abcdef1'), ['missing_upper'])
assert_eq(check('ABCDEF1'), ['missing_lower'])`,
      },
      {
        name: '关闭部分规则后不再检查',
        code: `check = entry(4, False, False, False)
assert_eq(check('abc'), ['too_short'])
assert_eq(check('abcd'), [])`,
      },
      {
        name: '两个校验器互相独立',
        code: `short = entry(4, False)
strong = entry(10, True, require_upper=True)
assert_eq(short('abcdef'), [])
assert_eq(strong('abcdef1234'), ['missing_upper'])
assert_eq(short('abcdef12'), [])
assert_eq(strong('Abcdef1234'), [])`,
      },
      {
        name: '非字符串密码与非法配置报错',
        code: `check = entry()
assert_raises(TypeError, check, None)
assert_raises(TypeError, entry, '8')
assert_raises(TypeError, entry, True)
assert_raises(ValueError, entry, 0)`,
      },
    ],
  },
  {
    id: 'running-average',
    packId: 'functions-flow',
    lessonSlug: 'python-iterators-generators',
    title: '惰性计算累计平均值',
    level: '进阶',
    minutes: 8,
    prompt:
      '传感器会源源不断产生读数，不能等全部数据到齐再算平均。写生成器函数 running_average(values)：每读入一个数就 yield 当前的累计平均值（float）。只在实际迭代时消费 values，并且返回的生成器只能消费一次。',
    requirements: [
      'running_average 必须是生成器函数（函数体内使用 yield），调用时不执行任何循环体代码。',
      '逐个消费 values，每读入一个值就产出从开头到当前的算术平均值（float）。',
      'values 可以是任意可迭代对象（列表、生成器、迭代器）；values 为空时不产出任何值。',
      '不把输入整体转成 list，必须按需拉取，消费多少个输出就只读取多少个输入。',
    ],
    entry: 'running_average',
    starter: `def running_average(values):
    # 维护 total 与 count，每读入一个值就 yield total / count
    pass`,
    hint:
      '在 for value in values: 循环里让 count += 1、total += value，然后 yield total / count。函数里只要出现 yield，调用它返回的就是生成器对象，循环体要等到第一次 next() 才开始执行。',
    solution: `def running_average(values):
    total = 0.0
    count = 0
    for value in values:
        total += value
        count += 1
        yield total / count`,
    explanation:
      '生成器把“遍历”和“计算”合在一起：每次 next() 只推进到下一个 yield，因此输入可以是无限流或大文件。生成器对象是一次性的迭代器，第二次遍历还是同一个已耗尽的生成器，需要重新计算时要再调用一次 running_average。',
    tests: [
      {
        name: '逐步产出累计平均值',
        code: `assert_eq(list(entry([1, 2, 3, 4])), [1.0, 1.5, 2.0, 2.5])`,
      },
      {
        name: '空输入不产出任何值',
        code: `it = entry([])
assert_raises(StopIteration, next, it)
assert_eq(list(it), [])`,
      },
      {
        name: '惰性消费输入：要一个才取一个',
        code: `pulled = []

def source():
    for x in [2, 4, 6, 8]:
        pulled.append(x)
        yield x

it = entry(source())
assert_eq(next(it), 2.0)
assert_eq(pulled, [2])
assert_eq(list(it), [3.0, 4.0, 5.0])
assert_eq(pulled, [2, 4, 6, 8])`,
      },
      {
        name: '负数与小数也能正确累计',
        code: `assert_eq(list(entry([-2, 0, 5])), [-2.0, -1.0, 1.0])
assert_eq(list(entry([0.5, 1.5])), [0.5, 1.0])
assert_true(all(isinstance(x, float) for x in entry([1, 2, 3])))`,
      },
      {
        name: '返回生成器且只能消费一次',
        code: `import inspect

it = entry([10, 20])
assert_true(inspect.isgenerator(it))
assert_eq(list(it), [10.0, 15.0])
assert_eq(list(it), [])`,
      },
    ],
  },
  {
    id: 'parse-cli',
    packId: 'functions-flow',
    lessonSlug: 'python-modules-env',
    title: '解析命令行启动参数',
    level: '入门',
    minutes: 7,
    prompt:
      '项目的启动脚本常常从命令行读取配置。写 parse_cli(argv)：argv 是参数 token 列表（不含脚本名），支持 --host <值>、--port <端口> 和 --debug 三个选项，返回 {"host": ..., "port": ..., "debug": ...}。默认值为 127.0.0.1、8000、False。',
    requirements: [
      '--host 读取下一个 token 作为字符串；--port 读取下一个 token 并转成 1~65535 的整数；--debug 是开关，把 debug 设为 True。',
      '未知参数、--host 或 --port 后面缺少值、--port 不是纯数字或超出 1~65535，统一抛 ValueError。',
      '同一个选项出现多次时，以最后一次为准。',
      '解析过程不修改传入的 argv 列表。',
      '不传参数（argv 为空列表）时返回全部默认值。',
    ],
    entry: 'parse_cli',
    starter: `def parse_cli(argv):
    config = {'host': '127.0.0.1', 'port': 8000, 'debug': False}
    # 用 while 循环按索引前进：带值的选项走两步，开关走一步
    pass`,
    hint:
      "用 i 作为下标 while i < len(argv)：读到 '--host' 时先检查 i + 1 是否越界，再取 argv[i + 1] 并让 i += 2；'--port' 先用 .isdigit() 判断再 int()；'--debug' 只让 i += 1；其他 token 直接 raise ValueError。",
    solution: `def parse_cli(argv):
    config = {'host': '127.0.0.1', 'port': 8000, 'debug': False}
    index = 0
    while index < len(argv):
        token = argv[index]
        if token == '--host':
            if index + 1 >= len(argv):
                raise ValueError('--host 缺少参数值')
            config['host'] = argv[index + 1]
            index += 2
        elif token == '--port':
            if index + 1 >= len(argv):
                raise ValueError('--port 缺少参数值')
            raw = argv[index + 1]
            if not raw.isdigit():
                raise ValueError('--port 必须是数字')
            port = int(raw)
            if not 1 <= port <= 65535:
                raise ValueError('--port 超出 1~65535')
            config['port'] = port
            index += 2
        elif token == '--debug':
            config['debug'] = True
            index += 1
        else:
            raise ValueError('未知参数：' + token)
    return config`,
    explanation:
      '带值选项消耗两个 token，开关只消耗一个，所以必须自己控制下标而不能只用 for token in argv。校验失败时立刻抛 ValueError，调用方可以用 try/except 打印用法提示后退出，而配置字典只在全部解析成功后才被使用。',
    tests: [
      {
        name: '不传参数时返回默认配置',
        code: `assert_eq(entry([]), {'host': '127.0.0.1', 'port': 8000, 'debug': False})`,
      },
      {
        name: '解析全部三种选项',
        code: `argv = ['--host', '0.0.0.0', '--port', '9000', '--debug']
assert_eq(entry(argv), {'host': '0.0.0.0', 'port': 9000, 'debug': True})
assert_eq(argv, ['--host', '0.0.0.0', '--port', '9000', '--debug'])`,
      },
      {
        name: '重复选项以最后一次为准',
        code: `assert_eq(entry(['--port', '5000', '--port', '6000', '--host', 'a', '--host', 'b']), {'host': 'b', 'port': 6000, 'debug': False})`,
      },
      {
        name: '未知参数与缺少值报错',
        code: `assert_raises(ValueError, entry, ['--workers', '4'])
assert_raises(ValueError, entry, ['--port'])
assert_raises(ValueError, entry, ['--host'])`,
      },
      {
        name: '端口必须是 1 到 65535 的数字',
        code: `assert_raises(ValueError, entry, ['--port', 'abc'])
assert_raises(ValueError, entry, ['--port', '0'])
assert_raises(ValueError, entry, ['--port', '70000'])
assert_raises(ValueError, entry, ['--port', '-1'])`,
      },
    ],
  },
]
