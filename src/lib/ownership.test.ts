import { describe, expect, it } from 'vitest'
import { getNeighbourhood } from '../data/neighbourhoods'
import type { Block, GuestbookEntry, Homestead } from '../types'
import { blockSummary, blockText } from './blockText'
import { csvCell, guestbookCsv } from './csv'
import { pageJsonLd, scriptJson } from './jsonLd'
import { isLangTag, langDir, pageLang } from './language'
import { sanitizeTheme } from './blockSchema'

describe('guestbook CSV', () => {
  it('quotes commas, quotes and newlines, and defuses formulas', () => {
    expect(csvCell('plain')).toBe('plain')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('@me')).toBe("'@me")
  })
  it('lists every entry oldest first with moderation flags', () => {
    const e: GuestbookEntry[] = [
      { id: '2', homesteadId: 'h', author: 'Bo', message: 'Later', createdAt: '2025-02-01T00:00:00Z', hidden: true },
      { id: '1', homesteadId: 'h', author: 'Ann, Jr', message: 'First', createdAt: '2025-01-01T00:00:00Z', reply: 'Hi', repliedAt: '2025-01-02T00:00:00Z', pinned: true, seen: true },
    ]
    const csv = guestbookCsv(e)
    expect(csv.startsWith('\ufeffsigned_at,name,message,owner_reply,replied_at,pinned,hidden,seen\r\n')).toBe(true)
    const lines = csv.slice(1).trim().split('\r\n')
    expect(lines[1]).toBe('2025-01-01T00:00:00Z,"Ann, Jr",First,Hi,2025-01-02T00:00:00Z,true,false,true')
    expect(lines[2]).toBe('2025-02-01T00:00:00Z,Bo,Later,,,false,true,false')
  })
})

describe('page language', () => {
  it('accepts simple BCP 47 tags only', () => {
    for (const t of ['en', 'ar', 'pt-BR', 'zh-Hant', 'ckb']) expect(isLangTag(t), t).toBe(true)
    for (const t of ['', 'EN', 'english', 'en_US', '<b>', 'e']) expect(isLangTag(t), t).toBe(false)
  })
  it('defaults to English and picks the direction', () => {
    expect(pageLang({})).toBe('en')
    expect(pageLang({ lang: 'nope!' })).toBe('en')
    expect(langDir('ar')).toBe('rtl')
    expect(langDir('he')).toBe('rtl')
    expect(langDir('fa-IR')).toBe('rtl')
    expect(langDir('en')).toBe('ltr')
    expect(langDir('ja')).toBe('ltr')
  })
  it('survives theme sanitising, and English is stored as no setting', () => {
    const fb = { pattern: 'plain' as const, fontPair: 'press' as const, accent: 0 }
    expect(sanitizeTheme({ ...fb, lang: 'ur' }, fb)).toEqual({ ...fb, lang: 'ur' })
    expect(sanitizeTheme({ ...fb, lang: 'en' }, fb)).toEqual(fb)
    expect(sanitizeTheme({ ...fb, lang: 'x"y' }, fb)).toEqual(fb)
  })
})

describe('JSON-LD', () => {
  const hood = getNeighbourhood('soho')!
  const h: Homestead = { id: 'h', neighbourhood: 'soho', name: 'mine', title: 'My </script> page', published: true, createdAt: '2025-01-01T00:00:00Z', theme: { pattern: 'plain', fontPair: 'press', accent: 0, lang: 'fr', updatedAt: '2025-02-02T00:00:00Z' }, blocks: [] }
  it('describes the page', () => {
    expect(pageJsonLd(h, hood, 'https://x.test')).toMatchObject({ '@type': 'WebPage', url: 'https://x.test/soho/mine', inLanguage: 'fr', dateModified: '2025-02-02T00:00:00Z', isPartOf: { name: 'Homestead' } })
  })
  it('cannot break out of its script element', () => {
    const s = scriptJson(pageJsonLd(h, hood, 'https://x.test'))
    expect(s).not.toContain('<')
    expect(JSON.parse(s).name).toBe('My </script> page')
  })
})

describe('text-only form of blocks', () => {
  it('keeps words, safe links and picture descriptions', () => {
    const blocks: Block[] = [
      { id: '1', type: 'header', title: 'Hi', subtitle: 'Sub' },
      { id: '2', type: 'text', body: 'One\n\nTwo' },
      { id: '3', type: 'linklist', heading: 'Links', links: [{ label: 'Good', url: 'https://a.example' }, { label: 'Bad', url: 'javascript:x' }] },
      { id: '4', type: 'image', url: 'https://a.example/p.jpg', alt: '', caption: 'Cap' },
      { id: '5', type: 'recipe', title: 'Soup', serves: '2', time: '5 min', ingredients: ['Salt'], steps: 'Stir' },
      { id: '6', type: 'divider', style: 'line' },
    ]
    expect(blocks.map(blockText)).toEqual([
      { heading: 'Hi', paras: ['Sub'], links: [], pictures: [] },
      { paras: ['One', 'Two'], links: [], pictures: [] },
      { heading: 'Links', paras: [], links: [{ label: 'Good', url: 'https://a.example/' }], pictures: [] },
      { paras: ['Cap'], links: [], pictures: ['A picture without a description'] },
      { heading: 'Soup', paras: ['Serves 2, 5 min', '- Salt', 'Stir'], links: [], pictures: [] },
      { paras: [], links: [], pictures: [] },
    ])
  })
  it('summarises a block for the moving-box contents list', () => {
    expect(blockSummary({ id: '1', type: 'linklist', heading: 'Faves', links: [] })).toBe('Link list: Faves')
    expect(blockSummary({ id: '2', type: 'webring' })).toBe('Webring')
  })
})
