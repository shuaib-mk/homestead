// Bundle-size budget. Fails (exit 1) if gzip sizes in dist/assets exceed the limits. Run after `npm run build`.
import fs from 'node:fs'
import zlib from 'node:zlib'
const dir = new URL('../dist/assets/', import.meta.url)
const KB = 1024
// Limits are about 25% above the sizes at the time of writing, so growth is noticed without flaking.
// totalJs raised 260 -> 290 kB when the lazy Built with Kiro route (about 20 kB gzip of spec text) was added; the entry limit is unchanged.
// totalJs raised 290 -> 310 kB in the visual identity pass (sign materials, sky details, theme gallery, empty states): 289.7 kB before, 292.5 kB after, so the new limit leaves about 6% headroom.
const LIMITS = { entryJs: 160 * KB, anyJs: 90 * KB, totalJs: 310 * KB, css: 20 * KB }
if (!fs.existsSync(dir)) { console.error('dist/assets missing: run npm run build first'); process.exit(1) }
const files = fs.readdirSync(dir).map((f) => ({ f, gz: zlib.gzipSync(fs.readFileSync(new URL(f, dir))).length }))
const js = files.filter((x) => x.f.endsWith('.js'))
const css = files.filter((x) => x.f.endsWith('.css'))
const entry = js.find((x) => x.f.startsWith('index-'))
// Chunks the HTML preloads load with the entry, so they count towards it (Vite may split shared code out of index-*.js).
const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')
const preloaded = js.filter((x) => x !== entry && html.includes(`/assets/${x.f}`))
const sum = (a) => a.reduce((n, x) => n + x.gz, 0)
const initial = entry ? [entry, ...preloaded] : []
const checks = [
  [`entry js incl. ${preloaded.length} preloaded chunk(s) (gzip)`, entry ? sum(initial) : Infinity, LIMITS.entryJs],
  ['largest lazy js chunk (gzip)', Math.max(0, ...js.filter((x) => !initial.includes(x)).map((x) => x.gz)), LIMITS.anyJs],
  ['total js (gzip)', sum(js), LIMITS.totalJs],
  ['total css (gzip)', sum(css), LIMITS.css],
]
let bad = false
for (const [name, size, max] of checks) {
  const ok = size <= max
  if (!ok) bad = true
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${(size / KB).toFixed(1)} kB / ${(max / KB).toFixed(0)} kB`)
}
for (const x of files) console.log(`  ${x.f}: ${(x.gz / KB).toFixed(1)} kB gzip`)
process.exit(bad ? 1 : 0)
