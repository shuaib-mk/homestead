import { Check, Copy, Loader2, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { HouseMark, Skyline } from '../components/art'
import { NEIGHBOURHOODS, getNeighbourhood } from '../data/neighbourhoods'
import { RepoError, repo } from '../lib/repo'
import { parseCopyParam, remixInto } from '../lib/remix'
import { TEMPLATES, getTemplate, type TemplateId } from '../lib/starter'
import { useMeta } from '../lib/useMeta'
import { NAME_MAX, validateName } from '../lib/validateName'
import type { Homestead, NeighbourhoodSlug } from '../types'

type Avail = { s: 'idle' } | { s: 'checking' } | { s: 'invalid'; error: string } | { s: 'taken' } | { s: 'free' }

/** Tiny wireframe so each starting point is recognisable at a glance. Decorative. */
function TemplateSketch({ id, colors }: { id: TemplateId; colors: string[] }) {
  const bar = 'rounded-sm border-2 border-ink'
  return (
    <span aria-hidden className="hidden overflow-hidden rounded-chunk border-2 border-ink bg-white p-1.5 sm:block">
      <span className={`${bar} mb-1 block h-4`} style={{ background: colors[0] }} />
      {id === 'photos' ? (
        <span className="grid grid-cols-3 gap-1">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={`${bar} block h-5`} style={{ background: colors[i % 3] }} />)}</span>
      ) : id === 'band' ? (
        <span className="grid gap-1"><span className={`${bar} block h-3`} style={{ background: colors[1] }} /><span className={`${bar} block h-3 w-2/3`} style={{ background: colors[2] }} /><span className="block h-3 border-y-2 border-dashed border-ink" /></span>
      ) : id === 'recipe' ? (
        <span className="grid grid-cols-[2fr_3fr] gap-1"><span className={`${bar} block h-10`} style={{ background: colors[2] }} /><span className="grid gap-1"><span className="block h-2 bg-ink" /><span className="block h-2 bg-ink/40" /><span className="block h-2 bg-ink/40" /></span></span>
      ) : id === 'project' ? (
        <span className="grid gap-1"><span className="block h-2 bg-ink" /><span className={`${bar} block h-3 w-1/2`} style={{ background: colors[1] }} /><span className="block h-2 bg-ink/40" /><span className="block h-2 w-3/4 bg-ink/40" /></span>
      ) : (
        <span className="grid gap-1"><span className="block h-2 bg-ink" /><span className="block h-2 bg-ink/40" /><span className={`${bar} block h-3`} style={{ background: colors[2] }} /></span>
      )}
    </span>
  )
}

