import type { TownActor } from '../../../../shared/street'
import { cast } from '../../townArt'
import { drawPlayer, glimmer, type Context } from '../streetActors'
import { ellipse, fixture, glow, ready } from './art'
import type { Equipment, Station } from './rooms'
import {
  suits,
  visitingDesk,
  beadColors,
  breathing,
  glazes,
  signals,
  strikeWindow,
  type RoomMotion,
  type RoomDay,
} from './session'

const cuts: Record<Exclude<Equipment, 'sofa' | 'books' | 'mat' | 'tray' | 'cushion'>, number[]> = {
  desk: [12, 41, 284, 253],
  board: [344, 12, 254, 285],
  espresso: [648, 19, 267, 280],
  deck: [971, 18, 262, 279],
  camera: [70, 324, 176, 291],
  wheel: [326, 337, 289, 276],
  pegboard: [634, 323, 295, 291],
  teapot: [950, 339, 293, 255],
  cabinet: [36, 635, 230, 295],
  press: [325, 636, 284, 290],
  piano: [639, 642, 286, 279],
  book: [960, 638, 269, 286],
  cart: [5, 951, 296, 298],
  cards: [330, 982, 280, 248],
  bell: [642, 964, 274, 266],
  bag: [1007, 948, 185, 298],
}
const ink = '#432131',
  gold = '#ffdf91'
