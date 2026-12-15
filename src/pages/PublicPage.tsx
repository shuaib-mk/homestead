import { Check, ChevronRight, Copy, FileText, Pencil, Share2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import HomesteadView from '../components/blocks/HomesteadView'
import { getNeighbourhood } from '../data/neighbourhoods'
import { repo } from '../lib/repo'
import { useMeta } from '../lib/useMeta'
import { useJsonLd } from '../lib/useJsonLd'
import { pageJsonLd } from '../lib/jsonLd'
import type { Homestead } from '../types'
import NotFound from './NotFound'

// React StrictMode mounts effects twice in dev; share one increment per page load.
const recent = new Map<string, { at: number; p: Promise<number> }>()
function countView(id: string): Promise<number> {
  const hit = recent.get(id)
  if (hit && Date.now() - hit.at < 1500) return hit.p
  const p = repo.incrementViews(id)
  recent.set(id, { at: Date.now(), p })
  return p
}

// Community sections load after the page itself, keeping the entry bundle inside its budget.
const CommunityExtras = lazy(() => import('../components/blocks/CommunityExtras'))

function ShareButton({ title }: { title: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  async function share() {
    const url = window.location.href
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
      else throw new Error('no clipboard')
      setState('copied')
    } catch {
      // Clipboard needs https and a user gesture. Say so plainly instead of failing silently.
      setState('failed')
    }
    setTimeout(() => setState('idle'), 2500)
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" className="btn btn-paper" onClick={share} aria-label={`Copy link to ${title}`}>
        {state === 'copied' ? <Check aria-hidden size={16} /> : <Share2 aria-hidden size={16} />} Copy link
      </button>
      <span role="status" className="text-sm font-medium">{state === 'copied' ? 'Link copied' : state === 'failed' ? 'Copy the address from your browser bar' : ''}</span>
    </span>
  )
}

export default function PublicPage() {
  const { neighbourhood = '', name = '' } = useParams()
  const [state, setState] = useState<'loading' | 'missing' | Homestead>('loading')
  const [views, setViews] = useState<number | null>(null)
  const hood = getNeighbourhood(neighbourhood)
  const page = typeof state === 'object' ? state : null

  useMeta(
    page && hood ? `${page.title} · ${hood.name} · Homestead` : state === 'missing' ? 'Not built yet · Homestead' : 'Loading · Homestead',
    page && hood ? `${page.title}, a homestead at /${hood.slug}/${page.name} in ${hood.name}. Sign the guestbook and wander the webring.` : 'This homestead has not been built yet.',
  )

  useJsonLd(page && hood ? pageJsonLd(page, hood, window.location.origin) : null)

  useEffect(() => {
    let live = true
    setState('loading'); setViews(null)
    if (!hood) { setState('missing'); return }
    repo.getHomestead(neighbourhood, name).then(async (h) => {
      if (!live) return
      if (!h || !h.published) { setState('missing'); return }
      setState(h)
      const n = await countView(h.id).catch(() => repo.getViews(h.id))
      if (live) setViews(n)
    }).catch(() => live && setState('missing'))
    return () => { live = false }
  }, [neighbourhood, name, hood])

  if (state === 'loading') {
    return (
      <div className="mx-auto grid max-w-2xl gap-4 px-4 py-10" role="status" aria-label="Loading page">
        <div className="skeleton mx-auto h-20 w-64 max-w-full" /><div className="skeleton h-40" /><div className="skeleton h-24" /><div className="skeleton h-32" />
      </div>
    )
  }
  if (state === 'missing' || !hood) return <NotFound address={`/${neighbourhood}/${name}`} />
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-3 border-b-4 border-ink bg-white px-4 py-2 text-center print:hidden">
        <nav aria-label="Breadcrumb" className="t-label flex items-center gap-1">
          <Link to="/explore" className="hs-crumb">Explore</Link><ChevronRight aria-hidden size={14} />
          <Link to={`/explore?hood=${hood.slug}`} className="hs-crumb">{hood.name}</Link><ChevronRight aria-hidden size={14} />
          <span aria-current="page" className="break-all">{state.name}</span>
        </nav>
        {repo.isOwner(state.id) && (
          <Link to={`/build/${state.neighbourhood}/${state.name}`} className="btn btn-paper"><Pencil aria-hidden size={16} /> Back to the builder</Link>
        )}
        <ShareButton title={state.title} />
        {!repo.isOwner(state.id) && <Link to={`/new?copy=${state.neighbourhood}/${state.name}`} className="btn btn-paper"><Copy aria-hidden size={16} /> Make a copy</Link>}
        <Link to={`/${state.neighbourhood}/${state.name}/text`} className="btn btn-paper"><FileText aria-hidden size={16} /> Text only</Link>
      </div>
      <HomesteadView homestead={state} hood={hood} views={views} live extras={<Suspense fallback={<div className="skeleton h-24" role="status" aria-label="Loading community" />}><CommunityExtras homestead={state} hoodName={hood.name} /></Suspense>} />
    </>
  )
}
