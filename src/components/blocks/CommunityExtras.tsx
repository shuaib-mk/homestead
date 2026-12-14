import { Mail, Megaphone, Stamp, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BULLETIN_MAX, STAMPER_MAX, checkBulletin, checkStamperName, neighbours, pickPostcardTarget, postcardMessage } from '../../lib/community'
import { friendlyTime } from '../../lib/guestbook'
import { RepoError, repo } from '../../lib/repo'
import type { Bulletin, Homestead, PageStamp } from '../../types'
import { STAMPS, getStamp } from './stamps'

const errText = (e: unknown, fallback: string) => (e instanceof RepoError ? e.message : fallback)
const addr = (h: Pick<Homestead, 'neighbourhood' | 'name'>) => `/${h.neighbourhood}/${h.name}`

/** Guest passport: visitors stamp the page with a pixel stamp and a name; everyone sees the stampers. */
function Passport({ homestead }: { homestead: Homestead }) {
  const [stamps, setStamps] = useState<PageStamp[] | null>(null)
  const [name, setName] = useState('')
  const [pick, setPick] = useState('star')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    repo.listStamps(homestead.id).then((s) => live && setStamps(s)).catch(() => live && setStamps([]))
    return () => { live = false }
  }, [homestead.id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setDone(false)
    const check = checkStamperName(name)
    if (!check.ok) { setError(check.error); return }
    setError(''); setBusy(true)
    try {
      await repo.stampPage(homestead.id, check.value, pick)
      setStamps(await repo.listStamps(homestead.id))
      setDone(true)
    } catch (err) { setError(errText(err, 'Could not stamp this page. Please try again.')) }
    finally { setBusy(false) }
  }

  return (
    <section aria-labelledby={`pp-${homestead.id}`} className="hs-card bg-white p-5 @2xl:p-6">
      <h2 id={`pp-${homestead.id}`} className="mb-1 inline-flex items-center gap-2 text-xl uppercase" style={{ fontFamily: 'var(--hs-heading)' }}><Stamp aria-hidden size={22} /> Guest passport</h2>
      <p className="mb-4 text-sm text-neutral-700">Stamp this page to show you visited. One stamp per name.</p>
      <form onSubmit={submit} noValidate className="grid gap-3 rounded-chunk border-[3px] border-dashed border-ink p-4">
        <div>
          <label htmlFor={`pp-n-${homestead.id}`} className="mb-1 block font-display text-xs uppercase">Name for your stamp</label>
          <input id={`pp-n-${homestead.id}`} className="field" value={name} maxLength={STAMPER_MAX} autoComplete="nickname" onChange={(e) => setName(e.target.value)}
            aria-invalid={!!error} aria-describedby={error ? `pp-e-${homestead.id}` : undefined} />
        </div>
        <fieldset>
          <legend className="mb-1 font-display text-xs uppercase">Pick a stamp</legend>
          <div className="flex flex-wrap gap-2">
            {STAMPS.map(({ id, label, Icon }) => (
              <button key={id} type="button" className="btn btn-paper min-w-11" aria-pressed={pick === id} aria-label={label} title={label}
                style={pick === id ? { background: 'var(--hs-accent, #ffd23f)' } : undefined} onClick={() => setPick(id)}>
                <Icon aria-hidden size={18} />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-brick" disabled={busy}><Stamp aria-hidden size={18} /> {busy ? 'Stamping...' : 'Stamp the page'}</button>
          <p role="status" id={`pp-e-${homestead.id}`} className="text-sm font-medium">
            {error ? <span className="text-red-700">{error}</span> : done ? 'Stamped. Thanks for visiting!' : ''}
          </p>
        </div>
      </form>
      <div className="mt-4" aria-live="polite">
        {stamps === null && <div className="skeleton h-12" role="status" aria-label="Loading passport" />}
        {stamps !== null && stamps.length === 0 && <p className="rounded-chunk bg-neutral-100 p-3 text-center">No stamps yet. Be the first.</p>}
        {stamps !== null && stamps.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Visitors who stamped this page">
            {stamps.map((s) => {
              const def = getStamp(s.stamp)
              return (
                <li key={s.stamper} className="chip bg-[var(--hs-tint)]" title={friendlyTime(s.createdAt)}>
                  {def && <def.Icon aria-label={def.label} size={16} />} <span className="break-all">{s.stamper}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

/** Pinned note for the neighbourhood. Any owner of a page in the neighbourhood can replace it. */
function BulletinBoard({ homestead, hoodName }: { homestead: Homestead; hoodName: string }) {
  const owner = repo.isOwner(homestead.id)
  const [bulletin, setBulletin] = useState<Bulletin | null | undefined>(undefined)
  const [from, setFrom] = useState<Homestead | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let live = true
    repo.getBulletin(homestead.neighbourhood).then(async (b) => {
      if (!live) return
      setBulletin(b)
      if (b?.homesteadId) {
        const all = await repo.listHomesteads({ publishedOnly: true })
        if (live) setFrom(all.find((h) => h.id === b.homesteadId) ?? null)
      } else setFrom(null)
    }).catch(() => live && setBulletin(null))
    return () => { live = false }
  }, [homestead.neighbourhood])

  async function save(next: string) {
    const check = checkBulletin(next)
    if (!check.ok) { setError(check.error); return }
    try {
      await repo.setBulletin(homestead.id, check.value)
      const b = await repo.getBulletin(homestead.neighbourhood)
      setBulletin(b); setFrom(b ? homestead : null); setEditing(false); setError('')
    } catch (err) { setError(errText(err, 'Could not pin that note. Please try again.')) }
  }

  if (bulletin === undefined) return <div className="skeleton h-16" role="status" aria-label="Loading bulletin board" />
  if (!bulletin && !owner) return null
  return (
    <section aria-labelledby={`bb-${homestead.id}`} className="hs-card bg-white p-5 @2xl:p-6">
      <h2 id={`bb-${homestead.id}`} className="mb-2 inline-flex items-center gap-2 text-xl uppercase" style={{ fontFamily: 'var(--hs-heading)' }}><Megaphone aria-hidden size={22} /> {hoodName} bulletin</h2>
      {bulletin ? (
        <p className="rounded-chunk border-[3px] border-ink bg-[var(--hs-tint)] p-3 break-words">
          {bulletin.note}
          <span className="mt-1 block text-sm text-neutral-700">
            Pinned {friendlyTime(bulletin.updatedAt)}{from && <> by <Link to={addr(from)} className="inline-flex min-h-11 items-center font-bold underline">/{from.neighbourhood}/{from.name}</Link></>}
          </span>
        </p>
      ) : <p className="rounded-chunk bg-neutral-100 p-3 text-center">Nothing pinned in {hoodName} yet.</p>}
      {owner && !editing && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-paper" onClick={() => { setNote(bulletin?.note ?? ''); setEditing(true) }}>{bulletin ? 'Replace the note' : 'Pin a note'}</button>
          {bulletin && <button type="button" className="btn btn-paper" onClick={() => save('')}>Clear</button>}
        </div>
      )}
      {owner && editing && (
        <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); void save(note) }} noValidate>
          <label htmlFor={`bb-n-${homestead.id}`} className="font-display text-xs uppercase">Note for the whole neighbourhood</label>
          <textarea id={`bb-n-${homestead.id}`} className="field" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-sm text-neutral-700">{note.length}/{BULLETIN_MAX}. This replaces whatever is pinned now.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-brick">Pin it</button>
            <button type="button" className="btn btn-paper" onClick={() => { setEditing(false); setError('') }}>Cancel</button>
          </div>
        </form>
      )}
      <p role="status" className="mt-2 text-sm font-medium text-red-700">{error}</p>
    </section>
  )
}

/** Neighbours in the same neighbourhood with link direction, to help owners link back. */
function Neighbours({ homestead, all, hoodName }: { homestead: Homestead; all: Homestead[]; hoodName: string }) {
  const owner = repo.isOwner(homestead.id)
  const list = neighbours(all, homestead)
  return (
    <section aria-labelledby={`nb-${homestead.id}`} className="hs-card bg-white p-5 @2xl:p-6">
      <h2 id={`nb-${homestead.id}`} className="mb-2 inline-flex items-center gap-2 text-xl uppercase" style={{ fontFamily: 'var(--hs-heading)' }}><Users aria-hidden size={22} /> Neighbours</h2>
      {list.length === 0 ? (
        <p className="rounded-chunk bg-neutral-100 p-3 text-center">No neighbours in {hoodName} yet.</p>
      ) : (
        <ul className="grid gap-2">
          {list.slice(0, 8).map((n) => (
            <li key={n.homestead.id} className="flex flex-wrap items-center justify-between gap-2">
              <Link to={addr(n.homestead)} className="inline-flex min-h-11 items-center font-bold underline break-all">{n.homestead.title}</Link>
              <span className="flex flex-wrap gap-1">
                {n.mutual && <span className="chip bg-sun">Mutual link</span>}
                {!n.mutual && n.linksToYou && <span className="chip bg-white">Links to {owner ? 'you' : 'this page'}</span>}
                {owner && n.linksToYou && !n.youLinkTo && <span className="chip bg-white">Link back?</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {owner && list.some((n) => n.linksToYou && !n.youLinkTo) && (
        <p className="mt-3 text-sm text-neutral-700">Neighbours marked "Link back?" link to you. Add them to a link list or Top 8 in the builder to make it mutual.</p>
      )}
    </section>
  )
}

/** Random postcard: a short note signed into a random neighbour's guestbook. */
function Postcard({ homestead, all, hoodName }: { homestead: Homestead; all: Homestead[]; hoodName: string }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const owner = repo.isOwner(homestead.id)
  const hasNeighbour = all.some((h) => h.published && h.id !== homestead.id && h.neighbourhood === homestead.neighbourhood)

  async function send(e: FormEvent) {
    e.preventDefault()
    const target = pickPostcardTarget(all, homestead)
    if (!target) { setStatus({ kind: 'err', text: `No neighbours in ${hoodName} yet to send to.` }); return }
    setBusy(true); setStatus(null)
    try {
      await repo.signGuestbook(target.id, `From /${homestead.neighbourhood}/${homestead.name}`.slice(0, 50), postcardMessage(text.trim()))
      setText(''); setStatus({ kind: 'ok', text: `Postcard sent to ${target.title}.` })
    } catch (err) { setStatus({ kind: 'err', text: errText(err, 'Could not send that postcard. Please try again.') }) }
    finally { setBusy(false) }
  }

  if (!owner || !hasNeighbour) return null
  return (
    <section aria-labelledby={`pc-${homestead.id}`} className="hs-card bg-white p-5 @2xl:p-6">
      <h2 id={`pc-${homestead.id}`} className="mb-1 inline-flex items-center gap-2 text-xl uppercase" style={{ fontFamily: 'var(--hs-heading)' }}><Mail aria-hidden size={22} /> Send a postcard</h2>
      <p className="mb-3 text-sm text-neutral-700">Sign a random neighbour's guestbook from your page.</p>
      <form onSubmit={send} noValidate className="grid gap-2">
        <label htmlFor={`pc-t-${homestead.id}`} className="font-display text-xs uppercase">Note to send</label>
        <textarea id={`pc-t-${homestead.id}`} className="field" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-brick" disabled={busy || !text.trim()}><Mail aria-hidden size={18} /> {busy ? 'Sending...' : 'Send to a random neighbour'}</button>
          <p role="status" className={`text-sm font-medium ${status?.kind === 'err' ? 'text-red-700' : ''}`}>{status?.text ?? ''}</p>
        </div>
      </form>
    </section>
  )
}

export default function CommunityExtras({ homestead, hoodName }: { homestead: Homestead; hoodName: string }) {
  const [all, setAll] = useState<Homestead[] | null>(null)
  useEffect(() => {
    let live = true
    repo.listHomesteads({ publishedOnly: true }).then((a) => live && setAll(a)).catch(() => live && setAll([]))
    return () => { live = false }
  }, [homestead.id])
  return (
    <>
      <Passport homestead={homestead} />
      <BulletinBoard homestead={homestead} hoodName={hoodName} />
      {all && <Neighbours homestead={homestead} all={all} hoodName={hoodName} />}
      {all && <Postcard homestead={homestead} all={all} hoodName={hoodName} />}
    </>
  )
}
