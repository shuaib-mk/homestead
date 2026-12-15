# Requirements: Homestead

Format: user story, then acceptance criteria (AC).

## R1 Landing page
As a visitor, I want to feel the GeoCities story at once, so I want to claim an address.
- AC1: Hero tells the GeoCities story (1994-2009, shut down by Yahoo) with a live-feeling preview and a primary "Claim your address" button to `/new`.
- AC2: Six neighbourhood cards link into explore/neighbourhood views.
- AC3: A strip of real sample homesteads opens each page.
- AC4: Webring explainer, the "This time, your page is yours" export promise, and a footer.

## R2 Claim an address
As a creator, I want to pick a neighbourhood and name and see if it is free.
- AC1: Neighbourhood chosen via cards; name field with live address preview `/<neighbourhood>/<name>`.
- AC2: Name rules: 3-24 chars, a-z 0-9 hyphen, no leading/trailing hyphen; reserved: admin, root, support, homestead, explore, new, build, api, www.
- AC3: Live availability check while typing; errors in plain words, e.g. "That name is taken in SoHo, try another, or pick a different neighbourhood".
- AC4: Claim creates the homestead with a starter template (header, about text, guestbook, hit counter), shows a small celebration, then opens the builder.

## R3 Visual builder
As an owner, I want to build my page with blocks, no code.
- AC1: Palette adds any of 11 block types: header, text, image, gallery (2-6), link list, guestbook, hit counter, webring badge, divider, under construction, stamps wall (~12 stamps).
- AC2: Drag to reorder (and keyboard-operable move up/down); edit in a side panel; delete with confirm.
- AC3: Live preview identical to public page (shared renderer).
- AC4: Theme controls: background pattern (starfield, tiles, clouds, grid, plain) tinted per neighbourhood; 2-3 font pairs; accent from neighbourhood palette.
- AC5: Save/publish to localStorage (demo) or database; visible Published state, "View page" link, animated autosave indicator.
- AC6: Blocks animate in when added and glide on reorder.

## R4 Public page
- AC1: Renders at `/:neighbourhood/:name` with the owner's theme; header shows a vintage street sign address.
- AC2: Guestbook signable; hit counter increments per real view; webring badge works.
- AC3: Footer "A Homestead page - build yours" link. Per-page title like "Adam's page · SoHo · Homestead".

## R5 Guestbook
- AC1: Name <= 50, message <= 500, plain text only (HTML stripped/escaped), no clickable links.
- AC2: Newest first, friendly timestamps; new entries stamp in.
- AC3: Owner can delete entries (builder, or own page locally).
- AC4: Empty state "No one has signed yet - be the first." Client cooldown in demo mode.

## R6 Hit counter
- AC1: Real persisted count per homestead; digits animate on change; never reset by edits or theme changes.
- AC2: Demo: localStorage. Supabase: `page_views` table + `increment_page_views` RPC.

## R7 Webring
- AC1: Per neighbourhood Previous / Random / Next across published homesteads (seeded + user).
- AC2: Never links to an empty set; with one page links to itself and says so.

## R8 Explore
- AC1: Neighbourhood cards with live counts; newest homesteads across all; Surprise me with a "travelling..." transition.

## R9 Export
- AC1: Builder button downloads ONE self-contained HTML file (inline CSS, images by URL) that renders faithfully offline.

## R10 Sample data
- AC1: 5 seeded homesteads across >= 4 neighbourhoods with guestbook entries and non-zero hit counts.

## R11 Demo mode and backend
- AC1: Without Supabase env vars the app runs fully on localStorage with zero errors.
- AC2: With env vars, a Supabase repository is used; migrations in `supabase/migrations/` with RLS and length checks.

## R12 Quality
- AC1: `npm run build` clean (strict TS); no console errors.
- AC2: Accessible (labels, alt, keyboard), touch targets >= 44px, 390px and 1440px layouts.
- AC3: SEO: title, description, Open Graph, house favicon; `vercel.json` SPA fallback.
- AC4: Themed 404 "This homestead hasn't been built yet" with claim and explore links.
- AC5: Loading skeletons, empty states, inline validation; motion respects reduced-motion.

