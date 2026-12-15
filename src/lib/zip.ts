// Minimal ZIP writer and reader for Homestead exports. Store only (no compression), UTF-8 names, no zip64.
// The reader only needs to open zips this app wrote, but it accepts any store-only zip and refuses the rest plainly.

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export interface ZipFile { name: string; data: Uint8Array | string }

function dosTime(d: Date): { time: number; date: number } {
  const year = Math.max(1980, d.getFullYear())
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  }
}

/** Builds a store-only zip archive. */
export function zip(files: ZipFile[], when: Date = new Date()): Uint8Array {
  const enc = new TextEncoder()
  const { time, date } = dosTime(when)
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  for (const f of files) {
    const name = enc.encode(f.name.replace(/\\/g, '/').replace(/^\/+/, ''))
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data
    const crc = crc32(data)
    const local = new Uint8Array(30 + name.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true)
    lv.setUint16(10, time, true); lv.setUint16(12, date, true); lv.setUint32(14, crc, true)
    lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true)
    local.set(name, 30)
    const central = new Uint8Array(46 + name.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true)
    cv.setUint16(12, time, true); cv.setUint16(14, date, true); cv.setUint32(16, crc, true)
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true)
    cv.setUint32(42, offset, true)
    central.set(name, 46)
    locals.push(local, data); centrals.push(central)
    offset += local.length + data.length
  }
  const cdSize = centrals.reduce((a, c) => a + c.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true)
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true)
  const out = new Uint8Array(offset + cdSize + 22)
  let p = 0
  for (const part of [...locals, ...centrals, end]) { out.set(part, p); p += part.length }
  return out
}

/** An export holds a handful of files; refuse anything that looks like a zip bomb or a general archive. */
export const ZIP_MAX_FILES = 20
export const ZIP_MAX_FILE_BYTES = 8 * 1024 * 1024

export type UnzipResult = { ok: true; files: Map<string, Uint8Array> } | { ok: false; error: string }

/** Reads a store-only zip. Checks every CRC. */
export function unzip(buf: Uint8Array): UnzipResult {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return { ok: false, error: 'That file is not a zip archive.' }
  const count = v.getUint16(eocd + 10, true)
  if (count > ZIP_MAX_FILES) return { ok: false, error: 'That zip holds too many files to be a Homestead export.' }
  let p = v.getUint32(eocd + 16, true)
  const files = new Map<string, Uint8Array>()
  const dec = new TextDecoder()
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || v.getUint32(p, true) !== 0x02014b50) return { ok: false, error: 'That zip archive is damaged.' }
    const method = v.getUint16(p + 10, true)
    const crc = v.getUint32(p + 16, true)
    const size = v.getUint32(p + 20, true)
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true)
    const localAt = v.getUint32(p + 42, true)
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen))
    p += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/')) continue
    if (method !== 0) return { ok: false, error: 'That zip was compressed by another program. Unzip it and import the .json or .html file inside.' }
    if (localAt + 30 > buf.length || v.getUint32(localAt, true) !== 0x04034b50) return { ok: false, error: 'That zip archive is damaged.' }
    const start = localAt + 30 + v.getUint16(localAt + 26, true) + v.getUint16(localAt + 28, true)
    if (size > ZIP_MAX_FILE_BYTES) return { ok: false, error: 'That zip holds a file that is too large to be a Homestead export.' }
    const data = buf.subarray(start, start + size)
    if (data.length !== size || crc32(data) !== crc) return { ok: false, error: 'That zip archive is damaged.' }
    files.set(name, data)
  }
  return { ok: true, files }
}
