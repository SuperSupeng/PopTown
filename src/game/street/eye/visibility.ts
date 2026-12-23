import type { Point } from '../../../packs/walk-map'
import type { Resident } from '../../townLife'
import type { Display } from '../streetShowcase'
import { surface } from './terrain'

export type Hit =
  | { peer: string }
  | { stop: string }
  | { resident: Resident }
  | { display: Display }
  | { soap: Point }
  | { ground: Point }

export type Texture = {
  image: HTMLImageElement | HTMLCanvasElement
  x: number
  y: number
  width: number
  height: number
  covers?: (u: number, v: number) => boolean
  empty?: (start: number, end: number, top: number, bottom: number) => boolean
}

// Cache a small silhouette for each source *region*. This never reads the
// visible canvas. A newly decoded shop front gets its own silhouette.
export function cutout(
  image: Texture['image'],
  x: number,
  y: number,
  width: number,
  height: number,
): Texture {
  let alpha: Uint8Array | undefined
  const size = 192
  function mask() {
    if (!alpha) {
      const c = surface(size, size)
      c.drawImage(image, x, y, width, height, 0, 0, size, size)
      const pixels = c.getImageData(0, 0, size, size).data
      alpha = new Uint8Array(size * size)
      for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[4 * i + 3]
      c.canvas.width = 1
    }
    return alpha
  }
  function covers(u: number, v: number) {
    return mask()[Math.floor(v * size) * size + Math.floor(u * size)] >= 96
  }
  // For a near arch most of a projected strip can lie outside the screen.
  // A summed-area table proves the visible remainder transparent in O(1).
  // Keep a two-cell guard around the crop for filtered edge pixels.
  const stride = size + 1
  let prefix: Uint32Array | undefined
  function empty(start: number, end: number, top: number, bottom: number) {
    if (!prefix) {
      const data = mask()
      prefix = new Uint32Array(stride * stride)
      for (let y = 1; y <= size; y++) {
        let row = 0
        for (let x = 1; x <= size; x++) {
          row += data[(y - 1) * size + x - 1]
          prefix[y * stride + x] = prefix[(y - 1) * stride + x] + row
        }
      }
    }
    const x1 = Math.max(0, Math.floor(start * size) - 2),
      x2 = Math.min(size, Math.ceil(end * size) + 2)
    const y1 = Math.max(0, Math.floor(top * size) - 2) * stride,
      y2 = Math.min(size, Math.ceil(bottom * size) + 2) * stride
    return prefix[y2 + x2] - prefix[y1 + x2] - prefix[y2 + x1] + prefix[y1 + x1] === 0
  }
  return { image, x, y, width, height, covers, empty }
}

export function panel(image: HTMLCanvasElement): Texture {
  return { image, x: 0, y: 0, width: image.width, height: image.height }
}

export type Face = {
  depth: number
  left: number
  right: number
  top: number
  bottom: number
  start: number
  end: number
  texture?: Texture
  hit?: Hit
}

// Iterate in reverse paint order. Solid scenery can occlude a click without
// having an action. Empty pixels, including the centre of the gate, pass it on.
export function frontmost(faces: readonly Face[], p: Point, before = Infinity) {
  for (let i = faces.length - 1; i >= 0; i--) {
    const face = faces[i]
    if (face.depth >= before) break
    if (p.x < face.left || p.x >= face.right || p.y < face.top || p.y >= face.bottom) continue
    const covers = face.texture?.covers
    if (covers) {
      const u = face.start + (face.end - face.start) * ((p.x - face.left) / (face.right - face.left))
      if (!covers(u, (p.y - face.top) / (face.bottom - face.top))) continue
    }
    return face
  }
}

export type NameTag = Point & { depth: number; text: string; size: number; alpha: number }

// Select names nearest-first. Check both the head and the name against
// opaque scenery so a hidden walker cannot be identified over a low roof.
export function visibleTags(tags: readonly NameTag[], faces: readonly Face[]) {
  const shown: NameTag[] = []
  for (let i = tags.length - 1; i >= 0; i--) {
    const tag = tags[i]
    if (tag.alpha < 0.32 || tag.size < 8) continue
    if (
      shown.some(
        (p) =>
          Math.abs(p.y - tag.y) < (p.size + tag.size) * 0.73 &&
          Math.abs(p.x - tag.x) < 5.5 * (p.size + tag.size),
      )
    )
      continue
    if (
      frontmost(faces, tag, tag.depth) ||
      frontmost(faces, { x: tag.x, y: tag.y + 2 * tag.size }, tag.depth)
    )
      continue
    shown.push(tag)
  }
  return shown
}
