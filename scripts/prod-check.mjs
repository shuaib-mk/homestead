// Checks the live deployment: headers/CSP, no CSP violations, images load, zero console errors at 390 and 1440.
// Run: node scripts/prod-check.mjs [baseUrl]   (default https://homesteadd.vercel.app)
import { chromium } from 'playwright'
const BASE = (process.argv[2] ?? 'https://homesteadd.vercel.app').replace(/\/$/, '')
const b = await chromium.launch()
const fails = []
const fail = (m) => { fails.push(m); console.log('FAIL', m) }
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } })
  const p = await ctx.newPage()
  const errs = []
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  p.on('pageerror', (e) => errs.push(String(e)))
  await p.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error('CSP violation: ' + e.violatedDirective + ' ' + e.blockedURI)))
  const res = await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  const hd = res.headers()
  for (const k of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) if (!hd[k]) fail(`${w}: missing header ${k}`)
  if (!/script-src 'self'/.test(hd['content-security-policy'] ?? '')) fail(`${w}: CSP script-src 'self' missing`)
  for (const path of ['/', '/explore', '/soho/lenses-by-mara', '/sunsetstrip/the-static-hearts', '/zzz/nope']) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' })
    await p.waitForTimeout(400)
    const broken = await p.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src))
    if (broken.length) fail(`${w} ${path}: broken images ${broken.join(', ')}`)
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    if (over) fail(`${w} ${path}: horizontal scroll`)
    console.log(w, path, 'ok', 'images checked')
  }
  const assets = await p.request.get(BASE + '/og.svg'); if (assets.status() !== 200) fail('og.svg status ' + assets.status())
  const cc = (await (await p.request.get(BASE + '/robots.txt')).headers())['content-type']
  console.log(w, 'robots content-type', cc)
  const real = errs.filter((e) => !/status of 404/.test(e) || /CSP/.test(e))
  console.log(w, 'console errors:', real)
  if (real.length) fail(`${w}: console errors`)
  await ctx.close()
}
await b.close()
console.log(fails.length ? 'PROD CHECK FAILED' : 'PROD CHECK OK')
process.exit(fails.length ? 1 : 0)
