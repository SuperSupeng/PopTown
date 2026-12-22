import { expect, describe, it } from 'vitest'
import { auctionLots, bidRange, flashTheme } from '../src/game/trails/TrailAuction'
import type { Item } from '../src/game/trails/trailMap'

describe('auction desk', () => {
  it('shows only unique public pieces', () => {
    const work = { kind: 'photo', id: 'one' } as Item
    expect(
      auctionLots([work, { ...work, id: 'private', local: true }, { ...work, id: 'two', kind: 'bid' }, work]),
    ).toEqual([work])
  })
  it('counts only the increase against the remaining allowance', () => {
    expect(bidRange(8, { id: 'lot', highest: 21, mine: 15, winning: false, count: 3 })).toEqual({
      min: 22,
      max: 23,
      mine: 15,
    })
    expect(bidRange(100)).toEqual({ min: 1, max: 100, mine: 0 })
  })
  it('previews the theme of the next Friday and rotates it weekly', () => {
    expect(flashTheme('2026-12-21')).toBe(flashTheme('2026-12-25'))
    expect(flashTheme('2026-12-27')).toBe(flashTheme('2027-01-01'))
    expect(flashTheme('2026-12-25')).not.toBe(flashTheme('2027-01-01'))
  })
})
