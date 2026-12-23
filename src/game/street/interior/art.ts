import type { Destination } from '../../../packs/districts'
import { flooring } from './floors'
import type { Context } from '../streetActors'
import type { Decor, Fixture, FurnitureKind } from './layout'

const stains = {
  honey: ['#a04d30', '#c17845', '#f5b867', '#962e30', '#e9a45d', '#fdda8b'],
  sage: ['#99552e', '#ba8050', '#ebbd7d', '#225a52', '#6ba687', '#ffdd9a'],
  rose: ['#9a5140', '#c3775a', '#f4b67a', '#9b3a57', '#eb8d81', '#ffd999'],
  indigo: ['#71394b', '#9d5e53', '#d59068', '#353560', '#708aca', '#efc886'],
}
type Palette = Decor['palette']
export const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
const ink = '#421e25',
  dark = '#5b2c28',
  shade = '#803d25',
  wood = '#b25c32',
  gold = '#ecaa55',
  light = '#ffd581'
function box(c: Context, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
export function ellipse(c: Context, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  c.fill()
}
export function glow(c: Context, x: number, y: number, size: number, alpha: number) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, size)
  gradient.addColorStop(0, '#ffe591')
  gradient.addColorStop(0.48, '#ffab464e')
  gradient.addColorStop(1, '#ff8d4200')
  c.save()
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = alpha
  c.fillStyle = gradient
  c.fillRect(x - size, y - size, 2 * size, 2 * size)
  c.restore()
}

function diamond(c: Context, color: string, x: number, y: number, r: number) {
  for (let i = 0; i < r; i += 2) box(c, color, x - i, y - r + i, 2 * i + 2, (r - i) * 2 + 1)
}

function boards(c: Context, palette: Palette) {
  const [low, mid, high] = stains[palette]
  // Stable grain across time, light changes and visits.
  let seed = 263
  const random = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n)
  box(c, dark, 24, 180, 768, 386)
  c.save()
  c.beginPath()
  c.rect(24, 180, 768, 386)
  c.clip()
  for (let y = 210; y < 564; y += 23) {
    for (let x = -random(130); x < 792; x += 146) {
      box(c, low, x, y, 144, 22)
      box(c, mid, x + 2, y + 1, 142, 19)
      c.globalAlpha = random(6) / 20
      box(c, high, x + 2, y + 1, 142, 19)
      c.globalAlpha = 0.68
      box(c, high, x + 2, y + 1, 142, 2)
      c.globalAlpha = 0.32
      for (let j = 0; j < 10; j++) {
        const left = random(88)
        box(c, j % 2 ? low : high, x + left + 4, y + 4 + random(14), random(47) + 4, 1)
      }
      box(c, ink, x + 4, y + 6, 2, 2)
      box(c, ink, x + 4, y + 15, 2, 2)
      if (!random(5)) {
        const knot = x + random(84) + 25
        ellipse(c, low, knot, y + 10, 10, 2)
        ellipse(c, dark, knot, y + 10, 3, 1)
      }
      c.globalAlpha = 1
    }
  }
  const vignette = c.createRadialGradient(395, 370, 125, 395, 387, 436)
  vignette.addColorStop(0, '#ffdc880c')
  vignette.addColorStop(0.7, '#70351815')
  vignette.addColorStop(1, '#370f25b0')
  c.fillStyle = vignette
  c.fillRect(24, 213, 768, 362)
  c.restore()
}

