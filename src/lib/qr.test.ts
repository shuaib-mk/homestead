import { describe, expect, it } from 'vitest'
import { formatBits, qrMatrix, qrSvg, rsRemainder, versionBits } from './qr'

// Reference matrix from the Python `qrcode` library (byte mode, version 3, level M, mask 5).
// scripts/qr-crosscheck.mjs repeats this comparison for 14 inputs and also decodes each matrix with OpenCV.
const GOLDEN = ['11111110001100011010101111111', '10000010101011101100001000001', '10111010101111010000101011101', '10111010100000001100001011101', '10111010001100011001101011101', '10000010010000010110101000001', '11111110101010101010101111111', '00000000100000111001000000000', '10000010100000000100111001110', '01001101000011001111010110110', '00101010000111110100110110000', '00111001011111010000111111000', '10100011111101010001101100001', '11000001011010011111111110011', '00101011100010011010000111100', '11110001010000000010001100101', '11101110111100010100100001100', '11000001011101111111101110111', '11110010101110011001101001001', '10001001101011001001110100000', '10111011100110111111111110111', '00000000101000110110100011000', '11111110000100011101101011100', '10000010000100110000100010001', '10111010011111110001111111011', '10111010010000111000010001101', '10111010010011111001011111110', '10000010000001100010001011101', '11111110111000110101000000100']

describe('qr', () => {
  it('Reed-Solomon matches the ISO 18004 HELLO WORLD 1-M example', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]
    expect(rsRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23])
  })
  it('format and version bits match the spec tables', () => {
    expect(formatBits('M', 0)).toBe(0b101010000010010)
    expect(formatBits('L', 4)).toBe(0b110011000101111)
    expect(versionBits(7)).toBe(0x07c94)
    expect(versionBits(10)).toBe(0x0a4d3)
  })
  it('matches a reference implementation module for module', () => {
    const m = qrMatrix('https://homestead.test/soho/tester', 'M', 5)!
    expect(m.map((r) => r.map((x) => (x ? '1' : '0')).join(''))).toEqual(GOLDEN)
  })
  it('picks the smallest version that fits and stops at version 10', () => {
    expect(qrMatrix('A', 'M')!.length).toBe(21)
    expect(qrMatrix('x'.repeat(14), 'M')!.length).toBe(21)
    expect(qrMatrix('x'.repeat(15), 'M')!.length).toBe(25)
    expect(qrMatrix('x'.repeat(213), 'M')!.length).toBe(57)
    expect(qrMatrix('x'.repeat(214), 'M')).toBeNull()
    expect(qrMatrix('x'.repeat(271), 'L')!.length).toBe(57)
  })
  it('has finder patterns in three corners and the fixed dark module', () => {
    const m = qrMatrix('edit key', 'M')!
    const n = m.length
    for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      expect(m[r][c] && m[r + 6][c + 6] && m[r + 3][c + 3]).toBe(true)
      expect(m[r + 1][c + 1]).toBe(false)
    }
    expect(m[n - 8][8]).toBe(true)
  })
  it('renders an SVG with a quiet zone and an escaped label', () => {
    const svg = qrSvg('abc', { label: 'Edit key <for> page' })!
    expect(svg).toContain('viewBox="0 0 29 29"')
    expect(svg).toContain('aria-label="Edit key for page"')
    expect(svg).not.toMatch(/<script/i)
    expect(qrSvg('x'.repeat(500))).toBeNull()
  })
})
