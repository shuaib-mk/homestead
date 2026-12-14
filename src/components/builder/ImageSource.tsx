import { ImagePlus, Trash2 } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { fitsPage, resizeToDataUrl } from '../../lib/imageResize'
import { safeImageUrl } from '../../lib/safeUrl'
import { SafeImg } from '../blocks/SimpleBlocks'

const urlError = (v: string) => (v.trim() && !safeImageUrl(v) ? 'Use a full web address that starts with https:// or http://' : undefined)

/** Picture source for a block: a web address, or a file dropped or chosen here, shrunk in the browser. Includes an inline preview with retry. */
export default function ImageSource({ label, url, alt, onUrl, pageBytes }: {
  label: string; url: string; alt: string; onUrl: (v: string) => void; pageBytes: number
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [msg, setMsg] = useState('')
  const uploaded = url.startsWith('data:')
  const err = uploaded ? undefined : urlError(url)

  async function take(file: File | undefined) {
    if (!file) return
    setMsg('Shrinking your picture...')
    const r = await resizeToDataUrl(file)
    if (!r.ok) { setMsg(r.error); return }
    if (!fitsPage(pageBytes - url.length, r.dataUrl.length)) { setMsg('This page is nearly full. Remove a picture or use a web address instead.'); return }
    onUrl(r.dataUrl)
    setMsg(`Added. The picture was shrunk to about ${Math.round(r.dataUrl.length / 1024)} kB and is saved with your page.`)
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]) }

  return (
    <div className="grid gap-2">
      {uploaded ? (
        <div className="flex items-center justify-between gap-2 rounded-chunk border-[3px] border-ink bg-neutral-100 p-2 text-sm">
          <span>{label}: uploaded picture ({Math.round(url.length / 1024)} kB)</span>
          <button type="button" className="btn btn-paper !px-3 !text-xs" onClick={() => { onUrl(''); setMsg('') }}><Trash2 aria-hidden size={16} /> Remove</button>
        </div>
      ) : (
        <div>
          <label htmlFor={id} className="mb-1 block font-display text-xs uppercase">{label}</label>
          <input id={id} className="field" value={url} maxLength={500} placeholder="https://..." aria-invalid={!!err} aria-describedby={err ? `${id}-e` : undefined} onChange={(e) => onUrl(e.target.value)} />
          {err && <p id={`${id}-e`} className="mt-1 text-sm font-medium text-red-700">{err}</p>}
        </div>
      )}
      {!uploaded && (
        <label onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={onDrop}
          className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-chunk border-[3px] border-dashed border-ink p-3 text-center text-sm font-bold transition-colors duration-150 hover:bg-sun focus-within:outline-3 focus-within:outline-offset-2 ${over ? 'bg-sun' : 'bg-white'}`}>
          <ImagePlus aria-hidden size={18} />
          <span>Drop a picture here, or choose a file</span>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a picture file"
            onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      )}
      <p role="status" className="text-sm text-neutral-700 empty:hidden">{msg}</p>
      {url.trim() && !err && <div className="aspect-[16/10] overflow-hidden rounded-chunk border-[3px] border-ink bg-neutral-100" data-testid="image-preview"><SafeImg url={url} alt={alt} /></div>}
    </div>
  )
}