function runner(c: Context, palette: Palette) {
  const [, , , base, trim, thread] = stains[palette]
  for (let i = 300; i < 520; i += 6) box(c, thread, i, 514, 3, 10 + (i % 7))
  box(c, '#39172388', 293, 253, 232, 268)
  box(c, base, 294, 253, 228, 264)
  box(c, thread, 298, 253, 220, 260)
  box(c, trim, 300, 253, 216, 258)
  box(c, base, 311, 253, 194, 247)
  box(c, thread, 315, 253, 186, 243)
  box(c, base, 318, 253, 180, 240)
  for (let y = 275; y < 504; y += 16) {
    for (const x of [305, 509]) diamond(c, thread, x, y, 4)
  }
  for (let x = 315; x <= 502; x += 14) diamond(c, thread, x, 506, 4)
  for (const y of [310, 457]) {
    for (const x of [336, 478]) {
      diamond(c, trim, x, y, 11)
      diamond(c, thread, x, y, 5)
    }
  }
  const petals = [
    [44, 0],
    [-44, 0],
    [0, 44],
    [0, -44],
    [27, 27],
    [-27, 27],
    [27, -27],
    [-27, -27],
  ]
  for (const [dx, dy] of petals) {
    diamond(c, trim, 407 + dx, 383 + dy, 16)
    diamond(c, base, 407 + dx, 383 + dy, 11)
    diamond(c, thread, 407 + dx, 383 + dy, 5)
  }
  for (const [r, color] of [
    [25, thread],
    [22, trim],
    [17, base],
    [11, trim],
    [6, thread],
  ] as const)
    diamond(c, color, 407, 383, r)
  for (let y = 282; y < 515; y += 3) box(c, '#2f13161d', 294, y, 228, 1)
}

function bookcase(c: Context, x: number, y: number, width: number, height: number) {
  box(c, ink, x, y, width, height)
  for (let level = 0; level < 3; level++) {
    const bottom = y + Math.floor((height * (level + 1)) / 3) - 7
    for (let i = 0; i < 9; i++) {
      const left = x + 7 + Math.floor(((width - 13) * i) / 9),
        w = Math.floor((width - 13) / 9) - 1,
        h = Math.floor(height * 0.23) - (i % 4) * 2
      box(c, ['#c06039', '#4c716a', '#9c3b35', '#cc8d49'][(i + level) % 4], left, bottom - h, w, h)
      box(c, light, left, bottom - 6, w, 2)
    }
    box(c, wood, x + 2, bottom, width - 4, 4)
    box(c, gold, x + 2, bottom, width - 4, 1)
  }
}
function fallbackWall(c: Context) {
  box(c, ink, 24, 10, 768, 216)
  for (let x = 26; x < 784; x += 26) {
    box(c, shade, x, 10, 24, 210)
    box(c, wood, x + 2, 10, 22, 210)
  }
  for (const x of [65, 570]) bookcase(c, x, 44, 180, 164)
  box(c, ink, 285, 46, 246, 131)
  box(c, gold, 289, 50, 238, 123)
  box(c, '#335757', 293, 54, 230, 115)
  diamond(c, light, 407, 99, 28)
}
export function backdrop(c: Context, palette: Palette, wall: HTMLImageElement, site?: Destination) {
  box(c, '#221420', 0, 0, 816, 612)
  boards(c, palette)
  if (site) flooring(c, site)
  else runner(c, palette)
  if (ready(wall)) c.drawImage(wall, 24, 10, 768, 216)
  else fallbackWall(c)
  for (const x of [24, 581]) {
    box(c, '#4c19234d', x, 225, 211, 12)
    box(c, '#4c192327', x, 237, 211, 9)
  }
  // Overhead beams, skirting and door sill are outside the actor's walk mask.
  for (const x of [5, 788]) {
    box(c, ink, x, 5, 23, 569)
    box(c, wood, x + 3, 9, 17, 553)
    box(c, gold, x + 4, 9, 2, 550)
    box(c, shade, x + 14, 10, 5, 551)
    for (const y of [7, 212, 545]) {
      box(c, ink, x - 3, y, 29, 28)
      box(c, wood, x, y + 3, 23, 22)
      box(c, gold, x, y + 3, 23, 3)
      diamond(c, light, x + 11, y + 14, 5)
    }
  }
  for (const x of [21, 472]) {
    box(c, ink, x, 558, 323, 39)
    box(c, shade, x + 2, 559, 319, 34)
    for (let i = 0; i < 6; i++) {
      box(c, dark, x + 4 + i * 53, 561, 48, 30)
      box(c, wood, x + 7 + i * 53, 565, 42, 24)
      box(c, shade, x + 9 + i * 53, 566, 38, 23)
    }
    box(c, wood, x, 558, 323, 12)
    box(c, gold, x, 558, 323, 3)
    box(c, ink, x, 568, 323, 3)
  }
  for (const x of [325, 463]) {
    box(c, ink, x, 545, 28, 53)
    box(c, wood, x + 3, 548, 22, 47)
    box(c, gold, x + 3, 548, 22, 5)
    box(c, shade, x + 4, 568, 20, 27)
    diamond(c, light, x + 13, 578, 6)
  }
  for (let i = 0; i < 3; i++) {
    box(c, i ? shade : wood, 353, 556 + i * 17, 110, 14)
    box(c, gold, 353, 556 + i * 17, 110, 2)
  }
  if (site) return
  box(c, '#41172260', 279, 234, 261, 41)
  box(c, '#41172240', 284, 234, 251, 44)
}

