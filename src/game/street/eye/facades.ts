import type { Model } from './layout'
import { surface } from './terrain'
import { panel } from './visibility'

// Opaque tile and window samples from the original town paintings. The
// source eaves overhang the return walls, especially on the clock tower.
const roofs = {
  slate: ['bay', 924, 124, 216, 59],
  clay: ['hills', 930, 111, 162, 60],
  jade: ['hills', 100, 475, 164, 59],
  lilac: ['bay', 492, 909, 270, 71],
  velvet: ['hills', 925, 957, 204, 44],
} as const
const windows = {
  ivy: ['bay', 899, 1008, 151, 196],
  wood: ['bay', 504, 220, 80, 101],
  books: ['hills', 688, 180, 94, 151],
  paper: ['hills', 550, 574, 137, 103],
  brass: ['hills', 56, 184, 98, 158],
  neon: ['bay', 473, 997, 62, 206],
  curtain: ['hills', 902, 989, 72, 117],
  tea: ['bay', 482, 603, 149, 171],
  records: ['bay', 931, 207, 155, 178],
  games: ['hills', 109, 562, 120, 170],
  diner: ['hills', 925, 204, 91, 132],
  pots: ['bay', 69, 603, 106, 148],
} as const

// Roof, window, height at the eaves and the side posts as fractions of the
// front. Keep both ends of the return at exactly the same height.
type Style = [keyof typeof roofs, keyof typeof windows, number, number, number]
const styles: Partial<Record<Model['kind'], Style>> = {
  hall: ['slate', 'brass', 0.46, 0.09, 0.91],
  coffee: ['clay', 'wood', 0.61, 0.12, 0.85],
  vinyl: ['slate', 'records', 0.69, 0.12, 0.83],
  clay: ['clay', 'pots', 0.52, 0.12, 0.85],
  tea: ['jade', 'tea', 0.58, 0.15, 0.81],
  photo: ['slate', 'ivy', 0.64, 0.16, 0.82],
  beads: ['slate', 'wood', 0.62, 0.14, 0.86],
  arcade: ['lilac', 'neon', 0.7, 0.09, 0.9],
  stage: ['velvet', 'curtain', 0.68, 0.13, 0.87],
  office: ['slate', 'brass', 0.61, 0.12, 0.87],
  library: ['jade', 'books', 0.65, 0.09, 0.91],
  diner: ['clay', 'diner', 0.62, 0.12, 0.85],
  games: ['jade', 'games', 0.66, 0.13, 0.85],
  zen: ['slate', 'paper', 0.57, 0.25, 0.73],
  gym: ['clay', 'paper', 0.61, 0.13, 0.87],
}

export function facade(m: Model, images: Record<'bay' | 'hills', HTMLImageElement>) {
  const [roof, window, eaves, left, right] = styles[m.kind] ?? ['slate', 'ivy', 0.6, 0.12, 0.88]
  const h = m.h * eaves
  const l = m.x + (left - 0.5) * m.w
  const r = m.x + (right - 0.5) * m.w
  const side = m.thickness!

  function bake(width: number, rear: boolean) {
    const w = Math.max(1, Math.round(width * 3))
    const height = Math.round(h * 3)
    const c = surface(w, height)
    const trim = Math.round(height * 0.18)
    const [atlas, x, y, sw, sh] = roofs[roof]
    c.fillStyle = '#5e3625'
    c.fillRect(0, 0, w, height)
    const tiles = Math.max(1, Math.round(w / (trim * (sw / sh))))
    for (let i = 0; i < tiles; i++)
      c.drawImage(images[atlas], x, y, sw, sh, (i * w) / tiles, 0, w / tiles + 1, trim)
    const post = Math.max(3, Math.round(height * 0.036))
    const count = Math.max(1, Math.round(w / ((height - trim) * 0.86)))
    const cell = w / count
    const inset = roof === 'jade' ? 'paper' : roof === 'clay' ? 'ivy' : 'wood'
    for (let i = 0; i < count; i++) {
      const [wall, u, v, pw, ph] = windows[i % 2 === 0 || window === 'curtain' ? window : inset]
      c.save()
      if (i * 2 < count - 1) {
        c.translate((2 * i + 1) * cell, 0)
        c.scale(-1, 1)
      }
      c.drawImage(images[wall], u, v, pw, ph, cell * i, trim, cell + 1, height - trim)
      c.restore()
      c.fillStyle = '#492531'
      c.fillRect(i * cell, trim, post, height - trim)
      c.fillStyle = '#935638'
      c.fillRect(i * cell + 1, trim, post / 2, height - trim)
    }
    c.fillStyle = '#432333'
    c.fillRect(w - post, trim, post, height - trim)
    c.fillRect(0, trim - 2, w, post * 1.5)
    c.fillStyle = '#ae6b41'
    c.fillRect(0, trim + 1, w, post * 0.65)
    c.drawImage(images.bay, 933, 1167, 184, 36, 0, height - 2 * post, w, 2 * post)
    const shade = c.createLinearGradient(0, trim, 0, height)
    shade.addColorStop(0, '#39152f94')
    shade.addColorStop(0.22, rear ? '#431c301f' : '#4a2b4154')
    shade.addColorStop(1, '#39203135')
    c.fillStyle = shade
    c.fillRect(0, 0, w, height)
    return panel(c.canvas)
  }

  return { l, r, h, side: bake(side, false), back: bake(r - l, true) }
}
