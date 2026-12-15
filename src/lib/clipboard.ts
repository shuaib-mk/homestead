// Block clipboard in localStorage, so blocks can be copied on one page and pasted on another in the same browser.
import type { Block } from '../types'
import { sanitizeBlocks } from './blockSchema'
import { parseJsonOr } from './safeJson'

export const CLIPBOARD_KEY = 'homestead:v1:clipboard'
type Store = Pick<Storage, 'getItem' | 'setItem'>

function defaultStore(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function copyBlocks(blocks: Block[], store: Store | null = defaultStore()): boolean {
  if (!store || blocks.length === 0) return false
  try { store.setItem(CLIPBOARD_KEY, JSON.stringify(blocks)); return true } catch { return false }
}

/** Blocks on the clipboard, validated and with fresh ids so they can be inserted as new blocks. */
export function pasteBlocks(store: Store | null = defaultStore()): Block[] {
  if (!store) return []
  try { return sanitizeBlocks(parseJsonOr<unknown>(store.getItem(CLIPBOARD_KEY), [])) } catch { return [] }
}

export function hasClipboard(store: Store | null = defaultStore()): boolean {
  return pasteBlocks(store).length > 0
}
