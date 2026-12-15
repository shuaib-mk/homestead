import { lazy, Suspense } from 'react'
import { Check, Palette } from 'lucide-react'
import type { FontPair, Neighbourhood, Pattern, Theme } from '../../types'
import ColorField from './ColorField'
import { FONT_PAIRS, patternStyle, readableOn } from '../../lib/theme'
import { LANGUAGES, langDir, pageLang } from '../../lib/language'

const ThemeGallery = lazy(() => import('./ThemeGallery'))

const PATTERNS: { id: Pattern; label: string }[] = [
  { id: 'starfield', label: 'Starfield' }, { id: 'tiles', label: 'Tiles' }, { id: 'clouds', label: 'Clouds' }, { id: 'grid', label: 'Grid' }, { id: 'plain', label: 'Plain' }, { id: 'netscape', label: 'Netscape era' }, { id: 'stripes', label: 'Awning' }, { id: 'ruled', label: 'Notebook' },
]
const ACCENT_NAMES = ['Main', 'Second', 'Third']

const choice = (on: boolean) =>
  `relative rounded-chunk border-[3px] border-ink transition-[transform,box-shadow] duration-150 hover:-translate-y-px hover:shadow-hard-sm active:translate-y-0.5 active:shadow-none ${on ? 'shadow-hard-sm outline outline-[3px] outline-offset-2 outline-sun' : ''}`

/** A small card showing the chosen pattern, accent and fonts together, so a change is visible without leaving the panel. */
function ThemePreview({ theme, hood, title }: { theme: Theme; hood: Neighbourhood; title: string }) {
  const accent = theme.customAccent ?? hood.palette[theme.accent] ?? hood.palette[0]
  const fonts = FONT_PAIRS[theme.fontPair]
  return (
    <div aria-hidden className="overflow-hidden rounded-chunk border-[3px] border-ink shadow-hard-sm" style={patternStyle(theme.pattern, hood.palette)}>
      <div className="m-3 rounded-chunk border-[3px] border-ink bg-white p-3">
        <p className="truncate text-lg uppercase leading-tight" style={{ fontFamily: fonts.heading }}>{title || 'Your page'}</p>
        <p className="mt-0.5 text-sm" style={{ fontFamily: fonts.body }}>A peek at your theme.</p>
        <span className="mt-2 inline-block rounded-chunk border-2 border-ink px-2 py-0.5 text-xs font-bold" style={{ background: accent, color: readableOn(accent) }}>Accent</span>
      </div>
    </div>
  )
}

