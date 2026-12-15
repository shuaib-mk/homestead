# Blockers

Consolidated at the end of the seven-branch backlog. No QA item is failing (see `QA.md`). Nothing below stops the demo-mode site, which is what runs on Vercel. Items are grouped by what is needed to clear them. Status of each: **open** unless it says fixed.

## 1. Needs a live Supabase project (never verified live)
No Supabase project, credentials or MCP exist in this sandbox. All SQL runs on PGlite (Postgres compiled to WASM) with `anon` and `authenticated` roles made by hand: 251 checks. PostgREST, `supabase-js` and Supabase's own schemas were not exercised, so every client call is checked by type-check and by reading the SQL only.
- Core: init and owner-token migrations, `supabaseRepo` seeding, claim, save, publish, guestbook delete.
- `20250103000001_guestbook_rate_limit.sql`: spam guard and rate limit (`hs_spam_reason` uses `regexp_matches` back-references, Postgres 15+).
- `20250104000001_community.sql`: moderation RPCs, reactions, passport, bulletin, rate limiter.
- `20250105000001_edit_key_check.sql`: `check_edit_token` and `supabaseRepo.restoreEditKey`.
- `20250107000001_seed_guestbook.sql`: `20250106000001` narrowed the guestbook insert grant and broke client-side sample seeding; this adds `seed_guestbook_entries` (token-less pages with no entries only, keeps seed dates, skips the visitor quota) and lets an owner clear a bulletin from an unpublished page. Demo mode now also requires a published page to set a bulletin. The concurrent limiter race is still untested on a live database (PGlite is one connection); keep that on the pre-ship list.
- `20250108000001_server_hardening.sql`: seeding allowlist, claim policy and trigger, JSON caps, view cap, `rotate_edit_token`; attacker tests for every write path (no token, wrong token, token of another page).
- `20250106000001_review_fixes.sql`: removes the key-check quota, server-side guestbook `created_at`, advisory locks in the limiters, published-only bulletin, grouped `community_stats`.
- Pages that carry data-URL pictures and newer theme fields (`columns`, `bg`, `space`, `customAccent`, `netscape`, `cursorTrail`, `dialup`, `updatedAt`, `lang`) are plain JSON in existing columns; only exercised in demo mode.
- To clear: apply the eight migrations in order, set the two env vars, click through claim, edit, publish, sign, hide and reply, restore with a key, delete.

## 2. Needs sign-in or an edge function (anonymous visitors cannot be told apart)
- **Rate limits are per page or per neighbourhood, not per visitor**: guestbook (10 per 10 minutes, 100 per day), reactions (30 per 10 minutes), passport stamps (10), bulletin changes (3 per neighbourhood), edit-key checks are not limited (see below). A flooder can use up a quota for a while.
- **Still open to abuse**: claiming free addresses (now capped at 30 per neighbourhood per 10 minutes, which can also block honest claims during a flood), guestbook spam within length limits (the 30 s cooldown is client-side), counter inflation (now capped at 2000 per page per day, not removed), reaction dedupe that a script can bypass. Drafts are readable by anyone who knows the address.
- **Poll** keeps votes in each visitor's browser (no shared tally); **Guest map** is a list the owner types. Shared versions need a write path, per-visitor limits and tests. Not built.
- **Edit-key check has no quota (fixed in `20250106000001`).** The old limit (10 per 10 minutes per page id) let anyone with a public page id lock the owner out of restore. The token is 256 random bits, so the limit protected nothing. The comment in `20250105` that says the limit stops hammering is out of date; older migrations are not edited. A per-caller limit would need an edge function with IPs.
- **Limiter races (fixed, not load-tested).** `hs_rate_check` and `guestbook_guard` take `pg_advisory_xact_lock` per scope before counting. PGlite has one connection, so the migration test checks the lock is taken before the count and that caps still hold; it cannot race two sessions. A live concurrent test is still open.
- **Bulletin** can be replaced by any owner of a *published* page in the neighbourhood (latest wins). Claiming and publishing a page is free and anonymous, so in practice anyone can do it; the published check only adds the cost of making a page.
- **Reaction counts are not trustworthy.** `react_to_entry` allows 30 per 10 minutes per page against one entry, up to 9999, and a script can reach any count.
- **`community_stats`** now uses grouped aggregates; on PGlite it answers 3000 published pages in a few milliseconds. It is still uncached and anon-callable. A materialised view is the next step if Explore grows past tens of thousands of pages. Not measured on Supabase.
- **Hidden guestbook entries** stay in the table; anon cannot read them, a project owner can.
- **Link checker** checks format, https and duplicates only. Reachability needs a server (CORS, and the CSP `connect-src 'self' https://*.supabase.co`).
- **Real image hosting** would need Supabase Storage and its policies. Pictures are data URLs inside the page (about 150 kB each, 450 000 characters per page, below the 500 000 byte limit in `update_homestead`).

## 3. Ownership limits (by design, documented)
- **Lost key means lost editing.** The key lives in the browser. Clearing storage, a new device or private mode loses edit access. Export the page to keep a copy. Real recovery needs sign-in.
- **Key rotation exists** (`rotate_edit_token`, migration `20250108000001`, Theme tab: "Make a new key and retire the old one"), but it only helps once you know a key leaked. Nothing expires keys automatically. SQL tested on PGlite only.
- **Demo mode cannot move a page between browsers**: pages exist in one browser's storage, so the key restores ownership there only.
- Pages claimed before the second migration are read-only (no token hash). Sample pages are read-only.
- Snapshots, clipboard and undo history are per browser.

