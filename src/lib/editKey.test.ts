import { describe, expect, it } from 'vitest'
import { formatEditKey, keyFileText, parseEditKey, type EditKey } from './editKey'

const k: EditKey = { neighbourhood: 'soho', name: 'my-page', homesteadId: '0b5f7a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b', token: 'ab'.repeat(32) }

describe('edit key', () => {
  it('round trips', () => {
    expect(parseEditKey(formatEditKey(k))).toEqual({ ok: true, key: k })
  })
  it('reads the key out of a key file', () => {
    expect(parseEditKey(keyFileText(k, 'https://x.test'))).toEqual({ ok: true, key: k })
    expect(keyFileText(k, 'https://x.test')).toMatch(/Anyone who has this key can edit the page/)
  })
  it('rejects other text, truncation and unknown neighbourhoods in plain words', () => {
    expect(parseEditKey('hello')).toMatchObject({ ok: false, error: expect.stringContaining('does not look like') })
    expect(parseEditKey(formatEditKey(k).slice(0, -1))).toMatchObject({ ok: false, error: expect.stringContaining('incomplete') })
    expect(parseEditKey(formatEditKey({ ...k, name: 'Bad Name' }))).toMatchObject({ ok: false })
    expect(parseEditKey(formatEditKey({ ...k, neighbourhood: 'atlantis' as EditKey['neighbourhood'] }))).toMatchObject({ ok: false, error: expect.stringContaining('neighbourhood') })
  })
  it('fits in a version 10 QR code', () => {
    expect(formatEditKey({ ...k, name: 'x'.repeat(24), neighbourhood: 'enchantedforest' }).length).toBeLessThanOrEqual(213)
  })
})
