# Design: Homestead

## Architecture
Single-page React app (Vite, TS strict, Tailwind v4). All data goes through an async `Repo` interface (`src/lib/repo/types.ts`). `getRepo()` returns `supabaseRepo` when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, otherwise `localRepo`. Pages never touch storage directly.

## Data model
```
Homestead { id, neighbourhood, name, title, theme, blocks, published, createdAt }
Theme { pattern: starfield|tiles|clouds|grid|plain, fontPair: 'press'|'zine'|'typewriter', accent: palette index }
Block = { id, type, ...props } discriminated union:
  header{title,subtitle} text{body} image{url,alt,caption} gallery{images[{url,alt}]}
  linklist{heading,links[{label,url}]} guestbook{heading} counter{label} webring{}
  divider{style: line|dots|rainbow|zigzag} construction{message} stamps{stamps: string[]}
GuestbookEntry { id, homesteadId, author, message, createdAt }
page_views { homestead_id, count }
```
Supabase tables: `homesteads` (unique `(neighbourhood_slug, name)`), `guestbook_entries`, `page_views`, RPCs `increment_page_views(hid uuid) returns bigint`, `update_homestead`, `delete_guestbook_entry`, `seed_page_views`. Neighbourhoods are static in `src/data/neighbourhoods.ts`.

localStorage keys (prefix `homestead:v1:`): `homesteads`, `guestbook`, `views`, `owned` (ids this browser created), `seeded`, `lastSign`.

## Row Level Security (decision)
Migration `20250102000000_owner_edit_token.sql` replaces the open update/delete policies with an owner edit token that works with the anon key and no sign-in.

- At claim, the browser makes a random 256-bit token, stores it in localStorage (`homestead:v1:tokens`, keyed by homestead id) and inserts only `edit_token_hash` (SHA-256 hex) with the new row.
- `anon` has no `update` or `delete` privilege on any table. It cannot select `edit_token_hash` (column-level grant), so the client lists explicit columns and never uses `select('*')` on homesteads.
- Saves call `update_homestead(hid, token, title, theme, blocks, published)`. Guestbook deletes call `delete_guestbook_entry(entry_id, token)`. Both are `security definer`, hash the token with `sha256` and compare it to the stored hash, and raise `42501` on mismatch. Rows with a null hash (sample pages, pages made before this migration) cannot be edited by anyone through the API.
- Still open: reads (`select`), claiming an address (`insert`), length-checked guestbook inserts, and the `increment_page_views` counter RPC. `seed_page_views` can set a first counter only on pages with no hash and no counter yet.
- `node scripts/migration-test.mjs` applies both migrations to an in-process Postgres (PGlite) and checks these rules as the `anon` role.

What this cannot protect:
- Clearing localStorage, using another browser or device, or private mode loses the token, and the page can then no longer be edited. There is no recovery. Export the page as HTML to keep a copy.
- Anyone who obtains the token (malware, a shared computer, an XSS bug) is the owner. The token is sent to the server on each save, so it relies on HTTPS.
- Anyone can still claim any free address, spam guestbooks within the length limits (the cooldown is client-side only and can be bypassed), and inflate counters by calling the RPC.
- Drafts are readable by anyone who knows the address; `published` only hides pages in the app. Production would use Supabase Auth with `owner_id = auth.uid()`, and server-side rate limits.

## Routing
`/` Landing, `/explore`, `/new`, `/build/:neighbourhood/:name`, `/:neighbourhood/:name` (Homestead page; unknown neighbourhood or name renders themed 404), `*` 404. Static routes are declared before the dynamic one; reserved names prevent clashes.

## Component tree
```
App > Shell(Nav, Footer) > routes
 Landing(Hero, NeighbourhoodCards, SampleStrip, WebringExplainer, OwnershipPromise)
 Explore(NeighbourhoodCards, NewestList, SurpriseButton)
 Claim(NeighbourhoodPicker, NameField, AddressPreview, Celebration)
 Builder(Toolbar(SaveState, Publish, Export), Palette, SortableList, BlockEditorPanel, ThemePanel, Preview)
 PublicPage(Sign, PageBody)
 shared: PageBody > BlockRenderer > blocks/*, GuestbookView, HitCounter, WebringBadge
```
`PageBody` takes `{homestead, mode: 'preview'|'public'}` so the preview matches the public page exactly.

## State and persistence
Builder keeps a local draft in React state; changes debounce (600ms) to `repo.saveHomestead`; the indicator cycles Saving / Saved just now. Publish sets `published=true`. Hit counter increments once per page load on the public route (session guard against StrictMode double-fire), never in the builder preview.

