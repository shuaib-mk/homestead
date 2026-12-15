import { ArrowRight, Car, Search, Shuffle, Trophy, Sparkles, X } from 'lucide-react'
import { Mailbox, Skyline } from '../components/art'
import { motionReduced } from '../lib/prefs'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { NEIGHBOURHOODS, getNeighbourhood } from '../data/neighbourhoods'
import { coolSites, leaderboard, type BoardKind } from '../lib/community'
import { friendlyTime } from '../lib/guestbook'
import { describeResult, exploreParams, filterHomesteads, parseExplore, SEARCH_MAX, SORTS, sortHomesteads, type ExploreQuery, type ExploreSort } from '../lib/explore'
import { FONT_PAIRS, patternStyle, readableOn } from '../lib/theme'
import { normalizeHex } from '../lib/contrast'
import { repo } from '../lib/repo'
import { useMeta } from '../lib/useMeta'
import type { Homestead, PageStats } from '../types'

const BOARDS: { kind: BoardKind; title: string; unit: (n: number) => string }[] = [
  { kind: 'visited', title: 'Most visited', unit: (n) => `${n.toLocaleString('en')} ${n === 1 ? 'visit' : 'visits'}` },
  { kind: 'signed', title: 'Most signed', unit: (n) => `${n} ${n === 1 ? 'signature' : 'signatures'}` },
]

const RANK_BG = ['bg-sun', 'bg-white', 'bg-brick-tint']

