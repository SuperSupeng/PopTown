import { describe, expect, it } from 'vitest'
import { SHOP_BY_ID } from '../shops'
import { ARRIVAL, WEST_STOPS, canWalk, clearPath, distance, hitWest, westRoute } from '../src/packs/west-street'

describe('West Street courtyard', () => {
  const points = { ...WEST_STOPS, arrival: ARRIVAL }
  for (const [source, from] of Object.entries(points)) {
    it('can walk from ' + source + ' to every other stop with no blocked segments', () => {
      expect(canWalk(from.x, from.y)).toBe(true)
      for (const [destination, to] of Object.entries(points)) {
        if (from === to) continue
        const path = westRoute(from, to)
        expect(path.at(-1), destination).toEqual(to)
        let current = from, length = 0
        for (const step of path) {
          expect(clearPath(current, step), destination).toBe(true)
          length += distance(current, step)
          current = step
        }
        expect(length).toBeLessThan(2100)
      }
    })
  }

  it('keeps feet off roots, flowerbeds, terraces, water, furniture and shop walls', () => {
    for (const [x,y] of [[760,552], [681,631], [461,347], [1089,251], [1340,694], [1290,514], [272,688], [1421,855]]) {
      expect(canWalk(x,y)).toBe(false)
    }
    expect(clearPath(ARRIVAL, WEST_STOPS.bridge)).toBe(false)
  })

  it('connects keepers, shop signs, kiosk and bench to the correct interactions', () => {
    expect(hitWest({x: 372, y: 274})).toBe('coffee')
    expect(hitWest({x: 1413, y: 531})).toBe('vinyl')
    expect(hitWest({x: 1519, y: 420})).toBe('vinyl')
    expect(hitWest({x: 319, y: 551})).toBe('photo')
    expect(hitWest({x: 1281, y: 713})).toBe('pier')
    for (const stop of Object.values(WEST_STOPS)) {
      if ('shop' in stop) expect(SHOP_BY_ID.has(stop.shop)).toBe(true)
    }
  })
})
