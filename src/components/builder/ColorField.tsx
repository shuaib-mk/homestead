import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'
import { accentReport, normalizeHex } from '../../lib/contrast'

/** Hex colour input with a native picker and a live WCAG contrast readout for the text that will sit on it. */
const SWATCHES = ['#ffd23f', '#ff5a36', '#3ec1d3', '#2f9e6e', '#9b3d7a', '#16301f', '#ffffff', '#1d1b18']

export default function ColorField({ label, value, onChange, onReset, hint }: {
  label: string; value: string | undefined; onChange: (hex: string) => void; onReset: () => void; hint?: string
}) {
  const id = useId()
  const [draft, setDraft] = useState(value ?? '')
  const [prev, setPrev] = useState(value)
  if (value !== prev) { setPrev(value); setDraft(value ?? '') }
  const valid = normalizeHex(draft)
  const bad = draft.trim() !== '' && !valid
  const report = valid ? accentReport(valid) : null
  const set = (v: string) => { setDraft(v); const n = normalizeHex(v); if (n) onChange(n) }
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-display text-xs uppercase">{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={valid ?? '#ffffff'} onChange={(e) => set(e.target.value)}
          className="size-11 shrink-0 cursor-pointer rounded-chunk border-[3px] border-ink bg-white p-0.5" />
        <input id={id} className="field min-w-0" value={draft} maxLength={7} placeholder="#ff5a36" spellCheck={false} autoComplete="off"
          aria-invalid={bad} aria-describedby={`${id}-d`} onChange={(e) => set(e.target.value)} />
        <button type="button" className="btn btn-paper !px-3" onClick={() => { setDraft(''); onReset() }} disabled={!value} aria-label={`Reset ${label.toLowerCase()}`}><RotateCcw aria-hidden size={16} /></button>
      </div>
      <div role="group" aria-label={`${label} swatches`} className="mt-2 flex flex-wrap gap-1.5">
        {SWATCHES.map((c) => (
          <button key={c} type="button" aria-label={`Use ${c} for ${label.toLowerCase()}`} aria-pressed={valid === c} onClick={() => set(c)} style={{ background: c }}
            className={`relative size-11 rounded-chunk border-[3px] border-ink transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 ${valid === c ? 'outline outline-[3px] outline-offset-2 outline-sun' : ''}`} />
        ))}
      </div>
      <p id={`${id}-d`} className={`mt-1 text-sm ${bad ? 'font-medium text-red-700' : report && !report.aa ? 'font-medium text-red-700' : 'text-neutral-700'}`}>
        {bad ? 'Use a hex colour like #ff5a36.'
          : report ? `${report.text === '#ffffff' ? 'White' : 'Dark'} text on this colour: ${report.ratio.toFixed(1)} to 1. ${report.aa ? 'Passes WCAG AA.' : 'Below WCAG AA (4.5). Pick a lighter or darker colour so text stays readable.'}`
          : hint ?? 'Optional.'}
      </p>
    </div>
  )
}
