# STATUS

Live at https://homesteadd.vercel.app (demo mode, runs on `main`). The repo is public (MIT). The seven-branch backlog is stacked locally, not yet merged: `chore/foundations-ci` > `feat/builder-improvements` > `feat/new-blocks` > `feat/community` > `feat/export-ownership` > `feat/a11y-craft` > `docs/demo-polish`. The final branch has the full rerun in `QA.md`: 177 Vitest tests, 107 migration checks, 0 axe violations (32 page states), 18 visual baselines, entry bundle 153.5 of 160 kB gzip, four browser scripts with zero console errors at 390 and 1440.

## UI sweep (branch fix/ui-sweep)
Layout defects fixed at the root (see `QA.md`): the layout checker went from 1203 findings to 0 across 19 viewports. `scripts/layout.mjs --ci` is now a blocking CI step. 248 Vitest tests, 0 axe violations (45 pages), entry 121.0 of 160 kB, total JS 300.5 of 310 kB. Not verified: the CI step on a real GitHub runner.

## Redesign (stacked: feat/redesign-foundations > front-doors > builder > public-polish-docs)
Type scale and tokens, inline SVG art, new shell, redesigned Landing/Explore/Claim, compact builder bar with grouped palette and mobile bottom tab bar, public page chrome (breadcrumb, sign posts, tidy footer with claim CTA), illustrated 404, restyled error log and Built with Kiro. Final numbers: 181 Vitest tests, 138 migration checks, 0 axe violations (32 page states), entry 119.5 of 160 kB, total JS 286.1 of 290 kB, CSS 12.3 of 20 kB. Cut: inline insertion points between canvas blocks, hover toolbar on canvas blocks, palette drag affordance.

## Done
- Kiro specs, steering, hook; scaffold; data and repo layers (local and Supabase); migrations.
- Landing, Explore, Claim, public page, guestbook, hit counter, webring, 404.
- Builder with 11 blocks, reorder, theme, autosave, publish, export.
- Owner edit-token RLS, Supabase seeding, signing cooldown.
- Security headers in `vercel.json`, absolute Open Graph tags, no placeholder domains in user-facing code.
- QA: `scripts/qa.mjs`, `e2e-public.mjs`, `e2e-builder.mjs`, `smoke.mjs`, `migration-test.mjs`; 83 Vitest tests.
- README, QA.md, BLOCKERS.md, DECISIONS.md, screenshots in `docs/screenshots/`.

## Foundations and CI (branch chore/foundations-ci)
- GitHub Actions CI, bundle budget, live-site check, immutable asset caching.
- robots.txt, sitemap.xml, PNG Open Graph image and meta tags.
- Error boundary, local error log at `/errors`, skip link, privacy line, Explore count skeleton.
- Guestbook spam checks (browser and SQL) and a server-side rate limit migration. 42 Vitest tests, 42 migration checks.

## Builder improvements (branch feat/builder-improvements)
- Undo/redo, snapshots, restore last saved, duplicate, bulk actions, copy/paste between pages, keyboard move with live announcements, shortcuts dialog (`?`).
- Palette search, desktop/mobile preview, image retry and in-browser resize/upload, per-block colour and spacing, Picture and text block, custom accent with contrast check.
- Template JSON import/export, four claim templates, Netscape era theme, link checker (format checks only). 83 Vitest tests, 42 migration checks.

## New blocks (branch feat/new-blocks)
- 14 new blocks, 4 dividers, pixel avatar maker, 88x31 buttons, opt-in sound, cursor trail, dial-up screen, last updated line and visitor ribbon. All render in the builder, the public page and the saved copy. 119 Vitest tests, 42 migration checks.

## Community (branch feat/community)
- Guestbook owner tools (seen, hide, pin, reply), entry reactions, guest passport, neighbours list, neighbourhood bulletin, random postcard, Cool Sites of the Week, leaderboards, Share button. New migration, 99 migration checks, 135 Vitest tests.

## Export and ownership (branch feat/export-ownership)
- Edit key: show, copy, key file, QR code (own generator), restore in another browser with "I have an edit key". New migration `20250105000001_edit_key_check.sql`. Review fixes in `20250106000001_review_fixes.sql` and `20250107000001_seed_guestbook.sql`.
- Offline saved copy with embedded fonts and pictures, `lang`/`dir`, JSON-LD, print styles and an embedded backup. Backup zip (own zip writer), import from zip, HTML or JSON, guestbook CSV.
- Moving-box label and text-only view routes, JSON-LD on the public page, page language with right-to-left layout. 174 Vitest tests, 107 migration checks.
- Accessibility and craft: Reduce motion and High contrast header toggles (saved locally, default from the system), focus restoration after deletes, axe-core audit (`scripts/a11y.mjs`, 0 violations at 390 and 1440), pixel-diff visual regression (`scripts/visual.mjs`, baselines in `docs/visual/`), both in CI. 177 Vitest tests, 107 migration checks.

