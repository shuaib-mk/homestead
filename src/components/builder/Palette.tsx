import { ChevronDown, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import type { BlockType } from '../../types'
import { loadRecent, pushRecent, saveRecent } from '../../lib/recent'
import { BLOCK_DRAG_MIME } from './InsertPoint'
import { BLOCK_META, BLOCK_ORDER, groupBlocks, type BlockCategory } from './blockMeta'

export function filterBlocks(query: string): BlockType[] {
  const q = query.trim().toLowerCase()
  if (!q) return BLOCK_ORDER
  return BLOCK_ORDER.filter((t) => `${BLOCK_META[t].label} ${BLOCK_META[t].hint}`.toLowerCase().includes(q))
}

const tile = 'group flex cursor-grab active:cursor-grabbing min-h-11 w-full items-center gap-2 rounded-chunk border-[3px] border-ink bg-white p-1.5 text-left text-[.8rem] font-bold shadow-hard-sm transition-[transform,box-shadow,background-color] duration-150 hover:-translate-x-px hover:-translate-y-px hover:bg-sun-tint active:translate-x-0.5 active:translate-y-0.5 active:shadow-none'

const drag = (t: BlockType) => ({
  draggable: true,
  title: `${BLOCK_META[t].hint}. Click to add at the end, or drag it into your page.`,
  onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData(BLOCK_DRAG_MIME, t); e.dataTransfer.effectAllowed = 'copy' },
})

function Tile({ t, chip }: { t: BlockType; chip: string }) {
  const { label: name, Icon } = BLOCK_META[t]
  return (
    <>
      <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-md border-2 border-ink ${chip} transition-transform duration-150 group-hover:-rotate-6`}><Icon size={17} /></span>
      <span className="min-w-0 flex-1 hyphens-auto leading-tight [overflow-wrap:anywhere]">{name}</span>
      <Plus aria-hidden size={16} className="shrink-0 max-[420px]:hidden opacity-50 transition-transform duration-150 group-hover:rotate-90 group-hover:opacity-100" />
    </>
  )
}

export default function Palette({ onAdd }: { onAdd: (t: BlockType) => void }) {
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [recent, setRecent] = useState(() => loadRecent(BLOCK_ORDER))
  const shown = filterBlocks(query)
  const searching = query.trim() !== ''
  const groups = groupBlocks(shown)
  const chipOf = (t: BlockType) => groupBlocks([t])[0].category.chip
  const add = (t: BlockType) => { const next = pushRecent(recent, t); setRecent(next); saveRecent(next); onAdd(t) }
  const toggle = (c: BlockCategory) => setClosed((s) => { const n = new Set(s); if (n.has(c.id)) n.delete(c.id); else n.add(c.id); return n })

  return (
    <section aria-labelledby="palette-h">
      <h2 id="palette-h" className="t-label mb-2">Add a block</h2>
      <div className="relative mb-3">
        <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
        <input type="search" className="field !pl-9" placeholder="Search blocks" aria-label="Search blocks" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <p className="mb-2 hidden text-xs text-neutral-700 lg:block">Click a block to add it at the end, or drag it onto an Insert row in your page.</p>
      <p role="status" className="sr-only">{shown.length} block type{shown.length === 1 ? '' : 's'} shown</p>
      {shown.length === 0 && <p className="rounded-chunk border-[3px] border-dashed border-ink bg-white p-3 text-sm">No block matches "{query}". Try "picture", "link" or "text".</p>}

      {!searching && recent.length > 0 && (
        <div className="mb-3" role="group" aria-label="Recently used blocks">
          <p className="t-label mb-1 text-neutral-700">Recently used</p>
          <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
            {recent.map((t) => (
              <li key={t} {...drag(t)}>
                <button type="button" onClick={() => add(t)} aria-label={`Add ${BLOCK_META[t].label} block again`} className={tile}>
                  <Tile t={t} chip={chipOf(t)} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3">
        {groups.map(({ category, types }) => {
          const open = searching || !closed.has(category.id)
          return (
            <div key={category.id}>
              <button type="button" aria-expanded={open} aria-controls={`pal-${category.id}`} onClick={() => toggle(category)} disabled={searching}
                className="t-label mb-1.5 flex min-h-11 w-full items-center justify-between rounded-chunk border-[3px] border-ink bg-paper-2 px-2 transition-colors duration-150 hover:bg-sun-tint active:bg-sun disabled:cursor-default disabled:hover:bg-paper-2">
                <span className="flex items-center gap-2"><span aria-hidden className={`size-3 rounded-full border-2 border-ink ${category.chip}`} />{category.label} <span className="text-neutral-700">({types.length})</span></span>
                {!searching && <ChevronDown aria-hidden size={16} className={`transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />}
              </button>
              <ul id={`pal-${category.id}`} className={`${open ? 'grid' : 'hidden'} grid-cols-[repeat(2,minmax(0,1fr))] gap-2`}>
                {types.map((t) => (
                  <li key={t} {...drag(t)}>
                    <button type="button" onClick={() => add(t)} aria-label={`Add ${BLOCK_META[t].label} block`} className={tile}>
                      <Tile t={t} chip={category.chip} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}
