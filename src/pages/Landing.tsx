import { ArrowRight, Download, FileCode2, Link2, MapPin, Shuffle, Share2, SquarePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Landscape, Mailbox, PixelStars, Skyline, StreetStrip } from '../components/art'
import { NEIGHBOURHOODS, getNeighbourhood } from '../data/neighbourhoods'
import { SEED_HOMESTEADS } from '../data/seeds'
import { readableOn } from '../lib/theme'
import { repo } from '../lib/repo'
import { useMeta } from '../lib/useMeta'
import type { Homestead } from '../types'

/** Layered browser windows showing a real-looking homestead, with stickers and the mailbox mascot. */
function HeroScene() {
  const p = getNeighbourhood('sunsetstrip')!.palette
  const q = getNeighbourhood('heartland')!.palette
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md pb-20 pt-4 lg:max-w-none">
      <div className="card absolute -left-2 bottom-10 z-10 hidden w-[55%] -rotate-3 overflow-hidden sm:block" style={{ background: q[4] }}>
        <div className="border-b-[3px] border-ink bg-moss px-3 py-1.5 font-display text-[.65rem] uppercase">/heartland/nana-june</div>
        <div className="h-24 p-3"><div className="rounded-chunk border-2 border-ink p-2 font-display text-sm uppercase" style={{ background: q[0] }}>Tomato season</div></div>
      </div>
      <div className="card relative ml-auto w-full overflow-hidden rotate-1 transition-transform duration-300 hover:rotate-0 sm:w-[92%]">
        <div className="flex items-center gap-2 border-b-[3px] border-ink bg-sun px-3 py-2">
          <span className="h-3 w-3 rounded-full border-2 border-ink bg-brick" /><span className="h-3 w-3 rounded-full border-2 border-ink bg-white" /><span className="h-3 w-3 rounded-full border-2 border-ink bg-moss" />
          <span className="ml-2 truncate rounded-chunk border-2 border-ink bg-white px-2 font-display text-xs">/sunsetstrip/the-static-hearts</span>
        </div>
        <div className="grid gap-3 p-4" style={{ background: p[3] }}>
          <div className="relative overflow-hidden rounded-chunk border-[3px] border-ink p-4 text-center text-white" style={{ background: p[0] }}>
            <PixelStars className="absolute right-1 top-0 h-8 w-20 text-sun" />
            <p className="font-display text-xl uppercase">The Static Hearts</p>
            <p className="text-sm">Loud guitars. Tiny rooms. Tour dates inside.</p>
          </div>
          <div className="rounded-chunk border-[3px] border-ink bg-white p-3 text-sm">
            <p className="mb-2 font-display text-xs uppercase">Guestbook</p>
            <p className="rounded-chunk border-2 border-ink p-2" style={{ background: p[4] }}>Saw you at the Roxy, still ringing. - Dee</p>
          </div>
          <p className="mx-auto flex gap-1 font-display text-xl text-sun">
            {'004217'.split('').map((d, i) => <span key={i} className="w-7 rounded border-2 border-sun bg-black text-center">{d}</span>)}
          </p>
        </div>
      </div>
      <span className="chip absolute -right-1 top-0 rotate-6 bg-brick shadow-hard-sm sm:right-2">Free forever</span>
      <span className="chip absolute bottom-2 left-8 z-20 -rotate-6 bg-white shadow-hard-sm sm:left-1/3">Under construction</span>
      <Mailbox className="anim-bob absolute -bottom-2 -left-2 z-20 h-28 w-24 sm:left-auto sm:right-2 sm:h-36 sm:w-28" />
    </div>
  )
}

const TIMELINE = [
  { year: '1994', title: 'GeoCities opens', body: 'Anyone can claim a lot in a themed neighbourhood and build a page.' },
  { year: '1999', title: 'Yahoo buys in', body: 'Millions of homepages, guestbooks and hit counters, all in one place.' },
  { year: '2009', title: 'The lights go out', body: 'Yahoo closes GeoCities. Pages and addresses vanish overnight.' },
  { year: 'Now', title: 'Homestead', body: 'Your own address, a guestbook, a counter, and an export button.' },
]

