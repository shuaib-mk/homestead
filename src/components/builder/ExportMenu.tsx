import { Archive, ChevronDown, FileJson, FileText, Globe2, Package } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

export type ExportKind = 'html' | 'zip' | 'json'

interface Props {
  textPath: string
  boxPath: string
  busy: boolean
  onExport: (kind: ExportKind) => void
}

const item = 'flex min-h-11 w-full items-center gap-2 rounded-chunk px-2 text-left text-sm font-bold no-underline transition-colors duration-150 hover:bg-sun-tint focus-visible:bg-sun-tint active:bg-sun'

/** The arrow beside "Export my page". Menu pattern: arrow keys move, Escape closes and returns focus to the arrow. */
export default function ExportMenu({ textPath, boxPath, busy, onExport }: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])]

  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function onKey(e: React.KeyboardEvent) {
    if (!open) return
    const list = items(); const at = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); list[(at + 1) % list.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(at - 1 + list.length) % list.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); list[list.length - 1]?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }
  const run = (k: ExportKind) => { setOpen(false); trigger.current?.focus(); onExport(k) }

  return (
    <div ref={root} className="relative" onKeyDown={onKey}>
      <button ref={trigger} type="button" className="btn !w-11 !px-0" aria-haspopup="menu" aria-expanded={open} aria-label="More export options" title="More export options" onClick={() => setOpen((v) => !v)}>
        <ChevronDown aria-hidden size={18} className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" aria-label="Export options" className="anim-pop absolute right-0 top-full z-50 mt-2 grid w-64 max-w-[calc(100vw-1.5rem)] max-sm:fixed max-sm:inset-x-3 max-sm:top-auto max-sm:w-auto max-sm:max-w-none gap-0.5 rounded-chunk border-[3px] border-ink bg-white p-1.5 shadow-hard">
          <button type="button" role="menuitem" className={item} disabled={busy} onClick={() => run('html')}><Globe2 aria-hidden size={18} /> One HTML page</button>
          <button type="button" role="menuitem" className={item} disabled={busy} onClick={() => run('zip')}><Archive aria-hidden size={18} /> Zip with README</button>
          <button type="button" role="menuitem" className={item} disabled={busy} onClick={() => run('json')}><FileJson aria-hidden size={18} /> JSON backup only</button>
          <Link role="menuitem" to={textPath} className={item} onClick={() => setOpen(false)}><FileText aria-hidden size={18} /> Text-only version</Link>
          <Link role="menuitem" to={boxPath} className={item} onClick={() => setOpen(false)}><Package aria-hidden size={18} /> Print the moving-box label</Link>
        </div>
      )}
    </div>
  )
}
