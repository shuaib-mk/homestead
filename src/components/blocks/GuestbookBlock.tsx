import { Eye, EyeOff, MessageSquareReply, Pin, PinOff, Trash2, PenLine, Mail } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AUTHOR_MAX, MESSAGE_MAX, toPlainText, checkEntry, friendlyTime } from '../../lib/guestbook'
import { RepoError, repo } from '../../lib/repo'
import type { GuestbookEntry } from '../../types'
import { REPLY_MAX, isPostcard, orderEntries, unseenCount, visibleEntries } from '../../lib/community'
import { getStamp } from './stamps'
import EmptyState from './EmptyState'
import type { BlockCtx } from './types'
import { parseJsonOr } from '../../lib/safeJson'

/** Reactions offered on entries. The server accepts any of the 12 stamps. */
const REACTIONS = ['heart', 'star', 'flame', 'music', 'coffee']
const REACTED_KEY = 'homestead:v1:reacted'
const reactedSet = (): Set<string> => {
  try { const v = parseJsonOr<unknown>(localStorage.getItem(REACTED_KEY), []); return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []) } catch { return new Set() }
}
const rememberReaction = (k: string) => {
  try { localStorage.setItem(REACTED_KEY, JSON.stringify([...reactedSet(), k])) } catch { /* in-session state still shows it */ }
}

