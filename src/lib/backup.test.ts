import { describe, expect, it } from 'vitest'
import { getNeighbourhood } from '../data/neighbourhoods'
import { SEED_ENTRIES, SEED_HOMESTEADS } from '../data/seeds'
import type { Block, Homestead, Theme } from '../types'
import { IMPORT_MAX_BYTES, makeBackup, parseImportBytes, parseImportText, zipReadme } from './backup'
import { exportTemplate } from './blockSchema'
import { exportHtml } from './exportHtml'
import { zip } from './zip'

const fallback: Theme = { pattern: 'plain', fontPair: 'press', accent: 0 }
const site = 'https://homestead.test'
const v2: Block[] = [
  { id: 'n1', type: 'nowplaying', label: 'Now playing', text: 'Song - Band' },
  { id: 'n2', type: 'quote', heading: 'Quote of the day', quotes: ['One', 'Two'] },
  { id: 'n3', type: 'recipe', title: 'Soup', serves: '2', time: '20 min', ingredients: ['Tomato', 'Salt'], steps: 'Boil.\n\nEat.' },
  { id: 'n4', type: 'buttons', heading: 'Buttons', buttons: [{ text: 'HI', bg: '#123456', fg: '#ffffff', url: 'https://a.example' }] },
  { id: 'n5', type: 'text', body: 'Coloured', bg: '#16301f', space: 'roomy' },
  { id: 'n6', type: 'image', url: 'data:image/png;base64,iVBORw0KGgo=', alt: 'Upload', caption: 'Mine' },
  { id: 'n7', type: 'countdown', label: 'Launch', date: '2030-01-02' },
]

/** Every seeded page plus one with v2 blocks, a language and a custom accent. */
const pages: Homestead[] = [
  ...SEED_HOMESTEADS,
  { ...SEED_HOMESTEADS[0], id: 'v2page', title: 'V2 <page>', theme: { pattern: 'grid', fontPair: 'zine', accent: 2, customAccent: '#ff5500', lang: 'he' }, blocks: v2 },
]
const stripStamp = (t: Theme) => { const { updatedAt: _u, ...rest } = t; return rest }

function htmlFor(h: Homestead): string {
  const hood = getNeighbourhood(h.neighbourhood)!
  const gb = SEED_ENTRIES.filter((e) => e.homesteadId === h.id)
  return exportHtml({ homestead: h, hood, guestbook: gb, views: 3, ring: [h], css: '', origin: site, backup: makeBackup(h, gb, site) })
}

describe('export then import round trip', () => {
  for (const h of pages) {
    it(`${h.neighbourhood}/${h.name}: saved HTML copy`, () => {
      const r = parseImportText(htmlFor(h), fallback)
      expect(r.ok, JSON.stringify(r)).toBe(true)
      if (!r.ok) return
      expect(r.from).toBe('html')
      expect(r.blocks).toEqual(h.blocks)
      expect(r.title).toBe(h.title.slice(0, 80))
      expect(stripStamp(r.theme)).toEqual(stripStamp(h.theme))
      expect(r.address).toEqual({ neighbourhood: h.neighbourhood, name: h.name })
    })
  }
  it('zip from the export holds the same page, and its index.html alone also imports', () => {
    const h = pages[pages.length - 1]
    const backup = JSON.stringify(makeBackup(h, [], site), null, 2)
    const z = zip([{ name: 'index.html', data: htmlFor(h) }, { name: 'homestead.json', data: backup }, { name: 'README.txt', data: zipReadme(h, site) }])
    const r = parseImportBytes(z, fallback)
    expect(r).toMatchObject({ ok: true, from: 'zip', blocks: h.blocks })
    const onlyHtml = parseImportBytes(zip([{ name: 'index.html', data: htmlFor(h) }]), fallback)
    expect(onlyHtml).toMatchObject({ ok: true, from: 'html', blocks: h.blocks })
  })
  it('the JSON backup file on its own', () => {
    const h = pages[0]
    const r = parseImportBytes(new TextEncoder().encode('\ufeff' + JSON.stringify(makeBackup(h, [], site))), fallback)
    expect(r).toMatchObject({ ok: true, from: 'backup', blocks: h.blocks })
  })
  it('still takes template files', () => {
    const r = parseImportText(exportTemplate('T', fallback, v2), fallback)
    expect(r).toMatchObject({ ok: true, from: 'template', title: 'T' })
    if (r.ok) expect(r.blocks.map((b) => b.type)).toEqual(v2.map((b) => b.type))
  })
})

