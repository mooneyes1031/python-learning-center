# RetailPulse · 零售经营分析（本地 Python 项目）

配套「Python 学习中心 · 数据分析」模块的可运行项目。它不依赖浏览器里的 Pyodide，而是直接在你本机的 Python 环境里读取两份 CSV、清洗脏数据、计算经营指标、生成图表，并用 DuckDB 独立复算校验，最后产出一份中文 Markdown 报告。

> 所有订单、商品与金额均为固定随机种子生成的教学数据，不代表任何真实业务。

## 你会得到什么

- 一条可重复执行的流水线：**读取 → 清洗 → 指标 → 图表 → DuckDB/Parquet 复算 → 质量报告 → Markdown 报告**
- 固定的指标口径：`paid` 计入收入与毛利，`refunded` 按原成交金额与成本冲减，`cancelled` 不产生收入；净收入 = 已支付金额 − 已退款金额
- 金额全程使用整数“分”存储与聚合，比率用 Decimal 并显式 `ROUND_HALF_UP` 保留 4 位小数
- 坏数据不拖垮整批：拒绝行保留源文件行号与第一个拒绝原因，写入 `rejected_orders.csv`
- 自动质量门禁与原子发布：品类、周度、地区渠道三个维度的净收入守恒，收入恒等式成立，DuckDB 与 pandas 结果一致；五项全部通过才整体发布 `reports/`，任一项失败即抛错并返回非零退出码，上次成功产物保持不变，本次诊断写入 `reports-failed/`

## 环境要求

- Python 3.11 及以上（开发环境为 Python 3.14）
- 依赖见 `requirements.txt`：pandas、numpy、matplotlib、duckdb、pytest，均声明最低版本；Parquet 由 DuckDB 的 `COPY ... (FORMAT parquet)` 原生导出，无需 pyarrow
- 需要固定版本复现教学环境时使用 `requirements-lock.txt`（当前锁定版本要求 Python 3.12+，在 Python 3.11 上请用 `requirements.txt` 让 pip 解析兼容版本）

## 快速开始

在 `local-projects/retail-analytics/` 目录下执行：

```powershell
# 1. 创建并激活虚拟环境（Windows PowerShell）
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. 安装依赖
python -m pip install -r requirements.txt

# 3. 运行完整流水线，产物写入 reports/
python -m retail_analytics run

# 4. 运行测试
python -m pytest -q
```

macOS / Linux 只需把激活命令换成 `source .venv/bin/activate`。

也可以指定输入输出目录和 Top N：

```powershell
python -m retail_analytics run --data-dir data --out-dir reports --top-n 5
```

## 样例数据

`data/` 中已经提交了固定随机种子（`20260315`）生成的样例数据；需要重建时运行：

```powershell
python scripts/generate_sample_data.py
```

- `data/products.csv`：13 个商品，包含 `sku`、`product_name`、`category`、`unit_cost`、`list_price`
- `data/orders.csv`：114 行原始订单，故意混入大小写/空白、斜杠日期、千分位金额、重复订单、缺失地区或渠道，以及 10 行非法数据

清洗口径：

- 订单号必须形如 `ORD-00001`；SKU 必须存在于商品目录；数量为正整数；单价是最多两位小数的非负十进制数
- 日期只接受 `YYYY-MM-DD` 与 `YYYY/MM/DD`；`updated_at` 只接受 `YYYY-MM-DDTHH:MM:SS`
- 状态别名 `refund → refunded`、`canceled → cancelled`，大小写不敏感
- 渠道去除首尾空白并转小写；缺失地区或渠道填充为“未知”，不丢弃订单
- 同一订单号保留 `updated_at` 最新的一条；时间相同保留源文件中靠后的一行
- 拒绝行只记录第一个拒绝原因，并保留 CSV 源文件行号 `source_row`（表头为第 1 行）

## 产物清单

运行 `python -m retail_analytics run` 后，`reports/` 下会生成（该目录已被 `.gitignore` 忽略）：

