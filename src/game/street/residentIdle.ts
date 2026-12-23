import type { Resident } from '../townLife'
import type { Context } from './streetActors'

const ink = '#432534'
const cream = '#fff5cf'
const smooth = (x: number) => {
  x = Math.max(0, Math.min(1, x))
  return x * x * (3 - 2 * x)
}
const sitting = new Set(['picnic', 'fountain', 'zen', 'camp', 'diner'])
const lowPose = new Set([
  'Hana',
  'Kai',
  'Otto',
  'Ren',
  'Finn',
  'Mei',
  'Aya',
  'Noa',
  'Rin',
  'Ben',
  'June',
  'Ivy',
  'Sol',
])

function line(c: Context, color: string, width: number, ...xy: number[]) {
  c.beginPath()
  c.moveTo(xy[0], xy[1])
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
function hand(c: Context, x: number, y: number) {
  line(c, ink, 5.6, x, y, x + 0.8, y)
  line(c, '#ffcca0', 3.6, x, y, x + 0.8, y)
}
function steam(c: Context, x: number, y: number, time: number) {
  c.save()
  for (let i = 0; i < 2; i++) {
    const f = (time * 0.69 + i * 0.5) % 1
    c.globalAlpha = 0.82 * (1 - f)
    const dy = y - f * 11,
      dx = x + Math.sin(f * 6.28) * 1.25
    line(c, '#fff6e3', 1.35, dx, dy, dx + 1.25, dy - 2, dx + 0.7, dy - 4)
  }
  c.restore()
}
function drink(c: Context, t: number, tea: boolean, height = 0) {
  const f = t % 5.4
  const sip = smooth((f - 1.3) * 1.42) * smooth((3.85 - f) * 1.6)
  const x = 10 - 5 * sip,
    y = -20 - 14 * sip + height
  // Pivot the elbow inward first, then tip the rim towards the mouth.
  const wristX = x + 6 * Math.cos(0.35 * sip) + 5 * Math.sin(0.35 * sip)
  const wristY = y + 5 * Math.cos(0.35 * sip) - 6 * Math.sin(0.35 * sip)
  const arm = [9, -21 + height, 10 + 2 * sip, -14 - 8 * sip + height, wristX, wristY]
  line(c, ink, 5.7, ...arm)
  line(c, '#ffcca0', 3.8, ...arm)
  c.save()
  c.translate(x, y)
  c.rotate(-sip * 0.35)
  const glaze = tea ? '#9edab3' : '#fef5dd'
  line(c, ink, 2.6, 5, 2, 8, 2, 8, 6, 5, 6)
  line(c, glaze, 1.15, 5, 2, 8, 2, 8, 6, 5, 6)
  c.fillStyle = ink
  c.beginPath()
  c.roundRect(-5.8, -1, 12, 10, [1, 1, 4, 4])
  c.fill()
  c.fillStyle = glaze
  c.beginPath()
  c.roundRect(-4.6, 0, 9.6, 7.6, [0.3, 0.3, 2.7, 2.7])
  c.fill()
  c.fillStyle = tea ? '#7a793a' : '#985134'
  c.fillRect(-3.6, 0.5, 7.4, 1.6)
  c.fillStyle = '#df8563'
  c.fillRect(-1, 3.2, 2.5, 2.5)
  hand(c, 6, 5)
  c.restore()
  if (sip < 0.72) steam(c, x, y - 1, t)
}

function book(c: Context, t: number, height = 0) {
  const f = t % 4.4
  const turn = smooth((f - 2.55) * 1.2)
  const reach = Math.sin(turn * Math.PI)
  c.save()
  c.translate(1, -18 - reach + height)
  c.rotate(-0.06 + 0.075 * reach)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.fillStyle = ink
    c.fillRect(-0.5, -7, 12.7, 13)
    c.fillStyle = '#ad5351'
    c.fillRect(0, -6, 11, 11)
    c.fillStyle = cream
    c.fillRect(0.5, -8, 9.5, 11.5)
    c.fillStyle = '#c89f76'
    c.fillRect(2, -5, 6, 1)
    c.fillRect(2, -3, 5.5, 1)
    c.fillRect(2, -1, 4, 1)
    c.restore()
  }
  if (reach > 0) {
    const edge = Math.cos(turn * Math.PI) * 9
    c.fillStyle = edge > 0 ? '#ffe4ae' : '#fffde5'
    c.beginPath()
    c.moveTo(0, -7)
    c.lineTo(edge, -8 - reach * 4)
    c.lineTo(edge, 3 - reach * 4)
    c.lineTo(0, 3)
    c.fill()
  }
  hand(c, -10, 0)
  hand(c, 9 - 4 * reach, 1 - 3 * reach)
  c.restore()
}

