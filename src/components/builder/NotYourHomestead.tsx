import { Copy, Eye, Lock, Plus } from 'lucide-react'
import { Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { repo } from '../../lib/repo'

const RestoreKey = lazy(() => import('./RestoreKey'))

/** Read-only screen shown at /build/... to anyone who does not hold the page's edit key. It renders no editing tools. */
export default function NotYourHomestead({ neighbourhood, name, onRestored }: {
  neighbourhood: string
  name: string
  onRestored: (address: { neighbourhood: string; name: string }) => void
}) {
  const address = `/${neighbourhood}/${name}`
  return (
    <section className="mx-auto max-w-xl px-4 py-14 text-center" aria-labelledby="not-yours-h">
      <Lock aria-hidden size={40} className="mx-auto mb-3" />
      <h1 id="not-yours-h" className="t-h1 uppercase">This is not your homestead</h1>
      <p className="t-lead mt-3">{address} can only be edited by the browser that claimed it, or by someone holding its edit key. You can still look around.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={address} className="btn btn-paper"><Eye aria-hidden size={18} /> View this page</Link>
        <Link to={`/new?copy=${neighbourhood}/${name}`} className="btn btn-paper"><Copy aria-hidden size={18} /> Make a copy to my own address</Link>
        <Link to="/new" className="btn btn-brick"><Plus aria-hidden size={18} /> Claim your own address</Link>
      </div>
      {repo.mode === 'demo' && (
        <p className="mx-auto mt-6 max-w-md rounded-chunk border-2 border-ink bg-sun-tint px-3 py-2 text-left text-sm" data-testid="demo-honesty">
          This is the demo, so pages live in the browser that made them. Nobody else&apos;s demo data can reach yours. The same ownership check runs here as with a real database.
        </p>
      )}
      <Suspense fallback={<div className="skeleton mx-auto mt-8 h-48 max-w-md" role="status" aria-label="Loading" />}>
        <RestoreKey onRestored={onRestored} />
      </Suspense>
    </section>
  )
}
