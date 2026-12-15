import { describe, expect, it } from 'vitest'
import { pushRecent } from './recent'
import { CATEGORIES, BLOCK_ORDER, groupBlocks } from '../components/builder/blockMeta'

describe('pushRecent', () => {
  it('puts the newest first and removes duplicates', () => {
    expect(pushRecent(['text', 'image'], 'image')).toEqual(['image', 'text'])
  })
  it('caps the list', () => {
    expect(pushRecent(['a', 'b', 'c', 'd'] as never, 'header')).toEqual(['header', 'a', 'b', 'c'])
  })
})

describe('palette categories', () => {
  it('lists every block type exactly once', () => {
    const all = CATEGORIES.flatMap((c) => c.types)
    expect([...all].sort()).toEqual([...BLOCK_ORDER].sort())
  })
  it('groups a filtered list and drops empty groups', () => {
    const g = groupBlocks(['guestbook', 'header'])
    expect(g.map((x) => x.category.id)).toEqual(['basics', 'community'])
    expect(g[1].types).toEqual(['guestbook'])
  })
})
