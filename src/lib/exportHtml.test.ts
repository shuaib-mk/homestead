import { describe, expect, it } from 'vitest'
import { getNeighbourhood } from '../data/neighbourhoods'
import type { Block, GuestbookEntry, Homestead } from '../types'
import { esc, exportHtml, styleToCss } from './exportHtml'

const hood = getNeighbourhood('soho')!
const blocks: Block[] = [
  { id: 'b1', type: 'header', title: 'Hi <b>there</b>', subtitle: 'Sub & more' },
  { id: 'b2', type: 'text', body: 'First para\n\nSecond "para"' },
  { id: 'b3', type: 'image', url: 'https://example.com/a.jpg', alt: 'A photo', caption: 'Cap' },
  { id: 'b4', type: 'gallery', images: [{ url: 'https://example.com/1.jpg', alt: 'one' }, { url: 'javascript:alert(1)', alt: 'bad' }] },
  { id: 'b5', type: 'linklist', heading: 'Links', links: [{ label: 'Good', url: 'https://example.com' }, { label: 'Evil', url: 'javascript:alert(1)' }] },
  { id: 'b6', type: 'guestbook', heading: 'Sign me' },
  { id: 'b7', type: 'counter', label: 'Visitors' },
  { id: 'b8', type: 'webring' },
  { id: 'b9', type: 'divider', style: 'zigzag' },
  { id: 'b10', type: 'construction', message: 'Hammering' },
  { id: 'b11', type: 'stamps', stamps: ['house', 'coffee', 'nope'] },
]
const page: Homestead = {
  id: 'h1', neighbourhood: 'soho', name: 'tester', title: 'Tester <page>', published: true, createdAt: '2025-01-01T00:00:00Z',
  theme: { pattern: 'grid', fontPair: 'typewriter', accent: 1 }, blocks,
}
const other: Homestead = { ...page, id: 'h2', name: 'other', title: 'Other', createdAt: '2025-02-01T00:00:00Z' }
const entries: GuestbookEntry[] = [{ id: 'e1', homesteadId: 'h1', author: '<i>Ann</i>', message: 'Lovely <script>x</script>', createdAt: '2025-03-04T10:00:00Z' }]
const html = exportHtml({ homestead: page, hood, guestbook: entries, views: 1234, ring: [page, other], css: '.hs-card{border:3px solid}', origin: 'https://homestead.test' })

describe('exportHtml', () => {
  it('is one standalone document with inline css', () => {
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('.hs-card{border:3px solid}')
    expect(html).not.toMatch(/<link[^>]+stylesheet/i)
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/\son[a-z]+=/i)
  })
  it('contains every block type', () => {
    for (const s of ['Sub &amp; more', 'First para', 'Second &quot;para&quot;', 'https://example.com/a.jpg', 'alt="A photo"', 'Cap', 'https://example.com/1.jpg',
      'Links', 'https://example.com', 'Sign me', 'Visitors', 'SoHo webring', 'hs-div-zigzag', 'Hammering', 'Home sweet home', 'Coffee']) {
      expect(html, s).toContain(s)
    }
  })
  it('renders exactly one h1, from the first header', () => {
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
  })
  it('escapes user content', () => {
    expect(html).toContain('Hi &lt;b&gt;there&lt;/b&gt;')
    expect(html).toContain('&lt;i&gt;Ann&lt;/i&gt;')
    expect(html).toContain('Lovely &lt;script&gt;x&lt;/script&gt;')
    expect(html).not.toContain('<b>there')
  })
  it('drops non-http urls', () => {
    expect(html).not.toContain('javascript:')
  })
  it('shows the counter value and guestbook date', () => {
    expect(html).toContain('aria-label="1,234"')
    expect(html).toContain('2025-03-04')
  })
  it('links the webring to live neighbours', () => {
    expect(html).toContain('https://homestead.test/soho/other')
  })
  it('applies the theme as css variables', () => {
    expect(html).toContain(`--hs-accent:${hood.palette[1]}`)
    expect(html).toContain('Courier Prime')
  })
  it('handles an empty page and a style-tag breakout in css', () => {
    const out = exportHtml({ homestead: { ...page, blocks: [] }, hood, guestbook: [], views: 0, ring: [], css: 'a{}</style><p>x</p>', origin: '' })
    expect(out).toContain('This page has no blocks yet.')
    expect(out).toContain('<h1 class="sr-only">')
    expect(out).not.toContain('</style><p>')
    expect(out.match(/<\/style>/g)).toHaveLength(1)
  })
})

