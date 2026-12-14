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

## Open
- Supabase mode has never run against a live project. The live site runs in demo mode (browser localStorage). Apply both migrations to a project and click through the core flow before relying on it (BLOCKERS.md).
- Demo video and its link in the README, if the submission needs one.

## Commands
`npm run dev`, `npm run build`, `npm test`, `node scripts/qa.mjs` (after build), `node scripts/migration-test.mjs`.
