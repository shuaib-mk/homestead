import { Eraser, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { friendHref, isYmd, linkCardInfo } from '../../lib/blockLogic'
import type { Block } from '../../types'
import ButtonPreview from '../blocks/ButtonPreview'
import ColorField from './ColorField'
import { Field, TextInput, urlError } from './fields'

type Of<T extends Block['type']> = Extract<Block, { type: T }>
type P<T extends Block['type']> = { b: Of<T>; set: (b: Block) => void }

const AddButton = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: string }) => (
  <button type="button" className="btn btn-paper justify-self-start" disabled={disabled} onClick={onClick}><Plus aria-hidden size={16} /> {children}</button>
)
const RemoveButton = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <button type="button" className="btn btn-paper justify-self-start" onClick={onClick}><Trash2 aria-hidden size={16} /> {children}</button>
)

/** One item per line. The raw lines round-trip, so pressing Enter works while typing. */
function Lines({ label, hint, value, onChange, max, lineMax, rows = 5 }: { label: string; hint: string; value: string[]; onChange: (v: string[]) => void; max: number; lineMax: number; rows?: number }) {
  return (
    <Field label={label} hint={hint}>
      {({ id, describedBy }) => (
        <textarea id={id} className="field" rows={rows} aria-describedby={describedBy} value={value.join('\n')}
          onChange={(e) => onChange(e.target.value.split('\n').slice(0, max).map((l) => l.slice(0, lineMax)))} />
      )}
    </Field>
  )
}

export function NowPlaying({ b, set }: P<'nowplaying'>) {
  return (<>
    <TextInput label="Label" value={b.label} max={40} onChange={(label) => set({ ...b, label })} />
    <TextInput label="Song" value={b.text} max={120} placeholder="Artist - Song title" onChange={(text) => set({ ...b, text })} />
  </>)
}

export function Quotes({ b, set }: P<'quote'>) {
  return (<>
    <TextInput label="Heading" value={b.heading} max={60} onChange={(heading) => set({ ...b, heading })} />
    <Lines label="Quotes" hint="One quote per line, up to 30. The page shows a different one each day, in order." value={b.quotes} max={30} lineMax={240} rows={7} onChange={(quotes) => set({ ...b, quotes })} />
  </>)
}

export function Mood({ b, set }: P<'mood'>) {
  return (<>
    <TextInput label="Mood" value={b.mood} max={40} placeholder="Cheerful" onChange={(mood) => set({ ...b, mood })} />
    <TextInput label="Status line" value={b.status} max={140} onChange={(status) => set({ ...b, status })} />
  </>)
}

export function Countdown({ b, set }: P<'countdown'>) {
  return (<>
    <TextInput label="What are you counting down to?" value={b.label} max={80} onChange={(label) => set({ ...b, label })} />
    <Field label="Date" error={b.date && !isYmd(b.date) ? 'Pick a real date.' : undefined} hint="The count updates every day the page is opened.">
      {({ id, describedBy }) => <input id={id} type="date" className="field" value={b.date} aria-describedby={describedBy} onChange={(e) => set({ ...b, date: e.target.value })} />}
    </Field>
  </>)
}

export function Recipe({ b, set }: P<'recipe'>) {
  return (<>
    <TextInput label="Recipe name" value={b.title} max={80} onChange={(title) => set({ ...b, title })} />
    <div className="grid grid-cols-2 gap-3">
      <TextInput label="Serves" value={b.serves} max={30} onChange={(serves) => set({ ...b, serves })} />
      <TextInput label="Time" value={b.time} max={30} onChange={(time) => set({ ...b, time })} />
    </div>
    <Lines label="Ingredients" hint="One per line." value={b.ingredients} max={30} lineMax={100} onChange={(ingredients) => set({ ...b, ingredients })} />
    <Field label="Method" hint="One step per line.">
      {({ id, describedBy }) => <textarea id={id} className="field min-h-32" rows={6} maxLength={2000} value={b.steps} aria-describedby={describedBy} onChange={(e) => set({ ...b, steps: e.target.value })} />}
    </Field>
  </>)
}