describe('helpers', () => {
  it('esc handles quotes', () => expect(esc(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;'))
  it('styleToCss kebab-cases but keeps custom properties', () => {
    expect(styleToCss({ backgroundColor: 'red', '--hs-main': '#fff', skip: undefined })).toBe('background-color:red;--hs-main:#fff')
  })
})

describe('exportHtml XSS safety', () => {
  const evil = '"><img src=x onerror=alert(1)><script>alert(2)</script>'
  const bad: Homestead = {
    ...page, title: evil,
    blocks: [
      { id: 'x1', type: 'header', title: evil, subtitle: evil },
      { id: 'x2', type: 'text', body: evil },
      { id: 'x3', type: 'image', url: 'javascript:alert(1)', alt: evil, caption: evil },
      { id: 'x4', type: 'linklist', heading: evil, links: [{ label: evil, url: 'JaVaScRiPt:alert(1)' }, { label: 'q', url: 'https://a.b/"onmouseover="alert(1)' }, { label: 'p', url: '//evil.example' }] },
      { id: 'x5', type: 'guestbook', heading: evil },
      { id: 'x6', type: 'construction', message: evil },
    ],
  }
  const out = exportHtml({ homestead: bad, hood, guestbook: [{ id: 'g', homesteadId: 'h1', author: evil, message: evil, createdAt: '2025-03-04T10:00:00Z' }], views: 1, ring: [bad], css: '', origin: 'https://homestead.test' })
  it('never emits live script tags, injected elements, event handlers or unsafe hrefs', () => {
    expect(out).not.toMatch(/<script/i)
    expect(out).not.toMatch(/<img[^>]+src="?x/i)
    // Drop quoted attribute values (escaped payload text may sit there harmlessly), then look for real handlers.
    const bare = out.replace(/"[^"]*"/g, '""')
    expect(bare).not.toMatch(/<[^>]+\son[a-z]+=/i)
    expect(out).not.toMatch(/href="\s*(javascript|data|vbscript):/i)
    expect(out).not.toMatch(/href="\/\//)
    expect(out).toContain('&lt;script&gt;')
  })
})

describe('exportHtml: builder v2 features', () => {
  const v2blocks: Block[] = [
    { id: 'c1', type: 'columns', side: 'right', url: 'https://example.com/c.jpg', alt: 'Side pic', body: 'Words <b>here</b>' },
    { id: 'c2', type: 'text', body: 'Coloured', bg: '#16301f', space: 'roomy' },
    { id: 'c3', type: 'text', body: 'Hostile', bg: 'red;background:url(//evil)' as string },
    { id: 'c4', type: 'image', url: 'data:image/jpeg;base64,/9j/4AAQ', alt: 'Dropped', caption: '' },
    { id: 'c5', type: 'image', url: 'data:image/svg+xml;base64,AAAA', alt: 'Svg', caption: '' },
  ]
  const p2: Homestead = { ...page, blocks: v2blocks, theme: { pattern: 'netscape', fontPair: 'netscape', accent: 0, customAccent: '#ffd23f' } }
  const out = exportHtml({ homestead: p2, hood, guestbook: [], views: 1, ring: [p2], css: '', origin: 'https://homestead.test' })
  it('renders the two-column block with escaping and the side class', () => {
    expect(out).toContain('@2xl:[&>*:first-child]:order-2')
    expect(out).toContain('Words &lt;b&gt;here&lt;/b&gt;')
    expect(out).toContain('https://example.com/c.jpg')
  })
  it('applies validated colour and spacing overrides and drops hostile ones', () => {
    expect(out).toContain('class="hs-sp-roomy hs-override" style="--hs-bg:#16301f;--hs-bg-text:#ffffff"')
    expect(out).not.toContain('evil')
  })
  it('keeps uploaded raster data urls but not svg', () => {
    expect(out).toContain('src="data:image/jpeg;base64,/9j/4AAQ"')
    expect(out).not.toContain('image/svg')
  })
  it('uses the custom accent and the Netscape theme with system fonts only', () => {
    expect(out).toContain('--hs-accent:#ffd23f')
    expect(out).toContain('--hs-heading:&quot;Times New Roman&quot;')
    expect(out).toContain('background-color:#c0c0c0')
  })
})

describe('community in the saved copy', () => {
  const gb: GuestbookEntry[] = [
    { id: 'e1', homesteadId: 'h1', author: 'Older', message: 'Old note', createdAt: '2025-03-01T10:00:00Z' },
    { id: 'e2', homesteadId: 'h1', author: 'Pinned', message: 'Pinned note', createdAt: '2025-02-01T10:00:00Z', pinned: true, reply: 'Thanks <b>so</b> much' },
    { id: 'e3', homesteadId: 'h1', author: 'Rude', message: 'Hidden note', createdAt: '2025-03-05T10:00:00Z', hidden: true },
  ]
  const out = exportHtml({ homestead: page, hood, guestbook: gb, views: 1, ring: [page, other], css: '', origin: 'https://homestead.test' })
  it('leaves hidden entries out, pins first and includes escaped owner replies', () => {
    expect(out).not.toContain('Hidden note')
    expect(out.indexOf('Pinned note')).toBeLessThan(out.indexOf('Old note'))
    expect(out).toContain('Owner reply:')
    expect(out).toContain('Thanks &lt;b&gt;so&lt;/b&gt; much')
  })
  it('Random link: a real page in a big ring, a clear label otherwise', () => {
    const ring = ['a', 'b', 'c', 'd'].map((n, i) => ({ ...page, id: `r${i}`, name: n, createdAt: `2025-01-0${i + 1}T00:00:00Z` }))
    const big = exportHtml({ homestead: ring[0], hood, guestbook: [], views: 1, ring, css: '', origin: 'https://homestead.test' })
    expect(big).toContain('href="https://homestead.test/soho/c"')
    expect(big).toContain('Another stop')
    expect(html).toContain('Browse the neighbourhood')
    expect(html).toContain('https://homestead.test/explore?hood=soho')
  })
})
