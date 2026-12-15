import { describe, expect, it } from 'vitest'
import { NEIGHBOURHOODS } from '../data/neighbourhoods'
import { sanitizeTheme } from './blockSchema'
import { contrastRatio } from './contrast'
import { THEME_PRESETS, applyPreset, presetMatches } from './themePresets'
import { bestText } from './contrast'
import type { Theme } from '../types'

const base: Theme = { pattern: 'plain', fontPair: 'press', accent: 1, lang: 'ar', cursorTrail: true }

describe('theme presets', () => {
  it('has unique ids and names', () => {
    expect(new Set(THEME_PRESETS.map((p) => p.id)).size).toBe(THEME_PRESETS.length)
    expect(new Set(THEME_PRESETS.map((p) => p.name)).size).toBe(THEME_PRESETS.length)
  })
  it('every preset survives sanitizeTheme unchanged', () => {
    for (const p of THEME_PRESETS) {
      const t = applyPreset(base, p)
      expect(sanitizeTheme(t, base)).toEqual(t)
    }
  })
  it('applying keeps language and extras and marks the preset active', () => {
    const p = THEME_PRESETS[0]
    const t = applyPreset(base, p)
    expect(t.lang).toBe('ar'); expect(t.cursorTrail).toBe(true)
    expect(presetMatches(t, p)).toBe(true)
    expect(presetMatches(base, p)).toBe(false)
  })
  it('clears a custom accent when the preset has none', () => {
    const t = applyPreset({ ...base, customAccent: '#123456' }, THEME_PRESETS.find((p) => !p.theme.customAccent)!)
    expect(t.customAccent).toBeUndefined()
  })
  it('the accent chip text is readable (3:1 or better) in every neighbourhood', () => {
    for (const p of THEME_PRESETS) for (const h of NEIGHBOURHOODS) {
      const accent = p.theme.customAccent ?? h.palette[p.theme.accent]
      expect(contrastRatio(accent, bestText(accent))).toBeGreaterThanOrEqual(3)
    }
  })
})
