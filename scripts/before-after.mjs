// Builds docs/screenshots/before-after-*.png: before (left) and after (right), cropped to the first screen.  node scripts/before-after.mjs
import { chromium } from 'playwright'
import { writeFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { skipTour } from './no-tour.mjs'
const root = new URL('../docs/screenshots/', import.meta.url)
const pages = ['landing', 'explore', 'builder', 'published']
const html = (w, name) => `<body style="margin:0;background:#1a1a1a;font:700 20px monospace;color:#fff">
<div style="display:flex;gap:24px;padding:24px;align-items:flex-start">
${['before', 'after'].map((k) => `<div style="width:${w}px"><p style="margin:0 0 8px">${k.toUpperCase()}</p><div style="height:${w === 390 ? 844 : 900}px;overflow:hidden"><img src="${k}/${name}-${w}.png" style="width:${w}px;display:block"></div></div>`).join('')}
</div></body>`
const b = skipTour(await chromium.launch())
try {
  for (const w of [390, 1440]) {
    for (const n of pages) {
      const f = new URL(`_ba.html`, root)
      writeFileSync(f, html(w, n))
      const p = await b.newPage({ viewport: { width: w * 2 + 72, height: (w === 390 ? 844 : 900) + 80 } })
      await p.goto(pathToFileURL(f.pathname).href); await p.waitForLoadState('load')
      await p.screenshot({ path: new URL(`before-after-${n}-${w}.png`, root).pathname })
      await p.close()
    }
  }
} finally { await b.close(); rmSync(new URL('_ba.html', root)) }
console.log('wrote before-after strips')
