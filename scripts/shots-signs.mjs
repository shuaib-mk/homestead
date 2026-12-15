// Public page top of every sample at 390 and 1440, for the street sign materials.   node scripts/shots-signs.mjs <outDir>  (after npm run build)
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { skipTour } from './no-tour.mjs'
const out = process.argv[2] ?? 'docs/screenshots/after-v3'
mkdirSync(out, { recursive: true })
const srv = spawn('npx', ['vite', 'preview', '--port', '4189'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const pages = ['siliconvalley/nullpointer', 'heartland/nana-june', 'soho/lenses-by-mara', 'sunsetstrip/the-static-hearts', 'enchantedforest/fern-and-flame']
const b = skipTour(await chromium.launch())
try {
  for (const w of [390, 1440]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 900 } })).newPage()
    for (const u of pages) { await p.goto(`http://localhost:4189/${u}`); await p.waitForLoadState('networkidle'); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/sign-${u.split('/')[0]}-${w}.png` }) }
  }
} finally { await b.close(); srv.kill() }
