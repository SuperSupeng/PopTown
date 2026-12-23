import type { Facing } from '../../../shared/street'
import type { Point } from '../../packs/walk-map'

// Use the displacement after collision and interpolation. A camera can turn
// independently of its walker, and a path can run diagonally along a wall.
export function walkFacing(dx: number, dy: number, previous?: Facing): Facing {
  if (!dx && !dy) return previous ?? 'down'
  const threshold = !previous ? 1 : previous === 'left' || previous === 'right' ? 0.85 : 1.15
  return Math.abs(dx) > Math.abs(dy) * threshold ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
}

export function steps(distance: number, interval = 14) {
  const gait = distance / interval
  return { step: Math.round(gait) % 4, lift: Math.sin(gait * (Math.PI / 2)) ** 2 }
}

// A stationary foot moves backwards relative to the hip at walking speed.
// The opposite shoe clears the ground, passes underneath and lands ahead.
export function footfall(distance: number, opposite: boolean) {
  const step = 19
  const cycle = (distance / step + (opposite ? 1 : 0)) % 2
  const swing = Math.max(0, cycle - 1)
  return {
    reach: step * (cycle <= 1 ? 0.5 - cycle : swing * swing * (3 - 2 * swing) - 0.5),
    rise: 4.6 * Math.sin(swing * Math.PI) ** 2,
  }
}

export const residentScale = (y: number) => 0.77 + Math.min(1, y / 840) * 0.14
export const walkerHeight = (y: number) => 60 * residentScale(y)
export function hitsWalker(feet: Point, point: Point, touch = 0) {
  const height = walkerHeight(feet.y)
  return (
    Math.abs(point.x - feet.x) <= Math.max(16, touch) &&
    Math.abs(point.y - feet.y + height / 2) <= Math.max(height / 2 + 4, touch)
  )
}
