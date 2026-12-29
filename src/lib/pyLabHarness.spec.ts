import { describe, expect, it } from 'vitest'
import { PY_LAB_HARNESS, formatLabValue } from './pyLabHarness'

describe('formatLabValue', () => {
  it('renders strings as-is and blanks for missing values', () => {
    expect(formatLabValue('hello')).toBe('hello')
    expect(formatLabValue(undefined)).toBe('')
    expect(formatLabValue(null)).toBe('')
  })

  it('stringifies primitives and falls back when coercion throws', () => {
    expect(formatLabValue(42)).toBe('42')
    expect(formatLabValue(true)).toBe('true')
    expect(
      formatLabValue({
        toString() {
          throw new Error('boom')
        },
      }),
    ).toBe('[object Object]')
  })
})

describe('PY_LAB_HARNESS', () => {
  it('defines the assertion helpers used by the Python test protocol', () => {
    for (const helper of [
      'def assert_eq(',
      'def assert_close(',
      'def assert_true(',
      'def assert_in(',
      'def assert_raises(',
    ]) {
      expect(PY_LAB_HARNESS).toContain(helper)
    }
  })

  it('guards against input(), isolates test namespaces and reports JSON', () => {
    expect(PY_LAB_HARNESS).toContain('def _no_input(')
    expect(PY_LAB_HARNESS).toContain('练习场不支持 input()')
    expect(PY_LAB_HARNESS).toContain('namespace = dict(user_ns)')
    expect(PY_LAB_HARNESS).toContain('没有找到 ')
    expect(PY_LAB_HARNESS).toContain("json.dumps(_run(), ensure_ascii=False)")
    expect(PY_LAB_HARNESS).toContain("compile(code, '<你的代码>', 'exec')")
  })
})
