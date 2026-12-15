// Copying a page's content to a new address, and replacing the content of a page you already own.
// Both work on content only: blocks, theme and title. Ids, address, owner, guestbook and counter never travel.
import type { Block, Homestead, NeighbourhoodSlug, Theme } from '../types'
import { sanitizeBlocks, sanitizeTheme } from './blockSchema'
import { starterTheme } from './starter'

export interface PageContent { title: string; theme: Theme; blocks: Block[] }

/** A fresh copy of the page's content: every block gets a new id and goes back through the import checks. */
export function remixContent(src: Pick<Homestead, 'title' | 'theme' | 'blocks'>, hood: NeighbourhoodSlug): PageContent {
  return {
    title: src.title.slice(0, 80),
    theme: sanitizeTheme(src.theme, starterTheme(hood)),
    blocks: sanitizeBlocks(src.blocks),
  }
}

/** The homestead to save for a copy: the new page's identity with the copied content, as a draft. */
export function remixInto(target: Homestead, src: Pick<Homestead, 'title' | 'theme' | 'blocks'>): Homestead {
  const c = remixContent(src, target.neighbourhood)
  return { ...target, title: c.title, theme: c.theme, blocks: c.blocks, published: false }
}

/**
 * Applies imported, restored or templated content to a page you own. Only title, theme and blocks change;
 * whatever else the incoming object carries (id, address, publish state) is ignored.
 */
export function replaceContent(h: Homestead, next: { title?: string; theme: Theme; blocks: Block[] }): Homestead {
  return { ...h, title: next.title ?? h.title, theme: next.theme, blocks: next.blocks }
}

/** Query value for /new?copy=...: "neighbourhood/name". Returns null for anything else. */
export function parseCopyParam(v: string | null): { neighbourhood: string; name: string } | null {
  const m = /^([a-z]{3,20})\/([a-z0-9-]{3,24})$/.exec(v ?? '')
  return m ? { neighbourhood: m[1], name: m[2] } : null
}
