import type { Context } from '../streetActors'
import type { TimeOfDay } from '../../../../shared/street'
import type { Lens } from './projection'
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
      for (let j = -54; j <= 54; j += 9) (c.fillStyle = '#ffecbf'), c.fillRect(j, -10, 4, 3)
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

export function bunting(c: Context, t: number) {
  const y = (x: number) => -86 + 9 * (1 - (x / 50) ** 2)
  c.strokeStyle = '#634024'
  c.lineWidth = 0.94
  c.beginPath()
  c.moveTo(-51, y(-51))
  c.quadraticCurveTo(0, -68, 51, y(51))
  c.stroke()
  const colors = ['#508ba1', '#e09541', '#f7e2b2', '#ce5240', '#ebbc59', '#447991']
  for (let i = 0; i < 6; i++) {
    const a = i * 16 - 48,
      b = a + 14
    const k = sin(2.8 * t - i * 0.61) * 2.7 + sin(t * 1.35) * 2
    c.fillStyle = colors[i]
    c.lineWidth = 0.54
    c.beginPath()
    c.moveTo(a, y(a))
    c.lineTo(b, y(b))
    c.lineTo(a + 7 + k, y(a + 7) + 10 - Math.abs(k) * 0.57)
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = '#fff2b873'
    c.fillRect(a + 1, y(a) + 0.6, 4, 1.5)
  }
}

export function grade(c: Context, v: Lens, phase: TimeOfDay, t: number) {
  const { width: w, height: h } = v
  if (phase !== 'day') {
    c.save()
    c.globalCompositeOperation = 'multiply'
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, phase === 'night' ? '#242064' : '#f28a8e')
    g.addColorStop(0.5, phase === 'night' ? '#7274b6' : '#ffcc86')
    g.addColorStop(1, phase === 'night' ? '#6467a0' : '#da9896')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.restore()
    c.fillStyle = phase === 'night' ? '#17184650' : '#ed792422'
    c.fillRect(0, 0, w, h)
    if (phase === 'night')
      for (let i = 0; i < 115; i++) {
        const x = (i * 3571 - v.yaw * v.f) % (w * 2),
          y = ((i * 1753) % 1000) * 0.00055 * v.horizon
        if (x > 0 && x < w) ellipse(c, x, y, 1.3 + sin(i + t * 2) * 0.5, 1.3, '#fff7c9cc')
      }
  }
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.5)
  g.addColorStop(0.53, '#53271a00')
  g.addColorStop(1, '#431b273f')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
