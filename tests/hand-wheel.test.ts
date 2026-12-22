import { expect, it } from 'vitest'
import { gestureTracker } from '../public/cup/hands/index.js'

const clay = { rim: 24, belly: 26, tall: 47 }
function hand(x: number, y: number, pinch = false) {
  const h = Array.from({ length: 21 }, () => ({ x, y }))
  h[5].x -= 0.06
  h[17].x += 0.06
  h[4].x += pinch ? 0.01 : 0.12
  return h
}

it('converts two palms and a single pinch into independent, bounded strokes', () => {
  const update = gestureTracker()
  let shape = clay
  const feed = (...hands: ReturnType<typeof hand>[]) => {
    shape = update(hands, 4 / 3, shape).shape ?? shape
  }
  feed(hand(0.22, 0.56), hand(0.78, 0.56))
  expect(shape).toEqual(clay)
  for (let n = 1; n <= 18; n++)
    feed(hand(0.22 + n * 0.012, 0.56 - n * 0.019), hand(0.78 - n * 0.012, 0.56 - n * 0.019))
  expect(shape).toEqual({ rim: 24, belly: 19, tall: 57 })
  feed(hand(0.4, 0.5))
  feed(hand(0.7, 0.5, true))
  for (let n = 1; n <= 12; n++) feed(hand(0.7 - n * 0.033, 0.5, true))
  expect(shape).toEqual({ rim: 31, belly: 19, tall: 57 })
  feed()
  feed(hand(0.2, 0.4, true))
  feed(hand(0.201, 0.4, true))
  expect(shape).toEqual({ rim: 31, belly: 19, tall: 57 })
})

it('retains manual adjustments and ignores tracking jumps or a missing hand', () => {
  const update = gestureTracker()
  const one = [hand(0.2, 0.55, true)]
  expect(update(one, 1, clay).shape).toBeUndefined()
  expect(update([hand(0.7, 0.55, true)], 1, clay).shape).toBeUndefined()
  const changed = { ...clay, rim: 28 }
  expect(update([hand(0.6, 0.55, true)], 1, changed).shape).toBeUndefined()
  expect(update([], 1, changed)).toEqual({ mode: 'idle' })
  expect(update([hand(0.5, 0.4)], 1, changed)).toEqual({ mode: 'idle' })
})
