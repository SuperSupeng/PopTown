import type { Point } from '../../packs/walk-map'

type Size = { width: number; height: number }
const clamp = (v: number, limit: number) => Math.min(Math.max(v, 0), Math.max(0, limit))

// Let the harbor entrance, fountain and the approaches to the shops share
// the opening frame. Portrait screens already crop much of the street.
export function streetZoom(w: number, h: number) {
  const ratio = w / Math.max(1, h)
  const landscape = clamp((ratio - 0.55) / 1.15, 1)
  return Math.max(1.12, Math.min(1.12 + landscape * 0.21, 2.48 / Math.max(1, ratio)))
}

// Budget extra magnification against the source map. A retina display or
// ultrawide window keeps a small manual zoom range beyond the walking view.
export function zoomLimit(w: number, h: number, size: Size, pixels: Size) {
  const cover = Math.max(pixels.width / size.width, pixels.height / size.height)
  return Math.max(streetZoom(w, h) * 1.1, Math.min(1.72, 2.15 / cover))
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
