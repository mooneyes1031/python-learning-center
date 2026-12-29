import type { QuizQuestion } from '@/types/content'

export const dataQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-data-01',
    moduleId: 'data',
    type: 'single',
    difficulty: '入门',
    prompt: '读写文本文件时，为什么推荐 with open(path, encoding="utf-8") as f 这种写法？',
    options: [
      { id: 'a', text: 'with 能自动提高文件读写速度' },
      { id: 'b', text: 'with 保证离开代码块时关闭文件（即使中途抛异常），显式 encoding 避免依赖平台默认编码' },
      { id: 'c', text: 'with 会自动把文件内容转成 JSON' },
      { id: 'd', text: '只有二进制模式才能用 with' },
    ],
    correct: ['b'],
    explanation:
      '文本模式如果不写 encoding，会使用平台默认编码（Windows 常见 GBK），同一份文件换台机器就可能乱码。with 语句通过上下文管理器保证 close 一定执行，避免文件句柄泄漏和缓冲区未刷新。',
  },
  {
    id: 'py-data-02',
    moduleId: 'data',
    type: 'single',
    difficulty: '进阶',
    prompt: '要把配置可靠地写入 config.json，避免进程中途崩溃留下半截文件，最推荐的做法是？',
    options: [
      { id: 'a', text: 'open(target, "w") 直接覆盖写，写完 close' },
      { id: 'b', text: '先写到同目录的临时文件并 flush / fsync，再用 os.replace(tmp, target) 原子替换' },
      { id: 'c', text: '先删除旧文件，再创建新文件写入' },
      { id: 'd', text: '写两遍，第二遍覆盖第一遍' },
    ],
    correct: ['b'],
    explanation:
      '直接覆盖写会在写到一半时清空原文件，崩溃后既没有旧文件也没有完整的新文件。同目录临时文件 + os.replace 在同一文件系统内是原子操作：读者要么看到完整的旧版本，要么看到完整的新版本。',
  },
  {
    id: 'py-data-03',
    moduleId: 'data',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面哪段代码能安全地按用户名查询数据库？',
    options: [
      { id: 'a', text: 'cur.execute(f"SELECT * FROM users WHERE name = \'{name}\'")' },
      { id: 'b', text: 'cur.execute("SELECT * FROM users WHERE name = \'" + name + "\'")' },
      { id: 'c', text: 'cur.execute("SELECT * FROM users WHERE name = ?", (name,))' },
      { id: 'd', text: 'cur.execute("SELECT * FROM users WHERE name = %s" % name)' },
    ],
    correct: ['c'],
    explanation:
      '把外部输入拼进 SQL 文本，攻击者传入类似 " OR 1=1 --" 就能改变语句含义。参数化查询用占位符把“代码”和“数据”分开，数据库驱动负责安全转义与绑定。',
  },
  {
    id: 'py-data-04',
    moduleId: 'data',
    type: 'single',
    difficulty: '进阶',
    prompt: '在 sqlite3 中使用 with conn: 代码块，事务在什么时候提交或回滚？',
    options: [
      { id: 'a', text: '进入块时立即提交，退出块时回滚' },
      { id: 'b', text: '块正常结束时提交；块内抛出异常时回滚' },
      { id: 'c', text: '无论是否异常都提交，所以需要在块内手写 rollback' },
      { id: 'd', text: 'with conn 只负责关闭连接，不涉及事务' },
    ],
    correct: ['b'],
    explanation:
      'sqlite3 连接的上下文管理器会在正常退出时 commit，异常退出时 rollback。注意它不会关闭连接，关闭仍需 conn.close()。把一组相关写入放进一个事务，才能保证原子性。',
  },
  {
    id: 'py-data-05',
    moduleId: 'data',
    type: 'single',
    difficulty: '实战',
    prompt: 'Windows 上导出的 CSV 用 open(path, encoding="utf-8") 读取时报 UnicodeDecodeError，最可能的原因和处理方式是？',
    options: [
      { id: 'a', text: '文件损坏，只能丢弃重做' },
      { id: 'b', text: '文件很可能不是 UTF-8（常见是 GBK 或 UTF-8 BOM），确认来源后改用对应 encoding，例如 gbk 或 utf-8-sig，或先按字节读取再探测' },
      { id: 'c', text: 'CSV 不能包含中文，必须删除中文列' },
      { id: 'd', text: '把 open 改成二进制模式直接当字符串处理即可' },
    ],
    correct: ['b'],
    explanation:
      '编码错误通常是“读的编码”和“写的编码”不一致：gbk 写出的文件用 utf-8 解码就会失败，带 BOM 的 UTF-8 文件则应该用 utf-8-sig。处理外部文件时显式指定 encoding，并在边界报告编码问题，比默认编码可靠得多。',
  },
  {
    id: 'py-data-06',
    moduleId: 'data',
    type: 'single',
    difficulty: '进阶',
    prompt: '关于 Decimal 与 float 在金额计算中的使用，哪项正确？',
    code: `from decimal import Decimal

print(Decimal('0.1') + Decimal('0.2') == Decimal('0.3'))
print(0.1 + 0.2 == 0.3)`,
    options: [
      { id: 'a', text: 'True 和 True' },
      { id: 'b', text: 'True 和 False' },
      { id: 'c', text: 'False 和 False' },
      { id: 'd', text: 'False 和 True' },
    ],
    correct: ['b'],
    explanation:
      'Decimal 按十进制精确表示小数，Decimal("0.1") + Decimal("0.2") 正好等于 Decimal("0.3")；二进制浮点无法精确表示 0.1 和 0.2，相加后与 0.3 有微小差异。注意要用字符串构造 Decimal，Decimal(0.1) 会把这个二进制误差也带进去。',
  },
  {
    id: 'py-data-07',
    moduleId: 'data',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '做批量数据清洗与汇总时，以下哪些做法是合理的？（多选）',
    options: [
      { id: 'a', text: '逐行校验并记录坏数据的行号，坏行不拖垮整批处理' },
      { id: 'b', text: '用生成器按行流式读取，避免把大文件一次性读进内存' },
      { id: 'c', text: '金额汇总使用 Decimal，避免浮点累计误差' },
      { id: 'd', text: '把所有原始记录（包括用户敏感字段）完整打印进日志，方便随时排查' },
    ],
    correct: ['a', 'b', 'c'],
    explanation:
      '数据管道要能处理“部分坏数据”：可追踪的拒绝报告比整体失败更有用，流式迭代控制内存，Decimal 保证金额精度。原始数据可能包含手机号、地址等敏感信息，不应无差别写入日志；日志应记录行号、原因和必要的脱敏字段。',
  },
  {
    id: 'py-data-08',
    moduleId: 'data',
    type: 'single',
    difficulty: '进阶',
    prompt: '用 csv.reader 读取包含两行 "a,b" 和 "1,2" 的文本，得到的结果是什么？',
    code: `from csv import reader
print(list(reader(['a,b', '1,2'])))`,
    options: [
      { id: 'a', text: "[['a', 'b'], ['1', '2']]" },
      { id: 'b', text: "[['1', '2']]" },
      { id: 'c', text: "[{'a': '1', 'b': '2'}]" },
      { id: 'd', text: "['a,b', '1,2']" },
    ],
    correct: ['a'],
    explanation:
      'csv.reader 把每一行解析成字段列表，包括表头行；如果想跳过表头或按列名访问，可以用 next(reader) 手动跳过表头，或改用 csv.DictReader（它会把表头行当成键，返回字典）。',
  },
]
