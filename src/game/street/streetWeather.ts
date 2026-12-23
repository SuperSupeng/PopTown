import type { Zone } from '../../packs/districts'
import { propByKey } from '../../packs/sceneProps'
import { sites } from '../../packs/siteLayout'
import type { TimeOfDay } from '../../../shared/street'
import type { Climate, Season } from './climate'
import { liteDistrict } from './streetDetail'
import type { Context } from './streetActors'

const tau = 2 * Math.PI
const { sin, cos } = Math
const breeze = (t: number, x: number) => sin(t * 1.45 - x * 0.011) * 0.65 + sin(t * 0.69 + x * 0.017) * 0.35

function oval(c: Context, x: number, y: number, w: number, h: number, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, angle, 0, tau)
  c.fill()
}
function light(c: Context, x: number, y: number, r: number, color: string) {
  const pool = c.createRadialGradient(x, y, 0, x, y, r)
  pool.addColorStop(0, color)
  pool.addColorStop(1, '#ffca6200')
  c.fillStyle = pool
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// Follow the banks. Small groups of highlights travel with the current and
// dip below the surface independently. Water never spills across a footpath.
// prettier-ignore
const ripples = {
  bay:[[270,903,772,33],[14,883,215,35],[1077,872,118,51],[1390,898,136,32],[659,125,93,14],[1060,118,54,12],[1412,781,90,24]],
  commons:[[676,39,61,31],[932,45,96,36],[1535,145,51,27],[1592,289,41,82],[466,916,224,24],[957,915,355,21]],
  valley:[[77,711,219,80],[219,801,143,42],[355,865,229,43],[1004,834,198,69],[1200,805,101,43],[134,184,164,33],[1040,228,86,14]]
}
function current(c: Context, area: Zone, t: number) {
  for (const [x, y, w, h] of ripples[area]) {
    c.fillStyle = '#fffce2'
    for (let i = 1; i <= 14; i++) {
      const u = (i * 0.618 + (t * 14) / w) % 1
      const f = sin(t * 2.9 + i * 4 + x) ** 4
      c.globalAlpha = sin(u * Math.PI) * (0.1 + 0.72 * f)
      const px = x + u * w,
        py = y + ((i * 0.414) % 1) * h + sin(t * 2 + i) * 1.7
      c.fillRect(px, py, 2 + f * 9, 1.3)
      if (f > 0.72) c.fillRect(px + 2, py - 2, 1, 5)
    }
  }
  c.globalAlpha = 1
}
function cascade(c: Context, t: number, x: number, y: number, w: number, h: number) {
  c.fillStyle = '#d2fafb'
  for (let i = 0; i < w * 0.58; i++) {
    const f = (i * 0.78 + t * (1.2 + 28 / h)) % 1
    const u = x + ((i * 13.232) % w)
    c.globalAlpha = 0.6 * sin(Math.PI * f)
    c.fillRect(u, y + h * (0.36 * f + 0.64 * f * f), i % 3 === 0 ? 2 : 1, 2 + f * 7)
    c.globalAlpha = 0.52 * (1 - f)
    oval(c, u + f * ((i % 7) - 3) * 2, y + h + 1 - 14 * f * (1 - f), 1 + f * 2, 1.4)
  }
  c.globalAlpha = 1
}
function smoke(c: Context, t: number, x: number, y: number) {
  c.fillStyle = '#fff9e9'
  for (let i = 0; i < 18; i++) {
    const u = (t * 0.285 + i / 18) % 1
    const side = 12 * sin(4 * u + t * 0.8 + x) * u + breeze(t - u, x) * u * 17
    c.globalAlpha = 0.25 * (1 - u) ** 1.5
    oval(c, x + u * u * 45 + side, y - u * 91, 3 + u * 13, 5 + u * 8)
  }
  c.globalAlpha = 1
}
function fire(c: Context, t: number, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.globalCompositeOperation = 'screen'
  light(c, 0, -7, 32 + sin(t * 8) * 3, '#ff942479')
  for (let i = 0; i < 9; i++) {
    const f = (t * 1.35 + i * 0.49) % 1
    c.globalAlpha = 1 - f
    c.fillStyle = i % 2 ? '#ff7d18' : '#ffdd56'
    oval(
      c,
      6 * cos(i * 8) + 3 * f * sin(t * 6 + i),
      -3 - 16 * f,
      4 * (1 - f),
      6 * (1 - f),
      0.34 * sin(t * 8 + i),
    )
  }
  c.restore()
}

// The wheel turns about a fixed axle. Project two rims into an oblique
// plane and join them with paddles. Spray leaves the bottom of each paddle.
function mill(c: Context, t: number) {
  const { x, y } = propByKey.mill.stop
  c.save()
  c.translate(x - 17, y - 64)
  c.transform(0.64, -0.23, 0, 1, 0, 0)
  const angle = t * 0.51
  for (const z of [12, 0]) {
    c.save()
    c.translate(z, z * 0.35)
    if (z === 0) {
      c.fillStyle = '#3f2f20'
      oval(c, 0, 0, 53, 53)
      // Recessed wet timbers are stationary behind the rotating spokes.
      for (let n = -4; n <= 4; n++) {
        const h = Math.sqrt(47 ** 2 - (Math.abs(n) * 10 + 4) ** 2)
        c.fillStyle = n % 2 ? '#58402b' : '#503a29'
        c.fillRect(n * 10 - 4, -h, 8, 2 * h)
        c.fillStyle = '#756047'
        c.fillRect(n * 10 - 4, -h, 1, 2 * h)
      }
    }
    for (let i = 0; i < 16; i++) {
      c.save()
      c.rotate(angle + (i * tau) / 16)
      if (z === 0 && !(i % 2)) {
        c.fillStyle = '#814b27'
        c.fillRect(-4, -51, 8, 51)
        c.fillStyle = '#cd9653'
        c.fillRect(-4, -51, 2, 51)
      }
      c.fillStyle = sin(angle + (i * tau) / 16) > 0.4 ? '#6f4224' : '#a06938'
      c.fillRect(-9, -59, 18, 12)
      c.fillStyle = '#d5aa68'
      c.fillRect(-9, -59, 18, 2)
      c.restore()
    }
    c.lineWidth = 4
    c.strokeStyle = '#54311d'
    c.beginPath()
    c.arc(0, 0, 52, 0, tau)
    c.stroke()
    c.restore()
  }
  c.fillStyle = '#be8544'
  oval(c, 0, 0, 12, 12)
  c.fillStyle = '#3c2b26'
  oval(c, 0, 0, 6, 6)
  c.restore()
  c.fillStyle = '#ecffff'
  for (let i = 0; i < 21; i++) {
    const f = (i * 0.37 + t * 1.3) % 1
    c.globalAlpha = (1 - f) * 0.72
    c.fillRect(x - 25 - 23 * f + (i % 8) * 3, y - 6 - 16 * f + 31 * f * f + (i % 5), 2, 2)
  }
  c.globalAlpha = 1
}
function fountain(c: Context, t: number) {
  const origin = sites.fountain.stop
  c.fillStyle = '#efffff'
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      u = (t * 1.72 + i * 0.37) % 1
    const x = origin.x + 1 + cos(a) * (17 + u * 10),
      y = origin.y - 92 + sin(a) * 5 + 31 * u * u
    c.globalAlpha = 0.3 + 0.5 * sin(u * Math.PI)
    c.fillRect(x, y, 1.5, 2 + 5 * u)
    c.globalAlpha = (1 - u) * 0.8
    oval(c, origin.x + 1 + cos(a) * (26 + u * 5), origin.y - 60 + sin(a) * 6 - 17 * u * (1 - u), 1.6, 1.2)
  }
  c.globalAlpha = 1
}

