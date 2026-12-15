# Decisions

- Stack as specified: React + Vite + TS strict + Tailwind v4 (`@tailwindcss/vite`), because it is the fastest setup with CSS-variable tokens.
- Pixel font: Silkscreen, headings/labels only; body Space Grotesk, as it keeps content pages readable.
- Drag and drop: @dnd-kit (core + sortable) with keyboard sensor, because it gives accessible reorder for free. Move up/down buttons are the fallback.
- No Supabase MCP is configured in this workspace, so the schema is written as SQL in `supabase/migrations/` instead of applied through MCP.
- Data access through one `Repo` interface with `localRepo` and `supabaseRepo`, switched by `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`, so pages never know which backend they use.
- Supabase RLS is demo-grade with no auth: public read, public insert, update allowed; documented in design.md because the prompt asks for simple, and real ownership would need Supabase Auth.
- In Supabase mode, an empty database is seeded with the 5 sample homesteads on first load (guestbook entries and seed hit counts are demo-mode only, since anon cannot insert page_views by design).
- "Owner" in both modes means "this browser created it" (ids in localStorage `owned`), because there are no accounts.
- Guestbook sanitising strips tags and renders as text; links are never clickable, so no autolinking.
- Guestbook cooldown is 30s in demo mode via localStorage.
- Sample images use picsum.photos seeded URLs (free, no key); the renderer will degrade gracefully if offline.
- Vitest covers pure logic only (name validation, guestbook, later webring and export).
- Block ids and homestead ids use `crypto.randomUUID`, so ids are valid for the uuid column.
- Public page theme is driven by CSS variables (`--hs-*`) set by `pageStyle()` in `src/lib/theme.ts`; blocks only read variables, so builder preview and public page render identically. Text colour on accent/chip backgrounds is picked by luminance (`readableOn`) for contrast.
- `HomesteadView` (street sign + blocks + footer link) is the single page component reused by the public route and, later, the builder preview.
- Link and image URLs go through `safeUrl` (http/https only); anything else renders as inert text or a placeholder.
- Hit counter increments once per page load. A short-lived promise cache dedupes React StrictMode's double effect in dev.
- Webring ring = published homesteads in the same neighbourhood plus the current page, ordered by creation time. Previous/next wrap; random excludes the current page; a lone page links to itself and says so.
- Stamps wall has 12 stamps (lucide icons, ids stored in blocks): the 11 seeded ids plus `coffee`.
- "Surprise me" shows a full-screen travelling overlay (looping car on a road, 1.4s) before navigating; 300ms under reduced motion.
- `scripts/e2e-public.mjs` drives claim, counter, guestbook, owner delete, explore and 404 in headless Chromium.
- Builder is owner-only (this browser created the page). Other visitors see a "This is not your homestead" screen with links to view, copy or claim.
- Autosave: 600ms debounce, flushed on unmount and beforeunload. `SaveStatus` re-keys on each save so "Saved just now" pops in, then ages to "Saved N seconds ago".
- Builder layout: three columns at 1024px+ (blocks, live preview, settings), four tabs below that. Preview is the shared `HomesteadView`, so it matches the public page.
- Reorder: @dnd-kit pointer and keyboard sensors, plus move up/down buttons. Button moves glide with a small FLIP animation; drag glides via dnd-kit transitions. Moves are announced in a live region.
- Owner guestbook deletion happens in the preview's guestbook block (owner-only Delete with confirm), not a separate manager.
- Export: `src/lib/exportHtml.ts` writes the same class names as the React blocks and inlines the compiled site CSS (`index.css?inline`), so the file looks identical. Icons are inline SVG via `renderToStaticMarkup`. No scripts. Images stay as remote URLs (alt text shows offline). Fonts are not embedded: Silkscreen, Space Grotesk, Lora and Courier Prime fall back to system fonts offline. The guestbook is a dated snapshot and webring links point to the live site.
- Export code is loaded with a dynamic import so `react-dom/server` stays out of the main bundle.
- QA: `scripts/qa.mjs` runs the whole core flow plus screenshots. The webring hop needs two pages in one neighbourhood, so it claims a second SoHo page first (every seeded neighbourhood has exactly one page).
- Builder mobile grids use `minmax(0,1fr)` columns so long block rows cannot widen the page.
- Supabase `homesteads` select policy is `using (true)`; the app hides drafts from the public route and webring. Needed so owners can reload an unpublished page. Not secret-safe, consistent with the no-auth demo choice.
- Supabase mode is verified statically only (type-check plus migration review); see BLOCKERS.md.
- Guestbook sanitiser strips only well-formed tags and keeps a lone `<` and entities like `&amp;` as typed, since every render path escapes. The counter and `maxLength` use the same sanitised length and `AUTHOR_MAX` as validation.
- WebringBlock refetches only when the homestead id or neighbourhood changes, not on every builder edit.
- Superseded: the open update/delete RLS and homesteads-only seeding were replaced on `chore/finish` (see below).

