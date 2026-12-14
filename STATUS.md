# STATUS

Complete and live at https://homesteadd.vercel.app. The repo is public (MIT). All earlier PRs are merged into `main`. Branch `fix/final-polish` holds the last polish pass (placeholder links, security headers, social meta, URL-safety tests, docs); see `QA.md` for the run.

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
- Edit key: show, copy, key file, QR code (own generator), restore in another browser with "I have an edit key". New migration `20250105000001_edit_key_check.sql`.
- Offline saved copy with embedded fonts and pictures, `lang`/`dir`, JSON-LD, print styles and an embedded backup. Backup zip (own zip writer), import from zip, HTML or JSON, guestbook CSV.
- Moving-box label and text-only view routes, JSON-LD on the public page, page language with right-to-left layout. 174 Vitest tests, 107 migration checks.
- Accessibility and craft: Reduce motion and High contrast header toggles (saved locally, default from the system), focus restoration after deletes, axe-core audit (`scripts/a11y.mjs`, 0 violations at 390 and 1440), pixel-diff visual regression (`scripts/visual.mjs`, baselines in `docs/visual/`), both in CI. 177 Vitest tests, 107 migration checks.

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
| Visual baselines on CI | Partial. Made with this sandbox's fallback fonts. If the runner's fonts differ, regenerate once with `node scripts/visual.mjs --update` (BLOCKERS.md) |
| High contrast on exported copies | Not built. The saved copy keeps the page theme; it follows `prefers-contrast` only through the visitor's browser settings |
| Printing on real printers | Not checked. Print layout verified with print-media emulation only |

## Open
- Supabase mode has never run against a live project. The live site runs in demo mode (browser localStorage). Apply all five migrations to a project and click through the core flow before relying on it (BLOCKERS.md).
- Demo video and its link in the README, if the submission needs one.

## Commands
`npm run dev`, `npm run build`, `npm test`, `node scripts/qa.mjs` (after build), `node scripts/migration-test.mjs`.
