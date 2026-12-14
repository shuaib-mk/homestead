import { describe, expect, it } from 'vitest'
import { getNeighbourhood } from '../data/neighbourhoods'
import { BLOCK_ORDER } from '../components/builder/blockMeta'
import type { Block, Homestead } from '../types'
import { quoteOfDay } from './blockLogic'
import { sanitizeBlock, sanitizeTheme } from './blockSchema'
import { exportHtml } from './exportHtml'
import { newBlock } from './starter'

const hood = getNeighbourhood('soho')!
const NOW = new Date('2025-03-04T12:00:00')
const png = 'data:image/png;base64,iVBORw0KGgo='

const blocks: Block[] = [
  { id: 'n1', type: 'nowplaying', label: 'Now playing', text: 'Boards of Canada - Roygbiv' },
  { id: 'n2', type: 'quote', heading: 'Quote of the day', quotes: ['alpha quote', 'beta quote', 'gamma quote'] },
  { id: 'n3', type: 'mood', mood: 'Sleepy <b>', status: 'Third coffee' },
  { id: 'n4', type: 'countdown', label: 'Road trip', date: '2025-03-14' },
  { id: 'n5', type: 'recipe', title: 'Pancakes', serves: '4', time: '20 min', ingredients: ['2 eggs', '1 cup flour'], steps: 'Whisk.\nFry.' },
  { id: 'n6', type: 'bookmarks', heading: 'Shelf', items: [{ label: 'Good', url: 'https://example.com/a', note: 'my note' }, { label: 'Evil', url: 'javascript:alert(1)', note: '' }] },
  { id: 'n7', type: 'top8', heading: 'My Top 8', friends: [{ name: 'Sam', url: 'soho/sam' }, { name: 'Out', url: 'https://example.org/me' }, { name: 'Bad', url: 'javascript:alert(1)' }] },
  { id: 'n8', type: 'nowpage', heading: 'Now', items: [{ label: 'Reading', text: 'A long book' }] },
  { id: 'n9', type: 'poll', question: 'Best snack?', options: ['Crisps', 'Biscuits'] },
  { id: 'n10', type: 'guestmap', heading: 'Visitors from', places: ['Lisbon', 'Osaka'] },
  { id: 'n11', type: 'linkcard', title: 'Great song', url: 'https://open.spotify.com/track/1' },
  { id: 'n12', type: 'avatar', url: png, alt: 'Me in pixels' },
  { id: 'n13', type: 'buttons', heading: 'Wall', buttons: [{ text: 'Homestead', bg: '#112233', fg: '#ffffff', url: 'https://example.com' }, { text: 'Plain', bg: '#ffffff', fg: '#000000', url: '' }] },
  { id: 'n14', type: 'sound', label: 'chiptune' },
  { id: 'n15', type: 'divider', style: 'checker' },
]
const page: Homestead = {
  id: 'h1', neighbourhood: 'soho', name: 'tester', title: 'Tester', published: true, createdAt: '2025-01-01T00:00:00Z',
  theme: { pattern: 'grid', fontPair: 'press', accent: 0, updatedAt: '2025-02-03T09:00:00Z' }, blocks,
}
const html = exportHtml({ homestead: page, hood, guestbook: [], views: 1234, ring: [page], css: '', origin: 'https://homestead.test', now: NOW })

