import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Homestead } from '../../types'
import { parseEditKey } from '../editKey'
import { getToken, hashToken } from './editToken'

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
  beforeEach(() => { rpc.mockReset() })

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
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'not the owner of this homestead' } })
    await expect(repo.rotateEditKey(page(id))).rejects.toThrow(/Could not make a new edit key/)
    expect(getToken(id)).toBe('still-mine')
  })
  it('does not call the server without a key', async () => {
    const repo = createSupabaseRepo('https://x.supabase.co', 'anon')
    await expect(repo.rotateEditKey(page('00000000-0000-4000-8000-0000000000bb'))).rejects.toThrow(/does not hold the edit key/)
    expect(rpc).not.toHaveBeenCalled()
  })
})
