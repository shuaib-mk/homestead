# Homestead

**GeoCities, resurrected.** Claim an address in a themed neighbourhood, build a personal homepage with a visual editor, get a guestbook and a hit counter, hop a webring, and export your page as a single HTML file.

## The story

From 1994 to 2009 GeoCities gave millions of people their first home on the web: an address in a neighbourhood like `/SunsetStrip/`, a page full of personality, a guestbook and a hit counter. In 2009 Yahoo shut it down and those pages vanished. Today most online identity is a uniform profile. Homestead brings the personal homepage back and fixes the part that hurt: **this time, your page is yours.** Export it at any time and host it anywhere.

![Landing](docs/screenshots/landing-1440.png)

**The flow at 390 px wide.** Five real frames from `node scripts/demo-strip.mjs`: land, claim an address, the builder, a published page, and the in-app Built with Kiro page. This is a still screenshot strip, not an animation: no screen recorder or GIF encoder is installed where this was built, so no GIF is claimed.

![Screenshot strip: landing, claim, builder, published page, Built with Kiro](docs/screenshots/demo-strip.png)

## The redesign, before and after

Each pair is the first screen at 1440 px (left: before, right: after). Mobile pairs (390 px) and every full-page capture are in `docs/screenshots/`.

![Landing, before and after](docs/screenshots/before-after-landing-1440.png)
![Explore, before and after](docs/screenshots/before-after-explore-1440.png)
![Builder, before and after](docs/screenshots/before-after-builder-1440.png)
![Published page, before and after](docs/screenshots/before-after-published-1440.png)

Phone strip: ![Landing](docs/screenshots/after/landing-390.png) ![Explore](docs/screenshots/after/explore-390.png) ![Builder](docs/screenshots/after/builder-390.png) ![Published](docs/screenshots/after/published-390.png)

Regenerate with `node scripts/shots.mjs docs/screenshots/after` then `node scripts/before-after.mjs`.

## 60-second demo script

Open the [live site](https://homesteadd.vercel.app) (demo mode, nothing to sign in to). Times are a guide.

| Time | Do | Say |
|---|---|---|
| 0:00 | Land on `/`. Scroll to the six neighbourhoods. | GeoCities closed in 2009. This brings the personal homepage back, and fixes the part that hurt: the page is yours. |
| 0:10 | **Claim your address**, pick Soho, type a name, choose the Band template, **Claim this address**. | An address is `/<neighbourhood>/<name>`. Availability is checked as you type. |
| 0:20 | In the builder add a Guestbook and a Hit counter, drag one block up, change the theme and accent. | One renderer draws this preview, the public page and the export. |
| 0:35 | **Publish**, then **View page**. Sign the guestbook, watch the counter tick. | Spam checks run in the browser and, with Supabase, in SQL. |
| 0:45 | Press **Export my page**, open the saved file with the network off. | One file, fonts and pictures inside, works offline. |
| 0:52 | Open **Explore** and press **Surprise me**, then the footer link **Built with Kiro**. | The specs, steering and hook that built this are on the site as plain text. |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages: Landing, Explore, Claim, Builder, Public, Text, Box, Built with Kiro]
    R[BlockRenderer<br/>one renderer]
    UI --> R
    EX[Exporter: HTML, fonts, zip, QR<br/>lazy chunks]
    R --> EX
    UI --> REPO{{Repo interface}}
  end
  REPO -->|no env vars| LOCAL[(localRepo<br/>localStorage, demo mode)]
  REPO -->|VITE_SUPABASE_*| SB[supabaseRepo]
  SB --> RPC[RPCs with owner edit token]
  RPC --> PG[(Postgres + RLS<br/>5 migrations)]
  KIRO[.kiro specs, steering, hook] -.->|bundled as text at build| UI
