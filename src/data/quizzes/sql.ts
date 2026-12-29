import type { QuizQuestion } from '@/types/content'

export const sqlQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-sql-01',
    moduleId: 'sql',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面这条 SQL 想取每个区域金额最高的 3 笔订单，但同一区域有两笔金额相同。哪个窗口函数最适合让并列订单获得相同名次且不跳号？',
    lang: 'sql',
    code: `SELECT id, region, amount_cents,
       ???() OVER (PARTITION BY region ORDER BY amount_cents DESC) AS rn
FROM orders`,
    options: [
      { id: 'a', text: 'ROW_NUMBER()' },
      { id: 'b', text: 'DENSE_RANK()' },
      { id: 'c', text: 'LAG()' },
      { id: 'd', text: 'NTILE(3)' },
    ],
    correct: ['b'],
    explanation:
      'DENSE_RANK 对并列值给相同名次且后续名次不跳号，例如 1、1、2；RANK 会给相同名次但下一名跳到 3；ROW_NUMBER 在并列时任意编号；LAG 用于取前一行，不做排名。',
  },
  {
    id: 'py-sql-02',
    moduleId: 'sql',
    type: 'single',
    difficulty: '进阶',
    prompt: '计算按 id 升序的累计金额时，如果 ORDER BY 的列可能出现重复值，默认窗口帧与显式 `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` 有什么区别？',
    options: [
      { id: 'a', text: '完全没有区别，SQL 只支持逐行累计' },
      { id: 'b', text: '默认 RANGE 帧会把排序值相同的并列行一起纳入累计，可能让并列行得到相同累计值；ROWS 严格按物理行逐行累加' },
      { id: 'c', text: 'ROWS 会把整张表都算进去，默认帧不会' },
      { id: 'd', text: '只有 PostgreSQL 支持 ROWS，sqlite3 会报错' },
    ],
    correct: ['b'],
    explanation:
      '有 ORDER BY 时默认帧是 RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW，它按排序值比较，排序值相同的 peer 行会同时被纳入。需要逐行累计或排序键不唯一时，应显式使用 ROWS 帧并补充唯一 tie-breaker。',
  },
  {
    id: 'py-sql-03',
    moduleId: 'sql',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '关于 SQL 中的 CTE（WITH 子句），以下哪些说法正确？（多选）',
    options: [
      { id: 'a', text: 'CTE 可以让多层查询按命名步骤拆分，提高可读性' },
      { id: 'b', text: 'CTE 默认在当前语句内有效，通常不能跨语句复用，也不是永久表' },
      { id: 'c', text: '数据库一定会把只引用一次的 CTE 物化，因此 CTE 越多性能越好' },
      { id: 'd', text: '窗口函数不能直接放在 WHERE 中，通常需要先写进 CTE 或子查询再在外层过滤' },
      { id: 'e', text: 'CTE 被多次引用时，某些数据库可能重复计算，性能敏感场景需要结合 EXPLAIN 评估' },
    ],
    correct: ['a', 'b', 'd', 'e'],
    explanation:
      'CTE 是语句级命名查询块，便于拆分逻辑，但不保证只计算一次或一定物化；多次引用可能重复扫描，需要看执行计划，必要时物化为临时表。窗口函数在 WHERE 之后计算，因此必须先在子查询或 CTE 中算出别名，再在外层过滤。',
  },
  {
    id: 'py-sql-04',
    moduleId: 'sql',
    type: 'single',
    difficulty: '实战',
    prompt: '查询是 `WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 20`。在 entries 表上，哪种复合索引最有利于避免额外排序并直接取前 20 行？',
    options: [
      { id: 'a', text: 'CREATE INDEX idx ON entries (created_at DESC, account_id)' },
      { id: 'b', text: 'CREATE INDEX idx ON entries (account_id, created_at DESC, id DESC)' },
      { id: 'c', text: '分别建 account_id 和 created_at 两个单列索引' },
      { id: 'd', text: 'CREATE INDEX idx ON entries (id DESC, account_id)' },
    ],
    correct: ['b'],
    explanation:
      '复合索引遵循最左前缀：account_id 是等值过滤列放在最前，随后按查询需要的 created_at DESC、id DESC 排序，数据库可以在定位到 account_id 后直接按索引顺序读前 20 行。将 created_at 放首位或只建单列索引，仍需要额外扫描过滤或临时排序。',
  },
  {
    id: 'py-sql-05',
    moduleId: 'sql',
    type: 'single',
    difficulty: '实战',
    prompt: '在 SQLAlchemy 2.0 中，为什么推荐把扣款写成带条件的 `UPDATE ... WHERE id = ? AND balance_cents >= ?`，而不是先 `session.get(Account, id)` 再在 Python 里判断并修改余额？',
    options: [
      { id: 'a', text: 'ORM 不允许修改查询出来的对象属性' },
      { id: 'b', text: '先查后改在并发下两个事务可能都读到旧余额并同时通过检查，条件 UPDATE 由数据库原子判断并避免超扣' },
      { id: 'c', text: '因为条件 UPDATE 不需要提交事务' },
      { id: 'd', text: '因为 session.get 会绕过数据库约束' },
    ],
    correct: ['b'],
    explanation:
      '先 SELECT 再到 Python 判断是典型的读改写竞态：并发事务可能都看到足够余额，随后各自扣款造成负余额。把余额条件放进单条 UPDATE 由数据库原子执行，再检查 rowcount，或使用 SELECT ... FOR UPDATE / 合适隔离级别。',
  },
  {
    id: 'py-sql-06',
    moduleId: 'sql',
    type: 'multiple',
    difficulty: '实战',
    prompt: '关于 SQLAlchemy Session 的使用，以下哪些做法是合理的？（多选）',
    options: [
      { id: 'a', text: '每个请求或后台任务创建独立的 Session，请求结束后关闭' },
      { id: 'b', text: '把 Session 作为模块级全局变量，让所有请求和线程共享以提高性能' },
      { id: 'c', text: '由服务层显式开启和结束事务，Repository 不私自 commit' },
      { id: 'd', text: '列表查询使用 selectinload / joinedload 显式预加载关系，避免 N+1' },
      { id: 'e', text: '在事务外访问已过期且 Session 已关闭的对象关系属性，依赖自动懒加载' },
    ],
    correct: ['a', 'c', 'd'],
    explanation:
      'Session 是工作单元且非线程安全，应在每个请求/任务内独立创建并关闭；事务边界由服务层控制，Repository 不应偷偷提交；列表查询应显式预加载避免 N+1。Session 关闭后对象属性过期时再触发懒加载会抛出 DetachedInstanceError，应在事务内构造响应 DTO。',
  },
  {
    id: 'py-sql-07',
    moduleId: 'sql',
    type: 'single',
    difficulty: '实战',
    prompt: '在千万行的 PostgreSQL 表上新增一个可空列并回填历史数据，哪种迁移策略最稳妥？',
    options: [
      { id: 'a', text: '一步执行 ADD COLUMN ... NOT NULL 并 UPDATE 全表，再提交' },
      { id: 'b', text: '先加可空列，分批回填并校验；需要 NOT NULL 时再通过 CHECK NOT VALID + VALIDATE 或后续迁移收紧约束' },
      { id: 'c', text: '直接新建一张表复制所有数据，再删除旧表，不需要兼容窗口' },
      { id: 'd', text: '在应用启动时用 autogenerate 自动生成并直接执行，无需人工审查' },
    ],
    correct: ['b'],
    explanation:
      '大表上直接加非空列或一次性全表 UPDATE 会持有强锁并产生大量 WAL，阻塞读写。expand-contract 做法是先扩展结构，分批回填，再校验并收紧约束；PostgreSQL 可用 CHECK ... NOT VALID 后 VALIDATE CONSTRAINT 降低锁强度。',
  },
  {
    id: 'py-sql-08',
    moduleId: 'sql',
    type: 'multiple',
    difficulty: '实战',
    prompt: '关于 Alembic 迁移与 PostgreSQL 在线 DDL，以下哪些说法正确？（多选）',
    options: [
      { id: 'a', text: 'CREATE INDEX CONCURRENTLY 不阻塞正常写入，但不能运行在事务块内' },
      { id: 'b', text: 'autogenerate 生成的迁移只是草稿，CHECK、部分索引、数据回填等可能需要手写审查' },
      { id: 'c', text: 'CONCURRENTLY 建索引失败可能留下 INVALID 索引，需要检查并清理后重试' },
      { id: 'd', text: 'Alembic 默认会自动为所有数据回填生成安全的 downgrade' },
      { id: 'e', text: '数据库密码应通过环境变量或密钥管理注入，不应硬编码在提交的 alembic.ini 中' },
    ],
    correct: ['a', 'b', 'c', 'e'],
    explanation:
      'CONCURRENTLY 建索引不持有阻塞写入的强锁，但耗时更长、不能在事务块内执行，失败会留下 INVALID 索引。Alembic autogenerate 对 CHECK、部分索引、并发选项和数据迁移识别有限，downgrade 也无法自动推断数据回滚，必须人工审查并在预发演练；凭据通过环境变量注入。',
  },
  {
    id: 'py-sql-09',
    moduleId: 'sql',
    type: 'single',
    difficulty: '进阶',
    prompt: '想输出某个月每一天的销售额，即使当天没有订单也要保留日期并显示 0。下面哪种写法最直接可靠？',
    lang: 'sql',
    code: `WITH RECURSIVE days(d) AS (
  SELECT :start_date
  UNION ALL
  SELECT date(d, '+1 day') FROM days WHERE d < :end_date
)
SELECT days.d, COALESCE(SUM(o.amount_cents), 0) AS revenue_cents
FROM days
LEFT JOIN orders o ON date(o.created_at) = days.d
GROUP BY days.d
ORDER BY days.d`,
    options: [
      { id: 'a', text: '用递归 CTE 生成连续日期作为左表，再 LEFT JOIN 订单按日聚合，用 COALESCE 把缺失日期补成 0' },
      { id: 'b', text: '只写 GROUP BY date(created_at)，数据库会自动补齐没有订单的日期' },
      { id: 'c', text: '用 ROW_NUMBER() OVER (ORDER BY created_at) 生成缺失的日期行' },
      { id: 'd', text: '用 HAVING COUNT(*) = 0 过滤出缺失日期并自动补零' },
    ],
    correct: ['a'],
    explanation:
      '递归 CTE 先构造连续日期序列作为左表，再 LEFT JOIN 订单并按日期聚合，COALESCE(SUM(...), 0) 把没有订单的日期补成 0。GROUP BY 只会对已存在的行分组，不会凭空生成缺失日期；ROW_NUMBER 只编号已有行，HAVING COUNT(*) = 0 也无法生成不存在的日期。',
  },
  {
    id: 'py-sql-10',
    moduleId: 'sql',
    type: 'multiple',
    difficulty: '实战',
    prompt: '关于数据库唯一约束与幂等写入，以下哪些说法正确？（多选）',
    options: [
      { id: 'a', text: '对 (owner_id, idempotency_key) 建唯一约束，可以由数据库保证同一用户的同一幂等键最多只有一条记录' },
      { id: 'b', text: 'SQLite 与 PostgreSQL 都支持 INSERT ... ON CONFLICT DO NOTHING / DO UPDATE，可配合唯一约束吸收并发重复插入' },
      { id: 'c', text: '应用层先 SELECT 确认不存在再 INSERT，就足以防止并发下的重复写入' },
      { id: 'd', text: '幂等记录与业务写入应放在同一事务里，业务失败一起回滚，避免“幂等键已占位但业务没执行”' },
      { id: 'e', text: '发生唯一键冲突时应忽略错误并继续提交事务里的半截业务写入' },
    ],
    correct: ['a', 'b', 'd'],
    explanation:
      '唯一约束是并发下防重复的最后一道防线，ON CONFLICT 让重复插入变成可预期的数据库行为。先 SELECT 再 INSERT 存在竞态：两个请求可能同时查到不存在。幂等记录必须与业务写入同事务提交或回滚，否则会出现键已存在但业务未执行的“假成功”；冲突说明请求已处理过，应回滚或读取已有结果，而不是提交半截状态。',
  },
  {
    id: 'py-sql-11',
    moduleId: 'sql',
    type: 'single',
    difficulty: '实战',
    prompt: '在 SQLite 中对查询 `SELECT id FROM entries WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 20` 执行 EXPLAIN QUERY PLAN，看到 `SEARCH entries USING COVERING INDEX entries_account_order_idx (account_id=?)`，且没有 `USE TEMP B-TREE FOR ORDER BY`。最准确的解释是？',
    options: [
      { id: 'a', text: '复合索引 (account_id, created_at DESC, id DESC) 同时覆盖过滤列、排序列与查询所需列，能按索引顺序直接取前 20 行，无需回表或临时排序' },
      { id: 'b', text: 'COVERING INDEX 表示查询完全不读索引，只扫描表数据' },
      { id: 'c', text: '没有 TEMP B-TREE 说明数据库忽略了 ORDER BY，返回顺序不再有保证' },
      { id: 'd', text: 'SQLite 只有在 LIMIT 小于 10 时才会使用复合索引' },
    ],
    correct: ['a'],
    explanation:
      'SEARCH ... USING COVERING INDEX 表示数据库通过索引定位并直接从索引读出查询需要的列；account_id 等值条件后面的索引列正好按 created_at DESC, id DESC 排列，因此不需要 USE TEMP B-TREE FOR ORDER BY，可以顺序读满 LIMIT 20 就停止。若排序列与索引顺序不一致或对 account_id 使用范围条件，就会出现临时 B-tree 排序。',
  },
  {
    id: 'py-sql-12',
    moduleId: 'sql',
    type: 'multiple',
    difficulty: '实战',
    prompt: '多个 worker 从 jobs 表抢占待执行任务时，以下哪些做法有助于避免重复执行和长时间持锁？（多选）',
    options: [
      { id: 'a', text: 'PostgreSQL 可在子查询中用 SELECT ... FOR UPDATE SKIP LOCKED 跳过其他 worker 已锁定的行，再用 UPDATE ... RETURNING 标记为 running' },
      { id: 'b', text: 'SQLite 不支持 FOR UPDATE SKIP LOCKED，但可用 BEGIN IMMEDIATE 串行化写事务，并用带旧状态条件的 UPDATE ... RETURNING 原子抢占' },
      { id: 'c', text: '抢占后检查影响行数或 RETURNING 是否返回行，能发现租约过期、任务已被别人接管的竞态' },
      { id: 'd', text: '先在 Python 里 SELECT 出最小 id，再另起事务 UPDATE 同一行，并发下也不会重复抢占' },
      { id: 'e', text: '在持有数据库写事务时执行慢网络调用可以缩短锁持有时间' },
    ],
    correct: ['a', 'b', 'c'],
    explanation:
      'SKIP LOCKED 让并发事务跳过已锁定的任务行；SQLite 没有行级锁，可用 BEGIN IMMEDIATE 串行化写事务，再用单条条件 UPDATE ... RETURNING 原子完成“挑选 + 标记”。无论哪种数据库，都要以返回行或影响行数确认自己真正抢到任务。先 SELECT 再另起事务 UPDATE 存在竞态；持有写事务期间执行慢网络调用会拉长锁持有时间、阻塞其他 worker，应把网络调用放到事务之外。',
  },
]
