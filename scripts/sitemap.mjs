// Generates public/sitemap.xml from the static routes, the neighbourhood pages and the sample homesteads.
// User pages created at runtime live in each visitor's own storage (demo mode), so they are not listed.
// Run: node scripts/sitemap.mjs
import fs from 'node:fs'
const SITE = 'https://homesteadd.vercel.app'
const root = new URL('../', import.meta.url)
const seeds = fs.readFileSync(new URL('src/data/seeds.ts', root), 'utf8')
const hoods = fs.readFileSync(new URL('src/data/neighbourhoods.ts', root), 'utf8')
const pages = [...seeds.matchAll(/\bhs\(\s*\d+,\s*'([a-z]+)',\s*'([a-z0-9-]+)'/g)].map((m) => `/${m[1]}/${m[2]}`)
const hoodPaths = [...hoods.matchAll(/slug:\s*'([a-z]+)'/g)].map((m) => `/explore?hood=${m[1]}`)
if (!pages.length || !hoodPaths.length) throw new Error('could not read seeds or neighbourhoods')
const urls = ['/', '/explore', '/new', ...hoodPaths, ...pages]
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}\n</urlset>\n`
fs.writeFileSync(new URL('public/sitemap.xml', root), xml)
console.log(`sitemap.xml: ${urls.length} urls (${pages.length} sample pages)`)
