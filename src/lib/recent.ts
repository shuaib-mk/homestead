import type { BlockType } from '../types'
import { parseJsonOr } from './safeJson'

const KEY = 'homestead.recentBlocks'
export const RECENT_MAX = 4

/** Put `t` first, drop any earlier copy, keep at most `max`. Pure. */
export function pushRecent(list: BlockType[], t: BlockType, max = RECENT_MAX): BlockType[] {
  return [t, ...list.filter((x) => x !== t)].slice(0, max)
}

export function loadRecent(valid: readonly BlockType[]): BlockType[] {
  try {
    const raw: unknown = parseJsonOr<unknown>(localStorage.getItem(KEY), [])
    return Array.isArray(raw) ? raw.filter((x): x is BlockType => valid.includes(x)).slice(0, RECENT_MAX) : []
  } catch { return [] }
}

export function saveRecent(list: BlockType[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* storage may be blocked; recents are a nicety */ }
}
