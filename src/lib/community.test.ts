import { describe, expect, it } from 'vitest'
import { STAMPS } from '../components/blocks/stamps'
import type { GuestbookEntry, Homestead, PageStats } from '../types'
import {
  STAMP_IDS, checkBulletin, checkReply, checkStamperName, coolSites, isPostcard, isStampId, leaderboard, linksTo, neighbours,
  orderEntries, pickPostcardTarget, postcardMessage, unseenCount, visibleEntries, weekKey,
} from './community'

const mk = (n: number, hood: Homestead['neighbourhood'], name: string, extra: Partial<Homestead> = {}): Homestead => ({
  id: `h${n}`, neighbourhood: hood, name, title: `Page ${name}`, theme: { pattern: 'plain', fontPair: 'press', accent: 0 },
  blocks: [], published: true, createdAt: `2025-01-0${n}T00:00:00Z`, ...extra,
})
const entry = (id: string, at: string, extra: Partial<GuestbookEntry> = {}): GuestbookEntry => ({ id, homesteadId: 'h1', author: 'a', message: 'm', createdAt: at, ...extra })

describe('stamps', () => {
  it('STAMP_IDS matches the stamp wall, so the SQL list stays honest', () => {
    expect([...STAMP_IDS]).toEqual(STAMPS.map((s) => s.id))
    expect(isStampId('star')).toBe(true)
    expect(isStampId('poop')).toBe(false)
  })
})

describe('input checks', () => {
  it('accepts a plain passport name and rejects links and blanks', () => {
    expect(checkStamperName('  Wan   derer ')).toEqual({ ok: true, value: 'Wan derer' })
    expect(checkStamperName('   ').ok).toBe(false)
    expect(checkStamperName('visit www.spam.example').ok).toBe(false)
    expect(checkStamperName('x'.repeat(31)).ok).toBe(false)
    expect(checkStamperName('aaaaaaaaaaaaaaaa').ok).toBe(false)
  })
  it('bulletin allows empty (clear) and caps at 140', () => {
    expect(checkBulletin('')).toEqual({ ok: true, value: '' })
    expect(checkBulletin('Open mic Friday')).toEqual({ ok: true, value: 'Open mic Friday' })
    expect(checkBulletin('word '.repeat(40)).ok).toBe(false)
    expect(checkBulletin('buy buy buy buy now').ok).toBe(false)
  })
  it('reply caps at 500', () => {
    expect(checkReply('Thanks!').ok).toBe(true)
    expect(checkReply('ab '.repeat(300)).ok).toBe(false)
  })
})

describe('guestbook ordering', () => {
  const list = [entry('a', '2025-01-01T00:00:00Z'), entry('b', '2025-01-03T00:00:00Z'), entry('c', '2025-01-02T00:00:00Z', { pinned: true }), entry('d', '2025-01-04T00:00:00Z', { hidden: true })]
  it('puts pinned first then newest', () => {
    expect(orderEntries(visibleEntries(list)).map((e) => e.id)).toEqual(['c', 'b', 'a'])
  })
  it('hides hidden entries from visitors and counts unseen ones', () => {
    expect(visibleEntries(list).map((e) => e.id)).not.toContain('d')
    expect(unseenCount([...list, entry('e', '2025-01-05T00:00:00Z', { seen: true })])).toBe(3)
  })
})

