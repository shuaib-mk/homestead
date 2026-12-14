import { describe, expect, it } from 'vitest'
import { SNAPSHOT_MAX, deleteSnapshot, listSnapshots, saveSnapshot } from './snapshots'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
const snap = (id: string, name = 'n') => ({ id, name, title: 't', theme: { pattern: 'plain' as const, fontPair: 'press' as const, accent: 0 }, blocks: [] })

describe('snapshots', () => {
  it('saves newest first and names unnamed ones', () => {
    const s = mem()
    saveSnapshot('h1', snap('a', 'First'), s, new Date('2025-02-01T10:00:00Z'))
    saveSnapshot('h1', snap('b', '  '), s, new Date('2025-02-01T11:30:00Z'))
    const list = listSnapshots('h1', s)
    expect(list.map((x) => x.id)).toEqual(['b', 'a'])
    expect(list[0].name).toBe('Snapshot 2025-02-01 11:30')
  })
  it('keeps pages separate and caps the count', () => {
    const s = mem()
    for (let i = 0; i < SNAPSHOT_MAX + 3; i++) saveSnapshot('h1', snap(String(i)), s)
    saveSnapshot('h2', snap('z'), s)
    expect(listSnapshots('h1', s).length).toBe(SNAPSHOT_MAX)
    expect(listSnapshots('h2', s).length).toBe(1)
  })
  it('deletes one and survives corrupt storage', () => {
    const s = mem()
    saveSnapshot('h1', snap('a'), s); saveSnapshot('h1', snap('b'), s)
    deleteSnapshot('h1', 'a', s)
    expect(listSnapshots('h1', s).map((x) => x.id)).toEqual(['b'])
    s.setItem('homestead:v1:snapshots:h3', '{nope')
    expect(listSnapshots('h3', s)).toEqual([])
  })
  it('reports failure when storage throws', () => {
    const s = { getItem: () => null, setItem: () => { throw new Error('full') } }
    expect(saveSnapshot('h1', snap('a'), s)).toBe(false)
  })
})
