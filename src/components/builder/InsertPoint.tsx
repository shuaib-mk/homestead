import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import type { BlockType } from '../../types'
import { BLOCK_META } from './blockMeta'

/** MIME type the palette puts on a dragged block type. Only this app's own drags are accepted. */
export const BLOCK_DRAG_MIME = 'application/x-homestead-block'
const QUICK: BlockType[] = ['header', 'text', 'image', 'columns', 'linklist', 'gallery', 'divider', 'guestbook']

interface Props {
  /** Position the new block takes (0 is the top of the page). */
  index: number
  /** Names the neighbour for assistive tech, e.g. "after Heading" or "at the top". */
  where: string
  full: boolean
  onInsert: (type: BlockType, index: number) => void
}

/** A slim "+" row between two blocks. Click for common types, or drop a block dragged from the palette. */
export default function InsertPoint({ index, where, full, onInsert }: Props) {
  const [open, setOpen] = useState(false)
  const [over, setOver] = useState(false)
  const pick = (t: BlockType) => { setOpen(false); onInsert(t, index) }
  const isOurs = (e: React.DragEvent) => e.dataTransfer.types.includes(BLOCK_DRAG_MIME)
  return (
    <li data-insert={index} className="group/ins" onDragOver={(e) => { if (isOurs(e) && !full) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const t = e.dataTransfer.getData(BLOCK_DRAG_MIME) as BlockType; if (isOurs(e) && t in BLOCK_META && !full) { e.preventDefault(); onInsert(t, index) } }}>
      {open ? (
        <div role="group" aria-label={`Insert a block ${where}`} className="anim-pop rounded-chunk border-[3px] border-dashed border-ink bg-sun-tint p-2">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="t-label">Insert {where}</p>
            <button type="button" className="inline-flex size-11 items-center justify-center rounded-chunk transition-colors duration-150 hover:bg-white active:bg-sun" onClick={() => setOpen(false)} aria-label="Cancel insert"><X aria-hidden size={18} /></button>
          </div>
          <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-1.5">
            {QUICK.map((t) => {
              const { label, Icon } = BLOCK_META[t]
              return (
                <li key={t}>
                  <button type="button" onClick={() => pick(t)} aria-label={`Insert ${label} block ${where}`}
                    className="flex min-h-11 w-full items-center gap-2 rounded-chunk border-2 border-ink bg-white px-2 text-left text-[.8rem] font-bold transition-colors duration-150 hover:bg-sun active:bg-sun">
                    <Icon aria-hidden size={16} className="shrink-0" /><span className="truncate">{label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-1.5 text-xs text-neutral-700">More types are in "Add a block" above. They go at the end of the page.</p>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} disabled={full} aria-label={`Insert a block ${where}`} title={full ? 'The page is full' : `Insert a block ${where}`}
          className={`flex min-h-11 w-full items-center gap-2 rounded-chunk text-xs font-bold uppercase transition-colors duration-150 hover:bg-sun-tint active:bg-sun disabled:cursor-not-allowed disabled:opacity-40 ${over ? 'bg-sun' : ''}`}>
          <span aria-hidden className={`h-0.5 flex-1 border-t-2 border-dashed ${over ? 'border-brick' : 'border-ink/40'}`} />
          <span className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2 py-0.5 transition-colors duration-150 ${over ? 'bg-brick text-white' : 'bg-white'}`}><Plus aria-hidden size={14} />{over ? 'Drop here' : 'Insert'}</span>
          <span aria-hidden className={`h-0.5 flex-1 border-t-2 border-dashed ${over ? 'border-brick' : 'border-ink/40'}`} />
        </button>
      )}
    </li>
  )
}
