import type { Point } from '../../packs/walk-map'

type Size = { width: number; height: number }
const clamp = (v: number, limit: number) => Math.min(Math.max(v, 0), Math.max(0, limit))

// A street view spans about two blocks. On a narrow phone leave enough
// lateral vision to steer around a corner, with more of the road ahead.
export function streetZoom(w: number, h: number) {
  return Math.min(2.1, 1.36 + Math.max(0, w / h - 0.52) * 0.6)
}
export function follow(player: Point, size: Size, view: Size, zoom: number) {
  const scale = zoom * Math.max(view.width / size.width, view.height / size.height)
  const w = view.width / scale,
    h = view.height / scale
  return {
    scale,
    w,
    h,
    left: clamp(player.x - w * 0.5, size.width - w),
    top: clamp(player.y - h * 0.57, size.height - h),
  }
}
