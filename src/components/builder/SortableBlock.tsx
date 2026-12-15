import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, Copy, GripVertical, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Block } from '../../types'
import { BLOCK_META, blockSummary } from './blockMeta'

interface Props {
  block: Block
  index: number
  count: number
  selected: boolean
  checked: boolean
  onCheck: () => void
  onDuplicate: () => void
  onSelect: () => void
  onMove: (dir: -1 | 1) => void
  onDelete: () => void
}

const iconBtn = 'inline-flex size-11 items-center justify-center rounded-chunk border-[3px] border-ink bg-white transition-[transform,background-color,box-shadow] duration-150 hover:bg-sun active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white'

export default function SortableBlock({ block, index, count, selected, checked, onCheck, onDuplicate, onSelect, onMove, onDelete }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id })
  const [confirming, setConfirming] = useState(false)
  const confirmBtn = useRef<HTMLButtonElement>(null)
  const deleteBtn = useRef<HTMLButtonElement>(null)
  const restore = useRef(false)
  // Swapping the delete button for the confirm pair would drop keyboard focus, so move it explicitly.
  useEffect(() => {
    if (confirming) confirmBtn.current?.focus()
    else if (restore.current) { deleteBtn.current?.focus(); restore.current = false }
  }, [confirming])
  const { label, Icon } = BLOCK_META[block.type]
  const summary = blockSummary(block)

  return (
    <li ref={setNodeRef} data-id={block.id}
      style={{ transform: CSS.Transform.toString(transform), transition: transition ?? 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
      className={`relative rounded-chunk border-[3px] border-ink bg-white p-2 ${selected ? 'shadow-hard bg-[#fff6cf]' : 'shadow-hard-sm'} ${isDragging ? 'z-10 scale-[1.02] opacity-90 shadow-hard' : ''}`}>
      <div className="flex items-center gap-1">
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
          aria-label={`Drag to reorder ${label} block, position ${index + 1} of ${count}`}
          className={`${iconBtn} touch-none cursor-grab active:cursor-grabbing`}>
          <GripVertical aria-hidden size={18} />
        </button>
        <label className={`${iconBtn} cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 ${checked ? '!bg-sun' : ''}`} title="Select for bulk actions">
          <input type="checkbox" checked={checked} onChange={onCheck} aria-label={`Select ${label} block, position ${index + 1}`} className="size-5 cursor-pointer accent-[var(--color-ink)]" />
        </label>
        <button type="button" onClick={onSelect} aria-pressed={selected}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-chunk px-2 text-left transition-colors duration-150 hover:bg-sun/60 active:bg-sun">
          <Icon aria-hidden size={18} className="shrink-0" />
          <span className="min-w-0">
            <span className="block font-display text-xs uppercase">{label}</span>
            <span className="line-clamp-2 block text-sm text-neutral-700 [overflow-wrap:anywhere]">{summary || 'Empty'}</span>
            <span className="sr-only">, edit</span>
          </span>
        </button>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1 pl-12">
        <button type="button" className={iconBtn} onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} block up`}><ArrowUp aria-hidden size={18} /></button>
        <button type="button" className={iconBtn} onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${label} block down`}><ArrowDown aria-hidden size={18} /></button>
        <button type="button" className={iconBtn} onClick={onDuplicate} aria-label={`Duplicate ${label} block`}><Copy aria-hidden size={18} /></button>
        <button type="button" className={iconBtn} onClick={onSelect} aria-label={`Open editor for ${label} block`}><Pencil aria-hidden size={18} /></button>
        {confirming ? (
          <span role="group" aria-label="Confirm delete" className="flex flex-wrap items-center gap-1">
            <button type="button" ref={confirmBtn} className="btn btn-brick !px-3 !text-xs" onClick={() => { setConfirming(false); onDelete() }}>Delete block</button>
            <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => { restore.current = true; setConfirming(false) }}>Keep it</button>
          </span>
        ) : (
          <button type="button" ref={deleteBtn} className={`${iconBtn} hover:!bg-brick hover:text-white`} onClick={() => setConfirming(true)} aria-label={`Delete ${label} block`}><Trash2 aria-hidden size={18} /></button>
        )}
      </div>
    </li>
  )
}
