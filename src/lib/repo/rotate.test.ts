import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Homestead } from '../../types'
import { parseEditKey } from '../editKey'
import { getPendingToken, getToken, hashToken, saveToken } from './editToken'

// The suite runs in Node, which has no localStorage. This stand-in can be told to refuse writes.
const store = new Map<string, string>()
const storage = { full: false }
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { if (storage.full) throw new Error('QuotaExceededError'); store.set(k, v) },
  removeItem: (k: string) => { store.delete(k) },
})

const rpc = vi.fn()
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc, from: () => ({}) }) }))

const { localRepo } = await import('./localRepo')
const { createSupabaseRepo } = await import('./supabaseRepo')

const page = (id: string): Homestead => ({
  id, neighbourhood: 'soho', name: 'mara-test', title: 't', published: true, createdAt: '2025-01-01T00:00:00Z',
  theme: { pattern: 'plain', fontPair: 'press', accent: 0 }, blocks: [],
})
const tokenOf = (key: string) => {
  const p = parseEditKey(key)
  if (!p.ok) throw new Error(p.error)
  return p.key.token
}

describe('demo mode key rotation', () => {
  it('makes a new key, retires the old one and keeps the page', async () => {
    const h = await localRepo.createHomestead('soho', 'rotate-me')
    const oldKey = (await localRepo.getEditKey(h))!
    const newKey = await localRepo.rotateEditKey(h)
    expect(newKey).not.toBe(oldKey)
    expect(tokenOf(newKey)).toHaveLength(64)
    // the old key no longer restores ownership; the new one does
    await expect(localRepo.restoreEditKey(oldKey)).rejects.toThrow(/does not match/)
    await expect(localRepo.restoreEditKey(newKey)).resolves.toMatchObject({ name: 'rotate-me' })
    expect(await localRepo.getEditKey(h)).toBe(newKey)
    expect(localRepo.isOwner(h.id)).toBe(true)
  })
  it('refuses a page this browser does not own', async () => {
    const sample = (await localRepo.listHomesteads()).find((x) => x.id === '00000000-0000-4000-8000-000000000001')!
    await expect(localRepo.rotateEditKey(sample)).rejects.toThrow(/Only the owner/)
  })
})

describe('Supabase mode key rotation', () => {
  const id = '00000000-0000-4000-8000-0000000000aa'
  beforeEach(() => { rpc.mockReset(); store.clear(); storage.full = false })

  it('sends the current token and the hash of the new one, then holds the new token', async () => {
    const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
    const { saveToken } = await import('./editToken')
    saveToken(id, 'old-token')
    rpc.mockResolvedValueOnce({ data: null, error: null })
    const key = await repo.rotateEditKey(page(id))
    const [fn, args] = rpc.mock.calls[0]
    expect(fn).toBe('rotate_edit_token')
    expect(args.hid).toBe(id)
    expect(args.old_token).toBe('old-token')
    expect(args.new_hash).toBe(await hashToken(tokenOf(key)))
    expect(args.new_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(getToken(id)).toBe(tokenOf(key))
    expect(tokenOf(key)).not.toBe('old-token')
  })
  it('keeps the old key when the server refuses', async () => {
    const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
    const { saveToken } = await import('./editToken')
    saveToken(id, 'still-mine')
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'not the owner of this homestead', code: '42501' } })
    await expect(repo.rotateEditKey(page(id))).rejects.toThrow(/Could not make a new edit key/)
    expect(getToken(id)).toBe('still-mine')
  })
  it('does not call the server without a key', async () => {
    const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
    await expect(repo.rotateEditKey(page('00000000-0000-4000-8000-0000000000bb'))).rejects.toThrow(/does not hold the edit key/)
    expect(rpc).not.toHaveBeenCalled()
  })

  describe('a rotation that is cut off', () => {
    const rid = '00000000-0000-4000-8000-0000000000cc'
    const hashes = new Map<string, string>() // what a "server" would hold: token hash per page
    beforeEach(() => { hashes.clear() })

    it('writes the new key to storage BEFORE the server call', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-a')
      let pendingSeenByServer: string | null = null
      rpc.mockImplementationOnce(async (_fn: string, args: { new_hash: string }) => {
        pendingSeenByServer = getPendingToken(rid)
        expect(await hashToken(pendingSeenByServer!)).toBe(args.new_hash)
        return { data: null, error: null }
      })
      const key = await repo.rotateEditKey(page(rid))
      expect(pendingSeenByServer).toBe(tokenOf(key))
      expect(getPendingToken(rid)).toBeNull() // promoted afterwards
      expect(getToken(rid)).toBe(tokenOf(key))
    })
    it('lost response, server committed: the new key is recovered and promoted', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-b')
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Failed to fetch', code: '' } })
      rpc.mockResolvedValueOnce({ data: true, error: null }) // check_edit_token(pending) says the server has it
      const key = await repo.rotateEditKey(page(rid))
      expect(rpc.mock.calls[1][0]).toBe('check_edit_token')
      expect(getToken(rid)).toBe(tokenOf(key))
      expect(getPendingToken(rid)).toBeNull()
    })
    it('lost response, server did not commit: old key stays, pending copy is dropped', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-c')
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch', code: '' } })
      rpc.mockResolvedValueOnce({ data: false, error: null })
      await expect(repo.rotateEditKey(page(rid))).rejects.toThrow(/old key still works/)
      expect(getToken(rid)).toBe('old-c')
      expect(getPendingToken(rid)).toBeNull()
    })
    it('offline for the check too: the pending key survives and the next visit finishes the job', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-d')
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch', code: '' } })
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch', code: '' } })
      await expect(repo.rotateEditKey(page(rid))).rejects.toThrow(/saved in this browser/)
      const pending = getPendingToken(rid)
      expect(pending).toMatch(/^[0-9a-f]{64}$/)
      expect(getToken(rid)).toBe('old-d')
      // back online: the server holds the new hash, so reading the key promotes the pending token
      rpc.mockResolvedValueOnce({ data: true, error: null })
      const key = await repo.getEditKey(page(rid))
      expect(tokenOf(key!)).toBe(pending)
      expect(getToken(rid)).toBe(pending)
      expect(getPendingToken(rid)).toBeNull()
    })
    it('a save with a stale key finishes the rotation and retries once', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-e')
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch', code: '' } })
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch', code: '' } })
      await expect(repo.rotateEditKey(page(rid))).rejects.toThrow()
      const pending = getPendingToken(rid)!
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'not the owner of this homestead', code: '42501' } }) // stale key refused
      rpc.mockResolvedValueOnce({ data: true, error: null }) // check_edit_token(pending)
      rpc.mockResolvedValueOnce({ data: null, error: null }) // retry with the new key
      await repo.saveHomestead(page(rid))
      expect(rpc.mock.calls.at(-1)![1].token).toBe(pending)
    })
    it('a server refusal clears the pending key', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-f')
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'not the owner of this homestead', code: '42501' } })
      await expect(repo.rotateEditKey(page(rid))).rejects.toThrow(/Could not make a new edit key/)
      expect(getPendingToken(rid)).toBeNull()
      expect(rpc).toHaveBeenCalledTimes(1)
    })
    it('storage that will not take the new key stops the rotation before the server is called', async () => {
      const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
      saveToken(rid, 'old-g')
      storage.full = true
      await expect(repo.rotateEditKey(page(rid))).rejects.toThrow(/would not store a new key/)
      expect(rpc).not.toHaveBeenCalled()
      expect(getToken(rid)).toBe('old-g')
    })
  })
})
