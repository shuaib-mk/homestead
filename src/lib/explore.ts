// Explore page search, neighbourhood filter and sort. Pure functions so the URL, the list and the tests agree.
import { getNeighbourhood } from '../data/neighbourhoods'
import type { Homestead, NeighbourhoodSlug, PageStats } from '../types'

export type ExploreSort = 'newest' | 'visited' | 'signed'
export const SORTS: { id: ExploreSort; label: string }[] = [
  { id: 'newest', label: 'Newest' },
  { id: 'visited', label: 'Most visited' },
  { id: 'signed', label: 'Most signed' },
]
export const SEARCH_MAX = 60

export interface ExploreQuery { hood: NeighbourhoodSlug | null; q: string; sort: ExploreSort }

/** Reads ?hood=, ?q= and ?sort= . Unknown or hand-edited values fall back to the defaults instead of throwing. */
export function parseExplore(params: URLSearchParams): ExploreQuery {
  const hood = getNeighbourhood(params.get('hood') ?? '')?.slug ?? null
  const q = (params.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, SEARCH_MAX)
  const s = params.get('sort')
  const sort = SORTS.find((x) => x.id === s)?.id ?? 'newest'
  return { hood, q, sort }
}

/** Only non-default values go in the URL, so the plain Explore page keeps a clean address. */
export function exploreParams(x: ExploreQuery): URLSearchParams {
  const p = new URLSearchParams()
  if (x.hood) p.set('hood', x.hood)
  if (x.q.trim()) p.set('q', x.q.trim())
  if (x.sort !== 'newest') p.set('sort', x.sort)
  return p
}

/** Every word typed must appear in the title or the page name (case blind). */
export function filterHomesteads(all: Homestead[], x: Pick<ExploreQuery, 'hood' | 'q'>): Homestead[] {
  const words = x.q.toLowerCase().split(/\s+/).filter(Boolean)
  return all.filter((h) => {
    if (x.hood && h.neighbourhood !== x.hood) return false
    const hay = `${h.title} ${h.name}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

const none: PageStats = { views: 0, entries: 0, stamps: 0 }

/** Sorted copy. Ties fall back to newest, then name, so the order never jitters. */
export function sortHomesteads(all: Homestead[], stats: Record<string, PageStats>, sort: ExploreSort): Homestead[] {
  const score = (h: Homestead) => (sort === 'visited' ? (stats[h.id] ?? none).views : sort === 'signed' ? (stats[h.id] ?? none).entries : 0)
  return all.slice().sort((a, b) => score(b) - score(a) || b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name))
}

/** Plain-words explanation of what is on screen, used for the status line and the empty state. */
export function describeResult(count: number, x: ExploreQuery): string {
  const where = x.hood ? ` in ${getNeighbourhood(x.hood)!.name}` : ''
  const what = x.q ? ` matching "${x.q}"` : ''
  return `${count} ${count === 1 ? 'page' : 'pages'}${where}${what}`
}
