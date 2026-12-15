// Layout checker. Visits every route and key state at many viewport sizes and flags layout defects.
//   node scripts/layout.mjs [--ci] [--widths 390,1440] [--modes normal,landscape,reduced,contrast,zoom] [--out docs/layout-report] [--no-fail]
// --ci is the fast subset (widths 320,390,540,1440 plus 844x390 landscape, about 6 minutes with --jobs 2 in the sandbox); the default is the full pass (roughly 20 minutes).
// Run after `npm run build`. Deterministic: animations and transitions off, fonts awaited, Math.random seeded, fixed demo data.
// Per page it flags: horizontal page overflow, elements partly outside the viewport horizontally, overlapping text or art,
// text clipped by overflow hidden, touch targets under 44px, and SVG shapes cut by the viewBox edge.
// Deliberate overlaps opt out with a data-layout-overlap-ok attribute on the element (or any ancestor). Deliberate svg bleed
// uses the same attribute on the svg or the shape. Exit code is 1 when anything is flagged.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { skipTour } from './no-tour.mjs'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const CI = process.argv.includes('--ci')
const WIDTHS = (arg('widths', CI ? '320,390,540,1440' : '320,360,390,430,540,640,768,820,1024,1280,1440,1920')).split(',').map(Number)
const MODES = arg('modes', CI ? 'normal,landscape' : 'normal,landscape,reduced,contrast,zoom').split(',')
const JOBS = Number(arg('jobs', 4))
const OUT = arg('out', 'docs/layout-report')
const PORT = 4189
const B = `http://localhost:${PORT}`
const SAMPLES = ['siliconvalley/nullpointer', 'soho/lenses-by-mara', 'sunsetstrip/the-static-hearts', 'heartland/nana-june', 'enchantedforest/fern-and-flame']
const MARK = 'layout-test'

// One entry per viewport to visit: { id, w, h, opts }
const H = (w) => (w < 640 ? 800 : w < 1024 ? 900 : 900)
const viewports = []
if (MODES.includes('normal')) for (const w of WIDTHS) viewports.push({ id: `${w}`, w, h: H(w), opts: {} })
if (MODES.includes('landscape')) viewports.push({ id: '844x390 landscape', w: 844, h: 390, opts: { isMobile: true, hasTouch: true } })
if (MODES.includes('reduced')) for (const w of [390, 1440]) viewports.push({ id: `${w} reduced-motion`, w, h: H(w), opts: { reducedMotion: 'reduce' } })
if (MODES.includes('contrast')) for (const w of [390, 1440]) viewports.push({ id: `${w} high-contrast`, w, h: H(w), opts: { contrast: 'more' } })
if (MODES.includes('zoom')) for (const w of [1280, 640]) viewports.push({ id: `${w} zoom200 (${w / 2}px)`, w: w / 2, h: 450, opts: {} })

