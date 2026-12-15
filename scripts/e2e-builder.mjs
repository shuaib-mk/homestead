// Drives the builder and export in headless Chromium against `vite preview`. Run after `npm run build`.
// The exported file is opened via file:// with the network blocked to prove it renders offline.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { unzip } from '../src/lib/zip.ts'
import { skipTour } from './no-tour.mjs'
// Saved copies may carry JSON data blocks (JSON-LD, the backup); those never execute. Anything else is a failure.
const execScripts = (h) => [...h.matchAll(/<script\b([^>]*)>/gi)].filter((m) => !/^\s*type="application\/(ld\+)?json"/.test(m[1])).length
const srv = spawn('npx', ['vite', 'preview', '--port', '4175'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4175'
const out = resolve('docs/screenshots'); mkdirSync(out, { recursive: true })
const b = skipTour(await chromium.launch()); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = []
p.on('console', (m) => m.type() === 'error' && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL)|Failed to load resource|blocked by CORS policy/.test(m.text()) && errs.push(m.text()))
p.on('pageerror', (e) => errs.push(String(e)))
const names = async () => p.locator('ul[aria-label="Page blocks"] > li .font-display').allTextContents()
try {
  await p.goto(B + '/new')
  await p.getByLabel('2. Choose a name').fill('builder-test'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Claim this address' }).click()
  await p.waitForURL('**/build/soho/builder-test', { timeout: 6000 })
  assert.equal(await p.getByTestId('publish-state').textContent(), 'Published')
  const start = await names(); assert.equal(start.length, 4)
  // chrome (site header + builder bar) above the content stays compact at 1440
  const chrome = async () => p.evaluate(() => Math.round(document.querySelector('[data-testid="builder-bar"]').getBoundingClientRect().bottom + scrollY))
  const c1440 = await chrome(); console.log('builder chrome 1440:', c1440, 'px'); assert.ok(c1440 <= 110, `builder chrome at 1440 is ${c1440}px, want <= 110`)

  // add every block type
  for (const t of ['Heading', 'Text', 'Image', 'Gallery', 'Link list', 'Webring', 'Divider', 'Under construction', 'Stamp wall'])
    await p.getByRole('button', { name: `Add ${t} block`, exact: true }).click()
  assert.equal((await names()).length, 13)

  // edit each type via side panel
  const edit = async (label, nth = 0) => { await p.locator('ul[aria-label="Page blocks"] > li').filter({ hasText: label }).nth(nth).getByRole('button', { name: /, edit$/, exact: false }).first().click() }
  await edit('Heading', 0); await p.locator('aside').getByLabel('Title', { exact: true }).fill('Edited Title')
  await edit('Text', 0); await p.locator('aside').getByLabel('Text', { exact: true }).fill('Edited body para.\n\nSecond para.')
  await edit('Image'); await p.locator('aside').getByLabel('Image web address').fill('https://picsum.photos/seed/x/600/400'); await p.locator('aside').getByLabel('Alt text').fill('Seeded photo'); await p.locator('aside').getByLabel('Caption').fill('My caption')
  await p.locator('aside').getByLabel('Image web address').fill('javascript:alert(1)')
  assert.match(await p.locator('aside').textContent(), /starts with https/)
  await p.locator('aside').getByLabel('Image web address').fill('https://picsum.photos/seed/x/600/400')
  await edit('Link list'); await p.locator('aside').getByLabel('Label').first().fill('Example'); await p.getByRole('button', { name: 'Add link', exact: true }).click()
  await edit('Under construction'); await p.locator('aside').getByLabel('Message').fill('Hammering away')
  await edit('Divider'); await p.getByRole('button', { name: 'Zigzag' }).click()
  await edit('Stamp wall'); await p.getByRole('button', { name: 'Coffee', exact: true }).click()
  await edit('Gallery'); await p.getByRole('button', { name: 'Add picture', exact: true }).click()
  await edit('Hit counter'); await p.locator('aside').getByLabel('Label').fill('Visitors so far')
  await edit('Guestbook'); await p.locator('aside').getByLabel('Heading').fill('Say hi')

  // keyboard-operable reorder: move heading down then up
  await p.getByRole('button', { name: 'Move Heading block down' }).first().click(); await p.waitForTimeout(350)
  assert.equal((await names())[0], 'Text')
  await p.getByRole('button', { name: 'Move Heading block up' }).first().click(); await p.waitForTimeout(350)
  assert.equal((await names())[0], 'Heading')
  // keyboard sensor drag: focus handle, space, arrow down, space
  const handle = p.getByRole('button', { name: /^Drag to reorder Heading block/ }).first()
  await handle.focus(); await p.keyboard.press('Space'); await p.waitForTimeout(200); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(250); await p.keyboard.press('Space'); await p.waitForTimeout(400)
  assert.equal((await names())[1], 'Heading', 'keyboard drag reorder')
  // pointer drag: drag the first block's handle down over its neighbours
  const order0 = await names()
  const hs = p.getByRole('button', { name: /^Drag to reorder/ }).first()
  await hs.scrollIntoViewIfNeeded(); const a = await hs.boundingBox()
  await p.mouse.move(a.x + 20, a.y + 20); await p.mouse.down()
  await p.mouse.move(a.x + 20, a.y + 60, { steps: 5 }); await p.mouse.move(a.x + 20, a.y + 190, { steps: 15 }); await p.mouse.up(); await p.waitForTimeout(500)
  const order1 = await names()
  assert.notEqual(order1[0], order0[0], 'pointer drag moved first block')

  // delete with confirm
  const before = (await names()).length
  await p.getByRole('button', { name: 'Delete Divider block' }).click(); await p.getByRole('button', { name: 'Keep it' }).click()
  assert.equal((await names()).length, before)
  await p.getByRole('button', { name: 'Delete Divider block' }).click(); await p.getByRole('button', { name: 'Delete block' }).click()
  assert.equal((await names()).length, before - 1)

  // theme
  await p.getByRole('tab', { name: 'Theme' }).click()
  await p.getByLabel('Page title').fill('Builder Test Title')
  await p.getByRole('button', { name: 'Starfield' }).click()
  await p.getByRole('button', { name: /Zine/ }).click()
  await p.getByRole('button', { name: /^Third accent/ }).click()

  // autosave
  await p.waitForTimeout(1200)
  assert.match(await p.getByRole('status').filter({ hasText: /Saved/ }).first().textContent(), /Saved just now/)
  await p.screenshot({ path: `${out}/builder-1440.png` })

  // sign guestbook in preview as owner then delete (owner deletion)
  await p.getByRole('region',{name:'Live preview'}).getByLabel('Your name').fill('Visitor'); await p.getByRole('region',{name:'Live preview'}).getByLabel('Message').fill('Hello from preview')
  await p.getByRole('button', { name: 'Sign the guestbook' }).click(); await p.waitForTimeout(400)
  await p.getByRole('button', { name: /Delete entry from Visitor/ }).click(); await p.getByRole('button', { name: 'Yes, delete' }).click(); await p.waitForTimeout(300)
  assert.equal(await p.getByRole('button', { name: /Delete entry from Visitor/ }).count(), 0)
  await p.evaluate(() => localStorage.removeItem('homestead:v1:lastSign')); await p.reload(); await p.waitForTimeout(800)
  await p.getByRole('region',{name:'Live preview'}).getByLabel('Your name').fill('Visitor2'); await p.getByRole('region',{name:'Live preview'}).getByLabel('Message').fill('Keep me')
  await p.getByRole('button', { name: 'Sign the guestbook' }).click(); await p.waitForTimeout(400)

  // preview matches public: compare normalised text content of the page
  const grab = (pg) => pg.locator('.hs-page').evaluate((el) => el.innerText.replace(/\s+/g, ' ').replace(/\d{6}/, '').replace(/Visitor no\. [\d,]+/i, 'Visitor no.').replace('Thanks for signing! ', '').replace(/ ?Guest passport.*?(?= ?Visitor no\.)/i, '').trim()) // community sections only exist on the live page
  const previewText = await grab(p)
  const norm = (st) => st.split(';').map((x) => x.trim()).filter(Boolean).sort().join(';')
  const previewStyle = norm(await p.locator('.hs-page').getAttribute('style'))
  await p.reload(); await p.waitForTimeout(800) // persisted after reload
  assert.match(await p.locator('.hs-page').innerText(), /edited title/i)
  await p.goto(B + '/soho/builder-test'); await p.waitForTimeout(1000)
  assert.equal(norm(await p.locator('.hs-page').getAttribute('style')), previewStyle, 'theme identical on public page')
  assert.equal((await grab(p)).replace('Edit this page', '').replace(/\s+/g, ' ').trim().replace(/ ?Previous.*$/, ''), previewText.replace(/ ?Previous.*$/, '').trim(), 'text identical')
  assert.match(await p.title(), /Builder Test Title/)
  await p.screenshot({ path: `${out}/published-1440.png`, fullPage: true })

  // webring button touch targets, measured settled (animations finished) at both widths
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 })
    await p.goto(B + '/soho/lenses-by-mara'); await p.waitForTimeout(1500)
    await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))
    const nav = p.getByRole('navigation', { name: /webring/i })
    for (const label of ['Previous', 'Random', 'Next']) {
      const box = await nav.getByText(label, { exact: false }).first().evaluate((el) => { const r = (el.closest('a,button') || el).getBoundingClientRect(); return { w: r.width, h: r.height } })
      console.log(`webring ${label} @${width}: ${box.w.toFixed(1)} x ${box.h.toFixed(1)} px`)
      assert.ok(box.w >= 44 && box.h >= 44, `webring ${label} under 44px at ${width}`)
    }
  }
  await p.setViewportSize({ width: 1440, height: 900 })

  // unpublish -> 404, republish
  await p.goto(B + '/build/soho/builder-test'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Unpublish' }).click(); await p.waitForTimeout(300)
  assert.equal(await p.getByTestId('publish-state').textContent(), 'Draft')
  await p.goto(B + '/soho/builder-test'); assert.match(await p.locator('h1').textContent(), /hasn't been built yet/)
  await p.goto(B + '/build/soho/builder-test'); await p.getByRole('button', { name: 'Publish' }).click(); await p.waitForTimeout(300)
  assert.equal(await p.getByTestId('publish-state').textContent(), 'Published')
  await p.getByRole('link', { name: 'View page' }).click(); await p.waitForURL('**/soho/builder-test')

  // phone width: publish state and the View page link stay visible and usable
  await p.setViewportSize({ width: 390, height: 800 })
  await p.goto(B + '/build/soho/builder-test'); await p.waitForTimeout(500)
  assert.equal((await p.getByTestId('publish-state').textContent()).trim(), 'Published')
  assert.ok(await p.getByTestId('publish-state').isVisible(), 'publish state visible at 390')
  assert.ok(await p.getByRole('link', { name: 'View page' }).isVisible(), 'View page visible at 390')
  await p.getByRole('button', { name: 'Unpublish' }).click(); await p.waitForTimeout(300)
  assert.equal((await p.getByTestId('publish-state').textContent()).trim(), 'Draft')
  assert.ok(await p.getByTestId('publish-state').isVisible(), 'draft state visible at 390')
  assert.equal(await p.getByRole('link', { name: 'View page' }).count(), 0, 'no View page link for a draft')
  await p.getByRole('button', { name: 'Publish' }).click(); await p.waitForTimeout(300)
  assert.equal((await p.getByTestId('publish-state').textContent()).trim(), 'Published')
  await p.getByRole('link', { name: 'View page' }).click(); await p.waitForURL('**/soho/builder-test')
  await p.setViewportSize({ width: 1440, height: 900 })

  // non-owner cannot edit
  const other = await b.newContext(); const op = await other.newPage()
  await op.goto(B + '/build/soho/lenses-by-mara'); assert.match(await op.locator('h1').textContent(), /not your homestead/); await other.close()

  // export
  await p.goto(B + '/build/soho/builder-test'); await p.waitForTimeout(600)
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export my page' }).click()])
  assert.equal(dl.suggestedFilename(), 'builder-test-homestead.html')
  const file = resolve('docs/exported-sample.html'); await dl.saveAs(file)
  const html = readFileSync(file, 'utf8')
  assert.ok(execScripts(html) === 0 && !/<link[^>]+stylesheet/i.test(html), 'no executable scripts or external css')
  assert.ok(html.includes('id="homestead-backup"'), 'backup embedded for re-import')
  assert.match(html, /@font-face\{font-family:"Silkscreen"[^}]*data:font\/woff2;base64,/, 'Silkscreen embedded')
  assert.match(html, /<html lang="en" dir="ltr">/)
  // offline: new context, offline, every non-file request aborted, file://
  const off = await b.newContext({ viewport: { width: 1440, height: 900 }, offline: true }); const op2 = await off.newPage(); const oerrs = []; const net = []
  await off.route(/^https?:/, (r) => r.abort())
  op2.on('request', (r) => /^https?:/.test(r.url()) && net.push(r.url()))
  op2.on('pageerror', (e) => oerrs.push(String(e)))
  await op2.goto('file://' + file)
  await op2.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } scrollTo(0, 0) })
  await op2.waitForTimeout(500)
  const fams = await op2.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')) })
  // Silkscreen (signs) always; the rest follows the page's font pairing (this page ends up on Zine, so Lora).
  assert.ok(fams.includes('Silkscreen') && fams.length >= 2, 'embedded fonts load offline: ' + fams)
  // The picture from picsum.photos is embedded when the export could reach it with CORS; otherwise the copy says so.
  const remoteImgs = await op2.evaluate(() => [...document.images].filter((i) => /^https?:/.test(i.src)).length)
  assert.ok(net.every((u) => /picsum\.photos/.test(u)), 'only the noted remote picture may ask the network: ' + net)
  if (remoteImgs) assert.match(await op2.locator('body').innerText(), /comes? from another website/)
  console.log(`offline copy: fonts ${[...new Set(fams)].join(', ')}; remote pictures ${remoteImgs}; blocked requests ${net.length}`)
  assert.equal(await op2.locator('h1').count(), 1)
  assert.match(await op2.locator('h1').textContent(), /edited title/i)
  assert.match(await op2.locator('body').innerText(), /hammering away/i)
  assert.match(await op2.locator('body').innerText(), /keep me/i)
  assert.equal(await op2.evaluate(() => getComputedStyle(document.querySelector('.hs-card')).borderTopWidth), '3px')
  assert.ok(await op2.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await op2.screenshot({ path: `${out}/export-offline-1440.png`, fullPage: true })
  await op2.setViewportSize({ width: 390, height: 800 })
  assert.ok(await op2.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'export overflow at 390')
  await op2.screenshot({ path: `${out}/export-offline-390.png`, fullPage: true })
  assert.deepEqual(oerrs, [])

  // mobile builder
  await p.setViewportSize({ width: 390, height: 800 }); await p.goto(B + '/build/soho/builder-test'); await p.waitForTimeout(600)
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'builder overflow at 390')
  const c390 = await chrome(); console.log('builder chrome 390:', c390, 'px'); assert.ok(c390 <= 144, `builder chrome at 390 is ${c390}px, want <= 144`)
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300)
  const cLand = await chrome(); console.log('builder chrome 844x390:', cLand, 'px'); assert.ok(cLand <= 390 * 0.4, `builder chrome at 844x390 is ${cLand}px, want <= 156 (40% of the viewport)`)
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(300)
  const tabBox = await p.getByRole('tablist', { name: 'Builder sections' }).boundingBox(); assert.ok(Math.abs(tabBox.y + tabBox.height - 800) < 2 && tabBox.height >= 44, 'bottom tab bar is fixed to the bottom and 44px+ tall')
  for (const tab of ['Edit', 'Theme', 'Preview']) { await p.getByRole('tab', { name: tab, exact: true }).click(); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'overflow ' + tab) }
  await p.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished.catch(() => {})))); await p.waitForTimeout(300)
  const small = await p.evaluate(() => [...document.querySelectorAll('a,button,input,select,textarea')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5) && !e.closest('.sr-only') && !e.closest('.hidden') && getComputedStyle(e).display !== 'none' }).map((e) => (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)))
  if (small.length) console.log('small targets', small)
  await p.getByRole('tab', { name: 'Blocks' }).click(); await p.screenshot({ path: `${out}/builder-390.png` })

  // ---- v2 builder flows, run at 1440 and 390 ----
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  for (const W of [1440, 390]) {
    await p.setViewportSize({ width: W, height: 900 })
    const nm = `flow-${W}`
    const show = async (t) => {
      if (W < 1024) await p.getByRole('tab', { name: t, exact: true }).click()
      else if (t === 'Theme') await p.getByRole('tab', { name: 'Theme', exact: true }).click()
      else if (t === 'Edit') await p.getByRole('tab', { name: 'Selected block' }).click()
      await p.waitForTimeout(120)
    }
    const row = (label, nth = 0) => p.locator('ul[aria-label="Page blocks"] > li').filter({ hasText: label }).nth(nth)
    const open = async (label, nth = 0) => { await show('Blocks'); await row(label, nth).getByRole('button', { name: /, edit$/, exact: false }).first().click() }
    const ann = async () => (await p.getByTestId('announce').textContent()) ?? ''

    // claim with the Band template
    await p.goto(B + '/new')
    await p.getByLabel('2. Choose a name').fill(nm); await p.waitForTimeout(500)
    await p.getByText('Band page', { exact: true }).click()
    await p.getByRole('button', { name: 'Claim this address' }).click()
    await p.waitForURL(`**/build/soho/${nm}`, { timeout: 6000 })
    await p.waitForTimeout(500)
    const n0 = await names()
    assert.deepEqual(n0.slice(0, 2), ['Heading', 'Picture and text'], 'band template applied')
    assert.equal(n0.length, 6)

    // palette search
    await show('Blocks')
    await p.getByLabel('Search blocks').fill('divider')
    assert.equal(await p.getByRole('button', { name: /^Add .* block$/ }).count(), 1)
    await p.getByLabel('Search blocks').fill('zzzz')
    assert.match(await p.getByText(/No block matches/).textContent(), /zzzz/)
    await p.getByLabel('Search blocks').fill('')
    assert.ok((await p.getByRole('button', { name: /^Add .* block$/ }).count()) >= 12)

    // duplicate, undo, redo (keyboard and buttons)
    await p.getByRole('button', { name: 'Duplicate Heading block' }).first().click()
    assert.equal((await names()).length, 7)
    await p.locator('body').press('Control+z'); await p.waitForTimeout(200)
    assert.equal((await names()).length, 6, 'ctrl+z undoes duplicate')
    await p.locator('body').press('Control+Shift+z'); await p.waitForTimeout(200)
    assert.equal((await names()).length, 7, 'ctrl+shift+z redoes')
    await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 6, 'undo button')
    await p.getByRole('button', { name: 'Redo', exact: true }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 7)

    // keyboard move with live announcement (selected block is the new copy at position 2)
    await p.locator('body').press('Alt+ArrowDown'); await p.waitForTimeout(300)
    assert.match(await ann(), /moved to position 3 of 7/)
    await p.getByRole('button', { name: 'Move Heading block up' }).last().click(); await p.waitForTimeout(300)
    assert.match(await ann(), /moved to position 2 of 7/)

    // bulk select, duplicate, delete
    await show('Blocks')
    await p.getByRole('checkbox', { name: /^Select Heading block/ }).first().check()
    await p.getByRole('checkbox', { name: /^Select Divider block/ }).first().check()
    assert.equal(await p.getByTestId('bulk-count').textContent(), '2 selected')
    await p.getByRole('button', { name: 'Duplicate selected' }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 9)
    await p.getByRole('button', { name: 'Delete selected' }).click(); await p.getByRole('button', { name: /^Delete 2 for good/ }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 7)

    // copy / paste via the localStorage clipboard
    await open('Guestbook')
    await show('Blocks')
    await p.getByRole('button', { name: /^Copy$/ }).click()
    assert.match(await ann(), /Copied 1 block/)
    await p.getByRole('button', { name: /^Paste/ }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 8)
    assert.ok(await p.evaluate(() => (localStorage.getItem('homestead:v1:clipboard') || '').includes('guestbook')))

    // per-block colour and spacing
    await open('Picture and text')
    await p.locator('aside').getByLabel('Background colour', { exact: true }).fill('#16301f')
    assert.match(await p.locator('aside').textContent(), /White text on this colour: \d+\.\d to 1\. Passes WCAG AA/)
    await p.locator('aside').getByRole('button', { name: 'Roomy' }).click()
    await p.locator('aside').getByLabel('Background colour', { exact: true }).fill('#777777')
    assert.match(await p.locator('aside').textContent(), /Below WCAG AA/)
    await p.locator('aside').getByLabel('Background colour', { exact: true }).fill('#16301f')
    await show('Preview')
    assert.ok((await p.locator('.hs-override').count()) >= 1 && (await p.locator('.hs-sp-roomy').count()) >= 1, 'override classes in preview')
    assert.equal(await p.locator('.hs-override > .hs-card').first().evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(22, 48, 31)')

    // preview width toggle
    await p.getByRole('button', { name: 'Mobile', exact: true }).click()
    const fw = await p.getByTestId('preview-frame').evaluate((el) => el.getBoundingClientRect().width)
    assert.ok(fw <= 391, `mobile preview width ${fw}`)
    assert.equal(await p.getByTestId('preview-frame').getAttribute('data-mode'), 'mobile')
    await p.getByRole('button', { name: 'Desktop', exact: true }).click()
    assert.equal(await p.getByTestId('preview-frame').getAttribute('data-mode'), 'desktop')

    // image: choose a file (resized to a data URL), then a broken address with retry
    await show('Blocks')
    await p.getByRole('button', { name: 'Add Image block', exact: true }).click(); await p.waitForTimeout(150)
    await p.locator('aside').getByLabel('Choose a picture file').setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: PNG })
    await p.locator('aside').getByText(/uploaded picture/).waitFor({ timeout: 5000 })
    await p.waitForFunction(() => { const i = document.querySelector('[data-testid="image-preview"] img'); return i && i.complete && i.naturalWidth > 0 })
    assert.ok((await p.locator('[data-testid="image-preview"] img').getAttribute('src')).startsWith('data:image/jpeg;base64,'))
    await p.locator('aside').getByRole('button', { name: 'Remove' }).click()
    await p.locator('aside').getByLabel('Image web address').fill('https://localhost:9/nope.png')
    await p.locator('aside').getByText('This image could not be loaded.').waitFor({ timeout: 6000 })
    await p.locator('aside').getByRole('button', { name: 'Try again' }).click(); await p.waitForTimeout(300)
    await p.locator('aside').getByText('This image could not be loaded.').waitFor({ timeout: 6000 })
    await p.locator('aside').getByLabel('Choose a picture file').setInputFiles({ name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') })
    await p.locator('aside').getByText(/JPEG, PNG or WebP/).waitFor()

    // link checker is honest about its limits
    await show('Blocks')
    await p.getByRole('button', { name: 'Add Link list block', exact: true }).click(); await p.waitForTimeout(150)
    await p.locator('aside').getByLabel('Web address').first().fill('http://example.test')
    await p.locator('aside').getByRole('button', { name: 'Check my links' }).click()
    assert.match(await p.getByRole('status', { name: 'Link check results' }).textContent(), /uses http/)
    assert.match(await p.locator('aside').textContent(), /cannot tell whether the other website is online/)

    // theme: custom accent contrast, Netscape preset
    await show('Theme')
    await p.getByLabel('Custom accent colour', { exact: true }).fill('#ffd23f')
    assert.match(await p.locator('aside').textContent(), /Dark text on this colour: 1\d\.\d to 1\. Passes WCAG AA/)
    await p.getByRole('button', { name: 'Netscape era preset' }).click()
    await show('Preview')
    assert.equal(await p.locator('.hs-page').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(192, 192, 192)')
    assert.match(await p.locator('.hs-page').getAttribute('style'), /--hs-accent:\s*#ffd23f/)
    await show('Theme')
    // theme gallery: live previews of the page title, apply one, the page theme changes, the card shows pressed
    const gal = p.getByTestId('theme-gallery')
    await gal.waitFor()
    assert.equal(await gal.getByRole('button').count(), 8)
    assert.match(await gal.getByRole('button', { name: 'Corner store' }).textContent(), /Corner store/)
    await gal.getByRole('button', { name: 'School notebook' }).click(); await p.waitForTimeout(250)
    assert.equal(await gal.getByRole('button', { name: 'School notebook' }).getAttribute('aria-pressed'), 'true')
    await show('Preview')
    assert.equal(await p.locator('.hs-page').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(255, 253, 246)')
    assert.match(await p.locator('.hs-page').getAttribute('style'), /--hs-accent:\s*#c92a2a/)
    // put the Netscape look and the yellow accent back for the steps below
    await show('Theme'); await p.getByRole('button', { name: 'Netscape era preset' }).click(); await p.getByLabel('Custom accent colour', { exact: true }).fill('#ffd23f')
    await show('Preview')

    // templates: apply Recipe, undo, export JSON, import JSON, snapshots
    await show('Theme')
    const countBefore = (await names()).length
    await p.getByRole('button', { name: 'Use this template: Recipe page' }).click()
    await p.getByRole('button', { name: 'Replace my page' }).click(); await p.waitForTimeout(200)
    assert.equal((await names())[0], 'Heading'); assert.ok((await names()).includes('Image')); assert.equal((await names()).length, 5)
    await p.locator('body').press('Control+z'); await p.waitForTimeout(200)
    assert.equal((await names()).length, countBefore, 'undo restores the page after a template')
    await p.getByLabel('Snapshot name').fill('before-json'); await p.getByRole('button', { name: 'Save', exact: true }).click()
    assert.equal(await p.getByRole('list', { name: 'Saved snapshots' }).getByRole('listitem').count(), 1)
    const [jd] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export JSON' }).click()])
    assert.equal(jd.suggestedFilename(), `${nm}-template.json`)
    const jpath = resolve(`docs/.tmp-${nm}.json`); await jd.saveAs(jpath)
    const parsed = JSON.parse(readFileSync(jpath, 'utf8'))
    assert.equal(parsed.format, 'homestead-template'); assert.equal(parsed.blocks.length, countBefore); assert.ok(!JSON.stringify(parsed).includes('edit_token'))
    await p.getByRole('button', { name: 'Use this template: Project page' }).click(); await p.getByRole('button', { name: 'Replace my page' }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 6)
    await p.locator('input[type=file][accept="application/json,.json"]').setInputFiles(jpath); await p.waitForTimeout(400)
    assert.equal((await names()).length, countBefore, 'imported JSON restores blocks')
    await p.locator('input[type=file][accept="application/json,.json"]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{nope') })
    await p.getByText('That file is not valid JSON.').waitFor()
    await p.getByRole('button', { name: 'Restore snapshot before-json' }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, countBefore)
    await p.getByRole('button', { name: 'Restore last saved' }).click(); await p.waitForTimeout(200)
    assert.deepEqual((await names()).slice(0, 2), ['Heading', 'Picture and text'], 'restore last saved returns the opened page')
    rmSync(jpath)

    // shortcuts dialog
    await p.locator('body').press('?'); await p.waitForTimeout(150)
    assert.ok(await p.getByRole('heading', { name: 'Keyboard shortcuts' }).isVisible())
    await p.keyboard.press('Escape'); await p.waitForTimeout(150)
    assert.ok(!(await p.getByRole('heading', { name: 'Keyboard shortcuts' }).isVisible()))

    // ---- new blocks: add, edit, preview, live page, saved copy ----
    const aside = p.locator('aside')
    const addNew = async (label) => { await show('Blocks'); await p.getByRole('button', { name: `Add ${label} block`, exact: true }).click(); if (W >= 1024) await p.getByRole('tab', { name: 'Selected block' }).click(); await p.waitForTimeout(150) }
    const before3 = (await names()).length
    for (const l of ['Now playing', 'Quote of the day', 'Mood and status', 'Countdown', 'Recipe card', 'Bookmark shelf', 'Top 8 friends', 'Now page', 'Poll', 'Guest map', 'YouTube or Spotify card', 'Pixel avatar', '88x31 buttons', 'Sound toggle']) {
      await addNew(l)
      if (l === 'Now playing') await aside.getByLabel('Song').fill('Test Song - Test Artist')
      if (l === 'Quote of the day') await aside.getByLabel('Quotes').fill('quote-one\nquote-two')
      if (l === 'Mood and status') await aside.getByLabel('Mood', { exact: true }).fill('Cosy')
      if (l === 'Countdown') { await aside.getByLabel('What are you counting down to?').fill('Launch day'); await aside.getByLabel('Date').fill('2099-01-01') }
      if (l === 'Recipe card') await aside.getByLabel('Recipe name').fill('Tomato soup')
      if (l === 'Bookmark shelf') await aside.getByLabel('Note').fill('shelf-note')
      if (l === 'Top 8 friends') await aside.getByLabel('Name').fill('Neighbour Mara')
      if (l === 'Poll') assert.match(await aside.textContent(), /Votes are stored in each visitor's own browser/)
      if (l === 'Guest map') assert.match(await aside.textContent(), /does not collect visitors' locations/)
      if (l === 'YouTube or Spotify card') {
        await aside.getByLabel('YouTube or Spotify address').fill('https://evil.test/x')
        assert.match(await aside.textContent(), /Paste an https:\/\/ link from youtube\.com/)
        await aside.getByLabel('YouTube or Spotify address').fill('https://youtu.be/dQw4w9WgXcQ')
        await aside.getByLabel('Title', { exact: true }).fill('Card song')
      }
      if (l === 'Pixel avatar') {
        const cv = p.getByTestId('avatar-canvas')
        await cv.scrollIntoViewIfNeeded()
        await cv.focus()
        await p.keyboard.press('Space'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space')
        const bx = await cv.boundingBox()
        await p.mouse.move(bx.x + bx.width * 0.3, bx.y + bx.height * 0.5); await p.mouse.down(); await p.mouse.move(bx.x + bx.width * 0.6, bx.y + bx.height * 0.5, { steps: 6 }); await p.mouse.up()
        await aside.getByLabel('Alt text').fill('Me as pixels')
      }
      if (l === '88x31 buttons') { await aside.getByLabel('Text', { exact: true }).fill('Mine'); }
    }
    assert.equal((await names()).length, before3 + 14)
    await show('Blocks')
    await p.getByLabel('Search blocks').fill('')
    // dividers
    await addNew('Divider'); for (const d of ['Dashed', 'Checker', 'Wave', 'Crosses']) await aside.getByRole('button', { name: d, exact: true }).click()

    // theme extras are off by default, then switched on
    await show('Theme')
    assert.equal(await p.getByRole('switch', { name: /Cursor trail/ }).getAttribute('aria-checked'), 'false')
    assert.equal(await p.getByRole('switch', { name: /Dial-up/ }).getAttribute('aria-checked'), 'false')
    await p.getByRole('switch', { name: /Cursor trail/ }).click(); await p.getByRole('switch', { name: /Dial-up/ }).click()
    assert.equal(await p.getByRole('switch', { name: /Cursor trail/ }).getAttribute('aria-checked'), 'true')

    // preview shows them all, with no embedded frames
    await show('Preview')
    const pv = p.getByTestId('preview-frame')
    for (const t of ['Test Song - Test Artist', 'Cosy', 'Launch day', 'Tomato soup', 'shelf-note', 'Neighbour Mara', 'Card song', 'Mine', 'Visitor no.', 'Last updated']) await pv.getByText(t).first().waitFor({ timeout: 4000 })
    assert.match(await pv.getByText(/quote-(one|two)/).first().textContent(), /quote-/)
    assert.equal(await pv.locator('iframe').count(), 0)
    assert.ok((await pv.locator('img[alt="Me as pixels"]').getAttribute('src')).startsWith('data:image/png;base64,'), 'avatar saved as a PNG data URL')
    assert.equal(await pv.getByTestId('cursor-trail').count(), 0, 'trail not in builder preview')
    await p.waitForTimeout(1300)
    assert.match(await p.getByRole('status').filter({ hasText: /Saved/ }).first().textContent(), /Saved/)

    // live page: dial-up skips on any key, trail follows the pointer, poll keeps one vote, sound is opt in
    await p.evaluate(() => sessionStorage.clear())
    await p.goto(`${B}/soho/${nm}`); await p.waitForTimeout(700)
    await p.getByRole('dialog', { name: 'Connecting' }).waitFor({ timeout: 3000 })
    await p.keyboard.press('x'); await p.waitForTimeout(250)
    assert.equal(await p.getByRole('dialog', { name: 'Connecting' }).count(), 0, 'any key skips dial-up')
    for (let i = 0; i < 8; i++) await p.mouse.move(100 + i * 25, 200 + i * 5)
    assert.ok((await p.locator('.hs-trail').count()) > 0, 'cursor trail dots')
    await p.getByRole('button', { name: 'Crisps' }).scrollIntoViewIfNeeded()
    await p.getByRole('button', { name: 'Crisps' }).click()
    await p.getByText('(your vote)').waitFor()
    assert.equal(await p.getByRole('button', { name: 'Biscuits' }).count(), 0, 'cannot vote twice')
    await p.reload(); await p.waitForTimeout(500); await p.keyboard.press('x')
    await p.getByText('(your vote)').waitFor()
    const snd = p.getByRole('button', { name: /^Play chiptune/ })
    await snd.scrollIntoViewIfNeeded()
    assert.equal(await snd.getAttribute('aria-pressed'), 'false', 'sound is off until asked')
    await snd.click(); await p.getByRole('button', { name: /^Stop chiptune/ }).waitFor({ timeout: 3000 })
    await p.getByRole('button', { name: /^Stop chiptune/ }).click()
    assert.equal(await p.locator('iframe').count(), 0)
    const card = p.locator('a[href="https://youtu.be/dQw4w9WgXcQ"]'); assert.equal(await card.getAttribute('rel'), 'noopener noreferrer')
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `public overflow at ${W}`)
    // reduced motion turns both extras off
    const rm = await b.newContext({ viewport: { width: W, height: 900 }, reducedMotion: 'reduce' }); const rp = await rm.newPage()
    await rp.addInitScript((data) => { for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v) }, await p.evaluate(() => Object.fromEntries(Object.entries(localStorage))))
    await rp.goto(`${B}/soho/${nm}`); await rp.waitForTimeout(600)
    assert.equal(await rp.getByRole('dialog', { name: 'Connecting' }).count(), 0, 'no dial-up under reduced motion')
    for (let i = 0; i < 8; i++) await rp.mouse.move(100 + i * 25, 200 + i * 5)
    assert.equal(await rp.locator('.hs-trail').count(), 0, 'no trail under reduced motion')
    await rm.close()
    await p.screenshot({ path: `${out}/new-blocks-${W}.png`, fullPage: true })

    // saved copy has every new block and no scripts or frames
    await p.goto(`${B}/build/soho/${nm}`); await p.waitForTimeout(700)
    const [dl3] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export my page' }).click()])
    const f3 = resolve(`docs/.tmp-new-${W}.html`); await dl3.saveAs(f3)
    const h3 = readFileSync(f3, 'utf8'); rmSync(f3)
    for (const t of ['Test Song - Test Artist', 'Cosy', 'Launch day', 'Tomato soup', 'shelf-note', 'Neighbour Mara', 'Card song', 'Mine', 'Visitor no.', 'Last updated', 'Sound is off in a saved copy', 'Voting works on the live page.', 'hs-div-stars', 'data:image/png;base64,'])
      assert.ok(h3.includes(t), `export has ${t}`)
    assert.ok(execScripts(h3) === 0 && !/<iframe/i.test(h3), 'export has no executable script or iframe')
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `overflow at ${W}`)
    // ---- export and ownership: edit key, QR, key file, restore, zip, CSV, import round trip, language ----
    await show('Theme')
    const own = p.getByRole('region', { name: 'Edit key, export and backup' })
    await own.getByRole('heading', { name: 'Edit key' }).waitFor()
    await own.getByRole('button', { name: 'Show key' }).click()
    const key = await own.getByLabel('Your edit key').inputValue()
    assert.match(key, new RegExp(`^homestead-key:1:soho:${nm}:[0-9a-f-]{36}:[0-9a-f]{64}$`))
    await own.getByRole('button', { name: 'Show as QR code' }).click()
    assert.equal(await own.getByRole('img', { name: `QR code of the edit key for /soho/${nm}` }).count(), 1)
    const qrBox = await own.getByRole('img', { name: /QR code of the edit key/ }).boundingBox()
    assert.ok(qrBox && qrBox.width >= 150 && qrBox.x + qrBox.width <= W + 1, 'QR code visible and inside the viewport')
    await own.getByRole('button', { name: 'Copy key' }).click()
    await own.getByRole('status').filter({ hasText: /Edit key copied|copy it by hand/ }).waitFor()
    const [kf] = await Promise.all([p.waitForEvent('download'), own.getByRole('button', { name: 'Download key file' }).click()])
    assert.equal(kf.suggestedFilename(), `${nm}-edit-key.txt`)
    const kpath = resolve(`docs/.tmp-${nm}-key.txt`); await kf.saveAs(kpath)
    const ktext = readFileSync(kpath, 'utf8'); assert.ok(ktext.includes(key) && /Anyone who has this key can edit/.test(ktext))

    // a "new browser": same stored pages, but no ownership list and no token
    const fresh = await b.newContext({ viewport: { width: W, height: 900 } }); const fp = await fresh.newPage(); const ferrs = []
    fp.on('console', (m) => m.type() === 'error' && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL)|Failed to load resource/.test(m.text()) && ferrs.push(m.text()))
    fp.on('pageerror', (e) => ferrs.push(String(e)))
    const store = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k !== 'homestead:v1:owned' && k !== 'homestead:v1:tokens')))
    await fp.addInitScript((data) => { if (!sessionStorage.getItem('hs-seeded')) { for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v); sessionStorage.setItem('hs-seeded', '1') } }, store)
    await fp.goto(`${B}/build/soho/${nm}`); await fp.waitForTimeout(600)
    assert.match(await fp.locator('h1').textContent(), /not your homestead/)
    await fp.getByLabel('Paste your edit key').fill(key.slice(0, -1) + (key.endsWith('0') ? '1' : '0'))
    await fp.getByRole('button', { name: 'Use this key' }).click()
    assert.match(await fp.getByRole('alert').filter({ hasText: /edit key/ }).textContent(), /does not match this page/)
    await fp.getByLabel('Paste your edit key').fill('hello')
    await fp.getByRole('button', { name: 'Use this key' }).click()
    assert.match(await fp.getByRole('alert').filter({ hasText: /edit key/ }).textContent(), /does not look like/)
    await fp.getByLabel('Open key file').setInputFiles(kpath); await fp.waitForTimeout(600)
    assert.match(await fp.locator('h1').first().textContent(), new RegExp(`Building /soho/${nm}`), 'key file restores ownership')
    assert.ok(await fp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `restored builder overflow at ${W}`)
    assert.deepEqual(ferrs, [], 'fresh browser console errors'); await fresh.close(); rmSync(kpath)

    // zip export, then import it back over a changed page (round trip)
    const original = await names()
    const [zd] = await Promise.all([p.waitForEvent('download'), own.getByRole('button', { name: 'Download backup zip' }).click()])
    assert.equal(zd.suggestedFilename(), `${nm}-homestead.zip`)
    const zpath = resolve(`docs/.tmp-${nm}.zip`); await zd.saveAs(zpath)
    const z = unzip(new Uint8Array(readFileSync(zpath)))
    assert.ok(z.ok, 'zip opens'); assert.deepEqual([...z.files.keys()], ['index.html', 'homestead.json', 'README.txt'])
    const bj = JSON.parse(new TextDecoder().decode(z.files.get('homestead.json')))
    assert.equal(bj.format, 'homestead-backup'); assert.equal(bj.blocks.length, original.length)
    assert.ok(!JSON.stringify(bj).includes(key.split(':').pop()), 'backup never contains the edit token')
    await show('Blocks'); await p.getByRole('button', { name: 'Add Text block', exact: true }).click()
    await show('Blocks'); await p.getByRole('button', { name: 'Add Divider block', exact: true }).click()
    assert.equal((await names()).length, original.length + 2)
    await show('Theme')
    await own.getByLabel('Import from an export').setInputFiles(zpath)
    await own.getByRole('status').filter({ hasText: new RegExp(`Imported ${original.length} blocks`) }).waitFor()
    assert.deepEqual(await names(), original, 'zip import restores the exact block list')
    // the saved HTML page alone also imports
    const hpath = resolve(`docs/.tmp-${nm}.html`); writeFileSync(hpath, z.files.get('index.html'))
    await show('Blocks'); await p.getByRole('button', { name: 'Add Divider block', exact: true }).click(); await show('Theme')
    await own.getByLabel('Import from an export').setInputFiles(hpath); await p.waitForTimeout(400)
    assert.deepEqual(await names(), original, 'html import restores the exact block list')
    await own.getByLabel('Import from an export').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('nope') })
    await own.getByRole('status').filter({ hasText: /Choose a \.zip, \.html or \.json file/ }).waitFor()
    rmSync(zpath); rmSync(hpath)
    // guestbook CSV
    const [cd] = await Promise.all([p.waitForEvent('download'), own.getByRole('button', { name: 'Guestbook CSV' }).click()])
    assert.equal(cd.suggestedFilename(), `${nm}-guestbook.csv`)
    const cpath = resolve(`docs/.tmp-${nm}.csv`); await cd.saveAs(cpath)
    assert.ok(readFileSync(cpath, 'utf8').startsWith('\ufeffsigned_at,name,message,owner_reply,replied_at,pinned,hidden,seen')); rmSync(cpath)

    // pictures in the saved copy: one host allows cross-origin use (embedded), one cannot be read (kept as an address, noted).
    // Playwright's fulfilled responses skip the browser's CORS check, so the unreadable host is simulated as unreachable;
    // a CORS refusal takes the same path in offlineAssets.ts (the image load fails).
    if (W === 1440) {
      await ctx.route('https://cors.example/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG, headers: { 'access-control-allow-origin': '*' } }))
      await ctx.route('https://nocors.example/**', (r) => r.abort())
      for (const u of ['https://cors.example/a.png', 'https://nocors.example/b.png']) {
        await show('Blocks'); await p.getByRole('button', { name: 'Add Image block', exact: true }).click(); await show('Edit')
        await aside.getByLabel('Image web address').fill(u); await aside.getByLabel('Alt text').fill('Stub ' + u.slice(8, 14))
      }
      await p.waitForTimeout(800)
      const [pd] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export my page' }).click()])
      await p.getByText(/1 picture comes from other websites/).waitFor()
      const ppath = resolve(`docs/.tmp-${nm}-pics.html`); await pd.saveAs(ppath)
      const ph = readFileSync(ppath, 'utf8')
      assert.ok(!ph.includes('src="https://cors.example/a.png"') && ph.includes('src="https://nocors.example/b.png"'), 'CORS picture embedded, the other kept')
      assert.match(ph, /src="data:image\/jpeg;base64,[^"]+" alt="Stub cors.e"/)
      assert.match(ph, /1 picture comes from another website/)
      const pc = await b.newContext({ offline: true }); const pq = await pc.newPage(); const pnet = []
      await pc.route(/^https?:/, (r) => r.abort())
      pq.on('request', (r) => /^https?:/.test(r.url()) && pnet.push(r.url()))
      await pq.goto('file://' + ppath)
      // pictures are loading="lazy": scroll through so every one is requested
      await pq.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } })
      await pq.waitForTimeout(400)
      assert.deepEqual(pnet, ['https://nocors.example/b.png'], 'offline copy only asks for the noted picture')
      assert.ok(await pq.evaluate(() => [...document.images].some((i) => i.src.startsWith('data:image/jpeg') && i.complete && i.naturalWidth > 0)), 'embedded picture renders offline')
      await pc.close(); rmSync(ppath)
    }

    // language: Arabic flips the page right to left in preview, live page and saved copy
    await show('Theme'); await p.getByLabel('Page language').selectOption('ar'); await p.waitForTimeout(800)
    assert.match(await p.locator('aside').innerText(), /reads right to left/)
    await show('Preview')
    assert.equal(await p.locator('.hs-page').first().getAttribute('dir'), 'rtl')
    const [ad] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export my page' }).click()])
    const apath = resolve(`docs/.tmp-${nm}-ar.html`); await ad.saveAs(apath)
    assert.match(readFileSync(apath, 'utf8'), /<html lang="ar" dir="rtl">/); rmSync(apath)
    await p.goto(`${B}/soho/${nm}`); await p.waitForTimeout(600)
    assert.equal(await p.locator('.hs-page').getAttribute('dir'), 'rtl'); assert.equal(await p.locator('.hs-page').getAttribute('lang'), 'ar')
    assert.equal(JSON.parse(await p.locator('script[type="application/ld+json"]').textContent()).inLanguage, 'ar')
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `rtl page overflow at ${W}`)
    await p.screenshot({ path: `${out}/rtl-${W}.png`, fullPage: true })
    await p.goto(`${B}/soho/${nm}/box`); await p.waitForTimeout(400)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `box view overflow at ${W}`)
    await p.screenshot({ path: `${out}/box-${W}.png`, fullPage: true })
    await p.goto(`${B}/soho/${nm}/text`); await p.waitForTimeout(400)
    assert.equal(await p.locator('article').getAttribute('dir'), 'rtl')
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `text view overflow at ${W}`)
    await p.screenshot({ path: `${out}/text-${W}.png`, fullPage: true })
    await p.goto(`${B}/build/soho/${nm}`); await p.waitForTimeout(600); await show('Theme')
    await p.getByLabel('Page language').selectOption('en'); await p.waitForTimeout(800)

    {
    // ---- v3: insertion points, palette drag, block toolbar, export menu, phone sheet ----
    await p.goto(`${B}/build/soho/${nm}`); await p.waitForTimeout(700); await show('Blocks')
    const v3n0 = (await names()).length
    await p.getByRole('button', { name: 'Insert a block at the top' }).click()
    await p.getByRole('button', { name: 'Insert Divider block at the top' }).click(); await p.waitForTimeout(150)
    assert.equal((await names())[0], 'Divider', 'insert at the top'); assert.equal((await names()).length, v3n0 + 1)
    await show('Blocks')
    await p.getByRole('button', { name: /^Insert a block after Divider/ }).first().click()
    await p.getByRole('button', { name: /^Insert Text block after Divider/ }).click(); await p.waitForTimeout(150)
    assert.equal((await names())[1], 'Text', 'insert between blocks'); assert.match(await ann(), /position 2 of/)
    assert.equal(await p.locator('ul[aria-label="Page blocks"] > li[data-id]').count(), v3n0 + 2, 'insert rows are not blocks')
    if (W >= 1024) {
      // Palette and insert rows sit in one scrolling column, so a real mouse drag needs auto-scroll; synthetic events exercise our handlers.
      const dt = await p.evaluateHandle(() => new DataTransfer())
      await p.getByRole('button', { name: /^Add Quote of the day block$/ }).locator('xpath=..').dispatchEvent('dragstart', { dataTransfer: dt })
      assert.equal(await dt.evaluate((d) => d.getData('application/x-homestead-block')), 'quote', 'palette tile sets the block type')
      const drop = p.locator('[data-insert="1"]')
      await drop.dispatchEvent('dragover', { dataTransfer: dt }); assert.ok(await drop.getByText('Drop here').isVisible(), 'drop row lights up')
      await drop.dispatchEvent('drop', { dataTransfer: dt })
      await p.waitForTimeout(200)
      assert.equal((await names())[1], 'Quote of the day', 'dragging from the palette inserts at the drop row')
    }
    // block toolbar in the preview: hover on desktop, always on the selected block on a phone
    await show('Preview')
    const frame = p.getByTestId('preview-frame')
    const tools = frame.getByRole('toolbar', { name: 'Divider block tools' }).first()
    if (W >= 1024) {
      assert.equal(await tools.evaluate((e) => getComputedStyle(e).opacity), '0', 'hidden until hover')
      await frame.locator('.blk').first().hover(); await p.waitForTimeout(250)
      assert.equal(await tools.evaluate((e) => getComputedStyle(e).opacity), '1', 'shown on hover')
    } else {
      await show('Blocks'); await row('Divider').getByRole('button', { name: /, edit$/ }).first().click(); await p.getByRole('button', { name: 'Close editor' }).click()
      await show('Preview'); await p.waitForTimeout(250)
      assert.equal(await tools.evaluate((e) => getComputedStyle(e).opacity), '1', 'selected block keeps its toolbar on touch')
    }
    const nTools = (await names()).length
    await tools.getByRole('button', { name: 'Duplicate Divider block' }).click(); await p.waitForTimeout(200)
    await show('Blocks'); assert.equal((await names()).length, nTools + 1, 'toolbar duplicate')
    // export menu: the main button keeps working; the arrow adds zip, JSON, text and box
    const more = p.getByRole('button', { name: 'More export options' })
    await more.click()
    assert.equal(await p.getByRole('menuitem').count(), 5)
    assert.match(await p.evaluate(() => document.activeElement?.textContent ?? ''), /One HTML page/, 'focus lands in the menu')
    await p.keyboard.press('ArrowDown')
    assert.match(await p.evaluate(() => document.activeElement?.textContent ?? ''), /Zip with README/)
    await p.keyboard.press('Escape')
    assert.equal(await p.getByRole('menu').count(), 0); assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'More export options', 'Escape returns focus to the arrow')
    await more.click()
    const [zd3] = await Promise.all([p.waitForEvent('download'), p.getByRole('menuitem', { name: 'Zip with README' }).click()])
    assert.equal(zd3.suggestedFilename(), `${nm}-homestead.zip`)
    await more.click()
    const [jd3] = await Promise.all([p.waitForEvent('download'), p.getByRole('menuitem', { name: 'JSON backup only' }).click()])
    assert.equal(jd3.suggestedFilename(), `${nm}-homestead.json`)
    const jpath3 = `${out}/_menu.json`; await jd3.saveAs(jpath3)
    const jb = JSON.parse(readFileSync(jpath3, 'utf8')); rmSync(jpath3)
    assert.equal(jb.format, 'homestead-backup'); assert.ok(!JSON.stringify(jb).includes('edit_token') && !/hs1-/.test(JSON.stringify(jb)), 'JSON backup holds no edit key')
    await more.click()
    assert.equal(await p.getByRole('menuitem', { name: 'Text-only version' }).getAttribute('href'), `/soho/${nm}/text`)
    assert.equal(await p.getByRole('menuitem', { name: /moving-box label/ }).getAttribute('href'), `/soho/${nm}/box`)
    await p.screenshot({ path: `${out}/export-menu-${W}.png` })
    await p.keyboard.press('Escape')
    // block editor: a real overlay sheet with a focus trap on a phone, the side column on a desktop
    await show('Blocks')
    await row('Text').getByRole('button', { name: /, edit$/ }).first().click(); await p.waitForTimeout(350)
    const sheet = p.getByRole('dialog', { name: 'Block editor' })
    if (W < 1024) {
      assert.ok(await sheet.isVisible(), 'sheet opens as a dialog')
      const box = await sheet.boundingBox(); assert.ok(box.y > 60 && box.y + box.height <= 900, 'sheet floats over the page')
      assert.equal(await sheet.evaluate((e) => getComputedStyle(e.parentElement).position), 'fixed')
      for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); assert.ok(await p.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), `focus stays in the sheet (tab ${i})`) }
      for (let i = 0; i < 40; i++) { await p.keyboard.press('Shift+Tab'); assert.ok(await p.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), `shift+tab ${i}`) }
      await p.screenshot({ path: `${out}/sheet-${W}.png` })
      await p.keyboard.press('Escape'); await p.waitForTimeout(150)
      assert.equal(await p.getByRole('dialog', { name: 'Block editor' }).count(), 0, 'Escape closes the sheet')
      assert.ok(await p.evaluate(() => !!document.activeElement?.closest('ul[aria-label="Page blocks"]')), 'focus returns to the block row')
    } else {
      assert.equal(await sheet.count(), 0, 'no dialog role on desktop'); assert.ok(await p.locator('aside').getByLabel('Text', { exact: false }).first().isVisible())
    }
    }
    console.log(`v2 flows OK @${W}`)
  }
  // ---- first-run tour: shown once, skippable, remembered ----
  {
    const raw = await chromium.launch()
    const dump = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage)))
    delete dump['homestead:v1:tour']
    for (const [W, how] of [[1440, 'finish'], [390, 'skip'], [1440, 'escape']]) {
      const tc = await raw.newContext({ viewport: { width: W, height: 844 } }); const tp = await tc.newPage(); const terrs = []
      tp.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && terrs.push(m.text()))
      await tp.addInitScript((d) => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1') } }, dump)
      await tp.goto(`${B}/build/soho/flow-390`); await tp.waitForTimeout(900)
      const tour = tp.getByRole('dialog', { name: /Add blocks/ })
      assert.ok(await tour.isVisible(), `tour appears on first visit (${how} @${W})`)
      assert.match(await tour.textContent(), /Quick tour, 1 of 4/)
      if (how === 'finish') {
        for (let i = 0; i < 3; i++) await tp.getByRole('button', { name: /^Next/ }).click()
        assert.ok(await tp.getByRole('heading', { name: 'Publish, then keep a copy' }).isVisible())
        await tp.getByRole('button', { name: 'Start building' }).click()
      } else if (how === 'skip') await tp.getByRole('button', { name: 'Skip tour' }).click()
      else await tp.keyboard.press('Escape')
      await tp.waitForTimeout(200)
      assert.equal(await tp.getByTestId('tour').count(), 0, 'tour closes')
      assert.equal(await tp.evaluate(() => localStorage.getItem('homestead:v1:tour')), 'done', 'remembered')
      await tp.reload(); await tp.waitForTimeout(700)
      assert.equal(await tp.getByTestId('tour').count(), 0, `tour does not return (${how} @${W})`)
      assert.deepEqual(terrs, [])
      await tc.close()
    }
    await raw.close()
  }
  await p.setViewportSize({ width: 1440, height: 900 })
  console.log('OK')
} catch (e) { console.error('FAIL', e.message); errs.push('assert') }
console.log('console errors:', errs); await b.close(); srv.kill(); process.exit(errs.length ? 1 : 0)
