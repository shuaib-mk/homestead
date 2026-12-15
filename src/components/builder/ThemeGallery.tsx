import { Check } from 'lucide-react'
import type { Neighbourhood, Theme } from '../../types'
import { FONT_PAIRS, patternStyle, readableOn } from '../../lib/theme'
import { THEME_PRESETS, applyPreset, presetMatches } from '../../lib/themePresets'

/** Eight ready-made looks, each drawn live with this page's neighbourhood palette and title. One tap applies it. */
export default function ThemeGallery({ theme, hood, title, onTheme }: { theme: Theme; hood: Neighbourhood; title: string; onTheme: (t: Theme) => void }) {
  return (
    <fieldset data-testid="theme-gallery">
      <legend className="mb-2 font-display text-xs uppercase">Theme gallery</legend>
      <p className="mb-2 text-sm text-neutral-700">Each card previews your page title in that look. Picking one changes the pattern, fonts and accent. Your blocks stay as they are.</p>
      <div className="grid grid-cols-2 gap-2">
        {THEME_PRESETS.map((p) => {
          const on = presetMatches(theme, p)
          const accent = p.theme.customAccent ?? hood.palette[p.theme.accent] ?? hood.palette[0]
          const fonts = FONT_PAIRS[p.theme.fontPair]
          return (
            <button key={p.id} type="button" className="gallery-card" aria-pressed={on} title={p.blurb} onClick={() => onTheme(applyPreset(theme, p))}>
              <span aria-hidden className="block px-2 pb-2 pt-3" style={patternStyle(p.theme.pattern, hood.palette)}>
                <span className="block rounded-chunk border-2 border-ink bg-white px-2 py-1.5">
                  <span className="line-clamp-2 block text-sm uppercase leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: fonts.heading }}>{title || 'Your page'}</span>
                  <span className="mt-1 block text-xs" style={{ fontFamily: fonts.body }}>Hello from the neighbourhood.</span>
                  <span className="mt-1 inline-block rounded border-2 border-ink px-1.5 text-[10px] font-bold" style={{ background: accent, color: readableOn(accent) }}>Visit</span>
                </span>
              </span>
              <span className="block border-t-[3px] border-ink px-2 py-1.5 text-xs font-bold">{p.name}</span>
              {on && <Check aria-hidden size={16} strokeWidth={3} className="absolute right-1 top-1 rounded-full border-2 border-ink bg-sun p-px" />}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
