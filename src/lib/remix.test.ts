import { describe, expect, it } from 'vitest'
import { SEED_HOMESTEADS } from '../data/seeds'
import type { Homestead } from '../types'
import { parseImportText } from './backup'
import { parseCopyParam, remixContent, remixInto, replaceContent } from './remix'

const target: Homestead = { id: 'new-id', neighbourhood: 'soho', name: 'mine', title: 'mine', theme: { pattern: 'plain', fontPair: 'press', accent: 0 }, blocks: [], published: true, createdAt: '2026-01-01T00:00:00Z' }

describe('remix', () => {
  it('copies content of every sample page with new block ids and leaves the original untouched', () => {
    for (const src of SEED_HOMESTEADS) {
      const before = JSON.stringify(src)
      const c = remixContent(src, 'soho')
      expect(JSON.stringify(src)).toBe(before)
      expect(c.title).toBe(src.title.slice(0, 80))
      expect(c.blocks.length).toBe(src.blocks.length)
      const old = new Set(src.blocks.map((b) => b.id))
      expect(c.blocks.every((b) => !old.has(b.id))).toBe(true)
      expect(new Set(c.blocks.map((b) => b.id)).size).toBe(c.blocks.length)
      expect(c.blocks.map((b) => b.type)).toEqual(src.blocks.map((b) => b.type))
    }
  })
  it('lands as a draft on the new identity, carrying no id, address, owner data or counts', () => {
    const src = SEED_HOMESTEADS[0]
    const h = remixInto(target, src)
    expect(h).toMatchObject({ id: 'new-id', neighbourhood: 'soho', name: 'mine', published: false, createdAt: target.createdAt })
    expect(h.id).not.toBe(src.id)
    expect(Object.keys(h).sort()).toEqual(Object.keys(target).sort())
  })
  it('drops anything that fails the import checks, including script links', () => {
    const evil = { ...SEED_HOMESTEADS[0], blocks: [{ id: 'x', type: 'image', url: 'javascript:alert(1)', alt: 'a', caption: '' }, { id: 'y', type: 'nope' }] } as unknown as Homestead
    const c = remixContent(evil, 'soho')
    expect(c.blocks).toHaveLength(1)
    expect(c.blocks[0]).toMatchObject({ type: 'image', url: '' })
  })
  it('replaceContent changes only title, theme and blocks', () => {
    const next = { title: 'T', theme: target.theme, blocks: [], id: 'other', neighbourhood: 'motorcity', name: 'x', published: false } as unknown as Parameters<typeof replaceContent>[1]
    const h = replaceContent(target, next)
    expect(h).toMatchObject({ id: 'new-id', neighbourhood: 'soho', name: 'mine', published: true, title: 'T' })
  })
  it('an imported backup that names another address cannot move or take over a page', () => {
    const file = JSON.stringify({ format: 'homestead-backup', version: 1, address: { neighbourhood: 'motorcity', name: 'victim' }, id: 'victim-id', title: 'Mine now', theme: {}, blocks: [{ type: 'text', body: 'hi' }] })
    const r = parseImportText(file, target.theme)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const h = replaceContent(target, r)
    expect(h.id).toBe('new-id'); expect(h.neighbourhood).toBe('soho'); expect(h.name).toBe('mine')
  })
  it('parses the copy parameter strictly', () => {
    expect(parseCopyParam('soho/lenses-by-mara')).toEqual({ neighbourhood: 'soho', name: 'lenses-by-mara' })
    for (const v of [null, '', 'soho', '../x/y', 'soho/a', 'soho/UPPER', 'soho/x/y']) expect(parseCopyParam(v)).toBeNull()
  })
})
