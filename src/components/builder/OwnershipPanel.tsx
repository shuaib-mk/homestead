import { Archive, Copy, Download, Eye, EyeOff, FileText, FileUp, KeyRound, Package, Printer, QrCode as QrIcon, RefreshCw } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { parseImportBytes } from '../../lib/backup'
import { parseEditKey, keyFileText } from '../../lib/editKey'
import { buildExport, download, exportZip, guestbookArchive } from '../../lib/exportBundle'
import { repo } from '../../lib/repo'
import type { Block, Homestead, Neighbourhood, Theme } from '../../types'
import QrCode from './QrCode'

interface Props {
  h: Homestead
  hood: Neighbourhood
  /** Replace theme and blocks (and optionally title) in one undoable step. */
  onReplace: (next: { title?: string; theme: Theme; blocks: Block[] }) => void
  /** Saves pending edits before an export. */
  flush: () => Promise<void>
}

/** Edit key backup, zip export, guestbook archive, import, and the print and text-only views. Lazy-loaded. */
export default function OwnershipPanel({ h, hood, onReplace, flush }: Props) {
  const fileId = useId()
  const keyId = useId()
  const [key, setKey] = useState<string | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [keyMsg, setKeyMsg] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmRotate, setConfirmRotate] = useState(false)
  const [rotating, setRotating] = useState(false)

  // The panel is keyed by page id in the builder, so the key is read once per page, not on every edit.
  const [page] = useState(h)
  useEffect(() => {
    let live = true
    repo.getEditKey(page).then((k) => live && setKey(k)).catch(() => live && setKey(null))
    return () => { live = false }
  }, [page])

  async function copyKey() {
    if (!key) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard')
      await navigator.clipboard.writeText(key)
      setKeyMsg('Edit key copied. Paste it somewhere private, like a password manager.')
    } catch {
      setShowKey(true)
      setKeyMsg('Could not reach the clipboard. The key is shown above: select it and copy it by hand.')
    }
  }
  async function rotateKey() {
    setRotating(true); setKeyMsg('')
    try {
      const next = await repo.rotateEditKey(page)
      setKey(next); setShowKey(true); setShowQr(false); setConfirmRotate(false)
      setKeyMsg('Your new key is shown above and already saved in this browser. The old key no longer works anywhere. Download or copy the new one now.')
    } catch (e) {
      setKeyMsg(e instanceof Error ? e.message : 'Could not make a new key. Your old key still works.')
    } finally { setRotating(false) }
  }
  function downloadKey() {
    if (!key) return
    const p = parseEditKey(key)
    if (!p.ok) return
    download(`${h.name}-edit-key.txt`, keyFileText(p.key, window.location.origin), 'text/plain;charset=utf-8')
    setKeyMsg(`Downloaded ${h.name}-edit-key.txt. Keep it private.`)
  }

  async function zipExport() {
    setBusy(true); setMsg('')
    try {
      await flush()
      const built = await buildExport(h, hood, window.location.origin)
      download(`${h.name}-homestead.zip`, exportZip(h, built, window.location.origin), 'application/zip')
      setMsg(`Downloaded ${h.name}-homestead.zip with the page, a JSON backup and a README.${built.remote ? ` ${built.remote} ${built.remote === 1 ? 'picture still loads' : 'pictures still load'} from other websites.` : ''}`)
    } catch {
      setMsg('The backup zip could not be made. Please try again.')
    } finally { setBusy(false) }
  }
  async function csvExport() {
    try {
      const { csv, count } = await guestbookArchive(h)
      download(`${h.name}-guestbook.csv`, csv, 'text/csv;charset=utf-8')
      setMsg(`Downloaded ${h.name}-guestbook.csv with ${count} ${count === 1 ? 'entry' : 'entries'}, hidden ones included.`)
    } catch {
      setMsg('The guestbook archive could not be made. Please try again.')
    }
  }
  async function importFile(file: File | undefined) {
    if (!file) return
    const r = parseImportBytes(new Uint8Array(await file.arrayBuffer()), h.theme)
    if (!r.ok) { setMsg(r.error); return }
    onReplace({ title: r.title || undefined, theme: r.theme, blocks: r.blocks })
    const from = r.address && (r.address.neighbourhood !== h.neighbourhood || r.address.name !== h.name) ? ` from /${r.address.neighbourhood}/${r.address.name}` : ''
    setMsg(`Imported ${r.blocks.length} blocks${from}. Undo brings your old page back.${r.entries ? ' Guestbook entries stay in the file; they are not copied in.' : ''}`)
  }

  return (
    <section aria-label="Edit key, export and backup" className="mt-5 grid gap-4 border-t-[3px] border-ink pt-4">
      <h3 className="flex items-center gap-2 text-lg uppercase"><KeyRound aria-hidden size={20} /> Edit key</h3>
      <p className="text-sm">
        Your edit key lets you edit this page from another browser or after clearing this one. It is kept only in this browser;
        the server stores a scrambled copy (a hash) and cannot show it to you again. <strong>Anyone who has the key can edit your page</strong>, so keep it private.
      </p>
      {key ? (
        <>
          <div>
            <label htmlFor={keyId} className="mb-1 block font-display text-xs uppercase">Your edit key</label>
            <input id={keyId} className="field font-mono text-xs" readOnly type={showKey ? 'text' : 'password'} value={key} onFocus={(e) => e.target.select()} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setShowKey((v) => !v)} aria-pressed={showKey}>{showKey ? <EyeOff aria-hidden size={16} /> : <Eye aria-hidden size={16} />} {showKey ? 'Hide key' : 'Show key'}</button>
            <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={copyKey}><Copy aria-hidden size={16} /> Copy key</button>
            <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={downloadKey}><Download aria-hidden size={16} /> Download key file</button>
            <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setShowQr((v) => !v)} aria-pressed={showQr} aria-controls={`${keyId}-qr`}><QrIcon aria-hidden size={16} /> {showQr ? 'Hide QR code' : 'Show as QR code'}</button>
          </div>
          {confirmRotate ? (
            <div role="group" aria-label="Confirm a new edit key" className="grid gap-2 rounded-chunk border-[3px] border-ink bg-white p-3 text-sm">
              <p><strong>Retire the old key?</strong> Anyone who has the old key, including a copy you shared or lost, can no longer edit this page. Other browsers that hold the old key stop working until you give them the new one. This cannot be undone.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-brick !px-3 !text-xs" onClick={() => void rotateKey()} disabled={rotating}><RefreshCw aria-hidden size={16} /> {rotating ? 'Working...' : 'Yes, make a new key'}</button>
                <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setConfirmRotate(false)} disabled={rotating}>Keep the old key</button>
              </div>
            </div>
          ) : (
            <div>
              <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => setConfirmRotate(true)}><RefreshCw aria-hidden size={16} /> Make a new key and retire the old one</button>
              <p className="mt-1 text-sm text-neutral-700">Use this if the key was shared by mistake or you lost a device that held it.</p>
            </div>
          )}
          <div id={`${keyId}-qr`} hidden={!showQr}>
            {showQr && <QrCode text={key} label={`QR code of the edit key for /${h.neighbourhood}/${h.name}`} />}
            <p className="mt-1 text-sm text-neutral-700">Scan it with a phone camera to carry the key over. Made in your browser; nothing is sent anywhere.</p>
          </div>
        </>
      ) : (
        <p className="rounded-chunk border-[3px] border-dashed border-ink p-3 text-sm">This browser does not hold an edit key for this page.</p>
      )}
      <p role="status" className="text-sm font-medium empty:hidden">{keyMsg}</p>

      <h3 className="flex items-center gap-2 text-lg uppercase"><Package aria-hidden size={20} /> Export and backup</h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={zipExport} disabled={busy}><Archive aria-hidden size={16} /> {busy ? 'Packing...' : 'Download backup zip'}</button>
        <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={csvExport}><FileText aria-hidden size={16} /> Guestbook CSV</button>
        <label htmlFor={fileId} className="btn btn-paper cursor-pointer !px-3 !text-xs has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2"><FileUp aria-hidden size={16} /> Import from an export
          <input id={fileId} type="file" accept=".zip,.html,.htm,.json,application/zip,text/html,application/json" className="sr-only" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div>
      <p className="text-sm text-neutral-700">The zip holds the saved page, a JSON backup and a README, but never your edit key. Import takes the zip, the saved .html page or the .json backup.</p>
      <p role="status" className="text-sm font-medium empty:hidden">{msg}</p>

      <h3 className="flex items-center gap-2 text-lg uppercase"><Printer aria-hidden size={20} /> Print and plain views</h3>
      <div className="flex flex-wrap gap-2">
        <Link to={`/${h.neighbourhood}/${h.name}/box`} className="btn btn-paper !px-3 !text-xs"><Package aria-hidden size={16} /> Moving-box label</Link>
        <Link to={`/${h.neighbourhood}/${h.name}/text`} className="btn btn-paper !px-3 !text-xs"><FileText aria-hidden size={16} /> Text-only view</Link>
      </div>
    </section>
  )
}
