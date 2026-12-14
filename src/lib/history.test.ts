import { describe, expect, it } from 'vitest'
import { COALESCE_MS, HISTORY_LIMIT, canRedo, canUndo, createHistory, push, redo, undo } from './history'

describe('history', () => {
  it('undoes and redoes in order', () => {
    let h = createHistory('a')
    h = push(h, 'b'); h = push(h, 'c')
    expect(h.present).toBe('c')
    h = undo(h); expect(h.present).toBe('b')
    h = undo(h); expect(h.present).toBe('a')
    expect(canUndo(h)).toBe(false)
    h = redo(h); h = redo(h); expect(h.present).toBe('c')
    expect(canRedo(h)).toBe(false)
  })
  it('clears redo after a new edit', () => {
    let h = push(push(createHistory(1), 2), 3)
    h = undo(h); h = push(h, 9)
    expect(h.present).toBe(9)
    expect(canRedo(h)).toBe(false)
    expect(undo(h).present).toBe(2)
  })
  it('ignores a push of the identical value and no-ops at the ends', () => {
    const a = { x: 1 }
    const h = createHistory(a)
    expect(push(h, a)).toBe(h)
    expect(undo(h)).toBe(h)
    expect(redo(h)).toBe(h)
  })
  it('merges quick edits with the same key into one step', () => {
    let h = createHistory('')
    h = push(h, 'h', { key: 't', now: 0 })
    h = push(h, 'he', { key: 't', now: 200 })
    h = push(h, 'hel', { key: 't', now: 400 })
    expect(h.past).toEqual([''])
    expect(undo(h).present).toBe('')
  })
  it('starts a new step when the key changes or the pause is long', () => {
    let h = createHistory('')
    h = push(h, 'a', { key: 'x', now: 0 })
    h = push(h, 'ab', { key: 'y', now: 100 })
    h = push(h, 'abc', { key: 'y', now: 100 + COALESCE_MS + 1 })
    expect(h.past).toEqual(['', 'a', 'ab'])
  })
  it('caps the past at HISTORY_LIMIT', () => {
    let h = createHistory(0)
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = push(h, i)
    expect(h.past.length).toBe(HISTORY_LIMIT)
    expect(h.past[0]).toBe(20)
  })
})
