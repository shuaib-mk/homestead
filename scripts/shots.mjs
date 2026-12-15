// Screenshot every screen at 390 and 1440.   node scripts/shots.mjs <outDir>   (run after npm run build)
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const out = process.argv[2] ?? 'docs/screenshots/after'
mkdirSync(out, { recursive: true })
const srv = spawn('npx', ['vite', 'preview', '--port', '4188'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4188'
const b = await chromium.launch()
try {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } })
    const p = await ctx.newPage()
    const shot = async (n, u, full = true) => {
      if (u) { await p.goto(B + u); await p.waitForLoadState('networkidle') }
      await p.waitForTimeout(600)
      await p.screenshot({ path: `${out}/${n}-${w}.png`, fullPage: full })
    }
    await shot('landing', '/'); await shot('explore', '/explore'); await shot('claim', '/new')
    await shot('published', '/soho/lenses-by-mara'); await shot('notfound', '/zzz/yyy')
    await shot('kiro', '/built-with-kiro'); await shot('errors', '/errors')
    await p.goto(B + '/new'); await p.getByLabel('2. Choose a name').fill('shot-test'); await p.waitForTimeout(500)
    await p.getByRole('button', { name: 'Claim this address' }).click(); await p.waitForURL(/\/build\//); await p.waitForLoadState('networkidle')
    await shot('builder', null, false)
    await ctx.close()
  }
} finally { await b.close(); srv.kill() }
