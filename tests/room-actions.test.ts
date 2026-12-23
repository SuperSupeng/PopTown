import { describe, expect, it, vi } from 'vitest'
import { rooms } from '../src/game/street/interior/rooms'
import {
  floorplan,
  defaultDecor,
  threshold,
  welcome,
  type InteriorSite,
} from '../src/game/street/interior/layout'
import { Visit } from '../src/game/street/interior/visit'
import {
  actionFeet,
  breathing,
  FinalStep,
  RoomMotion,
  strikeWindow,
  visitingDesk,
  type RoomDay,
} from '../src/game/street/interior/session'

const scenes = Object.keys(rooms) as InteriorSite[]
describe('public room choreography', () => {
  it.each(scenes)('%s has reachable interactions with working walk-up and keyboard exit', (site) => {
    const room = floorplan(site)
    const onStation = vi.fn()
    const v = new Visit(room, { onStation, onUse: vi.fn(), onExit: vi.fn() })
    expect(room.stations.length).toBeGreaterThan(1)
    expect(room.paths.canWalk(welcome.x, welcome.y)).toBe(true)
    expect(floorplan(site, defaultDecor(site)).stations).toHaveLength(0)
    for (const target of room.targets) {
      const msg = site + JSON.stringify(target)
      expect.soft(room.paths.route(welcome, target.at).at(-1), msg).toEqual(target.at)
      expect.soft(room.paths.route(target.at, threshold).at(-1), msg).toEqual(threshold)
      expect.soft(room.nearby(target.at), msg).toEqual(target)
      if (target.key === 'exit' || target.key === 'counter') continue
      const f = target.key === 'fixture' ? target.item : target.spot
      const point = { x: f.x, y: f.y - f.height / 2 }
      expect.soft(room.select(point), msg).toBe(target)
      if (target.key !== 'station') continue
      v.walk(point)
      for (let n = 0; n < 120 && v.journey.active; n++) v.advance(0.04, undefined, false)
      expect.soft(onStation, msg).toHaveBeenCalledWith(target.spot)
      expect.soft(v.player, msg).toMatchObject(target.at)
      if (v.station) v.interact()
      expect.soft(v.station, msg).toBeUndefined()
    }
  })
  it('does not start an interrupted activity and clears the action on movement', () => {
    const room = floorplan('office'),
      onStation = vi.fn()
    const v = new Visit(room, { onStation, onUse: vi.fn(), onExit: vi.fn() })
    v.approach(room.stations[0])
    v.advance(0.1, { x: 1, y: 0 }, false)
    v.advance(5, undefined, false)
    expect(onStation).not.toHaveBeenCalled()
    v.approach(room.stations[0])
    v.advance(5, undefined, false)
    expect(v.station).toBe(room.stations[0])
    v.advance(0.1, { x: 1, y: 0 }, false)
    expect(onStation).toHaveBeenLastCalledWith(undefined)
  })
  it('finishes four measured breaths and resets feedback at another station', () => {
    expect(breathing(0)).toMatchObject({ lift: 0, inhale: true, round: 1 })
    expect(breathing(4)).toMatchObject({ lift: 1, inhale: false })
    expect(breathing(8)).toMatchObject({ lift: 0, round: 2 })
    expect(breathing(31.99).done).toBe(false)
    expect(breathing(32).done).toBe(true)
    expect(breathing(36)).toMatchObject({ lift: 1, round: 4, done: true })
    expect(strikeWindow(0.8).ready).toBe(false)
    expect(strikeWindow(1.6).ready).toBe(true)
    const state = new RoomMotion()
    state.activate(rooms.zen.stations[0])
    state.seconds = 15
    state.touch(2)
    state.activate()
    expect(state.seconds).toBe(0)
    expect(state.beat).toBe(-1)
  })

  it('bridges the aisle and bench in both directions without moving the collision point', () => {
    const step = new FinalStep()
    const piano = rooms.stage.stations[0]
    const feet = actionFeet(piano)!
    const player = { ...piano.approach, facing: 'up' as const, step: 0 }
    expect(step.frame(player, feet, 0, false)).toMatchObject(piano.approach)
    const motion = step.frame(player, feet, 0.1, false)!
    expect(motion.y).toBeLessThan(player.y)
    expect(motion.y).toBeGreaterThan(feet.y)
    expect(motion.gaitDistance).toBeGreaterThan(0)
    expect(step.frame(player, feet, 0.4, false)).toBeUndefined()
    expect(step.frame(player, undefined, 1, false)).toMatchObject(feet)
    expect(step.frame(player, undefined, 1.08, false)?.facing).toBe('down')
    expect(step.frame(player, undefined, 1.4, false)).toBeUndefined()
    expect(step.frame(player, feet, 2, true)).toBeUndefined()
    expect(player).toMatchObject(piano.approach)
  })
  it('does not jump to a seat on interrupted entry or when another player owns the desk', () => {
    const step = new FinalStep()
    const [own, other, busy] = rooms.office.stations
    const day = { seat: 0, end: 123, occupied: [undefined, undefined, { name: 'Guest' }] } as RoomDay
    expect(visitingDesk(own, day)).toBe(false)
    expect(visitingDesk(other, day)).toBe(true)
    day.end = 0
    expect(visitingDesk(other, day)).toBe(false)
    expect(visitingDesk(busy, day)).toBe(true)
    expect(actionFeet(busy, undefined, day)?.x).toBeGreaterThan(busy.x)
    const p = { ...own.approach, facing: 'up' as const, step: 0 }
    step.frame(p, actionFeet(own), 1, false)
    const before = step.frame(p, actionFeet(own), 1.08, false)!
    const after = step.frame(p, undefined, 1.09, false)!
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })
})
