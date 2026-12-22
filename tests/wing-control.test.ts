import { expect, it } from 'vitest'
import { newWing, updateWing, wingValue, wingBadge } from '../src/game/motion/wingControl'
import { initialRound, advance } from '../src/game/motion/motionRound'
import { readArt } from '../src/game/trails/trailArtwork'

function rig() {
  const board = newWing()
  let time = 0
  function feed(x: number, a = false, b = false, dt = 50, y = 0) {
    time += dt
    return updateWing(board, { x, y, a, b }, time)
  }
  function hold(x: number, n = 10) {
    for (let i = 0; i < n; i++) feed(x)
  }
  function calibrate() {
    hold(5)
    hold(-340)
    hold(530)
  }
  return { board, feed, hold, calibrate }
}

it('needs three stable positions, opposed tilt, no stale or vertical samples', () => {
  const { feed, board, hold } = rig()
  for (let i = 0; i < 12; i++) feed(0, false, false, 50, 970)
  expect(board.marks).toHaveLength(0)
  hold(0, 8)
  feed(0, false, false, 910)
  hold(0, 4)
  expect(board.marks).toHaveLength(0)
  hold(0)
  hold(100)
  expect(board.marks).toHaveLength(1)
  for (let i = 0; i < 20; i++) feed(i % 2 ? -450 : -270)
  expect(board.marks).toHaveLength(1)
  hold(-330)
  hold(-770)
  expect(board.marks).toHaveLength(2)
  hold(460)
  expect(board.marks).toEqual([0, -330, 460])
})
it('honors mirrored mounting, unequal travel, a neutral zone and limits', () => {
  expect(wingValue([70, 400, -560], 450)).toBe(0)
  expect(wingValue([70, 400, -560], 56)).toBe(0.5)
  expect(wingValue([70, 400, -560], -610)).toBe(1)
  expect(wingValue([70, 400, -560], -170)).toBeGreaterThan(0.5)
  expect(wingValue([0, -320, 300], 150)).toBeGreaterThan(wingValue([0, -700, 700], 150))
})
it('releases a single command per A/B press, treats a staggered chord as one recalibration', () => {
  const { board, feed, calibrate } = rig()
  calibrate()
  for (let i = 0; i < 7; i++) expect(feed(400, true).key).toBeUndefined()
  expect(feed(400).key).toBe('a')
  expect(feed(400).key).toBeUndefined()
  feed(400, false, true)
  expect(feed(400).key).toBe('b')
  feed(400, false, true)
  expect(feed(0, false, false, 900).key).toBeUndefined()
  feed(400, true)
  feed(400, true, true)
  feed(400, false, true)
  expect(feed(400).key).toBe('both')
  expect(board.marks.length).toBe(0)
})
it.each(['squat', 'pushup'] as const)('plays a full %s round with tilted hardware data alone', (mode) => {
  const { calibrate, feed } = rig()
  calibrate()
  const state = initialRound(mode, 'tide', ['a', 'b', 'c', 'd'])
  state.frame.paused = false
  const tilt = (x: number, n = 23) => {
    for (let i = 0; i < n; i++) {
      const { value } = feed(x + (i % 5))
      for (let j = 0; j < 3; j++) advance(state, value, 1 / 60)
    }
  }
  tilt(540)
  tilt(0)
  expect(state.frame.score).toBe(0)
  for (let i = 0; i < 4; i++) {
    tilt(-350)
    tilt(550)
  }
  expect(state.frame.score).toBe(4)
  const badge = wingBadge(mode === 'pushup')
  expect(readArt(badge.data)).toEqual(badge.data)
  expect(Object.keys(badge.data)).toEqual(['kind', 'grid'])
  expect(badge.data.grid).toHaveLength(144)
})