## R13 Foundations and CI (chore/foundations-ci)
As a maintainer, I want automated checks and basic operational safety so regressions and abuse show up early.
- AC1: A GitHub Actions workflow (`.github/workflows/ci.yml`) runs build, bundle budget, Vitest, the migration test and the four browser scripts on every PR and push to main.
- AC2: `scripts/prod-check.mjs` checks the live site (security headers, CSP violations, broken images, overflow, console errors) at 390 and 1440 px.
- AC3: Hashed `/assets/*` are served with `Cache-Control: public, max-age=31536000, immutable`; the CSP is unchanged.
- AC4: `robots.txt`, a generated `sitemap.xml`, a PNG Open Graph image (1200x630) and complete OG/Twitter tags.
- AC5: Render errors show a themed fallback; uncaught errors and unhandled rejections are kept in a local ring buffer (50 entries) and listed at `/errors`. Nothing leaves the device.
- AC6: Footer privacy line, skip-to-content link, and a skeleton for Explore neighbourhood counts while loading.
- AC7: `scripts/budget.mjs` fails the build when gzip bundle sizes exceed set limits.
- AC8: Guestbook messages are rejected client-side when they contain more than two links, are mostly a link, repeat one character 12+ times, or repeat one word 4+ times.
- AC9: A new migration enforces the same spam rules and a per-homestead rate limit (10 per 10 minutes, 100 per day) on the server, with a cleanup function for old rate events.

## R14 Builder improvements (feat/builder-improvements)
As a page owner, I want faster and safer editing tools so I can build a good page without fear of losing work.
- AC1: Undo and redo (buttons, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y) with a 100-step history. Typing in one field merges into one step. Undo and redo never change the published state.
- AC2: Named snapshots (10 per page, browser only) and "Restore last saved", which returns the page to how it was when the builder opened. Restores are undoable.
- AC3: Duplicate a block, move up and down, select several blocks for bulk duplicate and delete (with confirm), copy and paste blocks between pages through a localStorage clipboard. Pasted blocks are validated and get new ids. A page holds at most 60 blocks.
- AC4: Keyboard-only reorder (Alt+Arrow, drag handle with Space) announced in an aria-live region; a `?` dialog lists every shortcut.
- AC5: Palette search by name or description, with an empty state.
- AC6: Desktop and mobile preview toggle. Block layout responds to the width of the page, not the browser window, so the mobile preview matches a phone.
- AC7: Images show an inline error with a retry button in the editor and on the page. A picture can be chosen or dropped, is shrunk in the browser to at most 1000 px and about 150 kB, and is stored as a data URL. Only jpeg, png and webp data URLs are rendered. The whole page stays under 450 000 characters (server limit is 500 000 bytes).
- AC8: Per-block background colour and spacing; a "Picture and text" two-column block (picture left or right, stacked on phones); a custom accent colour. Every colour input shows its WCAG contrast ratio and warns below 4.5. Every neighbourhood accent passes AA, with a test.
- AC9: Theme and blocks export and import as JSON (validated, no address or token). Claim-flow templates: Band, Recipe, Photo wall, Project, plus the blank starter. Templates can also be applied in the builder.
- AC10: A "Netscape era" theme (grey dithered background, Times and Arial system fonts, no new font origins).
- AC11: A link checker for link lists that validates addresses, flags http and duplicates, and says plainly that it cannot test whether the other site is online.

