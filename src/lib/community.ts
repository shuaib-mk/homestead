import type { Block, GuestbookEntry, Homestead, PageStats } from '../types'
import { spamReason, toPlainText } from './guestbook'

/** Stamp ids, in the same order as STAMPS in components/blocks/stamps.ts. The SQL function hs_valid_stamp() repeats this list. */
export const STAMP_IDS = ['house', 'star', 'heart', 'floppy', 'bolt', 'music', 'skull', 'leaf', 'sun', 'flame', 'moon', 'coffee'] as const
export const isStampId = (s: string): boolean => (STAMP_IDS as readonly string[]).includes(s)

export const STAMPER_MAX = 30
export const BULLETIN_MAX = 140
export const REPLY_MAX = 500

export type Checked = { ok: true; value: string } | { ok: false; error: string }

/** Passport name: plain text, 1 to 30 chars, no links. Mirrors stamp_page() in the community migration. */
export function checkStamperName(raw: string): Checked {
  const name = toPlainText(raw).replace(/\s+/g, ' ')
  if (!name) return { ok: false, error: 'Write your name so the owner knows who stopped by.' }
  if (name.length > STAMPER_MAX) return { ok: false, error: `Names can be up to ${STAMPER_MAX} characters.` }
  if (/(?:https?:\/\/|www\.)/i.test(name) || spamReason(name)) return { ok: false, error: 'Use a plain name, without links.' }
  return { ok: true, value: name }
}

/** Bulletin note: plain text up to 140 chars. An empty note is valid and clears the board. */
export function checkBulletin(raw: string): Checked {
  const note = toPlainText(raw).replace(/\s+/g, ' ')
  if (note.length > BULLETIN_MAX) return { ok: false, error: `Notes can be up to ${BULLETIN_MAX} characters (yours is ${note.length}).` }
  const spam = note ? spamReason(note) : null
  if (spam) return { ok: false, error: spam }
  return { ok: true, value: note }
}

export function checkReply(raw: string): Checked {
  const reply = toPlainText(raw)
  if (reply.length > REPLY_MAX) return { ok: false, error: `Replies can be up to ${REPLY_MAX} characters (yours is ${reply.length}).` }
  return { ok: true, value: reply }
}

/** Pinned entries first, then newest first. Stable for equal times. */
export function orderEntries(list: GuestbookEntry[]): GuestbookEntry[] {
  return list.slice().sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt.localeCompare(a.createdAt))
}

/** What visitors see: hidden entries removed. */
export const visibleEntries = (list: GuestbookEntry[]): GuestbookEntry[] => list.filter((e) => !e.hidden)

export const unseenCount = (list: GuestbookEntry[]): number => list.filter((e) => !e.seen && !e.hidden).length

// ---------------------------------------------------------------- Explore: leaderboards and Cool Sites

export type BoardKind = 'newest' | 'visited' | 'signed'

export interface Ranked { homestead: Homestead; value: number }

const none: PageStats = { views: 0, entries: 0, stamps: 0 }

/** Top `n` published pages for a board. Ties break by newest, then name, so the order is stable. */
export function leaderboard(all: Homestead[], stats: Record<string, PageStats>, kind: BoardKind, n = 5): Ranked[] {
  const value = (h: Homestead): number =>
    kind === 'newest' ? new Date(h.createdAt).getTime() : kind === 'visited' ? (stats[h.id] ?? none).views : (stats[h.id] ?? none).entries
  return all.filter((h) => h.published)
    .map((homestead) => ({ homestead, value: value(homestead) }))
    .sort((a, b) => b.value - a.value || b.homestead.createdAt.localeCompare(a.homestead.createdAt) || a.homestead.name.localeCompare(b.homestead.name))
    .slice(0, n)
}

/** ISO-ish week number key (year * 100 + week), stable across a Monday-to-Sunday week in UTC. */
export function weekKey(now: Date): number {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return d.getUTCFullYear() * 100 + week
}

