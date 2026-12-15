# QA

## UI sweep (fix/ui-sweep)

### AFTER (FEAT-002)

Full pass, 19 viewports, including the hostile-content pages, the hostile builder and the exported HTML opened from disk: 0 findings (BEFORE: 1203).
`node scripts/layout.mjs --ci` also reports 0. Unit tests (247), a11y (45 pages), csp, budget and the e2e scripts pass. `docs/exported-sample.html` and the screenshots in `docs/screenshots` and `docs/visual` were regenerated.

### FEAT-003 verification run (fix/ui-sweep)

| Check | Result | Evidence |
|---|---|---|
| `npm run build` | PASS | tsc -b and vite build |
| `npm test` | PASS | 248 tests in 29 files (the export test now asserts counter digits carry no `data-layout-overlap-ok`) |
| `scripts/migration-test.mjs` | PASS | all checks pass |
| `scripts/budget.mjs` | PASS | entry 121.0 of 160 kB gzip, total JS 300.5 of 310 kB, CSS 13.8 of 20 kB |
| smoke, e2e-public, e2e-builder, qa, ownership, csp | PASS | each exits 0 with `console errors: []`; the browser scripts cover 390 and 1440 |
| `scripts/a11y.mjs` | PASS | 45 pages audited, 0 violations |
| `scripts/visual.mjs --update`, then re-run | PASS | re-run shows 0.000% pixel difference on the compared shots |
| `scripts/layout.mjs --ci` twice | PASS | 0 findings both times, `.json` and `.md` reports byte-identical |
| Layout checker catches a re-broken case | PASS | with `main{min-width:700px}` temporarily added, `--ci --widths 320` reported 2310 findings (42 page-overflow-x) and exited 1; the CSS was reverted |
| CI wiring | DONE | `node scripts/layout.mjs --ci` is a blocking step after `playwright install` in `.github/workflows/ci.yml`; job timeout raised from 15 to 25 minutes; runs with `--jobs 2` (5m25s in the sandbox) |

Not run in this pass: the full 19 viewport `node scripts/layout.mjs` (last full pass is the FEAT-002 result of 0 findings), `zip-crosscheck.mjs`, and any run on a GitHub runner. The CI step has never executed on a runner, so its duration there is unknown. Visual baselines still come from the sandbox fonts and the CI visual step stays advisory. `docs/screenshots/after` was refreshed; `docs/exported-sample.html` was left as committed in FEAT-002.

### BEFORE numbers

`node scripts/layout.mjs` (Playwright, 19 viewports, about 35 routes and states each) on main 7bb5564 plus the checker only.
Two full runs produced byte-identical `docs/layout-before.json`. The full list is in `docs/layout-before.md`.
It includes the landing hero defects from the bug report: the Mailbox overlapping the UNDER CONSTRUCTION pill and the Landscape sun and cloud cut by the viewBox.
Some findings are intentional truncation (`text-truncated`) or small links and will be triaged in later features, so the totals are a baseline, not a defect count.

Total findings: 1203

| Viewport | Findings |
|---|---|
| 320 | 203 |
| 360 | 68 |
| 390 | 49 |
| 430 | 43 |
| 540 | 42 |
| 640 | 34 |
| 768 | 34 |
| 820 | 34 |
| 1024 | 52 |
| 1280 | 55 |
| 1440 | 55 |
| 1920 | 55 |
| 844x390 landscape | 34 |
| 390 reduced-motion | 49 |
| 1440 reduced-motion | 55 |
| 390 high-contrast | 49 |
| 1440 high-contrast | 55 |
| 1280 zoom200 (640px) | 34 |
| 640 zoom200 (320px) | 203 |

| Kind | Findings |
|---|---|
| outside-viewport | 217 |
| overlap-art-text | 22 |
| overlap-text | 13 |
| page-overflow-x | 65 |
| svg-cut | 19 |
| text-clipped | 326 |
| text-truncated | 123 |
| touch-target | 418 |

## Redesign foundations run (feat/redesign-foundations)
Demo mode, headless Chromium against `vite preview` with the real CSP.

| Check | Result | Evidence |
|---|---|---|
| `npm run build` | PASS | |
| `node scripts/budget.mjs` | PASS | entry 155.3 kB gzip of 160 (was 153.5) |
| `npm test` | PASS, 21 files, 177 tests | |
| `node scripts/migration-test.mjs` | PASS, 138 PASS lines, 0 FAIL | unchanged from baseline |
| smoke, e2e-public, e2e-builder, qa | PASS, console errors [] | 390 and 1440 |
| `node scripts/a11y.mjs` | PASS | 32 pages audited, 0 problems |
| Landing overflow | PASS | scrollWidth 390 at 390, 1440 at 1440 |

## Builder improvements run (feat/builder-improvements, current)
Demo mode, headless Chromium via Playwright against `vite preview` with the `vercel.json` headers (real CSP). Run with `bash .agents/run-qa.sh`.

