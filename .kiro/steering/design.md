---
inclusion: always
---
# Design direction
Retro-modern, not retro-costume and not SaaS. Chunky borders, hard offset shadows, bright neighbourhood colour. Pixel display font (Silkscreen) ONLY for headings, signs and labels. Body font Space Grotesk. Content pages stay readable.

## Hard rules
- NO default blue-purple linear gradients. NO generic startup-template look ("cover the name" test).
- NO emoji as UI icons: lucide-react only (emoji/stamps allowed as user content).
- Tokens: spacing, radius (`rounded-chunk`), shadows (`shadow-hard`, `shadow-hard-sm`) defined in `src/index.css`; use them consistently.
- Every interactive element has hover, active and focus-visible states. Touch targets >= 44px.
- Must work at 390px and 1440px.
- Motion 150-300ms with real easing; respect `prefers-reduced-motion`. Counter digits tick, guestbook entries stamp in, blocks animate in, claim celebration, Surprise me travelling state.
- Loading skeletons / "under construction" shimmer, empty states with a next action, inline plain-words validation.
- Accessibility: semantic HTML, labelled inputs, alt text, keyboard-operable builder, sufficient contrast.

## Foundations (redesign)
- Type scale in `src/index.css`: `.t-display`, `.t-h1`, `.t-h2`, `.t-h3`, `.t-label`, `.t-lead`, `.t-prose`. Headings use clamp sizes and no wide letter-spacing; Silkscreen is still headings/labels only. Body copy is at least 1rem with a 65ch measure.
- Tokens added: tints (`sun-tint`, `brick-tint`, `moss-tint`, `sky-tint`, `plum-tint`, `paper-2`, `ink-2`), `--shadow-hard-lg`, `--radius-chunk-lg`. Section helpers: `.band`, `.band-*`, `.card-lg`, `.tint-*`.
- Patterns are CSS only (`.pat-dots`, `.pat-grid`, `.pat-stripes`, `.pat-halftone`) and are removed in high contrast.
- Art lives in `src/components/art/` (inline SVG, decorative, colours from `--art-1..3` set by `.hood-<slug>`): `Skyline` (one per neighbourhood), `StreetStrip`, `HouseMark`, `Mailbox`, `Landscape`, `PixelStars`, `SignPost`, `BrowserFrame`. Reuse these, do not paste SVG into pages.
- Shell: sticky header with the house mark; `/build/*` keeps a single compact, non-sticky row (the builder tab bar owns the sticky top) and no footer. Footer has link columns and a street strip. Pages fade in with `.anim-page` (off under reduced motion).

## Neighbourhood identity (v3)
- Each neighbourhood has a street sign material (`Neighbourhood.sign`, CSS overlays on `.hs-sign`) and sky details in its skyline. Do not reuse one material for two neighbourhoods.
- Public pages carry paper grain from `body` and end with their skyline. New decoration must stay CSS or SVG, with motion off for `prefers-reduced-motion` and `data-motion=reduce`.
- Theme presets live in `src/lib/themePresets.ts`; add one only with a contrast test row.
