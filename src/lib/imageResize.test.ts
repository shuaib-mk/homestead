import { describe, expect, it } from 'vitest'
import { PAGE_BUDGET, checkFile, fitWithin, fitsPage } from './imageResize'
import { DATA_IMAGE_MAX, safeImageUrl } from './safeUrl'
import { checkLinks } from './linkCheck'

describe('fitWithin', () => {
  it('scales the longest side down and keeps the ratio', () => {
    expect(fitWithin(4000, 2000, 1000)).toEqual({ width: 1000, height: 500 })
    expect(fitWithin(1500, 3000, 1000)).toEqual({ width: 500, height: 1000 })
  })
  it('never scales up and never returns zero', () => {
    expect(fitWithin(300, 200, 1000)).toEqual({ width: 300, height: 200 })
    expect(fitWithin(5000, 1, 1000).height).toBe(1)
    expect(fitWithin(0, 0, 1000)).toEqual({ width: 1, height: 1 })
  })
})

describe('upload checks', () => {
  it('accepts only jpeg, png and webp under 15 MB', () => {
    expect(checkFile({ type: 'image/png', size: 1000 })).toBeNull()
    expect(checkFile({ type: 'image/svg+xml', size: 1000 })).toMatch(/JPEG, PNG or WebP/)
    expect(checkFile({ type: 'image/jpeg', size: 16_000_000 })).toMatch(/15 MB/)
  })
  it('enforces the page budget', () => {
    expect(fitsPage(100_000, 100_000)).toBe(true)
    expect(fitsPage(PAGE_BUDGET - 10, 11)).toBe(false)
  })
})

describe('safeImageUrl', () => {
  it('allows web urls and small raster data urls only', () => {
    expect(safeImageUrl('https://a.test/x.jpg')).toBe('https://a.test/x.jpg')
    expect(safeImageUrl('data:image/jpeg;base64,/9j/4AAQ')).not.toBeNull()
    expect(safeImageUrl('data:image/svg+xml;base64,AAAA')).toBeNull()
    expect(safeImageUrl('data:text/html;base64,AAAA')).toBeNull()
    expect(safeImageUrl('javascript:alert(1)')).toBeNull()
    expect(safeImageUrl('data:image/png;base64,' + 'A'.repeat(DATA_IMAGE_MAX))).toBeNull()
  })
})

describe('checkLinks', () => {
  it('flags empty, malformed, insecure, duplicate and unlabeled links', () => {
    const r = checkLinks([
      { label: 'a', url: '' },
      { label: 'b', url: 'example.com' },
      { label: 'c', url: 'http://ok.test/' },
      { label: 'd', url: 'https://ok.test' },
      { label: 'e', url: 'https://x.test/a' },
      { label: 'e2', url: 'https://x.test/a/' },
      { label: '', url: 'https://y.test' },
    ])
    expect(r.map((x) => x.kind)).toEqual(['missing-address', 'bad-address', 'insecure', 'ok', 'ok', 'duplicate', 'missing-label'])
  })
})
