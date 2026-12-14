import { useEffect, useState } from 'react'
import { getNeighbourhood } from '../data/neighbourhoods'
import type { GuestbookEntry, Homestead, Neighbourhood } from '../types'
import { orderEntries, visibleEntries } from './community'
import { repo } from './repo'

export type PageLoad =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; page: Homestead; hood: Neighbourhood; entries: GuestbookEntry[]; views: number }

/** A published page plus its public guestbook and visitor count, for the read-only views. Does not count a visit. */
export function usePublishedPage(neighbourhood: string, name: string): PageLoad {
  const [state, setState] = useState<PageLoad>({ kind: 'loading' })
  useEffect(() => {
    let live = true
    const hood = getNeighbourhood(neighbourhood)
    setState({ kind: 'loading' })
    if (!hood) { setState({ kind: 'missing' }); return }
    repo.getHomestead(neighbourhood, name).then(async (h) => {
      if (!live) return
      if (!h || !h.published) { setState({ kind: 'missing' }); return }
      const [entries, views] = await Promise.all([repo.listGuestbook(h.id).catch(() => []), repo.getViews(h.id).catch(() => 0)])
      if (live) setState({ kind: 'ready', page: h, hood, entries: orderEntries(visibleEntries(entries)), views })
    }).catch(() => live && setState({ kind: 'missing' }))
    return () => { live = false }
  }, [neighbourhood, name])
  return state
}
