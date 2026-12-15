import { Download, ExternalLink, EyeOff, Globe, Keyboard, Redo2, Undo2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import ExportMenu, { type ExportKind } from './ExportMenu'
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
  onExport: (kind: ExportKind) => void
}

const sq = 'btn btn-paper !px-0 !w-11'
const label = 'sr-only lg:not-sr-only'

/** The one compact builder bar: address sign, save status, undo and redo, publish, view page and export. */
export default function BuilderBar(p: Props) {
  return (
    <div className="border-b-4 border-ink bg-white" data-testid="builder-bar">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-1 gap-y-0.5 sm:flex-nowrap px-2 py-1 sm:gap-2 sm:px-3 sm:py-0.5">
        <div className="flex basis-full flex-wrap items-center gap-x-2 sm:block sm:basis-auto sm:min-w-0 sm:flex-1">
          <h1 title={p.publicPath} className="min-w-0 flex-1 basis-40 font-display text-[.8rem] uppercase leading-tight [overflow-wrap:anywhere] sm:truncate sm:text-sm"><span className="sr-only lg:not-sr-only">Building </span><span className="rounded-sm bg-sun px-1.5 py-0.5">{p.publicPath}</span></h1>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`chip shrink-0 !min-h-0 !py-0 ${p.justPublished ? 'anim-live' : ''} ${p.published ? 'bg-moss text-ink' : 'bg-neutral-200'}`} data-testid="publish-state">
              {p.published ? <Globe aria-hidden size={14} /> : <EyeOff aria-hidden size={14} />}
              {p.published ? 'Published' : 'Draft'}
            </span>
            <SaveStatus state={p.save} onRetry={p.onRetry} compact />
          </div>
        </div>
        <button type="button" className={sq} onClick={p.onUndo} disabled={!p.undoable} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 aria-hidden size={18} /></button>
        <button type="button" className={sq} onClick={p.onRedo} disabled={!p.redoable} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 aria-hidden size={18} /></button>
        <button type="button" className={`${sq} !hidden lg:!inline-flex`} onClick={p.onShortcuts} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><Keyboard aria-hidden size={18} /></button>
        {p.published && (
          <Link to={p.publicPath} className="btn btn-paper !w-11 !px-0 lg:!w-auto lg:!px-3"><ExternalLink aria-hidden size={18} /><span className={label}>View page</span></Link>
        )}
        <button type="button" className={`btn ${p.published ? 'btn-paper' : 'btn-brick'} !px-0 !w-11 lg:!w-auto lg:!px-3`} onClick={p.onTogglePublish}>
          {p.published ? <EyeOff aria-hidden size={18} /> : <Globe aria-hidden size={18} />}<span className={label}>{p.published ? 'Unpublish' : 'Publish'}</span>
        </button>
        <div className="flex gap-1">
          <button type="button" className="btn !px-0 !w-11 lg:!w-auto lg:!px-3" onClick={() => p.onExport('html')} disabled={p.exporting} title="Export my page as one HTML file">
            <Download aria-hidden size={18} /><span className={label}>{p.exporting ? 'Exporting...' : 'Export my page'}</span>
          </button>
          <ExportMenu textPath={`${p.publicPath}/text`} boxPath={`${p.publicPath}/box`} busy={p.exporting} onExport={p.onExport} />
        </div>
      </div>
    </div>
  )
}
