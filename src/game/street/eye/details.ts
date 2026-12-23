import { accessory, type Context, type Player } from '../streetActors'
import type { TimeOfDay, TownActor } from '../../../../shared/street'
import { getPocketItem } from '../../../core/pocket'
import { getCupArt, type Extras } from '../../keepsakes'
import type { Face } from './visibility'
import { project, type Lens } from './projection'
import type { Model } from './layout'

const { sin, cos, PI } = Math
function ellipse(c: Context, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, 2 * PI)
  c.fill()
}
export function glow(c: Context, x: number, y: number, r: number, col = '#ffab3b95') {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, '#ffc55100')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// Keep the held object just above the bottom of the frame. Its bob follows
// the same step as the map avatar, including the frame that switches views.
export function heldCup(
  c: Context,
  v: Lens,
  me: TownActor,
  shape: Extras['cup'],
  player: Player,
): Face | undefined {
  const key = getPocketItem(me.equippedHandheld)?.spriteKey
  const custom = shape && getCupArt(shape)
  const art = custom || ((key === 'item_coffee_cup' || key === 'item_matcha_cup') && accessory(key))
  if (!art) return
  const scale = Math.min(v.height / 560, v.width / 475)
  const lift = player.lift ?? player.step % 2
  const x = v.width - scale * 124
  const y = v.height - scale * (89 + 3 * lift)
  c.save()
  c.imageSmoothingEnabled = false
  c.translate(x, y)
  c.scale(scale, scale)
  // A dark cuff supports the cup from below, keeping the glaze visible.
  c.fillStyle = '#392137'
  c.fillRect(28, 62, 72, 20)
  c.fillRect(39, 78, 65, 9)
  c.fillRect(51, 85, 78, 10)
  c.fillRect(61, 55, 29, 16)
  c.fillRect(94, 69, 22, 19)
  c.fillRect(112, 74, 18, 13)
  c.fillStyle = '#79413b'
  c.fillRect(32, 66, 58, 13)
  c.fillRect(43, 75, 46, 9)
  c.fillRect(54, 79, 36, 16)
  c.fillRect(64, 58, 23, 17)
  c.fillStyle = '#bf7954'
  c.fillRect(65, 58, 18, 5)
  c.fillRect(84, 62, 9, 7)
  c.fillStyle = '#325269'
  c.fillRect(85, 73, 27, 23)
  c.fillRect(110, 77, 20, 19)
  c.fillStyle = '#558489'
  c.fillRect(85, 73, 27, 5)
  c.fillRect(112, 77, 17, 5)
  c.fillStyle = '#edb55e'
  c.fillRect(85, 73, 4, 22)
  if (custom) c.drawImage(art, 0, 0, 96, 80)
  else c.drawImage(art, 0, -7, 96, 96)
  c.restore()
  return {
    depth: 0,
    left: x + 12 * scale,
    right: v.width,
    top: y + 20 * scale,
    bottom: v.height,
    start: 0,
    end: 1,
  }
}

// Local object coordinates, anchored at the center of the base.
export function detail(c: Context, m: Model, t: number, label: string) {
  switch (m.kind) {
    case 'sign': {
      c.fillStyle = '#533622'
      c.fillRect(-3, -65, 6, 65)
      c.fillStyle = '#89502f'
      c.fillRect(-2, -65, 3, 65)
      c.fillStyle = '#452837'
      c.fillRect(-45, -66, 90, 26)
      c.fillStyle = '#8d5132'
      c.fillRect(-43, -64, 86, 21)
      c.fillStyle = '#ffc880'
      c.fillRect(-43, -64, 86, 2)
      c.font = 'bold 13px system-ui,sans-serif'
      c.textAlign = 'center'
      c.fillStyle = '#fff6cf'
      c.fillText(label, 0, -48, 79)
      c.font = 'bold 17px system-ui'
      c.fillText('◆', 0, -72 + 2 * sin(t * 3))
      break
    }
    case 'fountain':
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          f = (t * 1.6 + i * 0.38) % 1
        const x = cos(a) * (17 + 10 * f),
          y = -45 + sin(a) * 3 + 23 * f * f
        ellipse(c, x, y, 0.66, 1 + f * 2, '#d6faffc6')
        ellipse(c, cos(a) * (28 + 3 * f), -20 + sin(a) * 6, 2 * f, 0.45, '#f0ffffdc')
      }
      break
    case 'mat':
      c.fillStyle = '#805637'
      c.fillRect(-59, -8, 118, 8)
      c.fillStyle = label === 'picnic' ? '#bb5033' : '#31858a'
      c.fillRect(-57, -11, 114, 5)
      for (let j = -54; j <= 54; j += 9) ((c.fillStyle = '#ffecbf'), c.fillRect(j, -10, 4, 3))
      if (label === 'picnic') {
        c.strokeStyle = '#7a3e21'
        c.lineWidth = 3
        c.beginPath()
        c.arc(-16, -24, 11, PI, 2 * PI)
        c.stroke()
        c.fillStyle = '#bc773d'
        c.fillRect(-32, -24, 32, 14)
        c.fillStyle = '#663419'
        c.fillRect(-34, -25, 36, 4)
      } else for (let j = -1; j < 2; j++) ellipse(c, 29 * j, -13, 12, 5, '#48637c')
      break
    case 'fire':
      for (let i = 0; i < 9; i++)
        ellipse(c, 23 * cos(i * 2.4), -6 + 5 * sin(i * 2.4), 9, 5, i % 2 ? '#766761' : '#a39179')
      glow(c, 0, -28, 76)
      for (let i = 0; i < 21; i++) {
        const u = (t * 1.12 + i * 0.71) % 1
        ellipse(
          c,
          sin(i * 3.41 + u * 4) * (15 - 12 * u),
          -12 - u * 38,
          6 - 5 * u,
          13 - 10 * u,
          i % 3 === 0 ? '#fff083' : '#fa7115c7',
        )
      }
      break
    case 'falls':
      for (let i = 0; i < 43; i++) {
        const u = (t * 0.89 + i * 0.61) % 1
        const x = m.w * (0.044 + sin(i * 741) * 0.056 + u * 0.025)
        c.fillStyle = '#e2fbff9a'
        c.fillRect(x, -m.h * (0.84 - 0.68 * u * u), 1.4, 4 + u * 6)
        ellipse(c, x, -m.h * 0.117 - 4 * sin(i + t * 4), 3.3, 2.2, '#e7ffffcf')
      }
      break
  }
}

