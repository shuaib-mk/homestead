/** Undo/redo history as a pure data structure. The builder keeps one of these for the page being edited. */
export interface History<T> {
  past: T[]
  present: T
  future: T[]
  /** Edits with the same key within COALESCE_MS share one undo step (typing in a field). */
  lastKey?: string
  lastAt?: number
}

export const HISTORY_LIMIT = 100
export const COALESCE_MS = 1000

export const createHistory = <T,>(present: T): History<T> => ({ past: [], present, future: [] })
export const canUndo = (h: History<unknown>) => h.past.length > 0
export const canRedo = (h: History<unknown>) => h.future.length > 0

export function push<T>(h: History<T>, next: T, opts: { key?: string; now?: number } = {}): History<T> {
  if (Object.is(next, h.present)) return h
  const now = opts.now ?? Date.now()
  const merge = opts.key !== undefined && opts.key === h.lastKey && h.lastAt !== undefined && now - h.lastAt < COALESCE_MS && h.past.length > 0
  const past = merge ? h.past : [...h.past, h.present].slice(-HISTORY_LIMIT)
  return { past, present: next, future: [], lastKey: opts.key, lastAt: now }
}

export function undo<T>(h: History<T>): History<T> {
  if (!canUndo(h)) return h
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }
}

export function redo<T>(h: History<T>): History<T> {
  if (!canRedo(h)) return h
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
}
