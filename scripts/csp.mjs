// Proves the Content-Security-Policy from vercel.json does not break the app. Run after `npm run build`.
// `vite preview` serves the headers from vercel.json (see vite.config.ts), so this is the real policy.
// It fails on ANY CSP violation: a `securitypolicyviolation` event or a "Content Security Policy" / "Refused to"
// console message, across landing, explore, claim, builder and public pages at 390 and 1440 px.
// A self-check first injects an inline style attribute and an inline script and requires the detector to see both,
// so a green run cannot mean "the detector is deaf".
// What it does not prove: behaviour on Vercel itself (the headers are the same file, the server is not), and the
// Supabase origin (connect-src allows https://*.supabase.co but no project is configured here).
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { skipTour } from './no-tour.mjs'

const vercel = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const policy = Object.fromEntries(vercel.headers.flatMap((h) => h.headers.map(({ key, value }) => [key.toLowerCase(), value])))
console.log('style-src:', /style-src [^;]*/.exec(policy['content-security-policy'])[0])

const srv = spawn('npx', ['vite', 'preview', '--port', '4177'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4177'
const b = skipTour(await chromium.launch())
const violations = []; const errs = []
const watch = (p, tag) => {
  p.on('console', (m) => {
    const t = m.text()
    if (/Content Security Policy|Refused to|CSP violation/i.test(t)) violations.push(`${tag}: ${t}`)
    else if (m.type() === 'error' && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL)|Failed to load resource/.test(t)) errs.push(`${tag}: ${t}`)
  })
  p.on('pageerror', (e) => errs.push(`${tag}: ${e}`))
}
const newPage = async (vp, tag) => {
  const ctx = await b.newContext({ viewport: { width: vp, height: vp === 390 ? 844 : 900 } })
  const p = await ctx.newPage(); watch(p, tag)
  await p.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI} ${e.sample ?? ''}`)))
  return p
}
try {
  // 1. response headers
  const first = await (await b.newPage()).goto(B + '/')
  const h = first.headers()
  for (const k of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy']) {
    if (policy[k]) assert.equal(h[k], policy[k], `header ${k} is served as configured`)
  }
  // 2. the detector must see real violations
  const probe = await newPage(1440, 'selfcheck')
  await probe.goto(B + '/'); await probe.waitForTimeout(400)
  await probe.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<i style="color:red" id="probe-style">x</i>'); const s = document.createElement('script'); s.textContent = 'window.__x=1'; document.body.appendChild(s) })
  await probe.waitForTimeout(300)
  const seen = violations.splice(0).filter((v) => v.startsWith('selfcheck'))
  const wantsStyleBlock = !/style-src[^;]*'unsafe-inline'/.test(policy['content-security-policy'])
  assert.ok(seen.some((v) => /script-src/.test(v)), 'self-check: an inline script must be reported')
  if (wantsStyleBlock) assert.ok(seen.some((v) => /style-src/.test(v)), 'self-check: an inline style attribute must be reported')
  console.log(`self-check: detector saw ${seen.length} injected violation(s)`)

  for (const vp of [390, 1440]) {
    const tag = `@${vp}`
    const p = await newPage(vp, 'app' + tag)
    const go = async (path, wait = 600) => { await p.goto(B + path); await p.waitForTimeout(wait) }
    await go('/')
    await go('/explore', 900)
    await go('/new', 800)
    // claim flow: pick a hood, name it, claim, land in the builder
    const name = `csp-${vp}`
    await p.getByLabel('2. Choose a name').fill(name); await p.waitForTimeout(500)
    await p.getByRole('button', { name: 'Claim this address' }).click()
    await p.waitForURL(`**/build/**/${name}`, { timeout: 6000 })
    await p.waitForTimeout(800)
    // builder: every side panel, an editor, the ownership panel, rotation confirm, drag handle
    for (const tab of await p.getByRole('tab').all()) { await tab.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(200) }
    await p.getByRole('button', { name: /, edit$/ }).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300)
    const rotate = p.getByRole('button', { name: 'Make a new key and retire the old one' })
    if (await rotate.count()) { await rotate.click(); await p.waitForTimeout(200); await p.getByRole('button', { name: 'Keep the old key' }).click() }
    const handle = p.getByRole('button', { name: /^Drag to reorder/ }).first()
    if (await handle.count()) { await handle.focus(); await p.keyboard.press('Space'); await p.waitForTimeout(200); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(250); await p.keyboard.press('Space'); await p.waitForTimeout(400) }
    // public pages: sample pages, the new page, guestbook signing, text and box views
    for (const u of ['/siliconvalley/nullpointer', '/soho/lenses-by-mara', '/sunsetstrip/the-static-hearts', '/heartland/nana-june', '/enchantedforest/fern-and-flame']) await go(u, 700)
    const mine = (await p.evaluate(() => Object.keys(localStorage))).length
    assert.ok(mine > 0)
    await go('/soho/lenses-by-mara', 500)
    // styles set through the CSSOM must really apply, not just avoid a violation
    const applied = await p.evaluate(() => { const el = document.querySelector('.hs-page'); const c = getComputedStyle(el); return { bg: c.backgroundColor, accent: c.getPropertyValue('--hs-accent').trim(), attr: el.getAttribute('style') } })
    assert.notEqual(applied.bg, 'rgba(0, 0, 0, 0)', 'page background applied'); assert.match(applied.accent, /^#[0-9a-f]{6}$/i, 'theme variable applied')
    assert.equal(await p.evaluate(() => window.opener), null, 'no opener')
    await p.getByLabel('Your name').first().fill('Csp Tester'); await p.getByLabel('Message').first().fill('Checking the policy, nice page.')
    await p.getByRole('button', { name: /sign/i }).first().click(); await p.waitForTimeout(700)
    await go('/soho/lenses-by-mara/text', 400)
    await go('/soho/lenses-by-mara/box', 400)
    await go('/soho/does-not-exist', 400)
    await go('/nowhere', 400)
  }
  console.log('console errors:', errs)
  console.log('csp violations:', violations)
  assert.equal(violations.length, 0, 'CSP violations found')
  assert.equal(errs.length, 0, 'console errors found')
  console.log('csp.mjs: PASS')
} catch (e) {
  console.error('csp.mjs: FAIL', e.message); console.log('csp violations:', violations); console.log('console errors:', errs); process.exitCode = 1
} finally { await b.close(); srv.kill() }