function Highlights({ all, stats }: { all: Homestead[]; stats: Record<string, PageStats> }) {
  const cool = coolSites(all, stats, new Date())
  return (
    <div className="mt-12 grid grid-cols-1 gap-12">
      <section aria-labelledby="cool-h">
        <h2 id="cool-h" className="t-h2 inline-flex items-center gap-2 uppercase"><Sparkles aria-hidden size={26} /> Cool sites of the week</h2>
        <ul className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
          {cool.map((h) => {
            const n = getNeighbourhood(h.neighbourhood)!
            return (
              <li key={h.id}>
                <Link to={`/${h.neighbourhood}/${h.name}`} className={`card-lg hood-${n.slug} group flex h-full min-h-11 flex-col overflow-hidden lift no-underline`}>
                  <Skyline hood={n.slug} className="block aspect-[3/1] w-full border-b-[3px] border-ink" style={{ background: n.palette[4] }} />
                  <span className="flex flex-1 flex-col gap-2 p-5">
                    <span className="chip self-start" style={{ background: n.palette[2], color: readableOn(n.palette[2]) }}>{n.name}</span>
                    <span className="t-h3 normal-case">{h.title}</span>
                    <span className="mt-auto flex items-center justify-between gap-2 pt-2 font-display text-xs uppercase"><span className="min-w-0 [overflow-wrap:anywhere]">/{h.neighbourhood}/{h.name}</span><ArrowRight aria-hidden size={18} className="shrink-0 transition-transform group-hover:translate-x-1" /></span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
      <section aria-labelledby="boards-h">
        <h2 id="boards-h" className="t-h2 inline-flex items-center gap-2 uppercase"><Trophy aria-hidden size={26} /> Leaderboards</h2>
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
          {BOARDS.map((b) => (
            <div key={b.kind} className="card-lg p-4">
              <h3 className="t-h3 mb-3 uppercase">{b.title}</h3>
              <ol className="grid grid-cols-1 gap-2">
                {leaderboard(all, stats, b.kind, 5).map((r, i) => (
                  <li key={r.homestead.id}>
                    <Link to={`/${r.homestead.neighbourhood}/${r.homestead.name}`} title={r.homestead.title}
                      className={`flex min-h-11 items-center gap-3 rounded-chunk border-2 border-ink px-2 py-1 no-underline transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 ${i === 0 ? 'bg-sun-tint' : 'bg-white'}`}>
                      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-sm ${RANK_BG[i] ?? 'bg-white'}`}><span className="sr-only">Rank </span>{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block font-bold underline [overflow-wrap:anywhere]">{r.homestead.title}</span>
                        <span className="block truncate text-sm text-neutral-700">{b.unit(r.value)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function Explore() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const query = useMemo(() => parseExplore(params), [params])
  const active = query.hood ? getNeighbourhood(query.hood)! : null
  const [text, setText] = useState(query.q)
  const go = (next: Partial<ExploreQuery>, replace = false) => setParams(exploreParams({ ...query, ...next }), { replace })
  const [all, setAll] = useState<Homestead[] | null>(null)
  const [stats, setStats] = useState<Record<string, PageStats> | null>(null)
  const [travelTo, setTravelTo] = useState<Homestead | null>(null)

  useMeta(active ? `${active.name} · Explore · Homestead` : 'Explore · Homestead', 'Wander six neighbourhoods of personal homepages, see the newest homesteads, or hop somewhere random.')

  useEffect(() => {
    let live = true
    repo.listHomesteads({ publishedOnly: true }).then((h) => live && setAll(h))
    repo.getStats().then((s) => live && setStats(s)).catch(() => live && setStats({}))
    return () => { live = false }
  }, [])

  const reduced = typeof window !== 'undefined' && motionReduced()
  useEffect(() => {
    if (!travelTo) return
    const t = setTimeout(() => navigate(`/${travelTo.neighbourhood}/${travelTo.name}`), reduced ? 300 : 1400)
    return () => clearTimeout(t)
  }, [travelTo, navigate, reduced])

  const counts = (slug: string) => all?.filter((h) => h.neighbourhood === slug).length ?? 0
  const list = useMemo(() => sortHomesteads(filterHomesteads(all ?? [], query), stats ?? {}, query.sort), [all, stats, query])
  const filtered = !!(query.hood || query.q)
  const surprise = () => {
    if (!all?.length) return
    setTravelTo(all[Math.floor(Math.random() * all.length)])
  }

  return (
    <>
    <header className="band band-sky relative overflow-hidden border-t-0 pat-dots">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 pb-8 pt-10">
        <div>
          <h1 className="t-h1 uppercase">Explore</h1>
          <p className="t-lead mt-2">Six neighbourhoods, one front door each. Pick a street or let fate drive.</p>
        </div>
        <button type="button" className="btn btn-brick" onClick={surprise} disabled={!all?.length}>
          <Shuffle aria-hidden size={18} /> Surprise me
        </button>
      </div>
    </header>
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h2 className="sr-only">Neighbourhoods</h2>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
        {NEIGHBOURHOODS.map((n) => {
          const on = active?.slug === n.slug
          return (
            <li key={n.slug} className="w-52 shrink-0 snap-start lg:w-auto">
              <button type="button" aria-pressed={on} onClick={() => go({ hood: on ? null : n.slug })}
                className={`card hood-${n.slug} block min-h-11 w-full overflow-hidden p-0 text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:-translate-y-0.5 ${on ? 'ring-4 ring-ink ring-offset-2 ring-offset-paper' : ''}`}>
                <Skyline hood={n.slug} className="block aspect-[3/1] w-full border-b-[3px] border-ink" style={{ background: n.palette[4] }} />
                <span className={`block p-3 ${on ? 'bg-sun' : 'bg-white'}`}>
                  <span className="block font-display text-sm uppercase [overflow-wrap:anywhere] lg:text-[.65rem] xl:text-xs">{n.name}</span>
                  {all
                    ? <span className="chip mt-1 bg-white">{counts(n.slug)} {counts(n.slug) === 1 ? 'page' : 'pages'}</span>
                    : <span className="skeleton mt-1 inline-block h-6 w-16" role="status" aria-label="Loading count" />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="road mt-2 hidden lg:block" aria-hidden />
      {active && <p className="mt-4 flex flex-wrap items-center gap-3"><span className="chip bg-sun">Showing {active.name}</span><span>{active.tagline}</span></p>}

      {all && stats && all.length > 0 && !filtered && <Highlights all={all} stats={stats} />}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-2">
        <h2 className="t-h2 uppercase">{query.sort === 'newest' ? (active ? `Newest in ${active.name}` : 'Newest homesteads') : `${SORTS.find((x) => x.id === query.sort)!.label}${active ? ` in ${active.name}` : ''}`}</h2>
        {filtered && <button type="button" className="btn btn-paper" onClick={() => { setText(''); go({ hood: null, q: '' }) }}>Show all</button>}
      </div>
      <form role="search" aria-label="Find a homestead" className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e) => e.preventDefault()}>
        <div className="relative min-w-0 flex-1 basis-60">
          <label htmlFor="explore-q" className="t-label mb-1 block">Search titles and names</label>
          <Search aria-hidden size={16} className="pointer-events-none absolute bottom-3.5 left-3 opacity-60" />
          <input id="explore-q" type="search" className="field !pl-9" maxLength={SEARCH_MAX} placeholder="Try &quot;kitchen&quot; or &quot;photo&quot;" value={text}
            onChange={(e) => { setText(e.target.value); go({ q: e.target.value }, true) }} />
        </div>
        <div>
          <label htmlFor="explore-sort" className="t-label mb-1 block">Sort by</label>
          <select id="explore-sort" className="field" value={query.sort} onChange={(e) => go({ sort: e.target.value as ExploreSort })}>
            {SORTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </div>
      </form>
      <p role="status" className="mt-2 text-sm text-neutral-700" data-testid="explore-count">{all ? describeResult(list.length, query) : ''}</p>

      {all === null && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading homesteads">
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-32" />)}
        </div>
      )}
      {all !== null && list.length === 0 && (
        <div className="card-lg mt-4 flex flex-col items-center gap-3 p-8 text-center">
          <Mailbox aria-hidden className="h-20 w-16" />
          <p className="t-h3">{query.q ? `Nothing matches "${query.q}"${active ? ` in ${active.name}` : ''}.` : active ? `No one lives in ${active.name} yet.` : 'No homesteads yet.'}</p>
          <p>{query.q ? 'Check the spelling, try one word, or look in every neighbourhood.' : 'The best lots are still free.'}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {filtered && <button type="button" className="btn btn-paper" onClick={() => { setText(''); go({ hood: null, q: '' }) }}><X aria-hidden size={18} /> {query.q ? 'Clear the search' : 'Show every neighbourhood'}</button>}
            <Link to={active ? `/new?hood=${active.slug}` : '/new'} className="btn btn-brick">{active ? `Claim the first address in ${active.name}` : 'Claim an address'}</Link>
          </div>
        </div>
      )}
      {list.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((h) => {
            const n = getNeighbourhood(h.neighbourhood)!
            const accent = (h.theme.customAccent && normalizeHex(h.theme.customAccent)) || n.palette[Math.min(2, Math.max(0, h.theme.accent))]
            const s = stats?.[h.id]
            return (
              <li key={h.id}>
                <Link to={`/${h.neighbourhood}/${h.name}`} className="card lift flex h-full min-h-11 flex-col overflow-hidden no-underline" data-pattern={h.theme.pattern}>
                  <span aria-hidden className="block h-14 border-b-[3px] border-ink" style={patternStyle(h.theme.pattern, n.palette)}>
                    <span className="block h-full w-3" style={{ background: accent }} />
                  </span>
                  <span className="flex flex-1 flex-col gap-1 p-4">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="chip" style={{ background: n.palette[2], color: readableOn(n.palette[2]) }}>{n.name}</span>
                      <span className="text-sm text-neutral-700">{friendlyTime(h.createdAt)}</span>
                    </span>
                    <span className="t-h3 normal-case" style={{ fontFamily: FONT_PAIRS[h.theme.fontPair]?.heading }}>{h.title}</span>
                    {s && query.sort !== 'newest' && <span className="text-sm text-neutral-700">{query.sort === 'visited' ? `${s.views.toLocaleString('en')} ${s.views === 1 ? 'visit' : 'visits'}` : `${s.entries} ${s.entries === 1 ? 'signature' : 'signatures'}`}</span>}
                    <span className="mt-auto flex items-center justify-between gap-2 pt-1 font-display text-xs uppercase">
                      <span className="min-w-0 [overflow-wrap:anywhere]">/{h.neighbourhood}/{h.name}</span> <ArrowRight aria-hidden size={18} className="shrink-0" />
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {travelTo && (
        <div role="status" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink/95 p-6 text-center text-paper anim-pop">
          <p className="font-display text-2xl uppercase">Travelling...</p>
          <div className="w-72 max-w-full overflow-hidden">
            <div className="driver flex justify-center"><Car aria-hidden size={48} className="text-sun" /></div>
            <div className="road mt-1" />
          </div>
          <p className="break-all">Next stop: <span className="font-display uppercase text-sun">/{travelTo.neighbourhood}/{travelTo.name}</span></p>
        </div>
      )}
    </section>
    </>
  )
}
