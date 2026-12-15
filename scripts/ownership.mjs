// Probes the ownership gate in the browser (demo mode, 390 and 1440). Run after `npm run build`.
// What it proves: a visitor without the edit key sees a read-only screen at /build/..., has no editing or moderation
// controls on the public page, cannot take over a page with a forged or foreign key, and can make a content-only copy.
// What it cannot prove: Supabase behaviour. Server-side checks are covered by scripts/migration-test.mjs on PGlite.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { skipTour } from './no-tour.mjs'
const srv = spawn('npx', ['vite', 'preview', '--port', '4175'], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 3000))
const B = 'http://localhost:4175'
const SAMPLES = ['siliconvalley/nullpointer', 'soho/lenses-by-mara', 'sunsetstrip/the-static-hearts', 'heartland/nana-june', 'enchantedforest/fern-and-flame']
const b = skipTour(await chromium.launch()); const errs = []; const evidence = []
const watch = (p, tag) => {
  p.on('console', (m) => m.type() === 'error' && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL)|Failed to load resource/.test(m.text()) && errs.push(`${tag}: ${m.text()}`))
  p.on('pageerror', (e) => errs.push(`${tag}: ${e}`))
}
const OWNER_BUTTONS = /^(publish|unpublish|export|download|delete|undo|redo|snapshot|save|import)/i
/** Nothing that edits, publishes, exports or moderates may be in the DOM of a gated screen. */
async function assertNoEditing(p, where) {
  assert.equal(await p.locator('[data-testid="publish-state"], ul[aria-label="Page blocks"], [role="tablist"]').count(), 0, `${where}: builder chrome present`)
  const names = await p.getByRole('button').evaluateAll((bs) => bs.map((x) => (x.getAttribute('aria-label') || x.textContent || '').trim()))
  const bad = names.filter((n) => OWNER_BUTTONS.test(n))
  assert.deepEqual(bad, [], `${where}: owner buttons present: ${bad}`)
  assert.equal(await p.getByText(/snapshot/i).count(), 0, `${where}: snapshot UI present`)
}
async function gate(p, addr, vp) {
  await p.goto(`${B}/build/${addr}`); await p.getByRole('heading', { level: 1 }).waitFor()
  assert.equal(await p.getByRole('heading', { level: 1 }).textContent(), 'This is not your homestead')
  assert.ok(await p.getByRole('link', { name: 'View this page' }).isVisible())
  assert.ok(await p.getByRole('link', { name: 'Claim your own address' }).isVisible())
  assert.ok(await p.getByRole('link', { name: /Make a copy to my own address/ }).isVisible())
  await p.getByRole('heading', { name: 'I have an edit key' }).waitFor()
  assert.ok(await p.getByRole('button', { name: 'Use this key' }).isVisible())
  assert.match(await p.getByTestId('demo-honesty').textContent(), /Nobody else's demo data can reach yours/)
  await assertNoEditing(p, `${vp} /build/${addr}`)
}
async function publicHasNoOwnerControls(p, addr, vp) {
  await p.goto(`${B}/${addr}`); await p.waitForTimeout(700)
  const n = (re) => p.getByRole('button', { name: re }).count()
  const l = await p.getByRole('link', { name: /Back to the builder/ }).count()
  assert.equal(l + await n(/Delete entry from/) + await n(/^(Pin|Unpin|Hide|Unhide|Reply|Edit reply)\b/) + await n(/Pin a note|Replace the note/), 0, `${vp} /${addr}: owner controls visible`)
  assert.ok(await p.getByRole('link', { name: /Make a copy/ }).isVisible(), 'copy link on public page')
}
try {
  for (const vp of [{ w: 390, h: 844 }, { w: 1440, h: 900 }]) {
    const tag = `@${vp.w}`
    // A: the owner. B: a different visitor with its own storage.
    const ca = await b.newContext({ viewport: { width: vp.w, height: vp.h } }); const A = await ca.newPage(); watch(A, 'owner' + tag)
    const cb = await b.newContext({ viewport: { width: vp.w, height: vp.h } }); const V = await cb.newPage(); watch(V, 'visitor' + tag)
    const mine = `owner-${vp.w}`
    await A.goto(`${B}/new`); await A.getByLabel('2. Choose a name').fill(mine); await A.waitForTimeout(500)
    assert.ok(await A.getByTestId('demo-note').isVisible(), 'demo note on /new')
    await A.getByRole('button', { name: 'Claim this address' }).click(); await A.waitForURL(`**/build/soho/${mine}`, { timeout: 6000 })
    await A.getByRole('tab', { name: 'Theme' }).click(); await A.getByRole('button', { name: 'Show key' }).click()
    const key = await A.locator('input[readonly][type=text]').first().inputValue()
    assert.match(key, /^homestead-key:1:soho:owner-\d+:[0-9a-f-]{36}:[0-9a-f]{64}$/)
    // The owner sees owner controls on the public page.
    await A.goto(`${B}/soho/${mine}`); await A.waitForTimeout(600)
    await A.getByLabel('Your name').first().fill('Visitor'); await A.getByLabel('Message').first().fill('Nice page!')
    await A.getByRole('button', { name: /sign/i }).first().click(); await A.waitForTimeout(500)
    assert.ok(await A.getByRole('link', { name: /Back to the builder/ }).isVisible(), 'owner: back to builder')
    assert.ok(await A.getByRole('button', { name: /Delete entry from Visitor/ }).isVisible(), 'owner: delete entry')
    assert.ok(await A.getByRole('button', { name: /^Hide/ }).first().isVisible(), 'owner: hide')
    assert.ok(await A.getByRole('button', { name: /^Pin/ }).first().isVisible(), 'owner: pin')
    assert.ok(await A.getByRole('button', { name: /^Reply/ }).first().isVisible(), 'owner: reply')
    assert.equal(await A.getByRole('link', { name: /Make a copy/ }).count(), 0, 'owner does not get the copy link on their own page')
    // Gate for all samples, and for the page the other browser created.
    for (const s of SAMPLES) { await gate(V, s, tag); await publicHasNoOwnerControls(V, s, tag) }
    // Demo data is per browser, so another visitor's browser does not even contain the owner's page.
    await V.goto(`${B}/build/soho/${mine}`); await V.getByRole('heading', { level: 1 }).waitFor()
    assert.equal(await V.getByRole('heading', { level: 1 }).textContent(), "This homestead hasn't been built yet")
    // A page that exists in this browser but whose key it does not hold: drop the owner flag, as a different person would not have it.
    await A.goto(`${B}/`); await A.evaluate(() => { localStorage.setItem('homestead:v1:owned', '[]') })
    await gate(A, `soho/${mine}`, tag); await publicHasNoOwnerControls(A, `soho/${mine}`, tag)
    evidence.push(`${tag}: gate verified on ${SAMPLES.length} samples + 1 existing page without its key; no editing, export, snapshot or moderation controls in the DOM; owner controls shown only to the key holder; another browser's demo data does not contain the page at all`)
    // Forged keys do not grant anything. In A the page exists but ownership was dropped; V is a different browser.
    await A.goto(`${B}/build/soho/${mine}`); await A.getByRole('heading', { name: 'I have an edit key' }).waitFor()
    const forged = key.replace(/[0-9a-f]{64}$/, '0'.repeat(64))
    await A.getByLabel('Paste your edit key').fill(forged); await A.getByRole('button', { name: 'Use this key' }).click()
    await A.getByText('That edit key does not match this page.').waitFor()
    assert.equal(await A.getByRole('heading', { level: 1 }).textContent(), 'This is not your homestead')
    await V.goto(`${B}/build/soho/lenses-by-mara`); await V.getByRole('heading', { name: 'I have an edit key' }).waitFor()
    await V.getByLabel('Paste your edit key').fill(key); await V.getByRole('button', { name: 'Use this key' }).click()
    await V.getByText(/No page in this browser matches that edit key/).waitFor()
    const sampleKey = `homestead-key:1:soho:lenses-by-mara:00000000-0000-4000-8000-000000000002:${'a'.repeat(64)}`
    await V.getByLabel('Paste your edit key').fill(sampleKey); await V.getByRole('button', { name: 'Use this key' }).click()
    await V.getByText('That edit key does not match this page.').waitFor()
    await V.goto(`${B}/build/soho/lenses-by-mara`); await V.getByRole('heading', { level: 1 }).waitFor()
    assert.equal(await V.getByRole('heading', { level: 1 }).textContent(), 'This is not your homestead')
    evidence.push(`${tag}: forged token, another browser's key and a made-up key for a sample were all refused; the page and the sample stayed gated`)
    // The real key restores ownership for exactly that page.
    await A.getByLabel('Paste your edit key').fill(key); await A.getByRole('button', { name: 'Use this key' }).click()
    await A.getByTestId('publish-state').waitFor()
    evidence.push(`${tag}: the real key restored ownership of /soho/${mine} and opened the builder`)
    // Rotation: a new key retires the old one.
    await A.getByRole('tab', { name: 'Theme' }).click()
    await A.getByRole('button', { name: 'Make a new key and retire the old one' }).click()
    await A.getByText(/Retire the old key\?/).waitFor()
    await A.getByRole('button', { name: 'Keep the old key' }).click()
    assert.equal(await A.locator('input[readonly]').first().inputValue(), key, 'cancelling keeps the same key')
    await A.getByRole('button', { name: 'Make a new key and retire the old one' }).click()
    await A.getByRole('button', { name: 'Yes, make a new key' }).click()
    await A.getByText(/old key no longer works/).waitFor()
    const key2 = await A.locator('input[readonly][type=text]').first().inputValue()
    assert.match(key2, /^homestead-key:1:soho:owner-\d+:[0-9a-f-]{36}:[0-9a-f]{64}$/); assert.notEqual(key2, key, 'a different key')
    await A.goto(`${B}/`); await A.evaluate(() => { localStorage.setItem('homestead:v1:owned', '[]'); localStorage.removeItem('homestead:v1:tokens') })
    await A.goto(`${B}/build/soho/${mine}`); await A.getByRole('heading', { name: 'I have an edit key' }).waitFor()
    await A.getByLabel('Paste your edit key').fill(key); await A.getByRole('button', { name: 'Use this key' }).click()
    await A.getByText('That edit key does not match this page.').waitFor()
    await A.getByLabel('Paste your edit key').fill(key2); await A.getByRole('button', { name: 'Use this key' }).click()
    await A.getByTestId('publish-state').waitFor()
    evidence.push(`${tag}: rotation made a new key; the old key was refused and the new key restored ownership`)
    // Copy flow from a sample.
    await V.goto(`${B}/build/soho/lenses-by-mara`); await V.getByRole('link', { name: /Make a copy to my own address/ }).click()
    await V.getByTestId('copy-banner').waitFor()
    const cname = `copy-${vp.w}`
    await V.getByLabel('2. Choose a name').fill(cname); await V.waitForTimeout(500)
    await V.getByRole('button', { name: 'Claim this address and copy the page' }).click(); await V.waitForURL(`**/build/soho/${cname}`, { timeout: 6000 })
    await V.getByTestId('publish-state').waitFor()
    assert.match(await V.getByTestId('publish-state').textContent(), /Draft/)
    const blocks = await V.locator('ul[aria-label="Page blocks"] > li').count()
    assert.ok(blocks >= 5, 'copied blocks present: ' + blocks)
    // Original is unchanged and still gated; the copy has no guestbook entries.
    await V.goto(`${B}/soho/lenses-by-mara`); await V.waitForTimeout(600)
    assert.ok(await V.getByText('Lenses by Mara').first().isVisible())
    await V.goto(`${B}/build/soho/${cname}`); await V.getByTestId('publish-state').waitFor()
    await V.getByRole('button', { name: 'Publish' }).click(); await V.waitForTimeout(300)
    await V.goto(`${B}/soho/${cname}`); await V.waitForTimeout(800)
    const copyId = await V.evaluate((n) => JSON.parse(localStorage.getItem('homestead:v1:homesteads')).find((h) => h.name === n).id, cname)
    const copiedEntries = await V.evaluate((id) => JSON.parse(localStorage.getItem('homestead:v1:guestbook') || '[]').filter((e) => e.homesteadId === id).length, copyId)
    const copiedViews = await V.evaluate((id) => (JSON.parse(localStorage.getItem('homestead:v1:views') || '{}')[id] ?? 0), copyId)
    assert.equal(copiedEntries, 0, 'no guestbook entries copied')
    assert.ok(copiedViews <= 1, 'counter not copied (only this visit counts): ' + copiedViews)
    evidence.push(`${tag}: sample copied to /soho/${cname} as a draft with ${blocks} blocks, then published by its new owner; original still gated; stored guestbook entries for the copy: ${copiedEntries}; counter: ${copiedViews} (sample has 842+)`)
    await ca.close(); await cb.close()
  }
  console.log(evidence.join('\n'))
  console.log('console errors:', errs)
  assert.deepEqual(errs, [])
  console.log('OK')
} catch (e) { console.error(e); errs.push(String(e)) }
await b.close(); srv.kill(); process.exit(errs.length ? 1 : 0)