describe('exportHtml: new blocks', () => {
  it.each([
    ['nowplaying', 'Boards of Canada - Roygbiv'],
    ['quote', quoteOfDay(['alpha quote', 'beta quote', 'gamma quote'], NOW)!],
    ['mood', 'Sleepy &lt;b&gt;'],
    ['countdown', '10 days to go'],
    ['recipe', '2 eggs'],
    ['bookmarks', 'my note'],
    ['top8', 'https://homestead.test/soho/sam'],
    ['nowpage', 'A long book'],
    ['poll', 'Voting works on the live page.'],
    ['guestmap', 'Osaka'],
    ['linkcard', 'https://open.spotify.com/track/1'],
    ['avatar', png],
    ['buttons', 'Homestead'],
    ['sound', 'Sound is off in a saved copy'],
    ['divider', 'hs-div-checker'],
  ])('%s block is in the saved copy', (_t, text) => {
    expect(html).toContain(text)
  })
  it('keeps the quote of the day tied to the export date', () => {
    const next = exportHtml({ homestead: page, hood, guestbook: [], views: 1, ring: [page], css: '', origin: '', now: new Date('2025-03-05T12:00:00') })
    const today = quoteOfDay(['alpha quote', 'beta quote', 'gamma quote'], NOW)!
    expect(next).not.toContain(today)
    expect(next).toContain(quoteOfDay(['alpha quote', 'beta quote', 'gamma quote'], new Date('2025-03-05T12:00:00'))!)
  })
  it('drops unsafe links and keeps the file free of executable scripts', () => {
    expect(html.replace(/<script type="application\/ld\+json">[^<]*<\/script>/, '')).not.toMatch(/<script/i)
    expect(html).not.toMatch(/<iframe/i)
    expect(html).not.toMatch(/href="\s*javascript:/i)
    expect(html).not.toMatch(/\son[a-z]+=/i)
    expect(html).toContain('target="_blank"')
  })
  it('shows the last updated line and the visitor ribbon', () => {
    expect(html).toContain('Last updated')
    expect(html).toContain('2025-02-0')
    expect(html).toContain('Visitor no. 1,234')
  })
  it('does not include cursor trail or dial-up controls in a copy', () => {
    const on = exportHtml({ homestead: { ...page, theme: { ...page.theme, cursorTrail: true, dialup: true } }, hood, guestbook: [], views: 1, ring: [page], css: '', origin: '' })
    expect(on).not.toContain('Connecting at')
    expect(on).not.toContain('cursor-trail')
  })
})

describe('new block data', () => {
  it('every block type has a default that survives sanitising unchanged', () => {
    for (const t of BLOCK_ORDER) {
      const b = newBlock(t)
      const clean = sanitizeBlock(b)
      expect(clean, t).not.toBeNull()
      expect({ ...clean, id: 'x' }, t).toEqual({ ...b, id: 'x' })
    }
  })
  it('sanitising clips and rejects bad input', () => {
    expect((sanitizeBlock({ type: 'linkcard', title: 't', url: 'https://evil.test/x' }) as Block & { url: string }).url).toBe('')
    expect((sanitizeBlock({ type: 'avatar', url: 'data:image/png;base64,AAAA<', alt: '' }) as Block & { url: string }).url).toBe('')
    expect((sanitizeBlock({ type: 'avatar', url: 'https://example.com/a.png', alt: '' }) as Block & { url: string }).url).toBe('')
    const poll = sanitizeBlock({ type: 'poll', question: 'q', options: Array(9).fill('x') }) as Extract<Block, { type: 'poll' }>
    expect(poll.options).toHaveLength(5)
    const btn = sanitizeBlock({ type: 'buttons', buttons: [{ text: 'a'.repeat(40), bg: 'red', fg: '#FFF', url: 'x' }] }) as Extract<Block, { type: 'buttons' }>
    expect(btn.buttons[0]).toMatchObject({ bg: '#1a1a1a', fg: '#ffffff' })
    expect(btn.buttons[0].text).toHaveLength(16)
    const cd = sanitizeBlock({ type: 'countdown', label: 'x', date: '2025-13-40' }) as Extract<Block, { type: 'countdown' }>
    expect(cd.date).toBe('')
    expect(sanitizeBlock({ type: 'top8', friends: Array(20).fill({ name: 'a', url: 'soho/a' }) })).toMatchObject({ friends: expect.any(Array) })
  })
  it('theme options are off unless exactly true', () => {
    const fb = { pattern: 'plain', fontPair: 'press', accent: 0 } as const
    expect(sanitizeTheme({ ...fb, cursorTrail: 'yes', dialup: 1 }, fb)).toEqual(fb)
    expect(sanitizeTheme({ ...fb, cursorTrail: true, dialup: true, updatedAt: 'x' }, fb)).toEqual({ ...fb, cursorTrail: true, dialup: true })
  })
})
