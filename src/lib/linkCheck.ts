// Link checker for link lists. It can only inspect the addresses themselves.
// It cannot ask the other site whether the page is up: browsers block that without the other site's consent (CORS)
// and this site's Content Security Policy only allows connections to itself and Supabase. See BLOCKERS.md.
import type { LinkItem } from '../types'
import { safeUrl } from './safeUrl'

export type LinkIssueKind = 'missing-address' | 'bad-address' | 'insecure' | 'duplicate' | 'missing-label' | 'ok'
export interface LinkResult { index: number; kind: LinkIssueKind; message: string }

export function checkLinks(links: LinkItem[]): LinkResult[] {
  const seen = new Map<string, number>()
  return links.map((l, index) => {
    const n = index + 1
    if (!l.url.trim()) return { index, kind: 'missing-address', message: `Link ${n} has no web address.` }
    const href = safeUrl(l.url)
    if (!href) return { index, kind: 'bad-address', message: `Link ${n} is not a full web address. Start it with https://` }
    const key = href.replace(/\/$/, '').toLowerCase()
    const first = seen.get(key)
    if (first !== undefined) return { index, kind: 'duplicate', message: `Link ${n} repeats link ${first + 1}.` }
    seen.set(key, n)
    if (href.startsWith('http:')) return { index, kind: 'insecure', message: `Link ${n} uses http. Some browsers warn visitors, so https is better if the site supports it.` }
    if (!l.label.trim()) return { index, kind: 'missing-label', message: `Link ${n} has no label, so visitors will see the raw address.` }
    return { index, kind: 'ok', message: `Link ${n} looks well formed.` }
  })
}
