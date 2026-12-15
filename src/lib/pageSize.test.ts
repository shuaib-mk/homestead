import { describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { SEED_HOMESTEADS } from '../data/seeds'
import { PAGE_BUDGET } from './imageResize'
import { pageTooBig } from './blockSchema'
import { jsonbBytes } from './pageSize'
import type { Block } from '../types'

const samples: unknown[] = [
  [], [{ a: 1, b: [1, 2, { c: 'x, y: z' }] }], [{ t: 'He said "hi, there: ok" \\ done' }],
  [{ t: 'שלום עולם, 你好，世界: ñandú 😀' }], [{ n: null, f: false, x: 1.5 }],
  ...SEED_HOMESTEADS.map((h) => h.blocks),
]

describe('jsonbBytes', () => {
  it('matches octet_length(blocks::text) in Postgres for every sample', async () => {
    const db = new PGlite()
    for (const s of samples) {
      const pg = (await db.query<{ n: number }>(`select octet_length($1::jsonb::text) n`, [JSON.stringify(s)])).rows[0].n
      expect(jsonbBytes(s)).toBe(pg)
    }
  })
  it('counts UTF-8 bytes, not UTF-16 units', () => {
    const blocks = [{ t: '你'.repeat(1000) }] as unknown as Block[]
    expect(jsonbBytes(blocks)).toBeGreaterThan(JSON.stringify(blocks).length + 1900)
  })
  it('pageTooBig uses the server measure: non-Latin text over the budget is refused although .length is under it', () => {
    const blocks = [{ id: 'a', type: 'text', body: '你'.repeat(Math.floor(PAGE_BUDGET / 3) + 2000) }] as unknown as Block[]
    expect(JSON.stringify(blocks).length).toBeLessThan(PAGE_BUDGET)
    expect(pageTooBig(blocks)).toBe(true)
  })
  it('a page at the budget stays under the 500000 byte server cap', () => {
    const blocks = [{ id: 'a', type: 'text', body: 'x'.repeat(PAGE_BUDGET - 100) }] as unknown as Block[]
    expect(pageTooBig(blocks)).toBe(false)
    expect(jsonbBytes(blocks)).toBeLessThan(500_000)
  })
})