// prettier-ignore
const trees: Record<Zone, [x: number, y: number, radius: number, cherry?: boolean][]> = {
  bay:[[propByKey.cherry.stop.x - 1,propByKey.cherry.stop.y - 132,121,true],[130,65,102],[951,93,84],[1156,25,77],[592,92,57],[1485,140,73]],
  commons:[[propByKey.oak.stop.x - 18,propByKey.oak.stop.y - 152,166],[83,107,85],[673,89,80],[1519,76,68],[82,606,65]],
  valley:[[180,78,125],[502,76,77],[1241,71,109],[1490,114,61],[394,670,75]]
}
// Small independent sprays of leaves on flexible twigs. Their moving shade
// reaches beyond the canopy, especially across the paving in the afternoon.
const leaves = {
  spring: ['#668c3c', '#c5cf5c'],
  summer: ['#3f994d', '#90cc47'],
  autumn: ['#ce612b', '#ffd053'],
  winter: ['#a8c7d5', '#f4feff'],
}

function canopy(c: Context, area: Zone, t: number, night: boolean, season: Season) {
  for (const [x, y, r, cherry] of trees[area]) {
    const wind = breeze(t, x)
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4,
        len = (0.23 + 0.69 * (i / 34) ** 0.5) * r
      const dx = len * cos(a),
        dy = len * 0.46 * sin(a)
      const group = wind * 3 + sin(t * 2.5 + i) * 1.6
      c.globalAlpha = night ? 0.18 : 0.52
      c.fillStyle = cherry && season === 'spring' ? (i % 2 ? '#ffbfd1' : '#fff1ed') : leaves[season][i % 2]
      oval(c, x + dx + group, y + dy + group * 0.44, 3.2, 1.6, a + wind * 0.6)
      if (night) continue
      c.globalAlpha = 0.04 + 0.046 * (0.5 + 0.5 * sin(t * 2 + i))
      c.fillStyle = '#2d302e'
      oval(
        c,
        x + dx * 1.2 - r * 0.51 + group * 2,
        y + dy * 1.18 + r * 1.18 + group,
        8 + (i % 6),
        4 + (i % 4),
        a * 0.12,
      )
    }
    c.globalAlpha = 1
  }
}
export function weather(c: Context, area: Zone, t: number, phase: TimeOfDay, climate?: Climate) {
  if (!t) return
  c.save()
  current(c, area, t)
  if (area === 'bay') {
    cascade(c, t, 687, 59, 44, 29)
    cascade(c, t, 1069, 59, 24, 25)
    fountain(c, t)
    const { clay, camp, coffee, lighthouse } = sites
    fire(c, t, clay.stop.x + 40, clay.stop.y - 68, 0.94)
    fire(c, t, camp.stop.x - 68, camp.stop.y - 4, 1.1)
    smoke(c, t, coffee.stop.x - 60, coffee.stop.y - 201)
    smoke(c, t, clay.stop.x + 41, clay.stop.y - 211)
    if (phase === 'night') {
      const a = sin(t * 0.85)
      c.globalAlpha = 0.13
      c.fillStyle = '#fffbc8'
      c.beginPath()
      const { x, y } = lighthouse.stop
      c.moveTo(x + 97, y + 5)
      c.lineTo(x + 69 + 440 * a, y + 216)
      c.lineTo(x + 133 + 440 * a, y + 235)
      c.fill()
    }
  } else if (area === 'valley') {
    for (const [x, y, w, h] of [
      [628, 92, 29, 88],
      [1031, 113, 21, 60],
      [1074, 145, 23, 70],
      [342, 785, 39, 44],
      [propByKey.mill.stop.x - 95, propByKey.mill.stop.y - 65, 35, 61],
    ])
      cascade(c, t, x, y, w, h)
    mill(c, t)
    smoke(c, t * 0.65, sites.zen.stop.x - 1, sites.zen.stop.y - 124)
    smoke(c, t * 0.56, 211, 192)
  } else {
    const { diner, library, office } = sites
    smoke(c, t, diner.stop.x - 192, diner.stop.y - 261)
    smoke(c, t * 0.65, library.stop.x - 59, library.stop.y - 295)
    const laundry = propByKey.laundry.stop
    const y = laundry.y - 87
    for (const [x, w, color] of [
      [laundry.x - 42, 14, '#364651'],
      [laundry.x - 13, 13, '#efe6ce'],
      [laundry.x + 20, 22, '#46526b'],
    ] as const) {
      const dy = breeze(t, x) * 2,
        dx = sin(t * 2.3 + x) * 4
      c.fillStyle = color
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + w, y)
      c.lineTo(x + w + dx, y + 35 + dy)
      c.quadraticCurveTo(x + w / 2, y + 41 - dy, x + dx, y + 35)
      c.fill()
    }
    light(c, office.stop.x + 93, office.stop.y - 171, 20 + sin(t * 3) * 2, '#ffda7982')
  }
  canopy(c, area, t, phase === 'night', climate?.season ?? 'spring')
  c.restore()
}

