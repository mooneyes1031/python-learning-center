import type { PyLabPack, PyLabTask } from '@/types/content'
import { pack01Basics } from './pyLabs/pack01Basics'
import { pack02Functions } from './pyLabs/pack02Functions'
import { pack03Oop } from './pyLabs/pack03Oop'
import { pack04Data } from './pyLabs/pack04Data'
import { pack05Async } from './pyLabs/pack05Async'
import { pack06Testing } from './pyLabs/pack06Testing'
import { pack07Web } from './pyLabs/pack07Web'
import { pack08Analytics } from './pyLabs/pack08Analytics'
import { pack09Workflow } from './pyLabs/pack09Workflow'

export const pyLabPacks: PyLabPack[] = [
  {
    id: 'basics-core',
    label: 'PACK 01',
    title: '对象、文本与容器',
    description:
      '从类型判断、字符串清洗到切片分页与字典合并，把 Python 基础课里的“一切皆对象”写成能通过测试的小函数。',
    accent: '#2b649b',
    lessonSlugs: [
      'python-values-types',
      'python-strings-formatting',
      'python-lists-tuples',
      'python-dicts-sets',
    ],
  },
  {
    id: 'functions-flow',
    label: 'PACK 02',
    title: '流程、函数与迭代器',
    description:
      '把筛选排序、闭包校验、生成器累计平均和命令行参数解析串起来，练熟流程控制与函数式组合。',
    accent: '#256b62',
    lessonSlugs: [
      'python-control-flow',
      'python-functions-closures',
      'python-iterators-generators',
      'python-modules-env',
    ],
  },
  {
    id: 'oop-protocols',
    label: 'PACK 03',
    title: '类、协议与适配器',
    description:
      '用不变量守住账户余额，用魔术方法实现 Money 值对象，再用组合与适配器把缓存和旧支付网关关进边界。',
    accent: '#4c6b9b',
    lessonSlugs: [
      'python-classes-dataclasses',
      'python-dunder-protocols',
      'python-inheritance-composition',
    ],
  },
  {
    id: 'data-persistence',
    label: 'PACK 04',
    title: '文件、事务与数据管道',
    description:
      '拦住路径穿越、用 sqlite3 事务完成原子转账、用 Decimal 清洗聚合销售流水，覆盖真实的数据处理链路。',
    accent: '#775a22',
    lessonSlugs: ['python-files-paths', 'python-sql-sqlite', 'python-data-pipeline'],
  },
  {
    id: 'concurrency-async',
    label: 'PACK 05',
    title: '并发、异步与限流',
    description:
      '用纯逻辑模拟并发核心：轮询分配任务、估算槽位排期、计算指数退避，再用滑动窗口做限流决策。',
    accent: '#3c6e8f',
    lessonSlugs: [
      'python-threads-processes',
      'python-asyncio-basics',
      'python-async-patterns',
    ],
  },
  {
    id: 'testing-quality',
    label: 'PACK 06',
    title: '测试、替身与二分定位',
    description:
      '用严格金额解析练边界用例，写一个可控的时间替身，再用二分查找定位第一个失败版本。',
    accent: '#286c49',
    lessonSlugs: [
      'python-pytest-fixtures',
      'python-mocking-boundaries',
      'python-test-strategy',
    ],
  },
  {
    id: 'web-service',
    label: 'PACK 07',
    title: 'Web 校验、幂等与分页',
    description:
      '在接口边界做运行时注册校验，用幂等键避免重复创建，再把 URL 查询串解析成干净的分页依赖。',
    accent: '#7a4d8f',
    lessonSlugs: [
      'python-typing-validation',
      'python-fastapi-contracts',
      'python-dependency-injection',
    ],
  },
  {
    id: 'data-analytics',
    label: 'PACK 08',
    title: '数据分析：清洗、指标与复算',
    description:
      '浏览器里没有 pandas，但数据模型相通：用纯 Python 模拟 DataFrame 筛选、缺失值策略、订单清洗、连接键审计、整数分 KPI、补齐月份网格与滚动均值、置信区间、窗口函数与五项质量门禁。',
    accent: '#8c4a22',
    lessonSlugs: [
      'python-pandas-model',
      'python-data-cleaning',
      'python-groupby-merge',
      'python-time-series',
      'python-analytics-delivery',
      'python-missing-values-dtypes',
      'python-merge-validation',
      'python-timezone-comparisons',
      'python-experiments-stats',
    ],
  },
  {
    id: 'sql-workflow',
    label: 'PACK 09',
    title: 'SQL、迁移与工程协作',
    description:
      '把数据库与团队交付基本功写成可验证函数：窗口函数取每组最新记录与逐笔累计余额、复合索引列顺序与 EXPLAIN QUERY PLAN 验证、条件更新防超扣、Alembic 迁移链校验、环境变量配置、argparse 部署命令解析、约定式提交与语义化版本、版本约束选择、CI 合并门禁。',
    accent: '#3f5f8a',
    lessonSlugs: [
      'python-sql-window-cte',
      'python-sql-modeling-indexes',
      'python-sqlalchemy-orm',
      'python-postgres-alembic',
      'python-cli-env',
      'python-git-workflow',
      'python-venv-deps',
      'python-ci-collab',
    ],
  },
]

export const pyLabTasks: PyLabTask[] = [
  ...pack01Basics,
  ...pack02Functions,
  ...pack03Oop,
  ...pack04Data,
  ...pack05Async,
  ...pack06Testing,
  ...pack07Web,
  ...pack08Analytics,
  ...pack09Workflow,
]

export function findPyLabTask(id: string): PyLabTask | undefined {
  return pyLabTasks.find((task) => task.id === id)
}

export function findPyLabPack(id: string): PyLabPack | undefined {
  return pyLabPacks.find((pack) => pack.id === id)
}

export function tasksForPack(packId: string): PyLabTask[] {
  return pyLabTasks.filter((task) => task.packId === packId)
}

export function tasksForLesson(lessonSlug: string): PyLabTask[] {
  return pyLabTasks.filter((task) => task.lessonSlug === lessonSlug)
}
