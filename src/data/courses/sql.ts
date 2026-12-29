import type { Lesson } from '@/types/content'

export const sqlLessons: Lesson[] = [
  {
    slug: 'python-sql-window-cte',
    moduleId: 'sql',
    order: 1,
    title: '窗口函数与 CTE：在 SQL 里做排名、累计与留存',
    summary:
      '窗口函数在不合并明细行的前提下计算分区累计、排名与前后行对比；CTE 把多层嵌套子查询拆成有名字的步骤。用 sqlite3 实跑窗口 SQL，为报表、留存和看板指标打底。',
    minutes: 14,
    level: '进阶',
    tags: ['SQL', '窗口函数', 'CTE', 'sqlite3'],
    objectives: [
      '说清 GROUP BY 与窗口函数的区别，按场景选择聚合方式',
      '用 PARTITION BY、ORDER BY 与 ROWS/RANGE 帧写出可复现的累计与排名',
      '用 DENSE_RANK、LAG/LEAD 与条件聚合处理并列、环比和留存',
      '用 CTE 拆分复杂查询，并避免重复计算、缺少排序键等常见错误',
    ],
    context: {
      scene:
        '经营看板需要每个区域每天的净收入、区域累计、按金额的排名以及相对上一笔订单的变化。分析师先用自连接和嵌套子查询拼出结果，数据一多查询就超时；更糟的是两笔金额相同的大单排名时有时无，同一份 SQL 跑出两种名次。',
      why: '窗口函数是报表 SQL 的分水岭：它保留了每一行明细，又能跨行计算累计、排名和环比。不会窗口函数，就只能把排序和累计搬到 Python 里循环，既慢又难复用。',
      where: '经营日报、留存与复购、排行榜、同环比、去重取最新一条、对账差异定位。',
      role: '窗口函数与 CTE 处在“明细数据”和“业务指标”之间，把口径直接写进 SQL，让看板、导出和离线复算使用同一套定义。',
    },
    plain: {
      oneLiner: '窗口函数是在每一行旁边加一列小计，CTE 是给查询步骤起名字。',
      analogy: '像一张成绩单：GROUP BY 是把全班并成一行总分，窗口函数是保留每个学生，同时在旁边一列写出他的班级排名和全班累计。',
      misconception:
        '以为排名并列时 ROW_NUMBER 和 DENSE_RANK 结果一样，或者以为 CTE 是临时表可以跨语句复用。ROW_NUMBER 遇到并列会任意编号，CTE 默认只在当前语句内有效，也不保证只计算一次。',
    },
    blocks: [
      {
        type: 'p',
        text: '普通 `GROUP BY` 会把多行压成一行；窗口函数用 `OVER (...)` 定义一个“窗口”，在不减少行数的前提下，为每一行计算分区内的聚合、排名或偏移。`PARTITION BY` 决定按什么分组，`ORDER BY` 决定窗口内的顺序，缺少明确的顺序就没有稳定的累计和排名。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '在 sqlite3 里跑通窗口函数',
          code: `import sqlite3

conn = sqlite3.connect(':memory:')
conn.execute(
    'CREATE TABLE sales (id INTEGER PRIMARY KEY, region TEXT NOT NULL, amount_cents INTEGER NOT NULL)'
)
conn.executemany(
    'INSERT INTO sales (id, region, amount_cents) VALUES (?, ?, ?)',
    [
        (1, '华东', 12000),
        (2, '华南', 8000),
        (3, '华东', 20000),
        (4, '华东', 20000),
        (5, '华南', 3000),
    ],
)

rows = conn.execute(
    '''
    WITH ranked AS (
        SELECT id, region, amount_cents,
               SUM(amount_cents) OVER (ORDER BY id) AS running_total,
               SUM(amount_cents) OVER (PARTITION BY region ORDER BY id) AS region_running_total
        FROM sales
    )
    SELECT id, region, running_total, region_running_total,
           DENSE_RANK() OVER (PARTITION BY region ORDER BY amount_cents DESC) AS amount_rank,
           LAG(amount_cents) OVER (PARTITION BY region ORDER BY id) AS prev_amount
    FROM ranked
    ORDER BY id
    '''
).fetchall()
for row in rows:
    print(row)
conn.close()`,
        },
      },
      {
        type: 'plain',
        focus: '窗口函数和 GROUP BY 到底差在哪？',
        text: 'GROUP BY 把一组行折叠成一行汇总，适合“每个区域一共多少钱”；窗口函数保留每一行明细，适合“每一笔订单发生时，这个区域已经累计了多少钱”。需要明细和汇总同框时用窗口函数，只需要每组一行时用 GROUP BY。',
        terms: [
          { term: '窗口 (window)', meaning: '由 OVER() 定义的一组相关行；当前行可以看到窗口内的其他行。' },
          { term: '分区 (PARTITION BY)', meaning: '窗口内先按这些列分组，每组独立计算排名或累计。' },
          { term: '帧 (frame)', meaning: '窗口内参与计算的行范围；有 ORDER BY 时默认是从分区第一行到当前行，可用 ROWS BETWEEN 精确控制。' },
          { term: 'CTE', meaning: 'WITH 子句定义的命名查询块，让多步 SQL 像流水线一样按名字引用。' },
        ],
        example: "SUM(amount_cents) OVER (PARTITION BY region ORDER BY created_at, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)",
      },
      {
        type: 'h2',
        text: 'CTE：把嵌套子查询拆成可读的步骤',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '多层 CTE 计算分类占比与环比',
          code: `import sqlite3

conn2 = sqlite3.connect(':memory:')
conn2.execute(
    'CREATE TABLE sales (id INTEGER PRIMARY KEY, region TEXT NOT NULL, amount_cents INTEGER NOT NULL)'
)
conn2.executemany(
    'INSERT INTO sales (id, region, amount_cents) VALUES (?, ?, ?)',
    [(1, '华东', 12000), (2, '华南', 8000), (3, '华东', 20000), (4, '华东', 20000), (5, '华南', 3000)],
)
summary = conn2.execute(
    '''
    WITH region_totals AS (
        SELECT region, SUM(amount_cents) AS total_cents
        FROM sales
        GROUP BY region
    ),
    grand_total AS (
        SELECT SUM(amount_cents) AS total_cents FROM sales
    )
    SELECT r.region,
           r.total_cents,
           ROUND(r.total_cents * 1.0 / g.total_cents, 4) AS share
    FROM region_totals AS r
    CROSS JOIN grand_total AS g
    ORDER BY r.total_cents DESC, r.region
    '''
).fetchall()
print(summary)
conn2.close()`,
        },
      },
      {
        type: 'table',
        head: ['函数 / 写法', '保留明细行', '典型场景', '注意点'],
        rows: [
          ['ROW_NUMBER()', '是', '分页、每组取最新一条', '并列时编号任意，必须补唯一排序键'],
          ['RANK() / DENSE_RANK()', '是', '排行榜、并列名次', 'RANK 跳号，DENSE_RANK 不跳号'],
          ['SUM / AVG OVER', '是', '累计收入、移动平均', '明确 ORDER BY 与帧范围'],
          ['LAG / LEAD', '是', '环比、上一次状态、留存', '首尾行返回 NULL，用 COALESCE 处理'],
          ['FIRST_VALUE / LAST_VALUE', '是', '分区首尾对比', 'LAST_VALUE 默认帧到当前行，需改帧'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '并列排名与重复计算',
        text: '`ROW_NUMBER()` 遇到相同金额时结果取决于扫描顺序，跨次运行可能不稳定；排行榜应使用 `DENSE_RANK()` 或显式补充 `id` 作为稳定排序键。另外，CTE 被引用多次时不保证只计算一次，复杂聚合可先物化到临时表并加唯一键。',
      },
      {
        type: 'steps',
        items: [
          { title: '先写明细 CTE', text: '把过滤和字段清洗放进第一个 CTE，确保后续窗口计算面对的是干净、口径统一的明细。' },
          { title: '再分区与排序', text: '每个窗口都写清 `PARTITION BY` 和唯一稳定的 `ORDER BY`，累计默认帧是否包含并列值要显式确认。' },
          { title: '外层做筛选', text: '窗口函数不能直接出现在 WHERE 中，需要先放在 CTE 里，再在外层按排名或累计值过滤。' },
          { title: '用边界数据验收', text: '至少测试空表、单行、并列金额和跨分区四类数据，并与 Python 或 DuckDB 复算结果比对。' },
        ],
      },
    ],
    exercise: {
      question: '为什么 `ROW_NUMBER() OVER (PARTITION BY region ORDER BY amount_cents DESC)` 在同一区域出现两笔相同金额时可能给出不稳定结果？应该怎么改？',
      hint: '当 ORDER BY 的键不唯一时，数据库无法决定并列行的先后顺序。',
      answer: '窗口的 ORDER BY 只按金额排序，金额相同的行之间没有定义顺序，数据库可以按扫描顺序任意编号，跨次执行或数据插入顺序变化时名次就会变化。若业务要并列同名次，应使用 `DENSE_RANK()` 或 `RANK()`；若必须唯一编号，应在 ORDER BY 后补充唯一列（如 `id DESC`）作为稳定的 tie-breaker，并在需求里写清并列规则。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一张报表 SQL 先按区域算累计，再在外层用 `WHERE running_total >= 100000` 过滤，结果数据库报错；改成子查询后查询耗时 40 秒，因为同一个 CTE 被自连接引用了三次，每次都重新扫描了 300 万行销售明细。最终团队把口径拆成两个 CTE，先过滤有效订单，再在物化临时表上计算窗口指标。',
      troubleshooting: [
        {
          symptom: 'SQL 报错 “window functions are not allowed in WHERE”',
          likelyCause: '在 WHERE 子句中直接引用了窗口函数，而窗口计算发生在 WHERE 与 GROUP BY 之后。',
          action: '把窗口函数放进 CTE 或子查询，在外层 WHERE 中按别名过滤；同时确认过滤条件符合业务口径，例如先过滤退款或取消订单再计算累计。',
        },
        {
          symptom: '同一份排行榜 SQL 跑出的名次前后不一致',
          likelyCause: '窗口 ORDER BY 存在并列值，却用了 ROW_NUMBER 且没有唯一排序键。',
          action: '需要并列名次时改用 RANK 或 DENSE_RANK；需要唯一序号时补充主键或时间戳作为第二排序键，并在测试里覆盖并列金额。',
        },
        {
          symptom: '窗口查询比预期慢很多，重复扫描大表',
          likelyCause: '多个 CTE 相互引用或自连接，数据库没有把 CTE 物化，窗口排序多次执行。',
          action: '先用 EXPLAIN 查看节点与扫描次数；把公共过滤结果物化为临时表并建索引，或在同一个 SELECT 中合并多个窗口函数避免重复排序。',
        },
      ],
      checklist: [
        { text: '每个窗口都有明确 PARTITION BY 与排序键', note: '没有分区或排序的窗口往往会在数据增长后产生不稳定结果。' },
        { text: '并列排名规则已写入需求与测试', note: '区分 ROW_NUMBER、RANK 与 DENSE_RANK，至少准备一组并列数据用例。' },
        { text: '累计与移动窗口显式声明帧范围', note: '默认 RANGE 帧会把并列 ORDER BY 值一起纳入，若需要逐行累计请用 ROWS。' },
        { text: 'CTE 过滤顺序能减少窗口输入行数', note: '把有效状态、时间范围过滤尽量前置，并在 EXPLAIN 中核对扫描行数。' },
      ],
      exercises: [
        {
          question: '要计算每个区域按 `created_at` 升序的“上一笔订单金额”，但 `created_at` 可能重复，SQL 应该怎么写才稳定？',
          hint: '窗口排序可以包含多个键。',
          answer: '在窗口里使用 `LAG(amount_cents) OVER (PARTITION BY region ORDER BY created_at, id)`，补上唯一的 `id` 作为 tie-breaker；同时明确按 created_at 先后比较，避免同秒订单在不同执行计划下顺序漂移。',
        },
        {
          question: '`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` 与默认帧在什么情况下结果不同？',
          hint: '想想 ORDER BY 列出现重复值时，RANGE 如何处理并列行。',
          answer: '当 ORDER BY 的值唯一时两者通常一致；当 ORDER BY 列出现重复值时，默认的 RANGE 帧会把所有排序值相同的行作为一个 peer 组一起纳入累计，导致并列行拿到相同的累计值，而 ROWS 只按物理行逐行累加。需要严格逐行累计时显式写 ROWS。',
        },
      ],
      references: [
        { label: 'PostgreSQL：Window Functions 教程', url: 'https://www.postgresql.org/docs/current/tutorial-window.html' },
        { label: 'SQLite：Window Functions', url: 'https://www.sqlite.org/windowfunctions.html' },
        { label: 'PostgreSQL：WITH Queries（CTE）', url: 'https://www.postgresql.org/docs/current/queries-with.html' },
      ],
    },
  },
  {
    slug: 'python-sql-modeling-indexes',
    moduleId: 'sql',
    order: 2,
    title: '关系建模与索引：从 ER 图到查询计划',
    summary:
      '先写清实体、关系、主外键与约束，再为真实查询设计复合索引。用 sqlite3 的 EXPLAIN QUERY PLAN 观察最左前缀、覆盖索引与全表扫描，理解索引为什么不是越多越好。',
    minutes: 14,
    level: '进阶',
    tags: ['SQL', '关系建模', '索引', 'EXPLAIN'],
    objectives: [
      '把业务规则落成主键、外键、唯一约束与 CHECK 约束，而不是只靠应用层校验',
      '区分 1NF、2NF、3NF 与有意识的冗余设计，解释范式化对一致性的价值',
      '按等值列在前、范围与排序列在后的原则设计复合索引',
      '读懂 EXPLAIN QUERY PLAN 并识别索引失效、写放大与冗余索引',
    ],
    context: {
      scene:
        '账户流水表上线半年后涨到 800 万行，用户查看“某个账户最近 20 条流水”的接口却要 700 毫秒。团队已经在 account_id 和 created_at 上各建了一个单列索引，但查询计划仍然先扫描再排序；另一张订单表允许同一个 SKU 重复出现，导致按 SKU 汇总时金额翻倍，因为建表时没有唯一约束。',
      why: '表结构决定了哪些错误根本写不进去，索引决定了查询在数据量增长后还能不能稳定响应。这两件事都应该在写业务代码之前想清楚，而不是等上线后靠加缓存补救。',
      where: '账户流水、订单与订单明细、幂等键、库存扣减、审计日志，以及所有需要按条件筛选、排序与分页的查询。',
      role: '关系模型与索引是数据库层的“契约 + 高速公路”：约束守住正确性，索引让事务与报表在并发和大数据量下仍然可预期。',
    },
    plain: {
      oneLiner: '表结构负责不让脏数据进来，索引负责让查得快。',
      analogy: '表结构像图书馆的编目规则，规定每本书必须有一个唯一编号；索引像按“作者 + 出版年份”排好的卡片盒，只查年份时不从第一张卡片开始翻，就只能从头扫。',
      misconception:
        '以为索引越多查询越快，或者以为在每列上单独建索引就等于给组合查询优化。复合索引遵循最左前缀，单列索引通常无法同时支撑“等值过滤 + 排序”；索引还会拖慢写入并占用磁盘。',
    },
    blocks: [
      {
        type: 'p',
        text: '关系建模的第一步不是画表，而是列不变量：哪些组合唯一、哪些字段不能为空、金额必须为正、状态只能取有限值。把这些规则写成数据库约束，即使脚本、后台任务或多个服务同时写入，错误数据也会被数据库拒绝。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用约束建模并用查询计划验证索引',
          code: `import sqlite3

conn = sqlite3.connect(':memory:')
conn.execute('PRAGMA foreign_keys = ON')
conn.executescript(
    '''
    CREATE TABLE accounts (
        id INTEGER PRIMARY KEY,
        owner_id TEXT NOT NULL,
        name TEXT NOT NULL,
        UNIQUE (owner_id, name)
    );
    CREATE TABLE entries (
        id INTEGER PRIMARY KEY,
        account_id INTEGER NOT NULL REFERENCES accounts(id),
        direction TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        created_at TEXT NOT NULL
    );
    CREATE INDEX idx_entries_account_created_id
        ON entries (account_id, created_at DESC, id DESC);
    '''
)

def plan(sql, params=()):
    return [row[3] for row in conn.execute('EXPLAIN QUERY PLAN ' + sql, params)]

before = plan(
    'SELECT id, amount_cents FROM entries WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 20',
    (1,),
)
print(before)
conn.execute("INSERT INTO accounts (id, owner_id, name) VALUES (1, 'alice', '现金')")
conn.execute(
    "INSERT INTO entries (account_id, direction, amount_cents, created_at) VALUES (1, 'credit', 500, '2026-01-01T10:00:00Z')"
)
rows = conn.execute(
    'SELECT id, amount_cents FROM entries WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 20',
    (1,),
).fetchall()
print(rows)
conn.close()`,
        },
      },
      {
        type: 'plain',
        focus: '最左前缀：为什么索引 (a, b, c) 帮不了只查 b 的语句？',
        text: '复合索引像先按 a 排序、a 相同再按 b 排序、再按 c 排序的目录。没有 a 的条件时，b 在整个索引里是分散的，数据库无法直接跳到某一段，只能全表或全索引扫描。等值过滤列放在前面，范围与排序列放在后面，排序方向要与查询一致。',
        terms: [
          { term: '主键 (PRIMARY KEY)', meaning: '唯一标识一行，不能为空；其他表用外键引用它。' },
          { term: '外键 (FOREIGN KEY)', meaning: '保证引用的行存在；配合 ON DELETE 规则维护关系完整性。' },
          { term: '复合索引', meaning: '按多个列的顺序组织的索引，查询条件必须用上最左前缀才能高效定位。' },
          { term: '覆盖索引', meaning: '查询需要的列都在索引里，数据库无需回到主表读取整行。' },
          { term: '写放大', meaning: '每多一个索引，每次 INSERT/UPDATE/DELETE 都要多维护一棵 B-Tree。' },
        ],
        example: '-- 查询：WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 20\nCREATE INDEX idx_entries_account_created_id ON entries (account_id, created_at DESC, id DESC);',
      },
      {
        type: 'h2',
        text: '从 ER 图到表：先规范化，再有意识地反规范化',
      },
      {
        type: 'table',
        head: ['设计问题', '后果', '修正方式'],
        rows: [
          ['订单表里重复存商品名与单价', '改名或调价后历史订单被连带改写，无法对账', '拆出 order_items，保存成交时价格快照'],
          ['用逗号拼接多个标签在一个字段', '无法按标签筛选、更新或建索引', '拆成关联表或 PostgreSQL 数组 / JSONB 并按查询需求建索引'],
          ['金额用 REAL 存储', '0.1 + 0.2 精度漂移，对账差 1 分', '统一用整数分或 NUMERIC(12, 2)，应用层明确小数位'],
          ['状态字段只有 TEXT 没有约束', '出现 paid、PAID、已支付 三种写法', 'CHECK 约束或枚举表统一取值'],
          ['没有唯一约束的幂等键', '并发重试写出两笔相同交易', '用 UNIQUE(owner_id, idempotency_key) 兜底'],
        ],
      },
      {
        type: 'code',
        snippet: {
          lang: 'sql',
          title: '订单与订单明细：范式化建模',
          code: `CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  owner_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('paid', 'refunded', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, sku)
);

-- 按用户查最近订单并稳定分页
CREATE INDEX idx_orders_owner_created_id
  ON orders (owner_id, created_at DESC, id DESC);

-- 按 SKU 汇总销量
CREATE INDEX idx_order_items_sku ON order_items (sku) INCLUDE (quantity);`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '这些写法会让索引失效或变贵',
        text: '在索引列上套函数或做隐式类型转换（如把字符串列与数字比较）通常无法使用普通索引；`LIKE \'%关键词\'` 前缀通配也无法走 B-Tree 定位；`OR` 连接不同列、低选择性布尔列单独建索引往往收益很小。上线前用真实数据量的 `EXPLAIN` 验证，不要凭感觉加索引。',
      },
      {
        type: 'steps',
        items: [
          { title: '列出实体与关系', text: '把名词拆成实体表，把“多对多”拆成关联表；在图上标出基数（一对一、一对多、多对多）。' },
          { title: '写约束与类型', text: '主键、外键、唯一约束、CHECK、NOT NULL 与金额类型全部在迁移里声明，并在测试中验证违反约束会失败。' },
          { title: '按查询建索引', text: '从真实慢查询和排序分页出发，把等值列放前、范围与排序列放后，能用覆盖索引时把返回列纳入考虑。' },
          { title: '用 EXPLAIN 验收', text: '在接近生产的数据量上检查是否命中预期索引、扫描行数和排序节点，删除重复或从未命中的索引。' },
        ],
      },
    ],
    exercise: {
      question: '查询是 `WHERE owner_id = ? AND status = ? ORDER BY created_at DESC, id DESC LIMIT 20`，应该怎样设计复合索引？为什么把 `created_at` 放在第一位通常不合适？',
      hint: '等值条件列和排序键在复合索引里的位置不同。',
      answer: '建议建立 `(owner_id, status, created_at DESC, id DESC)`：`owner_id` 与 `status` 是等值过滤，放在最前面确定索引区间；`created_at` 与 `id` 是排序键，放在等值列之后使数据库能按索引顺序直接取前 20 行。把 `created_at` 放第一位时，同一时间可能属于不同 owner 和 status，数据库必须扫描并过滤大量不匹配的行，也无法直接利用索引完成排序。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '迁移评审会上，一位同事在 `entries` 表上加了 5 个单列索引，理由是“每个字段都要能查”。上线后写入吞吐下降 35%，而最慢的账户流水分页查询仍然没有走索引：它同时过滤 `account_id`、按 `created_at DESC, id DESC` 排序并限制 limit，任何单列索引都需要额外排序。最终只保留一个 `(account_id, created_at DESC, id DESC)` 复合索引和交易表外键索引，写入恢复且分页进入 2 毫秒。',
      troubleshooting: [
        {
          symptom: '分页查询在数据量增长后越来越慢，EXPLAIN 显示 USE TEMP B-TREE FOR ORDER BY',
          likelyCause: '缺少与过滤列、排序列顺序匹配的复合索引，或排序方向与索引定义不一致。',
          action: '按等值列在前、排序列在后建立复合索引，排序方向与查询一致；把 id 作为最后一级 tie-breaker，并用 EXPLAIN 确认出现 USING INDEX 而不是临时排序。',
        },
        {
          symptom: '批量导入后写入明显变慢，磁盘占用增长很快',
          likelyCause: '索引过多或存在重复前缀的冗余索引，每次写入要维护多棵 B-Tree。',
          action: '列出所有索引与真实查询，删除被更长复合索引前缀覆盖的索引；低选择性列不单独建索引；批量导入时在事务中执行并观察 WAL 与写入延迟。',
        },
        {
          symptom: '明明建了索引，查询计划却是全表扫描',
          likelyCause: '查询在索引列上使用了函数、隐式类型转换、前导通配符，或返回行占比过高让优化器认为全表扫描更便宜。',
          action: '重写查询让条件列保持“裸列”形式，统一参数类型；核对统计信息是否及时更新；返回大量行时考虑覆盖索引、分页或预聚合。',
        },
      ],
      checklist: [
        { text: '核心表有主键、外键与唯一约束', note: '不变量写进迁移与测试，验证重复幂等键与非法状态会被拒绝。' },
        { text: '金额与数量使用精确类型并带 CHECK', note: '金额用整数分或 NUMERIC，禁止 REAL；数量和单价不得为负。' },
        { text: '每个高频查询都能在 EXPLAIN 中命中预期索引', note: '在接近生产的数据量上验证，关注扫描行数、排序节点和回表次数。' },
        { text: '索引清单经过“查询 → 索引”对照审查', note: '删除重复前缀、从未命中或只服务一次性查询的索引，控制写放大。' },
      ],
      exercises: [
        {
          question: '为什么把 `status`（只有 paid / refunded / cancelled 三种值）单独建索引通常收益很低？',
          hint: '想想低选择性列在百万行表里每个值占多大比例。',
          answer: '三种状态中任意一种都可能占全表很大比例，通过索引定位后仍要回表读取大量行，优化器往往认为直接全表扫描更便宜；同时索引维护还会拖慢写入。更好的做法是把高选择性等值列放在复合索引前面，或为报表建立预聚合表与部分索引（如只索引未完成状态）。',
        },
        {
          question: '什么时候可以有意违反第三范式，保留冗余字段？请举一个可验证的例子。',
          hint: '从读多写少、需要历史快照或对账口径稳定的场景考虑。',
          answer: '当冗余能显著降低高频读延迟，或有明确业务快照含义时可以有意识保留，例如订单明细中保存成交时的商品名称与单价，避免商品改价后历史订单对账口径变化；账户表保存余额快照并用分录汇总对账。前提是写清更新职责，并通过触发器、事务或定期对账校验冗余值与源数据一致。',
        },
      ],
      references: [
        { label: 'PostgreSQL：Indexes', url: 'https://www.postgresql.org/docs/current/indexes.html' },
        { label: 'SQLite：Query Planner Overview', url: 'https://www.sqlite.org/optoverview.html' },
        { label: 'Use The Index, Luke：SQL 索引与最左前缀', url: 'https://use-the-index-luke.com/' },
      ],
    },
  },
  {
    slug: 'python-sqlalchemy-orm',
    moduleId: 'sql',
    order: 3,
    title: 'SQLAlchemy 2.0：会话、事务与查询边界',
    summary:
      '用 SQLAlchemy 2.0 的声明式模型、Mapped 注解与 select() 风格组织数据访问。理解 Session 的身份映射与工作单元，划清事务边界，避免 N+1 查询、长事务与隐式提交。',
    minutes: 14,
    level: '实战',
    tags: ['SQLAlchemy', 'ORM', 'Session', '事务'],
    objectives: [
      '用 SQLAlchemy 2.0 声明式模型、Mapped 注解与约束定义表结构',
      '理解 Session 的身份映射、flush 与 commit 的区别，正确划分工作单元边界',
      '用 select() 与显式加载策略避免 N+1 查询，写出可读的 Repository 查询',
      '在服务层处理唯一约束冲突、回滚与并发更新，不把 Session 当全局对象',
    ],
    context: {
      scene:
        '一个 FastAPI 服务用 ORM 把转账接口写成了“先查账户、在 Python 里改余额、最后保存”，并发压测时两个请求同时读到旧余额造成透支；列表接口循环里逐个查询用户账户，一页 50 条记录发出了 101 条 SQL。半年后同事想加一个事务测试，发现 Session 在模块加载时就被创建成了全局变量，测试之间互相污染。',
      why: 'ORM 能提升开发效率，但它不会自动替你决定事务边界和加载策略。把 Session 当作工作单元来用，才能同时得到类型安全、可测试的领域代码和可控的 SQL。',
      where: 'FastAPI / Flask 服务的数据访问层、后台任务、数据迁移脚本，以及需要跨多张表保持原子性的业务操作。',
      role: 'Repository 与 Session 层把数据库方言和业务逻辑隔开：路由不直接拼 SQL，服务层用显式事务守住不变量，测试可以注入独立的内存或临时数据库会话。',
    },
    plain: {
      oneLiner: 'Session 像购物车：先把要改的对象放进去，提交时一次性结账，出错就整单退回。',
      analogy: 'ORM 是翻译官，Session 是记事本。你在记事本上改了对象，它先记下来；真正 flush 和 commit 时才把改动翻译成 SQL 写给数据库。',
      misconception:
        '以为调用 `session.add()` 就写进了数据库，或者以为 ORM 会自动处理并发。实际上 add 只是把对象加入工作单元，flush 才发送 SQL，commit 才提交事务；并发控制仍要靠数据库事务、约束与正确的锁或原子更新。',
    },
    blocks: [
      {
        type: 'p',
        text: 'SQLAlchemy 2.0 推荐使用 `select()` 风格查询和带类型的声明式模型。`Session` 同时承担三件事：身份映射（同一主键只对应一个 Python 对象）、工作单元（追踪新增与修改并在 flush 时按依赖排序发出 SQL）和事务边界（`session.begin()` / `commit()` / `rollback()`）。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'models.py：声明式模型与约束',
          code: `from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Account(Base):
    __tablename__ = 'accounts'
    __table_args__ = (UniqueConstraint('owner_id', 'name', name='uq_accounts_owner_name'),)

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[str] = mapped_column(String(64), index=True)
    name: Mapped[str] = mapped_column(String(60))
    currency: Mapped[str] = mapped_column(String(3), default='CNY')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    entries: Mapped[list['Entry']] = relationship(back_populates='account')


class Transaction(Base):
    __tablename__ = 'transactions'
    __table_args__ = (
        UniqueConstraint('owner_id', 'idempotency_key', name='uq_transactions_idempotency'),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[str] = mapped_column(String(64))
    idempotency_key: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(120), default='')


class Entry(Base):
    __tablename__ = 'entries'
    __table_args__ = (
        CheckConstraint("direction IN ('debit', 'credit')", name='ck_entries_direction'),
        CheckConstraint('amount_cents > 0', name='ck_entries_amount_positive'),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    transaction_id: Mapped[int] = mapped_column(ForeignKey('transactions.id', ondelete='CASCADE'))
    account_id: Mapped[int] = mapped_column(ForeignKey('accounts.id'))
    direction: Mapped[str] = mapped_column(String(6))
    amount_cents: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    account: Mapped[Account] = relationship(back_populates='entries')`,
        },
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'session 与查询：显式事务边界与 2.0 风格',
          code: `from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, selectinload

engine = create_engine('sqlite:///ledger.db', future=True)


def list_accounts_with_entries(owner_id: str) -> list[Account]:
    # 每次请求一个独立 Session；with 退出时自动关闭连接
    with Session(engine) as session:
        stmt = (
            select(Account)
            .where(Account.owner_id == owner_id)
            .options(selectinload(Account.entries))
            .order_by(Account.id)
        )
        return list(session.scalars(stmt))


def rename_account(session: Session, account_id: int, new_name: str) -> None:
    # 写操作由调用方或服务层统一开启事务，避免在 Repository 里偷偷 commit
    with session.begin():
        account = session.get(Account, account_id)
        if account is None:
            raise LookupError('account not found')
        account.name = new_name


def create_account(owner_id: str, name: str) -> Account:
    with Session(engine) as session:
        with session.begin():
            account = Account(owner_id=owner_id, name=name, currency='CNY')
            session.add(account)
        # commit 之后默认会过期，返回前把后续读取需要的数据在事务内取出
        return account`,
        },
      },
      {
        type: 'plain',
        focus: 'flush、commit 和 rollback 分别发生了什么？',
        text: 'add 只是把对象登记到 Session；flush 把挂起的新增、修改和删除翻译成 SQL 发给数据库，但事务还没提交；commit 先 flush 再提交事务；rollback 撤销当前事务并把已加载对象恢复为数据库状态。查询通常会自动 flush 以保证结果包含未提交修改，这有时会让你以为已经保存了。',
        terms: [
          { term: '身份映射 (identity map)', meaning: '同一个 Session 内相同主键只对应一个对象，避免查出两份互相矛盾的实例。' },
          { term: '工作单元 (Unit of Work)', meaning: 'Session 追踪对象变化，在 flush 时按外键依赖顺序发出 INSERT/UPDATE/DELETE。' },
          { term: 'N+1 查询', meaning: '查出 N 个父对象后，循环访问关系属性又发出 N 条 SQL；应使用 selectinload/joinedload。' },
          { term: '自动过期 (expire_on_commit)', meaning: 'commit 后对象属性默认过期，下次访问会重新查询；跨事务返回对象前要规划好加载。' },
          { term: '隐式提交', meaning: '在 Repository 或工具函数里随意 commit，破坏服务层对完整业务事务的控制。' },
        ],
        example: 'with Session(engine) as session, session.begin():\n    session.add(Account(owner_id="alice", name="现金"))\n# 离开 with 块时 commit；若抛异常则 rollback',
      },
      {
        type: 'h2',
        text: '并发写入：把关键判断交给数据库约束与原子更新',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '服务层：显式事务与唯一约束冲突处理',
          code: `from sqlalchemy import update
from sqlalchemy.exc import IntegrityError


class DuplicateIdempotencyKey(Exception):
    pass


def apply_transfer(session: Session, owner_id: str, key: str, from_id: int, to_id: int, amount_cents: int) -> int:
    if amount_cents <= 0:
        raise ValueError('amount_cents must be positive')
    if from_id == to_id:
        raise ValueError('same account')
    try:
        with session.begin():
            # 用条件 UPDATE 原子扣减：余额不足时影响行数为 0，不在 Python 里先查后改
            result = session.execute(
                update(Account)
                .where(
                    Account.id == from_id,
                    Account.owner_id == owner_id,
                    Account.balance_cents >= amount_cents,
                )
                .values(balance_cents=Account.balance_cents - amount_cents)
            )
            if result.rowcount != 1:
                raise ValueError('insufficient funds or account not found')
            session.execute(
                update(Account)
                .where(Account.id == to_id, Account.owner_id == owner_id)
                .values(balance_cents=Account.balance_cents + amount_cents)
            )
            tx = Transaction(owner_id=owner_id, idempotency_key=key, description='transfer')
            session.add(tx)
            session.flush()
            session.add_all(
                [
                    Entry(transaction_id=tx.id, account_id=from_id, direction='debit', amount_cents=amount_cents),
                    Entry(transaction_id=tx.id, account_id=to_id, direction='credit', amount_cents=amount_cents),
                ]
            )
    except IntegrityError as exc:
        raise DuplicateIdempotencyKey(key) from exc
    return tx.id`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要把 Session 存成全局变量或跨线程复用',
        text: 'Session 不是线程安全的，也会持有事务与连接。在 FastAPI 中应为每个请求通过依赖提供独立 Session，并在请求结束时关闭；后台任务使用自己的 Session。长时间不提交的事务会占住连接、阻塞 DDL，还会让身份映射中的对象越来越陈旧。',
      },
      {
        type: 'table',
        head: ['常见反模式', '表现', '正确做法'],
        rows: [
          ['在循环里访问关系属性', '1 次列表查询 + N 次子查询', '用 selectinload / joinedload 显式预加载'],
          ['先 SELECT 余额再 Python 判断后 UPDATE', '并发下两请求都通过检查，余额变负', '事务 + 条件 UPDATE 或 SELECT ... FOR UPDATE'],
          ['Repository 内部随意 commit', '多个步骤无法作为一个原子业务操作回滚', '由服务层或 Unit of Work 统一 begin/commit'],
          ['用 1.x 的 session.query(...) 风格混写', '新代码类型推断差、与 2.0 风格不一致', '统一使用 select() + session.scalars()/execute()'],
          ['把模型对象直接返回给前端', '序列化时触发延迟加载或泄露内部字段', '在事务内转换成 Pydantic 响应模型或 DTO'],
        ],
      },
    ],
    exercise: {
      question: '为什么在服务函数里直接写 `session.add(account)` 后立刻读取其他请求的数据，可能看不到新对象，而再执行一次查询又可能触发额外 SQL？',
      hint: '想想 add、autoflush 与 commit 的先后关系。',
      answer: '`add()` 只把对象加入 Session 的工作单元，还没有发送 INSERT；默认在下次查询前会触发 autoflush，把挂起的 INSERT/UPDATE 发给数据库（仍在同一事务内），所以查询能看到它；但这不等于提交，事务失败或被其他请求读取前并没有持久化。显式调用 `flush()` 可以拿到自增主键，显式 `commit()` 才提交整个事务；读操作触发 autoflush 本身也会产生额外 SQL，必要时可以用 `with session.no_autoflush` 包裹只读逻辑。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '支付服务用 ORM 实现转账，最初把 Session 放在模块级变量里，并用 `session.query(Account).get(from_id)` 后再改余额。压测时出现余额为负、测试之间数据串扰，以及返回响应时偶发 `DetachedInstanceError`。重构后改为每请求一个 Session、服务层显式 `with session.begin()`、扣款用条件 UPDATE 原子完成、列表接口用 `selectinload` 预加载，P95 延迟下降且并发测试稳定通过。',
      troubleshooting: [
        {
          symptom: '列表接口在数据量少时正常，数据变多后响应时间线性上涨，日志里出现大量相同结构的 SELECT',
          likelyCause: '访问关系属性触发了懒加载，形成 N+1 查询。',
          action: '使用 `selectinload` 或 `joinedload` 显式预加载，并用 SQL 计数断言或 echo 日志验证查询次数；分页列表避免加载无限集合。',
        },
        {
          symptom: '测试之间互相看到对方创建的数据，或者后台任务报 Session 已被关闭',
          likelyCause: 'Session 或 Engine 被做成全局共享对象并跨请求/线程复用。',
          action: 'Engine 全局共享而 Session 每请求/每任务独立创建；测试使用独立内存数据库或事务回滚夹具；在依赖中关闭 Session。',
        },
        {
          symptom: '并发转账后出现负余额，或唯一幂等键冲突直接变成 500',
          likelyCause: '在 Python 里先读后改没有锁，且没有捕获数据库唯一约束异常。',
          action: '把余额判断写进带条件的原子 UPDATE（或使用 SELECT FOR UPDATE），并用 UNIQUE 约束兜底幂等键；捕获 IntegrityError 转为业务冲突并回滚事务。',
        },
      ],
      checklist: [
        { text: '每个请求或任务使用独立 Session', note: '禁止把 Session 作为全局变量共享，测试之间必须隔离。' },
        { text: '服务层显式开启与结束事务', note: 'Repository 不私自 commit；跨多表业务操作处在同一个 with session.begin() 内。' },
        { text: '关键并发判断由数据库原子操作完成', note: '条件 UPDATE、唯一约束或行锁至少选一种，不在 Python 中先查后改。' },
        { text: '查询列表显式声明加载策略并验证 SQL 数量', note: '用 selectinload/joinedload 避免 N+1，返回前转成响应模型避免会话关闭后懒加载。' },
      ],
      exercises: [
        {
          question: '为什么 `expire_on_commit=True`（默认值）下，在 `with Session(engine) as session:` 外访问 `account.entries` 可能报错？',
          hint: 'Session 关闭后还能懒加载吗？commit 后对象属性处于什么状态？',
          answer: 'Session 关闭后连接已释放，不能再发 SQL；而 commit 后默认对象属性过期，访问 `account.entries` 会触发重新查询，因此在会话外访问会抛出 DetachedInstanceError 或类似错误。应在事务内预加载并构造 DTO/响应模型，或为返回对象配置合适的 expire_on_commit 策略并明确管理生命周期。',
        },
        {
          question: 'ORM 能完全防止 SQL 注入和并发超卖吗？',
          hint: 'ORM 负责生成 SQL 参数化，但是否原子取决于你写的事务与条件。',
          answer: '不能。ORM 对常规表达式查询会使用绑定参数，能降低注入风险，但原生 `text()` 拼接、排序字段白名单缺失仍可能注入；并发超卖取决于事务隔离、原子条件更新或锁。ORM 只是工具，不变量仍需数据库约束与显式事务边界来保证。',
        },
      ],
      references: [
        { label: 'SQLAlchemy 2.0：ORM 快速入门', url: 'https://docs.sqlalchemy.org/en/20/orm/quickstart.html' },
        { label: 'SQLAlchemy 2.0：Session 与事务管理', url: 'https://docs.sqlalchemy.org/en/20/orm/session.html' },
        { label: 'SQLAlchemy 2.0：关系加载技术', url: 'https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html' },
      ],
    },
  },
  {
    slug: 'python-postgres-alembic',
    moduleId: 'sql',
    order: 4,
    title: 'PostgreSQL 与 Alembic：迁移、锁与线上变更',
    summary:
      '从 SQLite 迁移到 PostgreSQL 不只是换驱动：类型、并发控制与 DDL 锁都会改变行为。用 Alembic 管理版本化迁移，用 expand-contract 思路把加列、回填、切换与删列拆成可回滚的安全步骤。',
    minutes: 15,
    level: '实战',
    tags: ['PostgreSQL', 'Alembic', '数据库迁移', '零停机'],
    objectives: [
      '说出 PostgreSQL 在并发、类型与索引能力上相对 SQLite 的关键差异',
      '使用 Alembic revision / upgrade / downgrade 管理可审查的数据库迁移',
      '识别加非空列、建索引、改类型与删列等 DDL 的锁风险，并改写为 expand-contract 步骤',
      '为迁移编写 downgrade、备份与上线验证清单，明确本地未实测的边界',
    ],
    context: {
      scene:
        '记账服务准备从 SQLite 切到 PostgreSQL。上线当晚，一个 `ALTER TABLE entries ADD COLUMN memo TEXT NOT NULL` 的迁移在千万行表上等待锁，把写入全部堵住；随后发现自动生成的迁移没有写 downgrade，回滚时只能手写脚本；而 `CREATE INDEX` 放在迁移事务里执行，又迟迟不结束。',
      why: '迁移是少数会直接碰生产数据与表锁的操作。PostgreSQL 的类型和索引更强，DDL 锁也更容易在大表上放大成故障；用 Alembic 把迁移版本化、可审查、可回滚，是后端岗位的基本功。',
      where: 'PostgreSQL 服务上线、字段新增与改名、索引调整、数据回填、从 SQLite 升级以及多环境数据库版本管理。',
      role: '迁移层负责让数据库结构随代码版本演进；Alembic 记录 revision 链，应用发布流程在启动或发布步骤执行升级，必须与代码的向后兼容窗口配合。',
    },
    plain: {
      oneLiner: '迁移像给正在营业的店面换设施：分几步做，让旧代码和新代码都能撑过施工期。',
      analogy: 'Alembic 是施工图纸的版本记录：每一步都有编号、检查清单和拆回步骤，不能现场随手改墙。',
      misconception:
        '以为迁移只要 `upgrade` 成功就行，或者以为数据库会自动处理所有并发。实际上大表 DDL 可能持有排他锁阻塞读写，删列与改类型可能丢数据或让旧版本代码立即报错；生产迁移必须考虑锁、回填和兼容窗口。',
    },
    blocks: [
      {
        type: 'p',
        text: 'PostgreSQL 提供真正的 MVCC、`NUMERIC` 精确小数、`TIMESTAMPTZ`、JSONB、部分索引与表达式索引，以及 `SELECT ... FOR UPDATE`、`ON CONFLICT` 等并发工具。但更强的能力也意味着 DDL 更需要注意锁：`ALTER TABLE` 通常需要 `ACCESS EXCLUSIVE` 锁，长事务会让它排在所有后续查询前面。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'sql',
          title: 'PostgreSQL 的并发入账与在线建索引',
          code: `-- 幂等写入：唯一约束兜底，冲突时不重复插入
INSERT INTO transactions (owner_id, idempotency_key, request_hash)
VALUES ($1, $2, $3)
ON CONFLICT (owner_id, idempotency_key) DO NOTHING
RETURNING id;

-- 并发扣款：直接锁住账户行再校验余额
SELECT id, balance_cents
FROM accounts
WHERE id = $1 AND owner_id = $2
FOR UPDATE;

-- 大表建索引不要阻塞写入：CONCURRENTLY 不能放在事务块里
CREATE INDEX CONCURRENTLY idx_entries_account_created_id
  ON entries (account_id, created_at DESC, id DESC);`,
        },
      },
      {
        type: 'plain',
        focus: '为什么数据库迁移要拆成 expand-contract？',
        text: '线上通常同时跑着旧版本和新版本代码。如果一步把列改名或改成非空，旧代码还在写旧列就会报错。expand-contract 把变化拆成“先扩展、再切换、最后清理”：旧代码和新代码都能在中间阶段正常工作，每一步都能单独观察和回滚。',
        terms: [
          { term: 'Alembic revision', meaning: '迁移脚本的版本节点，记录 upgrade 与 downgrade，并通过 revision 链确定执行顺序。' },
          { term: 'DDL 锁', meaning: 'ALTER TABLE、DROP INDEX 等结构变更所需的锁，可能阻塞并发读写或后续查询。' },
          { term: '回填 (backfill)', meaning: '新列加好后分批把历史数据补写进去，需限速并保证幂等。' },
          { term: 'expand-contract', meaning: '加新列/双写 → 回填与校验 → 切读新列 → 删除旧列的分阶段迁移模式。' },
          { term: 'CONCURRENTLY', meaning: 'PostgreSQL 在线建索引的方式，不阻塞写入，但不能在事务中运行且失败会留下无效索引。' },
        ],
        example: 'alembic revision --autogenerate -m "add memo to entries"\nalembic upgrade head\nalembic downgrade -1',
      },
      {
        type: 'h2',
        text: '用 Alembic 写可审查、可回滚的迁移',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'alembic/versions/20261201_add_entries_memo.py',
          code: `"""add nullable memo to entries with safe backfill

Revision ID: 20261201_add_memo
Revises: 20261101_init
Create Date: 2026-12-01
"""
from alembic import op
import sqlalchemy as sa

revision = '20261201_add_memo'
down_revision = '20261101_init'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 第一步：先加可空列，旧代码写入不受影响
    op.add_column('entries', sa.Column('memo', sa.String(length=200), nullable=True))
    # 第二步：分批回填历史行，避免一次 UPDATE 锁住整张表
    op.execute(
        "UPDATE entries SET memo = '' WHERE memo IS NULL AND id <= 100000"
    )


def downgrade() -> None:
    # 回滚只删除新增列；涉及数据回填的迁移要在发布说明中写明不可逆风险
    op.drop_column('entries', 'memo')`,
        },
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'alembic/env.py：从环境变量读取数据库地址',
          code: `import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from ledger_flow.models import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# 生产环境通过 DATABASE_URL 注入，本地默认使用可快速重置的 PostgreSQL 库
config.set_main_option(
    'sqlalchemy.url',
    os.environ.get('DATABASE_URL', 'postgresql+psycopg://ledger:ledger@localhost:5432/ledger'),
)
target_metadata = Base.metadata


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix='sqlalchemy.',
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


run_migrations_online()`,
        },
      },
      {
        type: 'table',
        head: ['高危操作', '锁 / 数据风险', '更安全的做法'],
        rows: [
          ['大表直接 ADD COLUMN ... NOT NULL 无默认值', '需 ACCESS EXCLUSIVE 锁并重写或扫描校验', '先加可空列 → 默认值/双写 → 分批回填 → 校验 → 再设 NOT NULL'],
          ['大表直接 CREATE INDEX', '阻塞写入直到索引建完', '使用 CONCURRENTLY；失败时清理 INVALID 索引后再重试'],
          ['原地 ALTER TYPE 缩短长度或改语义', '可能重写全表、锁表、截断或报错', '新增列 + 转换回填 + 切换读写 + 删除旧列'],
          ['直接 DROP COLUMN 或 RENAME COLUMN', '旧版本代码立即报错，数据不可恢复', '先停止读写该列并发布兼容版本，确认无引用后再删；重命名走双列过渡'],
          ['autogenerate 不审查直接上线', '漏掉 CHECK、部分索引、CONCURRENTLY 或数据回填', '逐行审查生成脚本，必要时手写 upgrade/downgrade 并做预发演练'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '迁移演练边界说明',
        text: 'Alembic 的 `--autogenerate` 只是草稿，默认不会检测 CHECK 约束、部分索引、并发创建与数据回填；`CREATE INDEX CONCURRENTLY` 必须运行在事务之外（Alembic 里常配合 `op.get_context().autocommit_block()`）。本课程示例用静态校验和 SQLite/Python 练习验证迁移逻辑，PostgreSQL 与容器环境需要在具备服务的机器上实际演练。',
      },
      {
        type: 'steps',
        items: [
          { title: '先写兼容目标', text: '明确本次发布期间旧代码与新代码各自读写哪些列，确保两者在中间状态都能工作。' },
          { title: '生成并人工审查迁移', text: '用 Alembic 生成 revision 后逐行检查锁、索引、约束与回填，补齐 downgrade 或标注不可逆原因。' },
          { title: '在预发演练并计时', text: '用接近生产的数据量执行 upgrade、验证查询计划与接口，再演练 downgrade 与备份恢复。' },
          { title: '分批上线与验证', text: '先执行 expand 迁移，再发布应用，观察错误率后做回填与 contract；每一步都有监控与回滚条件。' },
        ],
      },
    ],
    exercise: {
      question: '要把千万行 `entries` 表的 `memo` 列从可空改成 `NOT NULL`，为什么不能直接执行 `ALTER TABLE entries ALTER COLUMN memo SET NOT NULL`？更安全的步骤是什么？',
      hint: '想想现有 NULL 行、扫描校验与表锁，以及旧代码是否还会写入 NULL。',
      answer: '直接执行会扫描全表验证没有 NULL，并在操作期间持有强锁阻塞读写；如果表中仍有历史 NULL，迁移直接失败。安全做法是 expand-contract：先确认列已存在并让新代码写入空字符串而不是 NULL；分批把历史 NULL 回填（如按主键区间限速更新并校验剩余为 0）；确认无 NULL 且旧代码不再写入 NULL 后，再在低峰期执行 SET NOT NULL（PostgreSQL 12+ 可先用 CHECK ... NOT VALID 再 VALIDATE CONSTRAINT 降低锁强度），并准备回滚预案。',
    },
    deepDive: {
      extraMinutes: 7,
      scenario:
        '一次版本发布包含三个迁移：给大表加非空列、给新列建普通索引、把旧列改名。发布开始后，加列迁移在锁等待队列里排了 30 秒，所有后续查询都被它堵住；建索引操作在迁移事务里运行了 8 分钟；最后改名迁移让旧版本 Pod 写入立刻报错，滚动发布中途卡死。复盘后团队把发布拆成 expand、双写、回填校验、contract 四个版本，并规定大表索引一律走非事务的 CONCURRENTLY 步骤。',
      troubleshooting: [
        {
          symptom: '迁移执行后整个服务查询变慢，数据库出现大量锁等待',
          likelyCause: 'ALTER TABLE 需要强锁，前面有长事务或慢查询占着表，迁移在锁队列里等待并阻塞后续请求。',
          action: '迁移前检查 pg_stat_activity 长事务并设置 lock_timeout；使用 expand-contract 拆分 DDL；在低峰执行，并监控锁等待与迁移超时。',
        },
        {
          symptom: 'CREATE INDEX CONCURRENTLY 报错 “cannot run inside a transaction block”',
          likelyCause: 'Alembic 默认在事务中执行迁移，而 CONCURRENTLY 不能在事务块内运行。',
          action: '使用 `with op.get_context().autocommit_block(): op.create_index(..., postgresql_concurrently=True)`；执行后检查 pg_index.indisvalid，若失败留下 INVALID 索引需先清理再重建。',
        },
        {
          symptom: 'autogenerate 生成的迁移漏掉约束，或者 downgrade 根本没有内容',
          likelyCause: 'Alembic 自动生成对 CHECK、部分索引、数据迁移和列重命名识别有限，也无法推断数据回填的回滚。',
          action: '把 autogenerate 当草稿逐行审查，手写约束和数据迁移，并为 downgrade 写明可行步骤或显式抛出不可逆提示；在预发环境实际执行 upgrade 与 downgrade 演练。',
        },
      ],
      checklist: [
        { text: '迁移脚本已人工审查锁、约束与数据回填', note: '不直接信任 autogenerate；确认没有在千万行表上一步加非空列或非并发建索引。' },
        { text: 'upgrade 与 downgrade 在预发环境实际演练', note: '记录耗时、锁等待与回滚步骤；不可逆迁移必须在发布说明中标注并先备份。' },
        { text: '应用发布与数据库迁移分阶段兼容', note: 'expand、双写、回填、切读、contract 各阶段旧新代码都能运行，避免改名或删列立即破坏旧版本。' },
        { text: '明确本地与生产边界', note: '本地 SQLite 与静态 YAML 校验通过不等于 PostgreSQL/Docker 实测；没有服务环境时如实标注，上线前在预发补齐验证。' },
      ],
      exercises: [
        {
          question: '为什么 `CREATE INDEX CONCURRENTLY` 比普通 `CREATE INDEX` 更不容易阻塞写入，但仍有代价？',
          hint: '它分多个阶段扫描表，并且不能放在事务里。',
          answer: 'CONCURRENTLY 不持有阻止写入的强锁，而是分阶段等待已有事务结束并扫描表两次，因此对正常读写更友好；代价是耗时更长、不能在事务块内执行、失败可能留下 INVALID 索引需要手动清理，并且依赖的 DDL 期间要避免其他结构变更。',
        },
        {
          question: 'Alembic 的 `env.py` 为什么不应该把生产数据库密码硬编码在 `alembic.ini` 里？',
          hint: '配置文件通常会提交到 Git，且迁移可能在 CI 或发布流水线执行。',
          answer: 'alembic.ini 会进入版本库，硬编码密码会泄露凭据；不同环境也需要不同数据库地址。应通过环境变量或密钥管理服务注入 DATABASE_URL，在 env.py 运行时读取，并确保日志和报错不打印完整连接串。',
        },
      ],
      references: [
        { label: 'Alembic：Tutorial', url: 'https://alembic.sqlalchemy.org/en/latest/tutorial.html' },
        { label: 'PostgreSQL：ALTER TABLE 与锁说明', url: 'https://www.postgresql.org/docs/current/sql-altertable.html' },
        { label: 'PostgreSQL：CREATE INDEX（含 CONCURRENTLY）', url: 'https://www.postgresql.org/docs/current/sql-createindex.html' },
      ],
    },
  },
]
