# Blockers

No QA item is failing. Both review issues from the earlier review are addressed in code and merged. The site is deployed in demo mode. What remains is below.

## Fixed

1. **Open update/delete rules (was functional).** `supabase/migrations/20250102000000_owner_edit_token.sql` removes the `using (true)` update and delete policies, revokes direct update/delete from `anon`, hides `edit_token_hash`, and routes saves and guestbook deletes through `update_homestead` and `delete_guestbook_entry`, which check an owner token. `supabaseRepo.ts` generates and stores the token and sends only its hash at claim. `node scripts/migration-test.mjs` checks the rules as the anon role on an in-process Postgres (PGlite): 20 checks pass.
2. **Thin Supabase seeding (was functional).** `supabaseRepo.ts` now inserts missing sample homesteads, the 12 sample guestbook entries (fixed ids, duplicates ignored) and starting counters (via `seed_page_views`, only for token-less pages with no counter). It is safe to run against an existing database. Supabase mode also has the same signing cooldown as demo mode.

## Remaining limitations

- **Security headers are verified locally only.** `vercel.json` sets a CSP, nosniff, frame protection, Referrer-Policy and Permissions-Policy; `vite preview` serves the same values for QA. The CSP allows inline styles (`style-src 'unsafe-inline'`) because the app sets per-page theme colours with style attributes. Scripts are limited to the site's own origin.

- **Lost token means lost editing.** The token lives in the browser's localStorage. Clearing storage, a new browser or device, or private mode loses edit access to that page, with no recovery. Export the page as HTML to keep a copy. Real recovery needs sign-in.
- **Pages claimed before the second migration become read-only,** because they have no token hash. Sample pages are read-only by design.
- **Still open to abuse without sign-in:** claiming free addresses, guestbook spam within the length limits (the cooldown is client-side only), and counter inflation through `increment_page_views`. Drafts are readable by anyone who knows the address. Fixing these needs Supabase Auth and server-side rate limits.
- **Supabase mode was not run against a live project.** No Supabase project or credentials exist in this sandbox, and no Supabase MCP is configured. The SQL was run on PGlite (real Postgres compiled to WASM) with `anon` and `authenticated` roles created by hand. PostgREST, `supabase-js` and the Supabase-specific schemas were not exercised, so the client calls are verified only by type-check and by reading the SQL. Before launch, apply both migrations to a project, set the two env vars and click through claim, edit, publish, sign, delete-entry once.

## Added in chore/foundations-ci
- **Server-side guestbook guard is untested on live Supabase.** `20250103000001_guestbook_rate_limit.sql` passes 22 checks on PGlite (spam parity with the browser rules, rate limit, window sliding, cleanup, anon cannot call the guard or read the events table). Not run on a live project. `hs_spam_reason` uses `regexp_matches` and back-references, which are standard in Postgres 15+.
- **The rate limit is per page, not per visitor.** A flooder can use up a page's 10-per-10-minutes quota and block real visitors for a while. Fixing this needs sign-in or an edge function that sees IPs.
- **Lighthouse is not in CI.** Chrome only starts in this sandbox with `--no-sandbox --disable-gpu --disable-crash-reporter`, so scores in QA.md come from a manual run, not a gate.
- **`robots.txt` and `sitemap.xml` are not live until this branch is deployed.** `prod-check.mjs` showed `/robots.txt` returning the SPA HTML before deploy.


## Added in feat/builder-improvements
- **The link checker cannot confirm a link works.** Browsers refuse to let one site read another site's response unless that site sends CORS headers, and `no-cors` requests return nothing useful. This site's Content Security Policy (`connect-src 'self' https://*.supabase.co`) also blocks the request, and widening it would add external origins. A server-side checker would need an edge function. The builder checks format, https and duplicates and says so in its own text.
- **Uploaded pictures live inside the page.** Each is shrunk to about 150 kB or less and the page is capped at 450 000 characters, below the 500 000 byte server limit in `update_homestead`. Real image hosting needs Supabase Storage with its own policies, not built or tested.
- **Not tested on a live Supabase project:** saving pages that contain data-URL images or the new `columns` block, `bg`, `space`, `customAccent` and `netscape` fields. They are plain JSON inside the existing `theme` and `blocks` columns and the SQL does no schema check on them, but this was only exercised in demo mode.
- **Snapshots, clipboard and undo history are per browser.** Clearing site data removes them.
- **Mobile preview is an approximation.** It uses container queries, so layout matches the narrower width, but browser chrome, viewport units and real touch behaviour are not reproduced.