/** Runs in the page. Returns an array of { kind, sel, text, detail }. */
function inspect() {
  const out = []
  const vw = window.innerWidth
  const ok = (el) => !!el.closest('[data-layout-overlap-ok], .hs-digit')
  const sel = (el) => {
    const parts = []
    for (let e = el; e && e.nodeType === 1 && parts.length < 3 && e !== document.body; e = e.parentElement) {
      const c = typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter((x) => x && !/[:\[\]/]/.test(x)).slice(0, 2).join('.') : ''
      parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (c ? '.' + c : ''))
    }
    return parts.join(' > ')
  }
  const txt = (el) => (el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)
  const add = (kind, el, detail) => out.push({ kind, sel: sel(el), text: txt(el), detail })
  const visible = (el) => {
    const r = el.getBoundingClientRect(); if (r.width <= 1 || r.height <= 1) return false
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false
      if (e.hasAttribute('inert')) return false
    }
    const cd = el.closest('details:not([open])'); if (cd && !el.closest('summary')) return false
    return !el.closest('.confetti, .sr-only, [data-layout-skip]')
  }
  // A full-screen overlay (modal, bottom sheet, success screen) covers the page. Only its own content is judged then.
  const overlay = [...document.body.querySelectorAll('[aria-modal="true"], [role="dialog"], div.fixed')].find((e) => {
    const cs = getComputedStyle(e); if (cs.position !== 'fixed') return false
    const r = e.getBoundingClientRect(); return (e.getAttribute('aria-modal') === 'true' || e.getAttribute('role') === 'dialog' || (r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95)) && r.width > 1 && r.height > 1
  })
  const covered = (el) => !!overlay && !overlay.contains(el)
  const floating = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return true } return false }
  const clippers = (el) => {
    const list = []
    for (let e = el.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') list.push({ e, x: cs.overflowX !== 'visible', y: cs.overflowY !== 'visible' })
    }
    return list
  }
  /** Part of a rect that is visible after clipping by overflow ancestors; null when fully clipped. */
  const clipRect = (el, r) => {
    let { left, right, top, bottom } = r
    for (const c of clippers(el)) {
      const b = c.e.getBoundingClientRect()
      if (c.x) { left = Math.max(left, b.left); right = Math.min(right, b.right) }
      if (c.y) { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom) }
    }
    return right - left > 1 && bottom - top > 1 ? { left, right, top, bottom } : null
  }

  // 1. page horizontal overflow
  const de = document.documentElement
  if (de.scrollWidth > vw) out.push({ kind: 'page-overflow-x', sel: 'html', text: '', detail: `scrollWidth ${de.scrollWidth} > innerWidth ${vw}` })

  const all = [...document.body.querySelectorAll('*')].filter((e) => !(e instanceof SVGElement) || e.tagName === 'svg')
  const inSvg = (e) => !!e.closest('svg') && e.tagName !== 'svg'

  // 2. partly outside the viewport horizontally
  for (const el of all) {
    if (inSvg(el) || !visible(el) || ok(el)) continue
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || /^(svg|img|button|a|input|select|textarea)$/i.test(el.tagName)
    if (!own) continue
    const r = el.getBoundingClientRect()
    if (r.right <= vw + 1 && r.left >= -1) continue
    if (clippers(el).some((c) => c.x)) continue
    if (getComputedStyle(el).position === 'fixed' && r.left >= vw) continue
    add('outside-viewport', el, `left ${Math.round(r.left)} right ${Math.round(r.right)} viewport ${vw}`)
  }

  // 3. text clipped by overflow hidden/clip
  for (const el of all) {
    if (inSvg(el) || el.tagName === 'svg' || !visible(el) || ok(el)) continue
    const cs = getComputedStyle(el)
    const hx = cs.overflowX === 'hidden' || cs.overflowX === 'clip'; const hy = cs.overflowY === 'hidden' || cs.overflowY === 'clip'
    if (!hx && !hy) continue
    if (!(el.textContent || '').trim()) continue
    const cw = el.clientWidth, ch = el.clientHeight
    if (cs.textOverflow === 'ellipsis' || cs.webkitLineClamp !== 'none' && cs.webkitLineClamp !== undefined && cs.display === '-webkit-box') {
      if (el.scrollWidth > cw * 2 && cs.textOverflow === 'ellipsis') add('text-truncated', el, `shows under half: scrollWidth ${el.scrollWidth}, clientWidth ${cw}`)
    } else if (hx && el.scrollWidth > cw + 1) add('text-clipped', el, `scrollWidth ${el.scrollWidth} > clientWidth ${cw}`)
    else if (hy && el.scrollHeight > ch + 1) add('text-clipped', el, `scrollHeight ${el.scrollHeight} > clientHeight ${ch}`)
    // a text child whose box falls partly outside this clipping box
    else {
      const b = el.getBoundingClientRect()
      for (const c of el.querySelectorAll('*')) {
        if (c instanceof SVGElement || !visible(c)) continue
        if (![...c.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
        if (c.closest('[data-layout-overlap-ok], .hs-digit')) continue
        const r = c.getBoundingClientRect()
        const cutX = hx && (r.left < b.left - 1 || r.right > b.right + 1) && r.right > b.left && r.left < b.right
        const cutY = hy && (r.top < b.top - 1 || r.bottom > b.bottom + 1) && r.bottom > b.top && r.top < b.bottom
        if (cutX || cutY) { add('text-clipped', c, `cut by ${sel(el)}`); break }
      }
    }
  }

  // 4. overlaps: text line boxes and media (svg/img) boxes
  const items = []
  for (const el of all) {
    if (inSvg(el) || !visible(el) || ok(el) || covered(el)) continue
    if (el.tagName === 'svg' || el.tagName === 'IMG') {
      if (el.closest('button, a, label, summary, [role="button"], [role="tab"]')) continue
      const r = el.getBoundingClientRect(); if (r.width < 24 || r.height < 24) continue
      const cr = clipRect(el, r); if (cr) items.push({ el, media: true, r: cr })
      continue
    }
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue
      const rg = document.createRange(); rg.selectNodeContents(n)
      for (const r of rg.getClientRects()) {
        if (r.width < 2 || r.height < 2) continue
        const cr = clipRect(el, r); if (cr) items.push({ el, media: false, r: cr })
      }
    }
  }
  const seen = new Set()
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j]
      if (!a.media && !b.media && a.el === b.el) continue
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue
      if (a.media && b.media) continue
      if (floating(a.el) !== floating(b.el)) continue
      const area = inter(a.r, b.r); if (area < 16) continue
      const small = Math.min((a.r.right - a.r.left) * (a.r.bottom - a.r.top), (b.r.right - b.r.left) * (b.r.bottom - b.r.top))
      if (area < small * 0.1) continue
      const key = sel(a.el) + '|' + sel(b.el)
      if (seen.has(key)) continue
      seen.add(key)
      add(a.media || b.media ? 'overlap-art-text' : 'overlap-text', a.media ? b.el : a.el, `with ${sel(a.media ? a.el : b.el)} ${txt(a.media ? a.el : b.el)}`.trim())
    }
  }

  // 5. touch targets
  const targets = document.body.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=link], summary')
  for (const el of targets) {
    if (!visible(el) || ok(el)) continue
    let r = el.getBoundingClientRect()
    if (el.tagName === 'INPUT' && /checkbox|radio/.test(el.type)) { const l = el.closest('label'); if (l) r = l.getBoundingClientRect() }
    if (r.right < 0 || r.left > vw) continue
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') {
      const p = el.closest('p, li, dd, td, blockquote, figcaption'); if (p && (p.textContent || '').trim().length > (el.textContent || '').trim().length + 3) continue
    }
    if (r.width < 43.5 || r.height < 43.5) add('touch-target', el, `${Math.round(r.width)}x${Math.round(r.height)}`)
  }

  // 6. svg shapes cut by the viewBox edge
  for (const svg of document.querySelectorAll('svg[viewBox]')) {
    if (!visible(svg) || ok(svg) || svg.closest('button, a, label')) continue
    const vb = svg.viewBox.baseVal; if (!vb || !vb.width) continue
    const m = svg.getScreenCTM(); if (!m) continue
    const x0 = m.e + vb.x * m.a, y0 = m.f + vb.y * m.d, x1 = x0 + vb.width * m.a, y1 = y0 + vb.height * m.d
    const tol = 1.5
    for (const s of svg.querySelectorAll('path, circle, ellipse, rect, polygon, polyline, line, text')) {
      if (s.closest('defs, clipPath, mask, pattern, symbol, [data-layout-overlap-ok], .hs-digit')) continue
      const r = s.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue
      const spansX = r.left <= x0 + tol && r.right >= x1 - tol, spansY = r.top <= y0 + tol && r.bottom >= y1 - tol
      const cutL = r.left < x0 - tol && r.right > x0 + tol && !spansX, cutR = r.right > x1 + tol && r.left < x1 - tol && !spansX
      const cutT = r.top < y0 - tol && r.bottom > y0 + tol && !spansY, cutB = r.bottom > y1 + tol && r.top < y1 - tol && !spansY
      if (cutL || cutR || cutT || cutB) add('svg-cut', s, `${s.tagName} cut ${[cutL && 'left', cutR && 'right', cutT && 'top', cutB && 'bottom'].filter(Boolean).join('+')} in ${sel(svg)}`)
    }
  }
  return out
}


