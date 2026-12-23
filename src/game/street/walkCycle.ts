import type { Facing } from '../../../shared/street'
import type { Point } from '../../packs/walk-map'

// Use the displacement after collision and interpolation. A camera can turn
// independently of its walker, and a path can run diagonally along a wall.
export function walkFacing(dx: number, dy: number, previous?: Facing): Facing {
  if (!dx && !dy) return previous ?? 'down'
  const threshold = !previous ? 1 : previous === 'left' || previous === 'right' ? 0.85 : 1.15
  return Math.abs(dx) > Math.abs(dy) * threshold ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
}

export const residentStep = 19
export const playerStep = 28

export function steps(distance: number, interval = playerStep / 2) {
  const gait = distance / interval
  // Keep the four wire phases. The local renderer also needs the continuous
  // distance. Frame zero occurs mid-walk too, so it can't indicate a stop.
  return {
    step: Math.round(gait) % 4,
    lift: Math.sin(gait * (Math.PI / 2)) ** 2,
    // Express even the larger West Street map in the same gait units.
    gaitDistance: (gait * playerStep) / 2,
  }
}

// A stationary foot moves backwards relative to the hip at walking speed.
// The opposite shoe clears the ground, passes underneath and lands ahead.
export function footfall(distance: number, opposite: boolean, step = residentStep) {
  const cycle = (distance / step + (opposite ? 1 : 0)) % 2
  const swing = Math.max(0, cycle - 1)
  return {
    reach: step * (cycle <= 1 ? 0.5 - cycle : swing * swing * (3 - 2 * swing) - 0.5),
    rise: 4.6 * Math.sin(swing * Math.PI) ** 2,
  }
}

// Both views share the same nominal scale. Only the street-level camera
// applies perspective. A planted shoe should not grow as it crosses a square.
export const residentScale = (_y: number) => 0.84
export const walkerHeight = (y: number) => 60 * residentScale(y)
export function hitsWalker(feet: Point, point: Point, touch = 0) {
  const height = walkerHeight(feet.y)
  return (
    Math.abs(point.x - feet.x) <= Math.max(16, touch) &&
    Math.abs(point.y - feet.y + height / 2) <= Math.max(height / 2 + 4, touch)
  )
}

// The room protocol stays cardinal. The two cameras derive the intermediate
// quarter views locally from the last displacement, after collision handling.
export type Heading = { motion?: Point; heading8?: number }
const octant = Math.PI / 4
export function updateHeading(p: Heading, motion: Point | undefined, dt: number) {
  if (!motion || !(motion.x || motion.y)) {
    p.motion = p.heading8 = undefined
    return
  }
  p.motion = motion
  const target = Math.atan2(motion.x, -motion.y)
  if (p.heading8 === undefined) {
    p.heading8 = target
    return
  }
  // Use the shorter turn, including across the south seam. Show one
  // intermediate pose on abrupt changes, without walking backwards.
  const diff = target - p.heading8
  const turn = Math.atan2(Math.sin(diff), Math.cos(diff))
  const remaining = Math.min(octant, Math.max(0, Math.abs(turn) - Math.max(dt, 0) * 19))
  p.heading8 = target - Math.sign(turn) * remaining
}

export function walkOctant(p: Heading, fallback: Facing) {
  const angle =
    p.heading8 ?? (p.motion && (p.motion.x || p.motion.y) ? Math.atan2(p.motion.x, -p.motion.y) : undefined)
  if (angle === undefined) return { up: 0, right: 2, down: 4, left: 6 }[fallback]
  return (Math.round(angle / octant) + 8) % 8
}

// Dot against the line of sight for depth, cross for left/right. Do not use
// the camera's yaw: an actor at the edge of the lens has a different bearing.
export function relativeMotion(v: Point, p: Point, motion?: Point): Point | undefined {
  if (!motion) return
  const x = p.x - v.x,
    y = p.y - v.y
  return { x: motion.y * x - motion.x * y, y: -motion.x * x - motion.y * y }
}