## Demo and polish (branch docs/demo-polish)
- In-app `/built-with-kiro` page (specs, steering, hook as text, lazy chunk, footer link). README with a 60-second demo script, Mermaid architecture diagram and a real screenshot strip (a still image, not a GIF). Consolidated BLOCKERS.md, full QA rerun, spec requirements R1 to R19, design and tasks 1 to 92 all ticked.

## Built vs cut
| Area | Built |
|---|---|
| Core | Landing, six neighbourhoods, claim, builder, public page, guestbook, hit counter, webring, Explore, 404, seeds |
| Builder | 25+ blocks, undo/redo, snapshots, templates, upload and resize, colours and spacing, shortcuts, previews |
| Community | Owner moderation, reactions, passport, neighbours, bulletin, postcards, Cool Sites, leaderboards |
| Ownership | Edit key (copy, file, QR), restore, offline export, backup zip, import, CSV, text and box views, RTL |
| Quality | Reduce motion, High contrast, axe-core audit, visual regression, CI, bundle budget, error log |
| Kiro | Specs, steering, hook, in-app Built with Kiro page |

Everything the plan listed as cut or only partly built is in the table below.

## Not built / partial
| Item | State |
|---|---|
| Supabase mode against a live project | Not verified. SQL runs on PGlite only (BLOCKERS.md) |
| Per-visitor guestbook rate limit | Partial. Limit is per page; per visitor needs sign-in or an edge function |
| pg_cron cleanup schedule | Optional, documented, not enabled. The trigger prunes on its own |
| Lighthouse in CI | Not added. Run manually (QA.md); the installed Chrome only starts with `--no-sandbox` flags |
| Sitemap entries for user pages | Not built. Demo-mode pages exist only in each visitor's browser |
| Server-side error reporting | Deliberately not built. The error log is local only |
| Link checker reachability | Partial. Checks address format, https and duplicates only. Cannot tell if a site is up (CORS and CSP, BLOCKERS.md) |
| Uploaded images across devices | Partial. Pictures are stored inside the page as small data URLs (about 150 kB max each, 450 kB per page), not on an image host |
| Snapshots and clipboard sync | Not built. Both live in one browser's localStorage |
| Mobile preview | Partial. It narrows the page and the layout follows that width, but it is not a real phone browser |
| Poll | Partial. One vote per browser, stored in that browser. No shared tally; a server vote path needs a new migration, rate limit and tests (BLOCKERS.md) |
| Shared poll and guest map | Still local. Left alone on purpose: a server tally needs per-visitor limits that anonymous visitors cannot provide (BLOCKERS.md) |
| Per-visitor limits on reactions, stamps and bulletins | Partial. Limits are per page or per neighbourhood; one flooder can use a page's quota for a while |
| Bulletin board ownership | Any owner in a neighbourhood can replace the note (latest wins, 3 changes per 10 minutes). No moderation beyond that |
| Random postcard for visitors | Owners only (the sender is a page). Postcards are plain guestbook entries |
| Community features on Supabase | Not verified live. SQL runs on PGlite only (BLOCKERS.md) |
| Guest map | Partial. A list the owner types. Does not collect visitors' locations |
| YouTube and Spotify | Link cards only, by design. No embedded players (CSP, no iframes) |
| 88x31 button PNG download | Not built. Buttons are drawn with CSS on the page |
| Sound, trail and dial-up in a saved copy | Not included. The copy has no scripts; sound shows a note |
| Last updated on seeded or older pages | Falls back to the claim date until the owner saves |
| Edit-key restore on Supabase | Not verified live. `check_edit_token` runs on PGlite only (BLOCKERS.md) |
| Edit-key rotation or revocation | Not built. A leaked key cannot be replaced yet |
| Edit key in demo mode | Partial. Restores ownership in the same browser only; demo pages do not exist in other browsers |
| Pictures from other sites in the saved copy | Partial. Embedded only when that site allows CORS; otherwise kept as a web address with a note in the copy |
| Fonts in the saved copy | Partial. Latin subsets embedded; other scripts use system fonts |
| Translated built-in labels | Not built. Page language sets `lang` and `dir` only; labels stay English |
| Re-importing guestbook entries from a backup | Not built on purpose. Entries are visitors' words, kept in the file for the owner's records |
| QR cross-check in CI | Not added. Needs Python packages; the golden Vitest test runs in CI |
| Screen reader testing | Partial. axe-core and keyboard checks only; no run with NVDA, JAWS or VoiceOver |
| axe-core coverage | Partial. Automated rules find about a third of WCAG problems. Pages with user-added blocks beyond the seeds are not all audited |
| Visual baselines on CI | Advisory in CI, not blocking. The step is `continue-on-error` and uploads a `visual-diff` artifact. Baselines were made with this sandbox's fallback fonts and may differ on the runner; they stay advisory until regenerated there with `node scripts/visual.mjs --update` (BLOCKERS.md) |
| High contrast on exported copies | Not built. The saved copy keeps the page theme; it follows `prefers-contrast` only through the visitor's browser settings |
| GIF or video of the demo | Not built. No recorder installed; README has a still screenshot strip and says so |
| Visitor-facing Supabase sign-in | Not built. Ownership is by edit key only |
| Printing on real printers | Not checked. Print layout verified with print-media emulation only |