// Visitors sit on a folding stool. Plant both soles and fold the knees as
// the pelvis settles. The painted coat moves with the torso, never the floor.
function rest(
  c: Context,
  sheet: HTMLImageElement,
  sx: number,
  top: number,
  foot: number,
  settle: number,
  bob: number,
  visitor = true,
) {
  const drop = settle * 6
  const hip = -17 + drop
  if (settle > 0 && visitor) {
    c.fillStyle = '#5e3740'
    c.fillRect(-12, -12, 3, 12)
    c.fillRect(5, -12, 3, 12)
    c.fillRect(-16, -13, 26, 4)
    c.fillStyle = '#db8a4d'
    c.fillRect(-15, -12, 24, 2)
    c.fillStyle = '#ffcc85'
    c.fillRect(-14, -12, 22, 1)
  }
  for (const side of [-1, 1]) {
    const footX = side * 5 + 6 * settle
    const points = [side * 4, hip, footX + 2 * settle, -11 + settle, footX, -4]
    line(c, ink, 7, ...points)
    line(c, visitor ? '#69495c' : '#c9835d', 5, ...points)
    const cut = 24
    c.drawImage(
      sheet,
      sx + (side < 0 ? -76 : 0),
      foot - cut,
      76,
      cut + 3,
      (side < 0 ? -19 : 0) + 6 * settle,
      -6,
      19,
      (cut + 3) / 4,
    )
  }
  const trim = 58
  c.drawImage(
    sheet,
    sx - 108,
    foot - top,
    216,
    top - trim,
    -27,
    -top / 4 + drop - bob,
    54,
    (top - trim) / 4 + bob,
  )
}

export type SeatPose = 'sit' | 'read' | 'drink'

// Draw in the same quarter-size coordinates as walkTraveler. On an actual
// chair the floor painter has already placed the furniture behind the actor.
export function seatedTraveler(
  c: Context,
  cast: HTMLImageElement,
  pose: SeatPose,
  time: number,
  pixel: boolean,
) {
  const bob = 0.4 + 0.4 * Math.sin(time * 2.4)
  if (!pixel) rest(c, cast, 150, 254, 535, 1, bob, false)
  if (pose === 'drink') drink(c, time, false, 6 - bob)
  if (pose === 'read') book(c, time, 6 - bob)
}

export function idleResident(
  c: Context,
  sheet: HTMLImageElement,
  p: Resident,
  time: number,
  foot: number,
  special: boolean,
  cast?: HTMLImageElement,
) {
  const t = time + p.id * 1.43
  const bob = 0.45 + 0.44 * Math.sin(2.45 * t)
  const classic = p.sheet === 'residents'
  const settle = smooth((p.resting - 0.12) * 2.25) * smooth(p.wait * 2.25)
  if (
    !p.indoor &&
    !p.chatting &&
    ((!special && sitting.has(p.goal)) || (special && lowPose.has(p.name) && settle < 1))
  ) {
    rest(
      c,
      sheet,
      p.sheet === 'residents' ? 163 : 157,
      p.sheet === 'residents' ? 243 : 252,
      foot,
      settle,
      bob,
    )
    return
  }
  if (special && cast && (p.name === 'Koji' || p.name === 'Mina')) {
    const sip = p.name === 'Koji'
    const phase = Math.floor(t / (sip ? 0.42 : 0.54)) % 12
    const frame = [0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 0, 0][phase]
    const baseline = sip ? 1093 : 1372
    const center = [150, 426, 701, 976][frame]
    c.drawImage(cast, center - 126, baseline - 255, 252, 266, -31.5, -63.75 - bob, 63, 66.5 + bob)
    if (sip && frame !== 2) steam(c, frame === 1 ? 12 : 10, frame === 1 ? -30 : -24, t)
    return
  }
  const cx = classic ? 163 : special ? 948 : 157
  const drinking = !special && !p.indoor && !p.chatting && (p.goal === 'coffee' || p.goal === 'tea')
  if (drinking) {
    // Leave the sleeve intact but replace its painted hanging hand.
    c.save()
    c.beginPath()
    c.moveTo(-33, -66)
    c.lineTo(33, -66)
    c.lineTo(33, -21 - bob)
    c.lineTo(8, -21 - bob)
    c.lineTo(8, -12 - bob)
    c.lineTo(33, -12 - bob)
    c.lineTo(33, 3)
    c.lineTo(-33, 3)
    c.closePath()
    c.clip()
  }
  if (classic) c.drawImage(sheet, cx - 96, foot - 243, 192, 249, -24, -61 - bob, 48, 62 + bob)
  else c.drawImage(sheet, cx - 131, foot - 252, 262, 259, -33, -63 - bob, 66, 65 + bob)
  if (drinking) c.restore()
  if (p.indoor || p.chatting) return
  c.translate(0, -bob)
  if (special) {
    if (p.name === 'Hana' || p.name === 'Aya') steam(c, 8, -22, t)
    return
  }
  if (drinking) drink(c, t, p.goal === 'tea')
  else if (p.goal === 'library' || p.goal === 'hall') book(c, t)
  else if (p.goal === 'vinyl') {
    c.fillStyle = '#3b253d'
    c.beginPath()
    c.arc(12, -16, 9, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#ff9273'
    c.fillRect(10, -18, 4, 4)
    hand(c, 6, -12)
  } else if (['gacha', 'beads', 'photo', 'clay'].includes(p.goal)) {
    c.fillStyle = '#733842'
    c.fillRect(8, -16, 10, 7)
    c.fillStyle = '#ffc271'
    c.fillRect(10, -14, 6, 6)
    c.fillRect(6, -11, 14, 14)
    c.fillStyle = '#d55d55'
    c.fillRect(11, -7, 4, 4)
  }
}