const box = (c: Context, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function ring(c: Context, x: number, y: number, r: number, h: number, color: string, size = 2) {
  c.beginPath()
  c.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
  c.strokeStyle = color
  c.lineWidth = size
  c.stroke()
}
function puff(c: Context, x: number, y: number, t: number) {
  for (let i = 0; i < 3; i++) {
    const a = (t * 0.74 + i / 3) % 1
    const px = x + Math.sin(a * 6) * 5 + i * 3
    box(c, '#fff5d9bc', px, y - a * 27, 3, 6)
    box(c, '#fff5d975', px + 2, y - a * 27 - 4, 3, 5)
  }
}
function arm(c: Context, x: number, y: number, u: number, v: number, color = '#ffce9f') {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.lineCap = 'round'
  c.strokeStyle = ink
  c.lineWidth = 9
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = 5
  c.stroke()
}
// Work with a bent elbow. The wrist never extends farther than two forearm
// lengths from the shoulder, even with the largest instrument.
function reach(c: Context, x: number, y: number, u: number, v: number, side: number) {
  const d = Math.max(1, Math.hypot(u - x, v - y)),
    r = Math.min(1, 25 / d)
  const wx = x + (u - x) * r,
    wy = y + (v - y) * r
  const bend = Math.sqrt(Math.max(0, 13 * 13 - ((d * r) / 2) ** 2))
  const ex = (x + wx) / 2 + side * bend * 0.85,
    ey = (y + wy) / 2 + bend * 0.6
  arm(c, x, y, ex, ey, '#ad7658')
  arm(c, ex, ey, wx, wy)
  ellipse(c, ink, wx, wy, 5, 5)
  ellipse(c, '#ffdaab', wx, wy, 4, 4)
}
function person(
  c: Context,
  me: TownActor,
  x: number,
  y: number,
  t: number,
  pose?: 'read' | 'drink' | 'sit',
  facing: TownActor['facing'] = 'down',
  reaching?: 'left' | 'right' | 'stool',
) {
  c.save()
  c.translate(Math.round(x), Math.round(y))
  if (reaching) {
    // Keep the head, jacket and shoes, replacing the lowered sleeves.
    const left = reaching === 'right' ? -58 : -10
    const right = reaching === 'left' ? 58 : 10
    c.beginPath()
    c.rect(-58, -120, 116, 81)
    c.rect(left, -39, right - left, 23)
    if (reaching !== 'stool') c.rect(-58, -16, 116, 38)
    c.clip()
  }
  c.scale(0.78, 0.78)
  c.imageSmoothingEnabled = false
  drawPlayer(
    c,
    { cast },
    { x: 0, y: 0, step: 0, idleTime: t, pose, facing },
    { ...me, equippedHandheld: undefined },
  )
  c.restore()
}
function cushion(c: Context, x: number, y: number, r: number, color: string) {
  ellipse(c, ink, x, y, r, 20)
  ellipse(c, color, x, y - 3, r - 3, 19)
  ring(c, x, y - 5, r - 6, 16, gold, 2)
  ellipse(c, '#ffffff1f', x, y - 7, r - 8, 14)
  ring(c, x, y - 8, r - 16, 10, '#521b384d')
  for (let i = -3; i <= 3; i++) box(c, gold, x + i * 10 - 2, y + 14 - i * i * 0.52, 4, 3)
}
function tiles(c: Context, grid: number[], x: number, y: number, step: number) {
  box(c, ink, x - 5, y - 5, 5 * step + 10, 5 * step + 10)
  box(c, gold, x - 3, y - 3, 5 * step + 6, 5 * step + 6)
  grid.forEach((v, i) => {
    const u = x + (i % 5) * step,
      b = y + Math.floor(i / 5) * step
    box(c, beadColors[v], u, b, step - 1, step - 1)
    box(c, '#51273949', u + step / 2 - 1, b + step / 2 - 1, 2, 2)
  })
}

export function roomLight(c: Context, site: string, play: RoomMotion, t: number, reduced: boolean) {
  if (site === 'zen' || site === 'tea') {
    const s = play.station
    if (s?.act === 'breathe') {
      const a = reduced ? 0 : breathing(play.seconds).lift
      glow(c, s.x, s.y - 56, 106 + 44 * a, 0.41)
      for (let i = 0; i < 3; i++) {
        const r = 68 + 35 * a + i * 22
        ring(c, s.x, s.y - 19, r, r * 0.51, ['#fff8bbd9', '#f3f2b998', '#fff2ba54'][i], 3)
      }
    }
    for (let i = 0; i < 27; i++) {
      const x = 50 + ((i * 119 + Math.sin(t * 0.6 + i) * 14) % 709),
        y = 235 + ((i * 61 + t * 6) % 300)
      box(c, site === 'tea' ? '#ffc7b6' : '#ffe9a7', x, y, 6, 3)
      box(c, '#fffcc8af', x + 3, y - 2, 3, 3)
    }
  }
  if (site === 'stage' || site === 'photo') {
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(408 + side * 268, 25)
      c.lineTo(408 + side * 177, 377)
      c.lineTo(408 - side * 70, 377)
      c.closePath()
      c.fillStyle = side === 1 ? '#fff8a62e' : '#ffd6ed26'
      c.fill()
    }
  }
  if (site === 'beads' && play.pinned.length) tiles(c, play.pinned, 354, 64, 14)
}

