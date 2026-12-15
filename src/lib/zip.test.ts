import { describe, expect, it } from 'vitest'
import { ZIP_MAX_FILES, ZIP_MAX_FILE_BYTES, crc32, unzip, zip } from './zip'

describe('zip', () => {
  it('crc32 matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
  })
  it('round trips text and binary files', () => {
    const bin = new Uint8Array(300).map((_, i) => (i * 7) % 256)
    const z = zip([{ name: 'page.html', data: '<p>héllo</p>' }, { name: 'dir/bin.dat', data: bin }], new Date(2025, 0, 2, 3, 4, 6))
    const r = unzip(z)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(new TextDecoder().decode(r.files.get('page.html'))).toBe('<p>héllo</p>')
    expect(Array.from(r.files.get('dir/bin.dat')!)).toEqual(Array.from(bin))
  })
  it('rejects junk, damage and compressed entries in plain words', () => {
    expect(unzip(new TextEncoder().encode('not a zip'))).toEqual({ ok: false, error: 'That file is not a zip archive.' })
    const z = zip([{ name: 'a.txt', data: 'abc' }])
    const bad = z.slice(); bad[30 + 5] ^= 0xff // flip a byte of the data
    expect(unzip(bad)).toEqual({ ok: false, error: 'That zip archive is damaged.' })
    const deflated = z.slice(); new DataView(deflated.buffer).setUint16(z.length - 22 - 51 + 10, 8, true)
    expect(unzip(deflated)).toMatchObject({ ok: false, error: expect.stringContaining('compressed by another program') })
  })
})

describe('zip limits', () => {
  it('refuses archives with too many files', () => {
    const many = zip(Array.from({ length: ZIP_MAX_FILES + 1 }, (_, i) => ({ name: `f${i}.txt`, data: 'x' })))
    expect(unzip(many)).toEqual({ ok: false, error: 'That zip holds too many files to be a Homestead export.' })
  })
  it('refuses a file that claims to be larger than the cap, before reading it', () => {
    const z = zip([{ name: 'a.txt', data: 'abc' }])
    new DataView(z.buffer).setUint32(z.length - 22 - 46 - 5 + 20, ZIP_MAX_FILE_BYTES + 1, true)
    expect(unzip(z)).toEqual({ ok: false, error: 'That zip holds a file that is too large to be a Homestead export.' })
  })
})
