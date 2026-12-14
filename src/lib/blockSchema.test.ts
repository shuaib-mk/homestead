import { describe, expect, it } from 'vitest'
import { CLIPBOARD_KEY, copyBlocks, hasClipboard, pasteBlocks } from './clipboard'
import { exportTemplate, parseTemplate, sanitizeBlock, sanitizeBlocks, sanitizeTheme } from './blockSchema'
import { blockWrap } from './blockStyle'
import { TEMPLATES, newBlock } from './starter'
import type { Block, Theme } from '../types'

const theme: Theme = { pattern: 'plain', fontPair: 'press', accent: 0 }
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }

describe('sanitizeBlock', () => {
  it('rejects unknown types and non-objects', () => {
    expect(sanitizeBlock({ type: 'script' })).toBeNull()
    expect(sanitizeBlock('x')).toBeNull()
    expect(sanitizeBlock(null)).toBeNull()
  })
  it('assigns a new id and clips long strings', () => {
    const b = sanitizeBlock({ id: 'old', type: 'header', title: 'x'.repeat(500), subtitle: 5 })
    expect(b?.id).not.toBe('old')
    expect(b?.type === 'header' && b.title.length).toBe(80)
    expect(b?.type === 'header' && b.subtitle).toBe('')
  })
  it('keeps valid overrides and drops invalid ones', () => {
    const ok = sanitizeBlock({ type: 'text', body: 'hi', bg: '#ABC', space: 'roomy' })
    expect(ok?.bg).toBe('#aabbcc'); expect(ok?.space).toBe('roomy')
    const bad = sanitizeBlock({ type: 'text', body: 'hi', bg: 'red;background:url(x)', space: 'huge' })
    expect(bad?.bg).toBeUndefined(); expect(bad?.space).toBeUndefined()
  })
  it('blanks unsafe image urls but allows https and small data images', () => {
    const j = sanitizeBlock({ type: 'image', url: 'javascript:alert(1)', alt: '', caption: '' })
    expect(j?.type === 'image' && j.url).toBe('')
    const h = sanitizeBlock({ type: 'image', url: 'https://x.test/a.png', alt: '', caption: '' })
    expect(h?.type === 'image' && h.url).toBe('https://x.test/a.png')
    const d = sanitizeBlock({ type: 'image', url: 'data:image/png;base64,AAAA', alt: '', caption: '' })
    expect(d?.type === 'image' && d.url).toBe('data:image/png;base64,AAAA')
    const svg = sanitizeBlock({ type: 'image', url: 'data:image/svg+xml;base64,AAAA', alt: '', caption: '' })
    expect(svg?.type === 'image' && svg.url).toBe('')
  })
  it('caps gallery and link counts', () => {
    const g = sanitizeBlock({ type: 'gallery', images: Array.from({ length: 20 }, () => ({ url: '', alt: '' })) })
    expect(g?.type === 'gallery' && g.images.length).toBe(6)
    const l = sanitizeBlock({ type: 'linklist', heading: 'h', links: Array.from({ length: 20 }, () => ({ label: 'a', url: 'https://a.test' })) })
    expect(l?.type === 'linklist' && l.links.length).toBe(10)
  })
  it('round-trips every block type from newBlock', () => {
    for (const t of ['header', 'text', 'image', 'gallery', 'linklist', 'guestbook', 'counter', 'webring', 'divider', 'construction', 'stamps', 'columns'] as const) {
      const b = newBlock(t)
      expect({ ...sanitizeBlock(b)!, id: b.id }).toEqual(b)
    }
  })
  it('sanitizeBlocks tolerates junk', () => {
    expect(sanitizeBlocks({})).toEqual([])
    expect(sanitizeBlocks([1, { type: 'divider', style: 'nope' }])).toHaveLength(1)
  })
})

describe('sanitizeTheme', () => {
  it('falls back for bad values and normalises the custom accent', () => {
    expect(sanitizeTheme({ pattern: 'x', fontPair: 'y', accent: 9, customAccent: 'zzz' }, theme)).toEqual(theme)
    expect(sanitizeTheme({ pattern: 'netscape', fontPair: 'netscape', accent: 2, customAccent: '#F00' }, theme))
      .toEqual({ pattern: 'netscape', fontPair: 'netscape', accent: 2, customAccent: '#ff0000' })
  })
})

describe('template import/export', () => {
  it('round-trips theme and blocks with new ids', () => {
    const blocks = TEMPLATES[1].blocks('band')
    const out = parseTemplate(exportTemplate('Band', theme, blocks), theme)
    expect(out.ok).toBe(true)
    if (out.ok) {
      expect(out.blocks.map((b) => b.type)).toEqual(blocks.map((b) => b.type))
      expect(out.blocks[0].id).not.toBe(blocks[0].id)
    }
  })
  it('explains failures in plain words', () => {
    expect(parseTemplate('{nope', theme)).toEqual({ ok: false, error: 'That file is not valid JSON.' })
    expect(parseTemplate('{"a":1}', theme)).toMatchObject({ ok: false })
    expect(parseTemplate(JSON.stringify({ format: 'homestead-template', version: 2, blocks: [] }), theme)).toMatchObject({ ok: false })
    expect(parseTemplate(JSON.stringify({ format: 'homestead-template', version: 1, blocks: [{ type: 'evil' }] }), theme)).toMatchObject({ ok: false })
  })
})

describe('starter templates', () => {
  it('every template makes valid blocks that survive sanitising', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(['starter', 'band', 'recipe', 'photos', 'project'])
    for (const t of TEMPLATES) {
      const blocks = t.blocks('demo')
      expect(blocks.length).toBeGreaterThan(2)
      expect(sanitizeBlocks(blocks)).toHaveLength(blocks.length)
      expect(blocks.some((b) => b.type === 'header')).toBe(true)
    }
  })
})

describe('clipboard', () => {
  it('copies and pastes with fresh ids', () => {
    const s = mem()
    const b: Block = newBlock('text')
    expect(copyBlocks([b], s)).toBe(true)
    const [p] = pasteBlocks(s)
    expect(p.type).toBe('text'); expect(p.id).not.toBe(b.id)
    expect(hasClipboard(s)).toBe(true)
  })
  it('ignores empty, corrupt and hostile clipboards', () => {
    const s = mem()
    expect(copyBlocks([], s)).toBe(false)
    expect(pasteBlocks(s)).toEqual([])
    s.setItem(CLIPBOARD_KEY, '{oops')
    expect(pasteBlocks(s)).toEqual([])
    s.setItem(CLIPBOARD_KEY, JSON.stringify([{ type: 'html', body: '<script>' }]))
    expect(hasClipboard(s)).toBe(false)
  })
})

describe('blockWrap', () => {
  it('maps spacing and colour overrides, validating colours', () => {
    expect(blockWrap({ id: '1', type: 'webring' }).className).toBe('')
    const w = blockWrap({ id: '1', type: 'webring', bg: '#16301f', space: 'roomy' })
    expect(w.className).toBe('hs-sp-roomy hs-override')
    expect(w.style).toMatchObject({ '--hs-bg': '#16301f', '--hs-bg-text': '#ffffff' })
    expect(blockWrap({ id: '1', type: 'webring', bg: 'red', space: 'tight' })).toEqual({ className: 'hs-sp-tight', style: undefined })
  })
})
