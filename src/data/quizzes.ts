import type { QuizQuestion, QuizSet } from '@/types/content'
import { basicsQuizQuestions } from './quizzes/basics'
import { functionsQuizQuestions } from './quizzes/functions'
import { oopQuizQuestions } from './quizzes/oop'
import { dataQuizQuestions } from './quizzes/data'
import { asyncQuizQuestions } from './quizzes/async'
import { testingQuizQuestions } from './quizzes/testing'
import { webQuizQuestions } from './quizzes/web'
import { analyticsQuizQuestions } from './quizzes/analytics'
import { sqlQuizQuestions } from './quizzes/sql'
import { workflowQuizQuestions } from './quizzes/workflow'

export const quizQuestions: QuizQuestion[] = [
  ...basicsQuizQuestions,
  ...functionsQuizQuestions,
  ...oopQuizQuestions,
  ...dataQuizQuestions,
  ...asyncQuizQuestions,
  ...testingQuizQuestions,
  ...webQuizQuestions,
  ...analyticsQuizQuestions,
  ...sqlQuizQuestions,
  ...workflowQuizQuestions,
]

export const quizSets: QuizSet[] = [
  {
    id: 'basics',
    title: 'Python 基础',
    description: '对象绑定与拷贝、bool 与 int、浮点精度、f-string、排序与 Counter。',
    moduleIds: ['basics'],
    count: 8,
    level: '入门',
    accent: '#2b649b',
  },
  {
    id: 'functions',
    title: '函数与迭代器',
    description: '默认参数、闭包 late binding、生成器耗尽、作用域、参数打包与推导式。',
    moduleIds: ['functions'],
    count: 8,
    level: '进阶',
    accent: '#256b62',
  },
  {
    id: 'oop',
    title: '类、协议与组合',
    description: 'dataclass 默认方法、可变默认值、__hash__、上下文管理器、MRO 与类属性。',
    moduleIds: ['oop'],
    count: 8,
    level: '进阶',
    accent: '#4c6b9b',
  },
  {
    id: 'data',
    title: '异常、文件与数据',
    description: '编码边界、with open、原子写入、参数化 SQL、sqlite3 事务与 Decimal。',
    moduleIds: ['data'],
    count: 8,
    level: '进阶',
    accent: '#775a22',
  },
  {
    id: 'async',
    title: '并发与异步',
    description: 'GIL 与线程/进程选型、协程调度、TaskGroup、指数退避、信号量与背压。',
    moduleIds: ['async'],
    count: 8,
    level: '进阶',
    accent: '#3c6e8f',
  },
  {
    id: 'testing',
    title: '测试与质量',
    description: 'pytest.raises、fixture 作用域与清理、参数化、时间替身、测试金字塔与属性测试。',
    moduleIds: ['testing'],
    count: 8,
    level: '进阶',
    accent: '#286c49',
  },
  {
    id: 'web',
    title: 'Web 与服务',
    description: '类型注解与运行时校验、Pydantic 严格边界、FastAPI 状态码、幂等、依赖缓存与后台任务。',
    moduleIds: ['web'],
    count: 8,
    level: '实战',
    accent: '#7a4d8f',
  },
  {
    id: 'analytics',
    title: '数据分析与可复现交付',
    description:
      'pandas 数据模型、Copy-on-Write、脏数据清洗、缺失值与 dtype、merge 基数与连接审计、指标口径、自然周与月份网格、环比同比、Parquet + DuckDB 复算、统计学与 A/B 实验决策、质量门禁。',
    moduleIds: ['analytics'],
    count: 16,
    level: '实战',
    accent: '#8c4a22',
  },
  {
    id: 'sql',
    title: 'SQL、建模与迁移',
    description: '窗口函数、递归 CTE 与日期补齐、复合索引与最左前缀、EXPLAIN QUERY PLAN 覆盖索引、唯一约束与幂等写入、SQLAlchemy 2.0 会话与事务、并发条件更新、PostgreSQL 在线 DDL 与 Alembic 迁移。',
    moduleIds: ['sql'],
    count: 12,
    level: '实战',
    accent: '#3f5f8a',
  },
  {
    id: 'workflow',
    title: '工程协作与 CI',
    description: 'argparse 参数与退出码、环境变量与密钥、结构化日志与敏感信息、Git 原子提交/安全回滚/cherry-pick、虚拟环境、依赖锁定与漏洞审计、CI 矩阵缓存与 Fork PR 安全。',
    moduleIds: ['workflow'],
    count: 12,
    level: '实战',
    accent: '#5b6b3f',
  },
  {
    id: 'mixed',
    title: '综合挑战',
    description: '从 10 个模块共 96 道题中按模块均衡抽取 30 道，把语法、数据、并发、测试、Web、数据分析、SQL 与工程协作串起来考。',
    moduleIds: [
      'basics',
      'functions',
      'oop',
      'data',
      'async',
      'testing',
      'web',
      'analytics',
      'sql',
      'workflow',
    ],
    count: 30,
    level: '实战',
    accent: '#181410',
  },
]

export function findQuizSet(id: string): QuizSet | undefined {
  return quizSets.find((set) => set.id === id)
}
