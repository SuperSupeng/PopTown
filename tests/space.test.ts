import { expect, it } from 'vitest'
import { districts } from '../src/game/street/streetMaps'
import { follow, streetZoom } from '../src/game/street/streetCamera'
import { desks } from '../src/packs/neighborhoods'
import { entrance, exits, passage, paths, rooms, trailSign } from '../src/packs/districts'
import { distance } from '../src/packs/walk-map'
import { weather, air } from '../src/game/street/streetWeather'

it('leaves lanes wide enough for two walkers and space to pass at the fountain', () => {
  const lanes = [
    [paths.bay, 830, 612, 65, 36],
    [paths.bay, 310, 437, 130, 29],
    [paths.commons, 736, 502, 269, 30],
    [paths.valley, 836, 425, 120, 36],
  ] as const
  for (const [map, cx, cy, w, h] of lanes)
    for (let x = cx - w; x <= cx + w; x += 4)
      for (let y = cy - h; y <= cy + h; y += 4)
        if (!map.canWalk(x, y)) throw Error('Narrow lane at ' + x + ',' + y)
})

it('keeps the open lawns and paved approaches free of shop hit areas', () => {
  for (const [key, x, y] of [
    ['bay', 500, 455],
    ['bay', 832, 580],
    ['commons', 620, 418],
    ['commons', 1030, 546],
    ['valley', 495, 517],
    ['valley', 1010, 401],
  ] as const) {
    const map = districts[key]
    expect(map.paths.canWalk(x, y), key + ' ' + x + ',' + y).toBe(true)
    expect(map.hit({ x, y })).toBeUndefined()
  }
  for (const [key, stop] of Object.entries(rooms)) expect(districts[stop.area].hit(stop)).toBe(key)
})

it.each([
  [390, 844],
  [1280, 720],
  [1920, 1080],
])('tracks a walker instead of fitting the whole scene at %i by %i', (width, height) => {
  const zoom = streetZoom(width, height),
    world = districts.bay.size
  const shot = (x: number, y: number) => follow({ x, y }, world, { width, height }, zoom)
  const entry = shot(830, 766)
  expect(entry.w).toBeLessThan(world.width * 0.65)
  expect(entry.h).toBeLessThan(world.height * 0.8)
  expect(shot(630, 400).left).toBeCloseTo(entry.left - 200)
  expect(shot(630, 400).top).toBeLessThan(entry.top)
  expect(shot(0, 0).top).toBe(0)
  expect(shot(1670, 935).left + entry.w).toBeCloseTo(world.width)
})
it('puts all six arrivals on connected ground outside the return trigger', () => {
  for (const area of Object.keys(exits) as (keyof typeof exits)[]) {
    for (const from of Object.keys(exits[area]) as (keyof typeof exits)[]) {
      const at = entrance(area, from),
        gate = passage(area, from)
      expect(distance(at, gate)).toBeGreaterThan(50)
      expect(paths[area].canWalk(at.x, at.y)).toBe(true)
      expect(paths[area].route(at, gate).at(-1)).toEqual(gate)
    }
  }
  for (const p of desks) expect(paths.commons.canWalk(p.x, p.y)).toBe(true)
})
it('lets a tap on each sign follow the same path as its trail arrow', () => {
  for (const area of Object.keys(exits) as (keyof typeof exits)[]) {
    for (const [dest, { x, y }] of Object.entries(exits[area])) {
      const sign = trailSign({ x, y })
      expect(districts[area].hit({ x: sign.x + 22, y: sign.y - 5 })).toEqual('to_' + dest)
      expect(districts[area].hit({ x, y })).toEqual('to_' + dest)
    }
  }
})

it.each(['bay', 'commons', 'valley'] as const)(
  'animates the scenery and foreground at rest in %s and supports reduced motion',
  (area) => {
    for (const paint of [weather, air]) {
      const record = (time: number) => {
        const strokes: number[][] = []
        const ctx = new Proxy({} as CanvasRenderingContext2D, {
          get: (_, property) =>
            property === 'createRadialGradient'
              ? () => ({ addColorStop() {} })
              : (...args: number[]) => {
                  if (args.length) strokes.push(args)
                },
        })
        paint(ctx, area, time, 'day')
        return strokes
      }
      expect(record(0)).toEqual([])
      expect(record(1)).not.toEqual(record(1.4))
    }
  },
)
