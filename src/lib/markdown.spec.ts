import { describe, expect, it } from 'vitest'
import { escapeHtml, inlineMarkdown } from './markdown'

describe('escapeHtml', () => {
  it('escapes all HTML-sensitive characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    )
  })
})

describe('inlineMarkdown', () => {
  it('renders bold and inline code', () => {
    expect(inlineMarkdown('**关键**：用 `is None` 判断缺失')).toBe(
      '<strong>关键</strong>：用 <code>is None</code> 判断缺失',
    )
  })

  it('escapes raw HTML before formatting', () => {
    const result = inlineMarkdown('<img src=x onerror=alert(1)> **安全**')
    expect(result).not.toContain('<img')
    expect(result).toContain('&lt;img')
    expect(result).toContain('<strong>安全</strong>')
  })
})
