import { parseJsonOr } from '../safeJson'
/** Owner edit tokens for Supabase mode. The token stays in this browser; the server stores only its SHA-256 hash. */
const TOKENS_KEY = 'homestead:v1:tokens'
const memory = new Map<string, string>()

const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

export function newToken(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return hex(new Uint8Array(digest))
}

function readAll(): Record<string, string> {
  try { return parseJsonOr<Record<string, string>>(localStorage.getItem(TOKENS_KEY), {}) } catch { return {} }
}

export function saveToken(homesteadId: string, token: string): void {
  memory.set(homesteadId, token)
  try { localStorage.setItem(TOKENS_KEY, JSON.stringify({ ...readAll(), [homesteadId]: token })) } catch { /* memory copy lasts the session */ }
}

export function getToken(homesteadId: string): string | null {
  return readAll()[homesteadId] ?? memory.get(homesteadId) ?? null
}

/**
 * Key rotation changes the server hash and the browser token in two steps that cannot be one transaction. The new
 * token is written here, under its own key, BEFORE the server call, so a lost response or a closed tab never leaves
 * the only copy of the new key in memory. A pending token is promoted once the server is known to hold its hash.
 */
const PENDING_KEY = 'homestead:v1:pending-tokens'

function readPending(): Record<string, string> {
  try { return parseJsonOr<Record<string, string>>(localStorage.getItem(PENDING_KEY), {}) } catch { return {} }
}

/** Returns false when the browser would not store it (private mode, quota). The caller must not go on then. */
export function savePendingToken(homesteadId: string, token: string): boolean {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ...readPending(), [homesteadId]: token }))
    return readPending()[homesteadId] === token
  } catch { return false }
}

export function getPendingToken(homesteadId: string): string | null {
  return readPending()[homesteadId] ?? null
}

export function clearPendingToken(homesteadId: string): void {
  const all = readPending()
  delete all[homesteadId]
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(all)) } catch { /* nothing more to do */ }
}

/** Makes the pending token the page's token. Returns false if the browser would not store it. */
export function promotePendingToken(homesteadId: string): boolean {
  const token = getPendingToken(homesteadId)
  if (!token) return false
  saveToken(homesteadId, token)
  const stored = readAll()[homesteadId] === token
  if (stored) clearPendingToken(homesteadId)
  return stored
}
