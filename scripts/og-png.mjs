// Renders public/og.svg to public/og.png (1200x630) with Playwright. Social crawlers do not accept SVG images.
// Run: node scripts/og-png.mjs
import { chromium } from 'playwright'
import fs from 'node:fs'
const svg = fs.readFileSync(new URL('../public/og.svg', import.meta.url), 'utf8')
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.setContent(`<body style="margin:0">${svg}</body>`)
await p.screenshot({ path: new URL('../public/og.png', import.meta.url).pathname, clip: { x: 0, y: 0, width: 1200, height: 630 } })
await b.close()
console.log('wrote public/og.png')
