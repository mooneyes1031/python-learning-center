import type { Lesson } from '@/types/content'

export const dataLessons: Lesson[] = [
  {
    slug: 'python-files-paths',
    moduleId: 'data',
    order: 1,
    title: '文件、路径与编码：把边界处理干净',
    summary:
      '用 pathlib 表达路径，用显式编码读写文本，用 csv/json 处理结构化数据。理解原子写入与临时文件，避免半截文件、乱码和路径穿越。',
    minutes: 12,
    level: '入门',
    tags: ['pathlib', 'UTF-8', 'JSON', 'CSV'],
    objectives: [
      '用 pathlib 组合、解析和校验路径，不依赖字符串拼接',
      '在读写边界显式指定编码与换行，正确处理 JSON 和 CSV',
      '用临时文件 + 替换实现原子写入，避免进程中断留下半截文件',
    ],
    context: {
      scene: '报表任务每天把 JSON 写成 CSV 给财务。某天进程在写入途中被重启，文件只剩一半；另一台 Windows 机器打开后中文全是乱码，原因是读写都用了系统默认编码。',
      why: '文件是系统与外部世界交换数据最基础的边界；编码、换行、原子性和路径安全出问题，往往在很久以后才暴露。',
      where: '导入导出、日志归档、配置加载、批处理、对象存储下载、测试夹具。',
      role: '文件层把外部字节转成程序内部的结构化数据；边界干净，后续业务逻辑才可靠。',
    },
    plain: {
      oneLiner: 'pathlib 负责找路，open 负责开门，encoding 决定里面的文字怎么读。',
      analogy: '路径像地址，编码像语言。地址写对了但用错语言读，看到的还是天书。',
      misconception: '以为 Python 3 的字符串天然跨平台。实际上文本文件必须显式声明编码，CSV 还要处理换行和引号；否则在 Windows、容器和 CI 上行为可能不同。',
    },
    blocks: [
      {
        type: 'p',
        text: '`pathlib.Path` 用 `/` 组合路径，并提供 `.suffix`、`.stem`、`.parent`、`.resolve()` 等方法。路径是数据，不是字符串拼接游戏；跨平台代码尤其不要手写反斜杠。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'pathlib 的常用操作',
          code: `from pathlib import Path

root = Path('data')
report = root / 'reports' / '2026-12.csv'
print(report.name)        # 2026-12.csv
print(report.stem)        # 2026-12
print(report.suffix)      # .csv
print(report.parent)      # data/reports

report.parent.mkdir(parents=True, exist_ok=True)
report.write_text('id,total\\n1,99.50\\n', encoding='utf-8')
print(report.read_text(encoding='utf-8'))

# 只允许访问 uploads 目录内的文件：越界路径一律拒绝
def ensure_inside(base: Path, target: Path) -> Path:
    resolved = target.resolve()
    if resolved != base and base not in resolved.parents:
        raise ValueError('非法路径')
    return resolved

uploads = Path('uploads').resolve()
try:
    ensure_inside(uploads, uploads / '../../etc/passwd')
except ValueError as exc:
    print('已拦截:', exc)

for path in sorted(root.rglob('*.csv')):
    print(path)`,
        },
      },
      {
        type: 'plain',
        focus: '为什么 open 一定要写 encoding="utf-8"？',
        text: '不写编码时，Python 使用操作系统的默认编码；Windows 上可能是 GBK，Linux 容器里可能是 UTF-8，于是同一份文件在不同机器上读出不同结果。显式写死 UTF-8，边界行为才稳定。',
        terms: [
          { term: '编码 (encoding)', meaning: '字符与字节之间的映射规则；文本文件必须用同一种规则读写。' },
          { term: '换行 (newline)', meaning: 'CSV 和文本在 Windows 与 Unix 使用不同换行序列，csv 模块要求 newline=""。' },
          { term: '原子写入', meaning: '先写临时文件，成功后再整体替换目标文件，避免读者看到半截内容。' },
          { term: '路径穿越', meaning: '用户输入包含 ../ 跳出预期目录，读取或覆盖不该访问的文件。' },
        ],
        example: 'with open(path, "w", encoding="utf-8", newline="") as f: csv.writer(f).writerow(row)',
      },
      {
        type: 'h2',
        text: 'JSON 与 CSV：结构化数据的两个边界',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '安全地读写 JSON 与 CSV',
          code: `import csv
import json
from pathlib import Path

data = {'user': 'Ada', 'amount': 1234.5, 'tags': ['vip', 'cn']}
path = Path('data/order.json')
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')

loaded = json.loads(path.read_text(encoding='utf-8'))
print(loaded['user'])              # Ada

rows = [
    {'id': '1', 'name': 'Alice, Inc.', 'note': '含逗号\\n和换行'},
    {'id': '2', 'name': 'Bob', 'note': ''},
]
with open('data/orders.csv', 'w', encoding='utf-8', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['id', 'name', 'note'])
    writer.writeheader()
    writer.writerows(rows)

with open('data/orders.csv', encoding='utf-8', newline='') as f:
    for row in csv.DictReader(f):
        print(row['name'], repr(row['note']))`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要用 split(",") 解析 CSV',
        text: 'CSV 字段可以包含逗号、引号和换行，标准库 `csv` 会处理转义。手工 split 在真实数据上几乎一定会错位；输出同理，用 `csv.writer` 而不是 `",".join`。',
      },
      {
        type: 'h2',
        text: '原子写入：不要留下半截文件',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '临时文件 + os.replace',
          code: `import os
import tempfile
from pathlib import Path

def atomic_write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent, prefix=f'.{path.name}.', suffix='.tmp')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', newline='') as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, path)   # 同一文件系统内原子替换
    except BaseException:
        Path(tmp_name).unlink(missing_ok=True)
        raise

atomic_write_text(Path('data/state.json'), '{"version": 1}')
print(Path('data/state.json').read_text(encoding='utf-8'))`,
        },
      },
      {
        type: 'steps',
        items: [
          { title: '在入口统一编码', text: '所有文本文件显式 `encoding="utf-8"`；网络响应先确认字符集再解码。' },
          { title: '用结构模块处理结构', text: 'JSON 用 json，CSV 用 csv，路径用 pathlib；不要手写解析器和拼接器。' },
          { title: '写入采用临时文件', text: '需要覆盖重要文件时，先写临时文件并 fsync，再 `os.replace`。' },
          { title: '校验外部路径', text: '把用户输入解析为绝对路径后，确认它仍在允许的根目录内，并限制符号链接。' },
        ],
      },
    ],
    exercise: {
      question: '为什么读取 CSV 时要用 `open(..., encoding="utf-8", newline="")`？',
      hint: 'csv 模块如何处理换行和引号内的换行？',
      answer: 'CSV 允许字段内包含换行，csv 模块需要自己处理换行符。若让文本层自动转换 newline，可能破坏字段边界。`newline=""` 把换行控制交给 csv 模块，`encoding="utf-8"` 保证不同平台读取一致。',
    },
    deepDive: {
      extraMinutes: 5,
      scenario:
        '一个导出任务把 20 万行 CSV 写到目标路径。进程在写入过程中被容器重启，监控看到文件存在且大小不为 0，财务却只拿到一半数据；另一个任务把用户上传文件名直接拼到目录后打开，攻击者用 `../../` 覆盖了配置。',
      troubleshooting: [
        {
          symptom: '导出文件偶尔只有一半，或读的时候解析失败',
          plain: '写到一半被叫停，桌上留下的是半成品，但标签已经写上“完成”。',
          likelyCause: '直接覆盖目标文件写入，进程中断或磁盘满时留下不完整内容。',
          action: '写临时文件，flush + fsync 后用 `os.replace` 原子替换；读取方只读取目标文件，不要读取临时文件；失败时清理临时文件并保留旧版本。',
        },
        {
          symptom: '同一份中文 CSV 在 Windows 打开乱码，在 Linux 正常',
          likelyCause: '读写依赖系统默认编码，Windows 和 Linux 默认值不同。',
          action: '所有文本边界显式 UTF-8；Excel 若要求带 BOM 的 CSV，单独提供 `utf-8-sig` 导出，不要改变内部编码。',
        },
        {
          symptom: '用户上传路径导致读取到预期目录之外的文件',
          likelyCause: '把用户输入直接拼到路径中，没有规范化并校验根目录。',
          action: '使用服务端生成的存储键；用 `Path.resolve()` 后检查 `root in candidate.parents`；禁止或谨慎处理符号链接；对文件名做白名单和长度限制。',
        },
      ],
      checklist: [
        { text: '所有 open 都有显式 encoding', note: '包括测试和脚本；搜索 `open(` 检查遗漏。' },
        { text: 'CSV 使用 newline="" 和 csv 模块', note: '输入输出都不要手工 split/join。' },
        { text: '重要文件采用原子替换', note: '先写临时文件，再 os.replace；失败时清理临时文件。' },
        { text: '外部路径经过根目录校验', note: '使用 resolve 后的路径比较，而不是只检查字符串是否包含 ..。' },
      ],
      exercises: [
        {
          question: '`Path("data") / ".." / "etc" / "passwd"` 一定不安全吗？',
          hint: '需要看它最终解析到哪里，以及允许的根目录是什么。',
          answer: '路径本身只是表达；风险在于它是否跳出了允许的根目录。应 resolve 后检查它是否仍在预期根目录内，并考虑符号链接和大小写。不能只凭字符串包含 `..` 判断。',
        },
        {
          question: '为什么 `json.dump` 时常用 `ensure_ascii=False`？',
          hint: '默认会把中文转成什么？',
          answer: '默认 `ensure_ascii=True` 会把非 ASCII 字符转成 `\\uXXXX` 转义，文件仍合法但人不可读。`ensure_ascii=False` 直接写 UTF-8 中文，便于查看；要确保目标消费方按 UTF-8 读取。',
        },
      ],
      references: [
        { label: 'pathlib：面向对象的文件系统路径', url: 'https://docs.python.org/3/library/pathlib.html' },
        { label: 'csv：CSV 文件读写', url: 'https://docs.python.org/3/library/csv.html' },
      ],
    },
  },
  {
    slug: 'python-sql-sqlite',
    moduleId: 'data',
    order: 2,
    title: 'SQL、sqlite3 与事务：让数据在并发下正确',
    summary:
      '参数化查询防注入，事务保证原子性，索引决定查询是否随数据量退化。用 sqlite3 理解这些原则，再迁移到 PostgreSQL 时不会只换驱动。',
    minutes: 13,
    level: '进阶',
    tags: ['SQL', 'sqlite3', '事务', '索引'],
    objectives: [
      '使用参数化 SQL 和行工厂，安全地读写 sqlite3 数据库',
      '用事务、唯一约束和条件更新处理并发与幂等',
      '通过 EXPLAIN 与复合索引判断查询是否走对路径',
    ],
    context: {
      scene: '库存服务先 SELECT 库存再 UPDATE 扣减，压测时超卖；另一个接口把用户输入拼进 ORDER BY，安全扫描直接报 SQL 注入；数据涨到百万行后，列表页越来越慢。',
      why: '数据库是大多数业务的事实来源，事务边界和查询计划错了，应用层再优雅也救不回来。',
      where: '用户、订单、库存、账本、审计日志、任务状态和任何需要持久化的业务。',
      role: '数据库负责持久化、并发控制和约束；应用层负责组织事务，但不能替代数据库的原子性保证。',
    },
    plain: {
      oneLiner: 'SQL 是跟数据库下指令，事务是把几条指令打包成“要么全成、要么全不成”。',
      analogy: '转账不能先扣我的钱再失败于加你的钱；事务像把两步锁在一个不可分割的操作里。',
      misconception: '以为用了 ORM 就不会有 SQL 注入或并发问题。ORM 仍可能拼接原生 SQL，事务和锁仍需要你决定边界。',
    },
    blocks: [
      {
        type: 'p',
        text: 'sqlite3 默认在事务中执行修改，但 Python 3.12 起连接行为更严格；显式 `with conn:` 可以提交或回滚一组语句。查询参数使用 `?` 占位，绝不要把值格式化进 SQL 字符串。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '连接、参数化与事务',
          code: `import sqlite3

conn = sqlite3.connect('shop.db')
conn.row_factory = sqlite3.Row
conn.execute('PRAGMA foreign_keys = ON')

conn.executescript('''
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  stock INTEGER NOT NULL CHECK (stock >= 0),
  version INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);
''')

with conn:
    conn.execute('INSERT OR IGNORE INTO products (id, name, stock) VALUES (?, ?, ?)', (1, 'Python 书', 5))

# 参数化查询：值永远通过占位符传入
rows = conn.execute('SELECT id, name, stock FROM products WHERE stock > ?', (0,)).fetchall()
print([dict(row) for row in rows])

# 扣库存：判断和写入放在同一条原子 UPDATE 里
with conn:
    cursor = conn.execute(
        'UPDATE products SET stock = stock - ?, version = version + 1 WHERE id = ? AND stock >= ?',
        (2, 1, 2),
    )
    if cursor.rowcount != 1:
        raise ValueError('库存不足或商品不存在')
    conn.execute('INSERT INTO orders (product_id, quantity) VALUES (?, ?)', (1, 2))

print(conn.execute('SELECT stock FROM products WHERE id = 1').fetchone()[0])  # 3
conn.close()`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '表名、列名和排序方向不能用占位符',
        text: '占位符只能传值，不能传 SQL 标识符。动态排序字段必须用白名单映射：`{"name": "name", "created": "created_at"}`，绝不能把用户输入直接拼进 SQL。',
      },
      {
        type: 'plain',
        focus: '为什么先查再改会超卖？',
        text: '两个请求可能同时读到库存 1，然后都认为“还够”，各自写回 0。把条件写进 UPDATE 的 WHERE，数据库会在同一原子操作里判断并修改，只有一个请求能成功。',
        terms: [
          { term: '事务 (transaction)', meaning: '一组要么全部提交、要么全部回滚的数据库操作。' },
          { term: '隔离级别', meaning: '事务之间能看到彼此哪些未提交/已提交数据，影响并发异常。' },
          { term: '索引', meaning: '加速查找的数据结构；不是越多越好，会增加写入和存储成本。' },
          { term: 'N+1 查询', meaning: '先查 N 条主记录，再为每条单独查关联数据，造成大量往返。' },
        ],
        example: 'UPDATE products SET stock = stock - 1 WHERE id = 1 AND stock >= 1，检查 rowcount 判断是否扣减成功。',
      },
      {
        type: 'h2',
        text: '索引与查询计划',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '为过滤 + 排序建立复合索引',
          code: `conn = sqlite3.connect('shop.db')
conn.row_factory = sqlite3.Row

conn.execute('''
CREATE TABLE IF NOT EXISTS orders_log (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL
)
''')
conn.execute('CREATE INDEX IF NOT EXISTS idx_orders_owner_created ON orders_log(owner_id, created_at DESC)')

plan = conn.execute(
    'EXPLAIN QUERY PLAN SELECT * FROM orders_log WHERE owner_id = ? ORDER BY created_at DESC LIMIT 20',
    (7,),
).fetchall()
for row in plan:
    print(tuple(row))
# 理想情况下能看到使用 idx_orders_owner_created，而不是全表扫描 + 临时排序

# 避免 N+1：一次查出所有需要的关联行
# 先取订单，再用 IN 批量取用户，而不是在循环里逐条查询
conn.close()`,
        },
      },
      {
        type: 'table',
        head: ['问题', '错误做法', '更安全的做法'],
        rows: [
          ['SQL 注入', 'f"SELECT ... WHERE name = {name}"', '占位符 + 参数元组'],
          ['超卖', '先 SELECT 库存再无条件 UPDATE', '带条件的原子 UPDATE 或行锁'],
          ['重复下单', '应用层先查再插入', '唯一约束 + 幂等键，捕获冲突'],
          ['深分页', 'OFFSET 100000', '基于稳定排序键的游标分页 + 索引'],
          ['慢列表', '给每一列都建单列索引', '按实际查询建复合索引并看 EXPLAIN'],
        ],
      },
      {
        type: 'list',
        items: [
          '事务里不要做网络请求、发邮件或调用慢速外部 API，避免长时间持锁。',
          'SQLite 适合单机和小规模；生产并发写入需要评估 WAL、忙等待和迁移到 PostgreSQL。',
          '连接和游标要及时关闭；Web 服务使用连接池，并设置超时和最大连接数。',
          '迁移脚本要可重复执行或带版本号，不能靠手工改生产库。',
        ],
      },
    ],
    exercise: {
      question: '为什么 `SELECT stock` 后再 `UPDATE stock = stock - 1` 在并发下可能超卖？如何用一条 SQL 修复？',
      hint: '把判断条件放进 UPDATE。',
      answer: '两个请求可能同时读到相同库存并都通过检查。应使用 `UPDATE products SET stock = stock - 1 WHERE id = ? AND stock >= 1`，再检查受影响行数是否为 1；失败表示库存不足，整个事务回滚。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '订单列表接口在测试环境很快，上线三个月后 P95 从 80ms 涨到 2s。慢查询日志显示它按 owner_id 过滤、按 created_at 倒序取 20 条，但只有 created_at 单列索引；同时接口为每条订单单独查一次用户，20 条订单变成 21 次查询。',
      troubleshooting: [
        {
          symptom: '压测时出现超卖或库存变负数',
          likelyCause: '读取和扣减分成两步，中间没有锁或原子条件。',
          action: '用带库存条件的 UPDATE 并检查 rowcount，或 `SELECT ... FOR UPDATE` 锁行；确保事务隔离级别和重试策略明确。',
        },
        {
          symptom: '接口返回 500，日志里是 sqlite3.OperationalError: database is locked',
          likelyCause: '多个写事务同时持有锁，或长事务没有及时提交；连接超时设置过短。',
          action: '缩短事务、避免在事务中做慢操作；开启 WAL 并设置 busy_timeout；写操作串行化或迁移到支持更高并发的数据库。',
        },
        {
          symptom: '数据量增长后列表查询越来越慢',
          likelyCause: '缺少匹配过滤和排序的复合索引，或者存在 N+1 查询。',
          action: '建立 `(owner_id, created_at DESC)` 复合索引，用 EXPLAIN 验证；批量加载关联数据；限制分页大小并改用游标分页。',
        },
      ],
      checklist: [
        { text: '所有 SQL 值都通过参数传入', note: '搜索 f-string、% 和 format 拼接 SQL 的代码。' },
        { text: '写操作有明确事务边界', note: '失败能回滚，事务内不包含网络调用和长计算。' },
        { text: '关键业务有数据库约束', note: '唯一键、外键、CHECK 约束比应用层 if 更可靠。' },
        { text: '列表查询有 EXPLAIN 记录', note: '至少覆盖首页、深页和大租户；关注全表扫描和临时排序。' },
      ],
      exercises: [
        {
          question: '为什么把用户输入直接拼进 ORDER BY 仍然有注入风险，即使它看起来只是一个列名？',
          hint: 'SQL 解析器如何区分标识符和值？',
          answer: '占位符只能绑定值，标识符必须直接出现在 SQL 文本里。攻击者可以构造 `name; DROP TABLE ...` 或利用注释改变语句结构。动态列名和排序方向必须用白名单映射，不能直接拼接。',
        },
        {
          question: '唯一约束如何帮助实现幂等下单？',
          hint: '同一个幂等键第二次插入会发生什么？',
          answer: '给幂等键加唯一约束，第一次插入成功；重复请求插入会触发冲突，应用捕获后查询并返回第一次的结果，而不是再创建一单。并发请求也只有一个能成功插入。',
        },
      ],
      references: [
        { label: 'sqlite3 官方文档', url: 'https://docs.python.org/3/library/sqlite3.html' },
        { label: 'SQLite 查询计划', url: 'https://www.sqlite.org/optoverview.html' },
      ],
    },
  },
  {
    slug: 'python-data-pipeline',
    moduleId: 'data',
    order: 3,
    title: '数据清洗与聚合：从原始行到可信报表',
    summary:
      '把解析、校验、聚合和输出拆成可测试的步骤。用生成器控制内存，用 Counter/defaultdict 做统计，用 Decimal 处理金额，并为坏数据留下可追踪的报告。',
    minutes: 12,
    level: '进阶',
    tags: ['ETL', '聚合', '生成器', 'Decimal'],
    objectives: [
      '设计解析、校验、聚合、输出分离的数据管线',
      '用 Counter、defaultdict 和 heapq 完成常见统计而不写 O(n²) 循环',
      '记录坏数据行号与原因，避免宽泛异常静默丢数据',
    ],
    context: {
      scene: '运营要一份按城市统计的销售额报表。脚本一开始把所有 CSV 读进列表，再在一个大循环里解析、清洗、求和、格式化，遇到一行坏数据就整体失败；改成跳过坏行后，又没人知道到底少了多少订单。',
      why: '真实数据永远有缺失、格式错误和重复；管线需要可观测、可重跑，而不是“跑完就算”。',
      where: '报表、对账、数据迁移、日志分析、埋点清洗、批量导入和导出。',
      role: '数据管线把不可信的外部输入逐步转换为经过验证的、可解释的业务结果。',
    },
    plain: {
      oneLiner: '数据管线像流水线：每站只做一件事，坏件放进旁边的问题箱，好件继续往前走。',
      analogy: '洗菜、切菜、下锅分开做，比把所有步骤塞进一个大盆更容易发现哪一步出了问题。',
      misconception: '以为“跳过坏数据”就是健壮。没有计数、行号和原因，跳过等于悄悄丢钱；真正的健壮是能报告、能重试、能定位。',
    },
    blocks: [
      {
        type: 'p',
        text: '一条可维护的管线通常有四层：读取原始行、解析成字段、校验业务规则、聚合输出。每一层都有明确输入输出，坏数据在解析或校验层被捕获并记录，而不是让异常穿透整个任务。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '流式解析 + 校验 + 聚合',
          code: `import csv
from collections import Counter, defaultdict
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Iterable, Iterator

@dataclass(frozen=True)
class Sale:
    order_id: str
    city: str
    amount: Decimal

@dataclass(frozen=True)
class BadRow:
    line: int
    reason: str
    raw: str

def parse_rows(lines: Iterable[str]) -> Iterator[Sale | BadRow]:
    reader = csv.DictReader(lines)
    for line_no, row in enumerate(reader, start=2):
        try:
            order_id = (row.get('order_id') or '').strip()
            city = (row.get('city') or '').strip()
            if not order_id or not city:
                raise ValueError('缺少 order_id 或 city')
            amount = Decimal((row.get('amount') or '').strip())
            if amount <= 0:
                raise ValueError('金额必须大于 0')
            yield Sale(order_id, city, amount)
        except (ValueError, InvalidOperation) as exc:
            yield BadRow(line_no, str(exc), str(row))

def aggregate(sales: Iterable[Sale]) -> dict[str, Decimal]:
    totals: dict[str, Decimal] = defaultdict(Decimal)
    for sale in sales:
        totals[sale.city] += sale.amount
    return dict(sorted(totals.items(), key=lambda item: item[1], reverse=True))

lines = [
    'order_id,city,amount',
    'A1,上海,99.50',
    'A2,北京,120.00',
    'A3,,80.00',
    'A4,上海,abc',
]
parsed = list(parse_rows(lines))
sales = [item for item in parsed if isinstance(item, Sale)]
bad = [item for item in parsed if isinstance(item, BadRow)]
print(aggregate(sales))       # {'北京': Decimal('120.00'), '上海': Decimal('99.50')}
print([(row.line, row.reason) for row in bad])
print('成功', len(sales), '失败', len(bad), '总计', len(parsed))`,
        },
      },
      {
        type: 'plain',
        focus: '为什么不把数据全部读进内存？',
        text: '当文件从几 MB 变成几十 GB，列表会同时保存所有行，内存随文件大小线性增长。生成器每次只保留当前行和聚合结果，内存与文件大小基本无关。',
        terms: [
          { term: 'ETL', meaning: '抽取、转换、加载；数据从源系统流向分析或业务系统的过程。' },
          { term: '幂等', meaning: '同一批输入重复运行，不会产生重复结果或重复副作用。' },
          { term: '坏数据报告', meaning: '记录失败行号、原始内容和原因，供人工修复或重跑。' },
          { term: '聚合', meaning: '把多条明细压缩成统计结果，例如按城市求和、按小时计数。' },
        ],
        example: '用 `Counter` 统计状态码分布，用 `defaultdict(Decimal)` 按城市累加金额，用 `heapq.nlargest` 取金额最高的 N 条。',
      },
      {
        type: 'h2',
        text: '去重、分组与 Top N',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '常用聚合工具',
          code: `from collections import Counter, defaultdict
import heapq

events = [
    {'user': 'ada', 'path': '/home', 'ms': 12},
    {'user': 'bob', 'path': '/orders', 'ms': 880},
    {'user': 'ada', 'path': '/orders', 'ms': 420},
]

# 计数
print(Counter(event['path'] for event in events))
# Counter({'/orders': 2, '/home': 1})

# 分组
by_user = defaultdict(list)
for event in events:
    by_user[event['user']].append(event['ms'])
print(dict(by_user))  # {'ada': [12, 420], 'bob': [880]}

# Top N：只保留 N 条，内存 O(N)
slowest = heapq.nlargest(2, events, key=lambda event: event['ms'])
print([event['path'] for event in slowest])  # ['/orders', '/orders']

# 保序去重（元素可哈希）
items = ['a', 'b', 'a', 'c', 'b']
print(list(dict.fromkeys(items)))  # ['a', 'b', 'c']`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要用一个宽泛的 except 吞掉整条管线',
        text: '`except Exception: continue` 会把字段改名、编码错误、甚至代码 bug 都当成坏数据跳过。只捕获你能解释并记录的异常；对未知异常让它失败并告警。',
      },
      {
        type: 'steps',
        items: [
          { title: '先定义可信输出的形状', text: '输出字段、类型、精度、空值规则和排序方式写清楚，再写解析。' },
          { title: '逐层转换', text: '原始行 → 字段 → 已校验记录 → 聚合结果；每层都能单独测试。' },
          { title: '错误与成功分开', text: '坏行写入错误报告并计数；成功行进入下一步。阈值超限时让任务失败。' },
          { title: '用样例锁住边界', text: '空文件、只有表头、金额为 0、重复订单、中文和带引号字段都要有测试。' },
        ],
      },
    ],
    exercise: {
      question: '一个导入任务显示“成功”，但实际入库 0 条。你会先检查哪三件事？',
      hint: '解析、校验、异常处理。',
      answer: '第一，原始输入是否真的被读到（文件路径、编码、空文件）；第二，解析后成功与失败计数分别是多少；第三，是否有宽泛 except 把错误吞掉。用行号、失败原因和总行数断言成功数 + 失败数 = 总行数。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '财务对账发现某城市销售额少了 12 万。日志只有一句“导入完成，共处理 0 行错误”。排查后发现上游把金额列从 `amount` 改名为 `total`，解析器对缺失字段返回空串，Decimal 解析失败被宽泛异常跳过，所有行都被当成坏数据，但任务仍以 0 退出码结束。',
      troubleshooting: [
        {
          symptom: '任务显示成功，但结果为空或明显偏少',
          likelyCause: '宽泛异常吞掉了全部行，或者字段名变化导致解析失败；没有成功/失败计数。',
          action: '记录总行数、成功数、失败数和前几条失败原因；断言成功数 + 失败数 = 总行数；失败比例超过阈值时以非零退出码结束。',
        },
        {
          symptom: '金额汇总差几分钱',
          likelyCause: '使用 float 累加金额，二进制浮点误差在多次运算后累积。',
          action: '金额从字符串构造 Decimal，统一精度和舍入规则；展示时 quantize 到两位小数；测试覆盖 0.1 + 0.2 类边界。',
        },
        {
          symptom: '大文件处理时内存不断上涨',
          likelyCause: '把整个文件 read()/readlines() 或把每条结果 append 到列表。',
          action: '逐行迭代文件，使用生成器管线；聚合只保留计数、累加器或 `heapq.nlargest`；需要多次遍历时重新打开文件或写中间结果。',
        },
      ],
      checklist: [
        { text: '成功数 + 失败数 = 总行数', note: '在任务结束前断言，防止静默丢数据。' },
        { text: '坏数据报告包含行号、原因和原始内容', note: '敏感字段脱敏；报告可下载或写入单独文件。' },
        { text: '金额和比例使用精确类型与明确舍入', note: 'Decimal 从字符串构造，展示层统一格式化。' },
        { text: '任务可重复运行且结果幂等', note: '使用批次键或唯一约束，重跑不会重复累加。' },
      ],
      exercises: [
        {
          question: '按城市聚合时，为什么用 `defaultdict(Decimal)` 而不是 `defaultdict(float)`？',
          hint: '想想 float 与 Decimal 在十进制小数上的差异。',
          answer: 'float 无法精确表示十进制小数，多次累加后会出现 0.01 级误差。Decimal 按十进制规则计算，更适合金额；从字符串构造并统一 quantize。',
        },
        {
          question: '如果一份数据需要按订单号去重，但订单号列可能有空格和大小写差异，应该在哪一步处理？',
          hint: '在解析/规范化层，而不是聚合层临时判断。',
          answer: '在解析层统一规范化订单号（strip、upper/lower），再做去重；把规范化函数写成纯函数并测试。聚合层只接收已经规范化的键，避免同一实体被拆成多个。',
        },
      ],
      references: [
        { label: 'collections：Counter 与 defaultdict', url: 'https://docs.python.org/3/library/collections.html' },
        { label: 'decimal：十进制精确运算', url: 'https://docs.python.org/3/library/decimal.html' },
      ],
    },
  },
]
