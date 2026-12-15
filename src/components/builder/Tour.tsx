import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const STEPS: { title: string; body: string }[] = [
  { title: 'Add blocks', body: 'Your page is a stack of blocks: headings, text, pictures, links, a guestbook. Pick one from "Add a block". On a computer you can also drag a block from that list into your page.' },
  { title: 'Put them where you want', body: 'The + rows between your blocks insert a new block at that spot. Drag the grip handle, or use the arrow buttons, to change the order. Undo is always one click away.' },
  { title: 'Check it on a phone', body: 'The preview updates as you type. Switch between Desktop and Mobile to see both. On a phone, tapping a block opens its editor as a sheet over the page.' },
  { title: 'Publish, then keep a copy', body: 'New pages start as drafts. Publish makes yours visible. Export my page saves one HTML file, and the arrow beside it has the zip, JSON backup and print views. Your edit key lives only in this browser, so back it up under Theme.' },
]

/** First-run walkthrough as a native modal dialog: Escape or Skip closes it for good. Lazy-loaded. */
export default function Tour({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [i, setI] = useState(0)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  const last = i === STEPS.length - 1
  const s = STEPS[i]
  return (
    <dialog ref={ref} onClose={onDone} aria-labelledby="tour-h" data-testid="tour"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-chunk border-[3px] border-ink bg-white p-0 shadow-hard backdrop:bg-ink/60">
      <div className="p-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="t-label text-neutral-700">Quick tour, {i + 1} of {STEPS.length}</p>
          <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={onDone}><X aria-hidden size={16} /> Skip tour</button>
        </div>
        <h2 id="tour-h" className="text-xl uppercase">{s.title}</h2>
        <p className="mt-2" aria-live="polite">{s.body}</p>
        <div aria-hidden className="mt-4 flex gap-1.5">
          {STEPS.map((_, n) => <span key={n} className={`h-2 flex-1 rounded-full border-2 border-ink ${n <= i ? 'bg-brick' : 'bg-paper-2'}`} />)}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="btn btn-paper" onClick={() => setI(i - 1)} disabled={i === 0}><ArrowLeft aria-hidden size={18} /> Back</button>
          {last
            ? <button type="button" className="btn btn-brick" onClick={onDone}><Check aria-hidden size={18} /> Start building</button>
            : <button type="button" className="btn btn-brick" onClick={() => setI(i + 1)}>Next <ArrowRight aria-hidden size={18} /></button>}
        </div>
      </div>
    </dialog>
  )
}
