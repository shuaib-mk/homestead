// A small QR code generator written for Homestead (no external service, no dependency).
// Scope: byte mode, versions 1 to 10, error correction L or M. That holds up to 213 bytes at level L,
// plenty for an edit key or a page address. Output is a square boolean matrix (true = dark module).

export type QrLevel = 'L' | 'M'

// [ecCodewordsPerBlock, group1Blocks, group1DataCodewords, group2Blocks, group2DataCodewords]
const BLOCKS: Record<QrLevel, number[][]> = {
  L: [[7, 1, 19, 0, 0], [10, 1, 34, 0, 0], [15, 1, 55, 0, 0], [20, 1, 80, 0, 0], [26, 1, 108, 0, 0],
    [18, 2, 68, 0, 0], [20, 2, 78, 0, 0], [24, 2, 97, 0, 0], [30, 2, 116, 0, 0], [18, 2, 68, 2, 69]],
  M: [[10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]],
}
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]]
const FORMAT_BITS: Record<QrLevel, number> = { L: 1, M: 0 }
export const QR_MAX_VERSION = 10

// ---- GF(256) and Reed-Solomon ----
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x; LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]
}
const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]])

function generator(degree: number): number[] {
  let g = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(g.length + 1).fill(0)
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j]
      next[j + 1] ^= gfMul(g[j], EXP[i])
    }
    g = next
  }
  return g
}

/** Reed-Solomon remainder: the error correction codewords for one block of data. */
export function rsRemainder(data: number[], ecLen: number): number[] {
  const g = generator(ecLen)
  const rem = new Array<number>(ecLen).fill(0)
  for (const d of data) {
    const factor = d ^ rem[0]
    rem.shift(); rem.push(0)
    if (factor !== 0) for (let i = 0; i < ecLen; i++) rem[i] ^= gfMul(g[i + 1], factor)
  }
  return rem
}

function capacity(version: number, level: QrLevel): number {
  const [, b1, d1, b2, d2] = BLOCKS[level][version - 1]
  return b1 * d1 + b2 * d2
}

function utf8(text: string): number[] { return Array.from(new TextEncoder().encode(text)) }

function dataCodewords(bytes: number[], version: number, level: QrLevel): number[] {
  const bits: number[] = []
  const push = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1) }
  push(0b0100, 4)
  push(bytes.length, version < 10 ? 8 : 16)
  for (const b of bytes) push(b, 8)
  const cap = capacity(version, level) * 8
  push(0, Math.min(4, cap - bits.length))
  while (bits.length % 8) bits.push(0)
  const out: number[] = []
  for (let i = 0; i < bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let pad = 0xec; out.length < cap / 8; pad ^= 0xec ^ 0x11) out.push(pad)
  return out
}

function interleave(data: number[], version: number, level: QrLevel): number[] {
  const [ecLen, b1, d1, b2, d2] = BLOCKS[level][version - 1]
  const blocks: number[][] = []
  let pos = 0
  for (let i = 0; i < b1 + b2; i++) {
    const n = i < b1 ? d1 : d2
    blocks.push(data.slice(pos, pos + n)); pos += n
  }
  const ecs = blocks.map((b) => rsRemainder(b, ecLen))
  const out: number[] = []
  const maxLen = Math.max(d1, d2)
  for (let i = 0; i < maxLen; i++) for (const b of blocks) if (i < b.length) out.push(b[i])
  for (let i = 0; i < ecLen; i++) for (const e of ecs) out.push(e[i])
  return out
}

// ---- matrix ----
function bch(value: number, poly: number, bitsOfPoly: number, shift: number): number {
  let v = value << shift
  for (let i = bitsOfPoly - 1; i >= shift; i--) if ((v >>> i) & 1) v ^= poly << (i - shift)
  return v
}
export function formatBits(level: QrLevel, mask: number): number {
  const data = (FORMAT_BITS[level] << 3) | mask
  return ((data << 10) | bch(data, 0x537, 15, 10)) ^ 0x5412
}
export function versionBits(version: number): number {
  return (version << 12) | bch(version, 0x1f25, 18, 12)
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

interface Grid { size: number; dark: boolean[][]; fn: boolean[][] }

function baseGrid(version: number): Grid {
  const size = 17 + version * 4
  const dark = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const fn = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const set = (r: number, c: number, v: boolean) => { if (r >= 0 && r < size && c >= 0 && c < size) { dark[r][c] = v; fn[r][c] = true } }
  const finder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
      const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
      const on = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
      set(r0 + dr, c0 + dc, on)
    }
  }
  finder(0, 0); finder(0, size - 7); finder(size - 7, 0)
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  const pos = ALIGN[version - 1]
  for (const r of pos) for (const c of pos) {
    if ((r === 6 && c === 6) || (r === 6 && c === pos[pos.length - 1]) || (r === pos[pos.length - 1] && c === 6)) continue
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1)
  }
  // reserve format and version areas, then the dark module
  for (let i = 0; i < 9; i++) if (i !== 6) { set(8, i, false); set(i, 8, false) }
  for (let i = 0; i < 8; i++) { set(8, size - 1 - i, false); set(size - 1 - i, 8, false) }
  set(size - 8, 8, true)
  if (version >= 7) for (let i = 0; i < 18; i++) { set(Math.floor(i / 3), size - 11 + (i % 3), false); set(size - 11 + (i % 3), Math.floor(i / 3), false) }
  return { size, dark, fn }
}