## Owner token and seeding (chore/finish)
- Edit rights use a per-page random token held in localStorage, with only its SHA-256 hash stored server-side, instead of Supabase Auth. It works with the anon key and needs no sign-in, at the cost of no recovery if storage is cleared. The token is sent to the security-definer RPCs and hashed there (built-in `sha256`, so no pgcrypto dependency), so a leaked hash cannot be replayed.
- Column-level grants hide `edit_token_hash` from anon, so the client lists columns explicitly instead of `select('*')` on homesteads. New migration file; the init migration is untouched.
- Sample data in Supabase mode: created by migration `20250108000001` (section 6, generated by `scripts/gen-sample-seed.mjs`), not by browsers. It replaced client-side seeding because that needed anon to insert key-less pages, which let anyone squat a sample id. Cost: the sample dates are fixed when the migration is generated, and the SQL copy of `src/data/seeds.ts` must be regenerated by hand (`src/data/seedSql.test.ts` fails if they drift). The edited migration had not shipped, so it was changed in place instead of adding a new file.
- Key rotation order: pending key written to storage, then the server call, then promote. If the answer is lost, `check_edit_token` decides. Chosen over "call first, save after" (lockout window) and over a server-side two-phase rotation (more SQL and more states for a hobby project).
- Claim quota stays shared per neighbourhood. Raising it only makes filling a neighbourhood cheaper; per-person limits need identities (SECURITY.md section 9).
- The Supabase signing cooldown is client-side (same `COOLDOWN_MS` as demo mode). A server-side limit would need auth or an edge function.
- Migrations are tested with PGlite (devDependency) in `scripts/migration-test.mjs` since no Supabase project is available.
- Undo history is a plain past/present/future structure in a ref, not a reducer library. Typing merges for one second per key. Undo keeps the current published flag.
- "Restore last saved" restores the page as it was when the builder opened, because autosave makes the literal last save equal to the current page.
- Block width responsiveness moved from viewport breakpoints (`sm:`) to container queries (`@2xl:`) so the mobile preview is faithful and the real page follows its own width.
- Uploaded pictures are stored as small data URLs inside the page JSON rather than adding storage infrastructure. This keeps the owner-token write path and CSP unchanged; the cost is page size, capped at 450 000 characters.
- Two Enchanted Forest accent colours were darkened so every neighbourhood accent passes WCAG AA, rather than lowering the test threshold.
- The link checker validates format only. A fake "link is up" result would be worse than none.

## Export and ownership (feat/export-ownership)
- Edit-key recovery shows the existing token rather than adding accounts or email. Nothing about the server model changes: the server still holds only the hash, and the new `check_edit_token` returns a boolean, is rate limited and never reveals the hash. The trade-off is stated in the UI: anyone with the key can edit.
- The QR generator and zip writer are written in-house (about 250 and 120 lines). Their scope is small (byte mode up to version 10; store-only zip), and they are checked against independent implementations instead of trusting a dependency.
- Fonts for the saved copy come from `@fontsource` packages served as same-origin assets and fetched only at export time, so the live site's CSP, entry bundle and Google Fonts loading stay as they were.
- Pictures from other sites are drawn through a canvas with `crossOrigin="anonymous"` instead of widening `connect-src`. Sites without CORS keep their address in the copy, with a visible note.
- The backup inside the saved HTML is a JSON data block. That makes the HTML copy importable on its own. The copy still has no executable script.
- Import restores original block ids when they are safe and unique so a round trip is exact; otherwise ids are regenerated.
- The bundle budget now counts preloaded chunks as entry code. Without that, Vite moving `repo` into a preloaded chunk would have made the entry look 15 kB smaller than what the browser actually loads.
- Redesign foundations: headings drop the wide letter-spacing and use clamped sizes (`.t-*` scale) because Silkscreen at large sizes read slowly. Illustration is inline SVG in `src/components/art/` driven by CSS variables, to stay inside the CSP and the 160 kB entry budget. Header is sticky and the wordmark hides below 480px to keep one row.

