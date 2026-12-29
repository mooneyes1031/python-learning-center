import type { CourseModule, Lesson } from '@/types/content'
import { basicsLessons } from './courses/basics'
import { functionsLessons } from './courses/functions'
import { oopLessons } from './courses/oop'
import { dataLessons } from './courses/data'
import { asyncLessons } from './courses/async'
import { testingLessons } from './courses/testing'
import { webLessons } from './courses/web'
import { analyticsLessons } from './courses/analytics'
import { sqlLessons } from './courses/sql'
import { workflowLessons } from './courses/workflow'

function byOrder(lessons: readonly Lesson[]): Lesson[] {
  return [...lessons].sort((left, right) => left.order - right.order)
}

export const courseModules: CourseModule[] = [
  {
    id: 'basics',
    order: 1,
    label: 'MODULE 01 · 基础',
    title: 'Python 基础：对象、文本与容器',
    description: '先建立“一切皆对象”的心智模型：变量绑定、可变与不可变、字符串格式化，以及列表、元组、字典和集合的取舍。',
    accent: '#2b649b',
    lessons: byOrder(basicsLessons),
  },
  {
    id: 'functions',
    order: 2,
    label: 'MODULE 02 · 函数',
    title: '函数、作用域与迭代器',
    description: '把函数当作可组合的对象：参数设计、闭包与 late binding、装饰器与上下文管理器，再到生成器与迭代协议。',
    accent: '#256b62',
    lessons: byOrder(functionsLessons),
  },
  {
    id: 'oop',
    order: 3,
    label: 'MODULE 03 · 面向对象',
    title: '类、协议与组合',
    description: '用类守住不变量，用魔术方法和协议融入语言，再用继承、组合与 Protocol 管理变化。',
    accent: '#4c6b9b',
    lessons: byOrder(oopLessons),
  },
  {
    id: 'data',
    order: 4,
    label: 'MODULE 04 · 数据',
    title: '异常、文件与数据持久化',
    description: '把失败当作流程的一部分：异常边界、文件的编码与原子写入、关系型数据访问、事务与迁移。',
    accent: '#775a22',
    lessons: byOrder(dataLessons),
  },
  {
    id: 'async',
    order: 5,
    label: 'MODULE 05 · 并发',
    title: '并发、异步与 GIL',
    description: '分清 CPU 密集与 I/O 密集：GIL、多线程、多进程、asyncio 事件循环、任务取消与背压。',
    accent: '#3c6e8f',
    lessons: byOrder(asyncLessons),
  },
  {
    id: 'testing',
    order: 6,
    label: 'MODULE 06 · 测试',
    title: '测试、替身与质量策略',
    description: '用 pytest 写出能长期维护的测试：聚焦行为的断言、fixture 生命周期、边界替身与测试分层。',
    accent: '#286c49',
    lessons: byOrder(testingLessons),
  },
  {
    id: 'web',
    order: 7,
    label: 'MODULE 07 · Web 与服务',
    title: '类型边界、FastAPI 与请求生命周期',
    description: '把类型注解和运行时校验放在正确位置，用 FastAPI 设计清晰契约、幂等写入、依赖注入与后台任务。',
    accent: '#2b649b',
    lessons: byOrder(webLessons),
  },
  {
    id: 'analytics',
    order: 8,
    label: 'MODULE 08 · 数据分析',
    title: '数据分析：从脏数据到可复现结论',
    description: '用 pandas 清洗脏订单、按统一口径聚合指标、补齐时间序列，再用 matplotlib、Parquet 与 DuckDB 交叉复算，把分析做成可复现的交付物。',
    accent: '#8c4a22',
    lessons: byOrder(analyticsLessons),
  },
  {
    id: 'sql',
    order: 9,
    label: 'MODULE 09 · SQL 与数据建模',
    title: 'SQL 与数据建模：窗口、索引、ORM 与迁移',
    description: '从窗口函数与 CTE、关系建模与索引，到 SQLAlchemy 2.0 会话事务和 PostgreSQL + Alembic 线上迁移，补齐后端与数据岗位绕不开的数据库能力。',
    accent: '#3f5f8a',
    lessons: byOrder(sqlLessons),
  },
  {
    id: 'workflow',
    order: 10,
    label: 'MODULE 10 · 工程协作',
    title: '工程协作：CLI、Git、依赖与 CI',
    description: '把代码放进真实团队流程：命令行与环境变量、Git 提交与回滚、虚拟环境与依赖锁定、持续集成与协作安全边界。',
    accent: '#5b6b3f',
    lessons: byOrder(workflowLessons),
  },
]

export const allLessons: Lesson[] = courseModules.flatMap((module) => module.lessons)

export const totalLessonMinutes = allLessons.reduce((sum, lesson) => sum + lesson.minutes, 0)

export function findLesson(slug: string): Lesson | undefined {
  return allLessons.find((lesson) => lesson.slug === slug)
}

export function findModule(id: string): CourseModule | undefined {
  return courseModules.find((module) => module.id === id)
}

export function lessonNeighbors(slug: string): { previous: Lesson | null; next: Lesson | null } {
  const index = allLessons.findIndex((lesson) => lesson.slug === slug)
  if (index < 0) return { previous: null, next: null }
  return {
    previous: allLessons[index - 1] ?? null,
    next: allLessons[index + 1] ?? null,
  }
}
