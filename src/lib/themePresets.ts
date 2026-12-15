import type { Theme } from '../types'

/** Named looks for the theme gallery. Each one is only the existing theme fields, so saved pages, export and the Supabase schema are unchanged. */
export interface ThemePreset { id: string; name: string; blurb: string; theme: Pick<Theme, 'pattern' | 'fontPair' | 'accent' | 'customAccent'> }

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'corner-store', name: 'Corner store', blurb: 'Awning stripes and a printing-press headline.', theme: { pattern: 'stripes', fontPair: 'press', accent: 0 } },
  { id: 'school-notebook', name: 'School notebook', blurb: 'Ruled paper, typewriter text, red pen.', theme: { pattern: 'ruled', fontPair: 'typewriter', accent: 0, customAccent: '#c92a2a' } },
  { id: 'late-night', name: 'Late night', blurb: 'Dark starfield, serif text, warm accent.', theme: { pattern: 'starfield', fontPair: 'zine', accent: 1 } },
  { id: 'graph-paper', name: 'Graph paper', blurb: 'A fine grid for projects and notes.', theme: { pattern: 'grid', fontPair: 'typewriter', accent: 2 } },
  { id: 'porch-light', name: 'Porch light', blurb: 'Quilt tiles with a soft serif.', theme: { pattern: 'tiles', fontPair: 'zine', accent: 0 } },
  { id: 'gallery-wall', name: 'Gallery wall', blurb: 'Plain wall, big type, one loud accent.', theme: { pattern: 'plain', fontPair: 'press', accent: 0 } },
  { id: 'daydream', name: 'Daydream', blurb: 'Clouds and a gentle serif.', theme: { pattern: 'clouds', fontPair: 'zine', accent: 2 } },
  { id: 'netscape-95', name: 'Netscape 95', blurb: 'Browser grey, Times and Arial.', theme: { pattern: 'netscape', fontPair: 'netscape', accent: 0 } },
]

/** True when the theme's look fields equal the preset. Used to mark the active card. */
export function presetMatches(t: Theme, p: ThemePreset): boolean {
  return t.pattern === p.theme.pattern && t.fontPair === p.theme.fontPair && t.accent === p.theme.accent && (t.customAccent ?? null) === (p.theme.customAccent ?? null)
}

/** Apply a preset and keep every other field (language, extras, updatedAt). */
export function applyPreset(t: Theme, p: ThemePreset): Theme {
  const { customAccent: _c, ...rest } = t
  void _c
  return { ...rest, ...p.theme, ...(p.theme.customAccent ? { customAccent: p.theme.customAccent } : {}) }
}