const STEPS = [
  { icon: MapPin, title: 'Claim your address', body: 'Pick a neighbourhood and a name. It is free and takes ten seconds.' },
  { icon: SquarePlus, title: 'Build with blocks', body: 'Stack headings, photos, links, a guestbook and a counter. Drag, tweak, done.' },
  { icon: Share2, title: 'Share or export', body: 'Send your address to friends, or download the page as one HTML file.' },
]

export default function Landing() {
  useMeta('Homestead · Your page, your address, your home online', 'GeoCities, resurrected. Claim an address in a themed neighbourhood, build a personal homepage, get a guestbook and hit counter, and export your page any time.')
  const navigate = useNavigate()
  const [samples, setSamples] = useState<Homestead[] | null>(null)
  const surprise = () => {
    if (!samples?.length) return
    const h = samples[Math.floor(Math.random() * samples.length)]
    navigate(`/${h.neighbourhood}/${h.name}`)
  }
  useEffect(() => {
    let live = true
    const ids = new Set(SEED_HOMESTEADS.map((h) => h.id))
    repo.listHomesteads({ publishedOnly: true }).then((all) => live && setSamples(all.filter((h) => ids.has(h.id))))
    return () => { live = false }
  }, [])

  return (
    <>
      <section className="relative overflow-hidden border-b-4 border-ink bg-sky-tint pat-dots text-ink">
        <Landscape className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full opacity-90 sm:h-40" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-40 pt-12 sm:pb-44 lg:grid-cols-[1.3fr_1fr] lg:pb-48 lg:pt-16">
          <div>
            <p className="chip bg-sun">1994 to 2009, and back again</p>
            <h1 className="t-display mt-4 !text-[clamp(2rem,1rem+3.2vw,3.5rem)]">Your first home on the web is back.</h1>
            <p className="t-lead mt-4">GeoCities gave millions of people their first home online, then Yahoo shut it down in 2009. Homestead brings the personal homepage back, with a guestbook, a hit counter and neighbours down the street.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/new" className="btn btn-brick">Claim your address <ArrowRight aria-hidden size={18} /></Link>
              <button type="button" className="btn btn-paper" onClick={surprise} disabled={!samples?.length}><Shuffle aria-hidden size={18} /> Surprise me</button>
              <Link to="/explore" className="btn btn-paper">Explore homesteads</Link>
            </div>
          </div>
          <HeroScene />
        </div>
      </section>

      <section className="band band-ink" aria-labelledby="lost">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 id="lost" className="t-h2 uppercase">What we lost, and what is back</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {TIMELINE.map((t, i) => (
              <li key={t.year} className="relative border-t-4 border-sun pt-4">
                <span className={`t-h1 block ${i === 3 ? 'text-sun' : 'text-paper'}`}>{t.year}</span>
                <span className="t-h3 mt-1 block uppercase">{t.title}</span>
                <span className="mt-1 block text-paper/85">{t.body}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14" aria-labelledby="how">
        <h2 id="how" className="t-h2 uppercase">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card-lg relative p-6 pt-8">
              <span className="absolute -top-4 left-5 grid h-9 w-9 place-items-center rounded-full border-[3px] border-ink bg-sun font-display">{i + 1}</span>
              <s.icon aria-hidden size={36} strokeWidth={2.25} />
              <h3 className="t-h3 mt-3 uppercase">{s.title}</h3>
              <p className="mt-2">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="band band-paper2" aria-labelledby="hoods">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 id="hoods" className="t-h2 uppercase">Pick a neighbourhood</h2>
          <p className="t-lead mt-2">Six places to settle, each with its own colours and character.</p>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {NEIGHBOURHOODS.map((n) => (
              <li key={n.slug}>
                <Link to={`/explore?hood=${n.slug}`} className="card-lg group block h-full overflow-hidden no-underline transition-transform duration-150 hover:-translate-y-1 active:translate-y-0.5">
                  <span className={`hood-${n.slug} relative block overflow-hidden border-b-[3px] border-ink px-3 pt-6`} style={{ background: n.palette[4] }}>
                    <span className="absolute right-3 top-3 h-8 w-8 rounded-full border-[3px] border-ink" style={{ background: n.palette[2] }} />
                    <Skyline hood={n.slug} className="relative block aspect-[3/1] w-full transition-transform duration-300 group-hover:scale-[1.03]" />
                  </span>
                  <span className="block p-5">
                    <span className="t-h3 block uppercase">{n.name}</span>
                    <span className="mt-1 block font-medium">{n.tagline}</span>
                    <span className="mt-1 block text-sm text-neutral-700">{n.vibe}</span>
                    <span className="mt-3 flex gap-1.5" aria-hidden>
                      {n.palette.slice(0, 4).map((c) => <span key={c} className="h-4 w-8 border-2 border-ink" style={{ background: c }} />)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band band-sun" aria-labelledby="samples">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 id="samples" className="t-h2 uppercase">Drop in on the neighbours</h2>
          <p className="mt-1">A few homesteads you can visit right now.</p>
          {samples === null ? (
            <div className="mt-6 flex gap-4 overflow-hidden" role="status" aria-label="Loading sample homesteads"><div className="skeleton h-32 w-64 shrink-0" /><div className="skeleton h-32 w-64 shrink-0" /><div className="skeleton h-32 w-64 shrink-0" /></div>
          ) : samples.length === 0 ? (
            <p className="mt-6">No sample pages are around right now. <Link to="/new" className="font-bold underline">Be the first on the street.</Link></p>
          ) : (
            <ul className="mt-6 flex snap-x gap-5 overflow-x-auto pb-5 pr-4">
              {samples.map((h) => {
                const n = getNeighbourhood(h.neighbourhood)!
                return (
                  <li key={h.id} className="w-72 shrink-0 snap-start">
                    <Link to={`/${h.neighbourhood}/${h.name}`} className={`card-lg hood-${n.slug} flex h-full flex-col overflow-hidden no-underline transition-transform duration-150 hover:-translate-y-1 active:translate-y-0.5`}>
                      <span className="flex items-center gap-1.5 border-b-[3px] border-ink px-3 py-2" style={{ background: n.palette[0], color: readableOn(n.palette[0]) }}>
                        <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-white" /><span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-white" />
                        <span className="ml-1 truncate font-display text-[.65rem] uppercase">{n.name}</span>
                      </span>
                      <Skyline hood={n.slug} className="block aspect-[3/1] w-full border-b-[3px] border-ink" style={{ background: n.palette[4] }} />
                      <span className="flex flex-1 flex-col gap-2 p-4">
                        <span className="text-lg font-bold leading-snug">{h.title}</span>
                        <span className="mt-auto flex items-center justify-between gap-2 font-display text-xs uppercase"><span className="min-w-0 truncate">/{h.neighbourhood}/{h.name}</span><ArrowRight aria-hidden size={18} className="shrink-0" /></span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-2">
        <div className="card-lg relative overflow-hidden p-6 pb-8 tint-sky">
          <div aria-hidden className="mb-4 flex items-center gap-2">
            {[0, 1, 2, 3].map((i) => <span key={i} className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink bg-white font-display text-xs">{i === 0 ? 'Prev' : i === 3 ? 'Next' : '*'}</span>)}
            <Link2 size={32} />
          </div>
          <h2 className="t-h2 uppercase">Webrings, the original social network</h2>
          <p className="t-prose mt-3">Every page can carry a webring badge. Hit Previous, Random or Next to hop between neighbours in the same neighbourhood. No feed, no algorithm, just doors to knock on.</p>
        </div>
        <div className="card-lg relative overflow-hidden p-6 pb-8 tint-moss">
          <div aria-hidden className="mb-4 flex items-center gap-3"><FileCode2 size={44} strokeWidth={2} /><span className="chip bg-white">index.html</span><Download size={32} /></div>
          <h2 className="t-h2 uppercase">This time, your page is yours</h2>
          <p className="t-prose mt-3">Export your homestead as a single HTML file at any time. Host it anywhere, keep it forever. Nobody can switch it off on you.</p>
        </div>
      </section>

      <section className="band band-sun relative overflow-hidden">
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 pb-28 pt-14 text-center">
          <Mailbox aria-hidden className="anim-bob h-24 w-20" />
          <h2 className="t-h1 uppercase">Find your corner of the web</h2>
          <Link to="/new" className="btn btn-brick">Claim your address <ArrowRight aria-hidden size={18} /></Link>
        </div>
        <StreetStrip className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full" />
      </section>
    </>
  )
}
