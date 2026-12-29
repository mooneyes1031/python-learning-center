import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatMinutes } from './format'

describe('formatMinutes', () => {
  it('formats minutes below an hour', () => {
    expect(formatMinutes(0)).toBe('0 分钟')
    expect(formatMinutes(45)).toBe('45 分钟')
    expect(formatMinutes(59)).toBe('59 分钟')
  })

  it('formats whole and mixed hours', () => {
    expect(formatMinutes(60)).toBe('1 小时')
    expect(formatMinutes(120)).toBe('2 小时')
    expect(formatMinutes(135)).toBe('2 小时 15 分钟')
  })
})

describe('date formatting', () => {
  it('returns a dash for empty or invalid values', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('')).toBe('—')
    expect(formatDate('not-a-date')).toBe('—')
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('not-a-date')).toBe('—')
  })

  it('formats valid ISO timestamps', () => {
    expect(formatDate('2026-12-01T00:00:00.000Z')).toMatch(/^2026\/(12\/)?0?1/)
    expect(formatDateTime('2026-12-01T00:00:00.000Z')).toMatch(/\d{2}:\d{2}/)
  })
})
