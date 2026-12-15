import { Download, ExternalLink, EyeOff, Globe, Keyboard, Redo2, Undo2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import SaveStatus, { type SaveState } from './SaveStatus'

interface Props {
  publicPath: string
  published: boolean
  save: SaveState
  undoable: boolean
  redoable: boolean
  exporting: boolean
  justPublished: boolean
  onRetry: () => void
  onUndo: () => void
  onRedo: () => void
  onShortcuts: () => void
  onTogglePublish: () => void
  onExport: () => void
}

const sq = 'btn btn-paper !px-0 !w-11'
const label = 'sr-only lg:not-sr-only'

/** The one compact builder bar: address sign, save status, undo and redo, publish, view page and export. */
export default function BuilderBar(p: Props) {
  return (
    <div className="border-b-4 border-ink bg-white" data-testid="builder-bar">
      <div className="mx-auto flex max-w-[1500px] items-center gap-1.5 px-3 py-0.5 sm:gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="min-w-0 leading-tight">
            <h1 className="truncate font-display text-[.8rem] uppercase sm:text-sm"><span className="sr-only lg:not-sr-only">Building </span><span className="rounded-sm bg-sun px-1.5 py-0.5">{p.publicPath}</span></h1>
            <SaveStatus state={p.save} onRetry={p.onRetry} compact />
          </div>
          <span className={`chip !hidden shrink-0 sm:!inline-flex ${p.justPublished ? 'anim-live' : ''} ${p.published ? 'bg-moss text-ink' : 'bg-neutral-200'}`} data-testid="publish-state">
            {p.published ? <Globe aria-hidden size={14} /> : <EyeOff aria-hidden size={14} />}
            {p.published ? 'Published' : 'Draft'}
          </span>
        </div>
        <button type="button" className={sq} onClick={p.onUndo} disabled={!p.undoable} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 aria-hidden size={18} /></button>
        <button type="button" className={sq} onClick={p.onRedo} disabled={!p.redoable} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 aria-hidden size={18} /></button>
        <button type="button" className={`${sq} !hidden lg:!inline-flex`} onClick={p.onShortcuts} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><Keyboard aria-hidden size={18} /></button>
        {p.published && (
          <Link to={p.publicPath} className="btn btn-paper !hidden !w-11 !px-0 sm:!inline-flex lg:!w-auto lg:!px-3"><ExternalLink aria-hidden size={18} /><span className={label}>View page</span></Link>
        )}
        <button type="button" className={`btn ${p.published ? 'btn-paper' : 'btn-brick'} !px-0 !w-11 lg:!w-auto lg:!px-3`} onClick={p.onTogglePublish}>
          {p.published ? <EyeOff aria-hidden size={18} /> : <Globe aria-hidden size={18} />}<span className={label}>{p.published ? 'Unpublish' : 'Publish'}</span>
        </button>
        <button type="button" className="btn !px-0 !w-11 lg:!w-auto lg:!px-3" onClick={p.onExport} disabled={p.exporting} title="Export my page">
          <Download aria-hidden size={18} /><span className={label}>{p.exporting ? 'Exporting...' : 'Export my page'}</span>
        </button>
      </div>
    </div>
  )
}