export function desk(c: Context, palette: Palette) {
  const [, , , base, trim, thread] = stains[palette]
  box(c, ink, 285, 203, 246, 65)
  box(c, wood, 289, 207, 238, 57)
  for (let i = 0; i < 3; i++) {
    const x = 294 + 78 * i
    box(c, dark, x, 226, 72, 34)
    box(c, gold, x + 2, 228, 68, 30)
    box(c, shade, x + 3, 229, 66, 27)
    box(c, base, x + 6, 232, 60, 21)
    diamond(c, trim, x + 35, 242, 9)
    diamond(c, thread, x + 35, 242, 4)
  }
  box(c, ink, 277, 199, 262, 27)
  box(c, shade, 280, 202, 256, 20)
  box(c, wood, 280, 202, 256, 15)
  box(c, gold, 280, 202, 256, 2)
  box(c, light, 280, 216, 256, 3)
  // Ledger with ruled ivory pages, and a brass service bell.
  box(c, ink, 303, 194, 48, 16)
  box(c, light, 306, 195, 42, 12)
  box(c, shade, 326, 195, 2, 13)
  for (const x of [310, 331]) for (const y of [198, 202]) box(c, wood, x, y, 14, 1)
  box(c, ink, 470, 205, 33, 6)
  box(c, gold, 483, 184, 6, 10)
  ellipse(c, dark, 486, 201, 13, 11)
  ellipse(c, gold, 486, 201, 11, 9)
  ellipse(c, light, 481, 197, 3, 2)
  box(c, ink, 470, 204, 33, 6)
  box(c, wood, 471, 206, 31, 2)
}

// The atlas is lazy loaded once per room. Use the same logical geometry
// for the low-bandwidth shapes and detailed sprites.
const frames: Record<FurnitureKind, [number, number, number, number]> = {
  chair: [41, 22, 174, 220],
  plant: [286, 10, 193, 235],
  table: [537, 12, 204, 235],
  lamp: [77, 264, 103, 240],
  shelf: [279, 258, 202, 250],
  rug: [522, 308, 235, 149],
}
export function fixture(c: Context, f: Fixture, sheet: HTMLImageElement) {
  const { kind, width: w, height: h } = f
  const x = f.x - w / 2,
    y = f.y - h
  if (ready(sheet)) {
    c.drawImage(sheet, ...frames[kind], x, y, w, h)
    return
  }
  switch (kind) {
    case 'plant':
      box(c, dark, f.x - 22, f.y - 36, 44, 36)
      box(c, '#539399', f.x - 21, f.y - 35, 42, 29)
      for (let i = 0; i < 5; i++)
        ellipse(c, i % 2 ? '#396554' : '#84aa49', f.x + Math.cos(i * 3) * 22, y + 23 + i * 11, 20, 19)
      break
    case 'table':
      box(c, dark, x + 34, f.y - 59, w - 68, 55)
      ellipse(c, shade, f.x, f.y - 5, 33, 6)
      ellipse(c, dark, f.x, y + 36, w / 2, 27)
      ellipse(c, gold, f.x, y + 30, w / 2, 23)
      break
    case 'shelf':
      bookcase(c, x, y, w, h)
      break
    case 'chair':
      box(c, dark, x + 10, y, w - 20, h)
      box(c, '#ae4147', x + 14, y + 4, w - 28, h - 14)
      box(c, '#f67d55', x, y + 53, w, 22)
      break
    case 'lamp':
      box(c, wood, f.x - 4, y + 15, 8, h - 15)
      ellipse(c, gold, f.x, y + 24, 26, 24)
      ellipse(c, dark, f.x, f.y - 5, 23, 5)
      break
    case 'rug':
      box(c, light, x, y, w, h)
      box(c, '#396554', x + 4, y + 4, w - 8, h - 8)
      diamond(c, gold, f.x, y + h / 2, 25)
  }
}
