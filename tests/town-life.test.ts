import { describe, expect, it } from 'vitest'
import { TownLife, seated } from '../src/game/townLife'
import { districts } from '../src/game/street/streetMaps'
import { areaOf, hitRoom, paths, rooms, type Zone } from '../src/packs/districts'
import { newTable } from '../shared/pairs.mjs'

describe('Town routes', () => {
  for (const area of ['commons', 'valley', 'bay'] as Zone[]) {
    it('connects the ' + area + ' paths and both gates', () => {
      const map = districts[area]
      const points = [...Object.values(map.stops), map.arrival]
      for (const pt of points) {
        expect(map.paths.canWalk(pt.x, pt.y)).toBe(true)
        for (const end of points) {
          if (pt === end || (area === 'bay' && !('to' in pt) && !('to' in end))) continue
          const route = map.paths.route(pt, end)
          expect(route.at(-1)).toEqual(end)
          let previous = pt
          for (const point of route) {
            expect(map.paths.clearPath(previous, point)).toBe(true)
            previous = point
          }
        }
      }
    })
  }
  it('matches the seven buildings to their walk-up actions', () => {
    for (const [id, room] of Object.entries(rooms)) expect(hitRoom(room.area, room)).toBe(id)
  })
})
describe('Daily routines', () => {
  it('moves every resident, returns to seats and starts conversations across a full day', () => {
    const life = new TownLife()
    expect(new Set(life.residents.map((r) => r.name)).size).toBe(26)
    const travelled = new Set(),
      lines = new Set(),
      seats = new Set(),
      seen = new Set()
    for (let i = 0; i < 3600; i++) {
      life.update(0.1, i < 1800 ? 'day' : i < 2700 ? 'sunset' : 'night')
      for (const p of life.residents) {
        if (p.route.length) travelled.add(p.name)
        if (p.talk > 0 && p.line) lines.add(p.line)
        if (seated(p)) seats.add(p.name)
        if (!p.route.length) {
          if (p.area !== areaOf(p.goal) || Math.hypot(p.x - p.place.x, p.y - p.place.y) > 1)
            throw Error(p.name + ' failed to arrive at ' + p.goal)
          seen.add(p.goal)
        }
        if (!paths[p.area].canWalk(p.x, p.y)) throw Error(p.name + ' off path ' + p.x + ', ' + p.y)
      }
    }
    expect(travelled.size).toBe(26)
    expect(lines.size).toBeGreaterThan(4)
    expect(seats.size).toBe(20)
    for (const key of Object.keys(rooms)) expect(seen.has(key), key).toBe(true)
  })
  it('allows a moving resident to accept a coffee invitation across districts', () => {
    const life = new TownLife()
    const guest = life.residents.find((p) => p.area === 'valley')!
    expect(life.send(guest, 'coffee', true)).toBe(true)
    for (let i = 0; i < 1200 && guest.route.length; i++) life.update(0.1, 'day')
    expect(guest.area).toBe('bay')
    expect(guest.goal).toBe('coffee')
    expect(guest.route.length).toBe(0)
    expect(life.pick('bay', { x: guest.x, y: guest.y - 25 })).toBe(guest)
  })
})
describe('Shared memory table', () => {
  it('keeps hidden cards secret and prevents a third card during a mismatch', () => {
    const table = newTable()
    const cards = table.snapshot().cards
    expect(cards).toEqual(Array(16).fill(null))
    expect(table.flip(-1)).toBe(false)
    let t = 1000
    for (let i = 0; i < 16; i++) {
      if (table.snapshot(t).cards[i] !== null) continue
      expect(table.flip(i, t)).toBe(true)
      expect(table.flip(i, t)).toBe(false)
      for (let j = i + 1; j < 16; j++) {
        if (!table.flip(j, t)) continue
        if (!table.snapshot(t).until) break
        expect(table.flip(15, t + 300)).toBe(false)
        t += 1000
        expect(table.snapshot(t).cards[i]).toBe(null)
        table.flip(i, t)
      }
    }
    expect(table.snapshot(t).pairs).toBe(8)
  })
})
