export const AUTHOR_MAX = 50
export const MESSAGE_MAX = 500
export const COOLDOWN_MS = 30_000

/** Strip well-formed tags and control characters. A lone `<` or an entity like `&amp;` is kept as typed; every render path escapes. */
export function toPlainText(input: string): string {
  return input
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
}

// Spam rules. supabase/migrations/20250103000001_guestbook_rate_limit.sql repeats the same four rules in SQL; keep both in sync.
export const MAX_LINKS = 2
const LINK_RE = /(?:https?:\/\/|www\.)\S+/gi
const CHAR_RUN_RE = /(.)\1{11,}/s
const WORD_REPEAT_RE = /\b(\w+)(?:\s+\1\b){3,}/i

/** Returns a reason when the message looks like spam, otherwise null. */
export function spamReason(message: string): string | null {
  const links = message.match(LINK_RE) ?? []
  if (links.length > MAX_LINKS) return 'Too many links. Guestbooks allow up to two.'
  const linkChars = links.reduce((n, l) => n + l.length, 0)
  const textChars = message.replace(/\s/g, '').length
  if (links.length > 0 && linkChars * 2 > textChars) return 'That is mostly a link. Say something personal alongside it.'
  if (CHAR_RUN_RE.test(message)) return 'That has a long run of the same character. Try regular words.'
  if (WORD_REPEAT_RE.test(message)) return 'The same word repeated over and over looks like spam. Try a sentence.'
  return null
}

export type EntryCheck =
  | { ok: true; author: string; message: string }
  | { ok: false; field: 'author' | 'message'; error: string }

export function checkEntry(authorRaw: string, messageRaw: string): EntryCheck {
  const author = toPlainText(authorRaw).replace(/\s+/g, ' ')
  const message = toPlainText(messageRaw)
  if (!author) return { ok: false, field: 'author', error: 'Tell us your name so the owner knows who stopped by.' }
  if (author.length > AUTHOR_MAX) return { ok: false, field: 'author', error: `Names can be up to ${AUTHOR_MAX} characters.` }
  if (!message) return { ok: false, field: 'message', error: 'Write a short message before signing.' }
  if (message.length > MESSAGE_MAX) return { ok: false, field: 'message', error: `Messages can be up to ${MESSAGE_MAX} characters (yours is ${message.length}).` }
  const spam = spamReason(message)
  if (spam) return { ok: false, field: 'message', error: spam }
  return { ok: true, author, message }
}

export function friendlyTime(iso: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime())
  const s = Math.floor(diff / 1000)
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return m <= 1 ? 'a minute ago' : `${m} minutes ago`
  const h = Math.round(m / 60)
  if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`
  const d = Math.round(h / 24)
  if (d < 30) return d === 1 ? 'yesterday' : `${d} days ago`
  return new Date(iso).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })
}
