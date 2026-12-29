import { describe, expect, it } from 'vitest'
import { highlightParts, searchItems, searchItemsDetailed } from './search'
import type { SearchItem } from '@/types/content'

const items: SearchItem[] = [
  {
    type: 'lesson',
    title: '迭代器与生成器',
    subtitle: '函数、作用域与迭代器 · 13 分钟',
    href: '/learn/python-iterators-generators',
    keywords: 'yield 生成器 惰性求值 迭代协议',
  },
  {
    type: 'practice',
    title: 'Python 练习：合并购物车',
    subtitle: 'PACK 01 对象、文本与容器 · 变量、对象与类型 · 入门 · 8 分钟',
    href: '/practice?task=merge-carts',
    keywords: 'merge_carts 合并购物车 数量累加',
  },
  {
    type: 'topic',
    title: '工程专题：数据完整性与事务',
    subtitle: '数据 · 30 分钟 · 5 个分节',
    href: '/topics/python-data-integrity',
    keywords: '事务 幂等 迁移 约束',
  },
  {
    type: 'cheatsheet',
    title: '生成器函数与 yield',
    subtitle: '容器与迭代 · def items(): yield item',
    href: '/cheatsheet?q=生成器',
    keywords: 'generator 生成器 速查表',
  },
]

describe('searchItems', () => {
  it('returns nothing for empty or whitespace queries', () => {
    expect(searchItems(items, '')).toEqual([])
    expect(searchItems(items, '   ')).toEqual([])
  })

  it('matches title, subtitle and keywords', () => {
    expect(searchItems(items, '迭代器').map((item) => item.href)).toContain(
      '/learn/python-iterators-generators',
    )
    expect(searchItems(items, '数量累加').map((item) => item.href)).toEqual([
      '/practice?task=merge-carts',
    ])
    expect(searchItems(items, '事务').map((item) => item.href)).toContain(
      '/topics/python-data-integrity',
    )
  })

  it('requires every term to match and is case-insensitive', () => {
    expect(searchItems(items, '生成器 YIELD').map((item) => item.href)).toEqual([
      '/cheatsheet?q=生成器',
      '/learn/python-iterators-generators',
    ])
    expect(searchItems(items, '生成器 不存在的词')).toEqual([])
    expect(searchItems(items, 'MERGE_CARTS').map((item) => item.href)).toEqual([
      '/practice?task=merge-carts',
    ])
  })

  it('ranks title matches first and respects the result limit', () => {
    const results = searchItems(items, '生成器')
    expect(results.map((item) => item.title).slice(0, 2)).toEqual([
      '生成器函数与 yield',
      '迭代器与生成器',
    ])
    expect(searchItems(items, '迭代器')[0]?.title).toBe('迭代器与生成器')
    expect(searchItems(items, '生成器', 1)).toHaveLength(1)
  })
})

describe('full-text search', () => {
  const bodyItems: SearchItem[] = [
    {
      type: 'lesson',
      title: '事务与隔离级别',
      subtitle: '异常、文件与数据 · 13 分钟',
      href: '/learn/python-sql-sqlite',
      keywords: 'sqlite3 事务 BEGIN IMMEDIATE',
      body: 'SQLite 默认在第一条写语句前自动开启事务。要自己控制边界，可以把 isolation_level 设为 None，再显式执行 BEGIN IMMEDIATE，失败时 rollback。',
    },
    {
      type: 'lesson',
      title: '背压与限流',
      subtitle: '并发、异步与 GIL · 13 分钟',
      href: '/learn/python-async-patterns',
      keywords: 'asyncio Semaphore 背压',
      body: '当消费者处理速度跟不上生产者时，有界队列会很快填满，这就是背压信号。'.repeat(4),
    },
  ]

  it('matches lesson body text that is absent from metadata', () => {
    expect(bodyItems[0]?.keywords).not.toContain('isolation_level')
    expect(searchItems(bodyItems, 'isolation_level').map((item) => item.href)).toEqual([
      '/learn/python-sql-sqlite',
    ])
  })

  it('returns a bounded snippet around the first body match', () => {
    const [result] = searchItemsDetailed(bodyItems, '背压信号')
    expect(result?.item.href).toBe('/learn/python-async-patterns')
    expect(result?.snippet).toContain('背压信号')
    expect(result?.snippet.length).toBeLessThanOrEqual(100)
    expect(result?.snippet.endsWith('…')).toBe(true)
  })

  it('falls back to keywords when the body has no match', () => {
    const [result] = searchItemsDetailed(items, '数量累加')
    expect(result?.item.href).toBe('/practice?task=merge-carts')
    expect(result?.snippet).toContain('数量累加')
  })
})

describe('highlightParts', () => {
  it('marks repeated matches without losing text', () => {
    const parts = highlightParts('生成器生成器 yield', '生成器')
    expect(parts.map((part) => part.text).join('')).toBe('生成器生成器 yield')
    expect(parts.filter((part) => part.match).map((part) => part.text)).toEqual([
      '生成器',
      '生成器',
    ])
  })

  it('is case-insensitive and supports multiple terms', () => {
    const parts = highlightParts('asyncio.TaskGroup 与 asyncio.timeout', 'taskgroup ASYNCIO')
    expect(parts.filter((part) => part.match).map((part) => part.text)).toEqual([
      'asyncio',
      'TaskGroup',
      'asyncio',
    ])
  })

  it('treats regular expression characters as literal text', () => {
    const parts = highlightParts('a = [*xs] 与 x**2', '[*xs] x**2')
    expect(parts.filter((part) => part.match).map((part) => part.text)).toEqual(['[*xs]', 'x**2'])
  })
})