## Open
- Supabase mode has never run against a live project. The live site runs in demo mode (browser localStorage). Apply all six migrations to a project and click through the core flow before relying on it (BLOCKERS.md).
- Demo video and its link in the README, if the submission needs one (none recorded).
- Merge the stacked branches in order and push; nothing from the seven branches is on `main` or deployed yet.

## Commands
`npm run dev`, `npm run build`, `npm test`, `node scripts/qa.mjs` (after build), `node scripts/migration-test.mjs`, `node scripts/a11y.mjs`, `node scripts/visual.mjs`, `node scripts/budget.mjs`.

## Security: ownership gate (branch feat/security-ownership-gate, off main)
- New "This is not your homestead" screen, "Make a copy" flow (`/new?copy=...`), shared `safeJsonParse`, import and zip caps, `localRepo.saveHomestead` ownership check, `scripts/ownership.mjs`. 204 tests, 138 migration checks. See DECISIONS.md and QA.md.

## Security: server hardening (branch feat/security-server-hardening, on feat/security-ownership-gate)
- Migration `20250108000001`: seeding limited to the five sample pages, claim policy and trigger, JSON shape and size caps, view-count cap, `rotate_edit_token`. 251 migration checks (138 before; 237 before the review fixes), including three attackers (no token, wrong token, token of another page) against every write path with a before/after snapshot of the victim.
- Key rotation in the Theme tab (`Repo.rotateEditKey`), 12 rotation unit tests (223 tests in 27 files in total), one browser run in `scripts/ownership.mjs`.
- `style-src` without `'unsafe-inline'`, COOP `same-origin`, `scripts/csp.mjs` (0 violations at 390 and 1440). CORP not added.
- `SECURITY.md`: threat model, write-path table, what is and is not protected, Supabase Auth upgrade path, reporting.
- Review fixes: sample pages are created by the migration and anon can no longer insert a key-less page for any id; `NOT VALID` shape constraint; pending-key rotation with recovery; server-accurate page size (`src/lib/pageSize.ts`); hit counter labelled approximate. Claim-quota exhaustion is documented, not fixed.
- Not done: live Supabase run, Supabase Auth, per-person rate limits. See BLOCKERS.md.

## Visual round 2: builder onboarding and Explore (branch feat/visual-builder-explore, on feat/visual-identity-and-themes)
- Explore: search (title and name, every word must match), neighbourhood filter, sort by newest, most visited or most signed, all in the URL; plain-words empty state with a next action; cards in each page's theme; Newest leaderboard removed (it duplicated the list). Pure functions in `src/lib/explore.ts`, 17 unit tests.
- Builder: first-run tour (lazy chunk, remembered per browser in `homestead:v1:tour`), Insert rows between blocks, palette tiles are draggable onto Insert rows, hover/focus toolbar on preview blocks (always shown for the selected block so touch can use it), phone editor is a real dialog sheet with focus trap and Escape, split Export button with a menu (one HTML page, zip, JSON backup, text-only, moving-box label). The main button still downloads the HTML file.
- Claim page at 390 wide: 3334 px to 2288 px. Preview address bar hidden on phones.
- Numbers: 233 unit tests (214 before), 237 migration checks (unchanged), entry 120.7 of 160 kB gzip, total JS 299.1 of 310 kB (no budget change), a11y 45 audited states with 0 violations (32 before, now including the tour, export menu, insert panel, phone sheet and toolbar).
- Scripts changed deliberately: `scripts/no-tour.mjs` marks the tour as seen in every context so the modal does not block other tests; e2e-builder tests the tour with an unpatched browser. e2e-public no longer expects a Newest leaderboard. a11y focus test counts `li[data-id]` because Insert rows are also list items.