## Redesign: public polish (feat/redesign-public-polish-docs)
- The exported HTML shares `index.css` with the app, so public chrome is CSS only (`.hs-signs` sign posts, `.hs-foot`). The export gets the same sign markup; the "Made on Homestead" footer and breadcrumb exist only on the live page, because a saved copy has its own "saved copy" line.
- The 404 reuses `Mailbox` and `SignPost` art already in the entry bundle, so it costs no new JS. Total JS is 286.1 of 290 kB, so no limits were raised.
- Cut from the builder redesign for budget and risk: inline insertion points between blocks, hover toolbar on canvas blocks, palette drag affordance.
- Visual baselines are regenerated from this sandbox; CI-runner baselines still differ, so the visual step stays advisory.

## Security: ownership gate (feat/security-ownership-gate)
- The /build screen for a page you do not own is its own component (`NotYourHomestead`) that renders no editing, export, snapshot or moderation controls. `scripts/ownership.mjs` checks the DOM of all 5 samples and one existing page at 390 and 1440.
- Demo mode: ownership is per browser, so one visitor cannot alter another visitor's pages. The check is still enforced in the code path: `localRepo.saveHomestead` now refuses a page the browser does not own, as the Supabase RPCs do. This is not a claim about Supabase; that side is only tested on PGlite (`scripts/migration-test.mjs`).
- Copy flow: `/new?copy=<hood>/<name>` makes a content-only copy (blocks re-id'd and re-validated, theme, title) as a draft. No guestbook, counter or snapshots travel. Sample pages are editable only through a copy.
- Imports replace only title, theme and blocks of the page you own (`replaceContent`). The address and id inside a file are ignored. Oversized pages are refused against the same 450 000 character budget saving uses.
- One JSON parser for untrusted text (`safeJson.ts`): rejects `__proto__`, `constructor` and `prototype` keys, nesting deeper than 24, and oversized text. Every former `JSON.parse` of stored or imported data uses it.
- Zip import caps: 20 files, 8 MB per file. Links over 2048 characters are not rendered. Picture data URLs stay png, jpeg or webp only (no gif, no svg); links stay http and https only (no mailto), which is stricter than the first plan.
- Not done here: key rotation, rate limits on anonymous seeding RPCs and page-view inflation. Those are server-side work and are tracked in BLOCKERS.md.

## Security: server hardening (feat/security-server-hardening)
- Sample pages are a fixed allowlist in SQL (`hs_is_sample`, five ids). The seeding RPCs are still anon-callable because the client seeds on first run, but they now only reach those ids. The cost: someone could insert a sample id with a hash into an empty database before the first seed. Moving seeding into a migration would remove that; not done, to avoid duplicating the sample data.
- Claim rate limit is per neighbourhood (30 per 10 minutes, 300 per day), because there is no per-person identity. The trade-off is that a flooder can block honest claims for a while. Documented in SECURITY.md.
- `increment_page_views` returns the current count instead of an error when over the limit, so the page still renders. Counters remain vanity numbers.
- Rotation changes the key, not the page id. Old key holders lose access at once; nothing is migrated.
- Removed `'unsafe-inline'` from `style-src` without changing components: React sets `style` through the CSSOM, which the CSP allows. `scripts/csp.mjs` has a self-check so a clean run cannot come from a silent detector. Exported HTML files keep their inline `<style>` (they are separate documents).
- COOP `same-origin` added (no popups, `noopener` links). CORP left out: `same-site` could break link previews of `og.png` and nothing here can test that.
- No budget change: the rotation UI lives in the lazy `OwnershipPanel`. Total JS is 289.7 of 290 kB.
- Visual identity pass (v3): total JS budget raised 290 -> 310 kB gzip. Before 289.7 kB, after 292.5 kB (entry 120.1 -> 120.6 of 160 kB). Growth is sign materials and sky details in the entry, plus the lazy `ThemeGallery` chunk. The limit leaves about 17 kB; the entry limit is unchanged.
- Theme gallery presets use only existing theme fields (plus two new patterns, Awning and Notebook), so saved pages, export and the database need no migration. An older client that does not know the two patterns falls back to the default pattern.
- Sign materials are `Neighbourhood.sign` and CSS overlays on `.hs-sign`, not images. The exported HTML keeps the plain sign.
- Visual round 2: no budget change. Total JS 292.5 -> 299.1 kB of 310 kB; the tour is a lazy chunk, the export menu and insert rows are small.
- The tour is a native modal `<dialog>`, so focus trap and Escape come from the browser. Other scripts mark it seen via `scripts/no-tour.mjs` rather than the app having a test flag.
- Export keeps the main "Export my page" button as a direct HTML download and adds an arrow menu, so existing scripts and habits keep working.
- Phone editor is a dialog with a small focus-trap hook instead of a library; the tab bar stays outside the sheet so a tap on another tab still closes it. The hook ignores keys while a native dialog is open, otherwise it swallowed Escape for the shortcuts dialog.
- Explore "Newest" leaderboard removed rather than hidden: the list below now sorts by newest, visits or signatures, so the board was a duplicate.
- Palette drag uses native HTML5 drag on the `li` (a draggable `button` did not start a drag in headless Chromium), with our own MIME type so foreign drags are ignored.
- UI sweep, layout fixes at the root: single-column grids use `minmax(0, 1fr)` (base layer `.grid` rule) so long words cannot widen the page; `.break-words` and the type scale use `overflow-wrap: anywhere` so flex rows can shrink; the `Landscape` art is one SVG with `meet` that tiles its hills sideways, so the sun and cloud are never sliced and wide boxes get more hills instead of a crop.
- Builder bar: the old arrangement reached 130px at 390 by squeezing the address chip to about 70px, which the checker rightly flagged. The bar now wraps into title, status and buttons rows, and the budget in `scripts/e2e-builder.mjs` is 144px.
- Block summaries, theme gallery previews and leaderboard titles use a two-line clamp or wrap instead of a one-line ellipsis, so narrow rows still show most of the text.
- Palette tiles hide the plus icon below 420px and hyphenate names, so "Under construction" breaks into whole words.
- Checker allowlist: only `data-layout-overlap-ok` on the hit counter digit windows (an odometer clips its strip by design, in the app and in the export) and on the decorative `PixelStars` over the hero card banner. No other findings are suppressed.
- `scripts/layout.mjs --ci` runs widths 320, 390, 540, 1440 and 844x390 landscape (about 6 minutes with `--jobs 2`, which CI uses; the default is 4 at a time). The full pass is local only and takes roughly 20 minutes. The server is started by polling its URL (30 s limit) and the run fails if `vite preview` exits, for example when the port is taken. Hostile fixtures (24-character name, 100-character words, long URLs, six broken images, 50-character guestbook names, 55 blocks, empty title) are seeded through localStorage, and the exported HTML of that page is opened from disk and checked too.
- CI runs `node scripts/layout.mjs --ci` as a blocking step (two local runs gave byte-identical reports, and a deliberately injected overflow made it exit 1). The full 19 viewport pass stays local. CI job timeout raised from 15 to 25 minutes to leave room for the roughly 6 minute step on slower runners.
- Review follow-ups for the layout checker: counter digits are skipped by the `.hs-digit` class inside `layout.mjs`, so exported pages no longer carry `data-layout-overlap-ok`. Claim neighbourhood names use `clamp(.7rem,3vw,.75rem)` (floor raised from .6rem). `e2e-builder.mjs` now also asserts builder chrome is at most 40% of the viewport at 844x390 (measured 100 px of 390). The 144 px budget at 390 stays: the bar wraps onto title, status and button rows to keep the address chip readable (measured 142 px). The global `.grid` rule was audited: no custom `grid-template-*`, `grid-auto-flow` or `auto-fit` exists in `src`, and grids with `grid-cols-*` utilities override it. CI keeps the step blocking but uses `--jobs 2`; if the first runner runs are flaky, add `continue-on-error: true` as with the visual step.