export default function GuestbookBlock({ heading, ctx }: { heading: string; ctx: BlockCtx }) {
  const hid = ctx.homestead.id
  const owner = repo.isOwner(hid)
  const [entries, setEntries] = useState<GuestbookEntry[] | null>(null)
  const [freshId, setFreshId] = useState<string | null>(null)
  const [author, setAuthor] = useState('')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<{ author?: string; message?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [thanks, setThanks] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [replyId, setReplyId] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [reacted, setReacted] = useState<Set<string>>(() => reactedSet())
  const [showHidden, setShowHidden] = useState(false)
  // Where focus goes once a delete or a confirm step has re-rendered: an entry id, or 'form' for the name field.
  const [focusTarget, setFocusTarget] = useState<{ id: string; kind: 'delete' | 'confirm' | 'form' } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!focusTarget) return
    const { id, kind } = focusTarget
    const el = kind === 'form'
      ? document.getElementById(`gb-a-${hid}`)
      : root.current?.querySelector<HTMLElement>(`[data-gb-entry="${CSS.escape(id)}"] [data-gb-${kind}]`)
    el?.focus()
    setFocusTarget(null)
  }, [focusTarget, hid])

  useEffect(() => {
    let live = true
    repo.listGuestbook(hid).then((e) => live && setEntries(e))
    return () => { live = false }
  }, [hid])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setThanks(false)
    const check = checkEntry(author, message)
    if (!check.ok) { setErrors({ [check.field]: check.error }); return }
    setErrors({}); setBusy(true)
    try {
      const entry = await repo.signGuestbook(hid, author, message)
      setEntries((prev) => [entry, ...(prev ?? [])])
      setFreshId(entry.id); setMessage(''); setThanks(true)
    } catch (err) {
      setErrors({ form: err instanceof RepoError ? err.message : 'Something went wrong. Please try again.' })
    } finally { setBusy(false) }
  }

  async function remove(id: string) {
    try {
      await repo.deleteGuestbookEntry(id, hid)
      const ids = (shown ?? []).map((x) => x.id)
      const i = ids.indexOf(id)
      const next = ids[i + 1] ?? ids[i - 1]
      setEntries((prev) => (prev ?? []).filter((x) => x.id !== id))
      setFocusTarget(next ? { id: next, kind: 'delete' } : { id: '', kind: 'form' })
      setStatus('Entry deleted.')
    } catch {
      setErrors({ form: 'Could not delete that entry. Please try again.' })
    }
    setConfirmId(null)
  }

  const patch = (id: string, p: Partial<GuestbookEntry>) => setEntries((prev) => (prev ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)))

  async function flag(id: string, flags: { seen?: boolean; hidden?: boolean; pinned?: boolean }) {
    try { await repo.setEntryFlags(id, hid, flags); patch(id, flags) }
    catch (err) { setErrors({ form: err instanceof RepoError ? err.message : 'Could not update that entry.' }) }
  }

  async function saveReply(id: string) {
    try {
      await repo.replyToEntry(id, hid, replyText)
      const text = replyText.trim()
      patch(id, { reply: text || undefined, repliedAt: text ? new Date().toISOString() : undefined, seen: true })
      setReplyId(null); setReplyText('')
    } catch (err) { setErrors({ form: err instanceof RepoError ? err.message : 'Could not save that reply.' }) }
  }

  async function react(id: string, stamp: string) {
    const k = `${id}:${stamp}`
    if (reacted.has(k)) return
    try {
      const n = await repo.reactToEntry(id, stamp)
      rememberReaction(k); setReacted((r) => new Set(r).add(k))
      setEntries((prev) => (prev ?? []).map((x) => (x.id === id ? { ...x, reactions: { ...x.reactions, [stamp]: n } } : x)))
    } catch (err) { setErrors({ form: err instanceof RepoError ? err.message : 'Could not add that reaction.' }) }
  }

  const shown = entries === null ? null : orderEntries(owner && showHidden ? entries : visibleEntries(entries))
  const hiddenCount = entries?.filter((x) => x.hidden).length ?? 0
  const fresh = entries ? unseenCount(entries) : 0

  return (
    <section aria-labelledby={`gb-${ctx.homestead.id}`} className="hs-card bg-white p-5 @2xl:p-6">
      <h2 id={`gb-${ctx.homestead.id}`} className="mb-4 text-xl uppercase" style={{ fontFamily: 'var(--hs-heading)' }}>{heading}</h2>

      <form onSubmit={submit} noValidate className="grid gap-3 rounded-chunk border-[3px] border-dashed border-ink p-4">
        <div>
          <label htmlFor={`gb-a-${hid}`} className="mb-1 block font-display text-xs uppercase">Your name</label>
          <input id={`gb-a-${hid}`} className="field" value={author} maxLength={AUTHOR_MAX} autoComplete="nickname"
            onChange={(e) => setAuthor(e.target.value)} aria-invalid={!!errors.author} aria-describedby={errors.author ? `gb-ae-${hid}` : undefined} />
          {errors.author && <p id={`gb-ae-${hid}`} className="mt-1 text-sm font-medium text-red-700">{errors.author}</p>}
        </div>
        <div>
          <label htmlFor={`gb-m-${hid}`} className="mb-1 block font-display text-xs uppercase">Message</label>
          <textarea id={`gb-m-${hid}`} className="field min-h-24" rows={3} value={message}
            onChange={(e) => setMessage(e.target.value)} aria-invalid={!!errors.message} aria-describedby={errors.message ? `gb-me-${hid}` : undefined} />
          <div className="mt-1 flex justify-between gap-2 text-sm">
            <span id={`gb-me-${hid}`} className="font-medium text-red-700">{errors.message}</span>
            <span className={toPlainText(message).length > MESSAGE_MAX ? 'font-medium text-red-700' : 'text-neutral-600'}>{toPlainText(message).length}/{MESSAGE_MAX}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-brick" disabled={busy}><PenLine aria-hidden size={18} /> {busy ? 'Signing...' : 'Sign the guestbook'}</button>
          <p role="status" className="text-sm font-medium">
            {errors.form ? <span className="text-red-700">{errors.form}</span> : thanks ? 'Thanks for signing!' : ''}
          </p>
        </div>
      </form>

      <div className="mt-5" aria-live="polite" ref={root}>
        <p role="status" className="sr-only">{status}</p>
        {entries === null && <div className="skeleton h-24" role="status" aria-label="Loading guestbook" />}
        {owner && entries !== null && (
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <p className="text-sm font-medium" role="status">{fresh === 0 ? 'No new entries.' : `${fresh} new ${fresh === 1 ? 'entry' : 'entries'}.`}</p>
            {fresh > 0 && (
              <button type="button" className="btn btn-paper" onClick={() => entries.filter((x) => !x.seen && !x.hidden).forEach((x) => flag(x.id, { seen: true }))}>
                <Eye aria-hidden size={16} /> Mark all seen
              </button>
            )}
            {hiddenCount > 0 && (
              <button type="button" className="btn btn-paper" aria-pressed={showHidden} onClick={() => setShowHidden((v) => !v)}>
                {showHidden ? 'Hide' : 'Show'} {hiddenCount} hidden
              </button>
            )}
          </div>
        )}
        {shown !== null && shown.length === 0 && (
          <EmptyState icon={PenLine}>No one has signed yet. Be the first.</EmptyState>
        )}
        {shown !== null && shown.length > 0 && (
          <ul className="grid gap-3">
            {shown.map((en) => (
              <li key={en.id} data-gb-entry={en.id} className={`rounded-chunk border-[3px] border-ink bg-[var(--hs-tint)] p-3 ${en.id === freshId ? 'anim-stamp' : ''} ${en.hidden ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-display text-sm uppercase break-all">
                    {en.pinned && <Pin aria-label="Pinned" size={14} className="mr-1 inline" />}
                    {isPostcard(en) && <Mail aria-label="Postcard" size={14} className="mr-1 inline" />}
                    {en.author}
                    {owner && !en.seen && !en.hidden && <span className="chip ml-2 bg-sun align-middle">New</span>}
                    {owner && en.hidden && <span className="chip ml-2 bg-white align-middle">Hidden</span>}
                  </p>
                  <time dateTime={en.createdAt} className="text-sm text-neutral-700">{friendlyTime(en.createdAt)}</time>
                </div>
                <p className="mt-1 whitespace-pre-line break-words">{en.message}</p>
                {en.reply && (
                  <p className="mt-2 rounded-chunk border-[3px] border-ink bg-white p-2 text-sm">
                    <span className="font-display text-xs uppercase">Owner reply:</span> <span className="whitespace-pre-line break-words">{en.reply}</span>
                  </p>
                )}
                {!en.hidden && (
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`React to ${en.author}'s entry`}>
                    {REACTIONS.map((sid) => {
                      const def = getStamp(sid)!
                      const n = en.reactions?.[sid] ?? 0
                      const done = reacted.has(`${en.id}:${sid}`)
                      return (
                        <button key={sid} type="button" className="btn btn-paper min-w-11" aria-pressed={done} disabled={done}
                          onClick={() => react(en.id, sid)} aria-label={`${def.label} reaction${n ? `, ${n}` : ''}`}>
                          <def.Icon aria-hidden size={16} />{n > 0 && <span className="text-sm">{n}</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
                {owner && replyId === en.id && (
                  <div className="mt-2 grid gap-2">
                    <label htmlFor={`gb-r-${en.id}`} className="font-display text-xs uppercase">Your reply</label>
                    <textarea id={`gb-r-${en.id}`} className="field" rows={2} value={replyText} maxLength={REPLY_MAX} onChange={(e) => setReplyText(e.target.value)} />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn btn-brick" onClick={() => saveReply(en.id)}>Save reply</button>
                      <button type="button" className="btn btn-paper" onClick={() => setReplyId(null)}>Cancel</button>
                    </div>
                  </div>
                )}
                {owner && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {!en.seen && !en.hidden && (
                      <button type="button" className="btn btn-paper" onClick={() => flag(en.id, { seen: true })} aria-label={`Mark entry from ${en.author} as seen`}><Eye aria-hidden size={16} /> Seen</button>
                    )}
                    <button type="button" className="btn btn-paper" onClick={() => flag(en.id, { pinned: !en.pinned })}>
                      {en.pinned ? <PinOff aria-hidden size={16} /> : <Pin aria-hidden size={16} />} {en.pinned ? 'Unpin' : 'Pin'}<span className="sr-only"> entry from {en.author}</span>
                    </button>
                    <button type="button" className="btn btn-paper" onClick={() => flag(en.id, { hidden: !en.hidden })}>
                      {en.hidden ? <Eye aria-hidden size={16} /> : <EyeOff aria-hidden size={16} />} {en.hidden ? 'Unhide' : 'Hide'}<span className="sr-only"> entry from {en.author}</span>
                    </button>
                    <button type="button" className="btn btn-paper" onClick={() => { setReplyId(en.id); setReplyText(en.reply ?? '') }}>
                      <MessageSquareReply aria-hidden size={16} /> {en.reply ? 'Edit reply' : 'Reply'}<span className="sr-only"> to {en.author}</span>
                    </button>
                    {confirmId === en.id ? (
                      <>
                        <button type="button" data-gb-confirm className="btn btn-brick" onClick={() => remove(en.id)}>Yes, delete</button>
                        <button type="button" className="btn btn-paper" onClick={() => { setConfirmId(null); setFocusTarget({ id: en.id, kind: 'delete' }) }}>Keep it</button>
                      </>
                    ) : (
                      <button type="button" data-gb-delete className="btn btn-paper" onClick={() => { setConfirmId(en.id); setFocusTarget({ id: en.id, kind: 'confirm' }) }} aria-label={`Delete entry from ${en.author}`}>
                        <Trash2 aria-hidden size={16} /> Delete
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
