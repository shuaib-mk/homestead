// Accessibility audit with axe-core in headless Chromium at 390 and 1440, in normal and high-contrast mode,
// plus keyboard checks: focus restoration after delete, toggles persisted, reduced motion honoured.
// Run after `npm run build`. Fails on any axe violation (wcag2a, wcag2aa, wcag21a, wcag21aa, best-practice).
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { skipTour } from './no-tour.mjs'
const axeSrc = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const srv = spawn('npx', ['vite', 'preview', '--port', '4176'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4176'
const b = skipTour(await chromium.launch()); const errs = []; let checked = 0
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']
// axe-core fetches cross-origin stylesheets to inspect them; the page's own CSP (connect-src) blocks that fetch and logs it. That message is an artefact of the audit, not a page error.
const focused = (loc) => loc.evaluate((e) => e === document.activeElement)

async function audit(p, label) {
  await p.evaluate(axeSrc)
  const r = await p.evaluate((tags) => axe.run(document, { runOnly: { type: 'tag', values: tags } }), TAGS)
  checked++
  for (const v of r.violations) errs.push(`${label}: ${v.id} (${v.impact}) ${v.help} -> ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
  console.log(`${r.violations.length ? 'FAIL' : 'PASS'} ${label} (${r.passes.length} rules passed)`)
}

try {
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: width === 390 ? 800 : 900 } }); const p = await ctx.newPage()
    p.on('console', (m) => m.type() === 'error' && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL)|Failed to load resource|fonts\.googleapis\.com\/css2/.test(m.text()) && errs.push(`console @${width}: ${m.text()}`))
    p.on('pageerror', (e) => errs.push(`pageerror @${width}: ${e}`))
    const go = async (u) => { await p.goto(B + u); await p.waitForLoadState('networkidle'); await p.waitForTimeout(500) }
    const pages = { landing: '/', explore: '/explore', claim: '/new', published: '/soho/lenses-by-mara', text: '/soho/lenses-by-mara/text', box: '/soho/lenses-by-mara/box', notfound: '/zzz/yyy', kiro: '/built-with-kiro' }
    for (const [name, u] of Object.entries(pages)) { await go(u); await audit(p, `${name} @${width}`) }
    // Built with Kiro again with every file open (scrollable text regions must be keyboard focusable)
    await go('/built-with-kiro'); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true))); await p.waitForTimeout(200); await audit(p, `kiro all open @${width}`)
    // claim a page to reach the builder
    await go('/new'); await p.getByLabel('2. Choose a name').fill(`a11y-${width}`); await p.waitForTimeout(500)
    await p.getByRole('button', { name: 'Claim this address' }).click(); await p.waitForURL(/\/build\//, { timeout: 6000 }); await p.waitForTimeout(600)
    await audit(p, `builder blocks @${width}`)
    for (const tab of ['Edit', 'Theme', 'Preview']) {
      const t = p.getByRole('tab', { name: tab }).or(p.getByRole('button', { name: tab, exact: true }))
      if (await t.first().isVisible().catch(() => false)) { await t.first().click(); await p.waitForTimeout(400); await audit(p, `builder ${tab.toLowerCase()} @${width}`) }
    }
    // States that only exist after a click: axe cannot see them in the pages above.
    const blocksTab = p.getByRole('tab', { name: 'Blocks', exact: true }); if (await blocksTab.isVisible().catch(() => false)) { await blocksTab.click(); await p.waitForTimeout(300) }
    await p.getByRole('button', { name: 'Insert a block at the top' }).click(); await p.waitForTimeout(200); await audit(p, `builder insert panel open @${width}`)
    await p.getByRole('button', { name: 'Cancel insert' }).click()
    await p.getByRole('button', { name: 'More export options' }).click(); await p.waitForTimeout(250); await audit(p, `builder export menu open @${width}`)
    await p.keyboard.press('Escape')
    const editTab = p.getByRole('tab', { name: 'Edit', exact: true })
    if (await editTab.isVisible().catch(() => false)) {
      await editTab.click(); await p.waitForTimeout(400)
      assert.ok(await p.getByRole('dialog', { name: 'Block editor' }).isVisible(), 'phone editor is a dialog'); await audit(p, `builder phone bottom sheet open @${width}`)
      await p.keyboard.press('Escape'); await p.waitForTimeout(200)
    }
    const prevTab = p.getByRole('tab', { name: 'Preview', exact: true }); if (await prevTab.isVisible().catch(() => false)) { await prevTab.click(); await p.waitForTimeout(300) }
    await p.getByTestId('preview-frame').getByRole('button', { name: /^Move .* block down$/ }).first().focus(); await p.waitForTimeout(250); await audit(p, `builder preview block toolbar shown @${width}`)
    // The tour needs a profile that has not seen it, so use an unpatched browser and claim a page there.
    const raw = await chromium.launch(); const tp = await (await raw.newContext({ viewport: { width, height: width === 390 ? 800 : 900 } })).newPage()
    await tp.goto(B + '/new'); await tp.getByLabel('2. Choose a name').fill(`tour-${width}`); await tp.waitForTimeout(500)
    await tp.getByRole('button', { name: 'Claim this address' }).click(); await tp.waitForURL(/\/build\//, { timeout: 6000 })
    await tp.getByTestId('tour').waitFor(); await tp.waitForTimeout(400)
    await audit(tp, `builder first-run tour open @${width}`)
    await raw.close()
    await go('/explore?q=zzzqq'); assert.ok(await p.getByText(/Nothing matches/).isVisible()); await audit(p, `explore empty search @${width}`)
    await go('/explore?hood=soho&sort=visited'); await audit(p, `explore hood and sort @${width}`)
    // high contrast
    await go('/'); await p.getByRole('button', { name: 'High contrast' }).click()
    assert.equal(await p.evaluate(() => document.documentElement.dataset.contrast), 'high')
    for (const [name, u] of Object.entries({ landing: '/', explore: '/explore', claim: '/new', published: '/soho/lenses-by-mara' })) { await go(u); await audit(p, `${name} high-contrast @${width}`) }
    await p.reload(); assert.equal(await p.evaluate(() => document.documentElement.dataset.contrast), 'high', 'high contrast persisted')
    assert.equal(await p.getByRole('button', { name: 'High contrast' }).getAttribute('aria-pressed'), 'true')
    await p.getByRole('button', { name: 'High contrast' }).click()
    // reduced motion toggle sets the attribute, survives reload and zeroes transitions
    await p.getByRole('button', { name: 'Reduce motion' }).click()
    assert.equal(await p.evaluate(() => document.documentElement.dataset.motion), 'reduce')
    await p.reload(); assert.equal(await p.evaluate(() => document.documentElement.dataset.motion), 'reduce')
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.btn')).transitionDuration), '0.001s', 'toggle reduces transitions')
    await ctx.close()
  }

  // OS-level defaults and explicit override
  const os = await b.newContext({ reducedMotion: 'reduce', contrast: 'more' }); const op = await os.newPage()
  await op.goto(B + '/')
  assert.equal(await op.evaluate(() => document.documentElement.dataset.motion), 'reduce', 'prefers-reduced-motion default')
  assert.equal(await op.evaluate(() => document.documentElement.dataset.contrast), 'high', 'prefers-contrast default')
  assert.equal(await op.getByRole('button', { name: 'Reduce motion' }).getAttribute('aria-pressed'), 'true')
  await op.getByRole('button', { name: 'Reduce motion' }).click()
  await op.reload(); assert.equal(await op.evaluate(() => document.documentElement.dataset.motion), 'full', 'explicit choice beats the OS setting')
  await os.close(); console.log('PASS OS defaults and override')

  // Focus restoration by keyboard in the builder and the guestbook
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage()
  p.on('pageerror', (e) => errs.push(`pageerror focus: ${e}`))
  await p.clock.install()
  await p.goto(B + '/new'); await p.getByLabel('2. Choose a name').fill('focus-test'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Claim this address' }).click(); await p.waitForURL(/\/build\//); await p.waitForTimeout(600)
  await p.goto(B + '/soho/focus-test'); await p.waitForTimeout(500)
  for (const who of ['Ana', 'Ben']) { await p.getByLabel('Your name').first().fill(who); await p.getByLabel('Message').first().fill('hi ' + who); await p.getByRole('button', { name: /sign/i }).first().click(); await p.waitForTimeout(400); await p.clock.fastForward(31_000) /* skip the 30 s signing cooldown */ }
  await p.getByRole('button', { name: 'Delete entry from Ben' }).focus(); await p.keyboard.press('Enter')
  assert.ok(await focused(p.getByRole('button', { name: 'Yes, delete' })), 'guestbook confirm focused')
  await p.keyboard.press('Enter'); await p.waitForTimeout(300)
  assert.ok(await focused(p.getByRole('button', { name: 'Delete entry from Ana' })), 'focus moves to the remaining entry')
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(300)
  assert.ok(await focused(p.getByLabel('Your name').first()), 'last entry deleted: focus goes to the name field')
  console.log('PASS guestbook delete focus restoration')
  await p.goto(B + '/build/soho/focus-test'); await p.waitForTimeout(600)
  const items = p.locator('ul[aria-label="Page blocks"] > li[data-id]')
  const n = await items.count()
  const delBtn = () => items.nth(1).getByRole('button', { name: /^Delete .* block$/ })
  await delBtn().focus(); await p.keyboard.press('Enter')
  assert.ok(await focused(items.nth(1).getByRole('button', { name: 'Delete block' })), 'confirm button focused')
  await p.keyboard.press('Enter'); await p.waitForTimeout(250)
  assert.equal(await items.count(), n - 1)
  assert.ok(await focused(items.nth(1).locator('button[aria-pressed]')), 'focus lands on the block that took its place')
  assert.match(await p.getByTestId('announce').textContent(), /block deleted/)
  await delBtn().focus(); await p.keyboard.press('Enter')
  await p.keyboard.press('Tab'); await p.keyboard.press('Enter') // "Keep it"
  assert.ok(await focused(delBtn()), 'Keep it returns focus to Delete')
  console.log('PASS builder delete focus restoration')

  await ctx.close()
} catch (e) { errs.push(String(e.stack ?? e).split('\n').slice(0, 4).join(' | ')) }
console.log(`axe pages audited: ${checked}`)
console.log('problems:', errs); await b.close(); srv.kill(); process.exit(errs.length ? 1 : 0)