// Project each flag at its own depth on the arch. An affine stretch between
// the two ends makes the entire string swell when one post nears the lens.
export function bunting(
  c: Context,
  v: Lens,
  t: number,
  x: number,
  y: number,
  queue: (depth: number, paint: () => void) => void,
) {
  const rope = (u: number) => 93 - 9 * (1 - (u / 50) ** 2)
  const at = (u: number, z = rope(u)) => project(v, { x: x + u, y }, z, true)
  const colors = ['#508ba1', '#e09541', '#f7e2b2', '#ce5240', '#ebbc59', '#447991']
  for (let i = 0; i < colors.length; i++) {
    const u = i * 16 - 48
    const a = at(u),
      b = at(u + 14)
    if (!a || !b || Math.max(a.x, b.x) < -v.f * 0.1 || Math.min(a.x, b.x) > v.width + v.f * 0.1) continue
    const sway = sin(2.8 * t - i * 0.61) * 2.7 + sin(t * 1.35) * 2
    const tip = at(u + 7 + sway, rope(u + 7) - 10 + Math.abs(sway) * 0.57)
    if (!tip) continue
    const start = at(i === 0 ? -51 : u - 1) ?? a
    const end = at(i === colors.length - 1 ? 51 : u + 15) ?? b
    const scale = (a.scale + b.scale) / 2
    queue((a.depth + b.depth) / 2 - 0.5, () => {
      c.save()
      c.strokeStyle = '#634024'
      c.lineJoin = c.lineCap = 'round'
      c.lineWidth = 0.94 * scale
      c.beginPath()
      c.moveTo(start.x, start.y)
      c.lineTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.lineTo(end.x, end.y)
      c.stroke()
      c.fillStyle = colors[i]
      c.lineWidth = 0.54 * scale
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.lineTo(tip.x, tip.y)
      c.closePath()
      c.fill()
      c.stroke()
      c.restore()
    })
  }
}

export function stars(c: Context, v: Lens, t: number) {
  for (let i = 0; i < 115; i++) {
    const bearing = i * 2.4 - v.yaw
    if (cos(bearing) <= 0) continue
    const x = v.width * 0.5 + Math.tan(bearing) * v.f,
      y = ((i * 1753) % 1000) * 0.00055 * v.horizon
    if (x > 0 && x < v.width) ellipse(c, x, y, 1.3 + sin(i + t * 2) * 0.5, 1.3, '#fff7c9')
  }
}

type Light = { night: number; sunset: number }

// Interpolate only lighting. Moving people, the camera and depth picks
// continue to use this frame's pose while the sky and lamps change.
export function eyeLighting() {
  let last: TimeOfDay | undefined,
    start = 0
  let current: Light = { night: 0, sunset: 0 }
  let from = current
  return (phase: TimeOfDay, t: number): Light => {
    const target = { night: Number(phase === 'night'), sunset: Number(phase === 'sunset') }
    if (phase !== last) {
      start = last && t ? t : t - 1
      from = current
      last = phase
    }
    if (!t || t < start || t >= start + 0.75) current = target
    else {
      const p = (t - start) / 0.75,
        mix = p * p * (3 - 2 * p)
      current = {
        night: from.night + (target.night - from.night) * mix,
        sunset: from.sunset + (target.sunset - from.sunset) * mix,
      }
    }
    return current
  }
}

export function grade(c: Context, v: Lens, { night, sunset }: Light) {
  if (!night && !sunset) return
  const { width: w, height: h } = v
  const blend = (dusk: number, midnight: number) => {
    const channel = (shift: number) =>
      Math.round(
        255 * (1 - sunset - night) + ((dusk >> shift) & 255) * sunset + ((midnight >> shift) & 255) * night,
      )
    return 'rgb(' + channel(16) + ',' + channel(8) + ',' + channel(0) + ')'
  }
  c.save()
  c.globalCompositeOperation = 'multiply'
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, blend(0xf28a8e, 0x242064))
  g.addColorStop(0.5, blend(0xffcc86, 0x7274b6))
  g.addColorStop(1, blend(0xda9896, 0x6467a0))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'source-over'
  if (night) {
    c.globalAlpha = night
    c.fillStyle = '#17184650'
    c.fillRect(0, 0, w, h)
  }
  if (sunset) {
    c.globalAlpha = sunset
    c.fillStyle = '#ed792422'
    c.fillRect(0, 0, w, h)
  }
  c.restore()
}
