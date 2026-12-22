import type { Facing } from '../../../../shared/street'
import type { Point } from '../../../packs/walk-map'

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
export function lens(p: Point, yaw: number, tilt: number, width: number, height: number, eye = 43) {
  return {
    x: p.x,
    y: p.y,
    yaw,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    eye,
    width,
    height,
    horizon: height * (0.54 + tilt),
    f: Math.max(height * 0.58, Math.min(width * 0.56, height * 0.93)),
  }
}
export type Lens = ReturnType<typeof lens>
function space(v: Lens, p: Point) {
  const x = p.x - v.x,
    y = p.y - v.y
  return { side: x * v.cos + y * v.sin, depth: x * v.sin - y * v.cos }
}
const near = 5
export function project(v: Lens, p: Point, z = 0) {
  const { side, depth } = space(v, p)
  if (depth < near) return
  const scale = v.f / depth
  return { x: v.width / 2 + side * scale, y: v.horizon + (v.eye - z) * scale, scale, depth }
}
export function unproject(v: Lens, p: Point) {
  if (p.y <= v.horizon + 1) return
  const depth = (v.f * v.eye) / (p.y - v.horizon)
  if (depth > 2000) return
  const d = strideVector(((p.x - v.width / 2) * depth) / v.f, -depth, v.yaw)
  return { x: v.x + d.x, y: v.y + d.y }
}

// Project a vertical facade, clipping before division. Interpolating reciprocal
// depth keeps the door in place when the player turns beside a narrow alley.
type Slice = { left: number; right: number; start: number; end: number; depth: number }
export function wallSlices(v: Lens, a: Point, b: Point): Slice[] {
  const p = space(v, a),
    q = space(v, b)
  if (Math.max(p.depth, q.depth) <= near) return []
  const dz = q.depth - p.depth,
    dx = q.side - p.side
  const s = p.depth < near ? (near - p.depth) / dz : 0
  const e = q.depth < near ? (near - p.depth) / dz : 1
  const x = (u: number) => v.width / 2 + (v.f * (p.side + u * dx)) / (p.depth + u * dz)
  const start = x(s),
    end = x(e)
  if (end <= 0 || start >= v.width || end - start < 0.1) return []
  const at = (px: number) => {
    const r = (px - v.width / 2) / v.f
    return Math.max(s, Math.min(e, (p.depth * r - p.side) / (dx - r * dz)))
  }
  const last = Math.min(v.width, end)
  const u = at(Math.max(0, start)),
    w = at(last)
  const step = Math.abs(dz * (w - u)) < 0.05 ? v.width : Math.max(3, v.width / 225)
  const strips: Slice[] = []
  for (let left = Math.max(0, start); left < last; left += step) {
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
