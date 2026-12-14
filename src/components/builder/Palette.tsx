import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import type { BlockType } from '../../types'
import { BLOCK_META, BLOCK_ORDER } from './blockMeta'

export function filterBlocks(query: string): BlockType[] {
  const q = query.trim().toLowerCase()
  if (!q) return BLOCK_ORDER
  return BLOCK_ORDER.filter((t) => `${BLOCK_META[t].label} ${BLOCK_META[t].hint}`.toLowerCase().includes(q))
}

export default function Palette({ onAdd }: { onAdd: (t: BlockType) => void }) {
  const [query, setQuery] = useState('')
  const shown = filterBlocks(query)
  return (
    <section aria-labelledby="palette-h">
      <h2 id="palette-h" className="mb-2 text-sm uppercase">Add a block</h2>
      <div className="relative mb-2">
        <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
        <input type="search" className="field !pl-9" placeholder="Search blocks" aria-label="Search blocks" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <p role="status" className="sr-only">{shown.length} block type{shown.length === 1 ? '' : 's'} shown</p>
      {shown.length === 0 && <p className="rounded-chunk border-[3px] border-dashed border-ink bg-white p-3 text-sm">No block matches "{query}". Try "picture", "link" or "text".</p>}
      <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {shown.map((t) => {
          const { label, hint, Icon } = BLOCK_META[t]
          return (
            <li key={t}>
              <button type="button" onClick={() => onAdd(t)} title={hint} aria-label={`Add ${label} block`}
                className="group flex min-h-11 w-full items-center gap-2 rounded-chunk border-[3px] border-ink bg-white px-2 py-1.5 text-left text-sm font-bold shadow-hard-sm transition-[transform,box-shadow,background-color] duration-150 hover:-translate-x-px hover:-translate-y-px hover:bg-sun active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
                <Icon aria-hidden size={18} className="shrink-0" />
                <span className="min-w-0 flex-1 leading-tight">{label}</span>
                <Plus aria-hidden size={16} className="shrink-0 opacity-60 transition-transform duration-150 group-hover:rotate-90" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
