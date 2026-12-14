// Everything the builder's export buttons need, loaded on demand (dynamic import) to keep the entry bundle small.
import type { Homestead, Neighbourhood } from '../types'
import { makeBackup, zipReadme, type Backup } from './backup'
import { guestbookCsv } from './csv'
import exportCss from './exportCss'
import { exportHtml, imageSources } from './exportHtml'
import { embedImages, embeddedFontCss } from './offlineAssets'
import { repo } from './repo'
import { buildRing } from './webring'
import { zip } from './zip'

export interface BuiltExport {
  html: string
  backup: Backup
  /** Pictures still loading from other websites in the saved copy. */
  remote: number
  /** Font families embedded in the saved copy. */
  fonts: string[]
}

export async function buildExport(h: Homestead, hood: Neighbourhood, origin: string): Promise<BuiltExport> {
  const [guestbook, views, all] = await Promise.all([repo.listGuestbook(h.id), repo.getViews(h.id), repo.listHomesteads({ publishedOnly: true })])
  const backup = makeBackup(h, guestbook, origin)
  const base = { homestead: h, hood, guestbook, views, ring: buildRing(all, h), css: exportCss, origin, backup }
  const [images, fonts] = await Promise.all([embedImages(imageSources(exportHtml(base))), embeddedFontCss(h)])
  const html = exportHtml({ ...base, images, fontCss: fonts.css })
  return { html, backup, remote: imageSources(html).length, fonts: fonts.families }
}

export function exportZip(h: Homestead, built: BuiltExport, origin: string): Uint8Array {
  return zip([
    { name: 'index.html', data: built.html },
    { name: 'homestead.json', data: JSON.stringify(built.backup, null, 2) },
    { name: 'README.txt', data: zipReadme(h, origin) },
  ])
}

export async function guestbookArchive(h: Homestead): Promise<{ csv: string; count: number }> {
  const entries = await repo.listGuestbook(h.id)
  return { csv: guestbookCsv(entries), count: entries.length }
}

export function download(filename: string, data: string | Uint8Array, type: string): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
