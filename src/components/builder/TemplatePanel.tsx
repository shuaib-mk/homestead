import { Camera, Download, FileUp, History, LayoutTemplate, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { exportTemplate, parseTemplate } from '../../lib/blockSchema'
import { TEMPLATES, type Template } from '../../lib/starter'
import { deleteSnapshot, listSnapshots, saveSnapshot, type Snapshot } from '../../lib/snapshots'
import { uid } from '../../lib/ids'
import type { Block, Homestead, Theme } from '../../types'

interface Props {
  h: Homestead
  savedCopy: Homestead | null
  /** Replace theme and blocks (and optionally title) in one undoable step. */
  onReplace: (next: { title?: string; theme: Theme; blocks: Block[] }) => void
}

export default function TemplatePanel({ h, savedCopy, onReplace }: Props) {
  const fileId = useId()
  const [snaps, setSnaps] = useState<Snapshot[]>(() => listSnapshots(h.id))
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [confirmTpl, setConfirmTpl] = useState<Template | null>(null)

  function applyTemplate(t: Template) {
    onReplace({ theme: t.theme(h.neighbourhood), blocks: t.blocks(h.name) })
    setConfirmTpl(null); setMsg(`Applied the ${t.label} template. Undo brings your old page back.`)
  }
  function downloadJson() {
    const blob = new Blob([exportTemplate(h.title, h.theme, h.blocks)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${h.name}-template.json`
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMsg(`Downloaded ${h.name}-template.json. It holds your theme and blocks only.`)
  }
  async function importFile(file: File | undefined) {
    if (!file) return
    const r = parseTemplate(await file.text(), h.theme)
    if (!r.ok) { setMsg(r.error); return }
    onReplace({ title: r.title || undefined, theme: r.theme, blocks: r.blocks })
    setMsg(`Imported ${r.blocks.length} blocks. Undo brings your old page back.`)
  }
  function snapshot() {
    const ok = saveSnapshot(h.id, { id: uid(), name, title: h.title, theme: h.theme, blocks: h.blocks })
    setSnaps(listSnapshots(h.id)); setName('')
    setMsg(ok ? 'Snapshot saved in this browser.' : 'Could not save the snapshot. Browser storage may be full or blocked.')
  }
  function restore(s: Snapshot) {
    onReplace({ title: s.title, theme: s.theme, blocks: s.blocks.map((b) => ({ ...b, id: uid() })) })
    setMsg(`Restored "${s.name}". Undo brings your current page back.`)
  }

  return (
    <section aria-label="Templates, backup and snapshots" className="mt-5 grid gap-4 border-t-[3px] border-ink pt-4">
      <h3 className="flex items-center gap-2 text-lg uppercase"><LayoutTemplate aria-hidden size={20} /> Templates</h3>
      <ul className="grid gap-2">
        {TEMPLATES.map((t) => (
          <li key={t.id} className="rounded-chunk border-[3px] border-ink bg-white p-2">
            <p className="font-display text-xs uppercase">{t.label}</p>
            <p className="text-sm text-neutral-700">{t.description}</p>
            {confirmTpl?.id === t.id ? (
              <div role="group" aria-label={`Confirm ${t.label} template`} className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-brick !px-3 !text-xs" onClick={() => applyTemplate(t)}>Replace my page</button>
                <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setConfirmTpl(null)}>Keep my page</button>
              </div>
            ) : (
              <button type="button" className="btn btn-paper mt-2 !px-3 !text-xs" onClick={() => setConfirmTpl(t)} aria-label={`Use this template: ${t.label}`}>Use this template</button>
            )}
          </li>
        ))}
      </ul>

      <h3 className="flex items-center gap-2 text-lg uppercase"><Download aria-hidden size={20} /> Theme and blocks file</h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-paper" onClick={downloadJson}><Download aria-hidden size={18} /> Export JSON</button>
        <label htmlFor={fileId} className="btn btn-paper cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2"><FileUp aria-hidden size={18} /> Import JSON
          <input id={fileId} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div>

      <h3 className="flex items-center gap-2 text-lg uppercase"><History aria-hidden size={20} /> Snapshots</h3>
      <p className="text-sm text-neutral-700">Named copies of your page, kept in this browser only.</p>
      <div className="flex gap-2">
        <input className="field min-w-0" aria-label="Snapshot name" placeholder="Name (optional)" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn btn-paper shrink-0" onClick={snapshot}><Camera aria-hidden size={18} /> Save</button>
      </div>
      {snaps.length === 0 && <p className="text-sm">No snapshots yet.</p>}
      <ul className="grid gap-2" aria-label="Saved snapshots">
        {snaps.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-chunk border-[3px] border-ink bg-white p-2">
            <span className="min-w-0 text-sm"><strong className="block truncate">{s.name}</strong>{s.blocks.length} blocks</span>
            <span className="flex gap-1">
              <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => restore(s)} aria-label={`Restore snapshot ${s.name}`}>Restore</button>
              <button type="button" className="btn btn-paper !px-3" onClick={() => { deleteSnapshot(h.id, s.id); setSnaps(listSnapshots(h.id)) }} aria-label={`Delete snapshot ${s.name}`}><Trash2 aria-hidden size={16} /></button>
            </span>
          </li>
        ))}
      </ul>
      {savedCopy && (<>
        <p className="text-sm text-neutral-700">Changes save by themselves, so "last saved" means the page as it was when you opened the builder.</p>
        <button type="button" className="btn btn-paper justify-self-start" onClick={() => { onReplace({ title: savedCopy.title, theme: savedCopy.theme, blocks: savedCopy.blocks }); setMsg('Restored the last saved version. Undo brings back what you had.') }}>
          <History aria-hidden size={18} /> Restore last saved
        </button>
      </>)}
      <p role="status" className="text-sm font-medium empty:hidden">{msg}</p>
    </section>
  )
}