function hash32(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

/**
 * Cool Sites of the Week: up to `n` published pages. A page is eligible once it has any activity (a view, entry or stamp)
 * or when fewer than `n` pages qualify. Within the pool the pick rotates every week, deterministic for a given week.
 */
export function coolSites(all: Homestead[], stats: Record<string, PageStats>, now: Date, n = 3): Homestead[] {
  const live = all.filter((h) => h.published)
  const active = live.filter((h) => { const s = stats[h.id]; return s && (s.views + s.entries + s.stamps) > 0 })
  const pool = active.length >= n ? active : live
  const wk = weekKey(now)
  return pool.slice()
    .sort((a, b) => hash32(`${wk}:${a.id}`) - hash32(`${wk}:${b.id}`) || a.id.localeCompare(b.id))
    .slice(0, n)
}

// ---------------------------------------------------------------- neighbours and mutual linking

const addrOf = (h: Pick<Homestead, 'neighbourhood' | 'name'>) => `/${h.neighbourhood}/${h.name}`

/** Every URL a page links to from its link-bearing blocks. */
export function outgoingUrls(blocks: Block[]): string[] {
  const urls: string[] = []
  for (const b of blocks) {
    if (b.type === 'linklist') urls.push(...b.links.map((l) => l.url))
    else if (b.type === 'bookmarks') urls.push(...b.items.map((l) => l.url))
    else if (b.type === 'top8') urls.push(...b.friends.map((l) => l.url))
    else if (b.type === 'buttons') urls.push(...b.buttons.map((l) => l.url))
    else if (b.type === 'linkcard') urls.push(b.url)
  }
  return urls
}

/** True when `from` links to the address of `to` (relative or absolute URL, any trailing slash, query or hash). */
export function linksTo(from: Homestead, to: Pick<Homestead, 'neighbourhood' | 'name'>): boolean {
  const want = addrOf(to)
  return outgoingUrls(from.blocks).some((u) => {
    const path = u.trim().replace(/^https?:\/\/[^/]+/i, '').split(/[?#]/)[0].replace(/\/+$/, '')
    return path.toLowerCase() === want
  })
}

export interface Neighbour { homestead: Homestead; linksToYou: boolean; youLinkTo: boolean; mutual: boolean }

/** Other published pages in the same neighbourhood, with link direction. Mutual and one-way inbound links come first. */
export function neighbours(all: Homestead[], me: Homestead): Neighbour[] {
  return all
    .filter((h) => h.published && h.id !== me.id && h.neighbourhood === me.neighbourhood)
    .map((h) => {
      const linksToYou = linksTo(h, me)
      const youLinkTo = linksTo(me, h)
      return { homestead: h, linksToYou, youLinkTo, mutual: linksToYou && youLinkTo }
    })
    .sort((a, b) => Number(b.mutual) - Number(a.mutual) || Number(b.linksToYou) - Number(a.linksToYou)
      || a.homestead.createdAt.localeCompare(b.homestead.createdAt) || a.homestead.name.localeCompare(b.homestead.name))
}

/** A random neighbour for a postcard, never the sender. Null when there is nobody else in the neighbourhood. */
export function pickPostcardTarget(all: Homestead[], me: Homestead | null, rng: () => number = Math.random): Homestead | null {
  const pool = all.filter((h) => h.published && (!me || (h.id !== me.id && h.neighbourhood === me.neighbourhood)))
  if (pool.length === 0) return null
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

export const POSTCARD_PREFIX = 'Postcard: '
/** Postcards are ordinary guestbook entries with a fixed prefix, so the server's spam check and rate limit apply unchanged. */
export const postcardMessage = (text: string): string => `${POSTCARD_PREFIX}${text}`
export const isPostcard = (e: Pick<GuestbookEntry, 'message'>): boolean => e.message.startsWith(POSTCARD_PREFIX)

/** Per-browser memory of reactions already sent, to stop accidental repeats. Not a security control (the server rate limit is). */
export function reactionKey(entryId: string, stamp: string): string { return `${entryId}:${stamp}` }