export default function Claim() {
  useMeta('Claim your address · Homestead', 'Pick a neighbourhood and a name, and claim your own address on Homestead.')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [slug, setSlug] = useState<NeighbourhoodSlug>(() => getNeighbourhood(params.get('hood') ?? '')?.slug ?? 'soho')
  const [name, setName] = useState('')
  const [avail, setAvail] = useState<Avail>({ s: 'idle' })
  const [tpl, setTpl] = useState<TemplateId>('starter')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ slug: NeighbourhoodSlug; name: string } | null>(null)
  const hood = getNeighbourhood(slug)!
  // /new?copy=soho/some-page: start from a content-only copy of a published page (or a sample).
  const copyRef = parseCopyParam(params.get('copy'))
  const [source, setSource] = useState<Homestead | null | 'loading'>(copyRef ? 'loading' : null)
  useEffect(() => {
    if (!copyRef) return
    let live = true
    repo.getHomestead(copyRef.neighbourhood, copyRef.name).then((h) => live && setSource(h && h.published ? h : null)).catch(() => live && setSource(null))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copyRef?.neighbourhood, copyRef?.name])
  const copying = source && source !== 'loading' ? source : null

  useEffect(() => {
    if (!name) { setAvail({ s: 'idle' }); return }
    const v = validateName(name)
    if (!v.ok) { setAvail({ s: 'invalid', error: v.error }); return }
    setAvail({ s: 'checking' })
    let live = true
    const t = setTimeout(() => {
      repo.isNameAvailable(slug, name).then((ok) => live && setAvail(ok ? { s: 'free' } : { s: 'taken' }))
        .catch(() => live && setAvail({ s: 'invalid', error: 'Could not check that name. Please try again.' }))
    }, 200)
    return () => { live = false; clearTimeout(t) }
  }, [name, slug])

  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => navigate(`/build/${done.slug}/${done.name}`), 1800)
    return () => clearTimeout(t)
  }, [done, navigate])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (avail.s !== 'free' || busy) return
    setBusy(true); setError('')
    try {
      let h = await repo.createHomestead(slug, name)
      const t = getTemplate(tpl)
      if (copying) h = await repo.saveHomestead(remixInto(h, copying))
      else if (t && t.id !== 'starter') h = await repo.saveHomestead({ ...h, theme: t.theme(slug), blocks: t.blocks(name) })
      setDone({ slug: h.neighbourhood, name: h.name })
    } catch (err) {
      setError(err instanceof RepoError ? err.message : 'Something went wrong. Please try again.')
      setAvail({ s: 'taken' })
    } finally { setBusy(false) }
  }

  const message =
    avail.s === 'invalid' ? avail.error :
    avail.s === 'taken' ? `That name is taken in ${hood.name}. Try another, or pick a different neighbourhood.` :
    avail.s === 'free' ? `Good news: /${slug}/${name} is free.` :
    avail.s === 'checking' ? 'Checking the address book...' : `${3}-${NAME_MAX} characters: lowercase letters, numbers and hyphens.`
  const bad = avail.s === 'invalid' || avail.s === 'taken'

  const steps = [
    { n: 1, label: 'Neighbourhood', ok: true },
    { n: 2, label: 'Name', ok: avail.s === 'free' },
    { n: 3, label: 'Template', ok: avail.s === 'free' },
  ]
  const current = avail.s === 'free' ? 3 : name ? 2 : 1

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="t-h1 uppercase">Claim your address</h1>
      <p className="t-lead mt-2">Pick a neighbourhood, pick a name. It takes ten seconds and costs nothing.</p>
      {repo.mode === 'demo' && <p className="mt-2 text-sm text-neutral-700" data-testid="demo-note">This is a demo: your page is saved in this browser only, so it is not shared with other visitors and nobody else can change it. Edit access still works the way it does with a real database: you hold the key.</p>}

      {copyRef && (
        <div role="status" className="card mt-5 flex items-start gap-3 bg-sky-tint p-3 text-sm" data-testid="copy-banner">
          <Copy aria-hidden size={20} className="mt-0.5 shrink-0" />
          <p>
            {source === 'loading' ? 'Looking up the page you want to copy...' : copying
              ? <>You are copying the blocks, theme and title of <strong>/{copying.neighbourhood}/{copying.name}</strong>. The guestbook, counter and edit history are not copied, and the original stays as it is. Your copy stays a draft until you publish it.</>
              : <>The page /{copyRef.neighbourhood}/{copyRef.name} could not be found or is not published, so you will start from a template instead.</>}
          </p>
        </div>
      )}

      <ol className="mt-6 flex items-center gap-2" aria-label="Progress">
        {steps.map((st, i) => (
          <li key={st.n} className="flex items-center gap-2" aria-current={current === st.n ? 'step' : undefined}>
            <span className={`grid h-9 w-9 place-items-center rounded-full border-[3px] border-ink font-display text-sm transition-colors duration-200 ${st.ok && current > st.n ? 'bg-moss' : current === st.n ? 'bg-sun' : 'bg-white'}`}>
              {st.ok && current > st.n ? <Check aria-hidden size={18} /> : st.n}
            </span>
            <span className="t-label sr-only sm:not-sr-only">{st.label}</span>
            {i < steps.length - 1 && <span aria-hidden className="h-1 w-6 border-y-2 border-ink bg-ink sm:w-12" />}
          </li>
        ))}
      </ol>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
      <form onSubmit={submit} className="grid gap-10" noValidate>
        <fieldset>
          <legend className="t-label mb-3 text-sm">1. Choose a neighbourhood</legend>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3">
            {NEIGHBOURHOODS.map((n) => (
              <label key={n.slug} className={`card hood-${n.slug} relative flex min-h-11 cursor-pointer flex-col overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 ${slug === n.slug ? 'bg-sun ring-4 ring-ink ring-offset-2 ring-offset-paper' : ''}`}>
                <input type="radio" name="hood" value={n.slug} checked={slug === n.slug} onChange={() => setSlug(n.slug)} className="sr-only" />
                <Skyline hood={n.slug} className="block aspect-[3/1] w-full border-b-[3px] border-ink" style={{ background: n.palette[4] }} />
                <span className="flex flex-col gap-0.5 p-2.5">
                  <span className="font-display text-[clamp(.6rem,3vw,.75rem)] uppercase tracking-tighter [overflow-wrap:anywhere]">{n.name}</span>
                  <span className="hidden text-xs leading-snug sm:block">{n.tagline}</span>
                </span>
                {slug === n.slug && <span aria-hidden className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-sun"><Check size={14} /></span>}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="name" className="t-label mb-2 block text-sm">2. Choose a name</label>
          <input id="name" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false}
            aria-invalid={bad} aria-describedby="name-help" maxLength={40} placeholder="your-name" />
          <p id="name-help" role="status" className={`mt-2 flex items-start gap-2 rounded-chunk border-2 px-3 py-2 text-sm font-medium ${bad ? 'border-red-700 bg-red-50 text-red-800' : avail.s === 'free' ? 'border-emerald-800 bg-emerald-50 text-emerald-900' : 'border-transparent text-neutral-700'}`}>
            {avail.s === 'checking' && <Loader2 aria-hidden size={18} className="mt-0.5 shrink-0 animate-spin" />}
            {avail.s === 'free' && <Check aria-hidden size={18} className="mt-0.5 shrink-0" />}
            {bad && <X aria-hidden size={18} className="mt-0.5 shrink-0" />}
            <span>{message}</span>
          </p>
          <div aria-hidden data-testid="claim-sign-compact" className="mt-3 rounded-chunk border-[3px] border-ink px-3 py-2 text-center shadow-hard-sm lg:hidden" style={{ background: hood.palette[3], color: '#fff' }}>
            <p className="text-xs uppercase opacity-80">homestead.app/{slug}/</p>
            <p className="break-all font-display text-base leading-tight">{name || 'your-name'}</p>
          </div>
        </div>

        {!copying && <fieldset>
          <legend className="t-label mb-3 text-sm">3. Pick a starting point</legend>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
              <label key={t.id} className={`card relative flex min-h-11 cursor-pointer flex-col gap-1.5 p-2.5 sm:gap-2 sm:p-3 transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 ${tpl === t.id ? 'bg-sun ring-4 ring-ink ring-offset-2 ring-offset-paper' : ''}`}>
                <input type="radio" name="template" value={t.id} checked={tpl === t.id} onChange={() => setTpl(t.id)} className="sr-only" />
                <TemplateSketch id={t.id} colors={hood.palette} />
                <span className="font-display uppercase">{t.label}</span>
                <span className="text-xs sm:text-sm">{t.description}</span>
                {tpl === t.id && <span aria-hidden className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-white"><Check size={14} /></span>}
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-neutral-700">You can change everything later in the builder.</p>
        </fieldset>}

        <div>
          <button type="submit" className="btn btn-brick" disabled={avail.s !== 'free' || busy || source === 'loading'}>
            {busy ? 'Claiming...' : copying ? 'Claim this address and copy the page' : 'Claim this address'}
          </button>
          {avail.s !== 'free' && !busy && <p className="mt-2 text-sm text-neutral-700">Choose a free name in step 2 to continue.</p>}
          {error && <p role="alert" className="mt-3 font-medium text-red-700">{error}</p>}
        </div>
      </form>

      <aside aria-label="Address preview" className="hidden lg:sticky lg:top-20 lg:block">
        <div className={`hood-${slug} card-lg overflow-hidden`} style={{ background: hood.palette[4] }}>
          <Skyline hood={slug} className="block aspect-[3/1] w-full border-b-[3px] border-ink" />
          <div className="p-4">
            <p className="t-label text-center">Your street sign</p>
            <div className="relative mx-auto mt-3 max-w-[18rem] pb-8">
              <div className="rounded-chunk border-[3px] border-ink px-3 py-3 text-center shadow-hard-sm" style={{ background: hood.palette[3], color: '#fff' }}>
                <p className="text-xs uppercase opacity-80">homestead.app/{slug}/</p>
                <p className="break-all font-display text-lg leading-tight sm:text-xl">{name || 'your-name'}</p>
              </div>
              <span aria-hidden className="absolute bottom-0 left-1/2 h-8 w-3 -translate-x-1/2 border-x-[3px] border-b-[3px] border-ink bg-ink" />
            </div>
            <p className="text-center text-sm">{hood.name}: {hood.vibe}</p>
          </div>
        </div>
      </aside>
      </div>

      {done && (
        <div role="status" className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-ink/90 p-6 anim-pop">
          {Array.from({ length: 56 }, (_, i) => (
            <span key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, background: hood.palette[i % 3], width: `${8 + (i % 4) * 3}px`, height: `${8 + ((i + 1) % 3) * 5}px`, borderRadius: i % 4 === 0 ? '999px' : undefined, border: '2px solid var(--color-ink)', animationDelay: `${(i % 11) * 80}ms` }} />
          ))}
          <div className="card-lg anim-stamp max-w-md p-8 text-center">
            <HouseMark className="mx-auto h-16 w-16" />
            <p className="t-label mt-3">Welcome home</p>
            <h2 className="t-h1 my-2 break-all uppercase">{done.name}</h2>
            <p className="font-display text-sm uppercase">/{done.slug}/{done.name}</p>
            <p className="mt-3">Your address is yours. Unpacking the starter boxes and opening the builder...</p>
          </div>
        </div>
      )}
    </section>
  )
}
