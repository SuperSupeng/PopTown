import { describe, it, expect } from 'vitest'
import { MAIN_STREET_SHOPS } from '../shops'
import { TOWN_ARRIVAL, TOWN_STOPS, hitTown, townPaths } from '../src/packs/harbor-town'

const destinations = { ...TOWN_STOPS, arrival: TOWN_ARRIVAL }
describe('Panorama navigation', () => {
  it('maps all eight shops to their original interactions', () => {
    const ids = Object.values(TOWN_STOPS).flatMap(stop => 'shop' in stop ? [stop.shop] : [])
    expect(ids.sort()).toEqual(MAIN_STREET_SHOPS.map(shop => shop.id).sort())
    expect(hitTown({ x: 178, y: 312 })).toBe('coffee')
    expect(hitTown({ x: 545, y: 400 })).toBe('vinyl')
    expect(hitTown({ x: 1175, y: 536 })).toBe('beads')
    expect(hitTown({ x: 1464, y: 526 })).toBe('arcade')
    expect(hitTown({ x: 835, y: 466 })).toBe('fountain')
    expect(hitTown(TOWN_ARRIVAL)).toBeUndefined()
  })

  it('keeps water, buildings, trees, posts and the fountain off limits', () => {
    for (const [x,y] of [[831,472],[288,501],[857,290],[769,796],[1183,371],[1465,583],[432,731],[1321,854],[1033,180]]) {
      expect(townPaths.canWalk(x,y), x + ', ' + y).toBe(false)
    }
    expect(townPaths.clearPath(TOWN_ARRIVAL, TOWN_STOPS.hall)).toBe(false)
  })

  for (const [name, from] of Object.entries(destinations)) {
    it('connects ' + name + ' to all other stops without cutting corners', () => {
      expect(townPaths.canWalk(from.x, from.y), name).toBe(true)
      for (const [destination, to] of Object.entries(destinations)) {
        if (from === to) continue
        const path = townPaths.route(from, to)
        expect(path.at(-1), destination).toEqual(to)
        let current = from
        for (const step of path) {
          expect(townPaths.clearPath(current, step), destination).toBe(true)
          current = step
        }
      }
    })
  }
})