| Check | Result | Evidence |
|---|---|---|
| `npm run build` | PASS | Entry JS 133.9 kB gzip (budget 160, was 123.4) |
| `node scripts/budget.mjs` | PASS | entry 133.9, exportHtml chunk 62.8, CSS 7.9 kB gzip |
| `npm test` | PASS, 12 files, 83 tests | New: history (6), contrast (4, including every neighbourhood accent at 4.5), snapshots (4), block schema, clipboard, templates and overrides (14), image resize, safeImageUrl, link check (6), palette filter (3), export of columns, overrides, data URLs, custom accent and Netscape (4) |
| `node scripts/migration-test.mjs` | PASS, 42 of 42 | No migration changes in this branch |
| smoke, e2e-public, qa | PASS, no console errors | 390 and 1440 |
| e2e-builder | PASS, no console errors | New v2 flows run at 1440 and 390: claim with Band template, palette search, duplicate, undo and redo by keyboard and buttons, Alt+Arrow move with announcement, bulk duplicate and delete, copy and paste, colour override with AA and below-AA messages, spacing, mobile preview width 390, image file choose (data URL) and rejection of svg, broken image with Try again, link checker message and limits text, custom accent contrast, Netscape preset, Recipe template then undo, JSON export, import, bad JSON message, snapshot restore, restore last saved, `?` dialog open and Esc close, no horizontal overflow |

Defects found while building: the mid-grey `#888888` I used to test the below-AA warning actually passes with dark text (4.9), so the test uses `#777777` (best ratio 4.48). Two Enchanted Forest accents scored 4.36 and 4.22 and were darkened. A broken-image test over plain http was blocked by the CSP (`img-src` allows https only), which is correct behaviour; the test uses https.

Honest limits: the link checker only checks format. Supabase mode with the new block fields was not run (BLOCKERS.md). Screenshots in `docs/screenshots/` were regenerated by this run.

## Foundations and CI run (chore/foundations-ci, current)

Baseline on `main` (1dd81c1) before changes: build PASS, 31 Vitest tests PASS, migration test 20 PASS, smoke / e2e-public / e2e-builder / qa PASS with `console errors: []`.

| Check | Result | Evidence |
|---|---|---|
| `npm run build` | PASS | strict `tsc -b`, then vite build |
| `npm test` | PASS, 6 files, 42 tests | 5 new error-log tests, 6 new spam tests; one existing length test changed to use varied text because 500 identical characters is now spam |
| `node scripts/migration-test.mjs` | PASS, 42 of 42 | 20 earlier checks plus 22 new: spam parity (11 cases), spam and repeated-word inserts rejected, clean insert allowed, rate-events table and guard hidden from anon, cap of 10 per 10 minutes, deleting entries does not reset the limit, window slides, cleanup removes stale events, migration is re-runnable |
| `node scripts/budget.mjs` | PASS | entry JS 123.4 / 160 kB gzip, largest lazy chunk 62.6 / 90, total JS 193.5 / 260, CSS 7.4 / 20 |
| `.github/workflows/ci.yml` | PASS (parse only) | Parsed with js-yaml: valid, 12 steps. Not yet run on GitHub; the first PR run is the real test |
| smoke, e2e-public, e2e-builder, qa | PASS | each `console errors: []`; run at 1440 and 390 px; e2e-public now also checks the spam message, skip link (first Tab stop, visible on focus, moves focus to main), footer privacy line, `/errors` log and clear, error boundary fallback on a corrupt stored page, and no overflow on `/errors` at 390 |
| Touch targets | PASS | Footer "Error log" link made 44px tall after the 390 check flagged it |
| `scripts/prod-check.mjs` vs https://homesteadd.vercel.app | PASS | 390 and 1440: five security headers present, CSP `script-src 'self'`, no CSP violations, no broken images, no horizontal scroll on 5 routes, `console errors: []`. `/robots.txt` returned HTML (not deployed yet) |
| Lighthouse (live site, mobile preset, before this branch) | recorded | `/`: performance 100, accessibility 95, best practices 100, SEO 91. `/explore`: same. `/soho/lenses-by-mara`: performance 82 (LCP 3.8 s, layout shift from remote photos), accessibility 92, best practices 77 (third-party cookies from the image host), SEO 92 |
| Lighthouse findings fixed here | PASS (code), re-score after deploy | white on brick buttons was 3.1:1, now ink on brick; hit counter `aria-label` on a `p` without a role, now `role="img"`; `robots.txt` missing, now added |
| Lighthouse findings not fixed | open | LCP and layout shift on pages with remote photos; third-party cookies set by the photo host; source maps not shipped. Listed in STATUS.md |

Not verified: the new SQL on a live Supabase project (BLOCKERS.md).

## Final polish run (previous)
Date 2026-11-20. Code commit `39902bff6c2e81ffdcf1159a642acfed2c3907df` on branch `fix/final-polish`, branched from `main` at `2f864d5`. Demo mode: no `VITE_SUPABASE_*` variables, no `.env`. Headless Chromium via Playwright against a production build (`npm run build`, then `vite preview`). `vite preview` now serves the headers from `vercel.json` (see `vite.config.ts`), so every browser script runs under the real Content-Security-Policy.