// Wave fronts travel along the bunting. Each pennant is fixed at both
// corners, with a lighter fold that opens as the tip lifts in the wind.
// prettier-ignore
const pennants = [
  [-58,-140,-42,-136,'#ecc385'],[-41,-135,-25,-132,'#8dc1ca'],
  [-24,-132,-6,-131,'#f2cb9c'],[-5,-131,12,-132,'#ecaa51'],
  [13,-132,30,-135,'#d56a50'],[31,-135,48,-140,'#b48da4']
] as const
function bunting(c: Context, t: number, night: boolean) {
  c.save()
  c.lineWidth = 1.1
  c.lineJoin = 'round'
  c.strokeStyle = '#573628'
  const origin = sites.gate.stop
  for (const [left, top, right, end, color] of pennants) {
    const x = origin.x + left,
      y = origin.y + top,
      r = origin.x + right,
      b = origin.y + end
    const gust = breeze(t, x) * 0.7 + 0.3 * sin(t * 4 - x * 0.05)
    const tip = (x + r) / 2 + gust * 2.7 + (y - b) * 0.7
    const bottom = (y + b) / 2 + 16 - Math.abs(gust) * 1.4
    c.globalAlpha = night ? 0.25 : 0.95
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(r, b)
    c.quadraticCurveTo(tip + 3, bottom - 6, tip, bottom)
    c.closePath()
    c.fill()
    c.stroke()
    c.globalAlpha = night ? 0.12 : 0.28
    c.fillStyle = '#fffbd8'
    c.beginPath()
    c.moveTo(x + 2, y + 2)
    c.lineTo(x + 7 + gust * 3, y + 3)
    c.lineTo(tip, bottom - 1)
    c.fill()
  }
  c.globalCompositeOperation = 'screen'
  for (const x of [origin.x - 107, origin.x + 100]) {
    c.globalAlpha = (night ? 0.72 : 0.32) + 0.14 * sin(t * 2.8 + x) + 0.08 * sin(t * 7 + x)
    light(c, x, origin.y - 120, night ? 46 : 19, '#ffc054ae')
  }
  c.restore()
}

