// Bundle-size budget. Fails (exit 1) if gzip sizes in dist/assets exceed the limits. Run after `npm run build`.
import fs from 'node:fs'
import zlib from 'node:zlib'
const dir = new URL('../dist/assets/', import.meta.url)
const KB = 1024
// Limits are about 25% above the sizes at the time of writing, so growth is noticed without flaking.
const LIMITS = { entryJs: 160 * KB, anyJs: 90 * KB, totalJs: 260 * KB, css: 20 * KB }
if (!fs.existsSync(dir)) { console.error('dist/assets missing: run npm run build first'); process.exit(1) }
const files = fs.readdirSync(dir).map((f) => ({ f, gz: zlib.gzipSync(fs.readFileSync(new URL(f, dir))).length }))
const js = files.filter((x) => x.f.endsWith('.js'))
const css = files.filter((x) => x.f.endsWith('.css'))
const entry = js.find((x) => x.f.startsWith('index-'))
const sum = (a) => a.reduce((n, x) => n + x.gz, 0)
const checks = [
  ['entry js (gzip)', entry?.gz ?? Infinity, LIMITS.entryJs],
  ['largest lazy js chunk (gzip)', Math.max(0, ...js.filter((x) => x !== entry).map((x) => x.gz)), LIMITS.anyJs],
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
