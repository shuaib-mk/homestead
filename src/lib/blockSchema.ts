// Validation for blocks and themes that come from outside the builder: pasted blocks, imported templates.
// Anything unknown is dropped, strings are clipped, URLs are checked, colours must be #rrggbb.
import type { Block, BlockSpacing, DividerStyle, FontPair, Pattern, Theme } from '../types'
import { normalizeHex } from './contrast'
import { uid } from './ids'
import { safeImageUrl } from './safeUrl'

const PATTERNS: Pattern[] = ['starfield', 'tiles', 'clouds', 'grid', 'plain', 'netscape']
const FONTS: FontPair[] = ['press', 'zine', 'typewriter', 'netscape']
const DIVIDERS: DividerStyle[] = ['line', 'dots', 'rainbow', 'zigzag']
const SPACES: BlockSpacing[] = ['tight', 'normal', 'roomy']

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number, dflt = ''): string => (typeof v === 'string' ? v.slice(0, max) : dflt)
const url = (v: unknown): string => { const s = str(v, 300_000); return s && safeImageUrl(s) ? s.trim() : '' }
const webUrl = (v: unknown): string => str(v, 500)

export const MAX_BLOCKS = 60

/** Returns a clean block with a NEW id, or null if the input is not a known block. */
export function sanitizeBlock(raw: unknown): Block | null {
  if (!isRec(raw) || typeof raw.type !== 'string') return null
  const id = uid()
  const bg = typeof raw.bg === 'string' ? normalizeHex(raw.bg) ?? undefined : undefined
  const space = SPACES.includes(raw.space as BlockSpacing) && raw.space !== 'normal' ? (raw.space as BlockSpacing) : undefined
  const extra = { ...(bg ? { bg } : {}), ...(space ? { space } : {}) }
  let b: Block | null = null
  switch (raw.type) {
    case 'header': b = { id, type: 'header', title: str(raw.title, 80), subtitle: str(raw.subtitle, 140) }; break
    case 'text': b = { id, type: 'text', body: str(raw.body, 3000) }; break
    case 'image': b = { id, type: 'image', url: url(raw.url), alt: str(raw.alt, 200), caption: str(raw.caption, 200) }; break
    case 'gallery': b = { id, type: 'gallery', images: (Array.isArray(raw.images) ? raw.images : []).filter(isRec).slice(0, 6).map((i) => ({ url: url(i.url), alt: str(i.alt, 200) })) }; break
    case 'linklist': b = { id, type: 'linklist', heading: str(raw.heading, 80), links: (Array.isArray(raw.links) ? raw.links : []).filter(isRec).slice(0, 10).map((l) => ({ label: str(l.label, 80), url: webUrl(l.url) })) }; break
    case 'guestbook': b = { id, type: 'guestbook', heading: str(raw.heading, 80) }; break
    case 'counter': b = { id, type: 'counter', label: str(raw.label, 60) }; break
    case 'webring': b = { id, type: 'webring' }; break
    case 'divider': b = { id, type: 'divider', style: DIVIDERS.includes(raw.style as DividerStyle) ? (raw.style as DividerStyle) : 'line' }; break
    case 'construction': b = { id, type: 'construction', message: str(raw.message, 80) }; break
    case 'stamps': b = { id, type: 'stamps', stamps: (Array.isArray(raw.stamps) ? raw.stamps : []).filter((s): s is string => typeof s === 'string').slice(0, 40).map((s) => s.slice(0, 30)) }; break
    case 'columns': b = { id, type: 'columns', side: raw.side === 'right' ? 'right' : 'left', url: url(raw.url), alt: str(raw.alt, 200), body: str(raw.body, 1500) }; break
  }
  return b ? ({ ...b, ...extra } as Block) : null
}

export function sanitizeBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, MAX_BLOCKS).map(sanitizeBlock).filter((b): b is Block => b !== null)
}

export function sanitizeTheme(raw: unknown, fallback: Theme): Theme {
  if (!isRec(raw)) return fallback
  const custom = typeof raw.customAccent === 'string' ? normalizeHex(raw.customAccent) : null
  const accent = typeof raw.accent === 'number' && [0, 1, 2].includes(raw.accent) ? raw.accent : fallback.accent
  return {
    pattern: PATTERNS.includes(raw.pattern as Pattern) ? (raw.pattern as Pattern) : fallback.pattern,
    fontPair: FONTS.includes(raw.fontPair as FontPair) ? (raw.fontPair as FontPair) : fallback.fontPair,
    accent,
    ...(custom ? { customAccent: custom } : {}),
  }
}

export const TEMPLATE_FORMAT = 'homestead-template'

/** The shareable file: theme and blocks only. No address, owner token or guestbook. */
export function exportTemplate(title: string, theme: Theme, blocks: Block[]): string {
  return JSON.stringify({ format: TEMPLATE_FORMAT, version: 1, title, theme, blocks }, null, 2)
}

export type ParsedTemplate = { ok: true; title: string; theme: Theme; blocks: Block[] } | { ok: false; error: string }

export function parseTemplate(text: string, fallbackTheme: Theme): ParsedTemplate {
  if (text.length > 600_000) return { ok: false, error: 'That file is too large to be a Homestead template.' }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { ok: false, error: 'That file is not valid JSON.' } }
  if (!isRec(raw) || raw.format !== TEMPLATE_FORMAT) return { ok: false, error: 'That file is not a Homestead template.' }
  if (raw.version !== 1) return { ok: false, error: 'That template was made by a newer version of Homestead.' }
  const blocks = sanitizeBlocks(raw.blocks)
  if (blocks.length === 0) return { ok: false, error: 'That template has no blocks we can use.' }
  return { ok: true, title: str(raw.title, 80), theme: sanitizeTheme(raw.theme, fallbackTheme), blocks }
}