// Hostile content: very long names, unbroken words, long URLs, broken images, 50-char guestbook names and many blocks.
// Seeded through localStorage after the app has created its demo data, so no app code is special-cased.
const LONG = 'Supercalifragilisticexpialidocious'.repeat(3)
const URL_LONG = 'https://example.com/' + 'a-very-long-path-segment/'.repeat(8) + '?q=' + 'x'.repeat(80)
const BROKEN = 'https://images.invalid/missing-'
const SENT = 'This sentence is deliberately long so that it has to wrap over several lines inside narrow cards and columns without clipping anything'
const HOSTILE_BLOCKS = [
  { type: 'header', title: LONG, subtitle: SENT + ' ' + LONG },
  { type: 'text', body: SENT + '\n\n' + LONG + '\n\n' + URL_LONG },
  { type: 'image', url: BROKEN + 'one.png', alt: LONG, caption: SENT },
  { type: 'gallery', images: [1, 2, 3, 4, 5, 6].map((n) => ({ url: BROKEN + n + '.png', alt: 'Broken ' + n })) },
  { type: 'linklist', heading: LONG, links: [{ label: LONG, url: URL_LONG }, { label: 'Short', url: 'https://example.com' }] },
  { type: 'guestbook', heading: LONG },
  { type: 'counter', label: LONG },
  { type: 'webring' },
  { type: 'divider', style: 'wave' },
  { type: 'construction', message: SENT },
  { type: 'stamps', stamps: ['star', 'heart', 'fire', 'cool', 'skull', 'rocket', 'ghost', 'bolt'] },
  { type: 'columns', side: 'left', url: BROKEN + 'col.png', alt: LONG, body: SENT + ' ' + LONG },
  { type: 'nowplaying', label: LONG, text: SENT },
  { type: 'quote', heading: LONG, quotes: [SENT, LONG] },
  { type: 'mood', mood: LONG, status: SENT },
  { type: 'countdown', label: LONG, date: '2099-01-01' },
  { type: 'recipe', title: LONG, serves: LONG, time: LONG, ingredients: [LONG, SENT, '1 cup'], steps: SENT + '\n' + LONG },
  { type: 'bookmarks', heading: LONG, items: [{ label: LONG, url: URL_LONG, note: SENT }] },
  { type: 'top8', heading: LONG, friends: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ name: n % 2 ? LONG : 'Friend ' + n, url: URL_LONG })) },
  { type: 'nowpage', heading: LONG, items: [{ label: LONG, text: SENT }] },
  { type: 'poll', question: SENT + ' ' + LONG, options: [LONG, SENT, 'Yes'] },
  { type: 'guestmap', heading: LONG, places: [LONG, 'Paris', SENT] },
  { type: 'linkcard', title: LONG, url: URL_LONG },
  { type: 'avatar', url: BROKEN + 'av.png', alt: LONG },
  { type: 'buttons', heading: LONG, buttons: [{ text: LONG, bg: '#ffd23f', fg: '#1a1a1a', url: URL_LONG }, { text: 'Short', bg: '#1a1a1a', fg: '#ffffff', url: 'https://example.com' }] },
  { type: 'sound', label: LONG },
  ...Array.from({ length: 30 }, (_, i) => ({ type: 'text', body: `Block ${i + 1}. ${SENT}` })),
].map((b, i) => ({ id: 'hostile-' + i, ...b }))
/** Runs in the page: adds hostile pages (and 50-char guestbook names) to the demo store. Returns the ids. */
function seedHostile({ blocks, long }) {
  const P = 'homestead:v1:'
  const rd = (k, f) => { try { return JSON.parse(localStorage.getItem(P + k)) ?? f } catch { return f } }
  const hs = rd('homesteads', []).filter((h) => !h.id.startsWith('hostile'))
  const page = (hood, name, title, extra = {}) => ({ id: 'hostile-' + name, neighbourhood: hood, name, title, published: true, createdAt: '2026-01-01T00:00:00.000Z',
    theme: { pattern: 'plain', fontPair: 'press', accent: 0 }, blocks: [], ...extra })
  const longName = 'abcdefghijklmnopqrstuvwx'
  hs.push(page('motorcity', longName, long + ' ' + long, { blocks }))
  hs.push(page('soho', 'empty-page', ''))
  localStorage.setItem(P + 'homesteads', JSON.stringify(hs))
  const gb = rd('guestbook', []).filter((e) => !e.id.startsWith('hostile'))
  for (let i = 0; i < 6; i++) gb.push({ id: 'hostile-gb' + i, homesteadId: 'hostile-' + longName, author: 'N'.repeat(50) + i, message: long + ' ' + 'word '.repeat(30), createdAt: '2026-02-0' + (i + 1) + 'T10:00:00.000Z' })
  localStorage.setItem(P + 'guestbook', JSON.stringify(gb))
  return longName
}

