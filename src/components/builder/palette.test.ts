import { describe, expect, it } from 'vitest'
import { BLOCK_ORDER } from './blockMeta'
import { filterBlocks } from './Palette'

describe('filterBlocks', () => {
  it('returns everything for an empty query', () => {
    expect(filterBlocks('')).toEqual(BLOCK_ORDER)
    expect(filterBlocks('   ')).toEqual(BLOCK_ORDER)
  })
  it('matches label and hint, case-insensitively', () => {
    expect(filterBlocks('PICTURE')).toEqual(expect.arrayContaining(['image', 'gallery', 'columns']))
    expect(filterBlocks('guest')).toEqual(['guestbook', 'guestmap'])
  })
  it('returns nothing for gibberish', () => {
    expect(filterBlocks('zzzzqq')).toEqual([])
  })
})
