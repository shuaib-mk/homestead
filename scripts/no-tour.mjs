// The builder shows a first-run tour (a modal dialog) in a fresh browser profile. Scripts that test something else mark it as
// seen in every context they open. e2e-builder.mjs opens one un-patched browser to test the tour itself.
export const TOUR_KEY = 'homestead:v1:tour'
export function skipTour(browser) {
  const mark = () => { try { localStorage.setItem('homestead:v1:tour', 'done') } catch { /* ignore */ } }
  const newContext = browser.newContext.bind(browser)
  browser.newContext = async (o) => { const c = await newContext(o); await c.addInitScript(mark); return c }
  browser.newPage = async (o) => (await browser.newContext(o)).newPage()
  return browser
}
