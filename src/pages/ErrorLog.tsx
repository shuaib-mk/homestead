import { useState } from 'react'
import { Bug, Home } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Mailbox } from '../components/art'
import { clearErrors, readErrors } from '../lib/errorLog'
import { useMeta } from '../lib/useMeta'

export default function ErrorLog() {
  useMeta('Error log · Homestead', 'Errors recorded on this device only. Nothing is sent anywhere.')
  const [items, setItems] = useState(() => readErrors().slice().reverse())
  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="t-h1 inline-flex items-center gap-3 uppercase"><Bug aria-hidden size={36} /> Error log</h1>
      <p className="mt-1">Errors this browser hit while running Homestead. They are stored on this device only (up to 50) and are never sent anywhere.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="btn btn-paper" disabled={!items.length} onClick={() => { clearErrors(); setItems([]) }}>Clear log</button>
        <Link to="/" className="btn btn-paper"><Home aria-hidden size={18} /> Home</Link>
      </div>
      {items.length === 0 ? (
        <div className="card mt-6 grid justify-items-center gap-3 p-8 text-center" role="status">
          <Mailbox aria-hidden className="h-20 w-16" />
          <p className="t-h3">Nothing has gone wrong here. Good.</p>
          <Link to="/explore" className="btn btn-brick">Explore the neighbourhoods</Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((e, i) => (
            <li key={`${e.at}-${i}`} className="card p-4">
              <p className="flex flex-wrap items-center gap-2"><span className="chip bg-sun">{e.source}</span><time className="text-sm" dateTime={e.at}>{new Date(e.at).toLocaleString()}</time></p>
              <p className="mt-2 break-words font-bold">{e.message}</p>
              {e.stack && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs">{e.stack}</pre>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
