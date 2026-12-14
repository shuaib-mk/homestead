import { describe, expect, it } from 'vitest'
import { ERROR_LOG_MAX, clearErrors, logError, readErrors } from './errorLog'

const memStore = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

describe('errorLog', () => {
  it('records and reads entries', () => {
    const s = memStore()
    logError('render', new Error('boom'), s, new Date('2025-01-01T00:00:00Z'))
    const [e] = readErrors(s)
    expect(e.message).toBe('boom')
    expect(e.source).toBe('render')
    expect(e.at).toBe('2025-01-01T00:00:00.000Z')
  })
  it('keeps only the newest ERROR_LOG_MAX entries', () => {
    const s = memStore()
    for (let i = 0; i < ERROR_LOG_MAX + 10; i++) logError('window', `e${i}`, s)
    const all = readErrors(s)
    expect(all).toHaveLength(ERROR_LOG_MAX)
    expect(all[0].message).toBe('e10')
    expect(all.at(-1)?.message).toBe(`e${ERROR_LOG_MAX + 9}`)
  })
  it('survives corrupt storage and a throwing store', () => {
    const s = memStore()
    s.setItem('homestead:errors', '{not json')
    expect(readErrors(s)).toEqual([])
    const bad = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') }, removeItem: () => { throw new Error('denied') } }
    expect(() => logError('promise', 'x', bad)).not.toThrow()
    expect(readErrors(bad)).toEqual([])
    expect(() => clearErrors(bad)).not.toThrow()
  })
  it('clears', () => {
    const s = memStore()
    logError('render', 'x', s)
    clearErrors(s)
    expect(readErrors(s)).toEqual([])
  })
  it('handles non-Error values', () => {
    const s = memStore()
    logError('promise', { weird: true }, s)
    expect(readErrors(s)[0].message).toBe('Unknown error')
  })
})