| Check | Result |
|---|---|
| `npm run build` | PASS (strict `tsc -b`, then vite build) |
| `npm test` | PASS, 5 files, 31 tests (3 new: safeUrl scheme bypasses, safeUrl output encoding, exported HTML with hostile input) |
| `node scripts/migration-test.mjs` | PASS, 20 of 20 checks |
| `scripts/smoke.mjs` | PASS, `console errors: []`. Also asserts the five security headers are present, no `securitypolicyviolation` events fire, no seeded link points at example.com, internal seeded links return 200, and a hostile guestbook message renders as text with 0 injected elements and no script execution |
| `scripts/e2e-public.mjs` | PASS, `console errors: []` |
| `scripts/e2e-builder.mjs` | PASS, `console errors: []` (viewports 1440 and 390; webring buttons 44.3px tall) |
| `scripts/qa.mjs` | PASS, `console errors: []` |

What this pass changed, and how it was checked:
- **Placeholder links.** The new link-list block now defaults to "Explore Homestead" (`/explore` on the live site). Sample pages link to other sample pages, Explore and Claim. Links are absolute `https://homesteadd.vercel.app/...` URLs because `safeUrl` only allows http(s). smoke.mjs lists the rendered hrefs and requests each internal one.
- **Security headers** in `vercel.json`: CSP (`default-src 'self'`, scripts from self only, Google Fonts, https images, Supabase connect, `frame-ancestors 'self'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` with camera, microphone and geolocation off. Not verified on Vercel itself, only under `vite preview` with the same values.
- **Social meta.** `og:image` is the absolute `https://homesteadd.vercel.app/og.svg` and `og:url` is added.
- **URL safety.** `safeUrl` already rejected everything below; tests now pin it: mixed-case and upper-case `javascript:`, leading spaces, newlines, tabs, NUL and C0 control characters and no-break space, tabs and newlines inside the scheme, `vbscript:`, `data:` (also upper case), protocol-relative `//` and `///`, backslashes, relative paths, `file:`, `blob:`, `ftp:`, `mailto:`, `about:`, bare `https` and `http:`. No code change was needed. The exported HTML goes through the same function and the same escaping; a unit test feeds it hostile titles, text, alt text, link labels, `javascript:` and `//` URLs, a quote-breaking URL and a hostile guestbook entry, and finds no script tags, event-handler attributes or unsafe hrefs.
- **Guestbook and text.** There is no raw-HTML block in this app. All user text is rendered by React (escaped) or by `esc()` in the exporter, and guestbook input also has well-formed tags stripped on entry.

Limits: CSP and headers were checked locally only. Supabase was not run against a live project (BLOCKERS.md). Some tests below are history from earlier runs and cite earlier counts (28 tests).

## Earlier run (owner-token RLS, Supabase seeding, visual review)
Date 2026-11-20. Code commit `4c44ac1b95e136bfb2b8c9eb20ae6719fd7c3e89` on branch `chore/finish` (docs-only commits follow it). Demo mode: no `VITE_SUPABASE_*` variables in the shell, no `.env` file. Headless Chromium via Playwright.

| Check | Result |
|---|---|
| `npm run build` | PASS (exit 0, strict `tsc -b` then vite build) |
| `npm test` | PASS, 5 files, 28 tests |
| `node scripts/migration-test.mjs` | PASS, 20 of 20 checks (anon cannot update, delete, read the hash or write counters; RPCs reject a wrong token and token-less pages; right token saves and deletes; migration re-runs cleanly) |
| `scripts/smoke.mjs` | PASS, `console errors: []` |
| `scripts/e2e-public.mjs` | PASS, `console errors: []` |
| `scripts/e2e-builder.mjs` | PASS, `console errors: []`, webring buttons 44.3px tall at 1440 and 390 |
| `scripts/qa.mjs` | PASS, `console errors: []` |
| Visual review at 1440 and 390: landing, explore, claim, 404, published page, builder | PASS. No horizontal overflow and no interactive element under 44px once animations settle (a 43px reading on the builder preview's sign button came from the 220ms entrance scale, not the layout). No visual defects found, so no CSS changes. Screenshots refreshed in `docs/screenshots/`. |
| Supabase path against a live project | NOT RUN (no project available). SQL tested on PGlite only. See BLOCKERS.md. |

The scripts regenerated `docs/exported-sample.html` and some screenshots.

## Re-run after review fixes
Run against code commit `4bbc293d092295548aac1e1707aa757506081d12` (the review-fix commit; branch `chore/qa-rerun`, same code as `feat/homestead` and `main`). Demo mode: no `VITE_SUPABASE_*` variables in the shell, no `.env` file.

| Check | Result |
|---|---|
| `npm run build` | PASS |
| `npm test` | PASS, 5 files, 28 tests |
| `scripts/smoke.mjs` | PASS, `console errors: []` |
| `scripts/e2e-public.mjs` | PASS, `console errors: []` |
| `scripts/e2e-builder.mjs` | PASS, `console errors: []` (webring buttons now measured after animations settle and asserted >= 44px; no small targets reported) |
| `scripts/qa.mjs` | PASS, `console errors: []` |

Nothing failed, so no code changes were needed. The run regenerated `docs/exported-sample.html`. The sections below are the original QA from before the review fixes.

Run on branch `feat/homestead`, demo mode (no env vars), headless Chromium via Playwright.
Commands: `npm run build`, `npm test` (28 tests), `node scripts/qa.mjs` (core flow + screenshots), `node scripts/e2e-public.mjs`, `node scripts/e2e-builder.mjs`, `node scripts/smoke.mjs`. All report `console errors: []`.

## Definition of done
| Item | Result | Evidence |
|---|---|---|
| `npm run build` | PASS | `tsc -b && vite build` exits 0, strict TS |
| Zero console errors | PASS | All four browser scripts print `console errors: []` (failed picsum image loads offline are filtered; the renderer shows a placeholder) |
| Core flow land, claim, build, publish, view, sign, counter, webring, export, open file | PASS | `scripts/qa.mjs` prints OK, covering every step; exported file opened via `file://` offline and shows the edited heading and the signed entry |

## Product spec
| Feature | Result | Evidence |
|---|---|---|
| Landing: story hero, 6 neighbourhood cards, sample strip, webring and export promise, footer | PASS | `landing-1440.png`, `landing-390.png`; e2e-public counts 6 hood links |
| Claim rules: 3-24 chars, a-z 0-9 hyphen, no edge hyphen, reserved names, live availability, plain-word errors | PASS | Unit tests for name validation; qa.mjs rejects `admin` and `-bad-`; e2e-public shows "taken in SoHo" |
| Claim creates starter page, celebration, opens builder | PASS | qa.mjs waits for `/build/motorcity/qa-garage`; builder lists 4 starter blocks |
| 11 block types (add, edit, render) | PASS | e2e-builder adds and edits all 11 types |
| Reorder: drag, keyboard drag, move buttons, glide | PASS | e2e-builder pointer, keyboard sensor and button reorder asserted |
| Delete with confirm | PASS | e2e-builder "Keep it" keeps, "Delete block" removes |
| Theme controls: 5 patterns tinted by neighbourhood, 3 font pairs, accents | PASS | e2e-builder; preview and public page have identical `--hs-*` style |
| Save and publish: autosave indicator, Published state, View page | PASS | "Saved just now" asserted; publish/unpublish toggles Published/Draft; draft gives 404 |
| Public page: street sign, theme, footer link, per-page title | PASS | Title `tester-one's page · SoHo · Homestead` asserted |
| Guestbook rules: 50/500 limits, plain text, no links, newest first, empty state, owner delete, cooldown | PASS | `<script>` input renders as text; second sign shows "sign again in"; empty state "No one has signed yet" |
| Hit counter: persisted, ticks per view, animated digits | PASS | qa.mjs: count +1 after reload; edits do not reset it |
| Webring: previous/random/next | PASS | qa.mjs hops via Next and Random from `/soho/lenses-by-mara` (ring of 2 after claiming a second SoHo page) |
| Webring single-page case | PASS | qa.mjs: MotorCity page shows "only homestead in MotorCity" and links to itself |
| Explore: counts, newest, Surprise me | PASS | e2e-public sees "Travelling..." overlay then lands on a page; `?hood=soho` shows "Newest in SoHo" |
| Export: one self-contained HTML, offline render | PASS | No `<script>` or stylesheet link; offline `file://` context renders; `export-offline-*.png` |
| 5 seeded samples with entries and counts | PASS | `src/data/seeds.ts`: 5 pages in 5 neighbourhoods, 12 entries; each opens in smoke.mjs |
| SEO, titles, favicon | PASS | `index.html` title, description, Open Graph, `favicon.svg`, `og.svg`; per-page titles via `useMeta` |
| Themed 404 | PASS | `/soho/nope` shows "This homestead hasn't been built yet" |
| `vercel.json` SPA fallback and security headers | PASS | Rewrite `/(.*)` to `/index.html`; deep links load under `vite preview`; headers section checked by smoke.mjs |
| Supabase code path | PASS (static) | Build type-checks `supabaseRepo`; columns, check constraints, RPC `increment_page_views(hid)` and RLS in the migration match its queries. Not run against a live project, see BLOCKERS.md |
| A11y: labels, alt, keyboard, focus, reduced motion, lang | PASS | Inputs located by label in every script, keyboard reorder works, `lang="en"`, one `h1` per page, reduced-motion rules in `index.css` |
| Touch targets >= 44px at 390px | PASS | e2e-builder measures webring buttons after animations finish at 1440px and 390px: Previous 148.2x44.3, Random 135.2x44.3, Next 109.2x44.3 px. The earlier 42.7px was a mid pop-in reading; no CSS change needed |
| 390px layout, no horizontal scroll | PASS | `scrollWidth <= innerWidth` asserted for landing, explore, claim, public pages, builder tabs, export |
| 1440px layout | PASS | Screenshots reviewed |

## Design hard rules
| Rule | Result | Evidence |
|---|---|---|
| No emoji as UI icons | PASS | Regex search of `src` and `index.html` for emoji ranges finds none; icons are lucide SVGs |
| No blue-purple gradients | PASS | Gradients are hard-stop patterns (hazard stripe, dots, grids), no blends |
| Pixel font only on headings and labels | PASS | Silkscreen via `font-display` on headings, chips, buttons and labels; body text uses Space Grotesk |

## Defects found and fixed during QA
- Builder at 390px scrolled sideways (953px wide) because implicit grid columns grew with palette and block rows. Fixed with `minmax(0,1fr)` columns in `Builder.tsx`, `Palette.tsx`, `BlockList.tsx`.
- Supabase `select` policy hid unpublished pages from their owner. Changed to `using (true)`; the app already hides drafts.

## Screenshots
`docs/screenshots/`: `landing-1440.png`, `landing-390.png`, `builder-1440.png`, `builder-390.png`, `published-1440.png`, `published-390.png`, plus `export-offline-1440.png` and `export-offline-390.png`.

## New blocks (feat/new-blocks)
| Check | Result | Evidence |
|---|---|---|
| Build, 119 Vitest tests, 42 migration checks (no migration changes) | PASS | `npm run build`, `npm test`, `node scripts/migration-test.mjs` |
| Bundle budget | PASS | Entry 144.8 kB gzip of 160. `chiptune` is a 0.5 kB lazy chunk |
| Add, edit and preview all 14 new blocks and 4 dividers at 1440 and 390 | PASS | `e2e-builder.mjs` |
| Avatar saved as PNG data URL (keyboard and pointer drawing) | PASS | `e2e-builder.mjs` |
| Dial-up skips on any key; cursor trail dots appear; poll allows one vote and survives reload; sound off until Play | PASS | `e2e-builder.mjs` on the live page |
| Reduced motion: no dial-up, no trail | PASS | `e2e-builder.mjs` with `reducedMotion: 'reduce'` |
| Saved copy has every new block, no script or iframe | PASS | `exportHtml` tests and `e2e-builder.mjs` |
| No horizontal overflow, zero console errors | PASS | All four browser scripts |
Screenshots: `docs/screenshots/new-blocks-1440.png`, `new-blocks-390.png`.

## Community (feat/community)
| Check | Result | Evidence |
|---|---|---|
| Build, 135 Vitest tests, 99 migration checks (57 new) | PASS | `npm run build`, `npm test`, `node scripts/migration-test.mjs` |
| Bundle budget | PASS | Entry 149.3 kB gzip of 160 (community sections are a lazy chunk) |
| Anon cannot set hidden, pinned or reply on insert, cannot update, cannot write reactions, stamps or bulletins directly | PASS | `migration-test.mjs` |
| Owner RPCs reject wrong and other-owner tokens; hidden entries invisible to anon, visible to owner | PASS | `migration-test.mjs` |
| Reaction (30), passport (10) and bulletin (3) rate limits per 10 minutes; window slides; cleanup is privileged | PASS | `migration-test.mjs` |
| Spam and bad input rejected (link names, repeated words, unknown stamps, missing pages, long notes) | PASS | `migration-test.mjs`, `community.test.ts` |
| Passport, reaction, share, owner pin, reply, hide, unhide, bulletin, neighbours, postcard, Explore boards | PASS | `e2e-public.mjs` (demo mode) |
| Saved copy: hidden entries absent, pinned first, replies escaped, honest Random link | PASS | `exportHtml.test.ts` |
| Four browser scripts, zero console errors, no horizontal overflow at 390 and 1440 | PASS | `run-qa.sh` |
| Supabase mode against a live project | NOT RUN | No project available (BLOCKERS.md) |

## Export and ownership (feat/export-ownership)
| Check | Result | Evidence |
|---|---|---|
| Build, 174 Vitest tests, 107 migration checks (8 new) | PASS | `npm run build`, `npm test`, `node scripts/migration-test.mjs` |
| Bundle budget (entry now counted with its preloaded chunk) | PASS | 153.2 kB gzip of 160 (`index` 137.6 + preloaded `repo` 15.5). QR, zip, import, export renderer, text and box views are lazy chunks |
| QR generator matches the Python `qrcode` library module for module, and OpenCV decodes it (14 inputs, versions 1 to 10, levels L and M) | PASS | `scripts/qr-crosscheck.mjs`; golden and ISO RS example in `qr.test.ts` |
| Zip readable by Python `zipfile` (CRCs, UTF-8, binary, store method); our reader opens a Python zip and refuses a deflated one | PASS | `scripts/zip-crosscheck.mjs`, `zip.test.ts` |
| `check_edit_token`: right token true; wrong, empty, sample-page and unknown-page false; hash unreadable; 10 per 10 minutes, then refused | PASS | `migration-test.mjs` |
| Export then import round trip gives the same blocks (ids included) for all seeded pages and a v2-block page with Hebrew and a custom accent; zip, HTML-only and JSON-only paths | PASS | `backup.test.ts` |
| Hostile import (bad urls, duplicate or unsafe ids, unknown types, bad language) cleaned; plain-words errors | PASS | `backup.test.ts` |
| Saved copy opened with `offline: true` and every http(s) request aborted: fonts loaded from the file (Silkscreen, Lora, Courier Prime), zero network requests, no executable script | PASS | `e2e-builder.mjs` |
| Picture from a CORS host embedded and renders offline; picture from an unreachable host kept as its address, noted in the copy, and the only request the offline copy makes | PASS | `e2e-builder.mjs` (stubbed hosts at 1440) |
| Edit key shown, copied (or fallback message), downloaded as key file, QR visible inside the viewport | PASS | `e2e-builder.mjs` at 1440 and 390 |
| Fresh browser (no ownership, no token): wrong and malformed keys refused in plain words; key file restores the builder | PASS | `e2e-builder.mjs` at 1440 and 390 |
| Backup zip has index.html, homestead.json, README.txt, no token; importing it (and the HTML alone) restores the exact block list; junk file refused | PASS | `e2e-builder.mjs` at 1440 and 390 |
| Guestbook CSV downloads with BOM and header; quoting and formula defusing | PASS | `e2e-builder.mjs`, `ownership.test.ts` |
| Arabic page: `dir="rtl"` in preview, live page, text view and saved copy; JSON-LD `inLanguage` ar; no overflow | PASS | `e2e-builder.mjs`, screenshots `rtl-1440.png`, `rtl-390.png` |
| Public page JSON-LD present once, no CSP console error; text-only view and moving-box label; print media hides chrome and patterns | PASS | `e2e-public.mjs` |
| Four browser scripts, zero console errors, no horizontal overflow at 390 and 1440 | PASS | `run-qa.sh` |
| Supabase mode against a live project | NOT RUN | No project available (BLOCKERS.md) |
Screenshots: `docs/screenshots/box-1440.png`, `box-390.png`, `text-1440.png`, `text-390.png`, `rtl-1440.png`, `rtl-390.png`.

## feat/a11y-craft
| Check | Result | Evidence |
|---|---|---|
| Build, 177 Vitest tests (3 new for preferences), 107 migration checks | PASS | `npm run build`, `npm test`, `node scripts/migration-test.mjs` |
| Bundle budget | PASS | entry 154.0 of 160 kB gzip, `node scripts/budget.mjs` |
| axe-core, WCAG 2 A/AA and best practice, 28 page states (landing, Explore, claim, published, text view, box label, 404, builder blocks/edit/theme/preview, four pages in high contrast) at 390 and 1440 | PASS, 0 violations | `node scripts/a11y.mjs`. First run found 5 kinds of violation (below); all fixed, none silenced |
| Fixed: white on moss 3.4:1 (landing card, Published chip); block row, template and Share buttons whose accessible name omitted visible text; builder heading levels skipping | PASS | `a11y.mjs` |
| Reduce motion and High contrast toggles: `aria-pressed`, saved across reload, transitions 1 ms | PASS | `a11y.mjs` at 390 and 1440 |
| System `prefers-reduced-motion` and `prefers-contrast: more` set the defaults; an explicit choice beats them | PASS | `a11y.mjs`, `prefs.test.ts` |
| Keyboard delete of a block: confirm focused, focus lands on the replacement block, announced; "Keep it" returns focus to Delete | PASS | `a11y.mjs` |
| Keyboard delete of guestbook entries: focus moves to the next entry, then to the name field when none are left | PASS | `a11y.mjs` |
| Visual baselines, 8 pages at 390 and 1440 (16 images): 0.000% pixels differ on a second run; a deliberately altered baseline fails at 35% | PASS | `node scripts/visual.mjs` |
| Four browser scripts, zero console errors at 390 and 1440 (demo mode) | PASS | `run-qa.sh` |
| Visual baselines on the CI runner | NOT RUN | Advisory in CI (`continue-on-error`, diffs uploaded as the `visual-diff` artifact) until baselines are regenerated on the runner with `node scripts/visual.mjs --update`. Baselines come from this sandbox's fonts; see BLOCKERS.md |

## docs/demo-polish: full rerun (final)
Every check was run in the foreground, one after another, on the final tree (`docs/demo-polish`).
| Check | Result | Numbers |
|---|---|---|
| `npm run build` (tsc strict plus Vite) | PASS | no errors; only the large-chunk notice from Vite |
| `npm test` | PASS | 21 files, 177 tests |
| `node scripts/migration-test.mjs` (PGlite, anon and owner roles) | PASS | 123 checks, 0 failed |
| `node scripts/budget.mjs` | PASS | entry 153.5 of 160 kB gzip (index plus one preloaded chunk); largest lazy chunk 76.8 of 90; total JS 265.2 of 290 (limit raised from 260 for the lazy Built with Kiro chunk, 19.9 kB); CSS 9.3 of 20 |
| `node scripts/zip-crosscheck.mjs` | PASS | our zip against Python `zipfile` |
| `node scripts/smoke.mjs` | PASS | zero console errors; XSS payload rendered as text, 0 injected elements |
| `node scripts/e2e-public.mjs` | PASS | zero console errors; includes the new Built with Kiro flow |
| `node scripts/e2e-builder.mjs` | PASS | v2 flows at 1440 and at 390, zero console errors |
| `node scripts/qa.mjs` | PASS | zero console errors; screenshots regenerated |
| `node scripts/a11y.mjs` | PASS | 32 page states audited at 390 and 1440 (28 earlier, plus Built with Kiro closed and fully open at each width), 0 axe violations, focus checks pass |
| `node scripts/visual.mjs` | PASS | 18 baselines (was 16; two new for Built with Kiro), 0 failures. `notfound-390` and `notfound-1440` were refreshed with `--update` because the footer link now shows there (0.66% and 0.22% changed); all others were 0.000% |
| Built with Kiro page: reached from the footer, h1, all seven files listed, hook and requirements text visible after opening | PASS | `e2e-public.mjs` |
| Demo strip | PASS | `node scripts/demo-strip.mjs` wrote a 1998 x 844 PNG from five real frames |
| Supabase mode against a live project | NOT RUN | No project available (BLOCKERS.md) |
| Visual baselines on the CI runner | NOT RUN | Advisory in CI (`continue-on-error`, diffs uploaded as the `visual-diff` artifact) until baselines are regenerated on the runner with `node scripts/visual.mjs --update`. Baselines come from this sandbox's fonts (BLOCKERS.md) |
| GIF or screen recording | NOT DONE | No recorder installed; README uses a still screenshot strip and says so |
Note: `.agents/run-qa.sh` was not used for the final run. Backgrounded runs are killed in this sandbox, so its steps were run directly in the foreground, plus `a11y`, `visual`, `budget`, `zip-crosscheck` and `migration-test`, which it does not include.


## Redesign (feat/redesign-public-polish-docs): full rerun
| Check | Result | Numbers |
|---|---|---|
| `npm run build` | PASS | no errors |
| `npm test` | PASS | 22 files, 181 tests |
| `node scripts/migration-test.mjs` | PASS | 138 checks, 0 failed |
| `node scripts/budget.mjs` | PASS | entry 119.5 of 160 kB gzip; largest lazy chunk 80.0 of 90; total JS 286.6 of 290; CSS 12.4 of 20. Largest chunks: entry `index` 96.9, `exportBundle` 80.0, `Builder` 35.7; Explore, Claim and Builder are separate lazy chunks, not in the entry |
| `node scripts/zip-crosscheck.mjs` | PASS | zip opens in Python `zipfile` |
| `node scripts/qr-crosscheck.mjs` | NOT RUN | Fails on the unmodified base tree too (script error in this sandbox), unrelated to this branch |
| smoke, e2e-public, e2e-builder, qa | PASS | zero console errors at 390 and 1440; new 390px assertions for View page link, Draft/Published state, and the Claim compact sign. Builder chrome at 390 is 122 px (limit 130) |
| `node scripts/a11y.mjs` | PASS | 32 page states, 0 axe violations |
| `node scripts/visual.mjs` | PASS | builder baselines regenerated with `--update` after the bar change, second run 0.000% on all |
| Screenshots | DONE | `docs/screenshots/` and `after/` regenerated; `before-after-*` strips via `scripts/before-after.mjs` |
| Visual baselines on the CI runner | NOT RUN | CI-runner baselines still differ from these sandbox baselines (fonts), so visual stays advisory in CI |

## Ownership gate (feat/security-ownership-gate)
| Check | Result | Notes |
|---|---|---|
| `npm test` | PASS | 204 tests (181 before), including safeJson, remix, import limits, zip limits |
| `node scripts/migration-test.mjs` | PASS | 138 checks, unchanged: no SQL changed on this branch |
| `node scripts/budget.mjs` | PASS | entry 120.0 of 160 kB gzip, total JS 288.4 of 290 kB |
| `node scripts/ownership.mjs` | PASS | at 390 and 1440, demo mode: 5 samples and one existing page without its key show "This is not your homestead" with no editing, export, snapshot or moderation controls; forged, foreign and made-up keys refused; real key restores; sample copy lands as a draft with 0 guestbook entries |
| smoke, e2e-public, e2e-builder, qa | PASS | zero console errors at 390 and 1440 |
| `node scripts/a11y.mjs` | PASS | 32 page states, 0 axe violations |
| Supabase behaviour | NOT RUN | no live project; server rules only tested on PGlite |

## Server hardening (feat/security-server-hardening)
| Check | Result | Notes |
|---|---|---|
| `npm test` | PASS | 223 tests in 27 files (209 before the review fixes): rotation in demo mode and against a mocked Supabase client including cut-off rotations, `jsonbBytes` against Postgres, migration sample section against `seeds.ts` |
| `node scripts/migration-test.mjs` | PASS | 251 checks (138 before; 237 before the review fixes, 14 added for sample-id squatting and the NOT VALID constraint), 0 failures. Attackers: no token, wrong token, token of another page, against update, delete entry, flags, reply, owner list, bulletin, rotate and key check; 27 direct-table denials; claim, seeding, view-cap and rotation checks. Each attacker check compares an md5 of every table before and after |
| Guard removal | PASS | with a guard removed the tests failed: seed allowlist (4 failures), rotate token check (13), claim policy (2), view limiter (1); after the review fixes, the sample exception put back into the claim policy (3), and the pending-key write removed from `rotateEditKey` (5 unit tests); files restored, run green again |
| `node scripts/csp.mjs` | PASS | no `'unsafe-inline'` in `style-src`; 0 CSP violations and 0 console errors across landing, explore, claim, builder, samples, text and box views, 404s at 390 and 1440; the self-check saw 4 injected violations; page background and `--hs-accent` confirmed applied |
| `node scripts/ownership.mjs` | PASS | adds: rotation confirmation can be cancelled, the old key is refused after rotation, the new key restores ownership (390 and 1440) |
| `node scripts/budget.mjs` | PASS | entry 120.1 of 160 kB gzip, total JS 289.8 of 290 kB (limit unchanged, 0.3 kB headroom; the next feature must lazy-split or raise the limit deliberately) |
| smoke, e2e-public, e2e-builder, qa | PASS | zero console errors at 390 and 1440 |
| `node scripts/a11y.mjs` | PASS | 32 page states, 0 axe violations (the rotation confirmation is only rendered after the button is pressed, so it is not in the audited states) |
| Supabase behaviour | NOT RUN | no live project; server rules only tested on PGlite |
| COOP and CSP on Vercel | NOT RUN | verified with `vite preview` serving the same `vercel.json` |

## Visual identity pass (feat/visual-identity-and-themes)

Critique with screenshot names: `docs/visual-critique.md`. Before: `docs/screenshots/before-v3/`. After: `docs/screenshots/after-v3/`.

| Check | Result | Evidence |
|---|---|---|
| `npm test` | PASS | 214 tests (5 new in `src/lib/themePresets.test.ts`: unique ids, sanitizeTheme round trip, keeps language and extras, clears custom accent, accent text contrast at least 3:1 in all six neighbourhoods) |
| `node scripts/migration-test.mjs` | PASS | unchanged, no SQL touched |
| `node scripts/budget.mjs` | PASS | entry 120.6 of 160 kB, total JS 292.5 of 310 kB (limit raised from 290, see DECISIONS.md) |
| smoke, e2e-public, e2e-builder, qa, csp, ownership | PASS | zero console errors at 390 and 1440; csp.mjs 0 violations |
| Theme gallery applies a preset | PASS | e2e-builder: 8 cards, apply School notebook, `aria-pressed` true, preview background and accent change |
| `node scripts/a11y.mjs` | PASS | 32 page states, 0 axe violations |
| `node scripts/visual.mjs` | PASS | baselines regenerated with `--update`, then 0.000% diff |
| After merging the server-hardening review fixes | PASS | 228 tests in 28 files, 251 migration checks, total JS 292.8 of 310 kB, smoke, e2e-public, e2e-builder, qa, ownership, csp (0 violations), a11y (32 states, 0 violations) and visual (0.000% diff) rerun on the merge commit |
| Phones and other browsers | NOT RUN | Chromium only |
| Dark-mode look of the new sign materials | NOT RUN | |

## Visual round 2: builder onboarding and Explore (feat/visual-builder-explore)
| Check | Result | Evidence |
|---|---|---|
| `npm run build`, `npm test` | PASS | 233 tests (17 explore filter/sort/URL, 2 tour flag) |
| `node scripts/migration-test.mjs` | PASS | 237 checks, no SQL touched |
| `node scripts/budget.mjs` | PASS | entry 120.7 of 160 kB, total JS 299.1 of 310 kB, no budget change |
| smoke, e2e-public, e2e-builder, qa, ownership | PASS | zero console errors at 390 and 1440 |
| `node scripts/csp.mjs` | PASS | 0 violations; no static style attributes added |
| `node scripts/a11y.mjs` | PASS | 45 audited states, 0 violations, including tour, export menu, insert panel, phone sheet, block toolbar, Explore empty search |
| `node scripts/visual.mjs` | PASS | baselines regenerated with `--update`, then 0 problems |
| Tour appears once, skip/Escape/finish all remember it, no return after reload | PASS | e2e-builder, three runs (1440 finish, 390 skip, 1440 Escape) |
| Explore search, hood filter, sort in the URL; clear; deep link restores the inputs | PASS | e2e-public |
| Insert row at top and between blocks; announcement; rows not counted as blocks | PASS | e2e-builder at both widths |
| Palette drag onto an Insert row | PASS with a caveat | e2e-builder sends synthetic dragstart, dragover and drop events to our handlers. A real mouse drag was tried with Playwright and did not complete: in a 900 px viewport the palette tile and the Insert row sit in the same scrolling column, hundreds of pixels apart. Not verified with a real pointer or on touch. Click-to-add and Insert rows are the dependable paths. |
| Preview toolbar: hidden until hover on desktop, always on for the selected block on phone, duplicate works | PASS | e2e-builder computed opacity |
| Phone editor is a dialog over the page, Tab and Shift+Tab stay inside for 40 presses each, Escape closes and focus returns to the block row | PASS | e2e-builder at 390 |
| Export menu: arrow keys, Escape returns focus, zip, JSON (no edit key inside), text and box links | PASS | e2e-builder |
| Claim page height at 390 | 2288 px, was 3334 | measured with `scrollHeight`; still long |
| Real devices, Safari, Firefox | NOT RUN | Chromium only. Firefox is known to treat draggable buttons differently, so the draggable wrapper is a `li` |
| Screen reader pass (NVDA, VoiceOver) | NOT RUN | only axe and keyboard checks |
| After merging the server-hardening review fixes | PASS | 247 tests in 29 files, 251 migration checks, total JS 299.7 of 310 kB, smoke, e2e-public, e2e-builder, qa, ownership, csp (0 violations), a11y (45 states, 0 violations) and visual (0.000% diff) rerun on the merge commit; conflicts in `Builder.tsx` (kept the tour and phone sheet, used `jsonbBytes` for `pageBytes`) and `BLOCKERS.md` resolved by hand |

## Review follow-up (layout checker)

Server start now polls the URL and fails if `vite preview` exits. `.hs-digit` is skipped by class, so exports no longer include the test attribute. Claim name font floor is .7rem. Builder chrome measured 142 px at 390 and 100 px at 844x390 (asserted at most 40%). After the changes: build, tsc, `npm test` (248), `layout.mjs --ci --jobs 2` (0 findings), a11y (45 pages, no problems), e2e-builder, budget and visual all pass.
