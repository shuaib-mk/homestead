// Resize an image file in the browser and return a small data URL. The maths is split out so it can be tested.
import { DATA_IMAGE_MAX } from './safeUrl'

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_SOURCE_BYTES = 15_000_000
/** Page budget in bytes as the server counts them (see pageSize.ts), 50 000 under the 500 000 byte server limit. */
export const PAGE_BUDGET = 450_000

/** Scales (w, h) down so the longest side is at most max. Never scales up. */
export function fitWithin(w: number, h: number, max: number): { width: number; height: number } {
  if (w <= 0 || h <= 0) return { width: 1, height: 1 }
  const k = Math.min(1, max / Math.max(w, h))
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }
}

export function checkFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Use a JPEG, PNG or WebP picture.'
  if (file.size > MAX_SOURCE_BYTES) return 'That picture is over 15 MB. Pick a smaller one.'
  return null
}

/** True if adding `extra` characters to a page of `pageSize` still fits the page budget. */
export const fitsPage = (pageSize: number, extra: number) => pageSize + extra <= PAGE_BUDGET

export type ResizeResult = { ok: true; dataUrl: string } | { ok: false; error: string }

/** Draws the file to a canvas no bigger than 1000px on the longest side, lowering JPEG quality until it fits the cap. */
export async function resizeToDataUrl(file: File, maxDim = 1000): Promise<ResizeResult> {
  const bad = checkFile(file)
  if (bad) return { ok: false, error: bad }
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file) } catch { return { ok: false, error: 'That file could not be read as a picture.' } }
  let dim = maxDim
  for (let attempt = 0; attempt < 6; attempt++) {
    const { width, height } = fitWithin(bmp.width, bmp.height, dim)
    const canvas = document.createElement('canvas')
    canvas.width = width; canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) break
    ctx.drawImage(bmp, 0, 0, width, height)
    for (const q of [0.82, 0.68, 0.5]) {
      const url = canvas.toDataURL('image/jpeg', q)
      if (url.length <= DATA_IMAGE_MAX * 0.75) { bmp.close(); return { ok: true, dataUrl: url } }
    }
    dim = Math.round(dim * 0.75)
  }
  bmp.close()
  return { ok: false, error: 'Could not shrink that picture enough. Try a smaller one.' }
}
