// Per-block overrides (background colour, spacing), shared by the live page, the builder preview and the export.
import type { CSSProperties } from 'react'
import type { Block } from '../types'
import { bestText, normalizeHex } from './contrast'

/** Class and style for the wrapper around one block. Colours are re-validated here, so bad data cannot reach CSS. */
export function blockWrap(b: Block): { className: string; style?: CSSProperties } {
  const bg = b.bg ? normalizeHex(b.bg) : null
  const classes = [
    b.space === 'tight' ? 'hs-sp-tight' : b.space === 'roomy' ? 'hs-sp-roomy' : '',
    bg ? 'hs-override' : '',
  ].filter(Boolean)
  return {
    className: classes.join(' '),
    style: bg ? ({ '--hs-bg': bg, '--hs-bg-text': bestText(bg) } as CSSProperties) : undefined,
  }
}