export function Bookmarks({ b, set }: P<'bookmarks'>) {
  const upd = (i: number, patch: Partial<{ label: string; url: string; note: string }>) => set({ ...b, items: b.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  return (<>
    <TextInput label="Heading" value={b.heading} max={80} onChange={(heading) => set({ ...b, heading })} />
    {b.items.map((it, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Bookmark {i + 1}</legend>
        <TextInput label="Label" value={it.label} max={80} onChange={(label) => upd(i, { label })} />
        <TextInput label="Web address" value={it.url} max={500} placeholder="https://..." error={urlError(it.url)} onChange={(url) => upd(i, { url })} />
        <TextInput label="Note" value={it.note} max={140} onChange={(note) => upd(i, { note })} />
        <RemoveButton onClick={() => set({ ...b, items: b.items.filter((_, j) => j !== i) })}>{`Remove bookmark ${i + 1}`}</RemoveButton>
      </fieldset>
    ))}
    {b.items.length === 0 && <p className="text-neutral-700">The shelf is empty. Add a bookmark below.</p>}
    <AddButton disabled={b.items.length >= 12} onClick={() => set({ ...b, items: [...b.items, { label: '', url: '', note: '' }] })}>Add bookmark</AddButton>
  </>)
}

export function Top8({ b, set }: P<'top8'>) {
  const upd = (i: number, patch: Partial<{ name: string; url: string }>) => set({ ...b, friends: b.friends.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const bad = (v: string) => (v.trim() && !linkCardOk(v) ? 'Use an address like soho/lenses-by-mara or a full https:// link.' : undefined)
  return (<>
    <TextInput label="Heading" value={b.heading} max={60} onChange={(heading) => set({ ...b, heading })} />
    {b.friends.map((f, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Friend {i + 1}</legend>
        <TextInput label="Name" value={f.name} max={40} onChange={(name) => upd(i, { name })} />
        <TextInput label="Homestead address or link" value={f.url} max={500} placeholder="soho/lenses-by-mara" error={bad(f.url)} onChange={(url) => upd(i, { url })} />
        <RemoveButton onClick={() => set({ ...b, friends: b.friends.filter((_, j) => j !== i) })}>{`Remove friend ${i + 1}`}</RemoveButton>
      </fieldset>
    ))}
    {b.friends.length === 0 && <p className="text-neutral-700">No friends yet. Add up to eight.</p>}
    <AddButton disabled={b.friends.length >= 8} onClick={() => set({ ...b, friends: [...b.friends, { name: '', url: '' }] })}>Add friend</AddButton>
    {b.friends.length >= 8 && <p className="text-sm text-neutral-700">Eight is the limit. That is the rule.</p>}
  </>)
}
const linkCardOk = (v: string) => friendHref(v, 'https://x.test') !== null

export function NowPage({ b, set }: P<'nowpage'>) {
  const upd = (i: number, patch: Partial<{ label: string; text: string }>) => set({ ...b, items: b.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  return (<>
    <TextInput label="Heading" value={b.heading} max={60} onChange={(heading) => set({ ...b, heading })} />
    {b.items.map((it, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Item {i + 1}</legend>
        <TextInput label="Label" value={it.label} max={30} placeholder="Reading" onChange={(label) => upd(i, { label })} />
        <TextInput label="What" value={it.text} max={200} onChange={(text) => upd(i, { text })} />
        <RemoveButton onClick={() => set({ ...b, items: b.items.filter((_, j) => j !== i) })}>{`Remove item ${i + 1}`}</RemoveButton>
      </fieldset>
    ))}
    <AddButton disabled={b.items.length >= 6} onClick={() => set({ ...b, items: [...b.items, { label: '', text: '' }] })}>Add item</AddButton>
  </>)
}

export function Poll({ b, set }: P<'poll'>) {
  return (<>
    <TextInput label="Question" value={b.question} max={140} onChange={(question) => set({ ...b, question })} />
    {b.options.map((o, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Option {i + 1}</legend>
        <TextInput label="Answer" value={o} max={60} onChange={(v) => set({ ...b, options: b.options.map((x, j) => (j === i ? v : x)) })} />
        <RemoveButton onClick={() => set({ ...b, options: b.options.filter((_, j) => j !== i) })}>{`Remove option ${i + 1}`}</RemoveButton>
      </fieldset>
    ))}
    <AddButton disabled={b.options.length >= 5} onClick={() => set({ ...b, options: [...b.options, ''] })}>Add option</AddButton>
    {b.options.filter((o) => o.trim()).length < 2 && <p className="text-sm font-medium text-red-700">A poll needs at least two options.</p>}
    <p className="rounded-chunk bg-neutral-100 p-3 text-sm">Votes are stored in each visitor's own browser. You will not see a tally and visitors cannot see each other's votes. A shared poll needs a server, which this site does not have yet.</p>
  </>)
}

export function GuestMap({ b, set }: P<'guestmap'>) {
  return (<>
    <TextInput label="Heading" value={b.heading} max={60} onChange={(heading) => set({ ...b, heading })} />
    <Lines label="Places" hint="One city or country per line, up to 40. You type these yourself." value={b.places} max={40} lineMax={60} onChange={(places) => set({ ...b, places })} />
    <p className="rounded-chunk bg-neutral-100 p-3 text-sm">This is a list you keep by hand. It does not collect visitors' locations.</p>
  </>)
}

export function LinkCard({ b, set }: P<'linkcard'>) {
  const info = linkCardInfo(b.url)
  return (<>
    <TextInput label="YouTube or Spotify address" value={b.url} max={500} placeholder="https://open.spotify.com/..."
      error={b.url.trim() && !info ? 'Paste an https:// link from youtube.com, youtu.be or open.spotify.com.' : undefined}
      onChange={(url) => set({ ...b, url })} />
    <TextInput label="Title" value={b.title} max={100} onChange={(title) => set({ ...b, title })} />
    <p className="rounded-chunk bg-neutral-100 p-3 text-sm">This makes a link card. It does not embed a player, so nothing loads from YouTube or Spotify until a visitor clicks.</p>
  </>)
}

export function SoundEd({ b, set }: P<'sound'>) {
  return (<>
    <TextInput label="Button label" value={b.label} max={60} onChange={(label) => set({ ...b, label })} />
    <p className="rounded-chunk bg-neutral-100 p-3 text-sm">Visitors see a Play button. Nothing plays until they press it, and it stops when they leave. In a saved copy the button is replaced by a note.</p>
  </>)
}

export function Buttons({ b, set }: P<'buttons'>) {
  const upd = (i: number, patch: Partial<Of<'buttons'>['buttons'][number]>) => set({ ...b, buttons: b.buttons.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  return (<>
    <TextInput label="Heading" value={b.heading} max={60} onChange={(heading) => set({ ...b, heading })} />
    {b.buttons.map((x, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Button {i + 1}</legend>
        <ButtonPreview b={x} />
        <TextInput label="Text" value={x.text} max={16} hint="Up to 16 characters. It is 88 by 31 pixels, so keep it short." onChange={(text) => upd(i, { text })} />
        <ColorField label="Background" value={x.bg} onChange={(bg) => upd(i, { bg })} onReset={() => upd(i, { bg: '#1a1a1a' })} />
        <ColorField label="Text colour" value={x.fg} onChange={(fg) => upd(i, { fg })} onReset={() => upd(i, { fg: '#ffffff' })} />
        <TextInput label="Link (optional)" value={x.url} max={500} placeholder="https://..." error={urlError(x.url)} onChange={(url) => upd(i, { url })} />
        <RemoveButton onClick={() => set({ ...b, buttons: b.buttons.filter((_, j) => j !== i) })}>{`Remove button ${i + 1}`}</RemoveButton>
      </fieldset>
    ))}
    <AddButton disabled={b.buttons.length >= 12} onClick={() => set({ ...b, buttons: [...b.buttons, { text: 'My button', bg: '#e63946', fg: '#ffffff', url: '' }] })}>Add button</AddButton>
  </>)
}

// ---- Pixel avatar -------------------------------------------------------

const N = 16
const SCALE = 8
const COLOURS = ['#1a1a1a', '#ffffff', '#e63946', '#f4a261', '#ffd23f', '#2a9d8f', '#3a86ff', '#8338ec', '#ff70a6', '#8d5524', '#c68642', '#6c757d']

function toPng(grid: string[]): string {
  const c = document.createElement('canvas')
  c.width = c.height = N * SCALE
  const g = c.getContext('2d')!
  grid.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect((i % N) * SCALE, Math.floor(i / N) * SCALE, SCALE, SCALE) } })
  return c.toDataURL('image/png')
}

/** Reads a saved avatar PNG back into a 16 by 16 grid by sampling the middle of each cell. */
function fromPng(url: string, done: (g: string[]) => void) {
  const im = new Image()
  im.onload = () => {
    const c = document.createElement('canvas')
    c.width = c.height = N * SCALE
    const g = c.getContext('2d')!
    g.drawImage(im, 0, 0, N * SCALE, N * SCALE)
    const grid = Array.from({ length: N * N }, (_, i) => {
      const d = g.getImageData((i % N) * SCALE + SCALE / 2, Math.floor(i / N) * SCALE + SCALE / 2, 1, 1).data
      return d[3] < 128 ? '' : '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
    })
    done(grid)
  }
  im.src = url
}

export function Avatar({ b, set }: P<'avatar'>) {
  const [grid, setGrid] = useState<string[]>(() => Array(N * N).fill(''))
  const [colour, setColour] = useState(COLOURS[0])
  const [cursor, setCursor] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const latest = useRef({ b, set })
  latest.current = { b, set }

  useEffect(() => {
    if (b.url.startsWith('data:image/png')) fromPng(b.url, setGrid)
    // Only load once when the editor opens; later edits come from this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const g = canvas.current?.getContext('2d')
    if (!g) return
    g.clearRect(0, 0, N * SCALE, N * SCALE)
    for (let i = 0; i < N * N; i++) {
      const x = (i % N) * SCALE, y = Math.floor(i / N) * SCALE
      g.fillStyle = ((i % N) + Math.floor(i / N)) % 2 ? '#e5e5e5' : '#f5f5f5'
      g.fillRect(x, y, SCALE, SCALE)
      if (grid[i]) { g.fillStyle = grid[i]; g.fillRect(x, y, SCALE, SCALE) }
    }
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 1
    g.strokeRect((cursor % N) * SCALE + 0.5, Math.floor(cursor / N) * SCALE + 0.5, SCALE - 1, SCALE - 1)
  }, [grid, cursor])

  const commit = useCallback((g: string[]) => {
    const { b: cb, set: cs } = latest.current
    cs({ ...cb, url: g.some(Boolean) ? toPng(g) : '' })
  }, [])

  const gridRef = useRef(grid)
  gridRef.current = grid
  const paint = (i: number): string[] => {
    const next = gridRef.current.slice()
    next[i] = colour
    gridRef.current = next
    setGrid(next)
    return next
  }
  const cellAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(N - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * N)))
    const y = Math.min(N - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * N)))
    return y * N + x
  }
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawing.current = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const i = cellAt(e)
    setCursor(i)
    paint(i)
  }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const i = cellAt(e)
    if (i !== cursor) { setCursor(i); paint(i) }
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    commit(gridRef.current)
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); commit(paint(cursor)); return }
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (!dx && !dy) return
    e.preventDefault()
    const x = (cursor % N) + dx, y = Math.floor(cursor / N) + dy
    if (x >= 0 && x < N && y >= 0 && y < N) setCursor(y * N + x)
  }

  return (<>
    <fieldset>
      <legend className="mb-2 font-display text-xs uppercase">Colour</legend>
      <div className="grid grid-cols-6 gap-2">
        {COLOURS.map((c) => (
          <button key={c} type="button" aria-pressed={colour === c} aria-label={`Paint with ${c}`} onClick={() => setColour(c)}
            className={`size-11 rounded-chunk border-[3px] border-ink transition-transform duration-150 active:scale-95 ${colour === c ? 'outline outline-[3px] outline-offset-2 outline-sun' : ''}`} style={{ background: c }} />
        ))}
        <button type="button" aria-pressed={colour === ''} aria-label="Eraser" onClick={() => setColour('')}
          className={`flex size-11 items-center justify-center rounded-chunk border-[3px] border-ink bg-white ${colour === '' ? 'outline outline-[3px] outline-offset-2 outline-sun' : ''}`}><Eraser aria-hidden size={20} /></button>
      </div>
    </fieldset>
    <div>
      <p className="mb-1 font-display text-xs uppercase">Canvas</p>
      <canvas ref={canvas} width={N * SCALE} height={N * SCALE} tabIndex={0} role="application" data-testid="avatar-canvas"
        aria-label="Pixel canvas, 16 by 16. Use the arrow keys to move and Space to paint."
        className="aspect-square w-full max-w-72 touch-none border-[3px] border-ink bg-white [image-rendering:pixelated] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-sun"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} />
      <p className="mt-1 text-sm text-neutral-700">Click or drag to paint. With a keyboard, arrow keys move and Space paints. Your drawing saves as a small PNG picture.</p>
    </div>
    <button type="button" className="btn btn-paper justify-self-start" onClick={() => { const g = Array(N * N).fill(''); setGrid(g); commit(g) }}><Trash2 aria-hidden size={16} /> Clear canvas</button>
    <TextInput label="Alt text" value={b.alt} max={200} hint="Describe your avatar for people who cannot see it." onChange={(alt) => set({ ...b, alt })} />
  </>)
}
