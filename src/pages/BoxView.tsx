import { ArrowLeft, Package, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import QrCode from '../components/builder/QrCode'
import { blockSummary } from '../lib/blockText'
import { useMeta } from '../lib/useMeta'
import { usePublishedPage } from '../lib/usePublishedPage'
import NotFound from './NotFound'

/** /:neighbourhood/:name/box: a printable moving-box label for the page, with a QR code of its address. */
export default function BoxView() {
  const { neighbourhood = '', name = '' } = useParams()
  const s = usePublishedPage(neighbourhood, name)
  useMeta(s.kind === 'ready' ? `Moving box: ${s.page.title} · Homestead` : 'Moving box · Homestead', 'A printable moving-box label for a homestead page.')

  if (s.kind === 'loading') return <div className="mx-auto max-w-2xl px-4 py-10" role="status" aria-label="Loading page"><div className="skeleton h-96" /></div>
  if (s.kind === 'missing') return <NotFound address={`/${neighbourhood}/${name}`} />
  const { page, hood, entries, views } = s
  const url = `${window.location.origin}/${hood.slug}/${page.name}`
  const packed = new Date().toISOString().slice(0, 10)
  return (
    <div className="bg-paper px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto mb-5 flex max-w-2xl flex-wrap gap-2 print:hidden">
        <Link to={`/${hood.slug}/${page.name}`} className="btn btn-paper"><ArrowLeft aria-hidden size={18} /> Back to the page</Link>
        <button type="button" className="btn btn-brick" onClick={() => window.print()}><Printer aria-hidden size={18} /> Print this label</button>
      </div>
      <article aria-labelledby="box-title" className="mx-auto max-w-2xl overflow-hidden rounded-chunk border-4 border-ink bg-white shadow-hard print:shadow-none">
        <div className="hs-hazard h-5 border-b-4 border-ink" aria-hidden />
        <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto] sm:p-7">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 font-display text-sm uppercase"><Package aria-hidden size={18} /> Moving box</p>
            <h1 id="box-title" className="mt-2 break-words text-3xl uppercase">{page.title}</h1>
            <dl className="mt-4 grid gap-2 text-lg">
              <div><dt className="font-display text-xs uppercase">From</dt><dd className="break-all font-bold">/{hood.slug}/{page.name}, {hood.name}</dd></div>
              <div><dt className="font-display text-xs uppercase">Live at</dt><dd className="break-all">{url}</dd></div>
              <div><dt className="font-display text-xs uppercase">Packed</dt><dd><time dateTime={packed}>{packed}</time></dd></div>
            </dl>
          </div>
          <div className="justify-self-center text-center">
            <QrCode text={url} label={`QR code linking to ${url}`} size={180} />
            <p className="mt-1 font-display text-xs uppercase">Scan to visit</p>
          </div>
        </div>
        <div className="border-t-4 border-dashed border-ink p-5 sm:p-7">
          <h2 className="mb-2 text-xl uppercase">Contents</h2>
          {page.blocks.length === 0 ? <p>This box is empty.</p> : (
            <ol className="grid list-decimal gap-1 ps-6 sm:grid-cols-2">
              {page.blocks.map((b) => <li key={b.id} className="break-words">{blockSummary(b)}</li>)}
            </ol>
          )}
          <p className="mt-4">{entries.length} guestbook {entries.length === 1 ? 'signature' : 'signatures'} and {views.toLocaleString('en')} visitors so far.</p>
        </div>
        <p className="border-t-4 border-ink bg-ink p-3 text-center font-display text-sm uppercase text-paper">This side up. Handle with care.</p>
      </article>
    </div>
  )
}