// The same wind carries shade over both the terrain and the characters.
// The wrap occurs beyond the map, so a shadow never pops out at its edge.
function driftingShade(c: Context, t: number) {
  c.save()
  c.scale(1, 0.55)
  for (let i = 0; i < 6; i++) {
    const x = ((t * 32 + 1217 + i * 1371) % 2530) - 420,
      y = ((i * 735 + 1150) % 1770) + 56 * sin(t * 0.27 + i)
    const r = 282 + 51 * sin(i + t * 0.3)
    const shade = c.createRadialGradient(x, y, r * 0.12, x, y, r)
    shade.addColorStop(0, '#27295228')
    shade.addColorStop(0.62, '#28326114')
    shade.addColorStop(1, '#30397400')
    c.fillStyle = shade
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  c.restore()
}

// The birds alternate flapping and gliding on their way out of the bay.
function gulls(c: Context, t: number) {
  const u = ((t + 4) % 18) / 12
  if (u > 1) return
  for (let i = 0; i < 3; i++) {
    const x = 1810 - u * 2010 + i * 62
    const y = 826 - u * 358 + sin(10 * u + i * 0.6) * 33 + (i === 1 ? 39 : -12 * i)
    const wingBeat = sin(t * 9 - i * 1.8) * Math.max(0, sin(t * 1.86 + i)) ** 2
    c.fillStyle = '#3934564d'
    oval(c, x - 45, y + 93, 12, 3, -0.16)
    c.save()
    c.translate(x, y)
    c.rotate(0.32 + sin(t + i) * 0.12)
    c.fillStyle = '#e2dbca'
    c.strokeStyle = '#504c59'
    c.lineWidth = 0.85
    oval(c, 0, 0, 7, 2.5)
    c.stroke()
    for (const side of [-1, 1]) {
      c.fillStyle = side === -1 ? '#f6efdb' : '#c7ccd0'
      c.beginPath()
      c.moveTo(-4, 0)
      c.quadraticCurveTo(-5 - 4 * wingBeat, side * 9, 7 - 6 * wingBeat, side * (16 - 6 * Math.abs(wingBeat)))
      c.quadraticCurveTo(1, side * 7, 3, 0)
      c.fill()
      c.stroke()
    }
    c.fillStyle = '#473631'
    oval(c, -4, -1, 1, 1)
    c.fillRect(5, -1, 4, 2)
    c.fillStyle = '#ebad43'
    c.fillRect(-10, -1, 4, 1.6)
    c.restore()
  }
}

export function air(c: Context, area: Zone, t: number, phase: TimeOfDay, climate?: Climate) {
  const clear = !climate || climate.weather === 'clear'
  if (!t) {
    if (climate) atmosphere(c, climate, phase, 0, false)
    return
  }
  c.save()
  const night = phase === 'night'
  if (!night && clear) driftingShade(c, t)
  if (area === 'bay') {
    bunting(c, t, night)
    if (!night && clear) gulls(c, t)
  }
  const season = climate?.season ?? 'spring'
  if (clear && season !== 'winter')
    for (let i = 0; i < 32; i++) {
      const f = (i * 0.786 + t * (0.084 + 0.016 * (i % 4))) % 1
      const x = ((i * 539) % 1680) + sin(t + i) * 8 + f * 89
      const y = ((i * 199) % 830) + (night ? 10 * sin(2 * t + i) : f * 186)
      c.globalAlpha = 0.92 * sin(f * Math.PI)
      if (night) {
        light(c, x, y, 10, '#ffff8ea3')
        c.fillStyle = '#fff8bb'
        oval(c, x, y, 1.8, 1.8)
      } else {
        c.fillStyle = area === 'bay' && x < 530 && season === 'spring' ? '#ffc7d1' : leaves[season][i % 2]
        oval(c, x, y, 3.6, 1.7 + 0.8 * sin(t * 4 + i), sin(t * 2 + i))
      }
    }
  c.restore()
  if (climate) atmosphere(c, climate, phase, t, !clear && liteDistrict(area))
}

// The two cameras use the same screen-space weather. Draw in device pixels,
// independent of zoom and pan. At t=0 keep only the still ambient colour.
export function atmosphere(
  c: Context,
  climate: Climate,
  phase: TimeOfDay,
  t: number,
  lite: boolean,
  yaw = 0,
  sunset = Number(phase === 'sunset'),
) {
  const { weather } = climate
  if (weather === 'clear' && !sunset) return
  c.save()
  c.resetTransform()
  const { width: w, height: h } = c.canvas
  if (weather === 'clear') {
    c.globalAlpha = sunset
    const x = w * (0.28 + 0.32 * sin(yaw) + 0.05 * sin(t * 0.22))
    const sun = c.createLinearGradient(x, -h * 0.08, x + w * 0.12, h * 0.45)
    sun.addColorStop(0, '#ffbc6582')
    sun.addColorStop(1, '#ffb45100')
    c.fillStyle = sun
    c.fillRect(0, 0, w, h * 0.72)
  } else {
    const snow = weather === 'snow'
    c.fillStyle = snow
      ? phase === 'night'
        ? '#b8d5f018'
        : '#d7f3ff28'
      : phase === 'night'
        ? '#26396730'
        : '#304d803e'
    c.fillRect(0, 0, w, h)
    if (t) {
      const size = Math.max(0.72, Math.min(2.8, Math.sqrt((w * h) / 800000)))
      const count = Math.min(lite ? 66 : 194, Math.ceil((w * h) / (size * size * 3460)))
      const wind = cos(yaw)
      c.strokeStyle = '#cde9ff'
      c.fillStyle = '#f2fcff'
      // Batch by depth for two distinct speeds and only two stroke calls.
      for (let d = 1; d <= 2; d++) {
        c.globalAlpha = snow ? 0.34 + d * 0.23 : 0.12 + d * 0.13
        c.lineWidth = size * (0.6 + d * 0.38)
        c.beginPath()
        for (let i = d - 1; i < count; i += 2) {
          const drop = (i * 137.5 + t * (snow ? 33 : 410) * size * (1 + d * 0.35)) % (h + 30)
          const x = (i * 379.7 + drop * wind * 0.16 + (snow ? sin(t * 0.95 + i) * 15 * size : 0) + w * 2) % w
          const y = drop - 15
          if (snow) {
            const r = size * (d + 0.55)
            c.fillRect(x, y, r, r)
          } else {
            const len = size * (5 + 3 * d)
            c.moveTo(x, y)
            c.lineTo(x + len * wind * 0.16, y + len)
          }
        }
        if (!snow) c.stroke()
      }
    }
  }
  c.restore()
}