const STYLE = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}'
const INIT = `(() => { let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
  const add = () => { const st = document.createElement('style'); st.textContent = ${JSON.stringify(STYLE)}; document.documentElement.appendChild(st) }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', add) : add() })()`

const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
let srvExit = null
srv.on('exit', (code) => { srvExit = code })
for (let i = 0; ; i++) {
  if (srvExit !== null) { console.error(`vite preview exited with code ${srvExit} (is port ${PORT} taken, or is dist missing?)`); process.exit(1) }
  if (await fetch(B).then((r) => r.ok, () => false)) break
  if (i > 120) { srv.kill(); console.error(`vite preview did not answer on ${B} within 30 s`); process.exit(1) }
  await new Promise((r) => setTimeout(r, 250))
}
const b = skipTour(await chromium.launch())
const raw = await chromium.launch()
const findings = [] // { vp, state, kind, sel, text, detail }
const stateErrors = []
const counts = new Map()

async function settle(p) {
  await p.waitForLoadState('networkidle').catch(() => {})
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(200)
}
async function check(p, vp, state) {
  await settle(p)
  const res = await p.evaluate(inspect)
  const seen = new Set()
  for (const f of res) { const k = `${f.kind}|${f.sel}|${f.text}|${f.detail}`; if (!seen.has(k)) { seen.add(k); findings.push({ vp: vp.id, state, ...f }) } }
  counts.set(vp.id, (counts.get(vp.id) ?? 0) + seen.size)
}
async function attempt(vp, state, fn) {
  try { await fn() } catch (e) {
    const msg = String(e.message ?? e).split('\n')[0].slice(0, 160)
    stateErrors.push({ vp: vp.id, state, msg }); findings.push({ vp: vp.id, state, kind: 'state-failed', sel: '', text: '', detail: msg }); counts.set(vp.id, (counts.get(vp.id) ?? 0) + 1)
  }
}

