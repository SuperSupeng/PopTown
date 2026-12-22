import { it, expect } from 'vitest'
import { stops, stations, ancestors, sourceFor, type Item } from '../src/game/trails/trailMap'
import { allStops, type Destination } from '../src/packs/districts'
import { pieceAt, storefronts } from '../src/game/street/streetShowcase'
import { initialRound, advance, controllerHeight, validCards } from '../src/game/motion/motionRound'
import { lights } from '../src/game/trails/TrailToys'

const item: Item = {
  id: 'a',
  from: 'office',
  to: 'vinyl',
  title: '窗边',
  text: 'one',
  mine: false,
  stars: 0,
  author: '',
  parentId: null,
  createdAt: 1,
  kind: 'desk',
  data: { kind: 'desk', notes: [4, 1, 7, 5, 0, 4, 1, 0] },
}
it('covers every place and lets a traveler reach every other place via suggested routes', () => {
  expect(stops.slice().sort()).toEqual(Object.keys(allStops).sort())
  for (const first of stops) {
    const seen = new Set<Destination>([first])
    for (const p of seen) for (const next of stations[p].next) seen.add(next)
    expect(seen.size, first).toBe(24)
  }
})
it('resolves provenance in story order and stops at a withdrawn or cyclic parent', () => {
  const b = { ...item, id: 'b', parentId: 'a' },
    c = { ...item, id: 'c', parentId: 'b' }
  expect(ancestors(c, [c, b, item])).toEqual([item, b])
  expect(ancestors(c, [item])).toEqual([])
  expect(ancestors(c, [c, b, { ...item, parentId: 'c' }])).toHaveLength(2)
})
it('shows only public local-area displays, one per stop with the received design', () => {
  const open = storefronts(
    [{ ...item, local: true, to: 'beads' }, item, { ...item, id: 'older' }, { ...item, to: 'zen' }],
    'bay',
  )
  expect(open).toHaveLength(1)
  expect(pieceAt(open, open[0])?.id).toBe('a')
  expect(pieceAt(open, { x: 12, y: 0 })).toBeUndefined()
  expect(lights(sourceFor(item))).toEqual([0, 1, 3, 1, 0, 0, 1, 0])
})
it('validates collectible card numbers and hardware inputs', () => {
  expect(validCards([1, 3, 0, 1, '2', NaN, 9999, null])).toEqual([1, 3, 0])
  expect(controllerHeight({ buttons: [], axes: [0, -1] })).toBe(1)
  expect(controllerHeight({ buttons: [], axes: [0, 1] })).toBe(0)
})
it.each(['pushup', 'squat'] as const)('waits for meaningful movement, pauses, and completes a %s route', (mode) => {
  const round = initialRound(mode, 'tide', ['一', '二', '三', '四'])
  const steps = (v: number, n = 90) => {
    for (let i = 0; i < n; i++) advance(round, v, 1 / 60)
  }
  steps(0)
  expect(round.frame.time).toBe(0)
  round.frame.paused = false
  steps(0)
  steps(1)
  expect(round.frame.score).toBe(0)
  steps(0)
  const first = round.frame.score
  expect(first).toBe(mode === 'pushup' ? 1 : 0)
  steps(0)
  expect(round.frame.score).toBe(first)
  for (let i = 0; i < 4; i++) {
    steps(1)
    steps(0)
  }
  expect(round.frame.score).toBe(4)
  expect(round.frame.targets.every((t) => t.hit)).toBe(true)
})

import { fieldAt, fieldStops } from '../src/game/trails/fieldStops'
import { lessons } from '../src/game/motion/MotionBook'
it('pairs twelve different workshops with the exact pages of the library', () => {
  const labs = stops.filter((k) => !!fieldAt(k))
  expect(labs).toHaveLength(12)
  for (const theme of ['nature', 'tide', 'music'] as const) {
    expect(fieldStops[theme]).toHaveLength(lessons[theme].length)
    for (const [page, entry] of fieldStops[theme].entries()) {
      expect(fieldAt(entry[0])).toMatchObject({ theme, page, entry })
    }
  }
})