| 文件 | 说明 |
| --- | --- |
| `report.md` | 中文分析报告：核心结论、口径、KPI、品类、周度、地区 × 渠道、Top 商品、数据质量与复算结果 |
| `kpi_summary.json` | 整体经营 KPI（金额为整数分，比率为 4 位小数） |
| `quality_report.json` | 清洗统计、输入文件 SHA-256 指纹与 5 项校验结果 |
| `duckdb_verification.json` | DuckDB 读取 Parquet 独立复算的整体与品类净收入 |
| `clean_orders.csv` / `clean_orders.parquet` | 清洗后的 103 笔有效订单 |
| `rejected_orders.csv` | 10 行被拒绝的原始行、源行号与原因 |
| `weekly_trend.csv` | 10 个自然周的净收入、订单计数与 4 周滚动均值 |
| `category_performance.csv` | 品类表现与净利率 |
| `region_channel.csv` | 地区 × 渠道明细 |
| `top_products.csv` | 商品净收入排行（默认 Top 5） |
| `figures/weekly_revenue.png` | 周度净收入与 4 周滚动均值折线图 |
| `figures/category_revenue.png` | 品类净收入柱状图 |

图表使用英文标签，避免在缺少中文字体的机器上显示方块；中文结论统一写在 `report.md`。

流水线采用原子发布：先在同一父目录下的临时目录完成全部计算与五项质量校验，全部通过后才整体替换 `reports/`（旧目录作为备份在其后清理，失败则恢复）。如果质量门禁失败，上一次成功生成的 `reports/` 会原样保留；本次清洗结果、图表与 `quality_report.json` 等诊断产物写入同级的 `reports-failed/`（已加入 `.gitignore`），CLI 在 stderr 中给出该路径并返回退出码 1。下一次成功运行会清理上次留下的 `reports-failed/`。

## 代码结构

```text
retail-analytics/
├── data/                          # 样例数据（products.csv / orders.csv）
├── retail_analytics/
│   ├── cleaning.py                # 读取、解析、拒绝原因、去重、缺失填充
│   ├── metrics.py                 # 连接、KPI、品类、周度滚动、透视表、Top 商品
│   ├── charts.py                  # matplotlib Agg 后端，输出可复现 PNG
│   ├── duckdb_check.py            # 导出 Parquet 并用 DuckDB SQL 独立复算
│   ├── report.py                  # 渲染中文 Markdown 报告
│   ├── pipeline.py                # 串起全流程并执行 5 项质量校验
│   └── cli.py                     # python -m retail_analytics run
├── scripts/generate_sample_data.py
├── tests/                         # pytest：清洗、指标、报告、流水线与 CLI
├── pyproject.toml                 # pytest 配置（pythonpath = ["."]）
├── requirements.txt               # 依赖最低版本
└── requirements-lock.txt          # 固定教学验证环境版本（Python 3.12+）
```

## 口径定义

| 指标 | 定义 |
| --- | --- |
| 成交额（gross revenue） | 已支付订单金额 + 已退款订单的原成交金额 |
| 退款冲减 | 已退款订单的原成交金额（同时冲减对应商品成本） |
| 净收入 | 已支付金额 − 已退款金额 |
| 净毛利 | 净收入 − 对应商品成本；已取消订单不参与 |
| 客单价 AOV | 成交额 ÷ 成交订单数（`paid` + `refunded`），四舍五入到分 |
| 退款率 | 已退款金额 ÷ 成交额 |
| 净毛利率 | 净毛利 ÷ 净收入 |
| 自然周 | 周一至周日；按周补齐空周 |
| 4 周滚动均值 | 截至当周（含）最近 4 个自然周净收入的算术平均，不足 4 周按实际周数 |

## 测试

```powershell
python -m pytest -q
```

测试覆盖：价格/数量/日期/updated_at 严格解析、坏行拒绝原因与源行号、重复订单按 `updated_at` 与源行号去重、缺失维度填充与渠道小写化、KPI 定义、品类/周度/地区渠道净收入守恒、空周补齐与滚动均值、Decimal 比率舍入与百分比展示、Top 商品排序稳定性、报告格式化与趋势结论、流水线端到端、重复运行产物字节一致、质量门禁失败（保留上次成功产物、诊断隔离到 `reports-failed/`、成功后清理）、CLI 返回码与错误提示。

## 可以继续尝试

1. 把样例数据复制一份，手动改坏几行（如负数单价、未知 SKU），观察 `rejected_orders.csv` 与 `quality_report.json` 的变化。
2. 新增“按商品看月度退款率”指标，并为它补一条守恒校验和 pytest 用例。
3. 把 `pipeline.run_pipeline` 接入调度器（如 GitHub Actions 或 Windows 任务计划程序），每次运行保存带日期的报告目录。
4. 用 Polars 重写 `metrics.py` 的聚合部分，对比与 pandas 的结果、耗时和可读性。
