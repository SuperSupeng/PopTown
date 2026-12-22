import { BEAD_PALETTE } from '../../core/perler'

const palette = BEAD_PALETTE.map(({ hex }) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))
const distance = (a: number[], b: number[]) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

// Remove only border-connected background. A white eye inside an outline
// stays white even if the original was drawn on a white sheet of paper.
export function pixelate(rgba: Uint8ClampedArray, tolerance: number) {
  if (rgba.length !== 144 * 4) throw Error('Expected 12 × 12 RGBA pixels')
  const pixels = Array.from({ length: 144 }, (_, i) => Array.from(rgba.subarray(i * 4, i * 4 + 4)))
  const paper = [0, 11, 132, 143].map((i) => pixels[i])
  const erased = new Set<number>()
  const visit = (i: number) => {
    if (erased.has(i) || !pixels[i]) return
    if (pixels[i][3] >= 90 && !paper.some((p) => p[3] >= 90 && distance(pixels[i], p) < tolerance ** 2)) return
    erased.add(i)
    if (i % 12) visit(i - 1)
    if (i % 12 < 11) visit(i + 1)
    visit(i - 12)
    visit(i + 12)
  }
  for (let n = 0; n < 12; n++) {
    visit(n)
    visit(132 + n)
    visit(12 * n)
    visit(12 * n + 11)
  }
  return pixels.map((pixel, i) => {
    if (erased.has(i) || pixel[3] < 90) return '0'
    const scores = palette.map((p) => distance(pixel, p))
    return (1 + scores.indexOf(Math.min(...scores))).toString(16)
  }).join('')
}

export function decodeGrid(cells: string) {
  if (!/^[0-9a-e]{144}$/.test(cells) || !/[1-9a-e]/.test(cells)) return
  return [...cells].map((c) => BEAD_PALETTE[parseInt(c, 16) - 1]?.hex ?? '')
}

export async function samplePhoto(file: File) {
  if (!/^image\/(png|jpeg|webp|heic|heif|avif)$/i.test(file.type) || file.size > 16 * 1024 * 1024)
    throw Error('Unsupported photo')
  const src = URL.createObjectURL(file)
  try {
    const photo = new Image()
    photo.src = src
    await photo.decode()
    const w = photo.naturalWidth, h = photo.naturalHeight, side = Math.min(w, h)
    if (!side || w * h > 64_000_000) throw Error('Invalid dimensions')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 12
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(photo, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 12, 12)
    return ctx.getImageData(0, 0, 12, 12).data
  } finally {
    URL.revokeObjectURL(src)
  }
}
