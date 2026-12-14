/** WCAG 2.x colour helpers. Everything here works on '#rrggbb' strings. */

/** Accepts '#abc' or '#aabbcc' (with or without #), returns lowercase '#rrggbb', or null. */
export function normalizeHex(raw: string): string | null {
  const v = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(v)) return '#' + v.split('').map((c) => c + c).join('').toLowerCase()
  if (/^[0-9a-fA-F]{6}$/.test(v)) return '#' + v.toLowerCase()
  return null
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}

/** WCAG contrast ratio between two colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export const INK = '#1a1a1a'
export const WHITE = '#ffffff'

/** Whichever of ink or white has the higher contrast on the given background. */
export function bestText(bg: string): string {
  return contrastRatio(bg, INK) >= contrastRatio(bg, WHITE) ? INK : WHITE
}

/** Contrast of the best text colour on this background, and whether it meets WCAG AA for normal text (4.5). */
export function accentReport(bg: string): { text: string; ratio: number; aa: boolean } {
  const text = bestText(bg)
  const ratio = contrastRatio(bg, text)
  return { text, ratio, aa: ratio >= 4.5 }
}