function typing(c: Context, me: TownActor, s: Station, t: number, keys: boolean, note: number) {
  const x = s.x + (keys ? 0 : -12),
    y = s.y
  const beat = keys && note === 3.5 ? 0 : Math.sin(t * 14)
  const knee = y + (keys ? -29 : -9)
  const handY = knee - (keys ? 50 : 53)
  if (!keys) {
    box(c, ink, x - 37, handY - 9, 77, 18)
    box(c, '#b79582', x - 34, handY - 7, 68, 13)
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 2; j++) box(c, '#655769', x - 31 + i * 5, handY - 5 + j * 5, 4, 4)
  }
  // The player looks away from the viewer. Hide the boots behind the stool,
  // keep elbows outside the jacket and alternate hand contact on the keys.
  ellipse(c, '#321d338e', x, keys ? y : knee + 12, 38, 9)
  for (const side of [-1, 1]) box(c, ink, x + side * 20 - 3, knee - 7, 7, keys ? 37 : 26)
  c.save()
  c.beginPath()
  c.rect(x - 55, knee - 127, 110, 89)
  c.rect(x - 11, knee - 38, 22, 32)
  c.clip()
  person(c, me, x, knee + 2, t, undefined, 'up')
  c.restore()
  // The selected finger follows the key. The opposite hand rests at
  // the keyboard until its next note.
  for (const side of [-1, 1]) {
    const pressed = keys && Math.sign(note - 3.5) === side
    const hand = x + (pressed ? (note - 3.5) * 9 : side * 22 + beat * 2)
    if (pressed) box(c, '#ffde62', hand - 4, handY - 9, 9, 11)
    reach(c, x + side * 9, knee - 35, hand, handY + (pressed ? -3 : beat * side * 3), side)
    arm(
      c,
      x + side * 9,
      knee - 35,
      x + side * 15,
      knee - 32,
      me.avatar === 'hacker_lime' ? '#dcad29' : '#906757',
    )
  }
  ellipse(c, ink, x, knee - 6, 33, 11)
  ellipse(c, keys ? '#782846' : '#42665f', x, knee - 9, 31, 9)
  if (!keys) {
    box(c, ink, x - 28, knee - 28, 56, 23)
    box(c, '#50817c', x - 25, knee - 25, 50, 17)
    box(c, '#8cb5a1', x - 24, knee - 25, 47, 3)
    for (let j = 0; j < 3; j++) box(c, '#365a5b', x - 14 + j * 12, knee - 21, 5, 10)
  }
}

function meditation(c: Context, me: TownActor, s: Station, play: RoomMotion, reduced: boolean) {
  const x = s.x,
    y = s.y - 15
  const breath = breathing(play.seconds)
  const lift = reduced ? 0 : Math.round(breath.lift * 5)
  c.save()
  c.beginPath()
  c.rect(x - 64, y - 118, 128, 101)
  c.clip()
  person(c, me, x, y + 3 - lift, 0, 'sit')
  c.restore()
  // Crossed shins rest on the cushion. Only the chest and shoulders rise.
  for (const side of [-1, 1]) {
    ellipse(c, ink, x + side * 12, y - 10, 17, 11)
    ellipse(c, '#615071', x + side * 12, y - 11, 15, 9)
  }
  arm(c, x - 22, y - 12, x + 8, y - 5, '#a27d8a')
  arm(c, x + 22, y - 12, x - 8, y - 5, '#84647b')
  for (const side of [-1, 1]) {
    arm(c, x + side * 14, y - 24 - lift, x + side * 13, y - 17)
    arm(c, x + side * 13, y - 17, x + side * 4, y - 16)
    if (me.avatar === 'hacker_lime') {
      const u = x + side * 6
      box(c, '#ffcea0', u - 3, y - 54 - lift, 6, 7)
      box(c, ink, u - 2, y - 51 - lift, 4, 2)
    }
  }
  for (let j = 0; j < (breath.done ? 4 : breath.round - 1); j++) glimmer(c, x - 24 + j * 16, y - 104, 4)
}

function clay(c: Context, s: Station, play: Pick<RoomMotion, 'clay' | 'glaze'>, t: number) {
  const x = s.x - 1,
    y = s.y - 88
  ellipse(c, '#69554e', x, y, 50, 12)
  ring(c, x, y, 46, 9, '#e4dac1')
  const neck = 10 + play.clay * 0.25
  for (let i = 0; i < 59; i++) {
    const f = i / 58,
      w = neck * (1 - f) + 13 * f + Math.sin(f * Math.PI) * 15
    box(c, ink, x - w - 2, y - 58 + i, 2 * w + 4, 3)
    box(c, glazes[play.glaze], x - w, y - 58 + i, 2 * w, 2)
    box(c, '#50204466', x + w - 7, y - 58 + i, 7, 2)
    box(c, '#fff4bb8a', x - w * 0.55 + Math.sin(t * 6 + i * 0.04) * 3, y - 58 + i, 5, 2)
  }
  ellipse(c, ink, x, y - 58, neck + 2, 7)
  ellipse(c, glazes[play.glaze], x, y - 58, neck, 6)
  ellipse(c, '#432431', x, y - 58, neck - 4, 3)
}

