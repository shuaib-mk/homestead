import { parseJsonOr } from './safeJson'
// Local-only error log: a ring buffer in localStorage. Nothing is sent anywhere.
export const ERROR_LOG_KEY = 'homestead:errors'
export const ERROR_LOG_MAX = 50

export interface LoggedError { at: string; source: 'render' | 'window' | 'promise'; message: string; stack?: string }

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function defaultStore(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function readErrors(store: Store | null = defaultStore()): LoggedError[] {
  if (!store) return []
  try {
    const parsed: unknown = parseJsonOr<unknown>(store.getItem(ERROR_LOG_KEY), [])
    return Array.isArray(parsed) ? (parsed as LoggedError[]) : []
  } catch { return [] }
}

/** Appends an entry and drops the oldest beyond ERROR_LOG_MAX. Never throws. */
export function logError(source: LoggedError['source'], err: unknown, store: Store | null = defaultStore(), now: Date = new Date()): void {
  if (!store) return
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Unknown error')
  const entry: LoggedError = { at: now.toISOString(), source, message: e.message.slice(0, 500), stack: e.stack?.slice(0, 1500) }
  try { store.setItem(ERROR_LOG_KEY, JSON.stringify([...readErrors(store), entry].slice(-ERROR_LOG_MAX))) } catch { /* storage full or blocked: drop it */ }
}

export function clearErrors(store: Store | null = defaultStore()): void {
  try { store?.removeItem(ERROR_LOG_KEY) } catch { /* ignore */ }
}

let installed = false
/** Records uncaught errors and unhandled promise rejections. Safe to call twice. */
export function installGlobalErrorLog(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  window.addEventListener('error', (ev) => logError('window', ev.error ?? ev.message))
  window.addEventListener('unhandledrejection', (ev) => logError('promise', ev.reason))
}
