import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { blockText } from '../lib/blockText'
import { pageJsonLd } from '../lib/jsonLd'
import { langDir, pageLang } from '../lib/language'
import { useJsonLd } from '../lib/useJsonLd'
import { useMeta } from '../lib/useMeta'
import { usePublishedPage } from '../lib/usePublishedPage'
import NotFound from './NotFound'

/** /:neighbourhood/:name/text: the page as plain, unstyled text. Fast, printable, screen-reader and low-bandwidth friendly. */
export default function TextView() {
  const { neighbourhood = '', name = '' } = useParams()
  const s = usePublishedPage(neighbourhood, name)
  const ready = s.kind === 'ready' ? s : null
  useMeta(ready ? `${ready.page.title} (text only) · Homestead` : 'Text only · Homestead', ready ? `The words and links of ${ready.page.title}, without pictures or styling.` : 'A text-only homestead page.')
  useJsonLd(ready ? pageJsonLd(ready.page, ready.hood, window.location.origin) : null)

  if (s.kind === 'loading') return <div className="mx-auto max-w-prose px-4 py-10" role="status" aria-label="Loading page"><div className="skeleton h-40" /></div>
  if (s.kind === 'missing') return <NotFound address={`/${neighbourhood}/${name}`} />
  const { page, hood, entries } = s
  const lang = pageLang(page.theme)
  const firstHeader = page.blocks.find((b) => b.type === 'header')
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-prose px-4 py-8 text-lg leading-relaxed">
        <p className="mb-6 print:hidden">
          <Link to={`/${hood.slug}/${page.name}`} className="btn btn-paper"><ArrowLeft aria-hidden size={18} /> Full page</Link>
        </p>
        <article lang={lang} dir={langDir(lang)} className="grid gap-6 font-sans [overflow-wrap:anywhere] [&_h1]:font-sans [&_h2]:font-sans [&_h1]:normal-case [&_h2]:normal-case [&_h1]:tracking-normal [&_h2]:tracking-normal">
          <header>
            <h1 className="text-3xl font-bold">{firstHeader?.type === 'header' ? firstHeader.title : page.title}</h1>
            <p className="text-base" lang="en" dir="ltr">/{hood.slug}/{page.name}, in {hood.name}</p>
          </header>
          {page.blocks.map((b) => {
            if (b === firstHeader) {
              return b.subtitle ? <p key={b.id}>{b.subtitle}</p> : null
            }
            const t = blockText(b)
            const isBook = b.type === 'guestbook'
            if (!t.heading && !t.paras.length && !t.links.length && !t.pictures.length && !isBook) return null
            return (
              <section key={b.id} aria-label={t.heading || undefined}>
                {t.heading && <h2 className="mb-2 text-2xl font-bold">{t.heading}</h2>}
                {t.pictures.map((p, i) => <p key={`p${i}`} className="italic">Picture: {p}</p>)}
                {t.paras.map((p, i) => <p key={i} className="whitespace-pre-line [&:not(:first-child)]:mt-3">{p}</p>)}
                {t.links.length > 0 && (
                  <ul className="list-disc ps-6">
                    {t.links.map((l, i) => <li key={i}><a className="inline-flex min-h-11 items-center font-bold underline" href={l.url} rel="noopener noreferrer">{l.label}</a></li>)}
                  </ul>
                )}
                {isBook && (entries.length === 0 ? <p>No one has signed yet.</p> : (
                  <ul className="grid gap-3">
                    {entries.map((e) => (
                      <li key={e.id} className="border-s-4 border-ink ps-3">
                        <p><strong>{e.author}</strong>, <time dateTime={e.createdAt}>{e.createdAt.slice(0, 10)}</time></p>
                        <p className="whitespace-pre-line">{e.message}</p>
                        {e.reply && <p><em>Owner reply:</em> {e.reply}</p>}
                      </li>
                    ))}
                  </ul>
                ))}
              </section>
            )
          })}
        </article>
      </div>
    </div>
  )
}
