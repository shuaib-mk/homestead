import { FileUp, KeyRound } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { RepoError, repo } from '../../lib/repo'

/** "I have an edit key": paste the key or open the key file, and this browser becomes an owner again. */
export default function RestoreKey({ onRestored }: { onRestored: (address: { neighbourhood: string; name: string }) => void }) {
  const id = useId()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function use(raw: string) {
    setBusy(true); setError('')
    try {
      onRestored(await repo.restoreEditKey(raw))
    } catch (e) {
      setError(e instanceof RepoError ? e.message : 'Could not check the key. Please try again.')
    } finally { setBusy(false) }
  }
  function submit(e: FormEvent) { e.preventDefault(); void use(text) }

  return (
    <form onSubmit={submit} className="mx-auto mt-8 grid max-w-md gap-3 rounded-chunk border-[3px] border-ink bg-white p-4 text-left shadow-hard-sm" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="flex items-center gap-2 text-lg uppercase"><KeyRound aria-hidden size={20} /> I have an edit key</h2>
      <div>
        <label htmlFor={`${id}-key`} className="mb-1 block font-display text-xs uppercase">Paste your edit key</label>
        <textarea id={`${id}-key`} className="field min-h-24 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder="homestead-key:1:..." aria-describedby={`${id}-err`} spellCheck={false} autoComplete="off" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-brick" disabled={busy || !text.trim()}>{busy ? 'Checking...' : 'Use this key'}</button>
        <label htmlFor={`${id}-file`} className="btn btn-paper cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2"><FileUp aria-hidden size={18} /> Open key file
          <input id={`${id}-file`} type="file" accept=".txt,text/plain" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const t = (await f.text()).slice(0, 4000); setText(t); void use(t) } }} />
        </label>
      </div>
      <p id={`${id}-err`} role="alert" className="text-sm font-bold text-red-700 empty:hidden">{error}</p>
      <p className="text-sm text-neutral-700">The key is checked against the scrambled copy kept with the page, then saved in this browser only.</p>
    </form>
  )
}
