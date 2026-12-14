import { useId, type ReactNode } from 'react'
import { safeUrl } from '../../lib/safeUrl'

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (p: { id: string; describedBy?: string }) => ReactNode }) {
  const id = useId()
  const dId = `${id}-d`
  const describedBy = error || hint ? dId : undefined
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-display text-xs uppercase">{label}</label>
      {children({ id, describedBy })}
      {(error || hint) && <p id={dId} className={`mt-1 text-sm ${error ? 'font-medium text-red-700' : 'text-neutral-700'}`}>{error ?? hint}</p>}
    </div>
  )
}

export function TextInput({ label, value, onChange, max = 120, hint, error, placeholder }: { label: string; value: string; onChange: (v: string) => void; max?: number; hint?: string; error?: string; placeholder?: string }) {
  return (
    <Field label={label} hint={hint} error={error}>
      {({ id, describedBy }) => <input id={id} className="field" value={value} maxLength={max} placeholder={placeholder} aria-invalid={!!error} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}

export const urlError = (v: string) => (v.trim() && !safeUrl(v) ? 'Use a full web address that starts with https:// or http://' : undefined)