## Added in feat/new-blocks
- **The poll is not shared.** Votes are kept in each visitor's own browser, so the owner sees no tally. A real poll needs a token-free vote RPC, a per-visitor rate limit and migration tests. Without those it would let anyone stuff the ballot, so it was not built. The editor and the block say this in plain words.
- **The Guest map is hand-typed.** Collecting visitor cities would need a write path like the guestbook with its own spam rules and migration. Not built.
- **Link cards do not embed players.** The CSP forbids frames and new origins, so YouTube and Spotify are links only.
- **Audio is untested on real devices.** WebAudio starts in headless Chromium; behaviour on iOS Safari (silent switch, autoplay rules) was not tested.
- **`theme.updatedAt` and the new theme flags** are plain JSON in the existing `theme` column. Not exercised on a live Supabase project.

## Added in feat/community
- **Not run against a live Supabase project.** The community migration, its RPCs and the new `supabaseRepo` methods are type-checked and the SQL is tested on PGlite as the anon role, not on Supabase itself.
- **Rate limits are per page, not per visitor.** Reactions (30 per 10 minutes), passport stamps (10) and bulletin changes (3 per neighbourhood) use `hs_rate_check`. A flooder can use up a page's quota for a while. Per-visitor limits need sign-in or an edge function with IPs.
- **Reaction dedupe is client-side.** The browser remembers what it reacted to; a script can bypass it and is held only by the server limit.
- **Bulletin is open to any owner in the neighbourhood.** Latest note wins; no moderation tools beyond clearing it.
- **Poll and Guest map stay local.** Making them shared needs a vote or location write path with per-visitor limits, which anonymous visitors cannot give. Not built.
- **Hidden entries still sit in the table.** Anon cannot read them (row policy) but a project owner can.
- **Optional pg_cron cleanup** for `community_rate_events`: `select cron.schedule('homestead-community-cleanup', '23 * * * *', $$select public.cleanup_community_rate_events()$$);`. Without it, events are pruned as each scope is used.

## Added in feat/export-ownership
- **`check_edit_token` not run on a live Supabase project.** The migration is tested on PGlite as the anon role (8 checks); `supabaseRepo.restoreEditKey` is type-checked only.
- **Edit keys cannot be rotated or revoked.** If a key leaks, the page has no way to issue a new one. A rotate RPC (old token in, new hash stored) would be a small follow-up migration.
- **Demo mode cannot move a page between browsers.** Pages live in one browser's storage, so the key restores ownership there only.
- **Pictures from sites without CORS stay remote in the saved copy.** The CSP keeps `fetch` to our own origin and a canvas cannot read a cross-origin image without CORS. The copy counts and names the problem. Playwright cannot reproduce a CORS refusal with stubbed responses, so that path is tested with an unreachable host, which fails the same way.
- **Embedded fonts are latin subsets.** Arabic, Hebrew, CJK and other scripts use system fonts in the saved copy (and on the live site, where Google Fonts serves the same families).
- **Built-in labels are English.** Page language sets `lang` and `dir` for the owner's content; labels such as "Last updated" and "Visitor no." are not translated.
- **QR cross-check needs Python packages** (`qrcode`, `opencv-python-headless`), so `scripts/qr-crosscheck.mjs` is not in CI. The Vitest golden test is.
- **Printing checked by emulation only.** `e2e-public.mjs` emulates print media; no real printer or PDF output was checked.

## Added in feat/a11y-craft
- **Visual baselines were made in the sandbox.** `docs/visual/*.png` use the fallback fonts installed here, because the script blocks Google Fonts to be repeatable. The GitHub runner may have different fallback fonts; if `visual.mjs` fails in CI with no design change, download the `visual-diff` artefact, check it, then run `node scripts/visual.mjs --update` on a matching machine and commit. Not checked on a runner from here.
- **No screen reader run.** axe-core plus keyboard tests cover rules and focus order. Real speech output (NVDA, JAWS, VoiceOver) was not tested.
- **axe cannot judge everything.** Colour contrast over images and gradients, meaningful alt text and reading order need a person. Seeded pages are audited; custom pages are not.
- **Saved copies ignore the toggles.** The offline HTML has no script, so the Reduce motion and High contrast choice does not travel with it.
