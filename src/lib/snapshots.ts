// Named snapshots of a page, kept in this browser only (localStorage). Never sent to the server.
import type { Block, Theme } from '../types'
import { parseJsonOr } from './safeJson'

export const SNAPSHOT_MAX = 10
export interface Snapshot { id: string; name: string; at: string; title: string; theme: Theme; blocks: Block[] }

type Store = Pick<Storage, 'getItem' | 'setItem'>
const keyFor = (homesteadId: string) => `homestead:v1:snapshots:${homesteadId}`

function defaultStore(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function listSnapshots(homesteadId: string, store: Store | null = defaultStore()): Snapshot[] {
  if (!store) return []
  try {
    const parsed: unknown = parseJsonOr<unknown>(store.getItem(keyFor(homesteadId)), [])
    return Array.isArray(parsed) ? (parsed as Snapshot[]).filter((s) => s && typeof s.id === 'string' && Array.isArray(s.blocks)) : []
  } catch { return [] }
}

/** Adds a snapshot, newest first, keeping at most SNAPSHOT_MAX. Returns false if storage refused it. */
export function saveSnapshot(homesteadId: string, snap: Omit<Snapshot, 'name' | 'at'> & { name: string }, store: Store | null = defaultStore(), now: Date = new Date()): boolean {
  if (!store) return false
  const name = snap.name.trim().slice(0, 40) || `Snapshot ${now.toISOString().slice(0, 16).replace('T', ' ')}`
  const next = [{ ...snap, name, at: now.toISOString() }, ...listSnapshots(homesteadId, store)].slice(0, SNAPSHOT_MAX)
  try { store.setItem(keyFor(homesteadId), JSON.stringify(next)); return true } catch { return false }
}

export function deleteSnapshot(homesteadId: string, id: string, store: Store | null = defaultStore()): void {
  if (!store) return
  try { store.setItem(keyFor(homesteadId), JSON.stringify(listSnapshots(homesteadId, store).filter((s) => s.id !== id))) } catch { /* ignore */ }
}
