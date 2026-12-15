// Builds docs/screenshots/demo-strip.png: five real 390x844 frames of the demo flow side by side.
// This is a still image (no recording tool is installed), not an animation. Run after `npm run build`.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { skipTour } from './no-tour.mjs'
const srv = spawn('npx', ['vite', 'preview', '--port', '4178'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4178'
const b = skipTour(await chromium.launch()); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
const p = await ctx.newPage(); const frames = []
const snap = async () => { await p.waitForTimeout(700); frames.push(PNG.sync.read(await p.screenshot({ animations: 'disabled', caret: 'hide' }))) }
try {
  await p.goto(B + '/'); await p.waitForLoadState('networkidle'); await snap()                      // 1 land
  await p.goto(B + '/new'); await p.getByLabel('2. Choose a name').fill('demo-strip'); await p.waitForTimeout(500); await snap() // 2 claim
  await p.getByRole('button', { name: 'Claim this address' }).click(); await p.waitForURL(/\/build\//); await p.waitForLoadState('networkidle'); await snap() // 3 build
  await p.goto(B + '/soho/lenses-by-mara'); await p.waitForLoadState('networkidle'); await snap()  // 4 published page
  await p.goto(B + '/built-with-kiro'); await p.waitForLoadState('networkidle'); await snap()       // 5 Built with Kiro
  const gap = 12, W = frames.length * 390 + (frames.length - 1) * gap, out = new PNG({ width: W, height: 844 })
  out.data.fill(255)
  frames.forEach((f, i) => PNG.bitblt(f, out, 0, 0, 390, 844, i * (390 + gap), 0))
  writeFileSync(new URL('../docs/screenshots/demo-strip.png', import.meta.url), PNG.sync.write(out))
  console.log(`wrote demo-strip.png ${W}x844 from ${frames.length} frames`)
} finally { await b.close(); srv.kill() }
