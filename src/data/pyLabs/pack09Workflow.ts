import type { PyLabTask } from '@/types/content'

export const pack09Workflow: PyLabTask[] = [
  {
    id: 'latest-entry-per-account',
    packId: 'sql-workflow',
    lessonSlug: 'python-sql-window-cte',
    title: '用窗口函数取每个账户最新一条流水',
    level: '进阶',
    minutes: 7,
    prompt:
      '写 latest_entry_per_account(rows)：把流水记录装入内存 sqlite3，用窗口函数为每个账户按 created_at 降序、id 降序编号，返回每个账户最新的一条记录（按 account_id 升序）。结果里的每项是只含 account_id、id、amount_cents、created_at 的字典，不要修改输入列表或字典。',
    requirements: [
      'rows 是字典列表，每项包含 id（整数主键）、account_id（字符串）、amount_cents（整数）与 created_at（ISO 时间字符串）；空列表返回空列表。',
      '必须在 SQL 中使用窗口函数（例如 ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY created_at DESC, id DESC)）选出每个账户的最新一条，不能只靠 Python 排序或 max 取巧。',
      'created_at 相同时用更大的 id 作为“更新”的 tie-breaker；返回顺序按 account_id 升序。',
      '返回新列表与新字典，每项只包含 account_id、id、amount_cents、created_at 四个键；不得修改输入。',
      '输入中出现重复 id 时让 sqlite3 的主键约束报错（可抛 sqlite3.IntegrityError 或 ValueError），不要静默覆盖。',
    ],
    entry: 'latest_entry_per_account',
    starter: `def latest_entry_per_account(rows):
    # 建内存数据库、写入 rows、用窗口函数查询并返回结果
    pass`,
    hint:
      '用 sqlite3.connect(":memory:") 建表 entries(id INTEGER PRIMARY KEY, account_id TEXT, amount_cents INTEGER, created_at TEXT)，executemany 写入后用 WITH ranked AS (...) 包住窗口函数，外层 WHERE rn = 1 ORDER BY account_id。记得在 finally 中关闭连接，并把查询结果映射成字典。',
    solution: `import sqlite3


def latest_entry_per_account(rows):
    conn = sqlite3.connect(':memory:')
    try:
        conn.execute(
            'CREATE TABLE entries ('
            'id INTEGER PRIMARY KEY, '
            'account_id TEXT NOT NULL, '
            'amount_cents INTEGER NOT NULL, '
            'created_at TEXT NOT NULL)'
        )
        data = [
            (row['id'], row['account_id'], row['amount_cents'], row['created_at'])
            for row in rows
        ]
        conn.executemany(
            'INSERT INTO entries (id, account_id, amount_cents, created_at) VALUES (?, ?, ?, ?)',
            data,
        )
        records = conn.execute(
            '''
            WITH ranked AS (
                SELECT id, account_id, amount_cents, created_at,
                       ROW_NUMBER() OVER (
                           PARTITION BY account_id
                           ORDER BY created_at DESC, id DESC
                       ) AS rn
                FROM entries
            )
            SELECT account_id, id, amount_cents, created_at
            FROM ranked
            WHERE rn = 1
            ORDER BY account_id
            '''
        ).fetchall()
        return [
            {
                'account_id': row[0],
                'id': row[1],
                'amount_cents': row[2],
                'created_at': row[3],
            }
            for row in records
        ]
    finally:
        conn.close()`,
    explanation:
      '窗口函数保留每一行明细，同时按 PARTITION BY account_id 分区、按 created_at DESC, id DESC 排序编号；外层只保留 rn = 1 就得到每组最新一条。补充 id DESC 是为了让同一秒写入的流水也有稳定顺序，避免并列时结果漂移。sqlite3 是 Python 标准库，浏览器 Pyodide 同样内置。',
    tests: [
      {
        name: '每个账户只保留最新一条，并按 account_id 排序',
        code: `rows = [
    {'id': 1, 'account_id': 'b', 'amount_cents': 100, 'created_at': '2026-01-01T10:00:00Z'},
    {'id': 2, 'account_id': 'a', 'amount_cents': 300, 'created_at': '2026-01-02T09:00:00Z'},
    {'id': 3, 'account_id': 'b', 'amount_cents': 500, 'created_at': '2026-01-03T08:00:00Z'},
    {'id': 4, 'account_id': 'a', 'amount_cents': 700, 'created_at': '2026-01-01T12:00:00Z'},
]
result = entry(rows)
assert_eq([r['account_id'] for r in result], ['a', 'b'])
assert_eq([r['id'] for r in result], [2, 3])
assert_eq(result[0], {'account_id': 'a', 'id': 2, 'amount_cents': 300, 'created_at': '2026-01-02T09:00:00Z'})`,
      },
      {
        name: '同一时间用更大 id 作为 tie-breaker，输入保持原样',
        code: `rows = [
    {'id': 9, 'account_id': 'x', 'amount_cents': 100, 'created_at': '2026-02-01T00:00:00Z'},
    {'id': 4, 'account_id': 'x', 'amount_cents': 400, 'created_at': '2026-02-01T00:00:00Z'},
]
snapshot = [dict(row) for row in rows]
result = entry(rows)
assert_eq([r['id'] for r in result], [9])
assert_eq(rows, snapshot)
assert_eq(sorted(result[0].keys()), ['account_id', 'amount_cents', 'created_at', 'id'])`,
      },
      {
        name: '空输入返回空列表，重复主键不会静默通过',
        code: `assert_eq(entry([]), [])
duplicated = [
    {'id': 1, 'account_id': 'a', 'amount_cents': 10, 'created_at': '2026-01-01T00:00:00Z'},
    {'id': 1, 'account_id': 'b', 'amount_cents': 20, 'created_at': '2026-01-02T00:00:00Z'},
]
try:
    entry(duplicated)
except Exception as exc:
    assert_true(type(exc).__name__ in ('IntegrityError', 'ValueError'))
else:
    raise AssertionError('重复 id 应该报错')`,
      },
    ],
  },
  {
    id: 'build-index-columns',
    packId: 'sql-workflow',
    lessonSlug: 'python-sql-modeling-indexes',
    title: '按最左前缀原则组装复合索引列',
    level: '进阶',
    minutes: 6,
    prompt:
      '写 build_index_columns(equalities, ranges, sorts)：根据等值过滤列、范围过滤列与排序键，返回一个去重后的复合索引列顺序列表。等值列在最前，范围列其次，排序列最后；已被前面用过的列不重复出现。排序键是 (column, "ASC"|"DESC") 二元组列表，方向只接受大写 ASC 或 DESC。',
    requirements: [
      'equalities 与 ranges 是字符串列名序列，sorts 是 (column, direction) 二元组序列；参数缺失或不合法时抛 ValueError。',
      '列名必须是非空字符串，且不能带首尾空白（例如 " name" 或 "name " 都非法）。',
      '结果顺序固定为：等值列按输入顺序 → 范围列按输入顺序 → 排序列按输入顺序；同一列多次出现只保留第一次。',
      '排序方向只能是 "ASC" 或 "DESC"，小写、缺失或非法方向抛 ValueError；排序项必须是长度为 2 的 tuple 或 list。',
      '函数不修改任何输入序列。',
    ],
    entry: 'build_index_columns',
    starter: `def build_index_columns(equalities, ranges, sorts):
    # 先校验列名与排序方向，再按等值 → 范围 → 排序去重拼接
    return list(equalities) + list(ranges)`,
    hint:
      '写一个内部校验函数 clean_column(col)，检查 isinstance(col, str) 且 col.strip() 非空且 col == col.strip()。依次遍历 equalities、ranges、sorts，用一个 result 列表保存，若列不在 result 中再 append。处理 sorts 时先检查 item 是 tuple 或 list 且长度 2，再检查方向 in ("ASC", "DESC")。',
    solution: `def build_index_columns(equalities, ranges, sorts):
    def clean_column(value):
        if not isinstance(value, str) or not value.strip() or value != value.strip():
            raise ValueError('column must be a non-empty string without outer spaces')
        return value

    if not isinstance(equalities, (list, tuple)) or not isinstance(ranges, (list, tuple)) or not isinstance(sorts, (list, tuple)):
        raise ValueError('column collections must be lists or tuples')

    result = []
    for column in equalities:
        name = clean_column(column)
        if name not in result:
            result.append(name)
    for column in ranges:
        name = clean_column(column)
        if name not in result:
            result.append(name)
    for item in sorts:
        if not isinstance(item, (tuple, list)) or len(item) != 2:
            raise ValueError('each sort entry must be a (column, direction) pair')
        name = clean_column(item[0])
        direction = item[1]
        if direction not in ('ASC', 'DESC'):
            raise ValueError('sort direction must be ASC or DESC')
        if name not in result:
            result.append(name)
    return result`,
    explanation:
      '复合索引像多级目录：数据库先按第一列定位，再在相同前缀内按第二列排序。等值条件把范围缩到最窄，适合放最前；范围列放中间；ORDER BY 的排序列放最后，才能直接利用索引顺序省掉临时排序。去重可以避免同一列在索引里重复出现。',
    tests: [
      {
        name: '等值列在前，其次范围列，最后排序列',
        code: `result = entry(['owner_id', 'status'], ['created_at'], [('created_at', 'DESC'), ('id', 'DESC')])
assert_eq(result, ['owner_id', 'status', 'created_at', 'id'])`,
      },
      {
        name: '重复列只保留第一次出现的位置',
        code: `result = entry(['account_id'], ['account_id', 'id'], [('id', 'DESC'), ('created_at', 'DESC')])
assert_eq(result, ['account_id', 'id', 'created_at'])
assert_eq(entry([], [], []), [])`,
      },
      {
        name: '不修改传入的列表',
        code: `equalities = ['owner_id']
ranges = ['created_at']
sorts = [('id', 'DESC')]
snapshot = (list(equalities), list(ranges), list(sorts))
entry(equalities, ranges, sorts)
assert_eq((equalities, ranges, sorts), snapshot)`,
      },
      {
        name: '非法列名、排序方向与排序项抛 ValueError',
        code: `assert_raises(ValueError, entry, [''], [], [])
assert_raises(ValueError, entry, [' name'], [], [])
assert_raises(ValueError, entry, [], [], [('id', 'desc')])
assert_raises(ValueError, entry, [], [], [('id',)])
assert_raises(ValueError, entry, [], [], ['id'])
assert_raises(ValueError, entry, None, [], [])`,
      },
    ],
  },
  {
    id: 'atomic-debit',
    packId: 'sql-workflow',
    lessonSlug: 'python-sqlalchemy-orm',
    title: '模拟条件更新：原子扣款与事务回滚',
    level: '进阶',
    minutes: 6,
    prompt:
      '写 atomic_debit(balances, owner_id, account_id, amount_cents)：模拟 SQLAlchemy 服务层的条件 UPDATE + 事务边界。balances 是 {account_id: {"owner_id": str, "balance_cents": int}} 的字典。成功时返回 ("ok", 新余额字典)，余额不足返回 ("insufficient_funds", 新余额字典)，账户不存在或不属于 owner_id 返回 ("not_found", 新余额字典)。任何失败都不能改动余额，也不能修改传入的 balances。',
    requirements: [
      'amount_cents 必须是 int（bool 不算）且 > 0，否则抛 ValueError；校验在任何状态变更前完成。',
      '返回的新余额字典必须是深拷贝：调用方可以修改结果而不影响 balances；失败时返回的副本与原始内容相同。',
      '账户不存在与 owner 不匹配都返回 "not_found"，不要区分二者，避免向调用方泄露资源是否存在。',
      '余额不足返回 "insufficient_funds"；成功返回 "ok" 并只扣减目标账户的 balance_cents，其他账户保持不变。',
      '不得原地修改传入的 balances 或其内层字典。',
    ],
    entry: 'atomic_debit',
    starter: `def atomic_debit(balances, owner_id, account_id, amount_cents):
    # 先校验金额，再复制状态并做条件检查
    return 'ok', balances`,
    hint:
      '用 copy.deepcopy(balances) 得到副本 updated。先校验 amount_cents：isinstance(amount_cents, bool) or not isinstance(amount_cents, int) or amount_cents <= 0 时抛 ValueError。然后 account = updated.get(account_id)；若 account 为 None 或 account.get("owner_id") != owner_id 返回 ("not_found", updated)。再比较余额，最后扣减。',
    solution: `import copy


def atomic_debit(balances, owner_id, account_id, amount_cents):
    if isinstance(amount_cents, bool) or not isinstance(amount_cents, int) or amount_cents <= 0:
        raise ValueError('amount_cents must be a positive integer')

    updated = copy.deepcopy(balances)
    account = updated.get(account_id)
    if account is None or account.get('owner_id') != owner_id:
        return 'not_found', updated
    if account.get('balance_cents', 0) < amount_cents:
        return 'insufficient_funds', updated

    account['balance_cents'] -= amount_cents
    return 'ok', updated`,
    explanation:
      '把“余额是否足够”写进数据库的条件 UPDATE 里，由数据库原子判断影响行数，再检查 0 行时区分不存在/余额不足，可以避免 Python 里先查后改的并发超扣。这里用深拷贝模拟事务隔离：只有全部检查通过才产生新状态，失败时返回的副本不变，原状态始终不被污染。真实服务里还应把账户查询、扣款与写分录放在同一个事务，并用 owner_id 条件访问范围。',
    tests: [
      {
        name: '余额足够时扣款成功，原状态不被修改',
        code: `balances = {
    1: {'owner_id': 'alice', 'balance_cents': 1000},
    2: {'owner_id': 'alice', 'balance_cents': 500},
}
status, updated = entry(balances, 'alice', 1, 300)
assert_eq(status, 'ok')
assert_eq(updated[1]['balance_cents'], 700)
assert_eq(updated[2]['balance_cents'], 500)
assert_eq(balances[1]['balance_cents'], 1000)
updated[1]['balance_cents'] = 0
assert_eq(balances[1]['balance_cents'], 1000)`,
      },
      {
        name: '余额不足保持不变',
        code: `balances = {1: {'owner_id': 'alice', 'balance_cents': 200}}
status, updated = entry(balances, 'alice', 1, 500)
assert_eq(status, 'insufficient_funds')
assert_eq(updated, balances)
assert_true(updated is not balances)`,
      },
      {
        name: '账户不存在或 owner 不匹配都返回 not_found',
        code: `balances = {1: {'owner_id': 'alice', 'balance_cents': 1000}}
status, updated = entry(balances, 'bob', 1, 100)
assert_eq(status, 'not_found')
assert_eq(updated, balances)
status, updated = entry(balances, 'alice', 99, 100)
assert_eq(status, 'not_found')
assert_eq(updated, balances)`,
      },
      {
        name: '非法金额抛 ValueError 且不产生副作用',
        code: `balances = {1: {'owner_id': 'alice', 'balance_cents': 1000}}
for bad in (0, -100, True, 12.5, '100'):
    assert_raises(ValueError, entry, balances, 'alice', 1, bad)
assert_eq(balances[1]['balance_cents'], 1000)`,
      },
    ],
  },
  {
    id: 'order-alembic-revisions',
    packId: 'sql-workflow',
    lessonSlug: 'python-postgres-alembic',
    title: '校验并排序 Alembic 迁移链',
    level: '实战',
    minutes: 8,
    prompt:
      '写 order_migrations(revisions)：接收 Alembic 风格的迁移列表，每项是 {"revision": str, "down_revision": str | None}。校验它构成一条从根（down_revision 为 None）到唯一 head 的单链，返回按执行顺序排列的 revision 列表。重复 revision、缺少父节点、多个根、分叉、循环、断链或空 revision 字符串都要抛 ValueError；空列表返回空列表。',
    requirements: [
      'revisions 必须是 list，每项必须是 dict 且包含非空字符串 revision 与 down_revision（str 或 None），否则抛 ValueError。',
      'revision 不能重复；每个非 None 的 down_revision 必须存在于 revisions 中。',
      '必须恰好有一个根（down_revision 为 None），且每个节点最多只有一个子节点（不能分叉）；不允许出现无法从根到达的节点。',
      '返回从根到 head 的 revision 顺序列表；输入顺序可以任意，函数不修改输入。',
      '空列表返回 []；循环或无根同样按非法迁移链抛 ValueError。',
    ],
    entry: 'order_migrations',
    starter: `def order_migrations(revisions):
    # 建立 revision -> down_revision 映射，校验后沿子节点走完整条链
    return [item['revision'] for item in revisions]`,
    hint:
      '先遍历建立 parent = {rev: down}，同时检查重复与类型。再遍历 parent 找到 roots（down is None）并建立 children[down].append(rev)。roots 必须恰好 1 个，每个 children 长度不能超过 1，所有 down 必须在 parent 里。最后从根沿唯一的子节点走，用 seen 检测环，走完 length 必须等于 parent 数量。',
    solution: `def order_migrations(revisions):
    if not isinstance(revisions, list):
        raise ValueError('revisions must be a list')

    parent = {}
    for item in revisions:
        if not isinstance(item, dict):
            raise ValueError('each revision must be a dict')
        if 'revision' not in item or 'down_revision' not in item:
            raise ValueError('each revision needs revision and down_revision fields')
        rev = item.get('revision')
        down = item.get('down_revision')
        if not isinstance(rev, str) or not rev.strip():
            raise ValueError('invalid revision id')
        if rev in parent:
            raise ValueError('duplicate revision')
        if down is not None and (not isinstance(down, str) or not down.strip()):
            raise ValueError('invalid down_revision')
        parent[rev] = down

    if not parent:
        return []

    roots = []
    children = {}
    for rev, down in parent.items():
        if down is None:
            roots.append(rev)
        else:
            if down not in parent:
                raise ValueError('missing parent revision')
            children.setdefault(down, []).append(rev)

    if len(roots) != 1:
        raise ValueError('expected exactly one root')
    for kids in children.values():
        if len(kids) > 1:
            raise ValueError('branching migration chain is not allowed')

    ordered = []
    seen = set()
    current = roots[0]
    while current is not None:
        if current in seen:
            raise ValueError('cycle detected')
        seen.add(current)
        ordered.append(current)
        kids = children.get(current, [])
        current = kids[0] if kids else None

    if len(ordered) != len(parent):
        raise ValueError('disconnected revisions')
    return ordered`,
    explanation:
      'Alembic 用 revision 与 down_revision 串成版本链，升级时按链从当前版本走到 head；如果出现重复版本、断裂父节点或分叉，升级与回滚就不可预测。先建立父子映射并检查唯一根与唯一子节点，再沿链遍历并核对访问数量，就能同时覆盖缺父、分叉、循环与多根等问题，比直接按输入顺序执行安全得多。',
    tests: [
      {
        name: '输入乱序也能返回从根到 head 的顺序',
        code: `revisions = [
    {'revision': 'c3', 'down_revision': 'b2'},
    {'revision': 'a1', 'down_revision': None},
    {'revision': 'b2', 'down_revision': 'a1'},
]
snapshot = [dict(item) for item in revisions]
assert_eq(entry(revisions), ['a1', 'b2', 'c3'])
assert_eq(revisions, snapshot)
assert_eq(entry([]), [])`,
      },
      {
        name: '单节点迁移与缺少父节点',
        code: `assert_eq(entry([{'revision': 'only', 'down_revision': None}]), ['only'])
assert_raises(ValueError, entry, [
    {'revision': 'a1', 'down_revision': None},
    {'revision': 'b2', 'down_revision': 'missing'},
])`,
      },
      {
        name: '重复 revision、多个根与分叉都非法',
        code: `assert_raises(ValueError, entry, [
    {'revision': 'a1', 'down_revision': None},
    {'revision': 'a1', 'down_revision': None},
])
assert_raises(ValueError, entry, [
    {'revision': 'a1', 'down_revision': None},
    {'revision': 'b1', 'down_revision': None},
])
assert_raises(ValueError, entry, [
    {'revision': 'a1', 'down_revision': None},
    {'revision': 'b1', 'down_revision': 'a1'},
    {'revision': 'b2', 'down_revision': 'a1'},
])`,
      },
      {
        name: '循环、非法字段与缺失字段抛 ValueError',
        code: `assert_raises(ValueError, entry, [
    {'revision': 'a1', 'down_revision': 'b2'},
    {'revision': 'b2', 'down_revision': 'a1'},
])
assert_raises(ValueError, entry, [{'revision': '', 'down_revision': None}])
assert_raises(ValueError, entry, [{'revision': 'a1'}])
assert_raises(ValueError, entry, 'a1')`,
      },
    ],
  },
  {
    id: 'load-env-config',
    packId: 'sql-workflow',
    lessonSlug: 'python-cli-env',
    title: '解析并校验环境变量配置',
    level: '入门',
    minutes: 5,
    prompt:
      '写 load_env_config(env)：从环境变量字典解析服务配置并返回规范化字典。支持 LEDGER_DATABASE_PATH（默认 "ledger.db"，非空字符串）、LEDGER_PORT（默认 8000，1–65535 的整数）、LEDGER_DEBUG（默认 False，可解析布尔开关）、LEDGER_LOG_LEVEL（默认 "INFO"，只允许 DEBUG / INFO / WARNING / ERROR）。忽略无关环境变量，不修改传入的 env，非法值抛 ValueError。',
    requirements: [
      '返回字典固定包含 database_path、port、debug、log_level 四个键。',
      '未提供某个变量时使用默认值；LEDGER_DATABASE_PATH 去除首尾空白后不能为空，否则抛 ValueError。',
      'LEDGER_PORT 接受整数或纯 ASCII 数字字符串，解析后必须在 1–65535 之间；bool、小数、负数、空字符串与其他字符都抛 ValueError。',
      'LEDGER_DEBUG 接受 bool，或忽略大小写的 "1"/"true"/"yes"/"on" 与 "0"/"false"/"no"/"off"；其他值抛 ValueError。',
      'LEDGER_LOG_LEVEL 去除空白并转大写后必须在 {"DEBUG", "INFO", "WARNING", "ERROR"} 中，否则抛 ValueError。',
    ],
    entry: 'load_env_config',
    starter: `def load_env_config(env):
    # 读取变量、给默认值并逐项校验
    return {}`,
    hint:
      '分别写小函数处理 port、debug 与 log_level，或在一个函数中按字段解析。port 用 isinstance(raw, bool) 排除 bool，字符串先 strip 后用 isascii() 与 isdigit() 判断。debug 可先查字典映射。所有校验失败统一 raise ValueError("字段说明")。',
    solution: `def load_env_config(env):
    if not isinstance(env, dict):
        raise ValueError('env must be a dict')

    raw_path = env.get('LEDGER_DATABASE_PATH', 'ledger.db')
    if not isinstance(raw_path, str):
        raise ValueError('LEDGER_DATABASE_PATH must be a string')
    database_path = raw_path.strip()
    if not database_path:
        raise ValueError('LEDGER_DATABASE_PATH must not be empty')

    raw_port = env.get('LEDGER_PORT', 8000)
    if isinstance(raw_port, bool):
        raise ValueError('LEDGER_PORT must be an integer between 1 and 65535')
    if isinstance(raw_port, int):
        port = raw_port
    elif isinstance(raw_port, str) and raw_port.strip().isascii() and raw_port.strip().isdigit():
        port = int(raw_port.strip())
    else:
        raise ValueError('LEDGER_PORT must be an integer between 1 and 65535')
    if not 1 <= port <= 65535:
        raise ValueError('LEDGER_PORT must be an integer between 1 and 65535')

    raw_debug = env.get('LEDGER_DEBUG', False)
    if isinstance(raw_debug, bool):
        debug = raw_debug
    elif isinstance(raw_debug, str):
        normalized = raw_debug.strip().lower()
        if normalized in ('1', 'true', 'yes', 'on'):
            debug = True
        elif normalized in ('0', 'false', 'no', 'off'):
            debug = False
        else:
            raise ValueError('LEDGER_DEBUG must be a boolean flag')
    else:
        raise ValueError('LEDGER_DEBUG must be a boolean flag')

    raw_level = env.get('LEDGER_LOG_LEVEL', 'INFO')
    if not isinstance(raw_level, str):
        raise ValueError('LEDGER_LOG_LEVEL must be DEBUG, INFO, WARNING or ERROR')
    log_level = raw_level.strip().upper()
    if log_level not in ('DEBUG', 'INFO', 'WARNING', 'ERROR'):
        raise ValueError('LEDGER_LOG_LEVEL must be DEBUG, INFO, WARNING or ERROR')

    return {
        'database_path': database_path,
        'port': port,
        'debug': debug,
        'log_level': log_level,
    }`,
    explanation:
      '环境变量天然全是字符串，必须在入口统一解析成有类型的配置并尽早失败，否则错误的值会一路流到数据库连接或日志系统才爆炸。把解析写成接收 env 字典的纯函数，可以让单元测试直接传入不同环境，不必修改真实进程环境；密钥不写进代码，示例配置只提交 .env.example。',
    tests: [
      {
        name: '空环境返回默认值',
        code: `assert_eq(entry({}), {
    'database_path': 'ledger.db',
    'port': 8000,
    'debug': False,
    'log_level': 'INFO',
})`,
      },
      {
        name: '解析自定义配置并忽略无关变量',
        code: `env = {
    'LEDGER_DATABASE_PATH': '  /data/ledger.db  ',
    'LEDGER_PORT': ' 5432 ',
    'LEDGER_DEBUG': 'Yes',
    'LEDGER_LOG_LEVEL': ' warning ',
    'UNRELATED_SECRET': 'should-be-ignored',
}
snapshot = dict(env)
assert_eq(entry(env), {
    'database_path': '/data/ledger.db',
    'port': 5432,
    'debug': True,
    'log_level': 'WARNING',
})
assert_eq(env, snapshot)`,
      },
      {
        name: '布尔开关接受常见写法',
        code: `for text in ('1', 'true', 'YES', 'off', 'False', 'no', '0'):
    result = entry({'LEDGER_DEBUG': text})
    assert_eq(result['debug'], text.strip().lower() in ('1', 'true', 'yes', 'on'))
assert_eq(entry({'LEDGER_PORT': 65535})['port'], 65535)`,
      },
      {
        name: '非法值抛 ValueError',
        code: `for env in [
    {'LEDGER_DATABASE_PATH': '   '},
    {'LEDGER_PORT': 0},
    {'LEDGER_PORT': 70000},
    {'LEDGER_PORT': '80.5'},
    {'LEDGER_PORT': '-1'},
    {'LEDGER_PORT': True},
    {'LEDGER_DEBUG': 'maybe'},
    {'LEDGER_LOG_LEVEL': 'TRACE'},
]:
    assert_raises(ValueError, entry, env)`,
      },
    ],
  },
  {
    id: 'validate-commit-subject',
    packId: 'sql-workflow',
    lessonSlug: 'python-git-workflow',
    title: '校验约定式提交标题',
    level: '入门',
    minutes: 5,
    prompt:
      '写 validate_commit_subject(subject)：按团队约定式提交规范校验一行标题。合法格式为 type(scope)!: description，其中 type 必须是 feat/fix/docs/test/refactor/chore/build/ci/perf 之一，scope 可选且只能包含小写字母、数字、下划线、短横线与斜杠，! 表示破坏性变更且可选；冒号后必须恰好一个空格，description 长度 8–72，不能以句号结尾，也不能有首尾空白。合法时返回 (type, scope 或 None, breaking, description)，否则抛 ValueError。',
    requirements: [
      'subject 必须是 str，且不能有首尾空白或换行；空字符串或非字符串抛 ValueError。',
      'type 必须在 feat/fix/docs/test/refactor/chore/build/ci/perf 九个中；scope 出现时括号内至少有 1 个字符，只允许小写字母、数字、_、-、/。',
      '可选 ! 紧跟在 type 或 (scope) 之后、冒号之前；冒号后必须是一个空格加非空描述。',
      'description 长度（Python 字符数）必须在 8 到 72 之间（含边界），不能以 "." 结尾，且首尾不能有空白。',
      '返回四元组 (commit_type, scope, breaking, description)，其中没有 scope 时第二项为 None，没有 ! 时 breaking 为 False。',
    ],
    entry: 'validate_commit_subject',
    starter: `def validate_commit_subject(subject):
    # 校验格式并拆出 type、scope、breaking 与 description
    return ('feat', None, False, str(subject))`,
    hint:
      '先用 subject == subject.strip() 与换行检查挡住空白问题。用 re.fullmatch 匹配 ^(feat|fix|docs|test|refactor|chore|build|ci|perf)(?:\\(([a-z0-9_/-]+)\\))?(!)?: (.+)$，分组得到 type、scope、bang、description。再单独检查 8 <= len(description) <= 72、不以句号结尾、description == description.strip()。',
    solution: `import re

TYPES = ('feat', 'fix', 'docs', 'test', 'refactor', 'chore', 'build', 'ci', 'perf')
PATTERN = re.compile(
    r'^(feat|fix|docs|test|refactor|chore|build|ci|perf)'
    r'(?:\\(([a-z0-9_/-]+)\\))?'
    r'(!)?'
    r': (.+)$'
)


def validate_commit_subject(subject):
    if not isinstance(subject, str) or not subject or subject != subject.strip():
        raise ValueError('subject must be a non-empty string without outer whitespace')
    if '\\n' in subject or '\\r' in subject:
        raise ValueError('subject must be a single line')

    match = PATTERN.fullmatch(subject)
    if not match:
        raise ValueError('subject does not match type(scope): description')
    commit_type, scope, bang, description = match.groups()
    if commit_type not in TYPES:
        raise ValueError('unsupported commit type')
    if not 8 <= len(description) <= 72:
        raise ValueError('description length must be between 8 and 72')
    if description != description.strip() or description.endswith('.'):
        raise ValueError('description must not have outer spaces or end with a period')
    return commit_type, scope, bool(bang), description`,
    explanation:
      '约定式提交把提交的意图编码成机器可读的 type 与 scope，发布工具可据此生成变更日志和语义化版本；长度、句号与空白规则则让标题在日志和 PR 列表中清晰可读。用 re.fullmatch 一次约束整体结构，再对 description 做长度和结尾检查，比散落多个 startswith 判断更容易测试与维护。',
    tests: [
      {
        name: '解析普通与破坏性提交',
        code: `assert_eq(
    entry('fix(ledger): reject overdraft inside immediate transaction'),
    ('fix', 'ledger', False, 'reject overdraft inside immediate transaction'),
)
assert_eq(
    entry('feat(api)!: remove legacy v1 transfer endpoint'),
    ('feat', 'api', True, 'remove legacy v1 transfer endpoint'),
)
assert_eq(
    entry('docs: update readme for local ledger flow'),
    ('docs', None, False, 'update readme for local ledger flow'),
)`,
      },
      {
        name: '描述长度边界与 scope 允许的字符',
        code: `assert_eq(entry('ci: exactly8') [3], 'exactly8')
long_description = 'a' * 72
assert_eq(entry('ci: ' + long_description)[3], long_description)
assert_eq(entry('test(ci/cd_2): add matrix smoke tests')[:2], ('test', 'ci/cd_2'))
assert_eq(entry('fix(api): two  spaces still valid'), ('fix', 'api', False, 'two  spaces still valid'))`,
      },
      {
        name: '非法类型、格式与描述被拒绝',
        code: `for subject in [
    'update',
    'feature(api): add something useful',
    'fix(api): short',
    'fix(api): ' + 'a' * 73,
    'fix(api): ends with a period.',
    'fix(API): uppercase scope is rejected',
    'fix(): empty scope is rejected',
    'fix(api):no space after colon',
    ' fix(api): leading space rejected',
    'fix(api): trailing space rejected ',
]:
    assert_raises(ValueError, entry, subject)
assert_raises(ValueError, entry, None)`,
      },
    ],
  },
  {
    id: 'select-locked-version',
    packId: 'sql-workflow',
    lessonSlug: 'python-venv-deps',
    title: '根据约束选择最高兼容版本',
    level: '进阶',
    minutes: 7,
    prompt:
      '写 select_version(available, constraints)：在可用版本列表中找出满足全部版本约束的最高版本并返回原字符串；没有满足条件的版本返回 None。支持 ==、>=、<=、>、< 与 ~= 运算符；版本号由 2 或 3 段十进制数字组成（如 "2.14"、"2.14.4"），比较时按数值而不是字符串。任何非法版本或约束都抛 ValueError。',
    requirements: [
      'available 和 constraints 都是 list 或 tuple；constraints 必须非空，否则抛 ValueError。',
      '版本号只接受 2 或 3 段 ASCII 数字（如 2.14 或 2.14.4），2 段版本等价于补 0（2.14 与 2.14.0 相同）；非法版本抛 ValueError。',
      '约束允许运算符两侧有空白：==、>=、<=、>、<、~=；~=2.14.4 表示 >=2.14.4 且 <2.15.0，~=2.14 表示 >=2.14.0 且 <3.0.0。',
      '返回 available 中满足所有约束的最大版本原字符串；等价版本（如 2.14 与 2.14.0）返回先出现的那个；没有可用版本或 available 为空返回 None。',
      '不修改传入的 available 与 constraints 列表。',
    ],
    entry: 'select_version',
    starter: `def select_version(available, constraints):
    # 解析版本、逐条检查约束并选择最高版本
    return available[0] if available else None`,
    hint:
      '写 parse_version(text) 用正则 ([0-9]+)\\.([0-9]+)(?:\\.([0-9]+))? 直接 fullmatch 原字符串（不要 strip，也不要用 \\d，避免首尾空白与全角数字被接受），返回 (major, minor, patch)。写 matches(version_tuple, constraint) 先 strip 约束两端空白，再用 re.fullmatch 拆出运算符与目标版本（数字用 [0-9]，运算符后允许空格或制表符）；~= 根据目标版本是两段还是三段换算上界。先校验全部 available 与 constraints 再筛选，用 best 与 best_tuple 记录最大值，只有严格大于才替换以保留先出现的等价版本。',
    solution: `import re


def parse_version(text):
    if not isinstance(text, str):
        raise ValueError('version must be a string')
    match = re.fullmatch(r'([0-9]+)\\.([0-9]+)(?:\\.([0-9]+))?', text)
    if not match:
        raise ValueError(f'invalid version: {text!r}')
    major, minor, patch = match.groups()
    return int(major), int(minor), int(patch or 0)


def matches(version, constraint):
    if not isinstance(constraint, str):
        raise ValueError('constraint must be a string')
    match = re.fullmatch(r'(==|>=|<=|~=|>|<)[ \\t]*([0-9]+\\.[0-9]+(?:\\.[0-9]+)?)', constraint.strip())
    if not match:
        raise ValueError(f'invalid constraint: {constraint!r}')
    operator, raw = match.groups()
    target = parse_version(raw)
    if operator == '==':
        return version == target
    if operator == '>=':
        return version >= target
    if operator == '<=':
        return version <= target
    if operator == '>':
        return version > target
    if operator == '<':
        return version < target
    if raw.count('.') == 2:
        upper = (target[0], target[1] + 1, 0)
    else:
        upper = (target[0] + 1, 0, 0)
    return target <= version < upper


def select_version(available, constraints):
    if not isinstance(available, (list, tuple)) or not isinstance(constraints, (list, tuple)):
        raise ValueError('available and constraints must be sequences')
    if not constraints:
        raise ValueError('at least one constraint is required')

    parsed_available = [(text, parse_version(text)) for text in available]
    normalized_constraints = [constraint for constraint in constraints]
    for constraint in normalized_constraints:
        matches((0, 0, 0), constraint)

    best_text = None
    best_version = None
    for text, version in parsed_available:
        if all(matches(version, constraint) for constraint in normalized_constraints):
            if best_version is None or version > best_version:
                best_text = text
                best_version = version
    return best_text`,
    explanation:
      '依赖解析器要同时满足多个直接与传递依赖的版本范围，并选出最高的兼容版本。版本必须按数值元组比较，否则字符串比较会把 "2.9" 判成大于 "2.14"；~= 是兼容版本约束，只允许最后一段（三段写法时）或次版本（两段写法时）以内的升级。先完整校验输入再求交集，可以让错误尽早暴露，而不是悄悄返回错误版本。',
    tests: [
      {
        name: '选择满足约束的最高版本',
        code: `assert_eq(entry(['2.13.9', '2.14.0', '2.14.4', '2.15.0'], ['>=2.14', '<2.15']), '2.14.4')
assert_eq(entry(['2.9.0', '2.14.0', '2.14.9', '2.15.0'], ['~=2.14.0']), '2.14.9')
assert_eq(entry(['1.9.0', '2.0.0', '2.9.0', '3.0.0'], ['~=2.0']), '2.9.0')
assert_eq(entry(['2.0', '2.1'], ['>= 2.0', '< 2.1']), '2.0')
assert_eq(entry(['2.0', '2.1'], ['>=2.0', '<=2.1']), '2.1')`,
      },
      {
        name: '支持精确、大于小于与组合约束',
        code: `assert_eq(entry(['1.0', '1.2.3', '2.0'], ['==1.2.3']), '1.2.3')
assert_eq(entry(['1.0', '1.2.3', '2.0'], ['>1.2.3', '<=2.0']), '2.0')
assert_eq(entry(['1.0', '1.2.3', '2.0'], ['>=1.2.3', '<2.0']), '1.2.3')
assert_eq(entry(['1.0'], ['>=2.0']), None)
assert_eq(entry([], ['>=1.0']), None)`,
      },
      {
        name: '等价版本返回先出现者，且不修改输入',
        code: `available = ['2.14', '2.14.0', '2.13.9']
constraints = ['>=2.13']
assert_eq(entry(available, constraints), '2.14')
assert_eq(available, ['2.14', '2.14.0', '2.13.9'])
assert_eq(constraints, ['>=2.13'])`,
      },
      {
        name: '非法版本、非法约束与空约束抛 ValueError',
        code: `assert_raises(ValueError, entry, ['2'], ['>=1.0'])
assert_raises(ValueError, entry, ['v2.14.0'], ['>=1.0'])
assert_raises(ValueError, entry, ['2.14.0'], [])
assert_raises(ValueError, entry, ['2.14.0'], ['=>2.0'])
assert_raises(ValueError, entry, ['2.14.0'], ['>=2.0,<3.0'])
assert_raises(ValueError, entry, ['2.14.0'], ['>=2.0.0.1'])
assert_raises(ValueError, entry, '2.14.0', ['>=2.0'])
assert_raises(ValueError, entry, [' 2.14'], ['>=1.0'])
assert_raises(ValueError, entry, ['2.14 '], ['>=1.0'])
assert_raises(ValueError, entry, ['2.14\\n'], ['>=1.0'])
assert_raises(ValueError, entry, ['２.１４'], ['>=1.0'])
assert_raises(ValueError, entry, ['2.14'], ['>=２.0'])
assert_raises(ValueError, entry, ['2.14'], ['>=\\n2.0'])`,
      },
    ],
  },
  {
    id: 'evaluate-ci-gate',
    packId: 'sql-workflow',
    lessonSlug: 'python-ci-collab',
    title: '汇总 CI 任务状态并给出合并门禁',
    level: '实战',
    minutes: 7,
    prompt:
      '写 evaluate_ci_gate(jobs, required_steps)：根据一组 CI job 及其步骤状态，判断是否允许合并。每个 job 形如 {"name": "web-py3.12", "steps": [{"name": "lint", "status": "success"}, ...]}，状态只有 success、failure、skipped。返回 {"passed": bool, "failed_jobs": [...], "missing_steps": [...]}：failed_jobs 为失败 job 名排序后的列表，missing_steps 为所有缺失的必需步骤 "job:step" 排序后的列表。',
    requirements: [
      'jobs 必须是非空 list，required_steps 必须是非空 list 或 tuple，且元素都是非空字符串；required_steps 不允许重复，jobs 的 name 不允许重复，否则抛 ValueError。',
      '每个 job 必须是 dict，包含非空字符串 name 与 list 类型的 steps；每个 step 必须是 dict，包含非空字符串 name 与 status，status 只能是 success/failure/skipped，同一 job 内 step 名不能重复，否则抛 ValueError。',
      '一个 job 失败的条件：任一必需步骤缺失、任一必需步骤状态不是 success，或该 job 中任意步骤状态为 failure（即使它不是必需步骤）。可选步骤为 skipped 不算失败。',
      'missing_steps 收集每个 job 中缺失的必需步骤，格式为 "job:step"，按字符串升序排列；failed_jobs 按 job 名升序排列。',
      'passed 仅当 failed_jobs 为空时为 True；函数不修改传入的 jobs 或 required_steps。',
    ],
    entry: 'evaluate_ci_gate',
    starter: `def evaluate_ci_gate(jobs, required_steps):
    # 校验输入，逐个 job 检查必需步骤、缺失项与失败状态
    return {'passed': True, 'failed_jobs': [], 'missing_steps': []}`,
    hint:
      '先校验 required_steps 是非空序列且元素为非空不重复字符串。遍历 jobs：校验字段类型、收集 step_map 并检查重复 step 名。对每个 job 计算缺失列表 [f"{name}:{req}" for req in required if req not in step_map]；判断失败条件：有缺失、任一必需步骤 status != "success"、或任一 step 的 status == "failure"。最后排序列表并返回字典。',
    solution: `VALID_STATUSES = ('success', 'failure', 'skipped')


def evaluate_ci_gate(jobs, required_steps):
    if not isinstance(jobs, list) or not jobs:
        raise ValueError('jobs must be a non-empty list')
    if not isinstance(required_steps, (list, tuple)) or not required_steps:
        raise ValueError('required_steps must be a non-empty list or tuple')
    if any(not isinstance(step, str) or not step.strip() for step in required_steps):
        raise ValueError('required steps must be non-empty strings')
    if len(set(required_steps)) != len(required_steps):
        raise ValueError('required_steps must not contain duplicates')

    seen_jobs = set()
    failed_jobs = []
    missing_steps = []
    for job in jobs:
        if not isinstance(job, dict):
            raise ValueError('each job must be a dict')
        name = job.get('name')
        if not isinstance(name, str) or not name.strip():
            raise ValueError('job name must be a non-empty string')
        if name in seen_jobs:
            raise ValueError('duplicate job name')
        seen_jobs.add(name)
        steps = job.get('steps')
        if not isinstance(steps, list):
            raise ValueError('job steps must be a list')

        step_status = {}
        for step in steps:
            if not isinstance(step, dict):
                raise ValueError('each step must be a dict')
            step_name = step.get('name')
            status = step.get('status')
            if not isinstance(step_name, str) or not step_name.strip():
                raise ValueError('step name must be a non-empty string')
            if step_name in step_status:
                raise ValueError('duplicate step name')
            if status not in VALID_STATUSES:
                raise ValueError('invalid step status')
            step_status[step_name] = status

        missing = [step for step in required_steps if step not in step_status]
        missing_steps.extend(f'{name}:{step}' for step in missing)
        has_failure = any(status == 'failure' for status in step_status.values())
        required_not_success = any(
            step_status.get(step) != 'success' for step in required_steps
        )
        if missing or has_failure or required_not_success:
            failed_jobs.append(name)

    failed_jobs.sort()
    missing_steps.sort()
    return {
        'passed': not failed_jobs,
        'failed_jobs': failed_jobs,
        'missing_steps': missing_steps,
    }`,
    explanation:
      'CI 门禁不能只看有没有 job 名字，而要确认每个必需步骤真实存在且成功，额外的失败步骤同样应阻断合并，避免“必需检查少配了一项”造成假绿。缺失步骤单独列出，评审者能立刻知道是配置问题还是测试失败；结果列表排序后输出稳定，便于测试与日志比对。',
    tests: [
      {
        name: '全部必需步骤成功时通过，可选步骤 skipped 不算失败',
        code: `jobs = [
    {'name': 'web-py3.12', 'steps': [
        {'name': 'lint', 'status': 'success'},
        {'name': 'test', 'status': 'success'},
        {'name': 'docs', 'status': 'skipped'},
    ]},
]
assert_eq(entry(jobs, ['lint', 'test']), {
    'passed': True,
    'failed_jobs': [],
    'missing_steps': [],
})`,
      },
      {
        name: '必需步骤失败或 skipped、额外步骤失败都会让 job 失败',
        code: `jobs = [
    {'name': 'z-web', 'steps': [
        {'name': 'lint', 'status': 'success'},
        {'name': 'test', 'status': 'failure'},
    ]},
    {'name': 'a-api', 'steps': [
        {'name': 'lint', 'status': 'success'},
        {'name': 'test', 'status': 'success'},
        {'name': 'audit', 'status': 'failure'},
    ]},
    {'name': 'm-data', 'steps': [
        {'name': 'lint', 'status': 'success'},
        {'name': 'test', 'status': 'skipped'},
    ]},
]
assert_eq(entry(jobs, ['lint', 'test']), {
    'passed': False,
    'failed_jobs': ['a-api', 'm-data', 'z-web'],
    'missing_steps': [],
})`,
      },
      {
        name: '缺失的必需步骤单独记录并按名称排序',
        code: `jobs = [
    {'name': 'z-web', 'steps': [{'name': 'lint', 'status': 'success'}]},
    {'name': 'a-api', 'steps': [
        {'name': 'lint', 'status': 'success'},
        {'name': 'test', 'status': 'success'},
        {'name': 'build', 'status': 'success'},
    ]},
]
assert_eq(entry(jobs, ['lint', 'test', 'build']), {
    'passed': False,
    'failed_jobs': ['z-web'],
    'missing_steps': ['z-web:build', 'z-web:test'],
})
assert_eq(entry([{'name': 'only', 'steps': [{'name': 'test', 'status': 'success'}]}], ['test']), {
    'passed': True,
    'failed_jobs': [],
    'missing_steps': [],
})`,
      },
      {
        name: '重复名称、空输入与非法状态抛 ValueError',
        code: `good_step = [{'name': 'test', 'status': 'success'}]
assert_raises(ValueError, entry, [], ['test'])
assert_raises(ValueError, entry, [{'name': 'a', 'steps': good_step}], [])
assert_raises(ValueError, entry, [{'name': 'a', 'steps': good_step}], ['test', 'test'])
assert_raises(ValueError, entry, [
    {'name': 'a', 'steps': good_step},
    {'name': 'a', 'steps': good_step},
], ['test'])
assert_raises(ValueError, entry, [
    {'name': 'a', 'steps': [{'name': 'test', 'status': 'cancelled'}]},
], ['test'])
assert_raises(ValueError, entry, [
    {'name': 'a', 'steps': good_step + good_step},
], ['test'])
assert_raises(ValueError, entry, [{'name': 'a', 'steps': 'test'}], ['test'])`,
      },
    ],
  },
  {
    id: 'cumulative-balance-rows',
    packId: 'sql-workflow',
    lessonSlug: 'python-sql-window-cte',
    title: '用显式 ROWS 帧计算逐笔累计余额',
    level: '进阶',
    minutes: 7,
    prompt:
      '写 cumulative_balance_rows(rows)：把流水记录装入内存 sqlite3，用窗口函数 SUM(amount_cents) OVER (PARTITION BY account_id ORDER BY created_at, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) 计算每个账户的逐笔累计余额，返回字典列表。每项只含 account_id、id、amount_cents、running_balance 四个键；结果按 account_id 升序，同一账户按 created_at、id 升序；不得修改输入。',
    requirements: [
      'rows 是字典列表，每项包含 id（整数主键）、account_id（非空字符串）、amount_cents（整数，可为负）与 created_at（ISO 字符串）；空列表返回空列表。',
      '必须在 SQL 中使用窗口函数 SUM(...) OVER (...) 计算累计余额，并显式写出 ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW；不能只靠默认 RANGE 帧或 Python 循环累加。',
      '同一账户同一 created_at 的并列行必须按 id 升序逐行累加，后一行的 running_balance 要包含前一行的金额。',
      '重复 id 让 sqlite3 的主键约束报错（抛 sqlite3.IntegrityError 或 ValueError），不要静默覆盖。',
      '返回新列表与新字典，每个字典只含 account_id、id、amount_cents、running_balance；不得修改输入 rows 或其中的字典。',
    ],
    entry: 'cumulative_balance_rows',
    starter: `def cumulative_balance_rows(rows):
    # 建内存表、写入 rows，再用显式 ROWS 帧的窗口函数查询累计余额
    return []`,
    hint:
      '建表 entries(id INTEGER PRIMARY KEY, account_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, created_at TEXT NOT NULL)，用 executemany 写入 (id, account_id, amount_cents, created_at)。查询时 SELECT account_id, id, amount_cents, SUM(amount_cents) OVER (PARTITION BY account_id ORDER BY created_at, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_balance FROM entries ORDER BY account_id, created_at, id，最后映射成字典并在 finally 中关闭连接。',
    solution: `import sqlite3


def cumulative_balance_rows(rows):
    conn = sqlite3.connect(':memory:')
    try:
        conn.execute(
            'CREATE TABLE entries ('
            'id INTEGER PRIMARY KEY, '
            'account_id TEXT NOT NULL, '
            'amount_cents INTEGER NOT NULL, '
            'created_at TEXT NOT NULL)'
        )
        data = [
            (row['id'], row['account_id'], row['amount_cents'], row['created_at'])
            for row in rows
        ]
        conn.executemany(
            'INSERT INTO entries (id, account_id, amount_cents, created_at) VALUES (?, ?, ?, ?)',
            data,
        )
        records = conn.execute(
            '''
            SELECT account_id, id, amount_cents,
                   SUM(amount_cents) OVER (
                       PARTITION BY account_id
                       ORDER BY created_at, id
                       ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
                   ) AS running_balance
            FROM entries
            ORDER BY account_id, created_at, id
            '''
        ).fetchall()
        return [
            {
                'account_id': row[0],
                'id': row[1],
                'amount_cents': row[2],
                'running_balance': row[3],
            }
            for row in records
        ]
    finally:
        conn.close()`,
    explanation:
      '有 ORDER BY 的窗口默认帧是 RANGE，它会把排序值相同的并列行一起纳入累计；同一秒写入的两笔流水会因此拿到相同的累计余额。显式写 ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW 后按物理行逐行累加，再补上 id 作为排序 tie-breaker，就能得到稳定的逐笔余额。PARTITION BY account_id 让每个账户各自从头累计，互不干扰。',
    tests: [
      {
        name: '跨账户独立累计并按账户、时间、id 排序',
        code: `rows = [
    {'id': 1, 'account_id': 'b', 'amount_cents': 500, 'created_at': '2026-01-02T10:00:00Z'},
    {'id': 2, 'account_id': 'a', 'amount_cents': 100, 'created_at': '2026-01-01T09:00:00Z'},
    {'id': 3, 'account_id': 'a', 'amount_cents': -30, 'created_at': '2026-01-03T09:00:00Z'},
    {'id': 4, 'account_id': 'b', 'amount_cents': 200, 'created_at': '2026-01-01T08:00:00Z'},
]
result = entry(rows)
assert_eq([(r['account_id'], r['id'], r['running_balance']) for r in result], [
    ('a', 2, 100),
    ('a', 3, 70),
    ('b', 4, 200),
    ('b', 1, 700),
])
assert_eq(sorted(result[0].keys()), ['account_id', 'amount_cents', 'id', 'running_balance'])`,
      },
      {
        name: '同一时间戳按 id 逐行累加，体现显式 ROWS 帧',
        code: `rows = [
    {'id': 2, 'account_id': 'a', 'amount_cents': 40, 'created_at': '2026-02-01T00:00:00Z'},
    {'id': 1, 'account_id': 'a', 'amount_cents': 100, 'created_at': '2026-02-01T00:00:00Z'},
]
result = entry(rows)
assert_eq([(r['id'], r['running_balance']) for r in result], [(1, 100), (2, 140)])`,
      },
      {
        name: '空输入、不修改输入与重复主键报错',
        code: `assert_eq(entry([]), [])
rows = [
    {'id': 1, 'account_id': 'a', 'amount_cents': 10, 'created_at': '2026-01-01T00:00:00Z'},
    {'id': 2, 'account_id': 'a', 'amount_cents': 20, 'created_at': '2026-01-02T00:00:00Z'},
]
snapshot = [dict(row) for row in rows]
assert_eq(len(entry(rows)), 2)
assert_eq(rows, snapshot)
duplicated = [
    {'id': 1, 'account_id': 'a', 'amount_cents': 10, 'created_at': '2026-01-01T00:00:00Z'},
    {'id': 1, 'account_id': 'b', 'amount_cents': 20, 'created_at': '2026-01-02T00:00:00Z'},
]
try:
    entry(duplicated)
except Exception as exc:
    assert_true(type(exc).__name__ in ('IntegrityError', 'ValueError'))
else:
    raise AssertionError('重复 id 应该报错')`,
      },
    ],
  },
  {
    id: 'explain-order-query',
    packId: 'sql-workflow',
    lessonSlug: 'python-sql-modeling-indexes',
    title: '用 EXPLAIN QUERY PLAN 验证索引与临时排序',
    level: '实战',
    minutes: 8,
    prompt:
      '写 explain_order_query(where_sql, order_by_sql, limit)：在内存 sqlite3 中建立 entries(id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL, created_at TEXT NOT NULL) 与索引 entries_account_order_idx (account_id, created_at DESC, id DESC)，执行 EXPLAIN QUERY PLAN 分析 `SELECT id FROM entries WHERE <where_sql> ORDER BY <order_by_sql> LIMIT <limit>`。返回 {"uses_index": bool, "uses_temp_sort": bool, "details": [str, ...]}：计划文本出现 USING INDEX 或 USING COVERING INDEX 时 uses_index 为 True；出现 USE TEMP B-TREE FOR ORDER BY 时 uses_temp_sort 为 True；details 是查询计划每行的 detail 列文本列表。',
    requirements: [
      'where_sql 与 order_by_sql 必须是非空（去除首尾空白后非空）字符串；limit 必须是 1–1000 的整数，bool、字符串、浮点与其他值都抛 ValueError。',
      '必须真实建立表和复合索引并用 sqlite3 执行 EXPLAIN QUERY PLAN，不能硬编码返回固定计划。',
      'SQL 片段语法错误、引用不存在的列或包含多条语句时，捕获 sqlite3.Error 并抛 ValueError，不能把 sqlite3.OperationalError 直接漏给调用方。',
      'uses_index 在计划任一行为 USING INDEX 或 USING COVERING INDEX 时为 True；uses_temp_sort 在计划任一行为 USE TEMP B-TREE FOR ORDER BY 时为 True。',
      'details 保持查询计划返回顺序，是非空字符串列表；函数每次调用使用独立内存数据库，且在 finally 中关闭连接。',
    ],
    entry: 'explain_order_query',
    starter: `def explain_order_query(where_sql, order_by_sql, limit):
    # 建内存表与复合索引，执行 EXPLAIN QUERY PLAN 并汇总计划文本
    return {'uses_index': False, 'uses_temp_sort': False, 'details': []}`,
    hint:
      '先校验两个字符串参数非空，再校验 int 类型的 limit 在 1 到 1000 之间（先排除 bool）。连接 :memory: 后执行建表与 CREATE INDEX entries_account_order_idx ON entries (account_id, created_at DESC, id DESC)，再执行 f"EXPLAIN QUERY PLAN SELECT id FROM entries WHERE {where_sql} ORDER BY {order_by_sql} LIMIT {limit}" 并用 try/except sqlite3.Error 包住，转成 ValueError。SQLite 的查询计划行最后一列 row[-1] 就是 detail。',
    solution: `import sqlite3

SETUP_SQL = (
    'CREATE TABLE entries ('
    'id INTEGER PRIMARY KEY, '
    'account_id INTEGER NOT NULL, '
    'amount_cents INTEGER NOT NULL, '
    'created_at TEXT NOT NULL)'
)
INDEX_SQL = (
    'CREATE INDEX entries_account_order_idx '
    'ON entries (account_id, created_at DESC, id DESC)'
)


def explain_order_query(where_sql, order_by_sql, limit):
    for name, value in (('where_sql', where_sql), ('order_by_sql', order_by_sql)):
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f'{name} must be a non-empty string')
    if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 1000:
        raise ValueError('limit must be an integer between 1 and 1000')

    conn = sqlite3.connect(':memory:')
    try:
        conn.execute(SETUP_SQL)
        conn.execute(INDEX_SQL)
        query = (
            'EXPLAIN QUERY PLAN '
            f'SELECT id FROM entries WHERE {where_sql} '
            f'ORDER BY {order_by_sql} LIMIT {limit}'
        )
        try:
            rows = conn.execute(query).fetchall()
        except sqlite3.Error as exc:
            raise ValueError(f'invalid query fragments: {exc}') from exc
    finally:
        conn.close()

    details = [row[3] for row in rows]
    text = ' | '.join(details)
    return {
        'uses_index': 'USING INDEX' in text or 'USING COVERING INDEX' in text,
        'uses_temp_sort': 'USE TEMP B-TREE FOR ORDER BY' in text,
        'details': details,
    }`,
    explanation:
      'EXPLAIN QUERY PLAN 展示数据库准备如何执行查询：SEARCH 表示按索引或主键定位，SCAN 表示扫描；USING COVERING INDEX 说明查询所需列都能从索引直接获得，不必回表；USE TEMP B-TREE FOR ORDER BY 说明索引顺序不满足排序，只能额外建临时 B-tree 排序。等值过滤列在最前、随后按 ORDER BY 排序方向的复合索引能同时消除过滤扫描和临时排序；一旦对 account_id 用范围条件（如 account_id > 1），后续列的全局有序性被打破，SQLite 仍会临时排序。',
    tests: [
      {
        name: '等值过滤配合匹配排序时使用索引且无临时排序',
        code: `plan = entry('account_id = 1', 'created_at DESC, id DESC', 2)
assert_eq(plan['uses_index'], True)
assert_eq(plan['uses_temp_sort'], False)
assert_true(len(plan['details']) >= 1)
assert_true(all(isinstance(line, str) and line for line in plan['details']))
assert_true(any('entries_account_order_idx' in line for line in plan['details']))`,
      },
      {
        name: '排序列不匹配或主键范围过滤时出现临时排序',
        code: `plan = entry('account_id = 1', 'amount_cents DESC', 5)
assert_eq(plan['uses_index'], True)
assert_eq(plan['uses_temp_sort'], True)
plan = entry('id > 0', 'amount_cents DESC', 5)
assert_eq(plan['uses_index'], False)
assert_eq(plan['uses_temp_sort'], True)`,
      },
      {
        name: '范围条件破坏后续列有序性，需要临时排序',
        code: `plan = entry('account_id > 1', 'created_at DESC, id DESC', 10)
assert_eq(plan['uses_index'], True)
assert_eq(plan['uses_temp_sort'], True)`,
      },
      {
        name: '非法参数、语法错误与多语句都抛 ValueError',
        code: `for args in [
    ('', 'created_at DESC', 5),
    ('account_id = 1', '   ', 5),
    ('account_id = 1', 'created_at DESC', 0),
    ('account_id = 1', 'created_at DESC', 1001),
    ('account_id = 1', 'created_at DESC', True),
    ('account_id = 1', 'created_at DESC', '2'),
    ('missing_column = 1', 'created_at DESC', 5),
    ('1 = 1; DROP TABLE entries', 'created_at DESC', 5),
    ('account_id = 1', 'created_at DESC; DROP TABLE entries', 5),
]:
    assert_raises(ValueError, entry, *args)`,
      },
    ],
  },
  {
    id: 'parse-deploy-cli',
    packId: 'sql-workflow',
    lessonSlug: 'python-cli-env',
    title: '用 argparse 解析部署命令并转成可测返回值',
    level: '进阶',
    minutes: 7,
    prompt:
      '写 parse_deploy_cli(argv)：用标准库 argparse 解析 `deploy [--env ENV] [--retries N] [--dry-run] TARGET [TARGET ...]` 并返回规范化字典 {"env", "retries", "dry_run", "targets"}。--env 只能是 dev / staging / prod（默认 dev）；--retries 是 0–10 的整数（默认 2）；--dry-run 是布尔开关；TARGET 至少一个，每个只能由小写字母、数字、- 与 _ 组成且不能重复。任何非法参数（含未知选项、缺 TARGET、-h/--help）都要转成 ValueError，不能真的退出进程或向 stderr 打印 argparse 报错。',
    requirements: [
      'argv 必须是字符串组成的 list 或 tuple（空列表也允许，由 argc 逻辑判为缺 TARGET），否则抛 ValueError；不得修改传入的 argv。',
      '必须使用 argparse 定义 --env、--retries、--dry-run 与位置参数 targets；不要手写整套参数解析来绕开 argparse。',
      '解析成功返回 {"env": str, "retries": int, "dry_run": bool, "targets": list[str]}；targets 保留命令行顺序。',
      '--env 只接受 dev / staging / prod（默认 dev）；--retries 默认 2，必须是 0–10 的整数（负数、小数、非数字、越界都非法）；重复传同一选项时按 argparse 默认行为后者覆盖前者。',
      'TARGET 必须匹配 ^[a-z0-9_-]+$，重复 TARGET 抛 ValueError；未知选项、非法的 --retries、缺少 TARGET、-h/--help 都统一抛 ValueError，不抛 SystemExit 也不打印到 stderr。',
    ],
    entry: 'parse_deploy_cli',
    starter: `def parse_deploy_cli(argv):
    # 用 argparse 解析参数，把非法输入转成 ValueError 并返回规范化字典
    return {'env': 'dev', 'retries': 2, 'dry_run': False, 'targets': list(argv)}`,
    hint:
      '继承 argparse.ArgumentParser 并重写 error() 与 exit() 抛 ValueError；实例化时传 add_help=False、allow_abbrev=False。添加 --env（choices=("dev","staging","prod")，default="dev"）、--retries（type=int，default=2）、--dry-run（action="store_true"）与 targets（nargs="+"）。parse_args 后用正则校验每个 target、检查 0 <= retries <= 10、用 seen 集合检查重复。',
    solution: `import argparse
import re

TARGET_PATTERN = re.compile(r'[a-z0-9_-]+')


class _RaisingParser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError(message)

    def exit(self, status=0, message=None):
        raise ValueError(message or 'help is not supported')


def parse_deploy_cli(argv):
    if not isinstance(argv, (list, tuple)) or any(not isinstance(item, str) for item in argv):
        raise ValueError('argv must be a sequence of strings')

    parser = _RaisingParser(prog='deploy', add_help=False, allow_abbrev=False)
    parser.add_argument('--env', choices=('dev', 'staging', 'prod'), default='dev')
    parser.add_argument('--retries', type=int, default=2)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('targets', nargs='+')

    try:
        args = parser.parse_args(list(argv))
    except SystemExit as exc:
        raise ValueError('invalid command line') from exc

    if not 0 <= args.retries <= 10:
        raise ValueError('retries must be between 0 and 10')

    targets = []
    seen = set()
    for target in args.targets:
        if not TARGET_PATTERN.fullmatch(target):
            raise ValueError(f'invalid target: {target!r}')
        if target in seen:
            raise ValueError(f'duplicate target: {target}')
        seen.add(target)
        targets.append(target)

    return {
        'env': args.env,
        'retries': args.retries,
        'dry_run': args.dry_run,
        'targets': targets,
    }`,
    explanation:
      '真实 CLI 的入口通常直接调用 argparse.parse_args()，非法参数会打印用法并以退出码 2 结束；把解析包进接受 argv 列表的纯函数并重写 error()/exit() 抛 ValueError，就能在单元测试、任务编排或 Web 后端里复用同一套校验逻辑，而不会让 SystemExit 结束整个进程。argparse 负责选项、类型转换与 choices 校验，业务规则（retries 范围、target 命名与去重）仍在解析后显式检查并返回普通字典，便于断言与调用。',
    tests: [
      {
        name: '解析默认值与完整选项',
        code: `assert_eq(entry(['billing', 'ledger-api']), {
    'env': 'dev',
    'retries': 2,
    'dry_run': False,
    'targets': ['billing', 'ledger-api'],
})
assert_eq(entry(['--env', 'prod', '--retries', '0', '--dry-run', 'api', 'worker-1']), {
    'env': 'prod',
    'retries': 0,
    'dry_run': True,
    'targets': ['api', 'worker-1'],
})
assert_eq(entry(['--retries=10', '--env', 'staging', 'api']), {
    'env': 'staging',
    'retries': 10,
    'dry_run': False,
    'targets': ['api'],
})
assert_eq(entry(['--env', 'prod', '--env', 'dev', '--retries', '10', '--retries', '3', 'api']), {
    'env': 'dev',
    'retries': 3,
    'dry_run': False,
    'targets': ['api'],
})`,
      },
      {
        name: '不修改 argv 列表',
        code: `argv = ['--env', 'prod', '--dry-run', 'api', 'worker_2']
snapshot = list(argv)
entry(argv)
assert_eq(argv, snapshot)`,
      },
      {
        name: '非法选项、缺目标与帮助都抛 ValueError（不退出进程）',
        code: `for argv in [
    [],
    ['--help'],
    ['-h'],
    ['--unknown', 'api'],
    ['--env', 'qa', 'api'],
    ['--env'],
    ['--retries', '11', 'api'],
    ['--retries', '-1', 'api'],
    ['--retries', '1.5', 'api'],
    ['--retries', 'abc', 'api'],
    ['--dry-run=maybe', 'api'],
    ['api', '--retries'],
]:
    assert_raises(ValueError, entry, argv)

import contextlib
import io

stderr_buffer = io.StringIO()
with contextlib.redirect_stderr(stderr_buffer):
    for argv in [[], ['--help'], ['--unknown', 'api'], ['--retries', 'abc', 'api']]:
        assert_raises(ValueError, entry, argv)
assert_eq(stderr_buffer.getvalue(), '')`,
      },
      {
        name: '非法或重复的 target 被拒绝',
        code: `for argv in [
    ['API'],
    ['api/worker'],
    ['api worker'],
    ['-api'],
    ['api', 'api'],
    ['--env', 'prod', 'billing', 'worker', 'billing'],
    ['   '],
]:
    assert_raises(ValueError, entry, argv)
assert_raises(ValueError, entry, ('api', 3))
assert_raises(ValueError, entry, 'api')`,
      },
    ],
  },
  {
    id: 'next-release-version',
    packId: 'sql-workflow',
    lessonSlug: 'python-git-workflow',
    title: '按约定式提交计算下一个语义化版本',
    level: '进阶',
    minutes: 6,
    prompt:
      '写 next_release_version(current, commits)：按约定式提交与语义化版本规则计算下一个版本号。current 必须是严格的 "MAJOR.MINOR.PATCH"（三段非负整数，不允许前导零如 "01"、不允许 v 前缀或首尾空白）；commits 是提交标题列表，每项必须形如 "type(scope): description" 或 "type: description"，type 限于 feat/fix/docs/test/refactor/chore/build/ci/perf，scope 可省略且只能含小写字母、数字、_、-、/，可有可选的 ! 紧跟在 type 或 (scope) 之后表示破坏性变更，冒号后恰好一个空格加非空描述，标题不能有首尾空白。',
    requirements: [
      '任一提交带破坏性标记 ! 时返回下一个主版本并清零 minor/patch（(major+1).0.0），优先级高于 feat。',
      '没有破坏性标记但至少有一条 feat 提交时，返回下一个次版本并清零 patch（major.(minor+1).0）。',
      '否则只要有至少一条其他合法提交（fix/docs/test/refactor/chore/build/ci/perf）就递增 patch；commits 为空列表时原样返回 current（不发布新版本）。',
      'current 非法、commits 不是 list、提交不是字符串、提交格式非法（类型/scope/冒号后空格/描述为空/首尾空白/多余空格）都抛 ValueError。',
      '本练习不区分 0.x 版本特例，统一按 MAJOR 递增；不修改传入的 commits 列表。',
    ],
    entry: 'next_release_version',
    starter: `def next_release_version(current, commits):
    # 校验版本号与提交标题，再按 breaking > feat > 其他 计算下一个版本
    return current`,
    hint:
      '用两个正则分别 fullmatch current 与每条提交：版本号 r"(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)"（用 [0-9] 而不是 \\d，避免全角数字）；提交标题可用 r"(feat|fix|docs|test|refactor|chore|build|ci|perf)(?:\\([a-z0-9_/-]+\\))?(!)?: \\S.*"，并额外检查 commit == commit.strip()。先校验完全部提交，再用 breaking / has_feature 两个布尔变量决定递增哪一段；commits 为空要在校验 current 之后直接返回 current。',
    solution: `import re

VERSION_PATTERN = re.compile(r'(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)')
COMMIT_PATTERN = re.compile(
    r'(feat|fix|docs|test|refactor|chore|build|ci|perf)'
    r'(?:\\([a-z0-9_/-]+\\))?'
    r'(!)?: \\S.*'
)


def next_release_version(current, commits):
    if not isinstance(current, str) or current != current.strip():
        raise ValueError('current version must be a canonical string')
    match = VERSION_PATTERN.fullmatch(current)
    if not match:
        raise ValueError('current version must be MAJOR.MINOR.PATCH')
    if not isinstance(commits, list):
        raise ValueError('commits must be a list')

    major, minor, patch = (int(part) for part in match.groups())
    if not commits:
        return current

    breaking = False
    has_feature = False
    for commit in commits:
        if not isinstance(commit, str) or commit != commit.strip():
            raise ValueError('commit subjects must be trimmed strings')
        parsed = COMMIT_PATTERN.fullmatch(commit)
        if not parsed:
            raise ValueError(f'invalid conventional commit: {commit!r}')
        commit_type, bang = parsed.group(1), parsed.group(2)
        if bang:
            breaking = True
        elif commit_type == 'feat':
            has_feature = True

    if breaking:
        return f'{major + 1}.0.0'
    if has_feature:
        return f'{major}.{minor + 1}.0'
    return f'{major}.{minor}.{patch + 1}'`,
    explanation:
      '约定式提交让提交标题成为机器可读的变更声明：feat 代表向后兼容的新功能，fix 等维护类型对应补丁版本，! 标记破坏性变更对应主版本。发布脚本据此统一计算版本号，人不必在发版前手动判断；先完整校验 current 与全部提交再计算，可以避免“列表一半合法、一半非法”时产出错误版本。真实项目还应结合 scope 生成变更日志，并让发布标签与构建产物绑定。',
    tests: [
      {
        name: '修复与文档提交递增 patch，feat 递增 minor 并清零 patch',
        code: `assert_eq(entry('1.4.2', ['fix(api): handle timeout', 'docs: update readme']), '1.4.3')
assert_eq(entry('1.4.2', ['fix: handle retry', 'feat(ui): add date filter', 'test: add cases']), '1.5.0')
assert_eq(entry('0.3.9', ['feat: support parquet export']), '0.4.0')`,
      },
      {
        name: '破坏性标记优先于 feat，支持有 scope 与无 scope',
        code: `assert_eq(entry('1.4.2', ['feat!: drop legacy endpoint']), '2.0.0')
assert_eq(entry('2.9.9', ['refactor(core)!: remove old queue', 'feat: new dashboard']), '3.0.0')
assert_eq(entry('1.4.2', ['fix(api)!: change error body', 'fix: minor cleanup']), '2.0.0')`,
      },
      {
        name: '空提交列表原样返回当前版本且不修改输入',
        code: `commits = []
assert_eq(entry('1.4.2', commits), '1.4.2')
assert_eq(commits, [])
items = ['feat(ci): cache dependencies', 'fix: skip docs job']
snapshot = list(items)
assert_eq(entry('2.0.0', items), '2.1.0')
assert_eq(items, snapshot)`,
      },
      {
        name: '非法版本号、非法提交格式与类型抛 ValueError',
        code: `for bad_version in ['1.4', '01.2.3', '1.02.3', 'v1.2.3', ' 1.2.3', '1.2.3 ', '1.2.3.4', '1.2.３', '１.2.3', '']:
    assert_raises(ValueError, entry, bad_version, ['fix: valid subject'])
for bad_commits in [
    'fix: not a list',
    [42],
    ['feat add feature'],
    ['Feat: uppercase type'],
    ['fix(API): uppercase scope'],
    ['fix(api):no space'],
    ['fix(api):  two spaces'],
    ['fix: '],
    ['wip: unknown type'],
    ['fix: trailing space '],
    [' fix: leading space'],
    ['feat: line\\nbreak'],
    ['chore:'],
]:
    assert_raises(ValueError, entry, '1.2.3', bad_commits)`,
      },
    ],
  },
]