describe('leaderboards and cool sites', () => {
  const all = [mk(1, 'soho', 'a'), mk(2, 'soho', 'b'), mk(3, 'motorcity', 'c'), mk(4, 'soho', 'd', { published: false })]
  const stats: Record<string, PageStats> = { h1: { views: 50, entries: 1, stamps: 0 }, h2: { views: 10, entries: 7, stamps: 2 }, h3: { views: 50, entries: 0, stamps: 0 } }
  it('ranks newest, most visited and most signed, skipping drafts', () => {
    expect(leaderboard(all, stats, 'newest').map((r) => r.homestead.id)).toEqual(['h3', 'h2', 'h1'])
    expect(leaderboard(all, stats, 'visited').map((r) => r.homestead.id)).toEqual(['h3', 'h1', 'h2'])
    expect(leaderboard(all, stats, 'signed').map((r) => r.homestead.id)).toEqual(['h2', 'h1', 'h3'])
    expect(leaderboard(all, stats, 'signed', 1)).toHaveLength(1)
  })
  it('weekKey is stable inside a week and changes across weeks', () => {
    expect(weekKey(new Date('2025-03-03T00:00:00Z'))).toBe(weekKey(new Date('2025-03-09T23:59:00Z')))
    expect(weekKey(new Date('2025-03-09T23:59:00Z'))).not.toBe(weekKey(new Date('2025-03-10T00:00:00Z')))
    expect(weekKey(new Date('2025-01-01T00:00:00Z'))).toBe(202501)
  })
  it('cool sites are deterministic per week, published only, and capped', () => {
    const many = Array.from({ length: 8 }, (_, i) => mk(i + 1, 'soho', `p${i}`))
    const st = Object.fromEntries(many.map((h) => [h.id, { views: 1, entries: 0, stamps: 0 }]))
    const wk1 = coolSites(many, st, new Date('2025-03-03T00:00:00Z'))
    expect(wk1).toHaveLength(3)
    expect(coolSites(many, st, new Date('2025-03-05T00:00:00Z')).map((h) => h.id)).toEqual(wk1.map((h) => h.id))
    expect(coolSites(all, stats, new Date('2025-03-03T00:00:00Z')).every((h) => h.published)).toBe(true)
    const weeks = new Set(Array.from({ length: 6 }, (_, i) => coolSites(many, st, new Date(Date.UTC(2025, 2, 3 + i * 7))).map((h) => h.id).join()))
    expect(weeks.size).toBeGreaterThan(1)
  })
  it('falls back to all published pages when little has activity', () => {
    expect(coolSites(all, {}, new Date('2025-03-03T00:00:00Z'))).toHaveLength(3)
  })
})

describe('neighbours and postcards', () => {
  const link = (url: string): Homestead['blocks'] => [{ id: 'l', type: 'linklist', heading: 'x', links: [{ label: 'x', url }] }]
  const me = mk(1, 'soho', 'me', { blocks: link('https://site.test/soho/pal/') })
  const pal = mk(2, 'soho', 'pal', { blocks: link('/soho/me') })
  const fan = mk(3, 'soho', 'fan', { blocks: link('https://site.test/soho/ME?x=1#top') })
  const far = mk(4, 'motorcity', 'far')
  const draft = mk(5, 'soho', 'draft', { published: false })
  it('detects links by address, relative or absolute, ignoring slash, query and case', () => {
    expect(linksTo(pal, me)).toBe(true)
    expect(linksTo(fan, me)).toBe(true)
    expect(linksTo(far, me)).toBe(false)
    expect(linksTo(me, pal)).toBe(true)
  })
  it('lists only published neighbours, mutual first', () => {
    const list = neighbours([me, pal, fan, far, draft], me)
    expect(list.map((n) => n.homestead.name)).toEqual(['pal', 'fan'])
    expect(list[0]).toMatchObject({ mutual: true, linksToYou: true, youLinkTo: true })
    expect(list[1]).toMatchObject({ mutual: false, linksToYou: true, youLinkTo: false })
  })
  it('picks a postcard target from the same neighbourhood, never the sender', () => {
    for (const r of [0, 0.5, 0.99]) {
      const t = pickPostcardTarget([me, pal, fan, far, draft], me, () => r)
      expect(['pal', 'fan']).toContain(t?.name)
    }
    expect(pickPostcardTarget([me, far], me)).toBeNull()
  })
  it('marks postcards in the guestbook', () => {
    expect(isPostcard({ message: postcardMessage('hello') })).toBe(true)
    expect(isPostcard({ message: 'hello' })).toBe(false)
  })
})
