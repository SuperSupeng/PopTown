import type { Facing } from '../../../../shared/street'
import type { Point } from '../../../packs/walk-map'
import { walkFacing } from '../walkCycle'

const compass = ['up', 'right', 'down', 'left'] as const
export const heading = (facing: Facing) => (compass.indexOf(facing) * Math.PI) / 2
export const direction = (yaw: number) => compass[((Math.round((yaw * 2) / Math.PI) % 4) + 4) % 4]
export const turnTowards = (yaw: number, target: number, blend: number) =>
  yaw + Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * blend

// The map's +Y axis points south. Zero yaw faces north, positive yaw turns east.
export function strideVector(x: number, y: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return { x: x * c - y * s, y: x * s + y * c }
}

const near = 5
// Keep the focal length independent of the direction of travel. The optical
// centre can sit behind the feet to preserve the framing at a typical shop
// (82 map units away). Clip at the player, never through the wall behind them.
const doorstep = 82
export function lens(p: Point, yaw: number, tilt: number, width: number, height: number, eye = 43) {
  // A horizontal field of at most 88 degrees keeps the outer shop signs
  // readable on widescreens. Narrow phones need both windows in view.
  const framing = Math.max(1, Math.min(width * 0.55, height * 0.62))
  const f = Math.max(framing, width * 0.52, Math.min(height * 0.3, width * 0.64))
  const setback = Math.min(doorstep, doorstep * (f / framing - 1))
  return {
    x: p.x,
    y: p.y,
    yaw,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    eye,
    width,
    height,
    // Looking down on very wide screens must still land in front of our feet.
    horizon: Math.max(height * (0.54 + tilt), height - (eye * f) / (near + setback)),
    f,
    setback,
  }
}
export type Lens = ReturnType<typeof lens>

// Project velocity onto the line of sight to this particular walker.
// An actor moving out of the plaza is facing us after a half turn, and
// can walk toward the edge of a wide screen even when heading due north.
export function relativeFacing(v: Lens, p: Point, facing: Facing, motion?: Point) {
  const dx = p.x - v.x,
    dy = p.y - v.y
  if (!motion) return direction(heading(facing) - Math.atan2(dx, -dy))
  return walkFacing(motion.y * dx - motion.x * dy, -motion.x * dx - motion.y * dy)
}
function space(v: Lens, p: Point) {
  const x = p.x - v.x,
    y = p.y - v.y
  return { side: x * v.cos + y * v.sin, depth: x * v.sin - y * v.cos }
}
// Only open structures can extend between the feet and the optical centre.
const clipDepth = (v: Lens, passable: boolean) => (passable ? near - v.setback : near)
export const scaleAt = (v: Lens, depth: number) => v.f / (depth + v.setback)

export function project(v: Lens, p: Point, z = 0, passable = false) {
  const { side, depth } = space(v, p)
  if (depth < clipDepth(v, passable)) return
  const scale = scaleAt(v, depth)
  return { x: v.width / 2 + side * scale, y: v.horizon + (v.eye - z) * scale, scale, depth }
}

// A camera-facing drawing has no receding edge. Its size depends on the
// distance from the walker, while its feet and draw order stay on the floor.
export function billboard(v: Lens, p: Point, z = 0, limit = Infinity) {
  const pt = project(v, p, z)
  if (!pt) return
  if (pt.scale > limit) pt.y = v.horizon + limit * (v.eye - z)
  pt.scale = Math.min(limit, scaleAt(v, Math.hypot(p.x - v.x, p.y - v.y)))
  return pt
}

export function unproject(v: Lens, p: Point) {
  if (p.y <= v.horizon + 1) return
  const k = v.eye / (p.y - v.horizon)
  const depth = v.f * k - v.setback
  if (depth < near || depth > 2000) return
  const d = strideVector((p.x - v.width / 2) * k, -depth, v.yaw)
  return { x: v.x + d.x, y: v.y + d.y }
}

// Project a vertical facade, clipping before division. Interpolating reciprocal
// depth keeps the door in place when the player turns beside a narrow alley.
type Slice = { left: number; right: number; start: number; end: number; depth: number }
export function wallSlices(
  v: Lens,
  a: Point,
  b: Point,
  height = 180,
  lite = false,
  passable = false,
): Slice[] {
  // The walker can cross the open arch. Keep the posts visible until they
  // pass the optical centre, including on a very wide display.
  const clip = clipDepth(v, passable)
  const p = space(v, a),
    q = space(v, b)
  if (Math.max(p.depth, q.depth) <= clip) return []
  const dz = q.depth - p.depth,
    dx = q.side - p.side
  const s = p.depth < clip ? (clip - p.depth) / dz : 0
  const e = q.depth < clip ? (clip - p.depth) / dz : 1
  const distance = p.depth + v.setback
  const x = (u: number) => v.width / 2 + (v.f * (p.side + u * dx)) / (distance + u * dz)
  const start = x(s),
    end = x(e)
  if (end <= 0 || start >= v.width || end - start < 0.1) return []
  const at = (px: number) => {
    if (px <= start) return s
    if (px >= end) return e
    const r = (px - v.width / 2) / v.f
    return Math.max(s, Math.min(e, (distance * r - p.side) / (dx - r * dz)))
  }
  // A level roof projects to a straight line. Use finer columns for
  // steeper edges while bounding draw calls on high DPI screens.
  const slope = Math.abs(dz / (dx * distance - p.side * dz)) * Math.max(v.eye, height - v.eye)
  const step =
    slope < 1e-8
      ? v.width
      : Math.max(
          lite ? 6 : 3,
          Math.ceil(v.width / (lite ? 185 : 360)),
          Math.min(28, Math.floor((lite ? 3 : 1.9) / slope)),
        )
  const last = Math.min(v.width, Math.round(end))
  const strips: Slice[] = []
  for (let left = Math.max(0, Math.round(start)); left < last; left += step) {
    const right = Math.min(last, left + step)
    strips.push({
      left,
      right,
      start: at(left),
      end: at(right),
      depth: p.depth + dz * at((left + right) / 2),
    })
  }
  return strips
}