function equipment(
  c: Context,
  s: Station,
  atlas: HTMLImageElement,
  sheet: HTMLImageElement,
  play: RoomMotion,
  t: number,
  reduced: boolean,
) {
  const { art, x, y, width: w, height: h } = s
  const active = play.station === s
  if (art === 'cushion') return cushion(c, x, y - 19, 51, '#963d58')
  if (art === 'mat') {
    box(c, ink, x - w / 2, y - h, w, h)
    box(c, '#307b73', x - w / 2 + 3, y - h + 3, w - 6, h - 6)
    for (let i = 0; i < 18; i++) box(c, '#408880', x - w / 2 + 6, y - h + 6 + i * 5, w - 12, 2)
    for (const side of [-1, 1]) {
      const u = x + side * 37
      ellipse(c, ink, u, y - 55, 11, 19)
      ellipse(c, '#fbd994', u, y - 55, 8, 16)
      ellipse(c, '#fbd994', u - side * 5, y - 30, 7, 6)
    }
    return
  }
  if (art === 'sofa' || art === 'books' || art === 'tray') {
    const kind = art === 'sofa' ? 'chair' : art === 'books' ? 'shelf' : 'table'
    if (art === 'books' && play.fired) {
      box(c, ink, x - 54, y - 68, 108, 68)
      box(c, '#874338', x - 50, y - 64, 100, 61)
      box(c, gold, x - 52, y - 62, 104, 5)
      box(c, '#4b4057', x - 41, y - 49, 82, 40)
      glimmer(c, x, y - 30, 8)
      c.save()
      c.translate(0, 25)
      clay(c, s, play.fired, 0)
      c.restore()
    } else if (art === 'tray' && s.act === 'eat') {
      for (const i of [-1, 1]) box(c, ink, x + i * 50 - 4, y - 43, 8, 42)
      ellipse(c, ink, x, y - 48, w / 2, 32)
      ellipse(c, '#c7703b', x, y - 52, w / 2 - 3, 29)
      ring(c, x, y - 53, w / 2 - 8, 24, gold)
      ellipse(c, ink, x, y - 62, 34, 22)
      ellipse(c, '#fff3d3', x, y - 64, 32, 21)
      ellipse(c, '#da8252', x, y - 67, 29, 15)
      const n = active ? play.bites : 0
      for (let i = n; i < 3; i++) ring(c, x - 10 + i * 10, y - 68, 10, 6, '#ffe085', 4)
      if (n < 3) puff(c, x - 7, y - 77, t)
    } else fixture(c, { ...s, kind, slot: 0 }, sheet)
    return
  }
  if (!ready(atlas)) {
    fixture(c, { ...s, kind: 'table', slot: 0 }, sheet)
    return
  }
  const [a, b, u, v] = cuts[art],
    scale = atlas.naturalWidth / 1254
  const pic = (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ) => c.drawImage(atlas, sx * scale, sy * scale, sw * scale, sh * scale, dx, dy, dw, dh)
  const left = x - w / 2,
    top = y - h
  if (art === 'bag' && active && !reduced) {
    const recoil = play.beat === 1 ? Math.max(0, play.since - 0.13) : 0
    const contact = play.beat === 1 ? Math.min(1, Math.abs(play.since - 0.14) * 5) : 1
    const swing =
      contact * Math.sin(Math.PI * strikeWindow(play.seconds).turn) ** 2 * 0.21 +
      Math.sin(11 * recoil) * Math.exp(-4 * recoil) * 0.16
    // Draw the post and base separately. Only the bag pivots from the chain.
    pic(a + 105, b, 80, v, left + (105 * w) / u, top, (80 * w) / u, h)
    pic(a, b + 221, 105, v - 221, left, top + (221 * h) / v, (105 * w) / u, ((v - 221) * h) / v)
    pic(a + 45, b, 60, 26, left + (45 * w) / u, top, (60 * w) / u, (26 * h) / v)
    c.save()
    c.translate(x - 24, top + 20)
    c.rotate(-swing)
    pic(a, b + 24, 105, 194, left - x + 24, -20 + (24 * h) / v, (105 * w) / u, (194 * h) / v)
    c.restore()
  } else pic(a, b, u, v, left, top, w, h)
  if (art === 'espresso' || art === 'teapot' || art === 'cart') puff(c, x - 13, y - h * 0.6, t)
  if (art === 'wheel' && active) clay(c, s, play, t)
  if (art === 'pegboard' && active) tiles(c, play.beads, x - 25, y - 116, 10)
  if (art === 'cabinet' && active && play.since < 0.44 && play.beat >= 0) {
    box(c, signals[play.beat], x - 35, y - 149, 70, 47)
    for (let i = 0; i <= play.beat; i++) box(c, ink, x - 5 + i * 12 - play.beat * 6, y - 135, 9, 21)
  }
  if (art === 'board' && s.act === 'plan') {
    for (let i = 0; i < play.checks; i++) glimmer(c, x - 22 + i * 22, y - 51, 6)
  }
  if (art === 'deck' && active && play.playing) {
    ellipse(c, '#ffe7b9', x + 31 * Math.cos(5 * t), y - 106 + 10 * Math.sin(5 * t), 4, 2)
  }
  if (art === 'press' && active && play.beat > 0) {
    const len = 10 + play.beat * 13
    box(c, '#fff0cb', x - 34, y - 73, 62, len)
    for (let i = 6; i < len - 5; i += 6) box(c, '#674341', x - 29, y - 73 + i, 50, 2)
  }
}

