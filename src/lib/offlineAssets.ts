// Browser-only helpers that make the saved copy work offline: fonts and pictures become data URLs.
// Loaded lazily with the export code, so none of this (or the font files) is in the entry bundle.
import silk400 from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2?url'
import silk700 from '@fontsource/silkscreen/files/silkscreen-latin-700-normal.woff2?url'
import sg400 from '@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff2?url'
import sg700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url'
import cp400 from '@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2?url'
import cp700 from '@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2?url'
import lora400 from '@fontsource/lora/files/lora-latin-400-normal.woff2?url'
import lora700 from '@fontsource/lora/files/lora-latin-700-normal.woff2?url'
import type { Homestead } from '../types'

/** Per picture and per copy limits on embedded data, in characters of data URL. */
export const IMAGE_CAP = 400_000
export const IMAGES_TOTAL_CAP = 3_000_000
const MAX_SIDE = 1000

type Face = [family: string, weight: number, url: string]
const SILK: Face[] = [['Silkscreen', 400, silk400], ['Silkscreen', 700, silk700]]
const GROTESK: Face[] = [['Space Grotesk', 400, sg400], ['Space Grotesk', 700, sg700]]
const COURIER: Face[] = [['Courier Prime', 400, cp400], ['Courier Prime', 700, cp700]]
const LORA: Face[] = [['Lora', 400, lora400], ['Lora', 700, lora700]]

/** Only the faces this page shows: the sign and labels always use Silkscreen; the rest depends on the font pairing. */
export function facesFor(h: Homestead): Face[] {
  const pair = { press: GROTESK, zine: LORA, typewriter: COURIER, netscape: [] as Face[] }[h.theme.fontPair] ?? GROTESK
  const counter = h.blocks.some((b) => b.type === 'counter') && h.theme.fontPair !== 'typewriter' ? [COURIER[1]] : []
  return [...SILK, ...pair, ...counter]
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

/** @font-face rules with the font files inlined (latin subset). Faces that fail to load are skipped. */
export async function embeddedFontCss(h: Homestead): Promise<{ css: string; families: string[] }> {
  const rules = await Promise.all(facesFor(h).map(async ([family, weight, url]) => {
    try {
      const res = await fetch(url)
      if (!res.ok) return null
      const data = (await blobToDataUrl(await res.blob())).replace(/^data:[^;]*;/, 'data:font/woff2;')
      return { family, css: `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(${data}) format("woff2")}` }
    } catch { return null }
  }))
  const ok = rules.filter((r): r is { family: string; css: string } => r !== null)
  return { css: ok.map((r) => r.css).join('\n'), families: [...new Set(ok.map((r) => r.family))] }
}

function loadImage(src: string, cors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    const t = setTimeout(() => reject(new Error('timeout')), 8000)
    img.onload = () => { clearTimeout(t); resolve(img) }
    img.onerror = () => { clearTimeout(t); reject(new Error('load')) }
    img.src = src
  })
}

/** Redraws a picture at most MAX_SIDE pixels wide or tall as JPEG, shrinking further until it fits the cap. */
function shrink(img: HTMLImageElement, cap: number): string | null {
  for (const [side, q] of [[MAX_SIDE, 0.82], [800, 0.7], [560, 0.6]] as const) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const g = c.getContext('2d')
    if (!g) return null
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    const data = c.toDataURL('image/jpeg', q) // throws on a tainted canvas; the caller treats that as "keep the address"
    if (data.length <= cap) return data
  }
  return null
}

/**
 * Tries to inline each picture. Same-site files are fetched; pictures from other sites are drawn through a canvas,
 * which only works when that site allows cross-origin use (CORS). The CSP keeps fetch() to our own origin, so there
 * is no other way to read them. Anything that fails or would break the caps keeps its web address.
 */
export async function embedImages(urls: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  let total = 0
  for (const url of urls) {
    let abs: URL
    try { abs = new URL(url, window.location.href) } catch { continue }
    if (abs.protocol !== 'https:' && abs.origin !== window.location.origin) continue
    let data: string | null = null
    try {
      if (abs.origin === window.location.origin) {
        const res = await fetch(abs.href)
        const blob = res.ok ? await res.blob() : null
        if (blob && /^image\/(png|jpeg|gif|webp)$/.test(blob.type)) {
          data = await blobToDataUrl(blob)
          if (data.length > IMAGE_CAP) data = shrink(await loadImage(data, false), IMAGE_CAP)
        }
      } else {
        data = shrink(await loadImage(abs.href, true), IMAGE_CAP)
      }
    } catch { data = null }
    if (data && total + data.length <= IMAGES_TOTAL_CAP) { out[url] = data; total += data.length }
  }
  return out
}