## R15 New blocks and page extras (feat/new-blocks)
As a page owner, I want more ways to express myself, without scripts, embeds or tracking.
- AC1: Fourteen new blocks can be added, edited, previewed, published and exported: Now playing, Quote of the day (one quote per calendar day, cycling the owner's list), Mood and status, Countdown, Recipe card, Bookmark shelf, Top 8 friends (Homestead addresses or https links), Now page, Poll, Guest map, YouTube or Spotify link card, Pixel avatar, 88x31 buttons and Sound toggle.
- AC2: Four extra dividers: dashed, checker, wave, crosses.
- AC3: Link cards accept only https addresses on youtube.com, youtu.be, music.youtube.com or open.spotify.com, validated by `safeUrl`. They never embed a player or iframe.
- AC4: The pixel avatar is drawn on a 16 by 16 canvas with pointer or keyboard (arrows and Space) and saved as a PNG data URL. The 88x31 button maker shows a live preview and the page shows a wall of buttons.
- AC5: Sound is opt-in. Nothing plays until a visitor presses Play. It is synthesised with WebAudio, uses no files, and stops when the visitor leaves.
- AC6: Cursor trail and a dial-up loading screen are page options, off by default. Both are skipped under prefers-reduced-motion. The trail ignores touch. Any key, click or tap skips the dial-up screen, and it shows once per tab.
- AC7: Every page shows a "Last updated" date (stamped on save) and a "Visitor no." ribbon.
- AC8: A saved HTML copy renders every new block from the same React code as the live page, contains no script or iframe, and replaces interactive parts (poll, sound, trail, dial-up) with a plain note or nothing.
- AC9: Poll votes and the Guest map are honest about their limits. Votes live in the voter's own browser only. The Guest map is a list the owner types, not collected from visitors.

## R16 Community (feat/community)
As an owner I want to manage and answer my guestbook and feel part of a neighbourhood; as a visitor I want to leave a light-touch mark.
- AC1: Owners can mark guestbook entries seen, hide, pin and reply. Hidden entries are not readable by visitors (server row policy), pinned entries sort first, replies show as "Owner reply". Every owner action needs the edit token.
- AC2: Visitors can react to an entry with a pixel stamp (heart, star, flame, music, coffee; the server accepts all 12). One reaction per stamp per browser; the server rate limits reactions per page (30 per 10 minutes, 300 per day).
- AC3: Guest passport: a visitor stamps a page with a name and one of 12 pixel stamps. One stamp per name per page. Names are plain text, up to 30 characters, no links. Limit 10 per 10 minutes and 100 per day per page. The page lists the stampers.
- AC4: Neighbours list on each public page shows other published pages in the neighbourhood, marking mutual links and who links to you, so owners can link back.
- AC5: Neighbourhood bulletin board: one pinned note (up to 140 characters) per neighbourhood. Any owner of a page in it can replace or clear it (token checked, spam checked, 3 changes per 10 minutes).
- AC6: Owners can send a random postcard into a neighbour's guestbook. It is an ordinary guestbook entry prefixed "Postcard:", so the existing spam check and rate limit apply.
- AC7: Explore shows Cool Sites of the Week (three published pages, rotating weekly and deterministic for a week) and leaderboards: newest, most visited, most signed.
- AC8: The public page has a Share button that copies its link, and owners see "Back to the builder".
- AC9: The saved HTML copy omits hidden entries, lists pinned first and includes owner replies. Its webring "Random" link goes to a real page in rings of four or more, otherwise it is labelled "Browse the neighbourhood" and opens the neighbourhood listing.
- AC10: Every anonymous write path is rate limited and spam checked on the server and tested as the anon role. Poll and Guest map stay local (see BLOCKERS.md).

## R17 Export and ownership (feat/export-ownership)
As an owner I want to keep my page, move it and prove it is mine, without an account and without weakening the edit-token model.
- AC1: The builder shows the page's edit key (`homestead-key:1:<neighbourhood>:<name>:<page id>:<token>`), hidden until asked. The owner can copy it, download it as a key file, and show it as a QR code made in the browser by our own generator (no external service). The panel says plainly that the key is kept only in this browser and that anyone who has it can edit the page.
- AC2: On the "This is not your homestead" screen, a visitor can paste the key or open the key file. The key is checked against the stored hash (`check_edit_token` in Supabase mode, rate limited 10 per 10 minutes and 50 per day per page); on a match it is saved in this browser and the builder opens. Wrong, truncated or unrelated text gets a plain-words error.
- AC3: "Export my page" produces one HTML file that works with the network blocked: the site CSS, the fonts the page uses (embedded woff2) and pictures (embedded as data URLs, at most 400 000 characters each and 3 000 000 per copy) are inside it. Pictures that cannot be read (no CORS, unreachable, over the cap) keep their web address and the copy says how many need the internet.
- AC4: The saved copy has `lang` and `dir` from the page language, a schema.org JSON-LD block, a print stylesheet, and an embedded JSON backup. It contains no executable script.
- AC5: "Download backup zip" gives a store-only zip with `index.html`, `homestead.json` (title, theme, blocks, public guestbook entries; never the edit key) and `README.txt`. The zip writer is our own, with tests and an independent check against Python's zipfile.
- AC6: "Import from an export" accepts that zip, the saved HTML copy or the JSON backup (and template JSON). Blocks are re-validated. Exporting then importing gives the same blocks, ids included. Import is one undoable step. Guestbook entries in a backup are not re-imported.
- AC7: The owner can download the guestbook as CSV (all entries including hidden, with moderation flags; spreadsheet formulas defused).
- AC8: Every published page has a printable moving-box label at `/<neighbourhood>/<name>/box` (address, QR code of the page, contents list, counts) and a text-only view at `/<neighbourhood>/<name>/text` (words, links and picture descriptions, no styling).
- AC9: The live public page carries a JSON-LD data block. Each page has a language setting; Arabic, Hebrew, Persian and Urdu (and other RTL languages) set `dir="rtl"` on the page in the preview, the live page, the text view and the saved copy.

## R18 Accessibility and craft (feat/a11y-craft)
As a visitor with different needs I want to control motion and contrast and use the site by keyboard and screen reader; as a maintainer I want regressions caught automatically.
- AC1: Header toggles "Reduce motion" and "High contrast" (buttons with `aria-pressed`, 44 px targets). Each starts from the system setting (`prefers-reduced-motion`, `prefers-contrast: more`). Once the visitor chooses, the choice is saved in this browser and beats the system setting, both ways.
- AC2: Reduce motion shortens every animation and transition to 1 ms, hides the cursor trail and shows the dial-up screen finished. High contrast uses pure white and black, black secondary text, a heavier focus ring and underlined prose links.
- AC3: After deleting a block or a guestbook entry by keyboard, focus lands on the item that took its place (or the previous one, or the name field when none is left). Opening the delete confirmation moves focus to its confirm button and "Keep it" returns focus to Delete. Deleting a block is announced ("Heading block deleted. 5 blocks left.").
- AC4: `scripts/a11y.mjs` runs axe-core (WCAG 2.0/2.1 A and AA plus best practice) at 390 and 1440 on landing, Explore, claim, published page, text view, moving-box label, 404, all builder tabs and four pages in high-contrast mode. Zero violations. It also checks the toggles, the system defaults and both focus restorations.
- AC5: `scripts/visual.mjs` screenshots eight pages at 390 and 1440 and compares them with the committed baselines in `docs/visual/`. A page fails when more than 1% of its pixels differ by more than 24 per colour channel. `--update` rewrites the baselines. Both scripts run in CI.

## R19 Demo and polish (docs/demo-polish)
As a judge or a new contributor I want to see how Kiro was used from inside the app and follow the project from the README alone.
- AC1: `/built-with-kiro` (lazy route, footer link on every page with a footer) shows `.kiro/specs/homestead/{requirements,design,tasks}.md`, `.kiro/steering/{product,design,tech}.md` and `.kiro/hooks/spec-task-build.kiro.hook` as plain text, bundled at build time with `?raw`. Each file is a `details` element with a keyboard-focusable text region. No script, frame or new origin is added.
- AC2: The entry bundle stays under 160 kB gzip; the page is its own chunk.
- AC3: `a11y.mjs` (closed and fully open), `visual.mjs` (new baselines at 390 and 1440) and `e2e-public.mjs` cover the page.
- AC4: README holds a 60-second demo script, a Mermaid architecture diagram, the full feature list and a screenshot strip made from real frames. It says plainly that the strip is a still image.
- AC5: STATUS.md has a Built / Not built table, BLOCKERS.md lists every open limit by branch, QA.md records a full rerun with numbers, and every task in `tasks.md` is ticked.

## Redesign
- AC-R1: Every screen is usable and visually checked at 390 and 1440 px, with zero axe violations and zero console errors.
- AC-R2: The exported HTML, the builder preview and the public page render the page content the same way.
- AC-R3: Entry bundle stays under 160 kB gzip and total JS under 290 kB gzip.
- AC-R4: The 404 offers Claim and Explore actions; empty states point to a next action.

## Visual round 2
- AC-V2-1: A first-run tour appears once per browser, can be skipped with a button or Escape, and does not return.
- AC-V2-2: Explore filters by neighbourhood and text and sorts by newest, most visited or most signed; the state is in the URL and an empty result says what to do next.
- AC-V2-3: On a phone the block editor opens as a modal sheet with a focus trap; Escape closes it.
- AC-V2-4: Export offers HTML, zip, JSON backup, text-only and box views without removing the one-click HTML export.
