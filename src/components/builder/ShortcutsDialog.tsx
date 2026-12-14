import { Keyboard, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

export const SHORTCUTS: { keys: string; does: string }[] = [
  { keys: 'Ctrl or Cmd + Z', does: 'Undo' },
  { keys: 'Ctrl or Cmd + Shift + Z', does: 'Redo (Ctrl + Y also works)' },
  { keys: 'Alt + Arrow up', does: 'Move the selected block up' },
  { keys: 'Alt + Arrow down', does: 'Move the selected block down' },
  { keys: 'Ctrl or Cmd + D', does: 'Duplicate the selected block' },
  { keys: 'Space on a drag handle', does: 'Pick up a block, then Arrow keys to move it and Space to drop' },
  { keys: '?', does: 'Show this list (when you are not typing in a field)' },
  { keys: 'Esc', does: 'Close this list' },
]

export default function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="shortcuts-h" className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-chunk border-[3px] border-ink bg-white p-0 shadow-hard backdrop:bg-ink/60">
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="shortcuts-h" className="flex items-center gap-2 text-lg uppercase"><Keyboard aria-hidden size={20} /> Keyboard shortcuts</h2>
          <button type="button" className="btn btn-paper !px-3" onClick={onClose} aria-label="Close shortcuts"><X aria-hidden size={18} /></button>
        </div>
        <dl className="grid gap-2">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="grid gap-1 border-b-2 border-ink/20 pb-2 last:border-b-0 sm:grid-cols-[13rem_1fr]">
              <dt className="font-display text-xs uppercase">{s.keys}</dt>
              <dd className="text-sm">{s.does}</dd>
            </div>
          ))}
        </dl>
      </div>
    </dialog>
  )
}
