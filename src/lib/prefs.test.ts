import { describe, expect, it } from 'vitest'
import { PREF_KEY, readPref, writePref } from './prefs'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
const media = (on: string[]) => (q: string) => ({ matches: on.includes(q) })

describe('prefs', () => {
  it('defaults from the system setting', () => {
    expect(readPref('motion', mem(), media(['(prefers-reduced-motion: reduce)']))).toBe(true)
    expect(readPref('motion', mem(), media([]))).toBe(false)
    expect(readPref('contrast', mem(), media(['(prefers-contrast: more)']))).toBe(true)
  })
  it('an explicit choice beats the system setting, both ways', () => {
    const s = mem()
    writePref('motion', false, s)
    expect(readPref('motion', s, media(['(prefers-reduced-motion: reduce)']))).toBe(false)
    writePref('contrast', true, s)
    expect(readPref('contrast', s, media([]))).toBe(true)
    expect(s.getItem(PREF_KEY('contrast'))).toBe('on')
  })
  it('survives missing or throwing storage', () => {
    const bad = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
    expect(readPref('motion', bad, media(['(prefers-reduced-motion: reduce)']))).toBe(true)
    expect(() => writePref('motion', true, bad)).not.toThrow()
    expect(readPref('contrast', null, null)).toBe(false)
  })
})