describe('backup contents and import safety', () => {
  it('never contains the edit key, and leaves hidden entries out', () => {
    const b = makeBackup(pages[0], [
      { id: 'a', homesteadId: pages[0].id, author: 'Ann', message: 'Hi', createdAt: '2025-01-01T00:00:00Z', reply: 'Thanks' },
      { id: 'b', homesteadId: pages[0].id, author: 'Spam', message: 'Nope', createdAt: '2025-01-02T00:00:00Z', hidden: true },
    ], site)
    expect(JSON.stringify(b)).not.toMatch(/token|homestead-key/i)
    expect(b.guestbook).toEqual([{ author: 'Ann', message: 'Hi', createdAt: '2025-01-01T00:00:00Z', reply: 'Thanks' }])
  })
  it('cleans hostile blocks and duplicate ids on the way in', () => {
    const raw = { format: 'homestead-backup', version: 1, title: 'x', theme: { pattern: 'evil', lang: '<script>' }, blocks: [
      { id: 'same', type: 'image', url: 'javascript:alert(1)', alt: 'a', caption: '' },
      { id: 'same', type: 'text', body: 'b' },
      { id: '"><b>', type: 'text', body: 'c' },
      { id: 'z', type: 'nope' },
    ] }
    const r = parseImportText(JSON.stringify(raw), fallback)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.blocks).toHaveLength(3)
    expect(r.blocks[0]).toMatchObject({ id: 'same', url: '' })
    expect(r.blocks[1].id).not.toBe('same')
    expect(r.blocks[2].id).not.toContain('<')
    expect(r.theme).toEqual(fallback)
  })
  it('explains what is wrong in plain words', () => {
    expect(parseImportText('hello', fallback)).toMatchObject({ ok: false, error: expect.stringContaining('.zip, .html or .json') })
    expect(parseImportText('{oops', fallback)).toMatchObject({ ok: false, error: 'That file is not valid JSON.' })
    expect(parseImportText('{"format":"other"}', fallback)).toMatchObject({ ok: false, error: 'That file is not a Homestead backup.' })
    expect(parseImportText('{"format":"homestead-backup","version":2}', fallback)).toMatchObject({ ok: false, error: expect.stringContaining('newer version') })
    expect(parseImportText('<!doctype html><p>old copy</p>', fallback)).toMatchObject({ ok: false, error: expect.stringContaining('no backup inside') })
    expect(parseImportBytes(zip([{ name: 'other.txt', data: 'x' }]), fallback)).toMatchObject({ ok: false, error: expect.stringContaining('no homestead.json') })
    expect(parseImportText('x'.repeat(8 * 1024 * 1024 + 1), fallback)).toMatchObject({ ok: false, error: expect.stringContaining('too large') })
  })
})

describe('hostile imports', () => {
  const ok = { format: 'homestead-backup', version: 1, title: 't', theme: {}, blocks: [{ type: 'text', body: 'hi' }] }
  it('rejects __proto__, constructor and prototype keys anywhere in the file', () => {
    const polluted = JSON.stringify(ok).replace('"theme":{}', '"theme":{"__proto__":{"polluted":true}}')
    const r = parseImportText(polluted, fallback)
    expect(r.ok).toBe(false)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(parseImportText(JSON.stringify({ ...ok, blocks: [{ type: 'text', body: 'x', constructor: { a: 1 } }] }), fallback).ok).toBe(false)
  })
  it('rejects files nested absurdly deep and files over the size cap', () => {
    expect(parseImportText('{"format":"homestead-backup","a":' + '['.repeat(2000) + ']'.repeat(2000) + '}', fallback).ok).toBe(false)
    expect(parseImportText('{' + ' '.repeat(IMPORT_MAX_BYTES), fallback)).toEqual({ ok: false, error: 'That file is too large to be a Homestead export.' })
  })
  it('rejects a backup whose blocks together exceed the page budget', () => {
    const big = Array.from({ length: 4 }, () => ({ type: 'image', url: 'data:image/png;base64,' + 'A'.repeat(199_000), alt: '' }))
    const r = parseImportText(JSON.stringify({ ...ok, blocks: big }), fallback)
    expect(r).toEqual({ ok: false, error: 'That backup is bigger than a page can be, so it was not imported.' })
  })
  it('turns script links and svg pictures in an import into empty values', () => {
    const r = parseImportText(JSON.stringify({ ...ok, blocks: [{ type: 'image', url: 'data:image/svg+xml;base64,PHN2Zz4=', alt: '' }, { type: 'image', url: 'javascript:alert(1)', alt: '' }] }), fallback)
    expect(r.ok && r.blocks.map((b) => b.type === 'image' && b.url)).toEqual(['', ''])
  })
  it('a malformed zip is refused in plain words', () => {
    expect(parseImportBytes(new Uint8Array([0x50, 0x4b, 1, 2, 3]), fallback)).toEqual({ ok: false, error: 'That file is not a zip archive.' })
  })
})