```


## Features

- Landing page that tells the story, six neighbourhoods and sample homesteads
- Claim an address `/<neighbourhood>/<name>` with live availability and plain-word rules
- Visual builder with 11 blocks: header, text, image, gallery, link list, guestbook, hit counter, webring badge, divider, under construction, stamp wall
- Drag to reorder, keyboard move buttons, side-panel editing, delete with confirm
- Theme: 5 background patterns tinted per neighbourhood, 3 font pairs, neighbourhood accents
- Autosave and publish, with a live preview that uses the same renderer as the public page
- Public page with a vintage street sign, guestbook (plain text, owner delete) and animated hit counter
- Per-neighbourhood webring: previous, random, next, with a single-page fallback
- Explore with live counts, search over titles and names, neighbourhood filter, sort by newest, most visited or most signed (all in the URL: `?hood=&q=&sort=`), cards drawn in each page's own pattern, accent and font, and Surprise me
- Builder: a one-time quick tour, `Insert` rows between blocks, blocks can be dragged from the list onto an Insert row (mouse only, see QA.md), a small toolbar on each block in the preview, a bottom sheet for editing on phones, and an arrow beside Export my page with zip, JSON backup, text-only and moving-box views
- Export to one self-contained HTML file that works with no internet: fonts and pictures embedded (pictures from sites that do not allow it keep their address, and the file says so), JSON-LD, print styles, page language and direction
- Spam checks on guestbook messages (browser and, with Supabase, server-side) and a per-page signing rate limit
- Themed error fallback with a local-only error log at `/errors`, skip-to-content link, privacy line
- Five seeded sample homesteads, themed 404, SEO tags, favicon, 390px and 1440px layouts
- Builder power tools: undo and redo, named snapshots, duplicate, bulk select, copy and paste between pages, keyboard move with screen reader announcements, shortcuts dialog (`?`), block search, desktop and mobile preview
- Pictures from a web address or a file you drop in (shrunk in your browser, stored with the page), with inline retry when an image fails to load
- Per-block background colour and spacing, a Picture and text two-column block, a custom accent colour with WCAG contrast readout
- Four claim templates (Band, Recipe, Photo wall, Project), theme and blocks export and import as JSON, a Netscape era theme
- Link checker that validates addresses (it cannot tell if the other site is online, and says so)
- 14 more blocks: Now playing, Quote of the day, Mood, Countdown, Recipe card, Bookmark shelf, Top 8 friends, Now page, Poll, Guest map, YouTube and Spotify link cards (links only, no embeds), Pixel avatar maker, 88x31 buttons, and an opt-in chiptune sound toggle. Four more dividers
- Opt-in page extras (off by default, skipped for reduced motion): cursor trail and a skippable dial-up loading screen. Every page shows a Last updated date and a visitor number ribbon
- Export and ownership: an edit key you can show, copy, download as a file or scan as a QR code (made by our own generator), and restore in another browser; a backup zip (page, JSON backup, README) from our own zip writer; import from that zip, the saved HTML page or the JSON; guestbook CSV; a printable moving-box label at `/<neighbourhood>/<name>/box` and a text-only view at `/<neighbourhood>/<name>/text`; per-page language with right-to-left layout for Arabic, Hebrew, Persian and Urdu
- Community: owners mark entries seen, hide, pin and reply; visitors react with pixel stamps and stamp a guest passport; neighbours list with mutual links, a pinned bulletin per neighbourhood, random postcards, Cool Sites of the Week and leaderboards on Explore, a Share button on every page
- Built with Kiro: an in-app page at `/built-with-kiro`, linked from every footer, that shows the specs, steering files and hook as plain text (read from `.kiro/` at build time, a lazy chunk)
- Accessibility: Reduce motion and High contrast toggles in the header (saved in the browser, starting from your system setting), keyboard focus kept in place after deletes, and an automated axe-core audit and visual regression check in CI

![Builder](docs/screenshots/builder-1440.png)
![Published page on mobile](docs/screenshots/published-390.png)

## How ownership works
- Claiming an address gives your browser an edit key (a random token). The page stores only its SHA-256 hash. Anyone holding the key can edit that page, and nobody else can.
- Visiting `/build/<hood>/<name>` without the key shows "This is not your homestead": no editor, no export, no moderation. You can view the page, make a copy of its content at your own address, or paste a key.
- Pasting a key only gives you the page that key was made for, and only if its hash matches. Importing a backup, zip or template replaces the blocks, theme and title of the page you already own. It never changes an address or takes over another page.
- **Demo mode** (what the live site runs) keeps everything in your browser's localStorage. It is not shared, so one visitor cannot change another visitor's pages; the ownership check still runs in the code. It is a demo of the rules, not proof of a server. With Supabase the rules are enforced by token-checked SQL functions, tested here only on an in-memory Postgres (`scripts/migration-test.mjs`), not against a live project.
- **Leaked or lost-device key:** the Theme tab has "Make a new key and retire the old one". The old key stops working immediately.
- What is protected, what is not, and what was only tested on PGlite and not on a live project is in [SECURITY.md](SECURITY.md). Remaining gaps are in BLOCKERS.md.

## Tech stack

React, Vite, TypeScript (strict), Tailwind CSS v4, React Router, dnd-kit, lucide-react, Supabase (optional), Vitest, Playwright for QA.

Data goes through one `Repo` interface with two implementations: `localRepo` (localStorage, demo mode) and `supabaseRepo`. Blocks are a discriminated union stored as `jsonb`, so one renderer serves the builder preview, the public page and the exporter.

## How Kiro was used

- **Specs:** `.kiro/specs/homestead/` holds `requirements.md` (user stories with acceptance criteria), `design.md` and `tasks.md`, the build order ticked off as work landed.
- **Steering:** `.kiro/steering/product.md`, `design.md` and `tech.md` keep product voice, design rules (no emoji icons, pixel font for headings and labels only) and stack conventions consistent.
- **Hook:** `.kiro/hooks/spec-task-build.kiro.hook` runs `npm run build` whenever a task in `tasks.md` is ticked.
- **On the site:** all of the above are shown at `/built-with-kiro` (in-app page, text copied from `.kiro/` when the site is built).
- **MCP:** none configured, so the database schema is written as SQL in `supabase/migrations/` instead of being applied through an MCP server. The migrations were checked against an in-process Postgres (PGlite) instead. See `DECISIONS.md`.
- **Autonomous build:** Kiro sub-agents implemented the plan feature by feature from the specs, ran the build, tests and Playwright scripts after each one, and kept `QA.md`, `STATUS.md` and `DECISIONS.md` current.

## Run locally

```bash
npm install
npm run dev           # http://localhost:5173
npm run build         # type-check and production build
npm test              # unit tests
node scripts/qa.mjs   # after build: end-to-end flow and screenshots (needs `npx playwright install chromium`)
```

With no env vars the app runs entirely on localStorage. Everything works, per browser.

## Environment variables (optional)

| Name | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon public key |

Leave both unset for **demo mode** (everything in the visitor's browser). Set both to switch to the Supabase repository. See `.env.example`.

### Supabase mode and security

Apply the migrations in `supabase/migrations/` in filename order: `20250101000000_init.sql`, then `20250102000000_owner_edit_token.sql`, then `20250103000001_guestbook_rate_limit.sql`, then `20250104000001_community.sql`, then `20250105000001_edit_key_check.sql`, then `20250106000001_review_fixes.sql`, then `20250107000001_seed_guestbook.sql` (a security-definer `seed_guestbook_entries` for the sample pages, which only writes to token-less pages with no entries, plus clearing a bulletin from an unpublished page), then `20250108000001_server_hardening.sql` (insert, size and rate limits, key rotation, and it creates the five sample pages, so browsers never insert key-less pages). The second one replaces the open update/delete rules with an owner edit token. At claim, the browser makes a random token, keeps it in localStorage and stores only its SHA-256 hash. Saving a page and deleting a guestbook entry go through RPCs (`update_homestead`, `delete_guestbook_entry`) that check the token. The anon role cannot update or delete rows directly and cannot read the hash.

**Edit key.** The builder's Theme tab shows the token as an edit key (`homestead-key:1:...`) you can copy, download as a key file or show as a QR code. Keep it somewhere private: **anyone who has the key can edit the page**. The key is stored only in your browser; the server keeps only the hash and cannot show it again. To edit from another browser, open `/build/<neighbourhood>/<name>` there and choose "I have an edit key". The fifth migration adds `check_edit_token(hid, token)`, which answers true or false (never the hash) and has no rate limit (the token is 256 random bits, and a per-page quota would let anyone lock the owner out of restore; the first version had one and `20250106000001` removed it). In demo mode pages live in one browser, so the key only restores ownership in that same browser.

What this cannot protect: if you lose the key and clear browser storage, the page can no longer be edited (export your page to keep a copy). Anyone who gets the key is the owner. Anyone can still claim a free address, post guestbook entries within the length limits (the signing cooldown is client-side), and bump counters. Sample pages have no token and are read-only. Pages claimed before the second migration become read-only. Details are in `.kiro/specs/homestead/design.md` and `BLOCKERS.md`.

On first load against a database, the app inserts the five sample homesteads, their guestbook entries and starting counters if they are missing. This is safe to repeat.

The fourth migration (community) adds owner moderation RPCs (`set_entry_flags`, `reply_to_entry`, `list_guestbook_owner`, `set_bulletin`, all token checked; note a token costs nothing to get, because claiming a free address is anonymous, so the bulletin can be replaced by anyone who has published a page in that neighbourhood) and anonymous RPCs for reactions and passport stamps (`react_to_entry`, `stamp_page`) that validate input and rate limit per page (30 reactions and 10 stamps per 10 minutes). Reaction counts are not trustworthy: a script can raise any count. The limiters take a per-scope advisory lock so parallel requests cannot exceed a quota. Hidden guestbook entries are not readable by anon. Visitors can no longer insert moderation columns.

The third migration adds a server-side guestbook guard: the same spam rules as the browser (more than 2 links, mostly a link, one character 12+ times in a row, one word 4+ times in a row) and a rate limit of 10 entries per page per 10 minutes and 100 per day. It is per page, not per visitor, because visitors are anonymous. Optional cleanup of old rate events: enable `pg_cron` and run `select cron.schedule('homestead-rate-cleanup', '17 * * * *', $$select public.cleanup_guestbook_rate_events()$$);`. Without it the trigger prunes on its own.

### Run Supabase on a real project (not yet verified live)

1. Create a project at supabase.com and open **SQL Editor**.
2. Run the five files in `supabase/migrations/` in filename order. Each is safe to re-run.
3. Copy **Project Settings > API > Project URL** and the **anon public** key. Never use the `service_role` key in this app.
4. Locally: `cp .env.example .env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then `npm run dev`. On Vercel add the same two variables under Project Settings > Environment Variables and redeploy.
5. Click through once: claim an address, edit, publish, sign the guestbook (try a spam message and 11 signatures in 10 minutes), delete an entry, reload to confirm the counter. The first load seeds the sample pages.
6. CSP already allows `https://*.supabase.co` and `wss://*.supabase.co` for `connect-src`.

