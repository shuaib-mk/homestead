// Full-page backup: the JSON file in the export zip, also embedded in the saved HTML copy so either file can be
// imported back into the builder. It never contains the edit key.
import type { Block, GuestbookEntry, Homestead, NeighbourhoodSlug, Theme } from '../types'
import { sanitizeBlocks, sanitizeTheme, parseTemplate, pageTooBig, TEMPLATE_FORMAT } from './blockSchema'
import { scriptJson } from './jsonLd'
import { safeJsonParse } from './safeJson'
import { unzip } from './zip'

export const BACKUP_FORMAT = 'homestead-backup'
export const BACKUP_SCRIPT_ID = 'homestead-backup'
/** Big enough for a page at its 450k-character limit plus a long guestbook, small enough to refuse junk early. */
export const IMPORT_MAX_BYTES = 8 * 1024 * 1024

export interface BackupEntry { author: string; message: string; createdAt: string; reply?: string }
export interface Backup {
  format: typeof BACKUP_FORMAT
  version: 1
  exportedAt: string
  site: string
  address: { neighbourhood: NeighbourhoodSlug; name: string }
  title: string
  theme: Theme
  blocks: Block[]
  /** Public guestbook entries at export time (hidden ones left out). Kept for the owner's records; not re-imported. */
  guestbook: BackupEntry[]
}

export function makeBackup(h: Homestead, entries: GuestbookEntry[], site: string, now = new Date()): Backup {
  return {
    format: BACKUP_FORMAT, version: 1, exportedAt: now.toISOString(), site,
    address: { neighbourhood: h.neighbourhood, name: h.name },
    title: h.title, theme: h.theme, blocks: h.blocks,
    guestbook: entries.filter((e) => !e.hidden).map((e) => ({ author: e.author, message: e.message, createdAt: e.createdAt, ...(e.reply ? { reply: e.reply } : {}) })),
  }
}

/** A data block (never executed) holding the backup inside the saved HTML copy. */
export function backupScript(b: Backup): string {
  return `<script type="application/json" id="${BACKUP_SCRIPT_ID}">${scriptJson(b)}</script>`
}

export type Imported =
  | { ok: true; from: 'backup' | 'template' | 'html' | 'zip'; title: string; theme: Theme; blocks: Block[]; address?: Backup['address']; entries: number }
  | { ok: false; error: string }

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Clean blocks, keeping the original ids where they are safe and unique so a round trip is exact. */
function cleanBlocks(raw: unknown): Block[] {
  const clean = sanitizeBlocks(raw)
  if (!Array.isArray(raw)) return clean
  const seen = new Set<string>()
  const rawIds = raw.filter(isRec).map((r) => r.id)
  return clean.map((b, i) => {
    const id = rawIds[i]
    if (typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) && !seen.has(id)) { seen.add(id); return { ...b, id } }
    return b
  })
}

function fromBackupObject(raw: unknown, fallbackTheme: Theme, from: 'backup' | 'html' | 'zip'): Imported {
  if (!isRec(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, error: 'That file is not a Homestead backup.' }
  if (raw.version !== 1) return { ok: false, error: 'That backup was made by a newer version of Homestead.' }
  const blocks = cleanBlocks(raw.blocks)
  if (blocks.length === 0) return { ok: false, error: 'That backup has no blocks we can use.' }
  if (pageTooBig(blocks)) return { ok: false, error: 'That backup is bigger than a page can be, so it was not imported.' }
  const addr = isRec(raw.address) && typeof raw.address.neighbourhood === 'string' && typeof raw.address.name === 'string'
    ? { neighbourhood: raw.address.neighbourhood as NeighbourhoodSlug, name: raw.address.name.slice(0, 24) } : undefined
  return {
    ok: true, from, blocks, address: addr,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 80) : '',
    theme: sanitizeTheme(raw.theme, fallbackTheme),
    entries: Array.isArray(raw.guestbook) ? raw.guestbook.length : 0,
  }
}

function parseJson(text: string, fallbackTheme: Theme, from: 'backup' | 'html' | 'zip'): Imported {
  const parsed = safeJsonParse(text, { maxLength: IMPORT_MAX_BYTES })
  if (!parsed.ok) return parsed
  const raw = parsed.value
  if (isRec(raw) && raw.format === TEMPLATE_FORMAT) {
    const t = parseTemplate(text, fallbackTheme)
    return t.ok ? { ok: true, from: 'template', title: t.title, theme: t.theme, blocks: t.blocks, entries: 0 } : t
  }
  return fromBackupObject(raw, fallbackTheme, from)
}

/** Text import: a backup or template JSON file, or a saved HTML copy with the backup inside. */
export function parseImportText(text: string, fallbackTheme: Theme): Imported {
  if (text.length > IMPORT_MAX_BYTES) return { ok: false, error: 'That file is too large to be a Homestead export.' }
  const t = text.replace(/^\ufeff/, '').trimStart()
  if (t.startsWith('{')) return parseJson(t, fallbackTheme, 'backup')
  if (/^<(!doctype|html)/i.test(t)) {
    const m = new RegExp(`<script type="application/json" id="${BACKUP_SCRIPT_ID}">([\\s\\S]*?)</script>`).exec(t)
    if (!m) return { ok: false, error: 'That saved copy has no backup inside it (it was made before backups were added). Import its JSON file instead.' }
    return parseJson(m[1], fallbackTheme, 'html')
  }
  return { ok: false, error: 'Choose a .zip, .html or .json file exported from Homestead.' }
}

/** Any import file as bytes: a zip from "Download backup zip", or one of the text formats. */
export function parseImportBytes(bytes: Uint8Array, fallbackTheme: Theme): Imported {
  if (bytes.length > IMPORT_MAX_BYTES) return { ok: false, error: 'That file is too large to be a Homestead export.' }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const z = unzip(bytes)
    if (!z.ok) return z
    const json = z.files.get('homestead.json')
    if (json) return parseJson(new TextDecoder().decode(json), fallbackTheme, 'zip')
    const html = z.files.get('index.html')
    if (html) return parseImportText(new TextDecoder().decode(html), fallbackTheme)
    return { ok: false, error: 'That zip has no homestead.json or index.html inside.' }
  }
  return parseImportText(new TextDecoder().decode(bytes), fallbackTheme)
}

export function zipReadme(h: Homestead, site: string, now = new Date()): string {
  const live = `${site}/${h.neighbourhood}/${h.name}`
  return [
    `Homestead export of ${live}`,
    `Made ${now.toISOString().slice(0, 10)}.`,
    '',
    'index.html      The page as one file. Open it in any browser, no internet needed (see notes at its foot',
    '                for any pictures that still come from other websites).',
    'homestead.json  Backup of the title, theme, blocks and public guestbook entries.',
    '',
    'To bring the page back: open the builder, go to Theme, "Export and backup", choose "Import from an export"',
    'and pick this zip, index.html or homestead.json. Guestbook entries stay in the file; they are not re-imported.',
    '',
    'This archive does not contain your edit key. Keep the key file separately.',
    '',
  ].join('\r\n')
}
