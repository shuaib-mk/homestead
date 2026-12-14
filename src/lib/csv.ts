import type { GuestbookEntry } from '../types'

/** One CSV cell. Quotes when needed, and defuses spreadsheet formulas (a cell starting with = + - @ tab or CR). */
export function csvCell(v: string | number | boolean | undefined): string {
  let s = v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** The owner's guestbook archive, oldest first. Includes hidden entries and moderation flags. */
export function guestbookCsv(entries: GuestbookEntry[]): string {
  const head = ['signed_at', 'name', 'message', 'owner_reply', 'replied_at', 'pinned', 'hidden', 'seen']
  const rows = entries.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((e) => [
    e.createdAt, e.author, e.message, e.reply ?? '', e.repliedAt ?? '', !!e.pinned, !!e.hidden, !!e.seen,
  ].map(csvCell).join(','))
  // BOM so spreadsheet apps read UTF-8 names correctly; CRLF line ends per RFC 4180.
  return '\ufeff' + [head.join(','), ...rows].join('\r\n') + '\r\n'
}