This path has been type-checked and its SQL run on PGlite only; see `BLOCKERS.md`.

Test the migrations without a Supabase project: `node scripts/migration-test.mjs` runs them in an in-process Postgres (PGlite) and checks the rules as the anon role.

## Checks

`npm run build`, `node scripts/budget.mjs` (bundle size; counts chunks the HTML preloads as part of the entry), `npm test`, `node scripts/migration-test.mjs`, `node scripts/csp.mjs` (CSP violations), `node scripts/ownership.mjs`, `node scripts/zip-crosscheck.mjs` (our zip against Python's zipfile), `node scripts/a11y.mjs` (axe-core at 390 and 1440, keyboard focus checks), `node scripts/ownership.mjs` (ownership gate and copy flow in the browser), `node scripts/demo-strip.mjs` (rebuilds the README screenshot strip), `node scripts/visual.mjs` (pixel diff against `docs/visual/`; `--update` rewrites the baselines after an intended design change), then the browser scripts `smoke`, `e2e-public`, `e2e-builder`, `qa` (all run in CI). Visual regression is advisory in CI (the step is `continue-on-error` and uploads a `visual-diff` artifact) until the baselines are regenerated on the runner with `node scripts/visual.mjs --update`. `node scripts/prod-check.mjs [url]` checks the live site. `scripts/qr-crosscheck.mjs` compares the QR generator with the Python `qrcode` library and decodes with OpenCV (needs `pip install qrcode opencv-python-headless numpy`, so it is not in CI). `node scripts/sitemap.mjs` and `node scripts/og-png.mjs` regenerate `public/sitemap.xml` and `public/og.png`.

## Deploy to Vercel

1. Push the repo to GitHub. In Vercel choose **Add New > Project**, import `shuaib-mk/homestead`, framework preset **Vite**.
2. Build command `npm run build`. Output directory `dist`. Install command `npm install`.
3. Environment variables: none are required. To use Supabase add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project settings > API) for Production and Preview.
4. Supabase only: create a project, open the SQL editor, and run the five migration files in filename order (see Supabase mode above). Then redeploy so the build picks up the env vars.
5. Deploy. `vercel.json` rewrites every path to `index.html`, so deep links like `/soho/lenses-by-mara` work.
6. To stay in demo mode, leave both variables unset (or delete them and redeploy). The variables are read at build time, so any change needs a redeploy.
7. Verify: open the live URL, claim an address, edit, publish, sign the guestbook, reload and check the counter.

