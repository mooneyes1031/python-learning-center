import type { Project } from '@/types/content'

export const retailAnalyticsProject: Project = {
  slug: 'retail-analytics',
  title: 'RetailPulse：零售经营分析与 DuckDB 复算',
  subtitle: '用 pandas 清洗脏订单、按统一口径计算指标，再以 Parquet + DuckDB 独立复算，交付可重复运行的中文报告',
  level: '实战',
  duration: '4–6 小时',
  stack: ['Python 3.11+', 'pandas', 'NumPy', 'matplotlib', 'DuckDB', 'Parquet', 'pytest'],
  runnable: {
    status: 'ready',
    label: '本地可运行 · 8 个步骤',
    detail:
      '这个项目不是伪代码：完整源码、样例数据与 57 个 pytest 用例都在 local-projects/retail-analytics/。在本机 Python 环境安装 requirements.txt 后执行 python -m retail_analytics run，即可生成 reports/ 下的中文报告、图表、Parquet 与质量校验结果；浏览器练习场另有 5 道纯 Python 数据任务帮你热身。',
  },
  localRun: {
    path: 'local-projects/retail-analytics',
    commands: `python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
python -m pip install -r requirements.txt
python -m retail_analytics run
python -m pytest -q`,
    outputs: [
      'reports/report.md',
      'reports/kpi_summary.json',
      'reports/quality_report.json',
      'reports/duckdb_verification.json',
      'reports/clean_orders.parquet',
      'reports/rejected_orders.csv',
      'reports/figures/weekly_revenue.png',
      'reports/figures/category_revenue.png',
    ],
    note:
      '需要本机 Python 3.11+ 与可安装第三方包的虚拟环境；macOS / Linux 把激活命令换成 source .venv/bin/activate。所有数据由固定随机种子生成，重复运行的关键产物字节一致。',
  },
  summary:
    '零售业务每天导出一份“不太干净”的订单 CSV：有重复订单、缺失地区、大小写混用的渠道、带货币符号的单价，还有日期或数量非法的坏行。你要实现一条本地 Python 分析流水线：只读原始文件、保留源行号、把坏行连同第一个拒绝原因写入拒绝明细；按“已支付计入、已退款冲减、已取消不计”的口径用整数分聚合净收入与净毛利；补齐 10 个自然周并计算 4 周滚动均值；最后导出 Parquet，用 DuckDB 的 SQL 独立复算整体与品类净收入，全部校验通过后才生成中文报告。',
  outcomes: [
    '能设计可审计的清洗层：原始文件只读，拒绝行保留 source_row 与唯一原因，行数守恒可验证',
    '能用整数“分”和 Decimal 固定金额与比率口径，写出可手算复核的 KPI 测试',
    '能用 merge(validate="many_to_one")、命名聚合与 pivot_table 生成品类、周度、地区渠道与商品排行',
    '能在完整自然周网格上计算 4 周滚动均值，并解释为什么缺失周不能直接跳过',
    '能用 matplotlib Agg 后端输出稳定 PNG，并处理服务器缺少中文字体的问题',
    '能用 Parquet + DuckDB 独立复算并建立五项质量门禁，让错误结果无法通过流水线发布',
  ],
  architecture: [
    '数据层 data/：products.csv（13 个商品）与 orders.csv（114 行原始订单，含 10 行非法数据与 1 条重复订单）',
    '清洗层 cleaning.py：read_products / read_orders_raw 保留原文与 source_row；clean_orders 依次校验、拒绝、去重、填充维度并返回 CleaningResult',
    '指标层 metrics.py：enrich_orders 连接商品目录并派生净收入/净毛利/净销量；compute_kpis、category_performance、weekly_trend、region_channel_*、top_products 分别产出整体与维度表',
    '交付层 pipeline.py：run_pipeline 串起清洗 → 指标 → 写出 CSV/JSON → 图表 → DuckDB 复算 → 质量门禁 → 中文 Markdown 报告',
    '独立验证 duckdb_check.py：DuckDB 读取 clean_orders.parquet，用 SQL 重新计算整体与品类净收入，再与 pandas 结果比对',
    '入口 cli.py：python -m retail_analytics run [--data-dir data] [--out-dir reports] [--top-n 5]，失败时打印中文原因并返回退出码 1',
  ],
  dataModel: [
    {
      name: 'products',
      kind: 'DataFrame（13 行）',
      example: 'sku=SKU-1005, product_name=便携投影仪, category=数码, unit_cost_cents=115000, list_price_cents=199900',
      purpose: '商品目录，sku 为主键且唯一；成本与标价转为整数分，连接订单时用 validate="many_to_one" 防止行膨胀',
    },
    {
      name: 'orders_raw',
      kind: 'DataFrame（114 行 × 10 列）',
      example: 'source_row=2, order_id=ORD-00001, order_date=2026/01/05, quantity=" 2 ", unit_price=¥399.00, region=""',
      purpose: '原始订单只读副本；source_row 记录 CSV 源文件行号（表头为第 1 行），所有列先按字符串保留',
    },
    {
      name: 'rejected_orders',
      kind: 'DataFrame（10 行）',
      example: 'source_row=115, order_id=ORD-90010, status=pending, reason=invalid_status',
      purpose: '拒绝明细：保留原始字段、源行号与第一个拒绝原因，供人工复核与质量统计',
    },
    {
      name: 'clean_orders',
      kind: 'DataFrame（103 行）+ CSV + Parquet',
      example: 'source_row=43, order_id=ORD-00042, order_date=2026-02-01, quantity=1, unit_price_cents=29665, status=paid, region=华东, channel=offline',
      purpose: '清洗与去重后的唯一订单明细；同一订单号保留 updated_at 最新（相同则源行靠后）的一条，缺失地区/渠道填“未知”',
    },
    {
      name: 'enriched_orders',
      kind: 'DataFrame（103 行，内存派生）',
      example: 'order_id=ORD-00042, is_sale=True, sign=1, sale_amount_cents=29665, net_revenue_cents=29665, net_profit_cents=11665, week_start=2026-01-26',
      purpose: '连接商品后带符号列与派生金额的订单表；paid=+1、refunded=-1、cancelled=0，后续所有汇总都从它出发',
    },
    {
      name: 'weekly_trend',
      kind: 'DataFrame（10 行）',
      example: 'week_start=2026-03-09, paid_orders=9, net_revenue_cents=124725, rolling_4w_revenue_cents=194758',
      purpose: '完整自然周网格（周一至周日）汇总，含订单计数、净收入/毛利与含当周最近 4 周滚动均值',
    },
    {
      name: 'kpi_summary',
      kind: 'dict → JSON',
      example: 'valid_orders=103, net_revenue_cents=3348705, net_profit_cents=1619005, aov_cents=43880, refund_rate=0.1106, net_margin=0.4835',
      purpose: '整体经营 KPI；金额为整数分，比率为 4 位小数，是全部维度守恒校验的基准',
    },
    {
      name: 'quality_report',
      kind: 'dict → JSON',
      example: 'all_passed=true, checks.duckdb_matches_pandas=true, lineage.orders_sha256=…',
      purpose: '数据质量证据：清洗统计、五项校验布尔值与输入文件 SHA-256 指纹',
    },
  ],
  steps: [
    {
      title: '1. 只读原始文件：保留原文与源行号',
      text:
        '先不要急着把列转成数字或日期。用 `read_csv(dtype=str, keep_default_na=False)` 把每个字段原样读入，检查必填列是否齐全，再插入 `source_row` 记录它在 CSV 里的行号。商品目录同样按字符串读入，校验主键唯一、名称与品类非空，并把成本与标价解析为整数“分”。这样任何后续过滤都不会丢失“这条数据来自哪一行”的线索。',
      code: {
        lang: 'python',
        title: 'retail_analytics/cleaning.py（读取片段）',
        code: `ORDER_COLUMNS = [
    "order_id", "order_date", "sku", "quantity", "unit_price",
    "region", "channel", "status", "updated_at",
]

def read_orders_raw(path: Path) -> pd.DataFrame:
    frame = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8")
    missing = [column for column in ORDER_COLUMNS if column not in frame.columns]
    if missing:
        raise ValueError(f"订单文件缺少列：{', '.join(missing)}")
    frame = frame[ORDER_COLUMNS].copy()
    # CSV 第 1 行是表头，因此第一条数据对应源文件第 2 行。
    frame.insert(0, "source_row", range(2, len(frame) + 2))
    return frame`,
      },
    },
    {
      title: '2. 严格解析：坏行只记第一个拒绝原因',
      text:
        '每个字段的校验都是独立一步：订单号去空白转大写后必须匹配 `ORD-\\d{5}`；日期只接受零填充的 `YYYY-MM-DD` 与 `YYYY/MM/DD`；`updated_at` 必须是 `YYYY-MM-DDTHH:MM:SS`；SKU 去空白转大写后必须在商品目录中；数量必须是纯数字且大于 0；单价去掉 ¥/￥/$ 与合法千分位逗号后最多两位小数、非负且小于 1 亿；状态去空白转小写并映射别名（`refund → refunded`、`canceled → cancelled`）后必须落在 `paid / refunded / cancelled`。用有序掩码只给尚无原因的行写入第一个拒绝代码，拒绝表保留原始字段、`source_row` 与 `reason`。',
      code: {
        lang: 'python',
        title: 'retail_analytics/cleaning.py（有序拒绝片段）',
        code: `reason = pd.Series("", index=work.index, dtype="object")

def mark(current: pd.Series, mask: pd.Series, code: str) -> pd.Series:
    return current.mask((current == "") & mask.fillna(False), code)

work["order_id"] = work["order_id"].astype(str).str.strip().str.upper()
reason = mark(reason, ~work["order_id"].str.fullmatch(ORDER_ID_PATTERN.pattern), "invalid_order_id")

parsed_dates = work["order_date"].astype(str).str.strip().map(parse_order_date)
reason = mark(reason, parsed_dates.isna(), "invalid_order_date")

updated_text = work["updated_at"].astype(str).str.strip()
updated_well_formed = updated_text.str.fullmatch(UPDATED_AT_PATTERN.pattern).fillna(False)
work["updated_at"] = pd.to_datetime(
    updated_text.where(updated_well_formed),
    format="%Y-%m-%dT%H:%M:%S",
    errors="coerce",
)
reason = mark(reason, work["updated_at"].isna(), "invalid_updated_at")

# 后续依次校验 missing_sku / unknown_sku / invalid_quantity / invalid_unit_price / invalid_status
rejected = original.loc[reason != ""].copy()
rejected["reason"] = reason.loc[reason != ""].to_numpy()
rejected = rejected.sort_values("source_row", kind="mergesort").reset_index(drop=True)`,
      },
    },
    {
      title: '3. 去重与维度填充：同一订单保留最新状态',
      text:
        '订单状态会变化：先支付后取消、先支付后退款。因此同一订单号出现多行时，按 `updated_at` 升序、`source_row` 升序稳定排序，再用 `drop_duplicates(subset=["order_id"], keep="last")` 保留最新一条；时间相同则源文件中靠后的行胜出。地区去空白后为空填“未知”；渠道去空白并转小写后再判断缺失，避免 `ONLINE` 与 `online` 被透视成两列。记录去重行数与各维度填充行数。',
      code: {
        lang: 'python',
        title: 'retail_analytics/cleaning.py（去重与填充片段）',
        code: `clean = clean.sort_values(["updated_at", "source_row"], kind="mergesort")
before_dedupe = len(clean)
clean = clean.drop_duplicates(subset=["order_id"], keep="last")
duplicates_removed = before_dedupe - len(clean)

region_text = clean["region"].astype(str).str.strip()
channel_text = clean["channel"].astype(str).str.strip().str.lower()
clean["region"] = region_text.mask(region_text == "", "未知")
clean["channel"] = channel_text.mask(channel_text == "", "未知")

# 样例数据结果：原始 114 行 → 拒绝 10 行 → 去重 1 行 → 有效 103 笔
assert len(clean) + len(rejected) + duplicates_removed == len(raw)`,
      },
    },
    {
      title: '4. 连接商品目录：用符号列统一三种订单状态',
      text:
        '连接前先检查商品目录 `sku` 唯一，再用 `merge(..., how="left", validate="many_to_one")` 把商品名、品类、成本拼到订单上，并断言没有未命中的 SKU。随后把 `order_date` 转成日期类型，派生 `sign`（paid=+1、refunded=-1、cancelled=0）、`is_sale`（paid 或 refunded）与 `week_start`（周一）。成交金额 `unit_price_cents * quantity` 与成本 `unit_cost_cents * quantity` 都是整数分；`net_revenue = 成交金额 * sign`，`net_profit = (成交金额 - 成本) * sign`，已取消订单的净收入、净毛利与净销量自动为 0。',
      code: {
        lang: 'python',
        title: 'retail_analytics/metrics.py（enrich_orders 片段）',
        code: `catalog = products[["sku", "product_name", "category", "unit_cost_cents"]].copy()
if catalog["sku"].duplicated().any():
    raise ValueError("商品目录 sku 不唯一，无法按 many_to_one 连接")

merged = orders.merge(catalog, on="sku", how="left", validate="many_to_one")
if merged["product_name"].isna().any():
    raise ValueError("订单引用了商品目录中不存在的 sku")
merged["order_date"] = pd.to_datetime(merged["order_date"])

sign = merged["status"].map({"paid": 1, "refunded": -1, "cancelled": 0}).fillna(0).astype("int64")
is_sale = merged["status"].isin(SALE_STATUSES)
merged["is_sale"] = is_sale
merged["sign"] = sign
merged["gross_amount_cents"] = (merged["unit_price_cents"] * merged["quantity"]).astype("int64")
merged["cost_cents"] = (merged["unit_cost_cents"] * merged["quantity"]).astype("int64")
merged["gross_profit_cents"] = merged["gross_amount_cents"] - merged["cost_cents"]
merged["sale_amount_cents"] = merged["gross_amount_cents"].where(is_sale, 0).astype("int64")
merged["sale_profit_cents"] = merged["gross_profit_cents"].where(is_sale, 0).astype("int64")
merged["net_revenue_cents"] = (merged["gross_amount_cents"] * sign).astype("int64")
merged["net_profit_cents"] = (merged["gross_profit_cents"] * sign).astype("int64")
merged["net_units"] = (merged["quantity"] * sign).astype("int64")
merged["week_start"] = (
    merged["order_date"].dt.normalize()
    - pd.to_timedelta(merged["order_date"].dt.day_of_week, unit="D")
)`,
      },
    },
    {
      title: '5. 整体 KPI 与品类表现：先把口径写成断言',
      text:
        '整体 KPI 中，已支付金额与已退款金额分别汇总：成交额 = 已支付 + 已退款，净收入 = 已支付 − 已退款；净毛利来自符号列求和。AOV = 成交额 ÷ 成交订单数（paid + refunded），用 Decimal 四舍五入到分；退款率 = 已退款金额 ÷ 成交额；净毛利率 = 净毛利 ÷ 净收入，均用 `round_half_up_ratio` 以 Decimal 显式 `ROUND_HALF_UP` 保留 4 位小数。品类表按净收入降序、品类名升序稳定排序，并单独汇总退款冲减额与成交销量。样例数据下净收入应为 ¥33,487.05、净毛利率 48.35%（展示 48.4%）。',
      code: {
        lang: 'python',
        title: 'retail_analytics/metrics.py（KPI 片段）',
        code: `paid_mask = enriched["status"] == "paid"
refunded_mask = enriched["status"] == "refunded"
paid_revenue_cents = int(enriched.loc[paid_mask, "gross_amount_cents"].sum())
refunded_amount_cents = int(enriched.loc[refunded_mask, "gross_amount_cents"].sum())
gross_revenue_cents = paid_revenue_cents + refunded_amount_cents
net_revenue_cents = paid_revenue_cents - refunded_amount_cents
net_profit_cents = int(enriched["net_profit_cents"].sum())
sale_orders = int(paid_mask.sum() + refunded_mask.sum())

aov_cents = (
    round_half_up_int(Decimal(gross_revenue_cents) / Decimal(sale_orders))
    if sale_orders else 0
)
refund_rate = round_half_up_ratio(refunded_amount_cents, gross_revenue_cents)
net_margin = round_half_up_ratio(net_profit_cents, net_revenue_cents)`,
      },
    },
    {
      title: '6. 周度趋势：补齐 10 个自然周再算滚动均值',
      text:
        '先按 `order_date - day_of_week 天` 把每笔订单落到周一，再按 `week_start` 汇总净收入、净毛利、净销量与三种状态订单数。然后用 `date_range(first_week, last_week, freq="7D")` 生成完整周网格，`merge(validate="one_to_one")` 左连接后把空周的度量填 0。滚动均值定义为含当周最近 4 个自然周净收入的算术平均，不足 4 周按实际周数；因为金额是整数分，用 Decimal 除法并 `ROUND_HALF_UP`，避免浮点舍入导致重复运行差 1 分。',
      code: {
        lang: 'python',
        title: 'retail_analytics/metrics.py（weekly_trend 片段）',
        code: `# grouped 已按 week_start 聚合出三种状态订单数、net_units、net_revenue_cents、net_profit_cents
fill_zero = [
    "paid_orders", "refunded_orders", "cancelled_orders",
    "net_units", "net_revenue_cents", "net_profit_cents",
]
first_week = enriched["week_start"].min()
last_week = enriched["week_start"].max()
all_weeks = pd.DataFrame({"week_start": pd.date_range(first_week, last_week, freq="7D")})
weekly = all_weeks.merge(grouped, on="week_start", how="left", validate="one_to_one")
weekly[fill_zero] = weekly[fill_zero].fillna(0).astype("int64")

rolling_values: list[int] = []
revenues = weekly["net_revenue_cents"].astype("int64").tolist()
for index in range(len(revenues)):
    window = revenues[max(0, index - 3) : index + 1]
    average = Decimal(sum(window)) / Decimal(len(window))
    rolling_values.append(round_half_up_int(average))
weekly["rolling_4w_revenue_cents"] = rolling_values`,
      },
    },
    {
      title: '7. 地区 × 渠道透视与商品 Top N',
      text:
        '地区 × 渠道矩阵用 `pivot_table(index="region", columns="channel", values="net_revenue_cents", aggfunc="sum", fill_value=0, margins=True, margins_name="合计")` 生成，缺失组合填 0，行列都带合计。商品排行按 SKU、商品名、品类分组，汇总成交订单、净销量、净收入与净毛利，再按净收入降序、SKU 升序稳定排序取前 N（默认 5）。每个维度表都要能和整体 KPI 对上：品类、周度、地区渠道三张明细表的净收入之和，以及透视表“合计”行的数值，都等于 3,348,705 分。',
      code: {
        lang: 'python',
        title: 'retail_analytics/metrics.py（透视与排行片段）',
        code: `matrix = (
    enriched.pivot_table(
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

top = (
    enriched.groupby(["sku", "product_name", "category"], as_index=False, sort=True)
    .agg(
        sale_orders=("is_sale", lambda values: int(values.sum())),
        net_units=("net_units", "sum"),
        net_revenue_cents=("net_revenue_cents", "sum"),
        net_profit_cents=("net_profit_cents", "sum"),
    )
    .sort_values(["net_revenue_cents", "sku"], ascending=[False, True], kind="mergesort")
    .head(limit)
    .reset_index(drop=True)
)`,
      },
    },
    {
      title: '8. 可复现交付：图表、DuckDB 复算与五项质量门禁',
      text:
        '图表在 import pyplot 前设置 `matplotlib.use("Agg")`，用英文标签（避免缺中文字体显示方块），固定 figsize/dpi 与 PNG 元数据，保存后关闭 figure。把清洗后的明细写成 CSV 与 Parquet，用 DuckDB 的 `read_parquet` 独立复算整体与品类净收入。五项校验——品类/周度/地区渠道净收入守恒、收入恒等式、DuckDB 与 pandas 一致——全部写入 `quality_report.json`，附上输入文件 SHA-256。流水线先写入与输出目录同级的临时目录，只有五项全部通过才原子替换输出目录；任一项失败即抛 `RuntimeError`、CLI 返回退出码 1，上次成功产物保持不变，本次清洗结果与质量报告等诊断写入同级 `<输出目录名>-failed/`（默认 `reports-failed/`），不生成最终报告。',
      code: {
        lang: 'python',
        title: 'retail_analytics/pipeline.py（质量门禁片段）',
        code: `checks = {
    "category_net_revenue_matches_kpi": int(categories["net_revenue_cents"].sum()) == int(kpis["net_revenue_cents"]),
    "weekly_net_revenue_matches_kpi": int(weekly["net_revenue_cents"].sum()) == int(kpis["net_revenue_cents"]),
    "region_channel_net_revenue_matches_kpi": int(regions["net_revenue_cents"].sum()) == int(kpis["net_revenue_cents"]),
    "revenue_identity_holds": int(kpis["paid_revenue_cents"]) - int(kpis["refunded_amount_cents"]) == int(kpis["net_revenue_cents"]),
    "duckdb_matches_pandas": bool(verification["matched"]),
}
quality_report = {
    "cleaning": cleaning.stats,
    "checks": checks,
    "all_passed": all(checks.values()),
    "lineage": {
        "orders_file": orders_path.name,
        "orders_sha256": _sha256(orders_path),
        "products_file": products_path.name,
        "products_sha256": _sha256(products_path),
    },
}
failed = [name for name, passed in checks.items() if not passed]
if failed:
    raise RuntimeError(f"数据校验未通过：{', '.join(failed)}")`,
      },
    },
  ],
  checklist: [
    '原始 CSV 只读，清洗不修改传入的 orders / products；拒绝明细保留原始字段、source_row 与唯一 reason',
    '行数守恒成立：原始 114 = 有效 103 + 拒绝 10 + 重复移除 1；拒绝原因分布与报告一致',
    '同一订单号只保留 updated_at 最新一条，时间相同保留源文件靠后行；有对应单元测试',
    '缺失地区/渠道填“未知”，渠道统一小写；透视表只出现 online / offline / partner / 未知 四列',
    '金额全程整数分聚合；AOV、退款率、净毛利率口径与报告一致，比率为 4 位小数',
    '周度表恰好 10 个连续自然周，滚动均值含当周且不足 4 周按实际周数，使用 Decimal 舍入',
    '五项质量校验全部为 true；DuckDB 读取 Parquet 独立复算整体与品类净收入均与 pandas 一致',
    '连续运行两次 python -m retail_analytics run，关键产物字节一致；python -m pytest -q 全绿',
  ],
  pitfalls: [
    '直接 pd.read_csv 后 dropna：订单号丢前导零、带货币符号的单价变字符串、坏行被静默删除且无法解释金额差异。',
    '连接商品目录时不检查主键唯一、不写 validate="many_to_one"：右表重复导致订单行膨胀，收入虚高。',
    '退款订单只从收入里减掉，却忘记冲减对应商品成本：净毛利率被高估。',
    '先 groupby 周汇总再 rolling(4)：缺失的自然周没有行，滚动窗口跨过空周，趋势被高估。',
    '用浮点金额 round() 或把当前时间写进 JSON/PNG：重复运行产物哈希不同，无法用字节比较验证可复现性。',
    '只让 pandas 自己复算一遍就宣称“已验证”：同一实现重复执行无法发现口径错误，必须换 DuckDB + Parquet 独立路径。',
  ],
  extensions: [
    '增加按月的退款率与品类结构分析，并补充对应的守恒校验与 pytest 用例',
    '用 Polars 重写指标聚合，对比结果、耗时与代码可读性',
    '把流水线接入调度器或 CI，按日期归档报告目录并保留输入文件 SHA-256',
    '读取 SQLite 中的订单表作为第二数据源，用 DuckDB 的 sqlite 扩展或 pandas 统一到同一套清洗接口',
  ],
}
