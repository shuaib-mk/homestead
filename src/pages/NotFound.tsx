import { Compass, Hammer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Mailbox, SignPost } from '../components/art'
import { useMeta } from '../lib/useMeta'

export default function NotFound({ address }: { address?: string }) {
  useMeta('Not built yet · Homestead', "This homestead hasn't been built yet. Claim the address or explore the neighbourhoods.")
  return (
    <section className="mx-auto max-w-2xl px-4 py-12 text-center sm:py-16">
      <div className="card relative overflow-hidden p-6 pt-8 sm:p-10">
        <div className="mx-auto mb-4 flex items-end justify-center gap-4" aria-hidden="true">
          <Mailbox className="anim-bob h-28 w-24 -rotate-6" />
          <SignPost className="h-24 w-28" label="?" />
        </div>
        <p className="inline-block max-w-full break-all rounded-chunk border-[3px] border-ink bg-ink px-3 py-1 font-display text-sm uppercase text-paper">{address ?? '404'}</p>
        <h1 className="t-h1 my-3 uppercase">This homestead hasn't been built yet</h1>
        <p className="mx-auto mb-6 max-w-prose">The mailbox is empty and nobody lives at this address. Claim it, or wander the neighbourhoods and find a home that does exist.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/new" className="btn btn-brick"><Hammer aria-hidden size={18} /> Claim an address</Link>
          <Link to="/explore" className="btn btn-paper"><Compass aria-hidden size={18} /> Explore</Link>
        </div>
      </div>
    </section>
  )
}