## Going public + submission checklist

- [x] GitHub repo is public
- [x] `LICENSE` (MIT) is in the repo
- [x] Live URL: https://homesteadd.vercel.app (deep links such as `/soho/lenses-by-mara` and the 404 page work)
- [ ] If using Supabase: migrations applied in order, env vars set, one click-through of claim, save, sign, delete entry
- [x] Run `npm run build`, `npm test` and the scripts in `scripts/`; see `QA.md`
- [x] Demo script: see the 60-second demo script above (land, claim, build, publish, sign, export, Built with Kiro)
- [ ] Demo video: none recorded (no recorder available here); add a link here if you record one

## More

`QA.md` (checklist), `DECISIONS.md`, `STATUS.md`, `BLOCKERS.md`.

### Saved copies, fonts and pictures

The saved copy embeds the fonts the page uses (latin subsets of Silkscreen, Space Grotesk, Lora and Courier Prime from `@fontsource`, SIL Open Font License), so it looks the same offline. Text outside the latin range falls back to system fonts. The live site still loads fonts from Google Fonts. Pictures are embedded up to 400 000 characters each and 3 000 000 per copy. A picture from another site is embedded only if that site allows cross-origin use (CORS), because the site's CSP only lets the app fetch from itself; otherwise it keeps its web address and the copy notes how many pictures need the internet.

## License

MIT
