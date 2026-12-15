# Tasks: Homestead (build order)

## Foundations (FEAT-001)
- [x] 1. Kiro structure: specs, steering, hook, DECISIONS.md, STATUS.md, LICENSE, vercel.json
- [x] 2. Scaffold Vite + React + TS strict + Tailwind v4, tokens, fonts, favicon, SEO meta
- [x] 3. Neighbourhood data (6) and block/theme types
- [x] 4. Name validation + Vitest tests
- [x] 5. Repo interface, localStorage repo, Supabase repo, env switch, guestbook sanitising/cooldown
- [x] 6. Seed data: 5 homesteads, guestbook entries, hit counts
- [x] 7. Supabase migrations: tables, RLS, length checks, increment RPC
- [x] 8. Routes and app shell (nav, footer, placeholder-free route stubs)

## Public pages (FEAT-002)
- [x] 9. BlockRenderer and all 11 block components, theme patterns and font pairs
- [x] 10. HitCounter with digit tick animation
- [x] 11. Guestbook view + sign form + owner delete + stamp-in animation
- [x] 12. Webring badge (prev/random/next, single-page fallback)
- [x] 13. Public homestead page with street sign, SEO title, 404
- [x] 14. Landing page
- [x] 15. Explore page + Surprise me travelling state
- [x] 16. Claim page with live availability, celebration, starter template

## Builder and export (FEAT-003)
- [x] 17. Builder shell, palette, add block, delete with confirm
- [x] 18. dnd-kit reorder + keyboard move, glide animation
- [x] 19. Block editor side panel for every block type
- [x] 20. Theme panel (pattern, font pair, accent)
- [x] 21. Autosave indicator, publish state, View page link
- [x] 22. Export to standalone HTML + tests

## QA and docs (FEAT-004)
- [x] 23. Playwright flow: land, claim, build, publish, sign, counter, webring, export, zero console errors
- [x] 24. Screenshots at 1440 and 390 (landing, builder, published page); fix visual defects
- [x] 25. QA.md checklist, BLOCKERS.md if any
- [x] 26. README.md complete (story, features, Kiro usage, env vars, Vercel, submission checklist)
- [x] 27. Final commit: "feat: Homestead complete — QA passed"

## Finish (chore/finish)
- [x] 28. Owner edit-token RLS: new migration, `update_homestead` and `delete_guestbook_entry` RPCs, `supabaseRepo` token handling, design.md updated
- [x] 29. Supabase seeding of sample guestbook entries and counters, plus client signing cooldown
- [x] 30. Migration test with PGlite (`scripts/migration-test.mjs`)
- [x] 31. Visual review at 1440 and 390, touch targets checked
- [x] 32. Full QA re-run, QA.md, STATUS.md, BLOCKERS.md, DECISIONS.md, README deploy steps

## Foundations and CI (chore/foundations-ci)
- [x] 33. Baseline run recorded; `scripts/prod-check.mjs` against the live site
- [x] 34. `.github/workflows/ci.yml` (build, budget, tests, migration test, browser scripts)
- [x] 35. `vercel.json` immutable caching for `/assets/*` (CSP unchanged)
- [x] 36. `robots.txt`, `scripts/sitemap.mjs` + `sitemap.xml`, `scripts/og-png.mjs` + `og.png`, OG/Twitter meta
- [x] 37. `ErrorBoundary`, `src/lib/errorLog.ts` with tests, `/errors` page
- [x] 38. Footer privacy line, skip link, Explore count skeleton
- [x] 39. `scripts/budget.mjs`; Lighthouse run against the live site recorded in QA.md
- [x] 40. Guestbook spam checks with tests
- [x] 41. Migration `20250103000001_guestbook_rate_limit.sql` (spam check, rate limit, cleanup) with 22 new migration checks
- [x] 42. README steps for running Supabase on a real project; BLOCKERS and STATUS updated
- [x] 43. Fixes from Lighthouse: brick button contrast, hit counter `role="img"`


