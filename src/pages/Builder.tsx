import { ClipboardPaste, Copy, Download, Eye, EyeOff, Globe, Keyboard, Lock, Monitor, Palette, LayoutList, Pencil, ExternalLink, Redo2, Smartphone, Trash2, Undo2, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import HomesteadView from '../components/blocks/HomesteadView'
import BlockEditor from '../components/builder/BlockEditor'
import BlockList from '../components/builder/BlockList'
import Palette_ from '../components/builder/Palette'
import SaveStatus, { type SaveState } from '../components/builder/SaveStatus'
import ShortcutsDialog from '../components/builder/ShortcutsDialog'
import TemplatePanel from '../components/builder/TemplatePanel'
import ThemePanel from '../components/builder/ThemePanel'
import { getNeighbourhood } from '../data/neighbourhoods'
import { MAX_BLOCKS } from '../lib/blockSchema'
import { copyBlocks, pasteBlocks } from '../lib/clipboard'
import { canRedo, canUndo, createHistory, push, redo, undo, type History } from '../lib/history'
import { repo } from '../lib/repo'
import { uid } from '../lib/ids'
import { newBlock } from '../lib/starter'
import { useMeta } from '../lib/useMeta'
import { BLOCK_META } from '../components/builder/blockMeta'
import type { Block, BlockType, Homestead, Theme } from '../types'
import NotFound from './NotFound'

// Edit key, zip, import and QR code live in lazy chunks so the builder's first load stays inside the bundle budget.
const OwnershipPanel = lazy(() => import('../components/builder/OwnershipPanel'))
const RestoreKey = lazy(() => import('../components/builder/RestoreKey'))

type View = 'blocks' | 'block' | 'theme' | 'preview'
const TABS: { id: View; label: string; Icon: typeof Eye }[] = [
  { id: 'blocks', label: 'Blocks', Icon: LayoutList },
  { id: 'block', label: 'Edit', Icon: Pencil },
  { id: 'theme', label: 'Theme', Icon: Palette },
  { id: 'preview', label: 'Preview', Icon: Eye },
]

export default function Builder() {
  const { neighbourhood = '', name = '' } = useParams()
  const hood = getNeighbourhood(neighbourhood)
  const navigate = useNavigate()
  const [reload, setReload] = useState(0)
  const [state, setState] = useState<'loading' | 'missing' | 'forbidden' | 'ready'>('loading')
  const [h, setH] = useState<Homestead | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [view, setView] = useState<View>('blocks')
  const [save, setSave] = useState<SaveState>({ kind: 'idle' })
  const [views, setViews] = useState<number | null>(null)
  const [exportMsg, setExportMsg] = useState('')
  const [exporting, setExporting] = useState(false)
  const [savedCopy, setSavedCopy] = useState<Homestead | null>(null)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [confirmBulk, setConfirmBulk] = useState(false)
  const [preview, setPreview] = useState<'desktop' | 'mobile'>('desktop')
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [clipCount, setClipCount] = useState(() => pasteBlocks().length)
  const hist = useRef<History<Homestead> | null>(null)
  const [, bump] = useState(0)
  const kb = useRef<(e: KeyboardEvent) => void>(() => {})
  const latest = useRef<Homestead | null>(null)
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useMeta(`Building ${name} · Homestead`, 'Build your homestead page with blocks, a theme and a live preview.')

  useEffect(() => {
    let live = true
    setState('loading')
    if (!hood) { setState('missing'); return }
    repo.getHomestead(neighbourhood, name).then(async (found) => {
      if (!live) return
      if (!found) { setState('missing'); return }
      if (!repo.isOwner(found.id)) { setH(found); setState('forbidden'); return }
      latest.current = found
      hist.current = createHistory(found)
      setSavedCopy(found); setChecked(new Set())
      setH(found); setSelectedId(found.blocks[0]?.id ?? null); setState('ready')
      setViews(await repo.getViews(found.id).catch(() => 0))
    }).catch(() => live && setState('missing'))
    return () => { live = false }
  }, [neighbourhood, name, hood, reload])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (!dirty.current || !latest.current) return
    dirty.current = false
    setSave({ kind: 'saving' })
    try {
      await repo.saveHomestead(latest.current)
      if (!dirty.current) setSave({ kind: 'saved', at: Date.now() })
    } catch {
      dirty.current = true
      setSave({ kind: 'error', message: 'Could not save your changes.' })
    }
  }, [])

  const apply = useCallback((next: Homestead, immediate = false) => {
    latest.current = next
    dirty.current = true
    setH(next)
    setSave({ kind: 'saving' })
    clearTimeout(timer.current)
    if (immediate) void flush()
    else timer.current = setTimeout(() => void flush(), 600)
  }, [flush])

  /** Every user edit goes through here so it lands on the undo stack. `key` merges rapid edits (typing) into one step. */
  const change = useCallback((next: Homestead, immediate = false, key?: string) => {
    if (hist.current) { hist.current = push(hist.current, next, { key }); bump((n) => n + 1) }
    apply(next, immediate)
  }, [apply])

  const stepHistory = useCallback((dir: 'undo' | 'redo') => {
    const cur = hist.current
    if (!cur || !latest.current) return
    const moved = dir === 'undo' ? undo(cur) : redo(cur)
    if (moved === cur) { setAnnounce(dir === 'undo' ? 'Nothing to undo' : 'Nothing to redo'); return }
    // Publishing is a deliberate action, so undo and redo never flip it.
    const target = { ...moved.present, published: latest.current.published }
    hist.current = { ...moved, present: target }
    bump((n) => n + 1)
    apply(target)
    setAnnounce(dir === 'undo' ? 'Undid the last change' : 'Redid the change')
  }, [apply])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => kb.current(e)
    window.addEventListener('keydown', onKey)
    const onStorage = () => setClipCount(pasteBlocks().length)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('storage', onStorage) }
  }, [])

  const pageBytes = useMemo(() => (h ? JSON.stringify(h.blocks).length : 0), [h])

  // Save anything pending when leaving the page or closing the tab.
  useEffect(() => {
    const onHide = () => { void flush() }
    window.addEventListener('beforeunload', onHide)
    return () => { window.removeEventListener('beforeunload', onHide); void flush() }
  }, [flush])

  if (state === 'loading') {
    return (
      <div className="mx-auto grid max-w-3xl gap-4 px-4 py-10" role="status" aria-label="Loading builder">
        <div className="skeleton h-16" /><div className="skeleton h-64" />
      </div>
    )
  }
  if (state === 'missing' || !h || !hood) return <NotFound address={`/${neighbourhood}/${name}`} />
  if (state === 'forbidden') {
    return (
      <section className="mx-auto max-w-xl px-4 py-14 text-center">
        <Lock aria-hidden size={40} className="mx-auto mb-3" />
        <h1 className="text-3xl uppercase">This page belongs to someone else</h1>
        <p className="mt-3 text-lg">Only the browser that claimed /{hood.slug}/{h.name}, or someone with its edit key, can edit it. You can still visit it, or claim an address of your own.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={`/${hood.slug}/${h.name}`} className="btn btn-paper">Visit the page</Link>
          <Link to="/new" className="btn btn-brick">Claim your own</Link>
        </div>
        <Suspense fallback={<div className="skeleton mx-auto mt-8 h-48 max-w-md" role="status" aria-label="Loading" />}>
          <RestoreKey onRestored={(a) => {
            if (a.neighbourhood === neighbourhood && a.name === name) setReload((n) => n + 1)
            else navigate(`/build/${a.neighbourhood}/${a.name}`)
          }} />
        </Suspense>
      </section>
    )
  }

  const selected = h.blocks.find((b) => b.id === selectedId) ?? null
  const rightTab = view === 'theme' ? 'theme' : 'block'
  const setBlocks = (blocks: Block[], key?: string) => change({ ...h, blocks }, false, key)
  const full = h.blocks.length >= MAX_BLOCKS
  const fullMsg = `A page can hold ${MAX_BLOCKS} blocks. Remove one to make room.`
  const label = (b: Block) => BLOCK_META[b.type].label

  function add(type: BlockType) {
    if (full) { setAnnounce(fullMsg); return }
    const b = newBlock(type)
    setBlocks([...h!.blocks, b])
    setSelectedId(b.id)
    setAnnounce(`Added ${BLOCK_META[type].label} block`)
  }
  function updateBlock(b: Block) { setBlocks(h!.blocks.map((x) => (x.id === b.id ? b : x)), `block:${b.id}`) }
  function remove(id: string) {
    const i = h!.blocks.findIndex((b) => b.id === id)
    const rest = h!.blocks.filter((b) => b.id !== id)
    setBlocks(rest)
    if (selectedId === id) setSelectedId(rest[Math.min(i, rest.length - 1)]?.id ?? null)
    setChecked((c) => { const n = new Set(c); n.delete(id); return n })
    const label = BLOCK_META[h!.blocks[i].type].label
    setAnnounce(`${label} block deleted. ${rest.length} ${rest.length === 1 ? 'block' : 'blocks'} left.`)
    // Put focus on the block that took its place (or the one before it), else on the Blocks tab/heading area.
    setTimeout(() => {
      const items = document.querySelectorAll<HTMLElement>('ul[aria-label="Page blocks"] > li')
      const target = items[Math.min(i, items.length - 1)]?.querySelector<HTMLElement>('button[aria-pressed]')
      ;(target ?? document.getElementById('main'))?.focus()
    }, 0)
  }
  function duplicate(ids: string[]) {
    const src = h!.blocks.filter((b) => ids.includes(b.id))
    if (src.length === 0) return
    if (h!.blocks.length + src.length > MAX_BLOCKS) { setAnnounce(fullMsg); return }
    const copies = new Map(src.map((b) => [b.id, { ...structuredClone(b), id: uid() } as Block]))
    setBlocks(h!.blocks.flatMap((b) => (copies.has(b.id) ? [b, copies.get(b.id)!] : [b])))
    setSelectedId([...copies.values()].pop()!.id)
    setAnnounce(src.length === 1 ? `Duplicated ${label(src[0])} block` : `Duplicated ${src.length} blocks`)
  }
  function bulkDelete() {
    const ids = checked
    const rest = h!.blocks.filter((b) => !ids.has(b.id))
    setBlocks(rest)
    if (selectedId && ids.has(selectedId)) setSelectedId(rest[0]?.id ?? null)
    setAnnounce(`Deleted ${ids.size} block${ids.size === 1 ? '' : 's'}`)
    setChecked(new Set()); setConfirmBulk(false)
  }
  function copySelection() {
    const ids = checked.size > 0 ? [...checked] : selectedId ? [selectedId] : []
    const src = h!.blocks.filter((b) => ids.includes(b.id))
    if (src.length === 0) { setAnnounce('Select a block to copy first'); return }
    if (copyBlocks(src)) { setClipCount(src.length); setAnnounce(`Copied ${src.length} block${src.length === 1 ? '' : 's'}. Paste them on any of your pages.`) }
    else setAnnounce('Could not copy. Browser storage may be blocked.')
  }
  function paste() {
    const incoming = pasteBlocks()
    if (incoming.length === 0) { setAnnounce('Nothing to paste yet. Copy a block first.'); return }
    if (h!.blocks.length + incoming.length > MAX_BLOCKS) { setAnnounce(fullMsg); return }
    const at = selectedId ? h!.blocks.findIndex((b) => b.id === selectedId) + 1 : h!.blocks.length
    setBlocks([...h!.blocks.slice(0, at), ...incoming, ...h!.blocks.slice(at)])
    setSelectedId(incoming[incoming.length - 1].id)
    setAnnounce(`Pasted ${incoming.length} block${incoming.length === 1 ? '' : 's'}`)
  }
  function moveSelected(dir: -1 | 1) {
    const i = h!.blocks.findIndex((b) => b.id === selectedId)
    const j = i + dir
    if (i < 0 || j < 0 || j >= h!.blocks.length) return
    const next = [...h!.blocks]; [next[i], next[j]] = [next[j], next[i]]
    setBlocks(next)
    setAnnounce(`${label(h!.blocks[i])} block moved to position ${j + 1} of ${h!.blocks.length}`)
  }
  function replacePage(next: { title?: string; theme: Theme; blocks: Block[] }) {
    change({ ...h!, title: next.title ?? h!.title, theme: next.theme, blocks: next.blocks }, true)
    setSelectedId(next.blocks[0]?.id ?? null); setChecked(new Set())
    setAnnounce('Page replaced. Undo brings the old one back.')
  }
  const toggleCheck = (id: string) => setChecked((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n })

  kb.current = (e) => {
    if (shortcutsOpen) return
    const mod = e.ctrlKey || e.metaKey
    const k = e.key.toLowerCase()
    const t = e.target as HTMLElement
    const typing = t.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]), textarea, select, [contenteditable=true]')
    if (mod && k === 'z') { e.preventDefault(); stepHistory(e.shiftKey ? 'redo' : 'undo') }
    else if (mod && k === 'y') { e.preventDefault(); stepHistory('redo') }
    else if (mod && k === 'd' && selectedId) { e.preventDefault(); duplicate([selectedId]) }
    else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && selectedId) { e.preventDefault(); moveSelected(e.key === 'ArrowUp' ? -1 : 1) }
    else if (e.key === '?' && !typing && !mod) { e.preventDefault(); setShortcutsOpen(true) }
  }
  const undoable = hist.current ? canUndo(hist.current) : false
  const redoable = hist.current ? canRedo(hist.current) : false

  async function doExport() {
    if (!h || !hood) return
    setExporting(true); setExportMsg('')
    try {
      await flush()
      const { buildExport, download } = await import('../lib/exportBundle')
      const built = await buildExport(h, hood, window.location.origin)
      download(`${h.name}-homestead.html`, built.html, 'text/html;charset=utf-8')
      const away = built.remote === 0 ? '' : ` ${built.remote} ${built.remote === 1 ? 'picture comes' : 'pictures come'} from other websites and ${built.remote === 1 ? 'needs' : 'need'} the internet.`
      setExportMsg(`Downloaded ${h.name}-homestead.html. It is one file with its fonts inside and works offline.${away}`)
    } catch {
      setExportMsg('Export failed. Please try again.')
    } finally { setExporting(false) }
  }

  const publicPath = `/${hood.slug}/${h.name}`
  return (
    <div className="bg-paper">
      <div className="border-b-4 border-ink bg-white">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg uppercase">Building {publicPath}</h1>
            <SaveStatus state={save} onRetry={() => void flush()} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${h.published ? 'bg-moss text-ink' : 'bg-neutral-200'}`} data-testid="publish-state">
              {h.published ? <Globe aria-hidden size={14} /> : <EyeOff aria-hidden size={14} />}
              {h.published ? 'Published' : 'Draft'}
            </span>
            {h.published ? (
              <>
                <Link to={publicPath} className="btn btn-paper"><ExternalLink aria-hidden size={18} /> View page</Link>
                <button type="button" className="btn btn-paper" onClick={() => change({ ...h, published: false }, true)}>Unpublish</button>
              </>
            ) : (
              <button type="button" className="btn btn-brick" onClick={() => change({ ...h, published: true }, true)}><Globe aria-hidden size={18} /> Publish</button>
            )}
            <button type="button" className="btn btn-paper" onClick={() => stepHistory('undo')} disabled={!undoable} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 aria-hidden size={18} /></button>
            <button type="button" className="btn btn-paper" onClick={() => stepHistory('redo')} disabled={!redoable} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 aria-hidden size={18} /></button>
            <button type="button" className="btn btn-paper" onClick={() => setShortcutsOpen(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><Keyboard aria-hidden size={18} /></button>
            <button type="button" className="btn" onClick={doExport} disabled={exporting}><Download aria-hidden size={18} /> {exporting ? 'Exporting...' : 'Export my page'}</button>
          </div>
          <p role="status" className="basis-full text-sm font-medium empty:hidden">{exportMsg}</p>
          <p role="status" aria-live="polite" className="sr-only" data-testid="announce">{announce}</p>
        </div>
      </div>

      <div role="tablist" aria-label="Builder sections" className="sticky top-0 z-20 grid grid-cols-4 border-b-4 border-ink bg-sun lg:hidden">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className={`flex min-h-11 flex-col items-center justify-center gap-0.5 border-r-2 border-ink px-1 py-1.5 font-display text-xs uppercase transition-colors duration-150 last:border-r-0 hover:bg-white/60 active:bg-white ${view === id ? 'bg-white' : ''}`}>
            <Icon aria-hidden size={18} /> {label}
          </button>
        ))}
      </div>

      <div className="mx-auto grid max-w-[1500px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 lg:grid-cols-[320px_minmax(0,1fr)_340px]">
        <div className={`${view === 'blocks' ? 'grid' : 'hidden'} min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5 lg:sticky lg:top-2 lg:grid lg:max-h-[calc(100vh-1rem)] lg:self-start lg:overflow-y-auto lg:pr-1`}>
          <Palette_ onAdd={(t) => { add(t); if (window.innerWidth < 1024) setView('block') }} />
          <section aria-labelledby="blocks-h">
            <h2 id="blocks-h" className="mb-2 text-sm uppercase">Your blocks ({h.blocks.length})</h2>
            {h.blocks.length === 0 ? (
              <p className="rounded-chunk border-[3px] border-dashed border-ink bg-white p-4 text-center">Your page is empty. Pick a block above to add your first one.</p>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Block actions">
                  <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setChecked(checked.size === h.blocks.length ? new Set() : new Set(h.blocks.map((b) => b.id)))}>{checked.size === h.blocks.length ? 'Select none' : 'Select all'}</button>
                  <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={copySelection}><Copy aria-hidden size={16} /> Copy</button>
                  <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={paste} disabled={clipCount === 0}><ClipboardPaste aria-hidden size={16} /> Paste{clipCount > 0 ? ` (${clipCount})` : ''}</button>
                </div>
                {checked.size > 0 && (
                  <div role="group" aria-label="Bulk actions" className="mb-3 flex flex-wrap items-center gap-2 rounded-chunk border-[3px] border-ink bg-sun p-2">
                    <span className="font-display text-xs uppercase" data-testid="bulk-count">{checked.size} selected</span>
                    <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => duplicate([...checked])}><Copy aria-hidden size={16} /> Duplicate selected</button>
                    {confirmBulk ? (<>
                      <button type="button" className="btn btn-brick !px-3 !text-xs" onClick={bulkDelete}>Delete {checked.size} for good</button>
                      <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setConfirmBulk(false)}>Keep them</button>
                    </>) : (
                      <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setConfirmBulk(true)}><Trash2 aria-hidden size={16} /> Delete selected</button>
                    )}
                    <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => { setChecked(new Set()); setConfirmBulk(false) }}><X aria-hidden size={16} /> Clear</button>
                  </div>
                )}
                <BlockList blocks={h.blocks} selectedId={selectedId} checked={checked} onCheck={toggleCheck} onDuplicate={(id) => duplicate([id])} onAnnounce={setAnnounce}
                  onSelect={(id) => { setSelectedId(id); setView('block') }} onReorder={(b) => setBlocks(b)} onDelete={remove} />
              </>
            )}
          </section>
        </div>

        <div className={`${view === 'preview' ? 'block' : 'hidden'} min-w-0 lg:block`}>
          <div className="overflow-hidden rounded-chunk border-[3px] border-ink shadow-hard" aria-label="Live preview" role="region">
            <div className="flex items-center justify-between gap-2 border-b-[3px] border-ink bg-ink px-3 py-1.5 text-paper">
              <p className="flex items-center gap-2 font-display text-xs uppercase"><Eye aria-hidden size={14} /> Live preview</p>
              <div role="group" aria-label="Preview width" className="flex gap-1">
                {([['desktop', 'Desktop', Monitor], ['mobile', 'Mobile', Smartphone]] as const).map(([id, text, Icon]) => (
                  <button key={id} type="button" aria-pressed={preview === id} onClick={() => setPreview(id)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-chunk border-2 border-paper px-3 font-display text-xs uppercase transition-colors duration-150 hover:bg-paper hover:text-ink active:bg-sun active:text-ink ${preview === id ? 'bg-paper text-ink' : ''}`}>
                    <Icon aria-hidden size={14} /> {text}
                  </button>
                ))}
              </div>
            </div>
            <div className={preview === 'mobile' ? 'mx-auto max-w-[390px] border-x-[3px] border-ink' : ''} data-testid="preview-frame" data-mode={preview}>
              <HomesteadView homestead={h} hood={hood} views={views} />
            </div>
          </div>
        </div>

        <aside aria-label="Settings" className={`${view === 'block' || view === 'theme' ? 'block' : 'hidden'} min-w-0 lg:sticky lg:top-2 lg:block lg:max-h-[calc(100vh-1rem)] lg:self-start lg:overflow-y-auto lg:pr-1`}>
          <h2 className="sr-only">Settings</h2>
          <div role="tablist" aria-label="Settings sections" className="mb-3 hidden grid-cols-2 gap-2 lg:grid">
            {(['block', 'theme'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={rightTab === t} onClick={() => setView(t)}
                className={`btn !text-xs ${rightTab === t ? 'btn-brick' : 'btn-paper'}`}>{t === 'block' ? 'Selected block' : 'Theme'}</button>
            ))}
          </div>
          <div className="card p-4">
            {rightTab === 'theme' ? (
              <ThemePanel theme={h.theme} hood={hood} title={h.title}
                onTheme={(theme) => change({ ...h, theme })} onTitle={(title) => change({ ...h, title }, false, 'title')} />
            ) : selected ? (
              <BlockEditor key={selected.id} block={selected} onChange={updateBlock} pageBytes={pageBytes} />
            ) : (
              <p className="text-center text-neutral-700">Select a block to edit it, or add a new one from the palette.</p>
            )}
            {rightTab === 'theme' && <TemplatePanel key={h.id} h={h} savedCopy={savedCopy} onReplace={replacePage} />}
            {rightTab === 'theme' && (
              <Suspense fallback={<div className="skeleton mt-5 h-40" role="status" aria-label="Loading export tools" />}>
                <OwnershipPanel key={h.id} h={h} hood={hood} onReplace={replacePage} flush={flush} />
              </Suspense>
            )}
          </div>
        </aside>
      </div>
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  )
}
