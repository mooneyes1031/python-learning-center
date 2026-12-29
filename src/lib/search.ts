import type { SearchItem } from '@/types/content'

export interface SearchResult {
  item: SearchItem
  score: number
  snippet: string
}

export interface HighlightPart {
  text: string
  match: boolean
}

const SNIPPET_MAX_LENGTH = 96
const SNIPPET_LEAD = 32

function tokenize(query: string): string[] {
  return [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))]
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function normalizeSnippetText(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replaceAll('**', '')
    .replaceAll('`', '')
    .trim()
}

/** 截取第一个命中词附近的上下文，供搜索结果显示。 */
function buildSnippet(text: string | undefined, terms: readonly string[]): string {
  if (!text) return ''
  const normalized = normalizeSnippetText(text)
  if (!normalized) return ''
  const lower = normalized.toLowerCase()

  let hitIndex = -1
  let hitLength = 0
  for (const term of terms) {
    const index = lower.indexOf(term)
    if (index >= 0 && (hitIndex < 0 || index < hitIndex)) {
      hitIndex = index
      hitLength = term.length
    }
  }
  if (hitIndex < 0) return ''

  let start = Math.max(0, hitIndex - SNIPPET_LEAD)
  if (start > 0) {
    const lead = normalized.slice(start, hitIndex)
    const boundary = Math.max(
      lead.lastIndexOf('。'),
      lead.lastIndexOf('；'),
      lead.lastIndexOf('！'),
      lead.lastIndexOf('？'),
    )
    if (boundary >= 0) start += boundary + 1
  }
  let end = Math.min(normalized.length, start + SNIPPET_MAX_LENGTH)
  if (end < hitIndex + hitLength) end = Math.min(normalized.length, hitIndex + hitLength)

  const body = normalized.slice(start, end).trim()
  return `${start > 0 ? '…' : ''}${body}${end < normalized.length ? '…' : ''}`
}

function resultFor(item: SearchItem, terms: readonly string[]): SearchResult | null {
  const title = item.title.toLowerCase()
  const subtitle = item.subtitle.toLowerCase()
  const keywords = item.keywords.toLowerCase()
  const body = item.body?.toLowerCase() ?? ''
  const haystack = `${title} ${subtitle} ${keywords} ${body}`
  if (!terms.every((term) => haystack.includes(term))) return null

  let score = 0
  for (const term of terms) {
    if (title === term) score += 24
    else if (title.startsWith(term)) score += 12
    else if (title.includes(term)) score += 8
    if (keywords.includes(term)) score += 4
    if (subtitle.includes(term)) score += 2
    if (body.includes(term)) score += 3
  }
  if (item.type === 'lesson') score += 2
  if (item.type === 'topic') score += 1

  const snippet =
    buildSnippet(item.body, terms) ||
    buildSnippet(item.keywords, terms) ||
    buildSnippet(item.subtitle, terms)

  return { item, score, snippet }
}

export function searchItemsDetailed(
  items: readonly SearchItem[],
  query: string,
  limit = 10,
): SearchResult[] {
  const terms = tokenize(query)
  if (terms.length === 0) return []

  return items
    .map((item) => resultFor(item, terms))
    .filter((result): result is SearchResult => result !== null)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
}

export function searchItems(items: readonly SearchItem[], query: string, limit = 10): SearchItem[] {
  return searchItemsDetailed(items, query, limit).map((result) => result.item)
}

/** 把命中的关键词切成普通文本和需要高亮的部分，交给模板安全渲染。 */
export function highlightParts(text: string, query: string): HighlightPart[] {
  if (!text) return []
  const terms = tokenize(query).sort((left, right) => right.length - left.length)
  if (terms.length === 0) return [{ text, match: false }]

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi')
  const termSet = new Set(terms)
  return text
    .split(pattern)
    .filter((part) => part.length > 0)
    .map((part) => ({ text: part, match: termSet.has(part.toLowerCase()) }))
}