export function station(
  c: Context,
  s: Station,
  atlas: HTMLImageElement,
  sheet: HTMLImageElement,
  play: RoomMotion,
  day: RoomDay | undefined,
  me: TownActor,
  t: number,
  reduced: boolean,
  crossing: boolean,
) {
  const { x, y, act } = s,
    active = s === play.station && !crossing,
    peer = act === 'work' ? day?.occupied[s.index] : undefined
  const animate = reduced ? 0 : t
  c.save()
  c.imageSmoothingEnabled = true
  if (active && act !== 'breathe') glow(c, x, y - s.height / 2, 142, 0.38)
  equipment(c, s, atlas, sheet, play, t, reduced)
  if (act === 'work') {
    const mine = day?.end && day.seat === s.index
    const visiting = visitingDesk(s, day)
    if (mine || peer || (active && !visiting)) {
      glow(c, x + 7, y - 93, 65, 0.55)
      for (let j = 0; j < 3; j++)
        box(c, '#b1fff1', x - 8, y - 101 + j * 6, 12 + Math.floor((animate * 19 + j * 9) % 23), 2)
    }
    if (ready(cast)) {
      if (peer || (active && !visiting))
        typing(c, peer ? { ...me, avatar: peer.avatar, equippedHat: undefined } : me, s, t, false, 0)
      if (active && visiting) person(c, me, x + 50, y + 17, t, undefined, 'left')
    }
    const name = peer ? Array.from(peer.name).slice(0, 7).join('') : String(s.index + 1)
    const w = Math.max(27, name.length * 15 + 14)
    box(c, ink, x - w / 2, y - s.height - 18, w, 24)
    box(c, peer || mine ? '#28655b' : '#754037', x - w / 2 + 2, y - s.height - 16, w - 4, 20)
    c.textAlign = 'center'
    c.font = 'bold 16px sans-serif'
    c.fillStyle = gold
    c.fillText(name, x, y - s.height, w - 6)
  } else if (active && ready(cast)) {
    const since = play.since
    const hit = reduced || since >= 0.36 ? 0 : Math.sin((Math.PI * since) / 0.36) ** 2
    switch (act) {
      case 'read':
        person(c, me, x, y - 10, hit > 0.05 ? 3 : t, 'read')
        break
      case 'breathe':
        meditation(c, me, s, play, reduced)
        break
      case 'keys':
        typing(c, me, s, t, true, since < 0.26 ? play.beat : 3.5)
        break
      case 'listen': {
        const sway = play.playing ? Math.sin(t * 6) : 0
        person(c, me, x + 74 + 4 * sway, y + 13 - Math.abs(sway) * 4, t)
        break
      }
      case 'pose':
        person(
          c,
          me,
          x,
          y + 96,
          t,
          play.beat === 2 ? 'read' : undefined,
          'down',
          play.beat === 1 ? 'right' : undefined,
        )
        if (play.beat === 1) reach(c, x + 13, y + 62, x + 25 + 6 * Math.sin(t * 9), y + 42, 1)
        break
      case 'box': {
        const punch = reduced || since >= 0.28 ? 0 : Math.sin((Math.PI * since) / 0.28) ** 2
        const u = x - 90 + punch * (play.beat === 1 ? 9 : 2)
        c.save()
        c.translate(0, -46)
        person(c, me, u, y - 6, t, undefined, 'right', 'right')
        for (const i of [1, -1]) {
          const stretch = (play.beat === 1 ? 1 : -1) === i ? punch : 0
          reach(c, u + 9, y - 39, u + 20 + 14 * stretch, y - 48 + i * 7 - stretch * 5, 1)
          ellipse(c, '#a5283d', u + 22 + 14 * stretch, y - 48 + i * 7 - stretch * 5, 9, 9)
        }
        if (punch > 0.72 && play.beat === 1) glimmer(c, x - 44, y - 51, 12 * punch)
        c.restore()
        break
      }
      case 'pour':
      case 'steep':
        if (play.served) {
          if (act === 'steep') {
            const u = x - 19,
              v = y - 40
            ellipse(c, ink, u, v, 21, 13)
            ellipse(c, '#fee3b6', u, v - 2, 19, 11)
            c.save()
            c.globalAlpha = play.pour
            ellipse(c, ['#83a143', '#ad6c21', '#913723'][play.tea], u, v - 4, 16, 8)
            c.restore()
            if (play.flower >= 0)
              for (let i = 0; i < 12; i++) {
                const a = i * 2.4 + t * 0.19,
                  r = i < 4 ? 10 : 46 + Math.sin(t + i) * 5
                ellipse(
                  c,
                  ['#ffba33', '#ffffea', '#ffa3b7'][play.flower],
                  u + r * Math.cos(a),
                  v - 5 + 0.54 * r * Math.sin(a),
                  4,
                  2,
                )
              }
            puff(c, u, v - 12, t)
          }
          person(c, me, x + 66, y + 21, t, 'drink')
        } else {
          person(c, me, x + 62, y + 12, t, undefined, 'left', 'left')
          reach(c, x + 54, y - 23, x + 35, y - 32 + Math.sin(t * 5) * 3, -1)
          if (play.pour) box(c, '#69381e', x + 12, y - 54, 4, 24 * play.pour)
        }
        break
      case 'eat':
        cushion(c, x + 54, y + 13, 36, '#a13832')
        person(c, me, x + 55, y + 15, t, 'sit', 'down', 'left')
        reach(c, x + 43, y - 13, x + 25 + 20 * hit, y - 26 - 7 * hit, -1)
        for (const i of [0, 4]) box(c, gold, x + 4 + 20 * hit, y - 29 + i - 7 * hit, 24, 2)
        break
      case 'bell':
        person(c, me, x + 62, y + 9, t, undefined, 'left', 'left')
        reach(c, x + 54, y - 25, x + 33, y - 40 + 13 * hit, -1)
        arm(c, x + 34, y - 39 + 13 * hit, x + 12, y - 60 + 14 * hit, '#d59b6e')
        break
      case 'throw':
      case 'bead':
      case 'print':
      case 'plan': {
        const making = act === 'throw' || act === 'bead'
        const foot = y - (making ? 43 : 13),
          cx = x + (making ? 58 : 48)
        const motion = Math.cos(animate * 6)
        if (making) {
          ellipse(c, '#321d338e', cx, y, 34, 10)
          for (const n of [-1, 1]) box(c, ink, cx + n * 18 - 3, foot, 6, y - foot)
          ellipse(c, ink, cx, foot - 2, 27, 10)
          ellipse(c, '#c37447', cx, foot - 4, 25, 8)
          arm(c, cx - 7, foot - 13, cx - 14, foot + 8, '#67405a')
          ellipse(c, ink, cx - 17, foot + 10, 10, 5)
          person(c, me, cx, foot + 8, t, undefined, 'left', 'stool')
          // The side-facing sprite has a hanging hand in front of its lap.
          arm(c, cx - 7, foot - 14, cx + 3, foot - 14, '#67405a')
        } else person(c, me, cx, foot, t, undefined, 'left')
        reach(c, cx - 7, foot - 36, cx - 29, foot - 43 + motion * 4 - hit * 6, -1)
        if (act === 'throw' || act === 'bead') reach(c, cx, foot - 34, cx - 21, foot - 28 - motion * 3, 1)
        if (act === 'print') {
          ring(c, x + 23, y - 46, 15, 15, gold, 3)
          ellipse(c, ink, x + 23 + 14 * Math.cos(hit * 5), y - 46 + 14 * Math.sin(hit * 5), 5, 5)
        }
        break
      }
      case 'match':
        person(c, me, x, y + 34, t, undefined, 'up')
        if (day)
          day.board.cards.forEach((card, i) => {
            const left = x - 64 + (i % 4) * 32,
              top = y - 151 + Math.floor(i / 4) * 23
            box(c, ink, left, top, 31, 22)
            box(c, card === null ? '#ab3141' : '#fff1c7', left + 2, top + 2, 27, 18)
            if (card === null) glimmer(c, left + 15, top + 11, 4)
            else {
              c.textAlign = 'center'
              c.font = '16px sans-serif'
              c.fillText(suits[card], left + 15, top + 17)
            }
          })
        break
      case 'echo':
        person(c, me, x, y + 8, t, undefined, 'up')
        for (let i = 0; i < 4; i++) {
          const u = x - 69 + i * 35
          box(c, ink, u, y - 101, 33, 17)
          box(c, signals[i], u + 2, y - 99, 29, 13)
          if (play.beat === i && since < 0.45) glimmer(c, u + 16, y - 93, 10)
        }
        break
      default:
        person(c, me, x, y + 20, t, undefined, 'up')
    }
    if ((act === 'listen' && play.playing) || (act === 'keys' && since < 1)) {
      for (let i = 0; i < 3; i++) {
        const k = (t + i * 0.55) % 1.7
        const u = x - 55 + i * 46 + Math.sin(k * 4) * 9,
          v = y - s.height - 5 - 32 * k
        ellipse(c, gold, u, v, 6, 4)
        box(c, gold, u + 3, v - 16, 3, 16)
        box(c, gold, u + 5, v - 16, 7, 4)
      }
    }
  }
  if (act === 'bell' && (active || play.station?.act === 'breathe') && play.since < 2.1 && !reduced) {
    c.globalAlpha = 1 - play.since / 2.1
    ring(c, x, y - 46, 47 + play.since * 66, 22 + play.since * 32, gold, 3)
  }
  if (!active && !play.station && !peer && act !== 'work') {
    const right = x + s.width * 0.33,
      top = y - s.height + 2 * Math.sin(t * 3)
    ellipse(c, ink, right, top, 12, 12)
    ellipse(c, act === 'make' || act === 'play' ? '#378275' : '#b95f34', right, top, 10, 10)
    glimmer(c, right, top, 6)
  }
  c.restore()
}