function writeFormat(g: Grid, level: QrLevel, mask: number, version: number): void {
  const { size, dark } = g
  const f = formatBits(level, mask)
  const bit = (i: number) => ((f >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) dark[i][8] = bit(i)
  dark[7][8] = bit(6); dark[8][8] = bit(7); dark[8][7] = bit(8)
  for (let i = 9; i < 15; i++) dark[8][14 - i] = bit(i)
  for (let i = 0; i < 8; i++) dark[8][size - 1 - i] = bit(i)
  for (let i = 8; i < 15; i++) dark[size - 15 + i][8] = bit(i)
  dark[size - 8][8] = true
  if (version >= 7) {
    const v = versionBits(version)
    for (let i = 0; i < 18; i++) {
      const b = ((v >>> i) & 1) === 1
      dark[Math.floor(i / 3)][size - 11 + (i % 3)] = b
      dark[size - 11 + (i % 3)][Math.floor(i / 3)] = b
    }
  }
}

function penalty(dark: boolean[][]): number {
  const n = dark.length
  let score = 0
  const runScore = (line: boolean[]) => {
    let s = 0, run = 1
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++
      else { if (run >= 5) s += 3 + (run - 5); run = 1 }
    }
    return s
  }
  const pat = [true, false, true, true, true, false, true]
  const finderScore = (line: boolean[]) => {
    let s = 0
    for (let i = 0; i + 7 <= line.length; i++) {
      if (!pat.every((v, k) => line[i + k] === v)) continue
      const before = i >= 4 && [1, 2, 3, 4].every((k) => !line[i - k])
      const after = i + 11 <= line.length && [7, 8, 9, 10].every((k) => !line[i + k])
      if (before || after) s += 40
    }
    return s
  }
  for (let r = 0; r < n; r++) {
    score += runScore(dark[r]) + finderScore(dark[r])
    const col = dark.map((row) => row[r])
    score += runScore(col) + finderScore(col)
  }
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
    const v = dark[r][c]
    if (v === dark[r][c + 1] && v === dark[r + 1][c] && v === dark[r + 1][c + 1]) score += 3
  }
  const total = n * n
  const on = dark.reduce((a, row) => a + row.filter(Boolean).length, 0)
  score += Math.floor(Math.abs((on * 100) / total - 50) / 5) * 10
  return score
}

function place(version: number, level: QrLevel, codewords: number[], forceMask?: number): boolean[][] {
  const bits: boolean[] = []
  for (const cw of codewords) for (let i = 7; i >= 0; i--) bits.push(((cw >>> i) & 1) === 1)
  const base = baseGrid(version)
  const { size } = base
  const order: [number, number][] = []
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let v = 0; v < size; v++) {
      const r = ((right + 1) & 2) === 0 ? size - 1 - v : v
      for (let k = 0; k < 2; k++) {
        const c = right - k
        if (!base.fn[r][c]) order.push([r, c])
      }
    }
  }
  let best: boolean[][] | null = null
  let bestScore = Infinity
  for (let mask = 0; mask < 8; mask++) {
    if (forceMask !== undefined && mask !== forceMask) continue
    const g: Grid = { size, dark: base.dark.map((row) => row.slice()), fn: base.fn }
    order.forEach(([r, c], i) => { g.dark[r][c] = (bits[i] ?? false) !== MASKS[mask](r, c) })
    writeFormat(g, level, mask, version)
    const s = penalty(g.dark)
    if (s < bestScore) { bestScore = s; best = g.dark }
  }
  return best as boolean[][]
}

/** Returns the module matrix, or null when the text is longer than version 10 can hold. `forceMask` (0-7) is for tests. */
export function qrMatrix(text: string, level: QrLevel = 'M', forceMask?: number): boolean[][] | null {
  const bytes = utf8(text)
  for (let version = 1; version <= QR_MAX_VERSION; version++) {
    const lenBits = version < 10 ? 8 : 16
    if (4 + lenBits + bytes.length * 8 > capacity(version, level) * 8) continue
    return place(version, level, interleave(dataCodewords(bytes, version, level), version, level), forceMask)
  }
  return null
}

/** The matrix as a standalone SVG (with the 4-module quiet zone). Colours are fixed black on white for scanners. */
export function qrSvg(text: string, opts: { level?: QrLevel; label?: string } = {}): string | null {
  const m = qrMatrix(text, opts.level ?? 'M')
  if (!m) return null
  const quiet = 4
  const n = m.length + quiet * 2
  let path = ''
  m.forEach((row, r) => {
    let c = 0
    while (c < row.length) {
      if (!row[c]) { c++; continue }
      let end = c
      while (end < row.length && row[end]) end++
      path += `M${c + quiet} ${r + quiet}h${end - c}v1h-${end - c}z`
      c = end
    }
  })
  const label = (opts.label ?? 'QR code').replace(/[<>&"]/g, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
}
