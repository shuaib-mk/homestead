import { describe, expect, it } from 'vitest'
import type { Homestead, PageStats } from '../types'
import { describeResult, exploreParams, filterHomesteads, parseExplore, sortHomesteads } from './explore'

const mk = (id: string, neighbourhood: Homestead['neighbourhood'], name: string, title: string, createdAt: string): Homestead => ({
  id, neighbourhood, name, title, createdAt, published: true, blocks: [],
  theme: { pattern: 'plain', fontPair: 'press', accent: 0 },
})
const A = mk('a', 'soho', 'lenses-by-mara', 'Lenses by Mara', '2026-03-01T10:00:00Z')
const B = mk('b', 'heartland', 'nana-june', "Nana June's Kitchen", '2026-03-03T10:00:00Z')
const C = mk('c', 'soho', 'static-hearts', 'THE STATIC HEARTS', '2026-03-02T10:00:00Z')
const all = [A, B, C]
const stats: Record<string, PageStats> = {
  a: { views: 40, entries: 2, stamps: 0 },
  b: { views: 10, entries: 9, stamps: 1 },
  // c has no stats at all
}

describe('parseExplore', () => {
  it('reads valid values', () => {
    expect(parseExplore(new URLSearchParams('hood=soho&q=%20kitchen%20&sort=visited'))).toEqual({ hood: 'soho', q: 'kitchen', sort: 'visited' })
  })
  it('falls back for unknown hood and sort', () => {
    expect(parseExplore(new URLSearchParams('hood=atlantis&sort=random'))).toEqual({ hood: null, q: '', sort: 'newest' })
  })
  it('caps the search length and collapses spaces', () => {
    expect(parseExplore(new URLSearchParams({ q: 'a   b' })).q).toBe('a b')
    expect(parseExplore(new URLSearchParams({ q: 'x'.repeat(500) })).q).toHaveLength(60)
  })
})

describe('exploreParams', () => {
  it('leaves defaults out of the URL', () => {
    expect(exploreParams({ hood: null, q: '', sort: 'newest' }).toString()).toBe('')
  })
  it('round-trips through parseExplore', () => {
    const x = { hood: 'heartland' as const, q: 'nana june', sort: 'signed' as const }
    expect(parseExplore(exploreParams(x))).toEqual(x)
  })
})

describe('filterHomesteads', () => {
  it('returns everything with no filter', () => expect(filterHomesteads(all, { hood: null, q: '' })).toEqual(all))
  it('filters by neighbourhood', () => expect(filterHomesteads(all, { hood: 'soho', q: '' }).map((h) => h.id)).toEqual(['a', 'c']))
  it('matches title case-blind', () => expect(filterHomesteads(all, { hood: null, q: 'KITCHEN' }).map((h) => h.id)).toEqual(['b']))
  it('matches the page name', () => expect(filterHomesteads(all, { hood: null, q: 'lenses-by' }).map((h) => h.id)).toEqual(['a']))
  it('needs every word to match', () => {
    expect(filterHomesteads(all, { hood: null, q: 'static hearts' }).map((h) => h.id)).toEqual(['c'])
    expect(filterHomesteads(all, { hood: null, q: 'static kitchen' })).toEqual([])
  })
  it('combines hood and text', () => expect(filterHomesteads(all, { hood: 'heartland', q: 'mara' })).toEqual([]))
  it('does not treat regex characters as patterns', () => expect(filterHomesteads(all, { hood: null, q: '.*' })).toEqual([]))
})

describe('sortHomesteads', () => {
  it('newest first', () => expect(sortHomesteads(all, stats, 'newest').map((h) => h.id)).toEqual(['b', 'c', 'a']))
  it('most visited, missing stats count as zero', () => expect(sortHomesteads(all, stats, 'visited').map((h) => h.id)).toEqual(['a', 'b', 'c']))
  it('most signed', () => expect(sortHomesteads(all, stats, 'signed').map((h) => h.id)).toEqual(['b', 'a', 'c']))
  it('ties fall back to newest and do not mutate the input', () => {
    const copy = all.slice()
    expect(sortHomesteads(all, {}, 'visited').map((h) => h.id)).toEqual(['b', 'c', 'a'])
    expect(all).toEqual(copy)
  })
})

describe('describeResult', () => {
  it('says what is shown in words', () => {
    expect(describeResult(1, { hood: 'soho', q: 'mara', sort: 'newest' })).toBe('1 page in SoHo matching "mara"')
    expect(describeResult(0, { hood: null, q: '', sort: 'newest' })).toBe('0 pages')
  })
})
