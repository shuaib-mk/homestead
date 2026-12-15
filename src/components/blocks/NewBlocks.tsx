import { Bookmark, CalendarClock, ChefHat, ExternalLink, Headphones, MapPin, Music, Play, Quote, Smile, UserRound, Users, Vote, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { castVote, countdownText, friendHref, linkCardInfo, parsePoll, percent, quoteOfDay, emptyPoll, type PollState } from '../../lib/blockLogic'
import { normalizeHex } from '../../lib/contrast'
import { safeImageUrl, safeUrl } from '../../lib/safeUrl'
import type { Block } from '../../types'
import type { BlockCtx } from './types'

type Of<T extends Block['type']> = Extract<Block, { type: T }>
const H = { fontFamily: 'var(--hs-heading)' }
const Empty = ({ children }: { children: string }) => <p className="text-neutral-600">{children}</p>

export function NowPlayingBlock({ block }: { block: Of<'nowplaying'> }) {
  return (
    <div className="hs-card flex items-center gap-4 bg-white p-4">
      <span className="hs-stamp !size-12 shrink-0"><Headphones aria-hidden size={24} strokeWidth={2.5} /></span>
      <div className="min-w-0">
        <p className="font-display text-xs uppercase">{block.label || 'Now playing'}</p>
        <p className="break-words text-lg font-bold leading-snug">{block.text || 'Nothing on the stereo yet.'}</p>
      </div>
    </div>
  )
}

export function QuoteBlock({ block, ctx }: { block: Of<'quote'>; ctx: BlockCtx }) {
  const q = quoteOfDay(block.quotes, ctx.now ?? new Date())
  return (
    <figure className="hs-card bg-white p-5 @2xl:p-6">
      <figcaption className="mb-3 inline-flex items-center gap-2 font-display text-sm uppercase"><Quote aria-hidden size={18} /> {block.heading || 'Quote of the day'}</figcaption>
      {q ? <blockquote className="whitespace-pre-line break-words text-xl leading-snug">{q}</blockquote> : <Empty>Add some quotes and one will show each day.</Empty>}
    </figure>
  )
}

export function MoodBlock({ block }: { block: Of<'mood'> }) {
  return (
    <div className="hs-card flex items-center gap-4 bg-white p-4">
      <span className="hs-stamp !size-12 shrink-0"><Smile aria-hidden size={24} strokeWidth={2.5} /></span>
      <div className="min-w-0">
        <p className="font-display text-xs uppercase">Mood</p>
        <p className="break-words text-lg font-bold leading-snug">{block.mood || 'Undecided'}</p>
        {block.status && <p className="break-words">{block.status}</p>}
      </div>
    </div>
  )
}

export function CountdownBlock({ block, ctx }: { block: Of<'countdown'>; ctx: BlockCtx }) {
  return (
    <div className="hs-card flex flex-col items-center gap-2 p-5 text-center" style={{ background: 'var(--hs-dark)', color: '#fff' }}>
      <p className="inline-flex items-center gap-2 font-display text-sm uppercase"><CalendarClock aria-hidden size={18} /> {block.label || 'Countdown'}</p>
      <p className="font-display text-3xl uppercase">{countdownText(block.date, ctx.now ?? new Date())}</p>
      {block.date && <p className="text-sm opacity-90"><time dateTime={block.date}>{block.date}</time></p>}
    </div>
  )
}

export function RecipeBlock({ block }: { block: Of<'recipe'> }) {
  const ingredients = block.ingredients.map((s) => s.trim()).filter(Boolean)
  const steps = block.steps.split(/\n+/).map((s) => s.trim()).filter(Boolean)
  return (
    <article className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="inline-flex items-center gap-2 text-xl uppercase" style={H}><ChefHat aria-hidden size={22} className="shrink-0" /> {block.title || 'Recipe'}</h2>
      {(block.serves || block.time) && (
        <p className="mt-1 text-sm text-neutral-700">{[block.serves && `Serves ${block.serves}`, block.time].filter(Boolean).join(' · ')}</p>
      )}
      <h3 className="mb-1 mt-4 font-display text-xs uppercase">Ingredients</h3>
      {ingredients.length ? <ul className="list-disc pl-6">{ingredients.map((s, i) => <li key={i} className="break-words">{s}</li>)}</ul> : <Empty>No ingredients yet.</Empty>}
      <h3 className="mb-1 mt-4 font-display text-xs uppercase">Method</h3>
      {steps.length ? <ol className="list-decimal pl-6">{steps.map((s, i) => <li key={i} className="break-words [&:not(:first-child)]:mt-1">{s}</li>)}</ol> : <Empty>No steps yet.</Empty>}
    </article>
  )
}

export function BookmarksBlock({ block }: { block: Of<'bookmarks'> }) {
  return (
    <div className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="mb-3 inline-flex items-center gap-2 text-xl uppercase" style={H}><Bookmark aria-hidden size={22} /> {block.heading || 'Bookmarks'}</h2>
      <ul className="grid gap-3">
        {block.items.map((it, i) => {
          const href = safeUrl(it.url)
          return (
            <li key={i}>
              {href
                ? <a href={href} target="_blank" rel="noopener noreferrer" className="hs-link"><span className="min-w-0 flex-1 break-words">{it.label || href}</span><ExternalLink aria-hidden size={18} className="shrink-0" /><span className="sr-only">(opens in a new tab)</span></a>
                : <span className="hs-link opacity-60"><span className="flex-1">{it.label || 'Bookmark needs a web address'}</span></span>}
              {it.note && <p className="mt-1 break-words pl-1 text-sm text-neutral-700">{it.note}</p>}
            </li>
          )
        })}
        {block.items.length === 0 && <li><Empty>The shelf is empty.</Empty></li>}
      </ul>
    </div>
  )
}

export function Top8Block({ block, ctx }: { block: Of<'top8'>; ctx: BlockCtx }) {
  return (
    <div className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="mb-3 inline-flex items-center gap-2 text-xl uppercase" style={H}><Users aria-hidden size={22} /> {block.heading || 'My Top 8'}</h2>
      <ol className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
        {block.friends.slice(0, 8).map((f, i) => {
          const href = friendHref(f.url, ctx.origin ?? '')
          const external = !!href && /^https?:/.test(href) && !(ctx.origin && href.startsWith(`${ctx.origin}/`))
          const inner = <><span className="font-display text-xs opacity-70">#{i + 1}</span><span className="break-words font-bold">{f.name || 'Friend'}</span></>
          return (
            <li key={i}>
              {href
                ? <a href={href} className="flex min-h-14 flex-col justify-center rounded-chunk border-[3px] border-ink bg-[var(--hs-tint)] p-2 text-center transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-[var(--hs-accent)] hover:text-[var(--hs-on-accent)] active:translate-y-0.5" {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inner}</a>
                : <span className="flex min-h-14 flex-col justify-center rounded-chunk border-[3px] border-dashed border-ink p-2 text-center opacity-70">{inner}</span>}
            </li>
          )
        })}
      </ol>
      {block.friends.length === 0 && <Empty>Add up to eight friends.</Empty>}
    </div>
  )
}

export function NowPageBlock({ block }: { block: Of<'nowpage'> }) {
  return (
    <section className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="mb-3 text-xl uppercase" style={H}>{block.heading || 'Now'}</h2>
      <dl className="grid gap-3">
        {block.items.map((it, i) => (
          <div key={i}>
            <dt className="font-display text-xs uppercase">{it.label || 'Doing'}</dt>
            <dd className="break-words text-lg">{it.text}</dd>
          </div>
        ))}
      </dl>
      {block.items.length === 0 && <Empty>Say what you are up to right now.</Empty>}
    </section>
  )
}

const pollKey = (ctx: BlockCtx, id: string) => `hs-poll:${ctx.homestead.id}:${id}`

export function PollBlock({ block, ctx }: { block: Of<'poll'>; ctx: BlockCtx }) {
  const options = block.options.map((o) => o.trim()).filter(Boolean)
  const key = pollKey(ctx, block.id)
  const [state, setState] = useState<PollState>(() => emptyPoll(options.length))
  useEffect(() => {
    try { setState(parsePoll(localStorage.getItem(key), options.length)) } catch { /* storage blocked: poll stays empty */ }
  }, [key, options.length])
  const vote = (i: number) => {
    const next = castVote(state, i)
    setState(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* storage blocked */ }
  }
  const showResults = state.voted !== null
  return (
    <fieldset className="hs-card bg-white p-5 @2xl:p-6">
      <legend className="sr-only">Poll</legend>
      <h2 className="mb-3 inline-flex items-center gap-2 text-xl uppercase" style={H}><Vote aria-hidden size={22} className="shrink-0" /> {block.question || 'Poll'}</h2>
      {options.length < 2 ? <Empty>Add at least two options.</Empty> : (
        <ul className="grid gap-2">
          {options.map((o, i) => (
            <li key={i}>
              {showResults || ctx.staticCopy ? (
                <div className="relative overflow-hidden rounded-chunk border-[3px] border-ink bg-white p-2">
                  <span aria-hidden className="absolute inset-y-0 left-0 bg-[var(--hs-tint)]" style={{ width: `${percent(state.counts, i)}%` }} />
                  <span className="relative flex justify-between gap-2"><span className="break-words font-bold">{o}{state.voted === i && ' (your vote)'}</span><span>{ctx.staticCopy ? '' : `${percent(state.counts, i)}%`}</span></span>
                </div>
              ) : (
                <button type="button" className="btn btn-paper w-full !justify-start text-left" onClick={() => vote(i)}>{o}</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm text-neutral-700">
        {ctx.staticCopy ? 'Voting works on the live page.' : 'Votes are kept in this browser only. Nobody else sees them, and the page owner does not get a tally.'}
      </p>
      <p role="status" className="sr-only">{showResults ? 'Thanks, your vote is saved in this browser.' : ''}</p>
    </fieldset>
  )
}

export function GuestMapBlock({ block }: { block: Of<'guestmap'> }) {
  const places = block.places.map((p) => p.trim()).filter(Boolean)
  return (
    <section className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="mb-3 inline-flex items-center gap-2 text-xl uppercase" style={H}><MapPin aria-hidden size={22} /> {block.heading || 'Visitors from'}</h2>
      {places.length ? (
        <ul className="flex flex-wrap gap-2">
          {places.map((p, i) => <li key={i} className="inline-flex items-center gap-1 rounded-full border-[3px] border-ink bg-[var(--hs-tint)] px-3 py-1 font-bold"><MapPin aria-hidden size={14} />{p}</li>)}
        </ul>
      ) : <Empty>No places pinned yet.</Empty>}
      <p className="mt-3 text-sm text-neutral-700">A list the page owner keeps by hand. It is not collected from visitors.</p>
    </section>
  )
}

export function LinkCardBlock({ block }: { block: Of<'linkcard'> }) {
  const info = linkCardInfo(block.url)
  if (!info) return <div className="hs-card bg-white p-5"><Empty>Paste a YouTube or Spotify link to show a card.</Empty></div>
  const Icon = info.service === 'youtube' ? Play : Music
  const name = info.service === 'youtube' ? 'YouTube' : 'Spotify'
  return (
    <a href={info.href} target="_blank" rel="noopener noreferrer" className="hs-card flex min-h-16 items-center gap-4 bg-white p-4 transition-[transform,box-shadow] duration-150 hover:-translate-y-px active:translate-y-0.5">
      <span className="hs-stamp !size-12 shrink-0"><Icon aria-hidden size={24} strokeWidth={2.5} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xs uppercase">{name}</span>
        <span className="block break-words text-lg font-bold leading-snug">{block.title || info.host}</span>
      </span>
      <ExternalLink aria-hidden size={18} className="shrink-0" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

export function AvatarBlock({ block }: { block: Of<'avatar'> }) {
  const src = safeImageUrl(block.url)
  return (
    <figure className="hs-card flex flex-col items-center gap-2 bg-white p-4">
      {src
        ? <img src={src} alt={block.alt || 'Pixel art avatar'} width={128} height={128} className="size-32 border-[3px] border-ink bg-white [image-rendering:pixelated]" />
        : <div className="flex size-32 flex-col items-center justify-center gap-1 border-[3px] border-dashed border-ink text-center text-sm"><UserRound aria-hidden size={28} />No avatar yet</div>}
    </figure>
  )
}

export function ButtonsBlock({ block }: { block: Of<'buttons'> }) {
  return (
    <section className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="mb-3 text-xl uppercase" style={H}>{block.heading || 'My 88x31 wall'}</h2>
      <ul className="flex flex-wrap gap-3">
        {block.buttons.map((b, i) => {
          const bg = normalizeHex(b.bg) ?? '#1a1a1a'
          const fg = normalizeHex(b.fg) ?? '#ffffff'
          const href = safeUrl(b.url)
          const cls = 'flex min-h-[31px] w-[88px] items-center justify-center border-2 border-ink px-1 py-0.5 text-center font-display text-[10px] uppercase leading-tight [overflow-wrap:anywhere]'
          const style = { background: bg, color: fg, boxShadow: 'inset 2px 2px 0 rgba(255,255,255,.45), inset -2px -2px 0 rgba(0,0,0,.35)' }
          return (
            <li key={i}>
              {href
                ? <a href={href} target="_blank" rel="noopener noreferrer" className="group flex min-h-11 items-center" aria-label={`${b.text || 'Button'} (opens in a new tab)`}><span className={`${cls} group-hover:brightness-110`} style={style}>{b.text}</span></a>
                : <span className={cls} style={style} role="img" aria-label={b.text || 'Button'}>{b.text}</span>}
            </li>
          )
        })}
      </ul>
      {block.buttons.length === 0 && <Empty>No buttons yet. Make one in the editor.</Empty>}
    </section>
  )
}

export function SoundBlock({ block, ctx }: { block: Of<'sound'>; ctx: BlockCtx }) {
  const [on, setOn] = useState(false)
  const [failed, setFailed] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => { stop.current?.() }, [])
  async function toggle() {
    if (on) { stop.current?.(); stop.current = null; setOn(false); return }
    try {
      const { startChiptune } = await import('../../lib/chiptune')
      stop.current = startChiptune()
      setOn(true)
    } catch { setFailed(true) }
  }
  return (
    <div className="hs-card flex flex-wrap items-center gap-4 bg-white p-4">
      {ctx.staticCopy ? (
        <><span className="hs-stamp !size-12 shrink-0"><VolumeX aria-hidden size={24} strokeWidth={2.5} /></span>
          <div><p className="font-display text-xs uppercase">{block.label || 'Chiptune'}</p><p>Sound is off in a saved copy. Play it on the live page.</p></div></>
      ) : (
        <>
          <button type="button" aria-pressed={on} onClick={toggle} className={`btn ${on ? 'btn-brick' : 'btn-paper'}`}>
            {on ? <VolumeX aria-hidden size={18} /> : <Volume2 aria-hidden size={18} />} {on ? 'Stop' : 'Play'} {block.label || 'chiptune'}
          </button>
          <p className="text-sm text-neutral-700">Off until you press play. Made in your browser, no files.</p>
          {failed && <p role="alert" className="w-full font-medium text-red-700">This browser could not start audio.</p>}
        </>
      )}
    </div>
  )
}