try {
  const visit = async (vp) => {
    console.log(`viewport ${vp.id}`)
    const mk = (browser) => browser.newContext({ viewport: { width: vp.w, height: vp.h }, bypassCSP: true, ...vp.opts })
    const ctx = await mk(b); await ctx.addInitScript(INIT); await ctx.route('**://images.invalid/**', (r) => r.abort())
    const p = await ctx.newPage()
    const go = async (u) => { await p.goto(B + u) }
    const at = (state, u, prep) => attempt(vp, state, async () => { if (u) await go(u); if (prep) await prep(); await check(p, vp, state) })
    const narrow = vp.w < 1024
    const tab = async (t) => { if (narrow) { await p.getByRole('tab', { name: t, exact: true }).click(); await p.waitForTimeout(250) } }

    await at('landing', '/')
    await at('explore', '/explore')
    await at('explore filtered', '/explore?hood=soho&sort=visited')
    await at('explore empty', '/explore?q=zzzqq')
    await at('claim', '/new')
    await at('claim name free', '/new', async () => { await p.getByLabel('2. Choose a name').fill('layout-probe'); await p.getByText(/is free/).waitFor() })
    await at('claim name taken', '/new', async () => { await p.getByLabel('2. Choose a name').fill('lenses-by-mara'); await p.getByText(/taken/i).first().waitFor() })
    await at('claim name invalid', '/new', async () => { await p.getByLabel('2. Choose a name').fill('A_'); await p.waitForTimeout(400) })
    await at('claim success', '/new', async () => {
      await p.getByLabel('2. Choose a name').fill(MARK); await p.getByText(/is free/).waitFor()
      await p.getByRole('button', { name: 'Claim this address' }).click(); await p.getByText('Welcome home').waitFor()
    })
    await attempt(vp, 'claim success wait', async () => { await p.waitForURL(/\/build\//, { timeout: 8000 }) })
    for (const s of SAMPLES) await at(`public ${s}`, '/' + s)
    await at('public text view', '/soho/lenses-by-mara/text')
    await at('public box view', '/soho/lenses-by-mara/box')
    await at('public own page', `/soho/${MARK}`)
    await at('404 page', '/zzz/yyy')
    await at('404 unknown route', '/nope/a/b/c')
    await at('built-with-kiro', '/built-with-kiro')
    await at('built-with-kiro open', '/built-with-kiro', async () => { await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true))) })
    await at('errors', '/errors')
    await at('ownership gate', '/build/soho/lenses-by-mara')

    // Hostile fixtures: seeded into the demo store, then the pages are visited and checked
    const hostileName = await p.evaluate(seedHostile, { blocks: HOSTILE_BLOCKS, long: LONG })
    await at('hostile public page', `/motorcity/${hostileName}`)
    await at('hostile text view', `/motorcity/${hostileName}/text`)
    await at('hostile box view', `/motorcity/${hostileName}/box`)
    await at('hostile empty title', '/soho/empty-page')
    await at('hostile explore', '/explore')
    await at('hostile explore filtered', '/explore?hood=motorcity')

    // Builder (own page, claimed above in this context)
    await at('builder', `/build/soho/${MARK}`, async () => { await p.getByTestId('preview-frame').waitFor().catch(() => p.waitForTimeout(500)) })
    await at('builder blocks', null, async () => { await tab('Blocks') })
    await at('builder insert palette', null, async () => { await tab('Blocks'); await p.getByRole('button', { name: 'Insert a block at the top' }).click(); await p.waitForTimeout(250) })
    await attempt(vp, 'builder insert cancel', async () => { await p.getByRole('button', { name: 'Cancel insert' }).click() })
    await at('builder export menu', null, async () => { await tab('Blocks'); await p.getByRole('button', { name: 'More export options' }).click(); await p.waitForTimeout(250) })
    await attempt(vp, 'builder export close', async () => { await p.keyboard.press('Escape') })
    if (narrow) {
      await at('builder edit sheet', null, async () => { await tab('Edit') })
      await at('builder theme', null, async () => { await p.keyboard.press('Escape').catch(() => {}); await tab('Theme') })
      await at('builder preview', null, async () => { await tab('Preview') })
      await at('builder preview phone frame', null, async () => { await p.getByRole('button', { name: 'Mobile', exact: true }).click() })
    } else {
      await at('builder inspector', null, async () => { await p.getByRole('tab', { name: 'Selected block' }).click() })
      await at('builder theme gallery', null, async () => { await p.getByRole('tab', { name: 'Theme', exact: true }).click() })
      await at('builder preview phone frame', null, async () => { await p.getByRole('button', { name: 'Mobile', exact: true }).click() })
    }
    // Builder with hostile content on the page the context owns
    await attempt(vp, 'builder hostile seed', async () => {
      await p.evaluate(({ blocks, mark, long }) => {
        const k = 'homestead:v1:homesteads'; const all = JSON.parse(localStorage.getItem(k))
        for (const h of all) if (h.name === mark) { h.blocks = blocks; h.title = long }
        localStorage.setItem(k, JSON.stringify(all))
      }, { blocks: HOSTILE_BLOCKS, mark: MARK, long: LONG })
    })
    await at('builder hostile', `/build/soho/${MARK}`, async () => { await p.getByTestId('preview-frame').waitFor().catch(() => p.waitForTimeout(500)) })
    await at('builder hostile blocks', null, async () => { await tab('Blocks') })
    await at('builder hostile select block', null, async () => { await p.getByRole('button', { name: /^Open editor for .* block$/ }).nth(4).click(); await p.waitForTimeout(300) })
    // The exported single HTML file of the hostile page, opened from disk (no app, no network): same checks
    await attempt(vp, 'exported hostile html', async () => {
      await p.goto(B + `/build/soho/${MARK}`); await p.getByTestId('preview-frame').waitFor().catch(() => p.waitForTimeout(500))
      const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export my page' }).click()])
      const file = resolve(`${OUT}-export-${vp.id.replace(/\W+/g, '_')}.html`); mkdirSync(dirname(file), { recursive: true }); await dl.saveAs(file)
      await p.goto('file://' + file); await check(p, vp, 'exported hostile html'); rmSync(file, { force: true })
    })
    await ctx.close()

    // First-run tour needs a profile that has not seen it
    const tctx = await mk(raw); await tctx.addInitScript(INIT); await tctx.route('**://images.invalid/**', (r) => r.abort()); const tp = await tctx.newPage()
    await attempt(vp, 'builder tour', async () => {
      await tp.goto(B + '/new'); await tp.getByLabel('2. Choose a name').fill('layout-tour'); await tp.getByText(/is free/).waitFor()
      await tp.getByRole('button', { name: 'Claim this address' }).click(); await tp.waitForURL(/\/build\//, { timeout: 8000 }); await tp.getByTestId('tour').waitFor()
      await check(tp, vp, 'builder tour')
    })
    await tctx.close()
  }
  // Viewports are independent, so a small pool of them runs at once (--jobs, default 4). The report is sorted afterwards.
  const queue = [...viewports]
  await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, async () => { for (let vp; (vp = queue.shift()); ) await visit(vp) }))
} finally { await b.close(); await raw.close(); srv.kill() }

