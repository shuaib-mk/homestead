import { normalizeHex } from '../../lib/contrast'
import type { WebButton } from '../../types'

/** One 88 by 31 button, drawn the same way in the editor and on the page. */
export default function ButtonPreview({ b }: { b: WebButton }) {
  return (
    <span role="img" aria-label={b.text || 'Button'} className="flex h-[31px] w-[88px] items-center justify-center overflow-hidden border-2 border-ink px-1 text-center font-display text-[10px] uppercase leading-none"
      style={{ background: normalizeHex(b.bg) ?? '#1a1a1a', color: normalizeHex(b.fg) ?? '#ffffff', boxShadow: 'inset 2px 2px 0 rgba(255,255,255,.45), inset -2px -2px 0 rgba(0,0,0,.35)' }}>{b.text}</span>
  )
}