## 4. Platform and tooling limits
- **CSP**: `style-src` no longer has `'unsafe-inline'` (React writes styles through the CSSOM; `scripts/csp.mjs` found 0 violations at 390 and 1440). `img-src https:` and `connect-src https://*.supabase.co` are still broad (any https picture, any Supabase project). `Cross-Origin-Resource-Policy` was not added because link previews of `og.png` could not be proven safe. Scripts are same-origin only. Headers are verified locally (`vite preview` serves the same values), not on Vercel from here. YouTube and Spotify are link cards, not players (no frames, no new origins).
- **Lighthouse is not in CI.** Chrome starts here only with `--no-sandbox --disable-gpu --disable-crash-reporter`, so scores in `QA.md` come from manual runs.
- **`robots.txt` and `sitemap.xml` are live only after the branch is deployed** (before, `prod-check.mjs` saw the SPA HTML). The sitemap lists no user pages: demo pages exist only in each visitor's browser.
- **Visual baselines were made in the sandbox** with its fallback fonts (`docs/visual/*.png`, 18 images). If `visual.mjs` fails in CI with no design change, download the `visual-diff` artefact, check it, run `node scripts/visual.mjs --update` on a matching machine and commit. Not checked on a GitHub runner.
- **QR cross-check** (`scripts/qr-crosscheck.mjs`) needs Python `qrcode` and `opencv-python-headless`, so it is not in CI; the Vitest golden test is.
- **CI workflow** parses but has never run on GitHub from here.
- **`.agents/run-qa.sh` is killed when backgrounded in this sandbox**; steps were run in the foreground.
- **Bundle**: the entry is at 153.5 of 160 kB gzip, so the next feature in the entry needs lazy loading or a bigger limit.
- **No GIF or video**: no recorder or encoder here. The README strip is a still image.

## 5. Not tested by a person or device
- **No screen reader run** (NVDA, JAWS, VoiceOver). axe-core (32 page states, 0 violations) plus keyboard checks only. axe cannot judge contrast over images, alt text quality or reading order, and custom user pages are not audited.
- **Audio** (chiptune) starts in headless Chromium; iOS Safari behaviour (silent switch, autoplay rules) untested.
- **Mobile preview** in the builder is an approximation (container queries), not a real phone browser.
- **Printing** is checked with print-media emulation only, not a real printer or PDF.

## 6. Scope left out on purpose
- Saved copies have no script, so sound, trail, dial-up and the Reduce motion and High contrast choice do not travel with them.
- Saved copies embed latin font subsets only; other scripts use system fonts. Pictures from sites without CORS keep their web address and the copy says how many need the internet (Playwright cannot reproduce a CORS refusal with stubbed responses, so that path is tested with an unreachable host).
- Built-in labels ("Last updated", "Visitor no.") are English; page language sets `lang` and `dir` only.
- Guestbook entries are not re-imported from a backup.
- No server-side error reporting; the error log is local.
- Optional `pg_cron` cleanup jobs (`homestead-rate-cleanup`, `homestead-community-cleanup`) are documented and not enabled; triggers prune on their own.
- Server items found by review and fixed in `20250108000001` (PGlite only): anonymous `seed_page_views` and `seed_guestbook_entries` on any token-less page (now the five sample ids only), anonymous INSERT on `homesteads` (now needs a valid hash, content columns only, size and shape caps, claim rate limit, server `created_at`), `increment_page_views` inflation (capped), key rotation (added).
- Review fixes on the same branch (still PGlite and mocks only): sample pages are now inserted by the migration and the insert policy and trigger no longer have a sample exception (no squatting; a pre-existing squatter is reset); the shape constraint is `NOT VALID` first so one old oversized row cannot abort the migration; key rotation stores the new key before the server call and settles a cut-off rotation with `check_edit_token`; the browser measures page size as the server does (UTF-8 bytes of the jsonb text form); the hit counter is labelled approximate.
- **Open, not fixable without identities:** an anonymous script can use up a neighbourhood's claim quota (30 per 10 minutes, 300 per day) and block honest claims; view counts undercount busy pages. Documented in `SECURITY.md` section 7.
- **Not run:** the migration on a database that already holds real pages (only PGlite with a few test rows), rotation over a real flaky network, and the oversized-row path on Supabase.
- Still open after that migration: per-person limits (claim quota can be exhausted by a script), Supabase Auth, everything in section 1 that needs a live project. See `SECURITY.md` section 7.
- Palette drag-and-drop is only exercised with synthetic events (see QA.md). On a long palette the drop target can be out of view; auto-scroll during a native drag is the browser's behaviour and was not tested. Touch has no native drag; phones use the Insert rows.
- Claim page is 2288 px tall at 390 wide, down from 3334. The global footer is 673 px and was not redesigned.
- Explore search is client side over the published list. With a real database and many pages it needs server paging and a text index; not built.
- The tour flag is per browser, so a new browser or cleared storage shows it again.
- Preview toolbar has no delete button on purpose (delete needs the confirm step in the list).

## UI sweep
- The `layout.mjs --ci` CI step has not run on a GitHub runner; runner fonts may differ from the sandbox and could surface findings the sandbox does not. The full 19 viewport pass is local only (roughly 20 minutes).
- Visual baselines in `docs/visual` are from sandbox fonts; the CI visual step stays advisory.
