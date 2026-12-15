import { Check, ClipboardPaste, Copy, Eye, Palette, LayoutList, Pencil, Trash2, X } from 'lucide-react'
import { jsonbBytes } from '../lib/pageSize'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import BuilderBar from '../components/builder/BuilderBar'
import Canvas, { type PreviewMode } from '../components/builder/Canvas'
import BlockEditor from '../components/builder/BlockEditor'
import BlockList from '../components/builder/BlockList'
import Palette_ from '../components/builder/Palette'
import { type SaveState } from '../components/builder/SaveStatus'
import ShortcutsDialog from '../components/builder/ShortcutsDialog'
import type { ExportKind } from '../components/builder/ExportMenu'
import { getNeighbourhood } from '../data/neighbourhoods'
import { MAX_BLOCKS } from '../lib/blockSchema'
import { copyBlocks, pasteBlocks } from '../lib/clipboard'
import { canRedo, canUndo, createHistory, push, redo, undo, type History } from '../lib/history'
import { repo } from '../lib/repo'
import { replaceContent } from '../lib/remix'
import { uid } from '../lib/ids'
import { newBlock } from '../lib/starter'
import { useMeta } from '../lib/useMeta'
import { useMedia } from '../lib/useMedia'
import { useFocusTrap } from '../lib/useFocusTrap'
import { builderTourSeen, finishBuilderTour } from '../lib/prefs'
import { BLOCK_META } from '../components/builder/blockMeta'
import type { Block, BlockType, Homestead, Theme } from '../types'
import NotYourHomestead from '../components/builder/NotYourHomestead'
import NotFound from './NotFound'

