# Visual critique, before the v3 pass

Screenshots: `docs/screenshots/before-v3/` (taken with `node scripts/shots.mjs`, 390 and 1440 wide). After: `docs/screenshots/after-v3/`, plus `sign-*` files from `node scripts/shots-signs.mjs`. Each item says what changed or that it was not done.

| # | What looked weak | Seen in | Outcome |
|---|---|---|---|
| 1 | Every public page wore the same street sign: a dark box over a white box. Only the colour changed, so six neighbourhoods read as one. | `published-1440`, `published-390`, `builder-1440` | Done. Six sign materials: Heartland wood grain, SunsetStrip neon glow, SoHo enamel with rivets, SiliconValley scanline plate, EnchantedForest arched mossy sign, MotorCity hazard stripe. CSS overlays only (`.hs-sign::before`), `Neighbourhood.sign` in `src/data/neighbourhoods.ts`. |
| 2 | Public pages ended at a dashed footer box with nothing below, and skylines existed only on marketing pages. | `published-1440` | Done. Each page ends with its neighbourhood skyline (`hs-skyline` in `HomesteadView`). Not added to the exported HTML file, which keeps its own simpler markup. |
| 3 | The skylines had no sky: no sun, moon, stars or lights. | `landing-1440` neighbourhood cards | Done, small. `SKY_EXTRAS` in `src/components/art/index.tsx`: cloud, moon and stars, fireflies, lit windows, exhaust puffs. Twinkle animation is off for reduced motion and `data-motion=reduce`. |
| 4 | Flat cream page background everywhere. | `landing-390`, `claim-390`, `notfound-390` | Done, subtle. Two faint dot layers on `body` (paper grain, no image file). Not done: textured card surfaces. |
| 5 | Section headings had no rhythm: same size, no marker. | `landing-1440` | Done on Landing only: `t-h2-mark` pixel underline. Other pages not changed. |
| 6 | Cards and neighbourhood tiles lift 4px on hover, nothing else. | `explore-390`, `landing-1440` | Done. `.lift` (200 ms, small tilt, grows shadow, presses on active) on Landing and Explore cards. Not done: route exit transitions. Entry transition (`anim-page`, 260 ms) already existed. |
| 7 | Empty states were grey boxes with one line ("No stamps yet"). | `published-1440` | Done for guestbook, passport and neighbours: icon badge in the page accent, dashed frame (`EmptyState`). The editor's own "No links yet" style hints are unchanged. |
| 8 | Theme panel showed one small preview and four pattern tiles. No way to see a whole look before choosing it. | `builder-theme-1440` | Done. Theme gallery of 8 presets, each drawn live with the page title and the neighbourhood palette, lazy chunk `ThemeGallery`. Two new patterns: Awning (stripes) and Notebook (ruled). |
| 9 | The builder preview repeated the address in two boxes at the top, which pushes content down on a phone. | `builder-1440`, `builder-preview-phone-390` | Not done. The two-sign layout is what the public page shows, so I kept it. Worth reconsidering a single-line sign on phones. |
| 10 | Explore lists "Newest" twice (leaderboard and list). | `explore-390` | Not done. Content duplication, not a visual defect. Logged in BLOCKERS.md terms as a follow-up. |
| 11 | The 404 and the claim page work but the claim page is 3300 px tall on a phone. | `claim-390` | Not done. Needs a layout change (collapse templates), out of scope for CSS and SVG polish. |
| 12 | Theme previews outside the builder (Explore cards) ignore each page's own theme. | `explore-1440` | Not done. |

Not covered: dark-mode variants of the new sign materials. Real devices were not tested, only Chromium at 390 and 1440.
