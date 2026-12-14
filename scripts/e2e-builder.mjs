// Drives the builder and export in headless Chromium against `vite preview`. Run after `npm run build`.
// The exported file is opened via file:// with the network blocked to prove it renders offline.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
const srv = spawn('npx', ['vite', 'preview', '--port', '4175'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4175'
const out = resolve('docs/screenshots'); mkdirSync(out, { recursive: true })
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = []
p.on('console', (m) => m.type() === 'error' && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL)|Failed to load resource/.test(m.text()) && errs.push(m.text()))
p.on('pageerror', (e) => errs.push(String(e)))
const names = async () => p.locator('ul[aria-label="Page blocks"] > li .font-display').allTextContents()
try {
  await p.goto(B + '/new')
  await p.getByLabel('2. Choose a name').fill('builder-test'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Claim this address' }).click()
  await p.waitForURL('**/build/soho/builder-test', { timeout: 6000 })
  assert.equal(await p.getByTestId('publish-state').textContent(), 'Published')
  const start = await names(); assert.equal(start.length, 4)

  // add every block type
  for (const t of ['Heading', 'Text', 'Image', 'Gallery', 'Link list', 'Webring', 'Divider', 'Under construction', 'Stamp wall'])
    await p.getByRole('button', { name: `Add ${t} block`, exact: true }).click()
  assert.equal((await names()).length, 13)

  // edit each type via side panel
  const edit = async (label, nth = 0) => { await p.locator('ul[aria-label="Page blocks"] > li').filter({ hasText: label }).nth(nth).getByRole('button', { name: /^Edit /, exact: false }).first().click() }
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
  const grab = (pg) => pg.locator('.hs-page').evaluate((el) => el.innerText.replace(/\s+/g, ' ').replace(/\d{6}/, '').replace('Thanks for signing! ', '').trim())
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

  // non-owner cannot edit
  const other = await b.newContext(); const op = await other.newPage()
  await op.goto(B + '/build/soho/lenses-by-mara'); assert.match(await op.locator('h1').textContent(), /belongs to someone else/); await other.close()

  // export
  await p.goto(B + '/build/soho/builder-test'); await p.waitForTimeout(600)
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export my page' }).click()])
  assert.equal(dl.suggestedFilename(), 'builder-test-homestead.html')
  const file = resolve('docs/exported-sample.html'); await dl.saveAs(file)
  const html = readFileSync(file, 'utf8')
  assert.ok(!/<script/i.test(html) && !/<link[^>]+stylesheet/i.test(html), 'no scripts or external css')
  // offline: new context, offline, file://
  const off = await b.newContext({ viewport: { width: 1440, height: 900 }, offline: true }); const op2 = await off.newPage(); const oerrs = []
  op2.on('pageerror', (e) => oerrs.push(String(e)))
  await op2.goto('file://' + file); await op2.waitForTimeout(500)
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
    const open = async (label, nth = 0) => { await show('Blocks'); await row(label, nth).getByRole('button', { name: /^Edit /, exact: false }).first().click() }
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

    // templates: apply Recipe, undo, export JSON, import JSON, snapshots
    await show('Theme')
    const countBefore = (await names()).length
    await p.getByRole('button', { name: 'Use the Recipe page template' }).click()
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
    await p.getByRole('button', { name: 'Use the Project page template' }).click(); await p.getByRole('button', { name: 'Replace my page' }).click(); await p.waitForTimeout(200)
    assert.equal((await names()).length, 6)
    await p.locator('input[type=file][accept*="json"]').setInputFiles(jpath); await p.waitForTimeout(400)
    assert.equal((await names()).length, countBefore, 'imported JSON restores blocks')
    await p.locator('input[type=file][accept*="json"]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{nope') })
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
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `overflow at ${W}`)
    console.log(`v2 flows OK @${W}`)
  }
  await p.setViewportSize({ width: 1440, height: 900 })
  console.log('OK')
} catch (e) { console.error('FAIL', e.message); errs.push('assert') }
console.log('console errors:', errs); await b.close(); srv.kill(); process.exit(errs.length ? 1 : 0)
