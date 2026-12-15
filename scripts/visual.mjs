// Visual regression: screenshots key pages at 390 and 1440 and compares them with the committed baselines in
// docs/visual/. Run after `npm run build`.   node scripts/visual.mjs            compare (exit 1 on difference)
//                                            node scripts/visual.mjs --update   rewrite the baselines
// Method: viewport screenshots with reduced motion, a fixed clock, and the Google Fonts request blocked so every
// machine falls back to the same local fonts. A pixel counts as different when any RGB channel differs by more than
// CHANNEL; a page fails when more than MAX_RATIO of its pixels differ. Diff images go to docs/visual/diff/ (git-ignored).
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { skipTour } from './no-tour.mjs'
const CHANNEL = 24
const MAX_RATIO = 0.01
const update = process.argv.includes('--update')
const dir = new URL('../docs/visual/', import.meta.url)
const diffDir = new URL('diff/', dir)
mkdirSync(dir, { recursive: true })
const srv = spawn('npx', ['vite', 'preview', '--port', '4177'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4177'
const b = skipTour(await chromium.launch()); const problems = []

/** Returns { ratio, diff } for two same-size PNG buffers; differing sizes count as a full mismatch. */
export function compare(a, c) {
  const A = PNG.sync.read(a), C = PNG.sync.read(c)
  if (A.width !== C.width || A.height !== C.height) return { ratio: 1, diff: null, note: `size ${A.width}x${A.height} vs ${C.width}x${C.height}` }
  const out = new PNG({ width: A.width, height: A.height }); let n = 0
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - C.data[i]), Math.abs(A.data[i + 1] - C.data[i + 1]), Math.abs(A.data[i + 2] - C.data[i + 2]))
    const bad = d > CHANNEL; if (bad) n++
    out.data[i] = bad ? 255 : A.data[i] >> 1; out.data[i + 1] = bad ? 0 : A.data[i + 1] >> 1; out.data[i + 2] = bad ? 0 : A.data[i + 2] >> 1; out.data[i + 3] = 255
  }
  return { ratio: n / (A.width * A.height), diff: PNG.sync.write(out) }
}

try {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: 1 })
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort())
    const p = await ctx.newPage()
    p.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text()) && problems.push(`console @${width}: ${m.text()}`))
    p.on('pageerror', (e) => problems.push(`pageerror @${width}: ${e}`))
    await p.clock.install({ time: new Date('2026-01-15T12:00:00Z') })
    const shot = async (name, u) => {
      if (u) { await p.goto(B + u); await p.waitForLoadState('networkidle') }
      await p.waitForTimeout(700)
      const buf = await p.screenshot({ animations: 'disabled', caret: 'hide' })
      const file = new URL(`${name}-${width}.png`, dir)
      if (update || !existsSync(file)) { writeFileSync(file, buf); console.log(`${update ? 'UPDATED' : 'CREATED'} ${name}-${width}`); return }
      const { ratio, diff, note } = compare(readFileSync(file), buf)
      const ok = ratio <= MAX_RATIO
      console.log(`${ok ? 'PASS' : 'FAIL'} ${name} @${width}: ${(ratio * 100).toFixed(3)}% of pixels differ (limit ${MAX_RATIO * 100}%)${note ? ' ' + note : ''}`)
      if (!ok) {
        problems.push(`${name} @${width} differs by ${(ratio * 100).toFixed(2)}%`)
        mkdirSync(diffDir, { recursive: true }); writeFileSync(new URL(`${name}-${width}.actual.png`, diffDir), buf)
        if (diff) writeFileSync(new URL(`${name}-${width}.diff.png`, diffDir), diff)
      }
    }
    await shot('landing', '/')
    await shot('explore', '/explore')
    await shot('claim', '/new')
    await shot('published', '/soho/lenses-by-mara')
    await shot('text', '/soho/lenses-by-mara/text')
    await shot('notfound', '/zzz/yyy')
    await shot('built-with-kiro', '/built-with-kiro')
    await p.goto(B + '/new'); await p.getByLabel('2. Choose a name').fill('visual-test'); await p.waitForTimeout(500)
    await p.getByRole('button', { name: 'Claim this address' }).click(); await p.waitForURL(/\/build\//, { timeout: 6000 })
    await p.waitForLoadState('networkidle'); await p.mouse.move(0, 0)
    await shot('builder')
    await p.getByRole('button', { name: 'High contrast' }).click()
    await shot('builder-high-contrast')
    await ctx.close()
  }
} catch (e) { problems.push(String(e.stack ?? e).split('\n').slice(0, 4).join(' | ')) }
console.log('problems:', problems); await b.close(); srv.kill(); process.exit(problems.length ? 1 : 0)
