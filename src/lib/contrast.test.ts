import { describe, expect, it } from 'vitest'
import { NEIGHBOURHOODS } from '../data/neighbourhoods'
import { accentReport, bestText, contrastRatio, normalizeHex } from './contrast'

describe('contrast', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
  })
  it('picks the better text colour', () => {
    expect(bestText('#ffd23f')).toBe('#1a1a1a')
    expect(bestText('#16301f')).toBe('#ffffff')
  })
  it('normalises hex colours and rejects junk', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc')
    expect(normalizeHex('ff5a36')).toBe('#ff5a36')
    for (const bad of ['', '#12', '#12345', 'red', '#gggggg', 'url(x)', '#fff;x']) expect(normalizeHex(bad)).toBeNull()
  })
  it('every neighbourhood accent (palette 0-2) reaches WCAG AA 4.5 with its best text colour', () => {
    for (const n of NEIGHBOURHOODS) for (let i = 0; i < 3; i++) {
      const r = accentReport(n.palette[i])
      expect(r.ratio, `${n.slug} accent ${i} ${n.palette[i]}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
