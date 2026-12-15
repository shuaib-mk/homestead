import { ArrowDown, ArrowUp, Copy, Eye, Heading1, LayoutTemplate, Lock, Monitor, Pencil, Smartphone } from 'lucide-react'
import HomesteadView from '../blocks/HomesteadView'
import type { Homestead, Neighbourhood } from '../../types'
import { BLOCK_META } from './blockMeta'

export type PreviewMode = 'desktop' | 'mobile'

interface Props {
  h: Homestead
  hood: Neighbourhood
  views: number | null
  mode: PreviewMode
  onMode: (m: PreviewMode) => void
  selectedId: string | null
  onAddHeading: () => void
  onPickTemplate: () => void
  onEdit: (id: string) => void
  onMove: (id: string, dir: -1 | 1) => void
  onDuplicate: (id: string) => void
}

/** The preview as a browser window with an address bar. Mobile mode puts the page inside a phone frame. */
export default function Canvas({ h, hood, views, mode, onMode, selectedId, onAddHeading, onPickTemplate, onEdit, onMove, onDuplicate }: Props) {
  const tb = 'inline-flex size-11 items-center justify-center rounded-chunk border-2 border-ink bg-white text-ink transition-colors duration-150 hover:bg-sun active:bg-sun-tint disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white'
  const tools = (b: Homestead['blocks'][number], i: number) => {
    const name = BLOCK_META[b.type].label
    return (
      <div role="toolbar" aria-label={`${name} block tools`} className="blk-tools">
        <button type="button" className={tb} onClick={() => onEdit(b.id)} aria-label={`Edit ${name} block`} title="Edit"><Pencil aria-hidden size={16} /></button>
        <button type="button" className={tb} onClick={() => onMove(b.id, -1)} disabled={i === 0} aria-label={`Move ${name} block up`} title="Move up"><ArrowUp aria-hidden size={16} /></button>
        <button type="button" className={tb} onClick={() => onMove(b.id, 1)} disabled={i === h.blocks.length - 1} aria-label={`Move ${name} block down`} title="Move down"><ArrowDown aria-hidden size={16} /></button>
        <button type="button" className={tb} onClick={() => onDuplicate(b.id)} aria-label={`Duplicate ${name} block`} title="Duplicate"><Copy aria-hidden size={16} /></button>
      </div>
    )
  }
  const view = <HomesteadView homestead={h} hood={hood} views={views} selectedId={selectedId} tools={tools} />
  return (
    <div className="overflow-hidden rounded-chunk border-[3px] border-ink bg-white shadow-hard" aria-label="Live preview" role="region">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b-[3px] border-ink bg-sun px-3 py-1.5">
        <span aria-hidden className="flex gap-1.5"><i className="size-3 rounded-full border-2 border-ink bg-brick" /><i className="size-3 rounded-full border-2 border-ink bg-white" /><i className="size-3 rounded-full border-2 border-ink bg-moss" /></span>
        <p className="hidden min-w-0 flex-1 basis-40 items-center sm:flex gap-1.5 truncate rounded-chunk border-2 border-ink bg-white px-2 py-1 font-display text-xs">
          <Lock aria-hidden size={12} className="shrink-0" /><span className="truncate">homestead.app/{hood.slug}/{h.name}</span>
          <span className="sr-only"> (preview, not live until published)</span>
        </p>
        <div role="group" aria-label="Preview width" className="flex gap-1">
          {([['desktop', 'Desktop', Monitor], ['mobile', 'Mobile', Smartphone]] as const).map(([id, text, Icon]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => onMode(id)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-chunk border-2 border-ink px-3 font-display text-xs uppercase transition-colors duration-150 hover:bg-white active:bg-sun-tint ${mode === id ? 'bg-ink text-paper hover:!text-ink' : 'bg-sun'}`}>
              <Icon aria-hidden size={14} /> {text}
            </button>
          ))}
        </div>
      </div>
      <p className="flex items-center gap-1.5 border-b-[3px] border-ink bg-paper-2 px-3 py-1 font-display text-[.7rem] uppercase"><Eye aria-hidden size={13} /> Live preview{selectedId ? ', the dashed outline marks the block you are editing' : ''}</p>
      {h.blocks.length === 0 && (
        <div className="anim-pop m-4 grid justify-items-center gap-3 rounded-chunk border-[3px] border-dashed border-ink bg-sun-tint p-6 text-center">
          <p className="t-h3 uppercase">Your page is a blank lot</p>
          <p className="max-w-sm">Start with a big heading, or begin from a ready-made template and change what you like.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-brick" onClick={onAddHeading}><Heading1 aria-hidden size={18} /> Add a heading</button>
            <button type="button" className="btn btn-paper" onClick={onPickTemplate}><LayoutTemplate aria-hidden size={18} /> Pick a template</button>
          </div>
        </div>
      )}
      {mode === 'mobile' ? (
        <div className="bg-paper-2 pat-dots px-3 py-5">
          <div className="mx-auto w-full max-w-[410px] rounded-[2rem] border-[3px] border-ink bg-ink p-2 shadow-hard-sm">
            <div aria-hidden className="mx-auto mb-1.5 h-1.5 w-16 rounded-full bg-paper/60" />
            <div className="overflow-hidden rounded-[1.4rem] bg-white" data-testid="preview-frame" data-mode="mobile">{view}</div>
          </div>
        </div>
      ) : (
        <div data-testid="preview-frame" data-mode="desktop">{view}</div>
      )}
    </div>
  )
}