## Builder improvements (feat/builder-improvements)
- [x] 44. `history.ts` with tests; undo/redo buttons and shortcuts; publish state excluded from history
- [x] 45. Snapshots (`snapshots.ts`, tests) and "Restore last saved"
- [x] 46. Duplicate, bulk select, bulk duplicate/delete, copy/paste clipboard (`clipboard.ts`)
- [x] 47. Alt+Arrow keyboard move, shared aria-live region, shortcuts dialog
- [x] 48. Palette search
- [x] 49. Desktop/mobile preview toggle; container-query block layout
- [x] 50. Image retry, file choose/drop with canvas resize (`imageResize.ts`), `safeImageUrl`
- [x] 51. Per-block colour and spacing (`blockStyle.ts`), Picture and text block, custom accent, `contrast.ts` with tests, accent palette check
- [x] 52. Template JSON import/export and claim templates (`blockSchema.ts`, `starter.ts`)
- [x] 53. Netscape era theme
- [x] 54. Link checker (`linkCheck.ts`) with honest limits; BLOCKERS entry
- [x] 55. `e2e-builder.mjs` v2 flows at 1440 and 390; export tests for new features; docs
- [x] 56. New block types, schema validation and defaults (`types.ts`, `blockSchema.ts`, `starter.ts`, `blockMeta.ts`)
- [x] 57. Pure helpers `blockLogic.ts` with tests (quote of the day, countdown, link card, friend links, poll)
- [x] 58. Renderers `NewBlocks.tsx` and editors `NewBlockEditors.tsx`; shared `fields.tsx`
- [x] 59. Pixel avatar editor (canvas, pointer and keyboard) and 88x31 button maker
- [x] 60. Opt-in sound toggle (`chiptune.ts`, lazy chunk)
- [x] 61. Cursor trail and dial-up screen page options; reduced-motion handling
- [x] 62. Last updated line (`theme.updatedAt`) and visitor number ribbon
- [x] 63. Four more dividers; seeds use new blocks
- [x] 64. Export of every new block through the shared renderer; `newBlocks.test.ts`
- [x] 65. `e2e-builder.mjs` new-block flows at 1440 and 390 (add, edit, preview, live, reduced motion, export); docs
- [x] 66. Migration `20250104000001_community.sql` (moderation columns and RPCs, reactions, passport, bulletin, stats, shared rate limiter)
- [x] 67. `migration-test.mjs` community checks as anon and owner (99 checks total)
- [x] 68. `Repo` interface plus `localRepo` and `supabaseRepo` implementations; `lib/community.ts` with tests
- [x] 69. Guestbook owner tools (seen, hide, pin, reply) and entry reactions
- [x] 70. Guest passport, bulletin board, neighbours list and random postcard (`CommunityExtras`, lazy)
- [x] 71. Explore Cool Sites of the Week and leaderboards; Share button and back-to-builder link
- [x] 72. Export fixes (hidden entries, replies, honest Random webring link); e2e-public community flows; docs
- [x] 73. Own QR generator `lib/qr.ts` with tests and `scripts/qr-crosscheck.mjs` (Python qrcode and OpenCV)
- [x] 74. Own store-only zip writer and reader `lib/zip.ts` with tests and `scripts/zip-crosscheck.mjs` (in CI)
- [x] 75. Edit key format `lib/editKey.ts`; `Repo.getEditKey` and `Repo.restoreEditKey` in both repos; migration `20250105000001_edit_key_check.sql` with 8 new checks (107 total)
- [x] 76. Builder edit key panel (show, copy, key file, QR) and "I have an edit key" restore form (lazy chunks)
- [x] 77. Offline export: embedded fonts (`@fontsource` woff2) and pictures with caps and an honest note (`offlineAssets.ts`, `exportBundle.ts`)
- [x] 78. Saved copy: `lang`/`dir`, JSON-LD, print stylesheet, embedded backup; backup zip with README; import from zip, HTML or JSON (`backup.ts`); round-trip tests
- [x] 79. Guestbook CSV (`csv.ts`), moving-box label `/…/box`, text-only view `/…/text` (`blockText.ts`)
- [x] 80. Page language setting and RTL; JSON-LD on the public page (`language.ts`, `jsonLd.ts`, `useJsonLd.ts`)
- [x] 81. Budget script counts preloaded chunks; e2e flows (offline with network blocked, key restore in a fresh browser, zip and HTML import, CSV, RTL, views, print); docs
- [x] 82. Display preferences `lib/prefs.ts` with tests: reduced motion and high contrast, saved locally, defaulting from `prefers-*`; CSS for both; header toggles
- [x] 83. Focus restoration after deleting blocks and guestbook entries; delete announcement; confirm step focus handling
- [x] 84. `scripts/a11y.mjs` (axe-core devDependency) at 390 and 1440; fixes: contrast on moss, label-in-name on three buttons, heading order
- [x] 85. `scripts/visual.mjs` (pngjs devDependency) with baselines in `docs/visual/`; a11y and visual steps and diff artefact in `.github/workflows/ci.yml`
- [x] 86. Updated e2e scripts for new button names; docs (README, QA, STATUS, BLOCKERS)
- [x] 87. `pages/BuiltWithKiro.tsx`: lazy route `/built-with-kiro`, `.kiro` files bundled with `?raw`, footer link
- [x] 88. Coverage: `a11y.mjs` (closed and all open), `visual.mjs` baselines (`built-with-kiro`, `notfound` refreshed for the new footer link), `e2e-public.mjs`; total-JS budget 260 to 290 kB
- [x] 89. `scripts/demo-strip.mjs` and `docs/screenshots/demo-strip.png` (real frames, still image)
- [x] 90. README: 60-second demo script, Mermaid architecture, feature list, screenshot strip, checklist
- [x] 91. STATUS.md Built / Not built table, consolidated BLOCKERS.md
- [x] 92. Full rerun of every check; QA.md evidence with numbers; spec files R19, design, tasks 87-92

## Redesign
- [x] 93. Foundations: type scale, tokens, inline SVG art, new shell
- [x] 94. Front doors: Landing, Explore, Claim
- [x] 95. Builder: compact bar, grouped palette, framed canvas, tabbed inspector, mobile bottom bar
- [x] 96. Public page chrome (breadcrumb, sign posts, footer CTA), illustrated 404, restyled error log and Built with Kiro
- [x] 97. Regenerated screenshots, before/after strips, visual baselines; README, STATUS, QA, DECISIONS updated

## Security: ownership gate
- [x] Not-your-homestead screen, copy flow, safeJson, import and zip caps, `scripts/ownership.mjs`
- [x] Server hardening migration `20250108000001` (sample allowlist for seeding, claim guard, view cap, `rotate_edit_token`), attacker tests for every write path, `Repo.rotateEditKey` and its UI
- [x] `style-src` without `'unsafe-inline'`, COOP `same-origin`, `scripts/csp.mjs`, `SECURITY.md`
- [ ] Supabase Auth with `owner_id = auth.uid()` (see SECURITY.md section 9), live-project run of all eight migrations

## Visual round 2: builder and Explore
- [x] Tour, insert rows, palette drag, preview toolbar, phone sheet, export menu
- [x] Explore search, filter, sort, themed cards, URL state, unit tests
- [x] Critique items 9 to 12 revisited (9, 10, 12 done; 11 partly, 3334 to 2288 px)
- [ ] Drag-and-drop verified with a real pointer and on touch; Claim page footer
