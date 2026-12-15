import { describe, expect, it } from 'vitest'
import { jsonDepth, parseJsonOr, safeJsonParse } from './safeJson'

describe('safeJsonParse', () => {
  it('parses ordinary JSON', () => {
    expect(safeJsonParse('{"a":[1,2,{"b":"c"}]}')).toEqual({ ok: true, value: { a: [1, 2, { b: 'c' }] } })
  })
  it('rejects __proto__, constructor and prototype keys at any depth', () => {
    for (const t of ['{"__proto__":{"admin":true}}', '{"a":{"constructor":{"x":1}}}', '[{"prototype":1}]']) {
      const r = safeJsonParse(t)
      expect(r.ok).toBe(false)
    }
    expect(({} as Record<string, unknown>).admin).toBeUndefined()
  })
  it('allows those words as ordinary string values', () => {
    expect(safeJsonParse('{"text":"__proto__ constructor"}').ok).toBe(true)
  })
  it('rejects deep nesting without recursing into it', () => {
    const deep = '['.repeat(5000) + ']'.repeat(5000)
    const r = safeJsonParse(deep)
    expect(r.ok).toBe(false)
    expect(jsonDepth(deep)).toBe(5000)
  })
  it('ignores brackets inside strings when measuring depth', () => {
    expect(jsonDepth('{"a":"[[[[[[[\\"[["}')).toBe(1)
  })
  it('rejects oversized and malformed text in plain words', () => {
    expect(safeJsonParse('x'.repeat(11), { maxLength: 10 })).toEqual({ ok: false, error: 'That file is too large.' })
    expect(safeJsonParse('{nope')).toEqual({ ok: false, error: 'That file is not valid JSON.' })
  })
})

describe('parseJsonOr', () => {
  it('returns the fallback for null, junk and polluted text', () => {
    expect(parseJsonOr(null, [1])).toEqual([1])
    expect(parseJsonOr('{{', {})).toEqual({})
    expect(parseJsonOr('{"__proto__":{"x":1}}', { safe: true })).toEqual({ safe: true })
  })
  it('returns parsed data otherwise', () => {
    expect(parseJsonOr('{"a":1}', {})).toEqual({ a: 1 })
  })
})
