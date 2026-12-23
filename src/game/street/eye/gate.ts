import type { Model } from './layout'
import { cutout, type Texture } from './visibility'

// The arch is a cutout with an open passage. Give the two timbers and
// their wider plinths real returns, sampled from the same atlas region.
export function gateArt(m: Model, tex: Texture) {
  const { width, height, image, x, y } = tex
  const sx = width / m.w,
    sy = height / m.h
  const radius = 38 / sx
  function post(left: number, right: number, top: number, bottom: number, sample: Texture) {
    return {
      l: m.x + (left - width / 2) / sx,
      r: m.x + (right - width / 2) / sx,
      z: (height - bottom) / sy,
      h: (bottom - top) / sy,
      texture: sample,
    }
  }
  const timber = cutout(image, x + 112, y + 80, 70, 542)
  const stone = cutout(image, x + 91, y + 621, 112, 169)
  // The stone protrudes towards the viewer, so it needs to overlap the
  // timber slightly to close the joint when seen from above or below.
  const posts = [
    post(113, 183, 80, 635, timber),
    post(689, 759, 80, 635, timber),
    post(91, 209, 618, 798, stone),
    post(659, 777, 618, 798, stone),
  ]

  return { radius, posts, face: tex }
}