// Edit key, zip, import and QR code live in lazy chunks so the builder's first load stays inside the bundle budget.
const OwnershipPanel = lazy(() => import('../components/builder/OwnershipPanel'))
// Theme and template tools are only needed on the Theme tab.
const ThemePanel = lazy(() => import('../components/builder/ThemePanel'))
const TemplatePanel = lazy(() => import('../components/builder/TemplatePanel'))
// The first-run tour is shown once per browser, so it stays out of the main chunk.
const Tour = lazy(() => import('../components/builder/Tour'))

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
  const [preview, setPreview] = useState<PreviewMode>('desktop')
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null)
  const [justPublished, setJustPublished] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [tour, setTour] = useState(false)
  const phone = useMedia('(max-width: 1023px)')
  const sheetRef = useRef<HTMLDivElement>(null)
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

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    if (!justPublished) return
    const t = setTimeout(() => setJustPublished(false), 1200)
    return () => clearTimeout(t)
  }, [justPublished])

  useEffect(() => { if (state === 'ready' && !builderTourSeen()) setTour(true) }, [state])
  const sheetOpen = phone && (view === 'block' || view === 'theme')
  useFocusTrap(sheetRef, sheetOpen, () => setView('blocks'))

  const pageBytes = useMemo(() => (h ? jsonbBytes(h.blocks) : 0), [h])

  // Save anything pending when leaving the page or closing the tab.
  useEffect(() => {
    const onHide = () => { void flush() }
    window.addEventListener('beforeunload', onHide)
    return () => { window.removeEventListener('beforeunload', onHide); void flush() }
  }, [flush])

  if (state === 'loading') {
    return (
      <div role="status" aria-label="Loading builder" className="bg-paper">
        <div className="skeleton !rounded-none h-14" />
        <div className="mx-auto grid max-w-[1500px] gap-4 px-4 py-4 lg:grid-cols-[320px_minmax(0,1fr)_340px]">
          <div className="skeleton hidden h-96 lg:block" /><div className="skeleton h-96" /><div className="skeleton hidden h-96 lg:block" />
        </div>
      </div>
    )
  }
  if (state === 'missing' || !h || !hood) return <NotFound address={`/${neighbourhood}/${name}`} />
  if (state === 'forbidden') {
    return (
      <NotYourHomestead neighbourhood={hood.slug} name={h.name} onRestored={(a) => {
        if (a.neighbourhood === neighbourhood && a.name === name) setReload((n) => n + 1)
        else navigate(`/build/${a.neighbourhood}/${a.name}`)
      }} />
    )
  }

  const selected = h.blocks.find((b) => b.id === selectedId) ?? null
  const rightTab = view === 'theme' ? 'theme' : 'block'
  const setBlocks = (blocks: Block[], key?: string) => change({ ...h, blocks }, false, key)
  const full = h.blocks.length >= MAX_BLOCKS
  const fullMsg = `A page can hold ${MAX_BLOCKS} blocks. Remove one to make room.`
  const label = (b: Block) => BLOCK_META[b.type].label

  function add(type: BlockType, at: number = h!.blocks.length) {
    if (full) { setAnnounce(fullMsg); return }
    const b = newBlock(type)
    setBlocks([...h!.blocks.slice(0, at), b, ...h!.blocks.slice(at)])
    setSelectedId(b.id)
    setAnnounce(at < h!.blocks.length ? `Added ${BLOCK_META[type].label} block at position ${at + 1} of ${h!.blocks.length + 1}` : `Added ${BLOCK_META[type].label} block`)
    setToast({ text: `Added ${BLOCK_META[type].label}`, id: Date.now() })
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
      const items = document.querySelectorAll<HTMLElement>('ul[aria-label="Page blocks"] > li[data-id]')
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
  function moveSelected(dir: -1 | 1, id: string | null = selectedId) {
    const i = h!.blocks.findIndex((b) => b.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= h!.blocks.length) return
    const next = [...h!.blocks]; [next[i], next[j]] = [next[j], next[i]]
    setBlocks(next)
    setAnnounce(`${label(h!.blocks[i])} block moved to position ${j + 1} of ${h!.blocks.length}`)
  }
  function replacePage(next: { title?: string; theme: Theme; blocks: Block[] }) {
    change(replaceContent(h!, next), true)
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
  function togglePublish() {
    const next = !h!.published
    change({ ...h!, published: next }, true)
    setAnnounce(next ? 'Published. Your page is live.' : 'Unpublished. Your page is now a draft.')
    setToast({ text: next ? 'Published! Your page is live' : 'Back to draft', id: Date.now() })
    setJustPublished(true)
  }
  const undoable = hist.current ? canUndo(hist.current) : false
  const redoable = hist.current ? canRedo(hist.current) : false

  async function doExport(kind: ExportKind = 'html') {
    if (!h || !hood) return
    setExporting(true); setExportMsg('')
    try {
      await flush()
      const { buildExport, download, exportZip } = await import('../lib/exportBundle')
      const built = await buildExport(h, hood, window.location.origin)
      const away = built.remote === 0 ? '' : ` ${built.remote} ${built.remote === 1 ? 'picture comes' : 'pictures come'} from other websites and ${built.remote === 1 ? 'needs' : 'need'} the internet.`
      if (kind === 'zip') {
        download(`${h.name}-homestead.zip`, exportZip(h, built, window.location.origin), 'application/zip')
        setExportMsg(`Downloaded ${h.name}-homestead.zip with the page, a JSON backup and a README.${away}`)
      } else if (kind === 'json') {
        download(`${h.name}-homestead.json`, JSON.stringify(built.backup, null, 2), 'application/json')
        setExportMsg(`Downloaded ${h.name}-homestead.json. It holds your blocks and theme, never your edit key. Import it from Theme, Export and backup.`)
      } else {
        download(`${h.name}-homestead.html`, built.html, 'text/html;charset=utf-8')
        setExportMsg(`Downloaded ${h.name}-homestead.html. It is one file with its fonts inside and works offline.${away}`)
      }
    } catch {
      setExportMsg('Export failed. Please try again.')
    } finally { setExporting(false) }
  }

  const publicPath = `/${hood.slug}/${h.name}`
  const SelIcon = selected && rightTab === 'block' ? BLOCK_META[selected.type].Icon : rightTab === 'theme' ? Palette : Pencil
  const selIndex = selected ? h.blocks.findIndex((b) => b.id === selected.id) + 1 : 0
  return (
    <div className="bg-paper pb-24 lg:pb-0">
      <BuilderBar publicPath={publicPath} published={h.published} save={save} undoable={undoable} redoable={redoable} exporting={exporting} justPublished={justPublished}
        onRetry={() => void flush()} onUndo={() => stepHistory('undo')} onRedo={() => stepHistory('redo')} onShortcuts={() => setShortcutsOpen(true)}
        onTogglePublish={togglePublish} onExport={(k) => void doExport(k)} />
      <p role="status" className="mx-auto max-w-[1500px] px-4 py-1 text-sm font-medium empty:hidden">{exportMsg}</p>
      <p role="status" aria-live="polite" className="sr-only" data-testid="announce">{announce}</p>
      {toast && (
        <p key={toast.id} aria-hidden className="hs-toast anim-toast bottom-24 lg:bottom-6"><Check aria-hidden size={16} strokeWidth={3} className="text-sun" /> {toast.text}</p>
      )}

      <div role="tablist" aria-label="Builder sections" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t-4 border-ink bg-sun pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 border-r-2 border-ink px-1 py-1.5 font-display text-xs uppercase transition-colors duration-150 last:border-r-0 hover:bg-white/60 active:bg-white ${view === id ? 'bg-white' : ''}`}>
            {view === id && <span aria-hidden className="absolute inset-x-3 top-0 h-1 rounded-b-full bg-brick" />}
            <Icon aria-hidden size={20} /> {label}
          </button>
        ))}
      </div>

      <div className="mx-auto grid max-w-[1500px] grid-cols-[minmax(0,1fr)] gap-4 px-3 py-4 sm:px-4 lg:grid-cols-[320px_minmax(0,1fr)_340px]">
        <div className={`${view === 'blocks' ? 'anim-sheet grid' : sheetOpen ? 'grid' : 'hidden'} min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5 rounded-t-[1.5rem] border-[3px] border-ink bg-white p-3 lg:sticky lg:top-2 lg:grid lg:max-h-[calc(100vh-1rem)] lg:!animate-none lg:self-start lg:overflow-y-auto lg:rounded-chunk lg:shadow-hard`}>
          <span aria-hidden className="mx-auto -mb-2 h-1.5 w-12 rounded-full bg-ink lg:hidden" />
          <Palette_ onAdd={(t) => { add(t); if (window.innerWidth < 1024) setView('block') }} />
          <section aria-labelledby="blocks-h">
            <h2 id="blocks-h" className="t-label mb-2">Your blocks ({h.blocks.length})</h2>
            {h.blocks.length === 0 ? (
              <p className="rounded-chunk border-[3px] border-dashed border-ink bg-paper-2 p-4 text-center">Your page is empty. Pick a block above to add your first one.</p>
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
                <BlockList blocks={h.blocks} selectedId={selectedId} checked={checked} onCheck={toggleCheck} onDuplicate={(id) => duplicate([id])} onAnnounce={setAnnounce} full={full} onInsert={(t, at) => add(t, at)}
                  onSelect={(id) => { setSelectedId(id); setView('block') }} onReorder={(b) => setBlocks(b)} onDelete={remove} />
              </>
            )}
          </section>
        </div>

        <div className={`${view === 'preview' ? 'anim-sheet block' : 'hidden'} min-w-0 lg:block lg:!animate-none`}>
          <Canvas h={h} hood={hood} views={views} mode={preview} onMode={setPreview} selectedId={selectedId}
            onAddHeading={() => add('header')} onPickTemplate={() => setView('theme')}
            onEdit={(id) => { setSelectedId(id); if (!phone) setView('block') }} onMove={(id, d) => { setSelectedId(id); moveSelected(d, id) }} onDuplicate={(id) => duplicate([id])} />
        </div>

        {sheetOpen && <div aria-hidden className="fixed inset-x-0 top-0 bottom-14 z-30 bg-ink/50 anim-fade" onClick={() => setView('blocks')} />}
        <aside aria-label="Settings"
          className={`${view === 'block' || view === 'theme' ? 'anim-sheet block' : 'hidden'} min-w-0 ${sheetOpen ? 'fixed inset-x-0 bottom-14 z-40 max-h-[82dvh] overflow-y-auto overscroll-contain rounded-t-[1.5rem] border-x-[3px] border-t-[3px] border-ink bg-paper px-2 pb-2 pt-2 shadow-hard' : ''} lg:sticky lg:top-2 lg:block lg:max-h-[calc(100vh-1rem)] lg:!animate-none lg:self-start lg:overflow-y-auto lg:pr-1`}>
          <div ref={sheetRef} role={sheetOpen ? 'dialog' : undefined} aria-modal={sheetOpen ? true : undefined} aria-label={sheetOpen ? (view === 'theme' ? 'Theme settings' : 'Block editor') : undefined}>
          <h2 className="sr-only">Settings</h2>
          <span aria-hidden className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-ink lg:hidden" />
          <div role="tablist" aria-label="Settings sections" className="mb-3 hidden grid-cols-2 gap-2 lg:grid">
            {(['block', 'theme'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={rightTab === t} onClick={() => setView(t)}
                className={`btn !text-xs ${rightTab === t ? 'btn-brick' : 'btn-paper'}`}>{t === 'block' ? 'Selected block' : 'Theme'}</button>
            ))}
          </div>
          <div className="card !rounded-t-[1.5rem] p-4 pt-0 lg:!rounded-t-chunk">
            <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center gap-3 rounded-t-[1.3rem] border-b-[3px] border-ink bg-sun-tint px-4 py-2 lg:rounded-t-[.6rem]">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md border-2 border-ink bg-sun"><SelIcon size={18} /></span>
              <p className="min-w-0 leading-tight">
                <span className="t-label block text-neutral-700">{rightTab === 'theme' ? 'Whole page' : 'Editing'}</span>
                <span className="block truncate font-display text-sm uppercase">
                  {rightTab === 'theme' ? 'Theme and tools' : selected ? `${BLOCK_META[selected.type].label}` : 'Nothing selected'}
                  {rightTab === 'block' && selected && <span className="ml-2 text-xs text-neutral-700">{selIndex} of {h.blocks.length}</span>}
                </span>
              </p>
              <button type="button" className="btn btn-paper !w-11 !px-0 ml-auto shrink-0 lg:hidden" onClick={() => setView('blocks')} aria-label="Close editor"><X aria-hidden size={18} /></button>
            </div>
            {rightTab === 'theme' ? (
              <Suspense fallback={<div className="skeleton h-72" role="status" aria-label="Loading theme" />}>
                <ThemePanel theme={h.theme} hood={hood} title={h.title}
                  onTheme={(theme) => change({ ...h, theme })} onTitle={(title) => change({ ...h, title }, false, 'title')} />
              </Suspense>
            ) : selected ? (
              <BlockEditor key={selected.id} block={selected} onChange={updateBlock} pageBytes={pageBytes} />
            ) : (
              <p className="py-6 text-center text-neutral-700">Select a block to edit it, or add a new one from the palette.</p>
            )}
            {rightTab === 'theme' && (
              <Suspense fallback={<div className="skeleton mt-5 h-40" role="status" aria-label="Loading templates" />}>
                <TemplatePanel key={h.id} h={h} savedCopy={savedCopy} onReplace={replacePage} />
              </Suspense>
            )}
            {rightTab === 'theme' && (
              <Suspense fallback={<div className="skeleton mt-5 h-40" role="status" aria-label="Loading export tools" />}>
                <OwnershipPanel key={h.id} h={h} hood={hood} onReplace={replacePage} flush={flush} />
              </Suspense>
            )}
          </div>
        </div>
        </aside>
      </div>
      {tour && (
        <Suspense fallback={null}><Tour onDone={() => { finishBuilderTour(); setTour(false) }} /></Suspense>
      )}
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  )
}
