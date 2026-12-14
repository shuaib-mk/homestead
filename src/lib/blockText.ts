// Plain-text form of each block, for the text-only view and the moving-box contents list.
import type { Block } from '../types'
import { BLOCK_META } from '../components/builder/blockMeta'
import { safeUrl } from './safeUrl'

export interface BlockText {
  heading?: string
  paras: string[]
  links: { label: string; url: string }[]
  /** Pictures are described by their alt text. */
  pictures: string[]
}

const paras = (s: string) => s.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
const link = (label: string, url: string) => { const u = safeUrl(url); return u ? [{ label: label || u, url: u }] : [] }
const pic = (alt: string, url: string) => (url ? [alt.trim() || 'A picture without a description'] : [])

export function blockText(b: Block): BlockText {
  const t: BlockText = { paras: [], links: [], pictures: [] }
  switch (b.type) {
    case 'header': return { ...t, heading: b.title, paras: b.subtitle ? [b.subtitle] : [] }
    case 'text': return { ...t, paras: paras(b.body) }
    case 'image': return { ...t, pictures: pic(b.alt, b.url), paras: b.caption ? [b.caption] : [] }
    case 'gallery': return { ...t, pictures: b.images.flatMap((i) => pic(i.alt, i.url)) }
    case 'linklist': return { ...t, heading: b.heading, links: b.links.flatMap((l) => link(l.label, l.url)) }
    case 'guestbook': return { ...t, heading: b.heading }
    case 'counter': return { ...t, paras: [b.label] }
    case 'webring': return t
    case 'divider': return t
    case 'construction': return { ...t, paras: [b.message] }
    case 'stamps': return t
    case 'columns': return { ...t, pictures: pic(b.alt, b.url), paras: paras(b.body) }
    case 'nowplaying': return { ...t, paras: b.text ? [`${b.label}: ${b.text}`] : [] }
    case 'quote': return { ...t, heading: b.heading, paras: b.quotes.filter(Boolean) }
    case 'mood': return { ...t, paras: [[b.mood && `Mood: ${b.mood}`, b.status].filter(Boolean).join('. ')].filter(Boolean) }
    case 'countdown': return { ...t, paras: [[b.label, b.date].filter(Boolean).join(': ')].filter(Boolean) }
    case 'recipe': return { ...t, heading: b.title, paras: [[b.serves && `Serves ${b.serves}`, b.time].filter(Boolean).join(', '), ...b.ingredients.map((i) => `- ${i}`), ...paras(b.steps)].filter(Boolean) }
    case 'bookmarks': return { ...t, heading: b.heading, links: b.items.flatMap((i) => link(i.note ? `${i.label} (${i.note})` : i.label, i.url)) }
    case 'top8': return { ...t, heading: b.heading, links: b.friends.flatMap((f) => link(f.name, f.url)), paras: b.friends.filter((f) => !safeUrl(f.url) && f.name).map((f) => f.name) }
    case 'nowpage': return { ...t, heading: b.heading, paras: b.items.filter((i) => i.text).map((i) => (i.label ? `${i.label}: ${i.text}` : i.text)) }
    case 'poll': return { ...t, heading: b.question, paras: b.options.filter(Boolean).map((o) => `- ${o}`) }
    case 'guestmap': return { ...t, heading: b.heading, paras: b.places.filter(Boolean) }
    case 'linkcard': return { ...t, links: link(b.title, b.url) }
    case 'avatar': return { ...t, pictures: pic(b.alt, b.url) }
    case 'buttons': return { ...t, heading: b.heading, links: b.buttons.flatMap((x) => link(x.text, x.url)), paras: b.buttons.filter((x) => !safeUrl(x.url) && x.text).map((x) => x.text) }
    case 'sound': return t
  }
}

/** Short label for a block in a contents list: its own heading when it has one, else the block type. */
export function blockSummary(b: Block): string {
  const t = blockText(b)
  const label = BLOCK_META[b.type].label
  const own = t.heading?.trim()
  return own && own.toLowerCase() !== label.toLowerCase() ? `${label}: ${own}` : label
}
