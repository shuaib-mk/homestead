// Pure helpers for the v2 blocks. No DOM here, so they run in tests, the page and the export alike.
import { safeUrl } from './safeUrl'
import { parseJsonOr } from './safeJson'

const DAY = 86_400_000

/** Local calendar date as YYYY-MM-DD. */
export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Whole days since the epoch for a local calendar date, so DST never shifts the count. */
function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY)
}

export function isYmd(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Picks one quote per calendar day, cycling through the owner's list. Empty lines are ignored. */
export function quoteOfDay(quotes: string[], now: Date): string | null {
  const list = quotes.map((q) => q.trim()).filter(Boolean)
  if (list.length === 0) return null
  return list[((dayNumber(now) % list.length) + list.length) % list.length]
}

/** Days from `now` to the target date (negative once it has passed), or null if the date is not valid. */
export function daysUntil(date: string, now: Date): number | null {
  if (!isYmd(date)) return null
  const [y, m, d] = date.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY) - dayNumber(now)
}

export function countdownText(date: string, now: Date): string {
  const n = daysUntil(date, now)
  if (n === null) return 'Pick a date'
  if (n === 0) return 'Today!'
  const abs = Math.abs(n)
  const unit = abs === 1 ? 'day' : 'days'
  return n > 0 ? `${n} ${unit} to go` : `${abs} ${unit} ago`
}

export type CardService = 'youtube' | 'spotify'
const YT = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'])
const SP = new Set(['open.spotify.com'])

/** Accepts only https YouTube and Spotify addresses that pass safeUrl. Link cards never embed anything. */
export function linkCardInfo(raw: string): { service: CardService; href: string; host: string } | null {
  const href = safeUrl(raw)
  if (!href) return null
  let u: URL
  try { u = new URL(href) } catch { return null }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.toLowerCase()
  if (YT.has(host)) return { service: 'youtube', href, host }
  if (SP.has(host)) return { service: 'spotify', href, host }
  return null
}

const HOODS = ['siliconvalley', 'heartland', 'soho', 'sunsetstrip', 'enchantedforest', 'motorcity']

/** Friends can be a full https address or a Homestead address like "soho/sam" or "/soho/sam". */
export function friendHref(raw: string, origin: string): string | null {
  const v = raw.trim()
  const m = /^\/?([a-z]+)\/([a-z0-9-]{1,40})\/?$/i.exec(v)
  if (m && HOODS.includes(m[1].toLowerCase())) return `${origin}/${m[1].toLowerCase()}/${m[2].toLowerCase()}`
  return safeUrl(v)
}

export const POLL_MIN = 2
export const POLL_MAX = 5

export interface PollState { voted: number | null; counts: number[] }

export function emptyPoll(n: number): PollState { return { voted: null, counts: Array(n).fill(0) } }

/** Reads a stored poll defensively; anything odd becomes an empty poll. */
export function parsePoll(raw: string | null, n: number): PollState {
  if (!raw) return emptyPoll(n)
  try {
    const v = parseJsonOr<Partial<PollState>>(raw, {})
    const counts = Array.from({ length: n }, (_, i) => (Number.isInteger(v.counts?.[i]) && (v.counts![i] as number) >= 0 ? (v.counts![i] as number) : 0))
    const voted = Number.isInteger(v.voted) && (v.voted as number) >= 0 && (v.voted as number) < n ? (v.voted as number) : null
    return { voted, counts }
  } catch { return emptyPoll(n) }
}

/** Records one vote. A browser that already voted cannot vote again. */
export function castVote(state: PollState, option: number): PollState {
  if (state.voted !== null || option < 0 || option >= state.counts.length) return state
  return { voted: option, counts: state.counts.map((c, i) => (i === option ? c + 1 : c)) }
}

export function percent(counts: number[], i: number): number {
  const total = counts.reduce((a, b) => a + b, 0)
  return total === 0 ? 0 : Math.round((counts[i] / total) * 100)
}
