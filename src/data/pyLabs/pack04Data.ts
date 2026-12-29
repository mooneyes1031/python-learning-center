import type { PyLabTask } from '@/types/content'

export const pack04Data: PyLabTask[] = [
  {
    id: 'safe-join',
    packId: 'data-persistence',
    lessonSlug: 'python-files-paths',
    title: '阻止路径穿越的安全拼接',
    level: '入门',
    minutes: 6,
    prompt:
      '用户上传文件时，接口会把文件名拼到上传目录后面。写 safe_join(base_dir, *parts)：base_dir 是服务端可信的绝对目录，每个 part 只允许是 base_dir 下的相对路径片段；part 中任何绝对路径、.. 穿越或反斜杠都要拒绝并抛 ValueError，返回规范化后的 POSIX 路径字符串。',
    requirements: [
      'base_dir 必须是以 / 开头的 str，否则抛 ValueError。',
      '每个 part 必须是非空 str，否则抛 ValueError；片段里出现反斜杠（chr(92)）也抛 ValueError。',
      'part 是绝对路径（以 / 开头）或路径中出现 .. 片段时抛 ValueError（包括 a/../b 这种最终没逃出去的写法）。',
      '允许 . 片段、重复斜杠和结尾斜杠，返回值用 PurePosixPath 规范化，不访问真实文件系统。',
      '没有 part 时返回规范化后的 base_dir。',
    ],
    entry: 'safe_join',
    starter: `from pathlib import PurePosixPath


def safe_join(base_dir, *parts):
    # 校验 base_dir
    # 逐个校验 part，再用 PurePosixPath 的 / 拼接
    pass`,
    hint:
      "用 PurePosixPath 而不是依赖当前操作系统的 Path：piece = PurePosixPath(part)，piece.is_absolute() 判断绝对路径，'..' in piece.parts 判断穿越。拼接用 base / piece，最后 str(candidate) 即可规范化重复斜杠和 .。反斜杠用 chr(92) in part 判断，避免转义干扰。",
    solution: `from pathlib import PurePosixPath


def safe_join(base_dir, *parts):
    if not isinstance(base_dir, str) or not base_dir.startswith('/'):
        raise ValueError('base_dir 必须是以 / 开头的绝对路径')
    candidate = PurePosixPath(base_dir)
    for part in parts:
        if not isinstance(part, str) or part == '':
            raise ValueError('路径片段必须是非空字符串')
        if chr(92) in part:
            raise ValueError('路径片段不能包含反斜杠')
        piece = PurePosixPath(part)
        if piece.is_absolute() or '..' in piece.parts:
            raise ValueError('路径片段不能是绝对路径或包含 ..')
        candidate = candidate / piece
    return str(candidate)`,
    explanation:
      '路径穿越的本质是“用户输入改变了目标目录的层级”。只在字符串层面删掉 .. 很容易被 a/../b、重复斜杠或反斜杠绕过，所以要用 PurePosixPath 把路径解析成一个个片段再判断。纯路径对象不接触磁盘，因此在浏览器和任何系统上行为一致。',
    tests: [
      {
        name: '拼接多层相对路径并规范化斜杠',
        code: `assert_eq(entry('/srv/data', 'reports', '2026.csv'), '/srv/data/reports/2026.csv')
assert_eq(entry('/srv/data/', 'reports//daily/', 'a.csv'), '/srv/data/reports/daily/a.csv')
assert_eq(entry('/srv/data'), '/srv/data')
assert_eq(entry('/srv//data/'), '/srv/data')
assert_eq(entry('/srv/./data'), '/srv/data')`,
      },
      {
        name: '允许 . 片段',
        code: `assert_eq(entry('/srv/data', '.', 'a.txt'), '/srv/data/a.txt')
assert_eq(entry('/srv/data', 'a', '.', 'b.txt'), '/srv/data/a/b.txt')`,
      },
      {
        name: '拒绝 .. 路径穿越',
        code: `assert_raises(ValueError, entry, '/srv/data', '../secret.txt')
assert_raises(ValueError, entry, '/srv/data', 'reports/../../etc/passwd')
assert_raises(ValueError, entry, '/srv/data', '..')
assert_raises(ValueError, entry, '/srv/data', 'reports', '..', 'x')`,
      },
      {
        name: '拒绝绝对片段与反斜杠',
        code: `assert_raises(ValueError, entry, '/srv/data', '/etc/passwd')
assert_raises(ValueError, entry, '/srv/data', 'a' + chr(92) + 'b')
assert_raises(ValueError, entry, '/srv/data', chr(92) + 'server')`,
      },
      {
        name: '校验 base_dir 与空片段',
        code: `assert_raises(ValueError, entry, 'relative/base', 'a.txt')
assert_raises(ValueError, entry, '', 'a.txt')
assert_raises(ValueError, entry, None, 'a.txt')
assert_raises(ValueError, entry, 123, 'a.txt')
assert_raises(ValueError, entry, '/srv/data', '')
assert_raises(ValueError, entry, '/srv/data', None)`,
      },
    ],
  },
  {
    id: 'apply-transfer',
    packId: 'data-persistence',
    lessonSlug: 'python-sql-sqlite',
    title: '用事务完成原子转账',
    level: '进阶',
    minutes: 10,
    prompt:
      '账户表 accounts(id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0)) 存在 sqlite3 连接里。写 apply_transfer(conn, from_id, to_id, amount_cents)：把 amount_cents 从 from_id 转到 to_id，任何一步失败都不能只扣一方；SQL 必须使用参数占位符，不能拼接字符串。',
    requirements: [
      'amount_cents 必须是 int（bool 不算），否则抛 TypeError。',
      'amount_cents <= 0 返回 {"ok": False, "error": "invalid_amount"}；from_id == to_id 返回 {"ok": False, "error": "same_account"}。这两种情况不改变任何余额。',
      'from_id 或 to_id 查不到账户时返回 {"ok": False, "error": "account_not_found"}；余额不足时返回 {"ok": False, "error": "insufficient_funds"}，余额都不能变化。',
      'id 直接用参数占位符传入（字符串 id 查不到账户即可，绝不能拼进 SQL 文本）。',
      '成功时余额一减一增并提交，返回 {"ok": True, "from_balance": 新余额, "to_balance": 新余额}；无论成功失败，函数返回时都不能留下未提交的事务。',
    ],
    entry: 'apply_transfer',
    starter: `def apply_transfer(conn, from_id, to_id, amount_cents):
    # 先校验 amount_cents 与同账户转账
    # 开启事务 → 查询双方余额 → 校验 → 两条 UPDATE → commit
    # 任何失败都要 rollback 后返回错误字典
    pass`,
    hint:
      "用 conn.execute('BEGIN IMMEDIATE') 显式开启事务，查询用 WHERE id = ? 加元组参数。查不到或余额不足时先 conn.rollback() 再 return 错误字典。更新语句可以直接 SET balance = balance - ? / + ?，最后 conn.commit()，并用 try/except 在意外错误时 rollback 后重新抛出。",
    solution: `def apply_transfer(conn, from_id, to_id, amount_cents):
    if isinstance(amount_cents, bool) or not isinstance(amount_cents, int):
        raise TypeError('amount_cents 必须是整数')
    if amount_cents <= 0:
        return {'ok': False, 'error': 'invalid_amount'}
    if from_id == to_id:
        return {'ok': False, 'error': 'same_account'}
    try:
        conn.execute('BEGIN IMMEDIATE')
        source = conn.execute('SELECT balance FROM accounts WHERE id = ?', (from_id,)).fetchone()
        target = conn.execute('SELECT balance FROM accounts WHERE id = ?', (to_id,)).fetchone()
        if source is None or target is None:
            conn.rollback()
            return {'ok': False, 'error': 'account_not_found'}
        if source[0] < amount_cents:
            conn.rollback()
            return {'ok': False, 'error': 'insufficient_funds'}
        conn.execute(
            'UPDATE accounts SET balance = balance - ? WHERE id = ?',
            (amount_cents, from_id),
        )
        conn.execute(
            'UPDATE accounts SET balance = balance + ? WHERE id = ?',
            (amount_cents, to_id),
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    return {
        'ok': True,
        'from_balance': source[0] - amount_cents,
        'to_balance': target[0] + amount_cents,
    }`,
    explanation:
      '转账是典型的“要么全做、要么全不做”。把扣款和入账放进同一个事务，并在修改前完成所有校验：校验失败就 rollback，成功才 commit。SQL 里的 ? 占位符让数据库把参数当值而不是代码，字符串里即使带引号或 OR 1=1 也只会被当作普通 id 去查找。',
    tests: [
      {
        name: '成功转账更新两边余额并提交事务',
        code: `import sqlite3


def build():
    db = sqlite3.connect(':memory:')
    db.execute('CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0))')
    db.executemany('INSERT INTO accounts (id, balance) VALUES (?, ?)', [(1, 10000), (2, 5000), (3, 300)])
    db.commit()
    return db


conn = build()
assert_eq(entry(conn, 1, 2, 2500), {'ok': True, 'from_balance': 7500, 'to_balance': 7500})
assert_eq(conn.execute('SELECT balance FROM accounts WHERE id = 1').fetchone()[0], 7500)
assert_eq(conn.execute('SELECT balance FROM accounts WHERE id = 2').fetchone()[0], 7500)
assert_eq(conn.in_transaction, False)`,
      },
      {
        name: '余额不足时回滚，双方余额保持不变',
        code: `import sqlite3

conn = sqlite3.connect(':memory:')
conn.execute('CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0))')
conn.executemany('INSERT INTO accounts (id, balance) VALUES (?, ?)', [(1, 10000), (2, 5000), (3, 300)])
conn.commit()
assert_eq(entry(conn, 3, 1, 301), {'ok': False, 'error': 'insufficient_funds'})
assert_eq(conn.execute('SELECT balance FROM accounts WHERE id = 3').fetchone()[0], 300)
assert_eq(conn.execute('SELECT balance FROM accounts WHERE id = 1').fetchone()[0], 10000)
assert_eq(conn.in_transaction, False)`,
      },
      {
        name: '账户不存在与同账户转账被拒绝',
        code: `import sqlite3

conn = sqlite3.connect(':memory:')
conn.execute('CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0))')
conn.executemany('INSERT INTO accounts (id, balance) VALUES (?, ?)', [(1, 10000), (2, 5000), (3, 300)])
conn.commit()
assert_eq(entry(conn, 99, 1, 100), {'ok': False, 'error': 'account_not_found'})
assert_eq(entry(conn, 1, 99, 100), {'ok': False, 'error': 'account_not_found'})
assert_eq(entry(conn, 1, 1, 100), {'ok': False, 'error': 'same_account'})
assert_eq(conn.execute('SELECT balance FROM accounts WHERE id = 1').fetchone()[0], 10000)
assert_eq(conn.in_transaction, False)`,
      },
      {
        name: '非法金额返回错误码，类型错误抛 TypeError',
        code: `import sqlite3

conn = sqlite3.connect(':memory:')
conn.execute('CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0))')
conn.executemany('INSERT INTO accounts (id, balance) VALUES (?, ?)', [(1, 10000), (2, 5000), (3, 300)])
conn.commit()
assert_eq(entry(conn, 1, 2, 0), {'ok': False, 'error': 'invalid_amount'})
assert_eq(entry(conn, 1, 2, -50), {'ok': False, 'error': 'invalid_amount'})
assert_raises(TypeError, entry, conn, 1, 2, '100')
assert_raises(TypeError, entry, conn, 1, 2, True)
assert_eq(conn.execute('SELECT balance FROM accounts WHERE id = 1').fetchone()[0], 10000)
assert_eq(conn.in_transaction, False)`,
      },
      {
        name: '参数化查询抵御 SQL 注入',
        code: `import sqlite3

conn = sqlite3.connect(':memory:')
conn.execute('CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0))')
conn.executemany('INSERT INTO accounts (id, balance) VALUES (?, ?)', [(1, 10000), (2, 5000), (3, 300)])
conn.commit()
assert_eq(entry(conn, '1 OR 1=1', 2, 100), {'ok': False, 'error': 'account_not_found'})
assert_eq(entry(conn, "1'; DROP TABLE accounts; --", 2, 100), {'ok': False, 'error': 'account_not_found'})
assert_eq(conn.execute('SELECT COUNT(*) FROM accounts').fetchone()[0], 3)
assert_eq(conn.in_transaction, False)`,
      },
    ],
  },
  {
    id: 'aggregate-sales',
    packId: 'data-persistence',
    lessonSlug: 'python-data-pipeline',
    title: '清洗并聚合销售流水',
    level: '进阶',
    minutes: 10,
    prompt:
      '销售流水是一行行原始文本："日期, 地区, 商品编码, 数量, 单价"。其中混有空白行、缺列、数量非法、单价非数字或负数等问题。写 aggregate_sales(rows)：清洗合法行，用 Decimal 精确计算每个地区的销售额（保留两位小数的字符串），并记录被拒绝的行号。',
    requirements: [
      'rows 是任意可迭代对象，元素按 1 起始编号。空白行（strip 后为空）静默跳过；非 str 元素记为拒绝行。',
      '合法行必须恰好 5 列；每列 strip 后，日期、地区、商品编码都不能为空。',
      '数量必须是纯数字字符串且大于 0；单价必须能被 Decimal 解析、是有限数（拒绝 NaN / Infinity）且 >= 0。',
      '不满足的行（包括数量或金额无法解析、超出 Decimal 运算范围）把行号加入 rejected，不中断处理。',
      '返回 {"by_region": {地区: 销售额字符串}, "rejected": [行号...], "orders": 合法行数}；金额用 Decimal 累加，最终用 "{:.2f}" 格式化，by_region 保留地区首次出现的顺序。',
    ],
    entry: 'aggregate_sales',
    starter: `from decimal import Decimal, InvalidOperation


def aggregate_sales(rows):
    # 用 enumerate(rows, start=1) 拿到行号
    # 逐行解析字段、校验，把合法金额累加到 by_region
    pass`,
    hint:
      "每条规则不满足时执行 rejected.append(line_no) 然后 continue。数量先判 isdigit()，再用 try/except ValueError 包住 int()，挡住上标数字和超长数字；单价解析写成 try: price = Decimal(price_text) except InvalidOperation: 拒绝，再检查 price.is_finite() and price >= 0。累加时把 price * quantity 与 by_region.get(region, Decimal('0')) + revenue 包进 try/except ArithmeticError，最后统一格式化为 f'{total:.2f}'。",
    solution: `from decimal import Decimal, InvalidOperation


def aggregate_sales(rows):
    by_region = {}
    rejected = []
    orders = 0
    for line_no, raw in enumerate(rows, start=1):
        if not isinstance(raw, str):
            rejected.append(line_no)
            continue
        if not raw.strip():
            continue
        fields = [field.strip() for field in raw.split(',')]
        if len(fields) != 5:
            rejected.append(line_no)
            continue
        date_text, region, sku, qty_text, price_text = fields
        if not date_text or not region or not sku:
            rejected.append(line_no)
            continue
        if not qty_text.isdigit():
            rejected.append(line_no)
            continue
        try:
            quantity = int(qty_text)
        except ValueError:
            # 例如 Unicode 上标数字 '²' 的 isdigit() 为 True，但 int() 无法解析。
            rejected.append(line_no)
            continue
        if quantity <= 0:
            rejected.append(line_no)
            continue
        try:
            price = Decimal(price_text)
        except InvalidOperation:
            rejected.append(line_no)
            continue
        if not price.is_finite() or price < 0:
            rejected.append(line_no)
            continue
        try:
            revenue = price * quantity
            total = by_region.get(region, Decimal('0')) + revenue
        except ArithmeticError:
            rejected.append(line_no)
            continue
        if not total.is_finite():
            rejected.append(line_no)
            continue
        by_region[region] = total
        orders += 1
    return {
        'by_region': {region: f'{total:.2f}' for region, total in by_region.items()},
        'rejected': rejected,
        'orders': orders,
    }`,
    explanation:
      '批处理管道的第一原则是“坏数据不拖垮整批”：逐行校验、记录行号、继续处理下一行。金额用 Decimal 而不是 float，因为 0.1 + 0.2 在二进制浮点里不等于 0.3，而财务汇总必须精确。先构建 Decimal 再检查 is_finite()，可以把 NaN 和 Infinity 挡在累加之外。isdigit() 并不保证 int() 一定成功，Decimal 超大指数相乘也可能溢出，把这些解析与运算异常同样记为拒绝行，坏数据才不会打断整批。',
    tests: [
      {
        name: '清洗合法行并按地区聚合，金额精确保留两位小数',
        code: `rows = [
    '2026-01-02, north, A-1, 3, 19.50',
    '2026-01-03, north, B-2, 1, 0.10',
    '2026-01-04, south, A-1, 2, 0.10',
]
result = entry(rows)
assert_eq(result['by_region'], {'north': '58.60', 'south': '0.20'})
assert_eq(list(result['by_region']), ['north', 'south'])
assert_eq(result['orders'], 3)
assert_eq(result['rejected'], [])`,
      },
      {
        name: '空白行跳过，坏行按 1 起始行号记录且不中断',
        code: `rows = [
    '2026-01-02, north, A-1, 3, 19.50',
    '   ',
    '2026-01-03, north, A-1, 0, 9.90',
    '2026-01-04, north, A-1, 2, 9.90',
    '2026-01-03, north, A-1, 2, 9.90, extra',
    ', north, A-1, 1, 2.00',
    '2026-01-04, south, B-1, 2, abc',
    '2026-01-04, south, B-1, 2, -1.00',
    '2026-01-05, east, C-1, 1, NaN',
    '2026-01-05, east, C-1, 1, Infinity',
    '2026-01-05, east, C-1, 1, -Infinity',
]
result = entry(rows)
assert_eq(result['orders'], 2)
assert_eq(result['rejected'], [3, 5, 6, 7, 8, 9, 10, 11])
assert_eq(result['by_region'], {'north': '78.30'})`,
      },
      {
        name: '缺列、非字符串行被拒绝，字段首尾空白被清理，单价可为 0',
        code: `rows = [
    '2026-01-01, west',
    '2026-01-01, west, W-1, 2, 3.00',
    None,
    42,
    ' 2026-01-02 , west , W-2 , 1 , 0 ',
]
result = entry(rows)
assert_eq(result['orders'], 2)
assert_eq(result['rejected'], [1, 3, 4])
assert_eq(result['by_region'], {'west': '6.00'})`,
      },
      {
        name: '数量必须是纯数字且大于 0，解析与运算异常按坏行拒绝',
        code: `rows = [
    '2026-01-01, west, W-1, -1, 3.00',
    '2026-01-01, west, W-1, 1.5, 3.00',
    '2026-01-01, west, W-1, two, 3.00',
    '2026-01-01, west, W-1, +2, 3.00',
    '2026-01-01, west, W-1, ², 3.00',
    '2026-01-01, west, W-1, ' + '9' * 5000 + ', 3.00',
    '2026-01-01, west, W-1, 10, 1e999999',
    '2026-01-01, west, W-1, 2, 3.00',
]
result = entry(rows)
assert_eq(result['orders'], 1)
assert_eq(result['rejected'], [1, 2, 3, 4, 5, 6, 7])`,
      },
      {
        name: '空输入与生成器输入',
        code: `assert_eq(entry([]), {'by_region': {}, 'rejected': [], 'orders': 0})
stream = (line for line in ['2026-01-01, west, W-1, 2, 1.10', '2026-01-01, east, E-1, 3, 0.10'])
result = entry(stream)
assert_eq(result['by_region'], {'west': '2.20', 'east': '0.30'})
assert_eq(result['orders'], 2)`,
      },
    ],
  },
]