## Export
`src/lib/exportHtml.ts` renders the same model to static HTML string with inline CSS (tokens, patterns as CSS, fonts via Google Fonts link with system fallback), snapshotting guestbook entries and count at export time. Guestbook form is replaced by a note.

## Error handling
Repo methods return typed results or throw `RepoError` with a plain-words message; pages show inline messages. Supabase failures surface as an error banner; no silent failures. localStorage access is wrapped (quota/private mode falls back to in-memory).

## Foundations and CI
- **CI**: `.github/workflows/ci.yml` on Node 22. Each browser script starts its own `vite preview` on its own port, so the workflow only installs Chromium.
- **Error handling**: `ErrorBoundary` wraps `App` in `main.tsx`. `src/lib/errorLog.ts` keeps a ring buffer (50) under `homestead:errors` in localStorage and installs `error` and `unhandledrejection` listeners. `/errors` lists and clears it. Storage failures are swallowed so logging can never throw.
- **SEO**: `public/robots.txt` (disallows `/build/` and `/errors`), `public/sitemap.xml` generated by `scripts/sitemap.mjs` from the neighbourhood list and sample homesteads (user pages live in visitors' own storage in demo mode), `public/og.png` rendered from `og.svg` by `scripts/og-png.mjs`.
- **Spam**: `spamReason()` in `src/lib/guestbook.ts` and `hs_spam_reason()` in the SQL migration implement the same four rules; `migration-test.mjs` runs identical cases through the SQL version.
- **Rate limit**: BEFORE INSERT trigger `guestbook_guard` on `guestbook_entries` (security definer). Events are stored in `guestbook_rate_events` so deleting entries does not reset the limit. The limit is per homestead because anonymous visitors have no identity; a flooder can fill a page's quota. Per-visitor limits need sign-in or an edge function.
- **Cleanup**: the trigger prunes events older than 24 hours for the page being signed; `cleanup_guestbook_rate_events()` can be scheduled with pg_cron (optional, command in the migration).
- **Budget**: `scripts/budget.mjs` limits (gzip): entry JS 160 kB, any lazy chunk 90 kB, total JS 260 kB, CSS 20 kB.

## Builder improvements
- **History**: `src/lib/history.ts` is a pure past/present/future structure. `Builder.tsx` keeps one in a ref and routes every user edit through `change(next, immediate, key)`. The key merges rapid edits (typing) within one second. Undo applies the older page but keeps the current `published` flag, so history cannot silently unpublish or republish.
- **Snapshots and clipboard**: `snapshots.ts` (`homestead:v1:snapshots:<id>`, 10 max) and `clipboard.ts` (`homestead:v1:clipboard`) take an injectable store so they are unit tested. Both are browser-only.
- **Validation of outside data**: `blockSchema.ts` (`sanitizeBlock`, `sanitizeTheme`, `parseTemplate`) drops unknown types, clips strings, checks URLs with `safeImageUrl`, requires `#rrggbb` colours, and issues fresh ids. Paste and JSON import both go through it.
- **Overrides**: optional `bg` and `space` on every block. `blockStyle.ts` re-validates the colour and sets `--hs-bg` and `--hs-bg-text` (best of white or ink by WCAG ratio) on a wrapper. `.hs-override > .hs-card` in `index.css` applies them. The export uses the same helper.
- **Container queries**: `.hs-page` is an `@container` and block classes use `@2xl:` instead of `sm:`. The mobile preview simply narrows the frame. A side effect is that the real page reflows by its own width.
- **Images**: `imageResize.ts` (`fitWithin`, `checkFile`, `fitsPage`, `resizeToDataUrl`) draws to a canvas and lowers JPEG quality and size until the data URL is at most 150 000 characters. `safeImageUrl` is the only function that admits `data:` URLs (jpeg, png, webp, base64, 200 000 characters max). `SafeImg` resets when the URL changes and offers "Try again".
- **Contrast**: `contrast.ts` owns the WCAG maths; `readableOn` now uses the higher-contrast of white or ink. Two Enchanted Forest accents were darkened slightly (`#3b8f5a` to `#33814f`, `#9b5de5` to `#8f50d9`) so every accent reaches 4.5.
- **Templates**: `TEMPLATES` in `starter.ts`. The claim flow creates the page, then saves the chosen template with the normal owner-token save path, so no new write path exists.
- **Netscape era**: pattern `netscape` and font pair `netscape` (Times New Roman, Arial). System fonts only, so the CSP is unchanged.
- **Link check**: `linkCheck.ts` inspects addresses only. A real reachability check would need a cross-origin request, which browsers block without the target's CORS headers and this site's CSP (`connect-src`) also forbids.

## New blocks (feat/new-blocks)
- **Types and validation**: 14 new members of the `Block` union in `types.ts`; `sanitizeBlock` clips and validates each (dates must be real `YYYY-MM-DD`, link cards must pass `linkCardInfo`, avatar must be a PNG data URL, button colours must be `#rrggbb`). A test checks every palette default survives sanitising unchanged.
- **Pure logic**: `blockLogic.ts` (`quoteOfDay`, `daysUntil`, `countdownText`, `linkCardInfo`, `friendHref`, poll state). Dates use whole local calendar days so clock changes do not shift counts. Tests in `blockLogic.test.ts`.
- **One renderer**: `NewBlocks.tsx` is used by the page, the preview and the export. `exportHtml` renders new blocks with `renderToStaticMarkup(BlockRenderer)` and `ctx.staticCopy = true`, so the saved copy cannot drift. `ctx.now` and `ctx.origin` make dates and friend links deterministic in tests.
- **Poll**: state in `localStorage` under `hs-poll:<homestead>:<block>`, one vote per browser. No server path was added, so the owner-edit-token model is untouched and no migration was needed.
- **Sound**: `chiptune.ts` is dynamically imported on the first Play click (square arpeggio plus triangle bass at gain 0.05), so it is a separate 0.5 kB chunk.
- **Page options**: `theme.cursorTrail`, `theme.dialup` (true only when exactly true) and `theme.updatedAt` (stamped by both repos on save, never imported from templates). `HomesteadView live` switches on `CursorTrail` and `DialUp` for the public route only.
- **Avatar editor**: `Avatar` in `NewBlockEditors.tsx` draws to a canvas, reloads an existing PNG by sampling each cell, and exports a 128 by 128 PNG.
- **Dividers** are CSS-only gradients in `index.css`.

## Community (feat/community)
- **Migration** `20250104000001_community.sql`. `guestbook_entries` gains `seen`, `hidden`, `pinned`, `reply`, `replied_at`. Anon insert is limited by column grant to the content columns and the guard trigger resets the moderation columns, so a visitor cannot sign an entry as pinned or with a reply. The read policy becomes `not hidden`; owners read all rows through `list_guestbook_owner(hid, token)`.
- **Owner RPCs** (token checked with `hs_token_matches`): `set_entry_flags`, `reply_to_entry`, `list_guestbook_owner`, `set_bulletin`. Same pattern as `delete_guestbook_entry`.
- **Anonymous RPCs** (security definer, no direct table writes): `react_to_entry`, `stamp_page`. Both validate input, reuse `hs_spam_reason` where text is involved and call `hs_rate_check(scope, kind, max_10m, max_24h)`, which records events in `community_rate_events` (hidden from anon). Limits are per page or per neighbourhood because visitors are anonymous. `cleanup_community_rate_events()` is privileged only.
- **Read side**: `entry_reactions`, `page_stamps` and `neighbourhood_bulletins` are select-only for anon. `community_stats()` returns views, visible entries and stamps for published pages so Explore needs one call.
- **Client**: `Repo` gains `setEntryFlags`, `replyToEntry`, `reactToEntry`, `listStamps`, `stampPage`, `getBulletin`, `setBulletin`, `getStats`, implemented in `localRepo` (same quotas, in localStorage) and `supabaseRepo`. Pure logic in `lib/community.ts` (checks, ordering, leaderboards, week rotation, neighbour link detection, postcard target).
- **UI**: `CommunityExtras` (passport, bulletin, neighbours, postcard) is lazy loaded and rendered by `HomesteadView` through an `extras` slot on the public route only, so the builder preview and the saved copy are unchanged. Reaction dedupe is per browser (`homestead:v1:reacted`); the server rate limit is the real control.
- **Postcards** reuse `signGuestbook`, so they share its cooldown, spam rules and per-page limit.
- **Export**: hidden entries filtered, pinned first, replies escaped.

## Export and ownership (feat/export-ownership)
- **Edit key**: `lib/editKey.ts` formats and parses the key; `keyFileText` writes the key file with the warning. `Repo.getEditKey(h)` and `Repo.restoreEditKey(key)`. Supabase: the token stays in `localStorage` (`editToken.ts`, unchanged); restore calls the new `check_edit_token(hid, token)` (migration `20250105000001_edit_key_check.sql`, security definer, wraps `hs_token_matches`, no quota: the token is 256 random bits, and a quota would only let anyone lock the owner out; removed in `20250106000001_review_fixes.sql`) and only then saves the token. The hash never leaves the database. Demo mode mirrors this: tokens in the same `tokens` key, SHA-256 hashes under `homestead:v1:keyHashes`; pages claimed before this change get a key the first time the owner opens the panel.
- **QR**: `lib/qr.ts`, byte mode, versions 1 to 10, levels L and M, Reed-Solomon over GF(256), all 8 masks scored with the spec penalty rules. Tests: the ISO 18004 RS example, format and version bit tables, a module-for-module golden from the Python `qrcode` library. `scripts/qr-crosscheck.mjs` compares 14 inputs with `qrcode` and decodes each with OpenCV (needs Python packages, so not in CI). `QrCode.tsx` renders the matrix as SVG paths in React (no innerHTML).
- **Zip**: `lib/zip.ts`, store only, CRC-32, UTF-8 names, reader checks every CRC and refuses compressed entries in plain words. `scripts/zip-crosscheck.mjs` (in CI) reads our zip with Python's `zipfile` and reads a Python-written zip with ours.
- **Offline copy**: `exportBundle.buildExport` renders once, collects `<img>` sources (`imageSources`), embeds them with `offlineAssets.embedImages` (same-origin files are fetched; other hosts are drawn through a canvas with `crossOrigin="anonymous"`, because the CSP keeps `fetch` to our origin; JPEG, longest side 1000 px, shrinking to fit the cap), embeds fonts with `embeddedFontCss` (only the faces the page uses: Silkscreen always, then Space Grotesk, Lora or Courier Prime by font pair, Courier Prime bold for counters; latin subsets from `@fontsource`, served as same-origin assets, SIL OFL), then renders again with `images` and `fontCss`. `exportHtml` only swaps in raster base64 data URLs and writes the "N pictures come from another website" note for what is left.
- **Backup and import**: `lib/backup.ts`. `makeBackup` (format `homestead-backup` v1, hidden entries dropped, no token), `backupScript` (a `type="application/json"` data block, `<` escaped), `parseImportText` and `parseImportBytes` (zip by magic bytes, then `homestead.json` or `index.html`; HTML by the data block; JSON by `format`). Blocks pass `sanitizeBlocks`, then original ids are restored when they are safe and unique, so round trips are exact. Size cap 8 MB.
- **JSON-LD**: `lib/jsonLd.ts` (`pageJsonLd`, `scriptJson`), `useJsonLd` adds one `<script type="application/ld+json">` to `<head>` on the public page and text view. Browsers do not execute data blocks, so `script-src 'self'` is unchanged and no console CSP error appears (checked in `e2e-public.mjs`).
- **Language**: `theme.lang` (simple BCP 47 tag, validated by `isLangTag`; English is stored as no value). `langDir` returns `rtl` for ar, he, fa, ur, yi, ps, sd, ug, dv, ckb. `HomesteadView`, `TextView` and the export set `lang` and `dir`. Built-in labels (Last updated, Visitor no.) stay English.
- **Views**: `TextView` and `BoxView` are lazy routes using `usePublishedPage` (no visit counted). `blockText.ts` turns every block type into heading, paragraphs, safe links and picture descriptions. Print: `@media print` in `index.css` (no patterns or shadows, cards kept whole, link addresses written out) plus `print:hidden` on site chrome; it applies to saved copies too.
- **Guestbook CSV**: `lib/csv.ts`, RFC 4180 quoting, BOM, cells starting with `= + - @` tab or CR are prefixed with `'`.
- **Bundle**: OwnershipPanel, RestoreKey, QrCode, exportBundle (export renderer, zip, fonts), TextView and BoxView are lazy chunks. `scripts/budget.mjs` now counts chunks the HTML preloads as part of the entry (Vite split `repo` out into a preloaded chunk).

## Accessibility and craft (feat/a11y-craft)
- **Preferences**: `lib/prefs.ts` (`readPref`, `writePref`, `applyPrefs`, `setPref`, `motionReduced`, `contrastHigh`). Storage keys `homestead:v1:pref:motion` and `:contrast` hold `on` or `off`; no key means "follow the system". `applyPrefs()` runs in `main.tsx` before the first render and sets `data-motion` (`reduce` or `full`) and `data-contrast` (`high` or `normal`) on `<html>`. This is not an inline script, so the CSP is unchanged. Tests in `prefs.test.ts` inject the store and `matchMedia`.
- **CSS**: the old `prefers-reduced-motion` rules apply only when `data-motion` is not `full`, so a visitor can opt back in to motion. `:root[data-motion="reduce"]` applies the same rules on demand. `:root[data-contrast="high"]` overrides the colour variables, secondary greys and focus ring. JS that checks motion (cursor trail, list reorder animation, Explore travel delay) calls `motionReduced()`.
- **UI**: `DisplayToggles` in `Shell` (header, so it shows on the builder too).
- **Focus**: `Builder.remove` focuses the replacement block's edit button after render and writes to the existing `aria-live` status. `SortableBlock` focuses the confirm button and restores focus on "Keep it". `GuestbookBlock` keeps a `focusTarget` state resolved in an effect, so focus moves only after React has rendered the new list.
- **Audit fixes** (from axe): the moss card on the landing page and the Published chip use ink text (white on moss is 3.4:1); the block row, template and Share buttons now contain their visible text in their accessible name; the builder settings column has a hidden `h2` so heading levels do not skip.
- **Scripts**: `a11y.mjs` injects axe-core by `page.evaluate`, so no script tag or CSP exception is needed. It ignores the console message from axe fetching the Google Fonts stylesheet (blocked by `connect-src`, an artefact of the audit). `visual.mjs` uses `pngjs`, a fixed clock, reduced motion and blocks Google Fonts so the fallback fonts are the same on every run.

## Demo and polish (docs/demo-polish)
- **Built with Kiro**: `pages/BuiltWithKiro.tsx` imports the seven `.kiro` files with Vite's `?raw` suffix, so the text is part of that lazy chunk (about 20 kB gzip) and not the entry. The route `/built-with-kiro` is a single path segment, so it does not collide with `/:neighbourhood/:name`. Each file sits in a `details` with a `pre` that has `tabIndex=0` and an `aria-label` (axe requires scrollable regions to be focusable). The site is built from the repository, so the page always shows the files as they were at that build.
- **Budget**: the total-JS limit in `scripts/budget.mjs` moved from 260 to 290 kB gzip for this chunk. The entry limit (160 kB) is unchanged.
- **Screenshot strip**: `scripts/demo-strip.mjs` drives the built app at 390 px and joins five viewport screenshots with `pngjs` into `docs/screenshots/demo-strip.png`. No GIF: no recorder is installed.

## Redesign
Visual language: retro-modern, chunky borders, hard shadows, Silkscreen for labels and headings on a clamped `.t-*` scale. Art is inline SVG in `src/components/art/`. The public page adds a breadcrumb bar, sign posts under the street sign (`.hs-signs`) and a footer (`.hs-foot`) in `HomesteadView`. Export reuses the same stylesheet so the saved copy matches.

## Security hardening (feat/security-server-hardening)
- Write paths and their gates are tabulated in `SECURITY.md` section 5. Owner writes are token-checked `security definer` functions; anonymous writes are column-granted, validated by triggers and rate limited per page or neighbourhood.
- `20250108000001_server_hardening.sql`: `hs_is_sample` allowlist for the two seeding RPCs, insert policy needing a valid hash, `homesteads_guard` trigger (server `created_at`, 30 claims per hood per 10 minutes), JSON shape and size check, `increment_page_views` cap, `rotate_edit_token`.
- Client: `Repo.rotateEditKey` (localRepo re-hashes in the store; supabaseRepo calls the RPC with the current token and the hash of a fresh one, then saves the new token). UI in `OwnershipPanel` with an inline confirmation. The panel is already a lazy chunk.
- Theme colours stay `style={{}}` props: React writes them through the CSSOM, which the CSP permits, so `style-src` has no `'unsafe-inline'`. `scripts/csp.mjs` is the proof.
- Upgrade path to Supabase Auth (`owner_id = auth.uid()` plus RLS in place of the token functions) is in `SECURITY.md` section 9. Not built.

## Visual round 2
- `src/lib/explore.ts` holds parse, filter, sort and describe as pure functions; `Explore.tsx` reads and writes `?hood=&q=&sort=`.
- Builder: `Tour` (lazy), `InsertPoint` rows inside `BlockList`, draggable palette items, `blk-tools` toolbar rendered by `HomesteadView` through a `tools` prop only in the preview, `useFocusTrap` and `useMedia` for the phone sheet, `ExportMenu` beside the export button.