// Report, deterministic ordering and no timestamps
const order = (a, b2) => (a < b2 ? -1 : a > b2 ? 1 : 0)
findings.sort((a, c) => order(`${a.vp}|${a.state}|${a.kind}|${a.sel}|${a.text}|${a.detail}`, `${c.vp}|${c.state}|${c.kind}|${c.sel}|${c.text}|${c.detail}`))
const byKind = {}; for (const f of findings) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1
const perVp = viewports.map((v) => [v.id, counts.get(v.id) ?? 0])
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(`${OUT}.json`, JSON.stringify({ total: findings.length, perViewport: Object.fromEntries(perVp), byKind, findings }, null, 1) + '\n')
const md = ['# Layout report', '', `Total findings: ${findings.length}`, '', '| Viewport | Findings |', '|---|---|', ...perVp.map(([k, n]) => `| ${k} | ${n} |`), '', '| Kind | Findings |', '|---|---|',
  ...Object.entries(byKind).sort().map(([k, n]) => `| ${k} | ${n} |`), '', '## Findings', '',
  ...findings.map((f) => `- [${f.vp}] ${f.state}: **${f.kind}** \`${f.sel}\` "${f.text}" ${f.detail}`)]
writeFileSync(`${OUT}.md`, md.join('\n') + '\n')
console.log('per viewport:', Object.fromEntries(perVp)); console.log('by kind:', byKind); console.log(`total findings: ${findings.length}; report: ${OUT}.md`)
process.exit(findings.length && !process.argv.includes('--no-fail') ? 1 : 0)
