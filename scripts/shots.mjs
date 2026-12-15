// Screenshot every screen.   node scripts/shots.mjs <outDir> [--widths 390,1440] [--modes normal,reduced,contrast]   (run after npm run build)
// Defaults: widths 390 and 1440, mode normal. Non-normal modes add a suffix to the file names. The sweep-before and sweep-after
// sets are large, so docs/screenshots/sweep-* is gitignored.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { skipTour } from './no-tour.mjs'
const flag = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'docs/screenshots/after'
const WIDTHS = flag('widths', '390,1440').split(',').map(Number)
const MODES = flag('modes', 'normal').split(',')
const MODE_OPTS = { normal: {}, reduced: { reducedMotion: 'reduce' }, contrast: { contrast: 'more' } }
mkdirSync(out, { recursive: true })
const srv = spawn('npx', ['vite', 'preview', '--port', '4188'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4188'
const b = skipTour(await chromium.launch())
try {
  for (const [w, h, mode] of WIDTHS.flatMap((x) => MODES.map((m) => [x, x < 640 ? 844 : 900, m]))) {
    const sfx = mode === 'normal' ? '' : `-${mode}`
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...MODE_OPTS[mode] })
    const p = await ctx.newPage()
    const shot = async (n, u, full = true) => {
      if (u) { await p.goto(B + u); await p.waitForLoadState('networkidle') }
      await p.waitForTimeout(600)
      await p.screenshot({ path: `${out}/${n}-${w}${sfx}.png`, fullPage: full })
    }
    await shot('landing', '/'); await shot('explore', '/explore'); await shot('claim', '/new')
    await shot('published', '/soho/lenses-by-mara'); await shot('notfound', '/zzz/yyy')
    await shot('kiro', '/built-with-kiro'); await shot('errors', '/errors')
    await shot('explore-filtered', '/explore?hood=soho&sort=visited'); await shot('explore-empty', '/explore?q=zzzqq')
    await p.goto(B + '/new'); await p.getByLabel('2. Choose a name').fill('shot-test'); await p.waitForTimeout(500)
    await p.getByRole('button', { name: 'Claim this address' }).click(); await p.waitForURL(/\/build\//); await p.waitForLoadState('networkidle')
    await shot('builder', null, false)
    // extra builder states
    const tab = async (t) => { if (w < 1024) { await p.getByRole('tab', { name: t, exact: true }).click(); await p.waitForTimeout(400) } }
    if (w < 1024) {
      await tab('Blocks'); await shot('builder-blocks', null, false)
      await p.getByRole('button', { name: 'Add Heading block', exact: true }).click(); await p.waitForTimeout(300); await shot('builder-toast-edit-sheet', null, false)
      await tab('Theme'); await shot('builder-theme', null, false)
      await tab('Preview'); await shot('builder-preview', null, false)
      await p.getByRole('button', { name: 'Mobile', exact: true }).click(); await shot('builder-preview-phone', null, false)
      await tab('Blocks')
    } else {
      await p.getByRole('tab', { name: 'Theme', exact: true }).click(); await shot('builder-theme', null, false)
      await p.getByRole('tab', { name: 'Selected block' }).click()
      await p.getByRole('button', { name: 'Mobile', exact: true }).click(); await shot('builder-preview-phone', null, false)
    }
    // v3 states: insert panel, export menu, tour (fresh profile), block toolbar
    await tab('Blocks')
    await p.getByRole('button', { name: 'Insert a block at the top' }).click(); await p.waitForTimeout(250); await shot('builder-insert-open', null, false)
    await p.getByRole('button', { name: 'Cancel insert' }).click()
    await p.getByRole('button', { name: 'More export options' }).click(); await p.waitForTimeout(250); await shot('builder-export-menu', null, false)
    await p.keyboard.press('Escape')
    await tab('Preview'); await p.getByTestId('preview-frame').locator('.blk').first().hover(); await p.waitForTimeout(300); await shot('builder-block-toolbar', null, false)
    {
      const raw = await chromium.launch(); const tp = await (await raw.newContext({ viewport: { width: w, height: h }, ...MODE_OPTS[mode] })).newPage()
      await tp.goto(B + '/new'); await tp.getByLabel('2. Choose a name').fill('tour-shot'); await tp.waitForTimeout(500)
      await tp.getByRole('button', { name: 'Claim this address' }).click(); await tp.waitForURL(/\/build\//); await tp.getByTestId('tour').waitFor(); await tp.waitForTimeout(500)
      await tp.screenshot({ path: `${out}/builder-tour-${w}${sfx}.png` }); await raw.close()
    }
    // empty canvas: select all, delete
    await tab('Blocks')
    await p.getByRole('button', { name: 'Select all' }).click(); await p.getByRole('button', { name: 'Delete selected' }).click(); await p.getByRole('button', { name: /^Delete \d+ for good/ }).click(); await p.waitForTimeout(400)
    await tab('Preview'); await shot('builder-empty', null, false)
    await ctx.close()
  }
} finally { await b.close(); srv.kill() }
