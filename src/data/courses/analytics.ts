import type { Lesson } from '@/types/content'

export const analyticsLessons: Lesson[] = [
  {
    slug: 'python-pandas-model',
    moduleId: 'analytics',
    order: 1,
    title: 'pandas 数据模型：Series、DataFrame 与 Copy-on-Write',
    summary:
      '把 DataFrame 理解成“带标签的列式表格”，分清索引、列、dtype 与视图/副本的边界。用 loc / iloc 明确选择，用 Copy-on-Write 心智模型避免隐式链式赋值，让后续清洗和聚合都建立在可预测的数据结构上。',
    minutes: 12,
    level: '入门',
    tags: ['pandas', 'DataFrame', 'Series', 'Copy-on-Write', 'dtype'],
    objectives: [
      '解释 Series、DataFrame、Index 与 dtype 的关系，读懂 shape、dtypes 与 info() 的输出',
      '用 loc、iloc、布尔掩码和 assign 完成可预测的选列、过滤与派生列',
      '理解 Copy-on-Write 与链式赋值的风险，在需要独立修改时显式调用 copy()',
    ],
    context: {
      scene: '运营同学发来一份订单明细，让你“把退款订单的金额改成负数，再加一列毛利”。你写了 `df[df.status == "refunded"]["amount"] *= -1`，控制台只给了一句警告，结果退款金额完全没变；另一段代码直接修改了切片，原表却意外跟着变了。',
      why: 'pandas 的便利来自标签对齐和自动类型推断，但坑也来自同一处：什么时候返回视图、什么时候返回副本，索引是否对齐，dtype 是否悄悄变成 object。先把数据模型想清楚，后面的清洗与聚合才不会靠猜。',
      where: '读取 CSV / Excel / Parquet 后的探索性分析、指标计算、特征工程、数据质量检查与报表生成。',
      role: 'pandas 在分析链路里承担“内存中的关系表”角色：上游接文件或数据库，下游接聚合、可视化或导出；DataFrame 的每一列都带明确 dtype，是后续可复现计算的基础。',
    },
    plain: {
      oneLiner: 'DataFrame 像一张每列都标了类型、每行都有编号的 Excel 表，Series 就是其中一列。',
      analogy: '把 DataFrame 想成仓库货架：列是货架分区，索引是每个格子的编号，dtype 规定这个分区只能放同一种货物。按编号取货（loc）和按位置取货（iloc）是两条不同的通道。',
      misconception: '以为 `df[df.status == "refunded"]` 拿到的是原表的一部分，改它就会改原表；或者反过来以为任何切片都是独立副本。pandas 3 默认启用 Copy-on-Write：切片是延迟复制的，只有通过明确赋值才会写回，链式赋值 `df[...][...] = ...` 不保证生效。',
    },
    blocks: [
      {
        type: 'p',
        text: 'DataFrame 由三部分组成：**索引**（行标签）、**列**（每列是一个 Series，共享同一个行索引）和** dtype**。读数据的第一步不是急着算指标，而是用 `shape`、`columns`、`dtypes`、`head()` 和 `info()` 确认行列数、缺失情况和每列的真实类型。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '先体检，再动手',
          code: `import pandas as pd

orders = pd.read_csv("data/orders.csv", dtype=str, keep_default_na=False)
print(orders.shape)          # (114, 9)
print(orders.columns.tolist())
print(orders.dtypes)         # 全部是 str/object，原始文本没有被自动改写
print(orders.head(3))

# 选定列并转换成明确的分析类型
typed = orders.assign(
    quantity=pd.to_numeric(orders["quantity"].str.strip(), errors="coerce"),
    order_date=pd.to_datetime(orders["order_date"].str.strip().str.replace("/", "-"), errors="coerce"),
)
print(typed[["order_id", "order_date", "quantity"]].dtypes)
print(typed["quantity"].isna().sum())   # 无法转成数字的行数`,
        },
      },
      {
        type: 'plain',
        focus: '索引对齐到底在做什么？',
        text: '当两个 Series 相加、或给 DataFrame 赋一列新值时，pandas 会按行索引标签对齐，而不是按行的先后顺序硬拼。索引相同的位置相加，对不上的位置变成缺失值。这也是为什么过滤后保留原索引时，直接赋值可能产生大量 NaN。',
        terms: [
          { term: 'Index', meaning: '行标签，默认是 0 到 n-1 的整数，但可以是日期、订单号或复合索引。' },
          { term: 'Series', meaning: '带索引的一维数组，有名字和单一 dtype；DataFrame 的一列就是 Series。' },
          { term: 'dtype', meaning: '列的数据类型，如 int64、float64、string、category、datetime64[ns]；决定能做什么运算。' },
          { term: 'Copy-on-Write', meaning: 'pandas 3 默认策略：切片共享底层数据直到真正发生修改，修改时自动复制，避免隐式副作用。' },
        ],
        example: 'left = pd.Series([10, 20], index=["a", "b"])\nright = pd.Series([1, 2], index=["b", "a"])\nprint((left + right).tolist())  # [11, 22]，按标签对齐而不是按位置',
      },
      {
        type: 'h2',
        text: '用 loc、iloc 与 assign 写可预测的选择',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '选择、过滤与派生列',
          code: `clean = typed.dropna(subset=["quantity"]).reset_index(drop=True)

# loc：按标签/条件选择；iloc：按位置选择（左闭右开）
paid = clean.loc[clean["status"].str.lower() == "paid", ["order_id", "unit_price", "quantity"]]
first_two = clean.iloc[:2, :3]

# 派生列用 assign，返回新对象，不修改上游
priced = paid.assign(
    unit_price_cents=(pd.to_numeric(paid["unit_price"], errors="coerce") * 100).round().astype("Int64"),
    quantity=paid["quantity"].astype("int64"),
)
priced = priced.assign(amount_cents=priced["unit_price_cents"] * priced["quantity"])
print(priced[["order_id", "amount_cents"]].head())

# 需要独立修改时才显式 copy
editable = priced.copy()
editable.loc[editable["amount_cents"] < 0, "amount_cents"] = 0`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要写链式赋值',
        text: '`df[mask]["amount"] = 0` 或 `df.loc[mask]["amount"] = 0` 都可能作用在临时对象上，在 Copy-on-Write 下不会更新原表。正确写法是一次性定位：`df.loc[mask, "amount"] = 0`；更推荐用 `assign` 或先 `copy()` 再改。',
      },
      {
        type: 'table',
        head: ['任务', '推荐写法', '注意点'],
        rows: [
          ['按列名选列', 'df["col"] / df[["a", "b"]]', '双中括号返回 DataFrame，单中括号返回 Series'],
          ['按条件过滤', 'df.loc[mask, cols]', '条件与 df 同索引；多个条件用 & | 并加括号'],
          ['按位置切片', 'df.iloc[0:5, 0:2]', '结束位置不包含；不依赖索引标签'],
          ['新增或替换列', 'df.assign(x=...) 或 df.loc[mask, "x"] = ...', '避免链式赋值；注意索引对齐'],
          ['查看类型与缺失', 'df.info() / df.isna().sum() / df.dtypes', '字符串列先按 str 读入再显式转换'],
        ],
      },
      {
        type: 'list',
        items: [
          '读原始文件时先声明 `dtype=str`、`keep_default_na=False`，把“解析”变成显式步骤，避免 pandas 悄悄把 `NA`、空串转成缺失或把编号读成数字。',
          '金额不要用 float 做最终聚合；先转成整数“分”或 Decimal，再求和与比较。',
          '过滤后如果后续要按位置写入或拼接，先 `reset_index(drop=True)`，避免旧索引制造对齐陷阱。',
          '把探索时的临时结果命名清楚，不要反复覆盖同一个变量；可复现的分析脚本每一步都应能单独检查。',
        ],
      },
    ],
    exercise: {
      question: '为什么 `df[df["status"] == "refunded"]["amount"] *= -1` 可能不会修改 `df`？如果要让退款订单金额变成负数，应该怎么写？',
      hint: '想想链式索引中间返回的是临时对象，以及 Copy-on-Write 下赋值应该落在哪个对象上。',
      answer: '`df[mask]` 先返回一个筛选后的对象，再对它的 `["amount"]` 赋值，修改可能落在临时副本上，原 `df` 不变。应使用单次定位：`df.loc[df["status"] == "refunded", "amount"] *= -1`；或者用函数式写法 `df.assign(amount=df["amount"].where(df["status"] != "refunded", -df["amount"]))` 生成新表。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一份 40 万行的订单表在分析脚本里经过 5 次过滤与拼接，内存从 120 MB 涨到 2 GB，而且某一步开始出现大量 NaN。排查发现：读取时没有指定 dtype，订单号被推断成 float 丢了前导零；拼接前没有 reset_index，两个 Series 按索引对齐后错位；每次修改都复制了整张宽表。',
      troubleshooting: [
        {
          symptom: '合并或相加后出现大量意外的 NaN',
          plain: '两列数据按标签对暗号，对不上暗号的位置只能留空。',
          likelyCause: '两个对象的索引不一致：过滤后保留了原始行号，或者 concat 时没有 ignore_index。',
          action: '检查 `left.index.equals(right.index)`；过滤后 `reset_index(drop=True)`；优先用 `merge` 按业务主键连接，而不是依赖索引隐式对齐。',
        },
        {
          symptom: '修改了切片，原 DataFrame 没有变化或变化不可预测',
          plain: '你在复印件上改了字，原件当然没变；链式赋值有时连复印件都没拿稳。',
          likelyCause: '使用了链式索引赋值 `df[mask][col] = ...`，在 Copy-on-Write 下写到了临时对象上。',
          action: '改为 `df.loc[mask, col] = value` 或 `df.assign(...)`；确实需要独立副本时显式 `df.copy()`，不要依赖 `SettingWithCopyWarning` 的旧行为。',
        },
        {
          symptom: '订单号末尾变成 .0，或某列被识别成 object 导致计算很慢',
          plain: '把编号当数字读，前导零和格式就被吃掉了。',
          likelyCause: '`read_csv` 自动类型推断把带空值的整数列推成 float，或混合了非法文本。',
          action: '读取时用 `dtype=str, keep_default_na=False` 保留原文；清洗阶段显式 `pd.to_numeric(..., errors="coerce")` 并用 `Int64` 可空整数；分类维度可转 `category` 降低内存。',
        },
      ],
      checklist: [
        { text: '读取后立即打印 shape、columns、dtypes 与缺失统计', note: '把行数、列数和关键 dtype 作为流水线的第一个断言，例如原始订单应为 114 行。' },
        { text: '脚本中没有链式赋值', note: '搜索 `]["` 后接等号的写法，全部改为 `.loc[mask, col] = ...` 或 `assign`。' },
        { text: '金额与编号列显式转换类型', note: '金额最终以整数分或 Decimal 聚合，订单号与 SKU 保持字符串，不让 pandas 自动推断。' },
      ],
      exercises: [
        {
          question: '为什么建议读取原始 CSV 时使用 `dtype=str, keep_default_na=False`，而不是让 pandas 自动推断？',
          hint: '想想订单号 `000123`、状态 `NA`、单价 `"¥1,234.50"` 被自动处理后会变成什么。',
          answer: '自动推断会把纯数字订单号变成整数丢失前导零，把 `NA` 或空串当成缺失值，把带货币符号的单价变成 object 甚至报错。先按字符串保留原始内容，再逐列显式解析并记录拒绝原因，数据质量才可审计。',
        },
        {
          question: '什么时候应该使用 `category` dtype？它有什么代价？',
          hint: '想想地区、渠道、状态这种低基数列与订单号这种高基数列的区别。',
          answer: '低基数、重复率高的维度列（地区、渠道、状态）适合转成 `category`，可显著减少内存并加速 groupby。代价是类别集合需要管理：新增类别要先 add_categories 或重新构造，且不能随意与未对齐类别的 Series 比较；订单号这类高基数列不应转 category。',
        },
      ],
      references: [
        { label: 'pandas 官方文档：DataFrame 与 Series', url: 'https://pandas.pydata.org/docs/user_guide/dsintro.html' },
        { label: 'pandas Copy-on-Write 指南', url: 'https://pandas.pydata.org/docs/user_guide/copy_on_write.html' },
      ],
    },
  },
  {
    slug: 'python-data-cleaning',
    moduleId: 'analytics',
    order: 2,
    title: '读取与清洗：dtype、缺失值与拒绝明细',
    summary:
      '把“脏数据”当作常态而不是意外：用显式 dtype 读入原始文本，逐条规则解析价格、数量、日期与状态，坏行记录源行号和第一个拒绝原因而不拖垮整批，重复订单按更新时间去重，缺失维度填充“未知”并保留金额守恒。',
    minutes: 13,
    level: '进阶',
    tags: ['read_csv', '数据清洗', '缺失值', '去重', '数据质量'],
    objectives: [
      '用 read_csv 的 dtype、keep_default_na 与 usecols 控制读取边界，保留源行号',
      '把多列校验组织成互不覆盖的拒绝原因，输出可追溯的 rejected 明细与清洗统计',
      '按业务规则处理重复记录与缺失维度，并验证清洗前后金额守恒',
    ],
    context: {
      scene: '财务导出的订单 CSV 里混着 `¥1,234.50`、`2026/01/05`、小写 sku、`PAID` 与 `refund`、空地区、空渠道、重复订单号，以及 10 行日期/数量/单价非法的坏数据。上一版脚本直接 `pd.read_csv` 后 `dropna()`，结果金额少了 12%，没人知道少了哪些订单。',
      why: '清洗不是“把脏值删掉”，而是做出一组可解释、可复现、可审计的决定：哪些行拒绝、为什么拒绝、拒绝后总额差多少、缺失维度是填充还是丢弃。审计要求每条被拒绝的记录都能追回源文件行号。',
      where: '财务报表、经营分析、数据仓库入仓、对账、风控特征准备、迁移前的数据体检。',
      role: '清洗层把不可信的外部文件变成带质量证明的干净明细表；它既是分析的口径起点，也是数据质量报告的证据来源。',
    },
    plain: {
      oneLiner: '清洗就是给原始数据过安检：合格的贴标签放行，不合格的记下原因和行号，不直接倒进垃圾桶。',
      analogy: '像超市收货：先按箱单核对品名、数量、单价，坏掉的商品放进“拒收区”并登记原因，缺了产地标签的仍可上架但标成“未知”，而不是整箱退货。',
      misconception: '以为 `dropna()` 和 `drop_duplicates()` 就能解决脏数据。直接删行会丢掉金额、无法解释差异，还可能把“数量为 0”或“单价为空”混在一起；去重如果不看更新时间，会保留旧状态而不是最新状态。',
    },
    blocks: [
      {
        type: 'p',
        text: '清洗的第一步是**只读原始文件**：用 `dtype=str`、`keep_default_na=False` 把每个字段按原样读进来，再用 `reset_index` 或插入 `source_row` 记录它在 CSV 里的行号（表头是第 1 行，第一条数据是第 2 行）。这样无论后续怎么过滤，都能回答“这条坏数据来自哪里”。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '保留原文与源行号',
          code: `import pandas as pd

COLUMNS = ["order_id", "order_date", "sku", "quantity", "unit_price", "region", "channel", "status", "updated_at"]

def read_orders_raw(path: str) -> pd.DataFrame:
    frame = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8")
    missing = [c for c in COLUMNS if c not in frame.columns]
    if missing:
        raise ValueError(f"订单文件缺少列：{', '.join(missing)}")
    frame = frame[COLUMNS].copy()
    frame.insert(0, "source_row", range(2, len(frame) + 2))
    return frame`,
        },
      },
      {
        type: 'plain',
        focus: '拒绝原因为什么要“只记第一个”？',
        text: '一行数据可能同时有日期非法和单价非法。如果每个原因都记一遍，拒绝行数会重复计算，质量报告对不上原始行数。用有序的掩码依次标记，只给还没有原因的行写入第一个原因：既保证每行恰好一个原因，也保证规则顺序固定、结果可复现。',
        terms: [
          { term: '拒绝明细', meaning: '一张与被拒行一一对应的表，保留原始字段、source_row 与 reason，供人工复核。' },
          { term: '缺失维度', meaning: '地区、渠道这类描述性字段为空；通常填充为“未知”而不是丢单，以保持金额守恒。' },
          { term: '去重键', meaning: '判断重复的业务主键，如 order_id；保留哪一条由 updated_at 与源行号决定。' },
          { term: '守恒校验', meaning: '清洗后有效行 + 拒绝行 = 原始行；各维度汇总净收入等于整体净收入。' },
        ],
        example: 'reason = pd.Series("", index=work.index, dtype="object")\ndef mark(mask, code):\n    nonlocal_reason = (reason == "") & mask.fillna(False)\n    reason[nonlocal_reason] = code',
      },
      {
        type: 'h2',
        text: '把规则写成有顺序的校验流水线',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '严格解析与有序拒绝',
          code: `import re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

PRICE = re.compile(r"^(?:\\d+|\\d{1,3}(?:,\\d{3})+)(?:\\.\\d{1,2})?$")
STATUS = {"paid": "paid", "refunded": "refunded", "refund": "refunded", "cancelled": "cancelled", "canceled": "cancelled"}

def parse_price_cents(raw: object) -> int:
    text = str(raw).strip()
    for symbol in ("¥", "￥", "$"):
        text = text.replace(symbol, "")
    text = text.strip()
    if not PRICE.fullmatch(text):
        raise ValueError(f"非法价格：{raw!r}")
    value = Decimal(text.replace(",", ""))
    if value < 0 or value >= Decimal("100000000"):
        raise ValueError(f"价格越界：{raw!r}")
    return int((value * 100).to_integral_value(rounding=ROUND_HALF_UP))

def clean_orders(raw: pd.DataFrame, products: pd.DataFrame):
    work = raw.copy()
    reason = pd.Series("", index=work.index, dtype="object")
    def mark(mask, code):
        hit = (reason == "") & mask.fillna(False)
        reason.loc[hit] = code

    work["order_id"] = work["order_id"].str.strip().str.upper()
    mark(~work["order_id"].str.fullmatch(r"ORD-\\d{5}"), "invalid_order_id")

    work["updated_at"] = pd.to_datetime(work["updated_at"].str.strip(), format="%Y-%m-%dT%H:%M:%S", errors="coerce")
    mark(work["updated_at"].isna(), "invalid_updated_at")

    work["sku"] = work["sku"].str.strip().str.upper()
    mark(work["sku"] == "", "missing_sku")
    mark(~work["sku"].isin(set(products["sku"])), "unknown_sku")

    work["quantity"] = pd.to_numeric(work["quantity"].str.strip(), errors="coerce")
    mark(~work["quantity"].fillna(0).gt(0) | ~work["quantity"].fillna(0).mod(1).eq(0), "invalid_quantity")

    work["status"] = work["status"].str.strip().str.lower().map(STATUS)
    mark(work["status"].isna(), "invalid_status")

    rejected = raw.loc[reason != ""].assign(reason=reason[reason != ""])
    clean = work.loc[reason == ""].copy()
    return clean, rejected, reason`,
        },
      },
      {
        type: 'table',
        head: ['字段', '规范化', '拒绝条件（示例）'],
        rows: [
          ['order_id', '去空白、转大写', '不匹配 `ORD-\\d{5}`'],
          ['order_date', '只接受 YYYY-MM-DD / YYYY/MM/DD', '非法日期或非零填充格式'],
          ['sku', '去空白、转大写', '为空或不在商品目录'],
          ['quantity', '去空白后转整数', '非纯数字或 <= 0'],
          ['unit_price', '去货币符号与千分位，转整数分', '非十进制、负数、超过两位小数'],
          ['status', '小写并映射别名', '不在 paid/refunded/cancelled 集合'],
          ['region / channel', '去空白；channel 转小写；空值填“未知”', '不拒绝，只统计填充行数'],
        ],
      },
      {
        type: 'h2',
        text: '去重、填充与质量统计',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '按更新时间保留最新记录',
          code: `# 1) 同一订单号：updated_at 最新的胜出；时间相同保留源文件中靠后的行
clean = clean.sort_values(["updated_at", "source_row"], kind="mergesort")
before = len(clean)
clean = clean.drop_duplicates(subset=["order_id"], keep="last")
duplicates_removed = before - len(clean)

# 2) 缺失维度填充为“未知”，并记录填充了多少行
for column in ("region", "channel"):
    missing = clean[column].str.strip() == ""
    clean[column] = clean[column].str.strip().mask(missing, "未知")
    print(column, "填充", int(missing.sum()), "行")

# 3) 行数守恒与拒绝原因分布
assert len(clean) + len(rejected) + duplicates_removed == len(raw)
print(rejected["reason"].value_counts().sort_index())`,
        },
      },
      {
        type: 'callout',
        tone: 'tip',
        title: '清洗统计也是交付物',
        text: '把 `raw_rows`、`rejected_rows`、`duplicate_rows_removed`、`valid_orders`、`imputed_region`、`imputed_channel` 与 `rejected_by_reason` 写进 JSON，报告里的“原始 114 行 → 有效 103 笔、拒绝 10 行、去重 1 行”就能被机器复核，而不是靠人眼对数。',
      },
      {
        type: 'list',
        items: [
          '不要用 `errors="ignore"` 掩盖解析失败；要么严格拒绝，要么明确记录为缺失，不能悄悄跳过。',
          '拒绝明细要保留原始值，不要只留下清洗后的半成品，否则人工复核时看不到问题现场。',
          '去重前先排序并固定 tie-break 规则（如 source_row），否则相同输入在不同版本或并行执行下可能保留不同记录。',
          '清洗函数保持纯函数：不修改传入的 raw 与 products，返回新的 DataFrame 与统计字典，便于测试与重复运行。',
        ],
      },
    ],
    exercise: {
      question: '同一订单号出现两条记录：一条 `updated_at` 较新但状态是 `cancelled`，另一条较旧但状态是 `paid`。按“保留最新状态”的口径应该保留哪条？为什么不能先按状态优先级过滤再去重？',
      hint: '想想订单状态的生命周期：已支付之后可能被取消或退款。',
      answer: '应保留 `updated_at` 较新的 `cancelled`。先按状态优先级（比如先留 paid）会篡改订单的最终状态，把已取消订单重新算成收入。正确顺序是先规范化与校验所有字段，再按 `updated_at` 最新（相同则源行靠后）去重，最后才按最终状态计算收入、退款或取消。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '月底对账时财务发现报表净收入比支付平台少了 4,757.75 元。排查发现清洗脚本把 `refund` 和 `canceled` 当成非法状态整行删除了，还因为去重时用了 `keep="first"` 保留了旧状态。更麻烦的是拒绝明细没有保留源行号，无法定位被删的是哪些订单。',
      troubleshooting: [
        {
          symptom: '清洗后行数比预期少很多，但拒绝原因统计只有一种',
          plain: '所有问题都被同一个“兜底”理由吞掉了，看不出真正原因。',
          likelyCause: '把所有解析异常都 `except Exception` 记为同一类，或直接 `dropna()` 没有留痕。',
          action: '按列拆分解析步骤与拒绝代码，每个代码只对应一种可操作的原因；为每类原因写至少一个参数化测试，并用行数守恒断言 `有效 + 拒绝 + 去重 = 原始`。',
        },
        {
          symptom: '同一份文件跑两次，有效订单数一致但具体订单不同',
          plain: '平局时没有规定谁赢，每次排序结果可能不一样。',
          likelyCause: '去重排序不稳定，或 `updated_at` 存在相同时间却没有 tie-break 字段。',
          action: '使用 `sort_values([..., "source_row"], kind="mergesort")` 并配合 `drop_duplicates(keep="last")`；把“时间相同保留靠后行”写进文档和测试。',
        },
        {
          symptom: '地区 × 渠道透视表出现 ONLINE、offline 两个列，合计对不上',
          plain: '同一家店因为招牌大小写不同被当成了两家。',
          likelyCause: '只对地区做了填充，没有对渠道去空白与统一大小写。',
          action: '维度列统一 `str.strip()`，渠道转小写后再判断缺失并填充“未知”；在质量检查里断言每个维度列的取值集合符合预期。',
        },
      ],
      checklist: [
        { text: '原始文件只读，清洗产生新对象', note: '函数内部第一行 `work = raw.copy()`，不修改传入的 DataFrame 或商品目录。' },
        { text: '每条拒绝记录有且只有一个原因和源行号', note: '拒绝表包含 `source_row` 与 `reason`，原因代码集合固定并写入报告。' },
        { text: '去重与缺失填充规则有测试', note: '覆盖 updated_at 最新胜出、同时间保留靠后行、缺失地区/渠道填充“未知”与渠道小写化。' },
      ],
      exercises: [
        {
          question: '为什么单价要解析成整数“分”，而不是直接 `astype(float)` 后求和？',
          hint: '试试 `0.1 + 0.2`，再想想 10 万行金额累加后的对账差异。',
          answer: '二进制浮点无法精确表示 0.1、19.90 等十进制小数，逐行累加会产生分位误差，导致报表与支付平台对不上。先解析为整数分（或 Decimal）再乘数量、求和，所有聚合都是精确整数运算；只在展示时除以 100 并格式化。',
        },
        {
          question: '缺失地区或渠道的订单，为什么默认填充“未知”而不是删除？什么情况下才应该删除？',
          hint: '删除这行会怎样影响净收入守恒？如果缺失的是金额或数量呢？',
          answer: '地区、渠道是分析维度，缺失不代表交易不存在；删除会让净收入、销量与订单数全部少算，破坏金额守恒。填充“未知”既保留金额，又让缺失情况在透视表里可见。只有金额、数量、状态等核心度量非法无法可靠计算时才拒绝整行。',
        },
      ],
      references: [
        { label: 'pandas 官方文档：read_csv 与 dtype 选项', url: 'https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html' },
        { label: 'pandas 用户指南：Working with missing data', url: 'https://pandas.pydata.org/docs/user_guide/missing_data.html' },
      ],
    },
  },
  {
    slug: 'python-groupby-merge',
    moduleId: 'analytics',
    order: 3,
    title: '分组、连接与透视：让指标口径可验证',
    summary:
      '用 merge(validate="many_to_one") 防止连接膨胀，用命名聚合把收入、退款、销量与订单数写在同一张表里，用符号列统一处理 paid / refunded / cancelled 三种状态，再用 pivot_table 与守恒断言确保各维度汇总和整体 KPI 完全一致。',
    minutes: 13,
    level: '进阶',
    tags: ['groupby', 'merge', 'pivot_table', '指标口径', '数据校验'],
    objectives: [
      '用 merge 的 validate 与 indicator 检查连接基数，避免一对多导致金额翻倍',
      '用 groupby.agg 的命名聚合与符号列，把订单状态映射为收入、毛利与销量的增减',
      '用 pivot_table 生成带合计的地区 × 渠道矩阵，并用守恒断言验证各维度汇总等于整体 KPI',
    ],
    context: {
      scene: '你写了一个按品类汇总净收入的查询，数字比整体 KPI 多了 18%。原因是订单表按 sku 连接商品目录时，目录里同一个 sku 被运营录入了两次，连接后订单行数翻倍；同时退款订单没有冲减成本，毛利率虚高。老板只问了一句：“哪个数字能对外？”',
      why: '分组和连接本身不难，难的是口径：一行订单在什么状态下贡献多少收入、成本和销量；连接基数是否被悄悄放大；分母该用成交额还是净收入。把这些规则写成可验证的列与断言，报表才经得起追问。',
      where: '经营日报、品类与渠道分析、商品排行、客户分层、 cohort 分析、财务对账。',
      role: '聚合层把明细订单翻译成业务指标；连接负责补齐商品与维度信息，分组与透视负责把明细压缩成可决策的表格，守恒断言负责证明压缩过程没有丢钱。',
    },
    plain: {
      oneLiner: 'groupby 是把相同标签的行收进同一个抽屉，agg 是给每个抽屉贴上几个小计标签。',
      analogy: '连接像给每张订单贴上商品标签：标签册里同一个编号只能有一张卡片，否则一张订单会被贴两次标签，统计时就被算了两次。',
      misconception: '以为 `groupby().mean()` 的“平均毛利率”可以直接对各品类毛利率再取平均。比率的分母不同，平均比率不等于整体比率；整体毛利率必须用总净毛利 ÷ 总净收入重新计算。',
    },
    blocks: [
      {
        type: 'p',
        text: '先把状态翻译成数值列，再聚合。对 `paid` 记符号 `+1`，`refunded` 记 `-1`，`cancelled` 记 `0`；成交额只看 `paid + refunded`（曾经成交），净收入用符号相乘后求和。这样“已取消订单不影响收入”“退款冲减收入与成本”就变成一列乘法，而不是散落在各处的 if。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '连接商品目录并派生指标列',
          code: `import pandas as pd

SIGN = {"paid": 1, "refunded": -1, "cancelled": 0}
SALE = {"paid", "refunded"}

def enrich_orders(orders: pd.DataFrame, products: pd.DataFrame) -> pd.DataFrame:
    catalog = products[["sku", "product_name", "category", "unit_cost_cents"]].copy()
    if catalog["sku"].duplicated().any():
        raise ValueError("商品目录 sku 不唯一，无法按 many_to_one 连接")

    merged = orders.merge(catalog, on="sku", how="left", validate="many_to_one")
    if merged["product_name"].isna().any():
        raise ValueError("订单引用了目录中不存在的 sku")

    sign = merged["status"].map(SIGN).fillna(0).astype("int64")
    is_sale = merged["status"].isin(SALE)
    gross = (merged["unit_price_cents"] * merged["quantity"]).astype("int64")
    cost = (merged["unit_cost_cents"] * merged["quantity"]).astype("int64")
    profit = gross - cost

    return merged.assign(
        is_sale=is_sale,
        sign=sign,
        sale_amount_cents=gross.where(is_sale, 0),
        sale_profit_cents=profit.where(is_sale, 0),
        net_revenue_cents=gross * sign,
        net_profit_cents=profit * sign,
        net_units=merged["quantity"] * sign,
    )`,
        },
      },
      {
        type: 'plain',
        focus: 'validate 参数在防什么？',
        text: 'merge 默认不检查连接基数：左表一行匹配右表多行时，结果会复制成多行，金额在后续求和时悄悄翻倍。`validate="many_to_one"` 明确声明“左表多行可以对应右表一行，但右表键必须唯一”，不满足就立刻抛错，而不是带着错误数字继续往下算。',
        terms: [
          { term: '连接基数', meaning: '左右表键的对应关系：一对一、多对一、一对多或多对多。' },
          { term: '行膨胀', meaning: '连接后行数多于预期，通常由右表键重复引起，会让求和类指标翻倍。' },
          { term: '命名聚合', meaning: '`agg(净收入=("net_revenue_cents", "sum"))` 这种写法，输出列名与聚合方式写在一起。' },
          { term: '透视表', meaning: '把行维度、列维度与度量值交叉汇总成矩阵，`margins=True` 追加行列合计。' },
        ],
        example: 'orders.merge(products, on="sku", how="left", validate="many_to_one")',
      },
      {
        type: 'h2',
        text: '命名聚合与整体 KPI',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'KPI 与品类汇总',
          code: `from decimal import Decimal, ROUND_HALF_UP

def ratio(numerator: int, denominator: int) -> float:
    if denominator == 0:
        return 0.0
    value = Decimal(numerator) / Decimal(denominator)
    return float(value.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP))

def compute_kpis(df: pd.DataFrame) -> dict:
    paid = df["status"] == "paid"
    refunded = df["status"] == "refunded"
    paid_revenue = int(df.loc[paid, "sale_amount_cents"].sum())
    refunded_amount = int(df.loc[refunded, "sale_amount_cents"].sum())
    gross_revenue = paid_revenue + refunded_amount
    net_revenue = paid_revenue - refunded_amount
    net_profit = int(df["net_profit_cents"].sum())
    sale_orders = int((paid | refunded).sum())
    aov = int((Decimal(gross_revenue) / Decimal(sale_orders)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)) if sale_orders else 0
    return {
        "paid_revenue_cents": paid_revenue,
        "refunded_amount_cents": refunded_amount,
        "gross_revenue_cents": gross_revenue,
        "net_revenue_cents": net_revenue,
        "net_profit_cents": net_profit,
        "aov_cents": aov,
        "refund_rate": ratio(refunded_amount, gross_revenue),
        "net_margin": ratio(net_profit, net_revenue),
    }

def category_performance(df: pd.DataFrame) -> pd.DataFrame:
    result = (
        df.groupby("category", as_index=False)
        .agg(
            成交额=("sale_amount_cents", "sum"),
            净收入=("net_revenue_cents", "sum"),
            净毛利=("net_profit_cents", "sum"),
            净销量=("net_units", "sum"),
            成交订单=("is_sale", "sum"),
        )
        .sort_values(["净收入", "category"], ascending=[False, True], kind="mergesort")
        .reset_index(drop=True)
    )
    result["净毛利率"] = [
        ratio(int(profit), int(revenue))
        for profit, revenue in zip(result["净毛利"], result["净收入"], strict=True)
    ]
    return result`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '退款金额不是 `net_revenue` 的负数求和',
        text: '退款冲减额要用 `status == "refunded"` 的原始成交金额（`sale_amount_cents`）单独求和；净收入 = 已支付金额 − 已退款金额。把两者混在一个字段里，退款率与 AOV 的分母就会算错。',
      },
      {
        type: 'h2',
        text: '透视表与三维度守恒',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '地区 × 渠道矩阵与守恒断言',
          code: `matrix = (
    df.pivot_table(
        index="region",
        columns="channel",
        values="net_revenue_cents",
        aggfunc="sum",
        fill_value=0,
        margins=True,
        margins_name="合计",
    )
    .round(0)
    .astype("int64")
)

# 三个维度的净收入合计都必须等于整体 KPI
kpi_net = kpis["net_revenue_cents"]
assert int(categories["净收入"].sum()) == kpi_net
assert int(weekly["net_revenue_cents"].sum()) == kpi_net
assert int(regions["net_revenue_cents"].sum()) == kpi_net
assert int(matrix.loc["合计", "合计"]) == kpi_net
assert kpis["paid_revenue_cents"] - kpis["refunded_amount_cents"] == kpi_net`,
        },
      },
      {
        type: 'table',
        head: ['常见错误', '后果', '正确做法'],
        rows: [
          ['右表主键重复仍直接 merge', '订单行翻倍，收入虚高', 'merge 前检查 duplicated，并写 `validate="many_to_one"`'],
          ['对品类毛利率再取平均', '整体毛利率被小品类拉偏', '整体用总净毛利 ÷ 总净收入重新计算'],
          ['用 `mean()` 算退款率', '把订单数权重当成金额权重', '已退款金额 ÷ 成交额，金额口径保持一致'],
          ['净收入为 0 时直接相除', '得到 inf 或 NaN 污染报表', '分母为 0 时返回 0.0，并在报告中注明'],
        ],
      },
      {
        type: 'list',
        items: [
          '聚合前先问：这一行代表订单、订单行还是商品？行粒度决定哪些列可以直接求和。',
          '排序时总是加上业务主键作为第二排序键（如净收入降序、sku 升序），保证并列时输出稳定。',
          '比率字段只在最后一步计算并统一保留 4 位小数，展示层再格式化为百分比。',
          '任何维度汇总表都配一条守恒断言；断言失败时让流水线失败，而不是把错误报告发出去。',
        ],
      },
    ],
    exercise: {
      question: '订单表有 10 行，商品目录里 SKU-1 出现两次。用 `orders.merge(products, on="sku", how="left")` 后订单行数变成 11 行，净收入会怎样？如何在代码和测试里防止这种事故？',
      hint: '想想重复的那一行会被匹配到几次，以及 `validate` 和 `indicator` 能做什么。',
      answer: '匹配 SKU-1 的订单会各匹配到两行，净收入被重复计算而虚高。代码里在连接前检查目录主键 `duplicated().any()`，连接时加 `validate="many_to_one"`，需要审计时加 `indicator=True` 并检查 `_merge` 是否出现 `left_only`；测试里构造重复目录断言抛出 ValueError，并对样例数据断言连接前后行数一致（如 103 行不变）。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一份经营周报被业务质疑：整体净收入 ¥33,487，但品类表合计 ¥36,120，周度表合计 ¥33,487。排查发现品类表在连接商品目录前没有校验主键，目录里两个 SKU 被录重；周度表因为按周聚合后没有补齐空周，滚动均值用了前 4 行而不是最近 4 周。两个错误都“看起来合理”，只有守恒断言能抓住它们。',
      troubleshooting: [
        {
          symptom: '某个维度汇总与整体 KPI 对不上，差额恰好是某几单金额的倍数',
          plain: '一笔订单被数了两次，差额自然是那笔金额的整数倍。',
          likelyCause: '连接右表键重复造成行膨胀，或分组前没有按订单号去重。',
          action: '连接前断言右表主键唯一并加 `validate="many_to_one"`；对比连接前后行数与主键唯一性；给每个维度汇总加“合计 = KPI”断言。',
        },
        {
          symptom: '毛利率或退款率在总体与分组之间出现矛盾',
          plain: '把几个不同大小班级的平均分再平均，不等于全校平均分。',
          likelyCause: '对比率列再次取平均，或分子分母口径不一致（如分子用净毛利、分母用成交额）。',
          action: '永远先聚合分子与分母，最后一步再相除；统一写成 `净毛利 / 净收入`、`已退款金额 / 成交额`；为每个比率写一个手工可算的小样本测试。',
        },
        {
          symptom: '透视表列名里出现 ONLINE、offline 两列，合计行看起来正常但业务觉得奇怪',
          plain: '同一个渠道有两种写法，被当成了两个渠道。',
          likelyCause: '清洗阶段没有统一渠道大小写，或 pivot 前维度值未规范化。',
          action: '在清洗层统一 `str.strip().str.lower()`；透视前断言维度取值集合；把渠道枚举写入数据字典和测试。',
        },
      ],
      checklist: [
        { text: '所有 merge 都声明基数或先检查主键', note: '`validate="many_to_one"` 或 `"one_to_one"`，并在连接后检查未命中行。' },
        { text: '状态到收入/成本/销量的映射集中在一处', note: '用 `SIGN` 字典与 `is_sale` 布尔列生成净收入、净毛利、净销量，不在多个函数里重复 if。' },
        { text: '每个维度汇总都有守恒断言', note: '品类、周度、地区渠道、透视表合计四条净收入合计都必须等于整体 KPI。' },
      ],
      exercises: [
        {
          question: '为什么 AOV（客单价）的分母是 `paid + refunded` 的订单数，而不是有效订单总数（含 cancelled）？',
          hint: '已取消订单有没有产生成交金额？',
          answer: 'AOV 衡量的是“曾经成交的订单平均金额”，成交额 = 已支付金额 + 已退款金额（退款订单曾经成交过），所以分母只包含 paid 与 refunded；cancelled 没有成交金额，计入分母会人为拉低客单价。若业务想看“所有下单的平均金额”，那应该另起一个指标并明确口径。',
        },
        {
          question: '一个品类净收入为负（退款大于支付），它的净毛利率还有意义吗？报表应该怎么处理？',
          hint: '负数分母会让比率符号反转。',
          answer: '净收入为负时，净毛利率 = 净毛利 / 净收入 的符号会变得难以解释（负负得正），不应直接展示为“高毛利”。代码里可保留计算结果并在报告里标注“净收入为负，比率不具解释意义”，同时展示净收入与净毛利的绝对金额，让读者看清是退款集中导致。',
        },
      ],
      references: [
        { label: 'pandas 用户指南：Merge, join, concatenate', url: 'https://pandas.pydata.org/docs/user_guide/merging.html' },
        { label: 'pandas 用户指南：Group by', url: 'https://pandas.pydata.org/docs/user_guide/groupby.html' },
      ],
    },
  },
  {
    slug: 'python-time-series',
    moduleId: 'analytics',
    order: 4,
    title: '时间序列：resample、rolling 与补齐空周',
    summary:
      '把订单日期落到自然周（周一至周日），补齐没有订单的空周，用 rolling 计算含当周的 4 周滚动均值，并分清 Timestamp、Period 与 resample 的边界。理解“空周不是不存在，而是 0”，避免滚动窗口跨过缺失的周。',
    minutes: 12,
    level: '进阶',
    tags: ['时间序列', 'resample', 'rolling', '自然周', '空周补齐'],
    objectives: [
      '把日期列解析为 datetime，并按业务定义计算自然周起点（周一）',
      '用 date_range + left merge 补齐空周，再计算含当周的滚动均值与环比',
      '区分 resample 与 groupby 的适用场景，避免时间窗口错位与浮点累计误差',
    ],
    context: {
      scene: '周报里写“最近 4 周周均净收入环比下降 41%”，业务追问：第 3 周明明没有订单，为什么滚动均值把它跳过去了？原来代码先 `groupby(week).sum()` 再直接 `rolling(4).mean()`，缺失的第 3 周被跳过，窗口实际跨了 5 个自然周，趋势被高估。',
      why: '时间序列的很多错误不是算错，而是“时间轴不完整”：缺失的周、时区、跨年周、月末边界都会改变窗口。先把时间轴补完整，再算滚动、环比和同比，结论才经得起复盘。',
      where: '经营周报与月报、留存与复购、监控指标同比环比、异常检测、预算跟踪与滚动预测。',
      role: '时间层负责把离散事件映射到统一的时间网格上；只有网格完整，rolling、shift 与同比计算才有稳定的对齐基础。',
    },
    plain: {
      oneLiner: '先把日历上的每一周都摆出来，没有订单的周放一个 0，再沿着这条完整时间线算平均。',
      analogy: '算“最近 4 周平均体重”时，如果有一周忘了称，不能把上上周的数字直接顶上来凑数；那一周应该记作缺失或按规则处理，窗口仍然是连续 4 周。',
      misconception: '以为 `groupby` 后直接 `rolling(4)` 就是最近 4 个自然周。`rolling` 只按“行的顺序”数 4 行；如果中间某周没有数据、没有对应行，它就会跨过空周去拿更早的行，窗口被悄悄拉长。',
    },
    blocks: [
      {
        type: 'p',
        text: '自然周的定义是周一到周日。对任意日期 `d`，它所在周的周一等于 `d - timedelta(days=d.weekday())`（Python 中 Monday 为 0）。pandas 里用 `dt.normalize()` 去掉时分秒，再减去 `pd.to_timedelta(dt.day_of_week, unit="D")`，得到每周统一的 `week_start`。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '落到自然周并补齐空周',
          code: `import pandas as pd

# 1) 计算自然周起点（周一）
enriched["week_start"] = (
    enriched["order_date"].dt.normalize()
    - pd.to_timedelta(enriched["order_date"].dt.day_of_week, unit="D")
)

# 2) 先按周汇总
grouped = (
    enriched.groupby("week_start", as_index=False)
    .agg(
        paid_orders=("status", lambda s: int((s == "paid").sum())),
        net_revenue_cents=("net_revenue_cents", "sum"),
        net_profit_cents=("net_profit_cents", "sum"),
    )
)

# 3) 生成完整周网格，左连接后补 0
all_weeks = pd.DataFrame({
    "week_start": pd.date_range(grouped["week_start"].min(), grouped["week_start"].max(), freq="7D")
})
weekly = all_weeks.merge(grouped, on="week_start", how="left", validate="one_to_one")
weekly[["paid_orders", "net_revenue_cents", "net_profit_cents"]] = (
    weekly[["paid_orders", "net_revenue_cents", "net_profit_cents"]].fillna(0).astype("int64")
)
print(len(weekly))   # 10 个完整自然周，而不是有订单的 9 周`,
        },
      },
      {
        type: 'plain',
        focus: 'Timestamp、Period 与 resample 有什么区别？',
        text: 'Timestamp 是时间轴上的一个瞬间，适合表示订单时间；Period 是一段有固定频率的时间区间（如某月），适合表示“月份”这个标签；resample 是把不规则时间戳重新分桶到固定频率的快捷方式，但只会生成从起点到终点、按频率对齐的桶。周频率 `resample("W")` 等价于 `W-SUN`：区间是周一到周日，但标签落在周日；想得到“周一起始、以周一为标签”的自然周，需要 `resample("W-MON", label="left", closed="left")` 或先派生 `week_start` 再 groupby，直接混用标签容易差一天。',
        terms: [
          { term: '自然周', meaning: '周一 00:00 到周日 23:59:59 的 7 天区间，起点标签取周一日期。' },
          { term: '空周', meaning: '时间范围内没有任何订单的自然周；在汇总表里应保留为一行 0，而不是缺失。' },
          { term: '滚动窗口', meaning: '沿时间轴逐行滑动、取最近 N 个时间单位的聚合；`min_periods=1` 表示不足 N 个时也计算。' },
          { term: '环比', meaning: '相邻两个时间单位的比较，如本周相对上周；需先 `shift(1)` 对齐再计算变化率。' },
        ],
        example: 'weekly["rolling_4w"] = weekly["net_revenue_cents"].rolling(window=4, min_periods=1).sum()',
      },
      {
        type: 'h2',
        text: '滚动均值、整数分与环比',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '含当周的 4 周滚动均值',
          code: `from decimal import Decimal, ROUND_HALF_UP

def rolling_mean_cents(values: list[int], window: int = 4) -> list[int]:
    result: list[int] = []
    for index in range(len(values)):
        chunk = values[max(0, index - window + 1) : index + 1]
        average = Decimal(sum(chunk)) / Decimal(len(chunk))
        result.append(int(average.quantize(Decimal("1"), rounding=ROUND_HALF_UP)))
    return result

weekly["rolling_4w_revenue_cents"] = rolling_mean_cents(weekly["net_revenue_cents"].tolist())

# 后 4 周 vs 前 4 周的周均净收入变化（10 周数据：第 4 行是前 4 周均值，最后一行是后 4 周均值）
first_four = int(weekly["rolling_4w_revenue_cents"].iloc[3])
last_four = int(weekly["rolling_4w_revenue_cents"].iloc[-1])
change = (Decimal(last_four) - Decimal(first_four)) / Decimal(first_four)
print(
    Decimal(first_four) / 100,
    Decimal(last_four) / 100,
    change.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP),
)  # 3325.44 1947.58 -0.4143

# 环比：先 shift 对齐上一周，再处理分母为 0 的情况
previous = weekly["net_revenue_cents"].shift(1)
weekly["wow"] = ((weekly["net_revenue_cents"] - previous) / previous).where(previous != 0).round(4)`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '滚动均值不要用 float 直接求和后再 round',
        text: '金额以整数分存储时，滚动平均可能是 `.5` 分甚至更细的小数。用浮点 `mean()` 再 `round()` 会引入银行家舍入与二进制误差；用 Decimal 做除法并显式 `ROUND_HALF_UP`，才能保证每周数值稳定可复现。',
      },
      {
        type: 'table',
        head: ['需求', '推荐写法', '要小心的地方'],
        rows: [
          ['按自然周汇总', '派生 week_start 后 groupby', 'week_start 统一为周一，避免把时刻留在标签里'],
          ['补齐空周', 'date_range(freq="7D") + left merge + fillna(0)', 'merge 用 validate="one_to_one"，断言周数连续'],
          ['4 周滚动均值', '补完整周后按窗口用 Decimal 求均值并 ROUND_HALF_UP', 'rolling(...).mean() 返回 float，不能直接 round() 当分；不足 4 周按实际周数算'],
          ['月度重采样', 'resample("MS").sum() 或 "ME"', 'MS 是月初、ME 是月末，标签与频率别名要确认'],
          ['环比 / 同比', 'shift(1) / shift(52) 后计算变化率', '分母为 0 或负值时比率没有意义，需标注'],
        ],
      },
      {
        type: 'list',
        items: [
          '时间范围要由数据决定：从最早订单所在周的周一，到最晚订单所在周的周一，而不是只看有订单的周。',
          '跨年时不要用周序号（ISO week）直接排序；保留完整日期作为键，展示时再格式化为“2026-W02”。',
          '先聚合金额（整数分）再算滚动，不要把每日平均值再平均，权重会失真。',
          '同比需要至少 53 周数据；数据不足时明确写“样本不足”，不要用部分周硬算。',
        ],
      },
    ],
    exercise: {
      question: '为什么“先 groupby 周汇总，再直接 rolling(4).mean()”在缺失周的情况下会得到错误的滚动均值？如何用两行代码验证补齐空周后的结果？',
      hint: 'rolling 数的是行还是自然周？构造一个第 3 周没有订单的 4 周序列，对比两种做法。',
      answer: '`rolling(4)` 按行数窗口，缺失的第 3 周没有对应行，窗口会拿第 1、2、4 周以及再往前一周的数据，实际跨越了 5 个自然周。验证方法：先用 `date_range(min, max, freq="7D")` 生成完整周网格并 left merge 补 0，再对补全后的序列做 `rolling(4, min_periods=1).mean()`；对比第 3、4 周的结果，并断言 `len(weekly)` 等于日期跨度内的自然周数。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一次大促后的周报显示“4 周滚动均值创新高”，但复盘发现大促前有两周因为系统迁移没有订单记录。分析脚本直接用 groupby 后的结果做 rolling，窗口把大促前的低基数周跳了过去；同时周标签用了 `resample("W")`（周日为右边界），和运营日历上的“周一”差了一天，导致跨月周归属对不上。',
      troubleshooting: [
        {
          symptom: '滚动均值在空周附近突然跳变，或者窗口数量看起来变少',
          plain: '时间轴上缺了几格，窗口自动往更早的地方借数据。',
          likelyCause: '没有补齐空周，或缺失周被 dropna 删除后才做 rolling。',
          action: '在聚合前生成完整时间网格并 left merge，缺失度量填 0；断言时间网格连续（相邻差恒为 7 天）后再算 rolling。',
        },
        {
          symptom: '周报里的周起始日期和业务日历差一天',
          plain: '一个把周日当一周结束的标签，被误读成周一。',
          likelyCause: '直接使用 `resample("W")` 的默认标签（周一到周日但标签落在周日），或混用了 `dt.weekday` 与 ISO 周编号。',
          action: '明确自然周起点：先算 `week_start` 周一日期再 groupby；如需 resample，使用 `resample("W-MON", label="left", closed="left")` 得到“周一到周日、以周一为标签”的桶（默认 `W-MON` 是周一结束、周二到周一），并写测试固定标签含义。',
        },
        {
          symptom: '同一份数据两次运行滚动均值末位差 1 分',
          plain: '浮点平均遇到 .5 分时，舍入方向和顺序会摇摆。',
          likelyCause: '用 float 求均值后 `round()`，或不同版本 pandas 的浮点实现差异。',
          action: '金额用整数分，均值用 Decimal 除法并显式 `ROUND_HALF_UP`；把滚动函数写成纯 Python 函数并参数化测试 .5 分边界。',
        },
      ],
      checklist: [
        { text: '时间轴完整且连续', note: '断言周度表相邻 week_start 相差 7 天，长度等于日期跨度内的自然周数。' },
        { text: '滚动窗口定义写进注释与报告', note: '明确“含当周最近 4 周，不足 4 周按实际周数”，并用小样本测试前 4 周结果。' },
        { text: '金额均值使用 Decimal 并显式舍入', note: '禁止对浮点金额直接 round；测试覆盖 .5 分与负数周的舍入。' },
      ],
      exercises: [
        {
          question: '如果某周净收入为负（退款大于支付），计算 4 周滚动均值时应该把负值当 0 吗？',
          hint: '负净收入是真实业务结果还是数据错误？',
          answer: '不应自动当 0。负净收入说明该周退款冲减超过新支付，是真实的经营信号；滚动均值按原值参与计算，同时在报告里单独展示退款冲减额，帮助读者理解原因。只有确认是数据错误时才回到清洗层修正，而不是在时间序列层悄悄截断。',
        },
        {
          question: '要做“最近 4 周与前 4 周对比”，除了周均净收入变化，还应该同时看哪些指标避免误判？',
          hint: '金额变化可能由订单数、客单价、退款或大促节奏引起。',
          answer: '至少同时看支付订单数、客单价（AOV）、退款率与净毛利率，并标注大促周或系统迁移周。若周均净收入下降主要来自退款集中或大单缺失，而不是订单数下降，结论与行动建议完全不同；前 4 周若包含一次性大促，也应说明基数效应。',
        },
      ],
      references: [
        { label: 'pandas 用户指南：Time series / date functionality', url: 'https://pandas.pydata.org/docs/user_guide/timeseries.html' },
        { label: 'pandas API：rolling 窗口函数', url: 'https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.rolling.html' },
      ],
    },
  },
  {
    slug: 'python-analytics-delivery',
    moduleId: 'analytics',
    order: 5,
    title: '可复现交付：matplotlib、Parquet 与 DuckDB 复算',
    summary:
      '分析的最后一步不是“我电脑上跑出来了”，而是别人能一键复现并验证。用 matplotlib 的 Agg 后端输出稳定图表，用 Parquet 保存列式明细，用 DuckDB 写独立 SQL 复算整体与品类净收入，再把清洗统计、输入指纹与全部校验结果写进报告与 JSON。',
    minutes: 12,
    level: '实战',
    tags: ['matplotlib', 'Parquet', 'DuckDB', '可复现', '质量门禁'],
    objectives: [
      '用 matplotlib 无界面后端与固定元数据生成可复现 PNG，并处理中文字体缺失问题',
      '把清洗后的明细导出为 CSV 与 Parquet，并用 DuckDB 直接读 Parquet 独立复算关键指标',
      '把校验结果、输入 SHA-256 与产物清单写入报告，任一校验失败时让流水线失败',
    ],
    context: {
      scene: '你把分析结果截图发到群里，附了一句“净收入约 3.3 万”。下周重跑时数字变成 3.1 万，没人知道是数据变了还是代码变了；图表里的中文标题在同事的 Linux 机器上全是方块；有人质疑 SQL 口径，你只能重新打开 Notebook 一行行解释。',
      why: '分析结论要被信任，必须回答三个问题：输入是哪一版？计算过程是什么口径？结果有没有被独立方法验证？把图表、Parquet、DuckDB 复算、质量报告和输入指纹固定成一条命令的产物，才能从“一次性 Notebook”升级为可交付的数据产品。',
      where: '经营分析交付、数据质量门禁、BI 数据集构建、定时报表、数据团队交接与审计。',
      role: '交付层把清洗与指标固化为可重复执行的流水线：pandas 负责计算与报告，Parquet 作为列式中间产物，DuckDB 作为独立 SQL 引擎做交叉验证，质量门禁决定这次运行能否发布。',
    },
    plain: {
      oneLiner: '可复现就是：同一份输入、同一条命令、同一套校验，任何人任何时候跑出来都一样。',
      analogy: '像连锁餐厅的出品标准：原料批次留样（输入指纹）、配方固定（口径）、出餐前有人用另一杆秤复称（DuckDB 复算），不合格就不出餐（质量门禁）。',
      misconception: '以为把同一份 CSV 用 pandas 算两遍就是“验证”。同一个实现写错两次结果当然一样；交叉验证要换一条独立路径，例如把干净明细写成 Parquet，用 DuckDB 的 SQL 重新连接商品目录并复算净收入，再与 pandas 的 KPI 对比。',
    },
    blocks: [
      {
        type: 'p',
        text: '流水线的产物分三层：**数据层**（`clean_orders.csv`、`clean_orders.parquet`、`rejected_orders.csv` 与各维度 CSV）、**证据层**（`kpi_summary.json`、`quality_report.json`、`duckdb_verification.json`、输入文件 SHA-256）与**展示层**（`figures/*.png` 与 `report.md`）。三层都由同一次 `run_pipeline()` 调用生成，避免手工拼凑。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '无界面绘图与固定元数据',
          code: `from pathlib import Path
import matplotlib
matplotlib.use("Agg")          # 必须在 import pyplot 之前设置：不弹窗口，适合服务器与 CI
import matplotlib.pyplot as plt

def plot_weekly_revenue(weekly, target: Path) -> None:
    fig, ax = plt.subplots(figsize=(9, 4.5), dpi=120)
    labels = weekly["week_start"].dt.strftime("%m-%d")
    ax.plot(labels, weekly["net_revenue_cents"] / 100, marker="o", linewidth=2, label="Net revenue (CNY)")
    ax.plot(labels, weekly["rolling_4w_revenue_cents"] / 100, linestyle="--", linewidth=2, label="4-week rolling avg")
    ax.set_title("Weekly Net Revenue and 4-Week Rolling Average")
    ax.set_ylabel("CNY")
    ax.tick_params(axis="x", rotation=45)
    ax.grid(axis="y", alpha=0.3)
    ax.legend()
    fig.tight_layout()
    target.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(target, format="png", metadata={"Software": "RetailPulse pipeline"})
    plt.close(fig)`,
        },
      },
      {
        type: 'plain',
        focus: '为什么要用 DuckDB 再算一遍？',
        text: 'DuckDB 是嵌入式的列式分析数据库，不需要启动服务，能直接用 SQL 读取 Parquet 和 CSV。把同一份干净明细写成 Parquet，再用 SQL 重新连接商品目录、按状态算净收入，相当于让另一套引擎独立复核 pandas 的结果。两条实现路径同时算错的概率远低于一条路径自己对自己。',
        terms: [
          { term: 'Parquet', meaning: '列式存储格式，带 schema 和压缩，适合分析查询；DuckDB、pandas、Polars 都能直接读。' },
          { term: 'DuckDB', meaning: '进程内 OLAP 数据库，用 SQL 直接查询本地 Parquet/CSV，无需独立服务。' },
          { term: '质量门禁', meaning: '一组必须全部通过的自动校验；任一失败就让流水线报错退出，不发布报告。' },
          { term: '数据血缘', meaning: '记录输入文件名称、SHA-256 指纹与生成时间等信息，回答“这份报告来自哪一版数据”。' },
        ],
        example: 'SELECT SUM(CASE WHEN status = \'paid\' THEN amount_cents ELSE 0 END) - SUM(CASE WHEN status = \'refunded\' THEN amount_cents ELSE 0 END) AS net_revenue_cents FROM clean_orders',
      },
      {
        type: 'h2',
        text: 'Parquet 导出与 DuckDB 独立复算',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '导出 Parquet 并用 SQL 复算',
          code: `import duckdb

def verify_with_duckdb(clean_csv: Path, parquet_path: Path, products_csv: Path, kpis: dict) -> dict:
    con = duckdb.connect()
    try:
        con.execute(
            "COPY (SELECT * FROM read_csv_auto(?, header=true)) TO ? (FORMAT parquet)",
            [str(clean_csv), str(parquet_path)],
        )
        row = con.execute(
            """
            SELECT
              COUNT(*) AS rows_checked,
              CAST(SUM(CASE WHEN status = 'paid' THEN unit_price_cents * quantity ELSE 0 END) AS BIGINT)
              - CAST(SUM(CASE WHEN status = 'refunded' THEN unit_price_cents * quantity ELSE 0 END) AS BIGINT)
                AS net_revenue_cents
            FROM read_parquet(?)
            """,
            [str(parquet_path)],
        ).fetchone()
        rows_checked, duckdb_net = int(row[0]), int(row[1])
        return {
            "engine": f"duckdb {duckdb.__version__}",
            "parquet_file": parquet_path.name,
            "rows_checked": rows_checked,
            "duckdb_net_revenue_cents": duckdb_net,
            "matched": duckdb_net == int(kpis["net_revenue_cents"]) and rows_checked == int(kpis["valid_orders"]),
        }
    finally:
        con.close()`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '图表里尽量用英文标签，中文结论放进 Markdown',
        text: '服务器和容器常常没有安装中文字体，matplotlib 遇到中文会显示成方块并打印大量 glyph 警告。图表用英文标题、坐标轴与图例，把中文口径、结论和数字写在 `report.md` 里；如果必须显示中文，显式注册字体文件并在 CI 里验证渲染结果，而不是依赖开发机字体。',
      },
      {
        type: 'h2',
        text: '质量门禁与可复现清单',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '五项校验，失败即中止',
          code: `checks = {
    "category_net_revenue_matches_kpi": int(categories["net_revenue_cents"].sum()) == kpi_net,
    "weekly_net_revenue_matches_kpi": int(weekly["net_revenue_cents"].sum()) == kpi_net,
    "region_channel_net_revenue_matches_kpi": int(regions["net_revenue_cents"].sum()) == kpi_net,
    "revenue_identity_holds": paid_revenue - refunded_amount == kpi_net,
    "duckdb_matches_pandas": bool(verification["matched"]),
}
quality_report = {
    "cleaning": cleaning.stats,
    "checks": checks,
    "all_passed": all(checks.values()),
    "lineage": {
        "orders_file": orders_path.name,
        "orders_sha256": sha256_file(orders_path),
        "products_file": products_path.name,
        "products_sha256": sha256_file(products_path),
    },
}
failed = [name for name, passed in checks.items() if not passed]
if failed:
    raise RuntimeError(f"数据校验未通过：{', '.join(failed)}")`,
        },
      },
      {
        type: 'list',
        items: [
          '图表固定 `figsize`、`dpi`、颜色与标签，保存后关闭 figure，避免批量运行时内存累积。',
          'CSV 导出统一 `lineterminator="\\n"`、UTF-8 编码与显式浮点格式，避免 Windows 换行符或默认格式造成跨平台差异。',
          'JSON 使用 `ensure_ascii=False, indent=2` 与固定键顺序；不要写入当前时间戳，否则每次运行产物字节不同，无法用哈希比较。',
          '把运行命令写进报告和 README：`python -m retail_analytics run` 与 `python -m pytest -q`，让下一位同事不依赖你的记忆。',
        ],
      },
    ],
    exercise: {
      question: '为什么“用 pandas 把同一份 CSV 算两遍，结果一致”不算真正的交叉验证？你会怎样设计一条独立的复算路径？',
      hint: '两条路径要共享哪些输入、又在哪一步分开？',
      answer: '同一份实现与同一份输入重复执行只能验证确定性，无法发现口径或代码本身的系统性错误。独立路径应共享清洗后的明细与商品目录，但换一个引擎和实现：把 `clean_orders.csv` 写成 Parquet，用 DuckDB SQL 重新按状态计算净收入，并重新连接商品目录按品类汇总，最后将整体与品类结果与 pandas 的 KPI 比对；差异超过 0 即判定失败。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '同事拉取仓库后重跑分析，发现图表标题是方块、`report.md` 的滚动均值与上次差 1 分、`git diff` 里每个产物都在变。检查后发现：图表用了默认后端和中文字体、滚动均值用 float 四舍五入、报告里写了生成时间，PNG 元数据里还带了 matplotlib 版本与当前日期。',
      troubleshooting: [
        {
          symptom: '服务器上生成的图表中文全是方块，日志里大量 “Glyph missing” 警告',
          plain: '画图引擎找不到能写中文的字体，只能画空框。',
          likelyCause: '依赖系统默认字体，或 `matplotlib.use("Agg")` 设置太晚。',
          action: '在 import pyplot 前设置 Agg；图表标签使用英文，把中文解释写进 Markdown 报告；必须中文时显式加载字体文件并加一条像素级或文本级验收测试。',
        },
        {
          symptom: '重复运行两次，文件内容相同但二进制哈希不同',
          plain: '图片和 JSON 里藏着“今天几点几分生成的”这类会变的信息。',
          likelyCause: 'PNG 元数据含当前时间、JSON 写入运行时间戳、CSV 换行符随平台变化。',
          action: '为 PNG 固定 `metadata`（如 Software 字段）；JSON 不写运行时间，只写输入指纹；CSV 固定 `lineterminator="\\n"`；测试中对两次运行的关键产物做字节比较。',
        },
        {
          symptom: 'DuckDB 复算通过了，但品类合计仍与 KPI 不一致',
          plain: '只验了总分，没验分项；或者 SQL 复算只覆盖了整体净收入。',
          likelyCause: '复算 SQL 没有连接商品目录，或校验项只比较了整体净收入。',
          action: 'DuckDB 校验同时复算整体与品类净收入；pandas 侧再保留品类、周度、地区渠道三条守恒断言，五项校验缺一不可，任何一项失败都抛出 RuntimeError 并返回非零退出码。',
        },
      ],
      checklist: [
        { text: '一条命令产出全部结果，另一条命令跑通测试', note: 'README 写明 `python -m retail_analytics run` 与 `python -m pytest -q`，且不依赖 Notebook 手工步骤。' },
        { text: '重复运行的关键产物字节一致', note: '测试比较两次运行的 CSV、JSON、Markdown 与 PNG 字节；不把当前时间写进产物。' },
        { text: '质量门禁失败时流水线报错退出', note: '五项校验全部通过才写最终报告；CLI 捕获异常打印中文原因并返回退出码 1。' },
      ],
      exercises: [
        {
          question: '为什么质量门禁要在写最终 `report.md` 之前执行？如果先写报告再校验会有什么风险？',
          hint: '想想下游有人只拿走了 report.md，或者调度器忽略了退出码。',
          answer: '校验失败时报告可能已经包含错误数字，下游或人工一旦转发就难以收回。应先完成全部校验，失败则抛出异常、不生成（或明确标记失败）最终报告，并让 CLI 返回非零退出码，调度器据此停止发布。同时本次诊断（`quality_report.json`、拒绝明细等）写入独立的失败目录，上次成功产物保持不变，便于排查且不污染交付目录。',
        },
        {
          question: '如果要把这条流水线放到 CI 定时运行，你会把哪些产物作为制品保存？哪些只作为临时文件？',
          hint: '审计需要哪些证据？哪些文件可以由输入和代码重新生成？',
          answer: '保存 `report.md`、`kpi_summary.json`、`quality_report.json`、`duckdb_verification.json`、`rejected_orders.csv`、两张 PNG 和清洗后的 Parquet 作为交付与审计证据；中间 CSV 与 `__pycache__` 等可重新生成，可不长期保存。最好同时保存当次运行的输入文件指纹（或原始输入快照），否则日后无法复现同一结果。',
        },
      ],
      references: [
        { label: 'matplotlib 官方文档：后端与 savefig', url: 'https://matplotlib.org/stable/users/explain/figure/backends.html' },
        { label: 'DuckDB 官方文档：直接查询 Parquet', url: 'https://duckdb.org/docs/stable/data/parquet/overview' },
      ],
    },
  },
  {
    slug: 'python-missing-values-dtypes',
    moduleId: 'analytics',
    order: 6,
    title: '缺失值与 dtype：NaN、NA、Nullable 与内存边界',
    summary:
      '缺失值不是一种值，而是“不知道”的多种表示：float 的 NaN、pandas 的 NA、Python 的 None，以及空字符串。先把缺失审计清楚，再按业务语义选择丢弃、填“未知”还是保留为空，并用 Nullable dtype、string 与 category 控制内存和类型漂移。',
    minutes: 12,
    level: '进阶',
    tags: ['pandas', '缺失值', 'NA', 'Nullable dtype', 'category', '内存'],
    objectives: [
      '区分 NaN、pd.NA、None 与空字符串在 isna()、比较和聚合中的不同行为',
      '解释整数列混入缺失后为什么变成 float64，并用 Int64、boolean、string 显式声明可空类型',
      '按业务语义制定缺失策略：数值缺失不随意填 0、维度缺失填“未知”并度量填充比例',
      '识别 category 的适用边界，避免高基数列转类别或类别集合漂移带来新 bug',
    ],
    context: {
      scene: '运营表里有一列 `quantity`，只混进了一个空值，pandas 就把它从 int64 推成了 float64；另一列 `order_id` 因为有缺失被自动转成 float，导出时订单号末尾多了 `.0`。同事为了省事执行 `df.fillna(0)`，结果未知渠道被填成 0，汇总表里冒出一个叫 `0` 的渠道。',
      why: '缺失值决定了后续所有统计口径：填 0 会把“没记录”误当成“金额为零”，丢掉行会让分母悄悄变小，而不声明 dtype 会让整数、编号与金额在自动推断中失真。把缺失表示与类型边界显式化，才能让清洗和聚合结果可复现。',
      where: '读取 CSV / Excel / Parquet、合并多张业务表、构造特征表、导出结果给 BI、排查内存占用与数值异常。',
      role: '缺失与类型层是数据质量的地基：上游决定列的真实语义，下游的过滤、聚合、连接和可视化都依赖同一套缺失策略。',
    },
    plain: {
      oneLiner: '“没有值”有很多种写法，而“0”是一个真实存在的值；不能把它们混为一谈。',
      analogy: '像体检表的空格：没测量、测了但结果空、结果写成“无”是不同情况，直接填 0 会把“没测血压”说成“血压为零”。',
      misconception: '以为 `df.fillna(0)` 总能解决问题，或者以为整数列空一格还是整数。pandas 里旧式整数 dtype 无法表示缺失，所以 1、2、空会变成 float64 的 1.0、2.0、NaN；需要可空整数应显式使用 `Int64`。',
    },
    blocks: [
      {
        type: 'p',
        text: '先分清缺失的三种常见表示：**None** 是 Python 的空对象，**NaN** 是浮点缺失，**pd.NA** 是 pandas 可空类型的统一缺失标记。`isna()` 能把它们统一识别成缺失；而 `df.isna().sum()` 与 `df.isna().mean()` 应作为每张表的例行动作，用比例判断某列是“偶发缺失”还是“基本没采到”。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '先审计缺失，再决定填充',
          code: `import pandas as pd

orders = pd.DataFrame(
    {
        "order_id": ["ORD-001", "ORD-002", None, "ORD-004"],
        "region": ["华东", None, "华南", ""],
        "channel": ["online", "offline", None, "online"],
        "quantity": [2, 1, None, 3],
        "amount_cents": [19900, 8500, None, 12000],
    }
)

missing = pd.DataFrame({
    "missing_count": orders.isna().sum(),
    "missing_rate": orders.isna().mean().round(4),
    "dtype": orders.dtypes.astype(str),
})
print(missing)
print(orders["quantity"].dtype)  # float64：有一个 None，整数列被迫升级
`,
        },
      },
      {
        type: 'table',
        head: ['列角色', '推荐缺失策略', '不要做什么'],
        rows: [
          ['金额 / 数量等度量', '保留缺失并记录拒绝原因；只有业务确认“无发生额”时才填 0', '不要一上来 fillna(0)，会把未知变成零并稀释均值'],
          ['地区 / 渠道等维度', '显式填“未知”并输出填充比例；可同时保留 was_missing 标记', '不要把维度填成 0 或空字符串，避免多出假类别'],
          ['订单号 / 主键', '不允许缺失：缺失行直接进入拒绝明细，记录源行号', '不要让主键进入数值推断或自动变成 float'],
          ['时间戳', '按业务时区解析为 datetime；缺失与非法日期分开记录', '不要用 1970-01-01 这类魔法值静默占位'],
        ],
      },
      {
        type: 'h2',
        text: '用 Nullable dtype 与 category 固定类型边界',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'Nullable dtype 与 category 内存边界',
          code: `import pandas as pd

# string：保留原文，不让缺失与类型推断改写主键
orders["order_id"] = orders["order_id"].astype("string")
orders["region"] = orders["region"].str.strip().replace({"": pd.NA})
orders["region"] = orders["region"].fillna("未知").astype("category")
orders["channel"] = orders["channel"].fillna("未知").astype("category")

# Int64 / boolean 是 pandas 的可空整数与可空布尔：保持整数语义，同时允许缺失
orders["quantity"] = pd.to_numeric(orders["quantity"], errors="coerce").astype("Int64")
orders["is_paid"] = pd.Series([True, False, pd.NA, True], dtype="boolean")

print(orders.dtypes)
print(orders["quantity"].sum())       # 跳过缺失，结果仍为整数
print(orders["region"].cat.categories.tolist())

# category 只适合低基数维度；订单号这类高基数列保持 string
high_cardinality = pd.Series([f"ORD-{index:05d}" for index in range(10000)], dtype="string")
print(high_cardinality.memory_usage(deep=True))
`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'fillna 前先回答“缺失代表什么”',
        text: '金额缺失可能代表“退款未入账”或“接口没返回”，直接填 0 会改变收入；维度缺失填“未知”是业务约定，必须在报告口径里写明。时间序列的缺失更不能用 `fillna(0)` 后直接做滚动均值，除非该时间单位在业务上确实应该记为 0。',
      },
      {
        type: 'list',
        items: [
          '先输出逐列缺失数量与比例，比例超过阈值（例如 20%）的列要在质量报告里单列，而不是静默填充。',
          '整数计数、布尔标记用 `Int64` / `boolean`，文本编号用 `string`，避免自动推断成 float 或 object。',
          '需要保留“原来是否缺失”时新增 `was_missing` 布尔列，再填充值；否则填充后无法区分真实值与占位值。',
          '`category` 适合地区、渠道、状态这类低基数且取值集合稳定的列；新增类别前要显式管理 categories，高基数列反而更占内存。',
        ],
      },
    ],
    exercise: {
      question: '为什么包含一个空值的整数列会变成 float64？要既保留缺失又保持整数语义应该怎么做？',
      hint: '旧式 int64 无法表示 NaN，而可空整数 dtype 可以。',
      answer: 'pandas 的旧式 `int64` / `int32` 不能存储缺失值，所以当整数列出现 `None`/`NaN` 时会被提升为 `float64`，值变成 `2.0`、`NaN` 等。若需要“整数且可空”，应使用扩展 dtype `Int64`（大写 I）：`pd.to_numeric(series, errors="coerce").astype("Int64")`；布尔同理用 `boolean`，文本编号优先用 `string` 避免 object 混杂。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '月底对账发现“渠道 0”多出一笔 8,500 元，运营坚持说没有这个渠道。排查发现导出的原始表里 3 条记录渠道为空，清洗脚本执行了 `df.fillna(0)`，维度列被填成数字 0；同时 quantity 列因为一行脏数据被读成 float64，汇总时又用 `mean()` 把缺失当成了参与计算的 NaN，导致门店平均件数看起来偏高。',
      troubleshooting: [
        {
          symptom: '汇总结果里出现 0、空字符串或“nan”这样的维度成员',
          plain: '缺失的标签被填成了看起来合法的值，分组后就多出一个假类别。',
          likelyCause: '对整张表执行 `fillna(0)` 或 `fillna("")`，没有区分度量列与维度列，也没有记录填充标记。',
          action: '按列配置策略：维度列填“未知”并记录填充比例，度量列保留缺失或按业务确认后填 0；新增 `was_missing` 标记并在质量报告中列出。',
        },
        {
          symptom: '订单号末尾出现 .0，或整数计数求和后带小数',
          plain: '列里混进空值后，pandas 把它转成了浮点数，编号也一起变了形。',
          likelyCause: '读取时未指定 dtype，后续出现缺失触发类型提升，编号列被推断成 float64。',
          action: '读取时编号与文本列显式 `dtype="string"`（或先按 str 读入），计数用 `Int64`，布尔用 `boolean`；在流水线入口断言关键列 dtype。',
        },
        {
          symptom: '给低基数列转 category 后合并报表失败，或内存反而更高',
          plain: '类别表变了或列本身几乎每行都不同，category 并不适合。',
          likelyCause: '过滤后类别集合变化、与另一个 categories 不同的 Series 直接比较，或把订单号这类高基数列转成了 category。',
          action: '只为低基数维度使用 category，并在比较前统一 categories（`astype("category")` 重新对齐或 `cat.set_categories`）；高基数编号保持 string，内存变化用 `memory_usage(deep=True)` 实测。',
        },
      ],
      checklist: [
        { text: '每列缺失都有明确的业务策略', note: '在数据字典或代码里写明：丢弃、填“未知”、保留为空或按业务规则填 0，并输出缺失比例。' },
        { text: '主键与编号列从不进入数值推断', note: '读取时显式 string dtype，断言无重复、无缺失；导出后抽样检查前导零和末尾没有 `.0`。' },
        { text: '可空计数与布尔使用扩展 dtype', note: '`Int64` 与 `boolean` 保证聚合结果仍是整数/布尔语义，避免 float64 带来的精度与显示问题。' },
        { text: 'category 只用于低基数稳定维度', note: '上线前比较转换前后 `memory_usage(deep=True)`，并确认新增类别时的刷新策略。' },
      ],
      exercises: [
        {
          question: '为什么金额列的缺失不能一律填 0？如果业务确实需要“无发生额填 0”，应该怎样保留可审计性？',
          hint: '缺的是“没有交易”还是“交易记录没拿到”？',
          answer: '填 0 会把未知当成真实零值，影响总额、均值与退款率等所有指标。只有确认某时间单位/某分组在业务上对应“没有发生交易”时才填 0；同时保留 `was_missing` 或原始缺失计数，并在质量报告里写明填充规则与影响行数，这样对账时能解释 0 的来源。',
        },
        {
          question: '`orders["region"].fillna("未知").astype("category")` 有什么潜在坑？过滤出部分地区后再和其他表比较时要注意什么？',
          hint: 'category 列会记住完整的类别集合，不只是当前出现的值。',
          answer: 'category 的本质是“整数编码 + 类别表”，过滤后类别表仍可能包含已不存在的地区；与另一个 category 列比较或 concat 时类别集合不同会产生缺失甚至报错。跨表比较前统一类别集合，或比较时先转成字符串；新增地区时用 `cat.add_categories` 或重新 `astype("category")`。',
        },
      ],
      references: [
        { label: 'pandas 用户指南：Working with missing data', url: 'https://pandas.pydata.org/docs/user_guide/missing_data.html' },
        { label: 'pandas 用户指南：Categorical data', url: 'https://pandas.pydata.org/docs/user_guide/categorical.html' },
      ],
    },
  },
  {
    slug: 'python-merge-validation',
    moduleId: 'analytics',
    order: 7,
    title: '多表连接校验：validate、indicator 与防行膨胀',
    summary:
      '连接出错往往不会报错，只是行数悄悄变多、金额翻倍。连接前检查主键唯一性，连接时声明基数（one_to_one / many_to_one），连接后用 indicator 审计未命中、用行数对账发现膨胀，并区分内连接、左连接和反连接的真实业务含义。',
    minutes: 13,
    level: '进阶',
    tags: ['pandas', 'merge', 'validate', '主键', '行膨胀', '数据质量'],
    objectives: [
      '在连接前检查主键唯一性与空值，理解一对多、多对一和多对多连接的后果',
      '使用 merge(validate=...) 将连接基数写成可执行契约，失败时立即暴露脏数据',
      '结合 indicator 与行数/金额守恒断言审计未命中与行膨胀，选择正确的连接方式',
      '把连接校验写进可复现流水线与测试，避免“看起来合理”的重复计数',
    ],
    context: {
      scene: '品类汇总与整体净收入差了 2,632.05 元。排查发现订单表连接商品目录时，目录里同一个 SKU 被录了两遍，一次普通 left merge 把对应的 12 笔订单复制成 24 行，金额正好翻倍；而另一个报表因为用了内连接，悄悄丢掉了 3 个未匹配到目录的订单。',
      why: '连接的本质是按业务主键做集合匹配，但 pandas 默认不做基数校验：右表重复就膨胀，匹配不上就填 NaN 或丢行。只有把“一个订单对应几个商品”的契约写成 `validate`，并用 indicator 与守恒断言验证结果，连接才是可信的。',
      where: '订单与商品目录、交易与用户维度、事实表与维表、埋点事件与渠道映射、数据仓库分层与报表拼接。',
      role: '连接层决定事实表粒度的完整性：它把多个来源对齐到统一粒度，一旦粒度被破坏，后续所有聚合都会建立在错误行数上。',
    },
    plain: {
      oneLiner: '连接就像按身份证号对名单：名单里同一个号出现两次，匹配到的人就会被登记两次。',
      analogy: '用收货单去对照商品价目表：价目表里同一个商品码写了两行，每一箱货都会算出两份金额；而价目表漏了一个商品码，内连接会把那箱货直接丢掉。',
      misconception: '以为 `merge` 结果行数应该等于左表行数，或者以为 `how="left"` 就不会丢数据。left merge 在右表一键多行时同样会膨胀；inner merge 会丢弃未匹配行；必须显式校验基数并保留未命中统计。',
    },
    blocks: [
      {
        type: 'p',
        text: '连接前先定义**粒度**：左表一行代表什么（订单明细行）、右表一行代表什么（SKU 目录）。若右表按连接键应当唯一，就应断言 `right[key].is_unique`；若确实是一对多关系，就应明确“一行会展开成多行”，并提前计算期望行数。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '声明基数并用 indicator 审计未命中',
          code: `import pandas as pd

orders = pd.DataFrame({
    "order_id": ["A1", "A2", "A3", "A4"],
    "sku": ["SKU-1", "SKU-2", "SKU-3", None],
    "amount_cents": [10000, 5000, 7000, 2000],
})
products = pd.DataFrame({
    "sku": ["SKU-1", "SKU-2", "SKU-3", "SKU-3"],  # SKU-3 重复，是脏数据
    "category": ["数码", "家居", "数码", "家居"],
})

# 先定位重复键；真实流水线应在这里中止并把重复明细交给数据源修复，
# 教学演示按“保留最后一条”收敛，同时记录重复键
duplicates = (
    products.loc[products.duplicated("sku", keep=False), "sku"].drop_duplicates().tolist()
)
print("重复 SKU：", duplicates)
products_unique = products.drop_duplicates("sku", keep="last")
assert products_unique["sku"].is_unique

merged = orders.merge(
    products_unique,
    on="sku",
    how="left",
    validate="many_to_one",
    indicator=True,
)
print(merged["_merge"].value_counts().to_dict())
print(len(merged), len(orders))  # 行数必须与左表一致
missing = merged.loc[merged["_merge"] == "left_only", ["order_id", "sku"]]
print(missing)
`,
        },
      },
      {
        type: 'table',
        head: ['场景', '正确写法', '要验证什么'],
        rows: [
          ['右表按主键唯一（维表）', 'merge(..., how="left", validate="many_to_one")', '连接前后行数一致；左表键无意外重复；未命中行数'],
          ['左右都应按主键唯一', 'merge(..., validate="one_to_one")', '两边键都唯一；任何重复直接失败'],
          ['明确的一对多明细展开', 'merge(..., validate="one_to_many")', '先计算期望行数 = 左行数 × 每键明细数；金额先聚合再连接避免重复'],
          ['只需要过滤命中行', 'merge(..., how="inner")', '明确接受未命中行被丢弃，并把丢弃数量写入质量报告'],
          ['找出左表未匹配记录', 'merge(..., how="left", indicator=True) 后筛 left_only', '反连接结果用于拒绝明细，不静默丢弃'],
        ],
      },
      {
        type: 'h2',
        text: '行膨胀与多对多连接：最危险的是“看起来成功”',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '连接前后做行数与金额守恒断言',
          code: `def assert_no_fanout(left, right, on: str, how: str = "left"):
    before_rows = len(left)
    merged = left.merge(right, on=on, how=how, validate="many_to_one", indicator=True)
    if how in {"left", "outer"}:
        assert len(merged) == before_rows, (
            f"连接后行数从 {before_rows} 膨胀到 {len(merged)}，请检查右表 {on} 是否唯一"
        )
    return merged

orders_by_region = orders.assign(region=["华东", "华南", "华东", "华南"])
regions = pd.DataFrame({"region": ["华东", "华南"], "manager": ["王敏", "李想"]})
joined = assert_no_fanout(orders_by_region, regions, on="region")

# 多对多连接会让行数变成笛卡尔积，通常说明至少一边粒度没对齐
tags = pd.DataFrame({"order_id": ["A1", "A1"], "tag": ["大促", "新客"]})
tagged = orders.merge(tags, on="order_id", how="left", validate="one_to_many")
print(len(orders), len(tagged))  # 4 行 → 5 行：A1 展开成两行
# 若后面按订单金额求和，必须先对 tags 去重或先在子查询粒度聚合，否则 A1 金额会被算两次
`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要用 validate 掩盖脏数据',
        text: '`validate="many_to_one"` 的价值是让重复键立即报错，而不是让你随手 `drop_duplicates` 后继续。丢弃前要回答：保留哪一条、依据是什么（如更新时间）、丢掉了几条、金额差多少。去重规则和影响行数要写入清洗统计，否则下次数据源修好了你仍然在悄悄删数据。',
      },
      {
        type: 'list',
        items: [
          '连接键为空时，pandas 可能把两个 NaN 匹配在一起；连接前先检查 `key.isna().sum()`，主键缺失应进入拒绝明细。',
          'left merge 后用 `indicator=True` 统计 `left_only`，未命中要作为数据质量问题上报，而不是被后续 `dropna` 一起吞掉。',
          '对金额相关表，连接前后同时断言行数与金额合计守恒；行数没变但金额不对，可能是右表带来了重复金额列或聚合口径错误。',
          '需要给事实表补维度时先 `drop_duplicates` 维表并校验唯一性，或把维表收敛为“一键一行”的视图；严禁无约束的 many_to_many。',
        ],
      },
    ],
    exercise: {
      question: '为什么 right merge 一个不唯一的维表会让金额翻倍？除了行数对账，还应该加什么校验？',
      hint: '连接键重复会导致一行变多行；除了行数，还要看金额与未命中。',
      answer: '右表同一个键出现两行时，左表对应的每一行都会与这两行分别匹配，行数按匹配数倍增，后续按行求和金额也被重复计入。除了断言右表键唯一、使用 `validate="many_to_one"` 和连接前行数≈连接后行数，还应对比连接前后金额合计守恒，并用 `indicator=True` 统计未命中行，确保没有 data loss。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一张经营日报按品类汇总的净收入比整体 KPI 多出 4,200 元。日志里没有任何报错，因为脚本只写了 `orders.merge(products, on="sku", how="left")`。进一步检查发现商品目录除重复 SKU 外，还有 2 个 SKU 末尾带空格、1 个为小写，导致部分订单匹配失败后又被 `dropna()` 删除；行膨胀与行丢失同时发生，差额恰好被掩盖了一部分。',
      troubleshooting: [
        {
          symptom: '连接后的行数大于左表，或分组汇总金额成倍增加',
          plain: '右表同一个键有多行，左表一行被匹配成多行。',
          likelyCause: '右表主键不唯一，或连接前没有对维表做唯一性检查；使用了多对多连接却没有预期明细粒度。',
          action: '连接前断言右表键唯一并规范化连接键（去空格、统一大小写）；使用 `validate="many_to_one"` / `"one_to_one"`，连接后断言行数与金额守恒，重复键输出明细并交给数据源修复。',
        },
        {
          symptom: '汇总结果比预期少，或部分订单没有出现在报表里',
          plain: '用了内连接，未匹配的行被直接过滤掉了，而且没人知道丢了多少。',
          likelyCause: '`how="inner"` 或连接后隐式 `dropna()`，加上连接键格式不一致（前导零、空格、大小写）。',
          action: '事实表补维度优先用 `how="left"` + `indicator=True` 保留未命中行；在清洗层统一键格式；把未命中数量与金额写入质量报告，只有业务确认应排除时才用 inner。',
        },
        {
          symptom: '连接键都是空值的数据彼此匹配上了',
          plain: '两个“不知道”被当成了同一个值。',
          likelyCause: 'pandas merge 默认会把 NaN 键与 NaN 键匹配；主键缺失未在清洗层拦截。',
          action: '连接前检查连接键缺失并拒绝空主键行；如果必须保留，先为缺失键生成唯一占位值或关闭 NaN 匹配行为，避免出现虚假的关联记录。',
        },
      ],
      checklist: [
        { text: '每个 merge 都写明连接基数', note: '代码里出现 `validate="many_to_one"` / `"one_to_one"` 或明确的一对多校验，并在评审中说明业务含义。' },
        { text: '连接键先规范化再匹配', note: '统一去空格、大小写、前导零与类型；主键缺失的行进入拒绝明细，不参与连接。' },
        { text: '未命中与行膨胀都有审计', note: '使用 `indicator=True` 输出未命中数量和金额；连接前后断言行数与金额合计守恒。' },
        { text: '维表去重规则可追溯', note: '确需去重时记录保留依据（如最新更新时间）、丢弃行数和金额差，写入清洗统计。' },
      ],
      exercises: [
        {
          question: '左表 103 行订单，右表商品目录 12 个 SKU 中有一个 SKU 重复出现 2 次；使用 how="left" 不加 validate 连接后有多少行？如何让这类问题在运行时立刻失败？',
          hint: '重复 SKU 涉及多少条订单，这些订单会多出几行？',
          answer: '涉及该重复 SKU 的每条订单都会从 1 行变成 2 行，假设有 k 条订单使用该 SKU，总行数为 103 + k。使用 `orders.merge(products, on="sku", how="left", validate="many_to_one")` 或 `"one_to_one"`，只要右表键不唯一就会抛 `MergeError`；同时连接前断言 `products["sku"].is_unique`，可以更早给出重复键明细。',
        },
        {
          question: '什么情况下可以接受多对多连接？连接前需要准备什么？',
          hint: '想想“订单-商品关联”本身就是明细表的情况。',
          answer: '只有当业务上明确需要两个多表关系的笛卡尔组合明细（例如订单与标签清单生成长表明细供打标分析），且下游指标不重复累加金额时才可接受。连接前要先计算并断言期望行数，把结果保存到独立明细表；任何金额类指标应先按目标粒度聚合后再连接，或使用存在性/集合匹配避免金额被复制。',
        },
      ],
      references: [
        { label: 'pandas 用户指南：Merge, join, concatenate and compare', url: 'https://pandas.pydata.org/docs/user_guide/merging.html' },
        { label: 'pandas API：DataFrame.merge', url: 'https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.merge.html' },
      ],
    },
  },
  {
    slug: 'python-timezone-comparisons',
    moduleId: 'analytics',
    order: 8,
    title: '时区与期间对比：UTC 存储、自然月与同比环比',
    summary:
      '同一笔北京时间 00:30 的订单，在 UTC 里属于前一天；直接比较 timezone-aware 与 naive 时间会报错，用错时区则会让日报跨日错位。把时间统一存 UTC、分析时显式转换到业务时区，再用完整期间网格计算环比、同比，并正确处理零分母与样本不足。',
    minutes: 12,
    level: '进阶',
    tags: ['时区', 'UTC', 'Timestamp', 'Period', '同比环比', '时间序列'],
    objectives: [
      '区分 naive 与 timezone-aware 时间，用 tz_localize / tz_convert 把订单时间安全转换到业务时区',
      '把时间映射到自然日、自然周与自然月，理解 Period 与 resample 的频率和边界',
      '用完整期间网格 + shift 计算环比、同比，正确处理零分母、负值与样本不足',
      '把时区与口径写进报告，避免跨日、跨周和跨年时出现“差一天/差一期”的争议',
    ],
    context: {
      scene: '海外站点和国内站点共用一套订单表，原始时间戳格式是带 `Z` 的 UTC。运营看“今日订单”发现北京时间 00:10 的订单被算到昨天去了；做同比时又用 `shift(12)` 按行移动，结果中间缺了一个月，12 行之前其实是 13 个月前；某月基期为 0，变化率直接变成 inf 还写进了周报。',
      why: '时间字段是分析里最容易“差一天”的维度：时区、自然周边界、月份长度与缺失期间都会改变分组和对比。先把时间语义固定成 UTC 存储 + 业务时区展示，再在完整期间网格上做 shift，同比环比才有可比口径。',
      where: '跨境订单分析、日报/周报/月报、留存与复购、季节性对比、监控告警时间窗与 SLA 统计。',
      role: '时间层把离散事件映射到统一、完整的期间网格，为所有时间维度指标提供一致的比较基准。',
    },
    plain: {
      oneLiner: '先把所有时刻对齐到同一个钟（UTC），再看报表时换算成业务当地的日历。',
      analogy: '同一场全球直播，伦敦、上海、洛杉矶的“今晚八点”不是同一时刻；先把开播时刻记为统一时间，再换算成各地日历，才不会把上海凌晨的订单记到前一天。',
      misconception: '以为把带时区时间 `.dt.tz_localize(None)` 去掉时区就万事大吉，实际它只删掉时区标记、保留钟面数字；正确做法是先 `tz_convert("Asia/Shanghai")` 再 `.dt.tz_localize(None)`，否则 UTC 的 16:10 还是会被当作北京时间 16:10。',
    },
    blocks: [
      {
        type: 'p',
        text: '时间字段要分清两个动作：**tz_localize** 是“给没有时区的钟面时间贴上时区标签”，**tz_convert** 是“把同一时刻换算到另一个时区的钟面”。入库存 UTC（timezone-aware），做业务日报时先 `tz_convert("Asia/Shanghai")`，再提取日期或月份；需要去掉时区参与 pandas 日历运算时，转换后调用 `.dt.tz_localize(None)`。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'UTC 存储与业务时区转换',
          code: `import pandas as pd

raw = pd.DataFrame({
    "order_id": ["A1", "A2", "A3"],
    "ordered_at_utc": ["2026-01-04T16:10:00Z", "2026-01-04T17:30:00Z", "2026-01-05T01:00:00Z"],
    "amount_cents": [10000, 20000, 30000],
})

# 1) 解析时立即声明 UTC，避免字符串被当成 naive 本地时间
orders = raw.assign(
    ordered_at_utc=pd.to_datetime(raw["ordered_at_utc"], utc=True),
)
orders["ordered_at_cn"] = orders["ordered_at_utc"].dt.tz_convert("Asia/Shanghai")
orders["local_date"] = orders["ordered_at_cn"].dt.date

print(orders[["order_id", "ordered_at_utc", "ordered_at_cn", "local_date"]])
# A1 的 UTC 是 1 月 4 日 16:10，但北京时间是 1 月 5 日 00:10，应归入 1 月 5 日日报

# 去掉时区标签前必须先转换，否则会保留 UTC 钟面数字
naive_cn = orders["ordered_at_cn"].dt.tz_localize(None)
print(naive_cn.dtype, naive_cn.iloc[0])
`,
        },
      },
      {
        type: 'table',
        head: ['需求', '推荐写法', '常见坑'],
        rows: [
          ['解析带 Z 的时间戳', 'pd.to_datetime(series, utc=True)', '不带 utc=True 会得到 naive 时间，跨时区后无法正确换算'],
          ['换算到业务时区', '.dt.tz_convert("Asia/Shanghai")', '对 naive 时间调用 tz_convert 会报错，必须先 tz_localize'],
          ['自然月分组', '.dt.to_period("M") 或 resample("MS")', 'Period 与 Timestamp 不能直接混比；注意月初 MS 与月末 ME 标签不同'],
          ['自然周分组', '先算周一的 week_start 再 groupby', 'resample("W") 默认标签落在周日边界，容易与业务周一差一天'],
          ['同比 / 环比', '完整期间网格后用 shift(12) / shift(1)', '直接对稀疏分组 shift 会跨过缺失期间，变成与更早期间比较'],
        ],
      },
      {
        type: 'h2',
        text: '完整期间网格上的环比与同比',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '补齐月份网格后计算环比同比',
          code: `import numpy as np
import pandas as pd

monthly = (
    orders.assign(month=orders["ordered_at_cn"].dt.tz_localize(None).dt.to_period("M"))
    .groupby("month", as_index=False)["amount_cents"]
    .sum()
)

# 补齐从最早到最晚月份的所有 Period，缺失月明确记为 0 而不是跳过
full_months = pd.period_range(monthly["month"].min(), monthly["month"].max(), freq="M")
grid = pd.DataFrame({"month": full_months})
monthly = grid.merge(monthly, on="month", how="left", validate="one_to_one")
monthly["amount_cents"] = monthly["amount_cents"].fillna(0).astype("int64")

# 环比：补全网格后 shift(1) 就是上一个自然月
monthly["prev_month"] = monthly["amount_cents"].shift(1)
monthly["mom"] = np.where(
    monthly["prev_month"].fillna(0) > 0,
    monthly["amount_cents"] / monthly["prev_month"] - 1,
    np.nan,
)
# 同比：shift(12) 是去年同月；不足 12 个月时为 NaN，而不是拿任意行顶替
monthly["prev_year"] = monthly["amount_cents"].shift(12)
monthly["yoy"] = np.where(
    monthly["prev_year"].fillna(0) > 0,
    monthly["amount_cents"] / monthly["prev_year"] - 1,
    np.nan,
)
print(monthly[["month", "amount_cents", "mom", "yoy"]].tail())
`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '分母为 0、负值和样本不足都要显式标注',
        text: '基期为 0 时变化率没有数学意义，应输出 `null`/空值并在报告中写“基期为 0，无法计算变化率”，而不是写入 `inf`。基期为负（如净收入因退款为负）时变化率符号也会反转，最好同时展示绝对差额（本期 − 基期）与变化率，并注明口径。',
      },
      {
        type: 'list',
        items: [
          '把时间解析后的时区写入 README 或报告口径：存储用 UTC，业务日报/月报按哪个时区切分。',
          '按日期分组前统一用业务时区转换后再取 `dt.date` 或 `dt.to_period`，不要在原始字符串上截取前 10 位。',
          '跨年周报使用 ISO 周编号或明确的 `week_start` 日期，避免只用周序号排序导致跨年错乱。',
          '同比至少需要完整 12 个月（周同比需 53 周）历史；样本不足时返回空值并标注“样本不足”，不要用部分期间硬算。',
        ],
      },
    ],
    exercise: {
      question: '把 UTC 时间字符串解析后直接 `.dt.tz_localize(None)` 会发生什么？应该如何正确得到北京时间并去掉时区？',
      hint: 'tz_localize 和 tz_convert 一个是贴标签，一个是换算时刻。',
      answer: '如果先用 `pd.to_datetime(..., utc=True)` 得到 UTC aware 时间，直接 `.dt.tz_localize(None)` 会只是去掉 UTC 标记并保留 UTC 钟面数字，得到 16:10 而不是北京时间 00:10。正确做法是 `pd.to_datetime(..., utc=True).dt.tz_convert("Asia/Shanghai").dt.tz_localize(None)`，转换后再去掉标签，才能得到北京时间钟面值。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一份跨境日报连续三天被财务质疑“少了昨天的订单”。排查发现脚本用 `pd.to_datetime(series)` 解析带 `Z` 的时间后只保留了字符串前 10 位作为日期；北京时间凌晨的订单在 UTC 仍属于前一天，被分到了错误日期。月度同比表更严重：缺失月份的月份没有行，`shift(12)` 实际取到了 13 个月前的数据，同比被低估了 6 个百分点。',
      troubleshooting: [
        {
          symptom: '日报里凌晨订单总是归到前一天，跨时区站点数据对不上',
          plain: '用 UTC 的日历切分了北京时间业务日。',
          likelyCause: '时间戳未声明时区，或分组时没有先 `tz_convert` 到业务时区；直接截取字符串日期也会丢失时区信息。',
          action: '解析时 `pd.to_datetime(..., utc=True)`，展示/分组前 `.dt.tz_convert("Asia/Shanghai")`，再取日期或期间；在报告写明业务时区，并用 00:10 这类边界样本写测试。',
        },
        {
          symptom: '同比环比在缺失月份附近跳变，或拿上月和上上月比较',
          plain: '稀疏的月份表被当成连续时间轴，shift 移动的是行而不是月份。',
          likelyCause: '没有补齐完整月份/周网格就直接 `shift(1)`/`shift(12)`。',
          action: '用 `pd.period_range` / `date_range` 生成完整网格并 left merge，补 0 后再 shift；断言网格连续（月份差 1 月、周差 7 天）。',
        },
        {
          symptom: '报告里出现 inf、-100% 或异常正增长',
          plain: '分母是 0 或负数时，比率失去了业务含义。',
          likelyCause: '直接相除没有检查基期，负净收入或新业务首月被当成普通分母。',
          action: '分母 <= 0 或基期缺失时输出空值，并在报告中附绝对差额与原因；对同比额外检查是否有完整 12 个月历史，样本不足不计算。',
        },
      ],
      checklist: [
        { text: '时间解析后立即声明 UTC 时区', note: '所有入口统一 `pd.to_datetime(..., utc=True)`，并对带 `Z` 与不带时区的样本写测试。' },
        { text: '业务日/周/月都在业务时区切分', note: '先 `tz_convert("Asia/Shanghai")` 再取日期或 Period，并在口径文档中写明时区。' },
        { text: '环比同比基于完整期间网格', note: '补齐自然月/自然周网格并断言连续性，零分母与样本不足输出空值并标注。' },
        { text: '跨年与跨月边界有样例测试', note: '至少覆盖 00:10 跨日、12 月→1 月、缺一个月网格和 2 月闰年边界。' },
      ],
      exercises: [
        {
          question: '为什么计算同比时不能对“有数据的月份”直接 `shift(12)`？如何保证口径稳定？',
          hint: '如果中间有 3 个月完全没订单，有数据的行数比月份少。',
          answer: '`shift(12)` 移动的是行位置；若中间缺失月份没有行，往前第 12 行可能对应 13 个月甚至更早的月份。应先按最早到最晚月份生成完整的 `period_range` 网格并 left merge，把缺失月份填为 0（或明确标注缺失），再 `shift(12)`；同时只有满 12 个月历史后才计算同比，避免样本不足误导。',
        },
        {
          question: '为什么最终展示“环比下降”时要同时给出绝对差额？请举一个 refund 导致的反例。',
          hint: '净收入可能很小甚至为负。',
          answer: '变化率会放大小基数差异，基数接近 0 或为负时符号还可能反转。例如基期净收入 100 元、本期为 −50 元，按公式变化率是 −150%，看起来像“下降”，实际是从盈利转亏损；应同时展示绝对差额 −150 元与分子分母（支付、退款），并说明负值原因，让结论可解释。',
        },
      ],
      references: [
        { label: 'pandas 用户指南：Time series / date functionality', url: 'https://pandas.pydata.org/docs/user_guide/timeseries.html' },
        { label: 'pandas 用户指南：Time zone handling', url: 'https://pandas.pydata.org/docs/user_guide/timeseries.html#time-zone-handling' },
      ],
    },
  },
  {
    slug: 'python-experiments-stats',
    moduleId: 'analytics',
    order: 9,
    title: '统计基础与 A/B 实验：置信区间、效应量与决策',
    summary:
      '从“看两组均值差不多”升级到可解释的实验结论：理解抽样波动、标准误与置信区间，区分统计显著和业务显著，用效应量与最小可检测效应设计样本量，警惕 p 值窥视、多重比较和辛普森悖论。',
    minutes: 14,
    level: '实战',
    tags: ['统计', 'A/B 实验', '置信区间', '假设检验', '效应量', '辛普森悖论'],
    objectives: [
      '区分总体与样本，用标准误与置信区间表达估计的不确定性，而不是只报一个点估计',
      '为比例指标计算置信区间、两组差异的效应量与显著性，并解释 p 值的含义和边界',
      '在实验设计阶段确定主指标、护栏指标、样本量与实验周期，避免提前偷看数据',
      '识别辛普森悖论、多重比较与样本比例失衡，给出可落地的上线/回滚/继续实验决策',
    ],
    context: {
      scene: '产品同学兴奋地说：“新版结算页转化率 12.1%，旧版 11.2%，涨了 0.9 个点，直接全量！”你看了看数据：每组只有 400 个访客，置信区间宽到 ±3 个百分点；而且实验期间正好赶上大促，新版本更多流量来自高转化渠道。市场部还同时测了 8 个按钮颜色，挑了一个 p 值最小的来汇报。',
      why: '实验结论要经得起复盘：差异可能只是抽样波动，也可能来自流量分配不均或同时比较太多指标。统计基础不是背公式，而是让你知道“这个提升有多确定、值不值、会不会伤到护栏指标”，从而做出可回滚的业务决策。',
      where: 'A/B 实验平台、转化率与留存率优化、定价与补贴策略评估、推荐算法上线、运营活动复盘与因果归因。',
      role: '实验与统计层把原始行为数据转化为带不确定性的决策证据：上游依赖可信的埋点与随机分流，下游输出上线、继续或回滚建议。',
    },
    plain: {
      oneLiner: '实验就像掷硬币：两组差一点可能只是运气，置信区间告诉你有多少把握它不只是运气。',
      analogy: '想判断一锅汤咸不咸，舀一勺尝（样本）可以估计整锅味道，但每一勺都有误差；多舀几勺、每勺混匀，才能把误差范围估得更准。',
      misconception: '以为“p < 0.05 就一定有效”或“p > 0.05 就证明无效”。p 值只是“假设两组没差异时，看到这么极端数据的概率”；样本量小、看一眼就停、同时挑指标都会让它失去意义，结论应结合置信区间、效应量和业务成本判断。',
    },
    blocks: [
      {
        type: 'p',
        text: '实验的起点是明确**主指标**（如支付转化率）、**护栏指标**（如退款率、客诉率、延迟）和**分析单位**（用户/会话）。给两组做随机分流后，我们观察到的是样本比例 `p̂ = x / n`，它围绕真实比例 `p` 波动，标准误约为 `sqrt(p̂(1-p̂)/n)`；样本量越大，误差带越窄。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '比例置信区间与两组差异',
          code: `import math

def proportion_ci(conversions: int, visitors: int, z: float = 1.96) -> tuple[float, float, float]:
    if visitors <= 0 or not (0 <= conversions <= visitors):
        raise ValueError("invalid conversion/visitor counts")
    rate = conversions / visitors
    se = math.sqrt(rate * (1 - rate) / visitors)
    low = max(0.0, rate - z * se)
    high = min(1.0, rate + z * se)
    return rate, low, high

def two_proportion_summary(control: tuple[int, int], treatment: tuple[int, int]) -> dict[str, float | None]:
    c_conv, c_n = control
    t_conv, t_n = treatment
    p_c, c_low, c_high = proportion_ci(c_conv, c_n)
    p_t, t_low, t_high = proportion_ci(t_conv, t_n)
    pooled = (c_conv + t_conv) / (c_n + t_n)
    se_diff = math.sqrt(pooled * (1 - pooled) * (1 / c_n + 1 / t_n))
    z_score = (p_t - p_c) / se_diff if se_diff > 0 else 0.0
    lift = (p_t - p_c) / p_c if p_c > 0 else None
    return {
        "control_rate": round(p_c, 4),
        "treatment_rate": round(p_t, 4),
        "abs_lift": round(p_t - p_c, 4),
        "relative_lift": round(lift, 4) if lift is not None else None,
        "z_score": round(z_score, 2),
        "control_ci": (round(c_low, 4), round(c_high, 4)),
        "treatment_ci": (round(t_low, 4), round(t_high, 4)),
    }

print(two_proportion_summary((45, 400), (48, 400)))  # 样本太小，差异不显著
print(two_proportion_summary((450, 4000), (480, 4000)))  # 同样 0.75 个点，样本大 10 倍
`,
        },
      },
      {
        type: 'table',
        head: ['概念', '回答的问题', '在实验报告里怎么写'],
        rows: [
          ['置信区间', '真实效应可能落在哪个范围？', '报告效应量 + 95% 置信区间，例如 +0.7pp [-0.4pp, +1.8pp]'],
          ['p 值 / z 值', '若真实无差异，观察到当前差异有多罕见？', '只作为证据强度的一部分，不单独作为上线理由；避免“p=0.049 才显著”'],
          ['效应量', '提升幅度对业务有多重要？', '同时报绝对提升（pp）与相对提升（%），对照最小可检测效应与收益成本'],
          ['样本量与 MDE', '要发现 0.5pp 提升需要多少样本？', '实验前按基线、显著性水平和检验效能计算样本量，并预留至少 1–2 个完整周期'],
          ['护栏指标', '有没有为了转化率牺牲体验或利润？', '退款率、客诉率、延迟、取消率、毛利等同时监控并设回滚阈值'],
        ],
      },
      {
        type: 'h2',
        text: '常见陷阱：偷看、分流失衡与辛普森悖论',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '先检查分流比例与分层结果',
          code: `def sample_ratio_mismatch(control_users: int, treatment_users: int, expected_ratio: float = 0.5) -> dict[str, float]:
    total = control_users + treatment_users
    if total == 0:
        return {"actual_ratio": 0.0, "z_score": 0.0}
    actual = treatment_users / total
    se = (expected_ratio * (1 - expected_ratio) / total) ** 0.5
    z = (actual - expected_ratio) / se if se > 0 else 0.0
    return {"actual_ratio": round(actual, 4), "z_score": round(z, 2)}

print(sample_ratio_mismatch(4000, 4000))  # 0.5, 0
print(sample_ratio_mismatch(3900, 4100))  # 分流偏差需要排查埋点或分流逻辑

# 辛普森悖论：整体看新版更高，但每个渠道里旧版都更高，因为新版流量结构偏向高转化渠道
overall = {"old": (100, 1000), "new": (130, 1000)}
channels = {
    "自然流量": {"old": (20, 200), "new": (80, 800)},
    "广告流量": {"old": (80, 800), "new": (50, 200)},
}
print("overall:", overall["new"][0] / overall["new"][1], overall["old"][0] / overall["old"][1])
for name, groups in channels.items():
    old_rate = groups["old"][0] / groups["old"][1]
    new_rate = groups["new"][0] / groups["new"][1]
    print(name, round(old_rate, 3), round(new_rate, 3))
`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要在实验中途反复偷看显著性',
        text: '“看到 p < 0.05 就提前停止、不显著就继续加样本”会显著抬高假阳性率。应预先固定样本量和实验周期（至少覆盖完整自然周），或在平台里使用序贯检验/Alpha spending 方案；中途查看只用于监控护栏指标是否触发回滚。',
      },
      {
        type: 'list',
        items: [
          '实验前写下假设、主指标、护栏指标、MDE、样本量与决策规则（达到什么条件上线、继续或回滚）。',
          '随机分流后先检查样本比例失衡（SRM）与两组关键特征分布，确认随机化没有被渠道或缓存污染。',
          '报告结论时同时给出绝对提升、相对提升、置信区间与样本量；不要把统计显著直接等同于商业上线。',
          '对异常或分层差异，先画按渠道/新老用户的分层结果再决定是否合并；发现辛普森悖论时以业务合理分层或加权结果为准。',
          '多重比较要做校正或预先只选一个主指标；至少把探索性指标的结论标记为“待验证”。',
        ],
      },
    ],
    exercise: {
      question: '为什么两组转化率分别 11.2% 和 12.1% 不能仅凭数字大就直接全量？还需要看哪些信息？',
      hint: '样本量、置信区间、护栏指标、实验周期与分流比例。',
      answer: '需要先看样本量与置信区间：400 人一组的误差带可能有 ±3 个百分点，0.9 个点的差异完全可能来自抽样波动。还要检查实验是否跑满完整周期、两组分流比例与渠道结构是否均衡、是否有护栏指标恶化（退款率、客诉率、毛利），并判断这个效应量是否超过业务的最小可检测效应和上线成本；统计显著也不等于值得上线。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '新版结算页上线一周后，运营发现大盘支付转化率提升了 0.8 个百分点，但财务对账发现每单净毛利下降了 ¥2.3。复盘发现：实验组正好包含更多高转化低毛利的渠道流量；为了追转化率，团队只汇报单一指标，而且看到第 4 天显著就提前停止了实验，退款率在实验组还高出了 15%。',
      troubleshooting: [
        {
          symptom: '实验组整体提升，但分渠道看每个渠道都变差',
          plain: '两组的渠道结构不一样，整体平均被高转化渠道的占比拉高了。',
          likelyCause: '分流不均、实验期间渠道投放变化，或总体指标没有按层加权；这就是辛普森悖论。',
          action: '先检查样本比例失衡和分层流量，按随机化单元（用户）做分流或使用分层随机；报告时给出分渠道结果与按基准权重加权后的整体效应，避免直接混合。',
        },
        {
          symptom: '实验跑一周就“显著”，之后继续追加样本结果却消失了',
          plain: '提前在随机波动的高点按了停止键，一会儿看一次会反复给噪声发奖。',
          likelyCause: '没有固定样本量与周期，中途偷看 p 值或多次比较多个指标。',
          action: '实验前计算样本量并固定周期（至少覆盖完整自然周），不因显著性提前停止（护栏触发回滚除外）；如需提前判断，采用序贯检验/alpha spending 并对多重指标做校正。',
        },
        {
          symptom: '转化率提升了，但净毛利和退款率恶化',
          plain: '只盯一个指标，代价被推到别处去了。',
          likelyCause: '缺少护栏指标与分层监控，或指标口径只看前端点击没看到支付/退款完成。',
          action: '每个实验预设护栏指标与回滚阈值（退款率、客诉率、延迟、毛利），在决策表里同时展示主指标与护栏；护栏显著恶化时即使主指标提升也应停止或回滚。',
        },
      ],
      checklist: [
        { text: '实验前写明主指标、护栏与决策规则', note: '包含假设、MDE、样本量、实验周期、上线/继续/回滚条件，评审后再开流量。' },
        { text: '先检查分流与样本质量', note: '样本比例失衡、关键特征分布、埋点缺失和异常流量都在看结果前排查。' },
        { text: '结论同时报告效应量、区间与样本量', note: '绝对提升、相对提升、95% 置信区间与样本数缺一不可，区分统计显著与业务显著。' },
        { text: '分层看结果并控制多重比较', note: '按渠道/新老用户/设备分层检查辛普森悖论；多指标探索需校正或标注为待验证。' },
      ],
      exercises: [
        {
          question: '对照组 500 人转化 50 人，实验组 500 人转化 62 人。仅凭这组数据能得出什么结论？你会如何呈现给业务方？',
          hint: '算一下两组比例、置信区间大致宽度，以及绝对提升和相对提升。',
          answer: '对照组 10.0%，实验组 12.4%，绝对提升约 2.4 个百分点，相对提升约 24%，但每组 500 人的 95% 置信区间大约 ±2.6 个百分点，区间可能覆盖 0，证据还不够稳。应向业务方同时报告两组比例、绝对/相对提升、样本量、置信区间、实验周期与护栏指标，并说明需要扩大样本或延长周期验证后再决定是否全量。',
        },
        {
          question: '为什么“p > 0.05”不能写成“实验证明新旧版本没有差异”？',
          hint: '样本量太小时，置信区间会很宽，可能既包含 0 也包含业务上很重要的提升。',
          answer: 'p > 0.05 只表示在当前样本量下没有足够证据拒绝“无差异”假设，不代表差异恰好为 0。小样本的置信区间可能很宽（例如 −2pp 到 +5pp），既包含无差异也包含显著的业务提升，这时结论应是“证据不足/需要更多样本”，而不是“证明无效”。应报告效应量的置信区间，并与业务上的最小有意义差异比较。',
        },
      ],
      references: [
        { label: 'Kohavi et al.：Trustworthy Online Controlled Experiments', url: 'https://experimentguide.com/' },
        { label: 'Microsoft Research：A/B Testing 统计指南', url: 'https://www.microsoft.com/en-us/research/group/experimentation-platform-exp/' },
      ],
    },
  },
]
