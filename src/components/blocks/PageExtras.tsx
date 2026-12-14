import { Clock, Wifi } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ymd } from '../../lib/blockLogic'
import type { Homestead } from '../../types'

/** "Last updated" date: the last save, or the day the page was claimed. */
export function lastUpdated(h: Homestead): string {
  const iso = h.theme.updatedAt ?? h.createdAt
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : ymd(d)
}

/** Footer: last-updated line and a visitor number ribbon. Used live, in the preview and in the export. */
export function PageMeta({ homestead, views }: { homestead: Homestead; views: number | null }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {views !== null && (
        <p className="hs-ribbon"><Wifi aria-hidden size={14} /> Visitor no. {views.toLocaleString('en')}</p>
      )}
      <p className="inline-flex items-center gap-2 text-sm font-medium"><Clock aria-hidden size={14} /> Last updated <time dateTime={lastUpdated(homestead)}>{lastUpdated(homestead)}</time></p>
    </div>
  )
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Opt-in pixel trail behind the pointer. Off under prefers-reduced-motion. */
export function CursorTrail() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (reduced()) return
    const el = box.current
    if (!el) return
    let last = 0
    const move = (e: PointerEvent) => {
      const now = performance.now()
      if (now - last < 40 || e.pointerType === 'touch') return
      last = now
      const dot = document.createElement('span')
      dot.className = 'hs-trail'
      dot.style.left = `${e.clientX - 4}px`
      dot.style.top = `${e.clientY - 4}px`
      el.appendChild(dot)
      setTimeout(() => dot.remove(), 650)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => { window.removeEventListener('pointermove', move); el.replaceChildren() }
  }, [])
  return <div ref={box} aria-hidden className="pointer-events-none" data-testid="cursor-trail" />
}

/** Opt-in loading screen in the style of a 56k modem. Any key, click or tap skips it. Shown once per tab. */
export function DialUp({ homesteadId }: { homesteadId: string }) {
  const key = `hs-dialup:${homesteadId}`
  const [open, setOpen] = useState(() => {
    if (reduced()) return false
    try { return sessionStorage.getItem(key) === null } catch { return true }
  })
  const close = () => { try { sessionStorage.setItem(key, '1') } catch { /* private mode */ } setOpen(false) }
  const skip = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    skip.current?.focus()
    const t = setTimeout(close, 3200)
    const onKey = () => close()
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  if (!open) return null
  return (
    <div role="dialog" aria-modal="true" aria-label="Connecting" onClick={close}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-ink p-6 text-center text-white">
      <p className="font-display text-xl uppercase">Connecting at 28.8 kbps</p>
      <div className="h-6 w-full max-w-xs border-[3px] border-white p-0.5" aria-hidden>
        <div className="hs-dial h-full bg-sun" />
      </div>
      <p className="text-sm opacity-90">Press any key or tap anywhere to skip.</p>
      <button ref={skip} type="button" className="btn btn-paper" onClick={close}>Skip</button>
    </div>
  )
}