export default function ThemePanel({ theme, hood, title, onTheme, onTitle }: {
  theme: Theme; hood: Neighbourhood; title: string; onTheme: (t: Theme) => void; onTitle: (t: string) => void
}) {
  return (
    <section aria-label="Theme settings" className="grid gap-5">
      <h3 className="t-h3 flex items-center gap-2 uppercase"><Palette aria-hidden size={20} /> Theme</h3>
      <ThemePreview theme={theme} hood={hood} title={title} />
      <div>
        <label htmlFor="page-title" className="mb-1 block font-display text-xs uppercase">Page title</label>
        <input id="page-title" className="field" value={title} maxLength={80} onChange={(e) => onTitle(e.target.value)} />
        <p className="mt-1 text-sm text-neutral-700">Shown in the browser tab and in search results.</p>
      </div>

      <div>
        <label htmlFor="page-lang" className="mb-1 block font-display text-xs uppercase">Page language</label>
        <select id="page-lang" className="field" value={pageLang(theme)} onChange={(e) => {
          const { lang: _l, ...rest } = theme; void _l
          onTheme(e.target.value === 'en' ? rest : { ...rest, lang: e.target.value })
        }}>
          {LANGUAGES.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>)}
        </select>
        <p className="mt-1 text-sm text-neutral-700">
          The language your page is written in. Screen readers and search engines use it.
          {langDir(pageLang(theme)) === 'rtl' ? ' This language reads right to left, so the page is laid out right to left.' : ' Arabic, Hebrew, Persian and Urdu pages are laid out right to left.'}
        </p>
      </div>

      <Suspense fallback={<div className="skeleton h-40" role="status" aria-label="Loading theme gallery" />}>
        <ThemeGallery theme={theme} hood={hood} title={title} onTheme={onTheme} />
      </Suspense>

      <div>
        <button type="button" className="btn btn-paper" onClick={() => onTheme({ ...theme, pattern: 'netscape', fontPair: 'netscape' })}>Netscape era preset</button>
        <p className="mt-1 text-sm text-neutral-700">Browser-grey background with Times and Arial, like a 1996 home page. Uses fonts already on your computer.</p>
      </div>

      <fieldset>
        <legend className="mb-2 font-display text-xs uppercase">Background pattern</legend>
        <div className="grid grid-cols-3 gap-2">
          {PATTERNS.map((p) => (
            <button key={p.id} type="button" aria-pressed={theme.pattern === p.id} onClick={() => onTheme({ ...theme, pattern: p.id })} className={`${choice(theme.pattern === p.id)} min-h-11 overflow-hidden`}>
              <span className="block h-12" style={patternStyle(p.id, hood.palette)} aria-hidden />
              <span className="block border-t-[3px] border-ink bg-white px-1 py-1 text-xs font-bold">{p.label}</span>
              {theme.pattern === p.id && <Check aria-hidden size={16} strokeWidth={3} className="absolute right-1 top-1 rounded-full border-2 border-ink bg-sun p-px" />}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-display text-xs uppercase">Font pairing</legend>
        <div className="grid gap-2">
          {(Object.keys(FONT_PAIRS) as FontPair[]).map((f) => {
            const on = theme.fontPair === f
            return (
              <button key={f} type="button" aria-pressed={on} onClick={() => onTheme({ ...theme, fontPair: f })} className={`${choice(on)} min-h-11 bg-white p-3 text-left`}>
                <span className="block text-xl uppercase" style={{ fontFamily: FONT_PAIRS[f].heading }}>{FONT_PAIRS[f].label}</span>
                <span className="block text-sm" style={{ fontFamily: FONT_PAIRS[f].body }}>The quick brown fox moves in next door.</span>
                {on && <Check aria-hidden size={16} strokeWidth={3} className="absolute right-2 top-2 rounded-full border-2 border-ink bg-sun p-px" />}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-display text-xs uppercase">Accent colour</legend>
        <div className="flex gap-3">
          {[0, 1, 2].map((i) => {
            const on = !theme.customAccent && theme.accent === i
            return (
              <button key={i} type="button" aria-pressed={on} aria-label={`${ACCENT_NAMES[i]} accent ${hood.palette[i]}`} onClick={() => { const { customAccent: _c, ...rest } = theme; void _c; onTheme({ ...rest, accent: i }) }}
                className={`${choice(on)} flex size-14 items-center justify-center`} style={{ background: hood.palette[i] }}>
                {on && <Check aria-hidden size={24} strokeWidth={3} color={readableOn(hood.palette[i])} />}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-sm text-neutral-700">Colours come from the {hood.name} palette. Each one is checked for readable text.</p>
        <div className="mt-3">
          <ColorField label="Custom accent colour" value={theme.customAccent} hint="Or type your own. We show how readable text is on it."
            onChange={(customAccent) => onTheme({ ...theme, customAccent })}
            onReset={() => { const { customAccent: _c, ...rest } = theme; void _c; onTheme(rest) }} />
        </div>
      </fieldset>
      <fieldset className="grid gap-3">
        <legend className="mb-2 font-display text-xs uppercase">Extras for visitors (off by default)</legend>
        <Toggle label="Cursor trail" on={!!theme.cursorTrail} onChange={(v) => onTheme(setFlag(theme, 'cursorTrail', v))}
          hint="A little pixel trail follows the mouse. Never shown to people who ask their device for less motion, and never on touch screens." />
        <Toggle label="Dial-up loading screen" on={!!theme.dialup} onChange={(v) => onTheme(setFlag(theme, 'dialup', v))}
          hint="A 3 second modem screen the first time someone opens the page in a tab. Any key or tap skips it. Skipped for reduced motion." />
        <p className="text-sm text-neutral-700">These show on your live page, not in the builder preview or a saved copy.</p>
      </fieldset>
    </section>
  )
}

function setFlag(theme: Theme, key: 'cursorTrail' | 'dialup', v: boolean): Theme {
  const { [key]: _drop, ...rest } = theme
  void _drop
  return v ? { ...rest, [key]: true } : rest
}

function Toggle({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (v: boolean) => void; hint: string }) {
  return (
    <div>
      <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`btn w-full !justify-between ${on ? 'btn-brick' : 'btn-paper'}`}>
        <span>{label}</span><span className="font-display text-xs">{on ? 'On' : 'Off'}</span>
      </button>
      <p className="mt-1 text-sm text-neutral-700">{hint}</p>
    </div>
  )
}
