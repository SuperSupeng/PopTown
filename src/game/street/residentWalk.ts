import type { Facing } from '../../../shared/street'
import type { Resident } from '../townLife'
import type { Context } from './streetActors'
import { footfall, playerStep, residentScale, residentStep, walkOctant } from './walkCycle'
import { drawWalkFrame } from './walkFrames'

const baselineBySheet = {
  trades: [273, 548, 825, 1100, 1372],
  shore: [259, 533, 807, 1081, 1366],
  garden: [271, 547, 821, 1095, 1370],
  stage: [257, 536, 811, 1078, 1354],
  residents: [244, 501, 757, 1014, 1267, 1521],
}

export function residentFeet(p: Resident) {
  return baselineBySheet[p.sheet][p.row]
}

// Source coordinates are measured at the hips and between the soles. The two
// profile paintings in each row both point east. They are arm poses, not
// opposite steps. Mirroring is done by the caller, once, around the foot pin.
type Registration = readonly [
  profileA: number,
  profileB: number,
  frontSplit: number,
  backOffset: number,
  hem: number,
  pants: string,
  shoe: readonly [x: number, y: number, angle: number, height: number],
]
// The first twenty rows use the same four five-character sheets as TownLife.
// The original residents have contact poses in columns 2 and 4 instead.
// prettier-ignore
const registration: readonly Registration[] = [
  [417,681,156, -1, 9,'#48405a',[58,-10,43,29]], [416,681,160, 1, 9,'#fff4ec',[57,-7,35,30]],
  [412,678,160, 3,15,'#334568',[56,-6,35,29]], [417,684,163,-2, 6,'#edcfe2',[61,-9,33,20]],
  [422,688,159,-1, 9,'#65443d',[56,-11,43,29]], [414,677,158,-1,14,'#493548',[39,-2,23,28]],
  [414,673,155, 2,15,'#604336',[35,-2,28,30]], [408,666,156, 0,14,'#59434a',[35,-2,27,30]],
  [412,668,156,-1,16,'#694636',[45,-4,22,28]], [402,664,158,-2,10,'#ffdcc4',[49,-4,28,32]],
  [420,695,169, 2,17,'#35324b',[46,-11,35,30]], [423,686,169, 0,13,'#ffcda6',[51,-7,35,30]],
  [423,690,169,-2, 7,'#ffd8c1',[44,-4,33,29]], [424,688,170,-1,10,'#ffdbc0',[40,-2,25,32]],
  [418,678,171,-8,10,'#ffceb0',[58,-4,32,31]], [419,676,171, 1,16,'#443242',[47,-3,31,32]],
  [424,688,177, 0,13,'#443657',[46,-2,32,32]], [419,683,171,-1,10,'#ffe3c9',[50,-3,26,30]],
  [419,676,169,-2,16,'#40384c',[49,-3,35,32]], [415,676,168,-3,11,'#ffd9b8',[53,-6,32,30]],
  [403,871,166, 2,16,'#30568a',[38,-4,25,30]], [399,863,166,-1,10,'#ffd7b5',[49,-6,29,30]],
  [398,874,168, 1,17,'#345077',[43,-2,25,32]], [396,869,165, 0,10,'#ffdcc2',[52,-5,28,30]],
  [400,874,165, 0,16,'#334b71',[37,-1,22,32]], [396,866,167, 0,17,'#344451',[46,-3,29,32]],
]
const traveler: Registration = [418, 970, 0, 0, 14, '#5b3c36', [53, -13, 36, 36]]
const ink = '#301d2a'
type Foot = ReturnType<typeof footfall>

// The heel is the origin. During stance the sole stays flat at local y=0.
// During swing the knee leads, then the heel comes down before the toe.
function leg(
  c: Context,
  sheet: HTMLImageElement,
  baseline: number,
  foot: Foot,
  near: boolean,
  outfit: Registration,
  hip: number,
  scale: number,
) {
  const reach = foot.reach / scale
  const rise = foot.rise
  // Longer strides land heel first and push off the toe, keeping the
  // short-legged traveler's knee within reach of the hip.
  const roll = outfit === traveler ? Math.sign(reach) * Math.max(0, Math.abs(reach) - 10) : 0
  const x = reach - 0.26 * rise - 0.68 * roll
  const tilt = rise * (0.073 - 0.003 * reach) - roll * 0.069
  const elevation = Math.max(rise, tilt * 6.5, -tilt * 3.8)
  const y = -4.8 - elevation
  const kneeX = x * 0.55 + rise * 0.88
  const kneeY = (hip + y) * 0.48
  c.lineJoin = c.lineCap = 'round'
  c.beginPath()
  c.moveTo(near ? 1.7 : -1.7, hip)
  c.lineTo(kneeX, kneeY)
  c.lineTo(x, y)
  c.lineWidth = 8
  c.strokeStyle = ink
  c.stroke()
  c.lineWidth = 6
  c.strokeStyle = outfit[5]
  c.stroke()
  c.lineWidth = 3
  c.strokeStyle = near ? '#ffbd712d' : '#311c3d45'
  c.stroke()
  if (outfit === traveler) {
    c.beginPath()
    c.moveTo(kneeX, kneeY)
    c.lineTo(x, y - 1)
    c.lineWidth = 5.6
    c.strokeStyle = '#f4c091'
    c.stroke()
    c.lineWidth = 1.4
    c.strokeStyle = '#fff2ce'
    c.beginPath()
    c.moveTo(x - 2.6, y - 3.5)
    c.lineTo(x + 2.6, y - 3.5)
    c.stroke()
  }

  // The illustrations have different feet, laces and socks. Each contact
  // patch is measured in the original drawing, from the ankle at ground
  // level. Rotate it flat on contact, then roll the toe into the swing.
  const [dx, dy, angle, height] = outfit[6]
  c.save()
  c.translate(x, -elevation)
  c.rotate(tilt)
  c.beginPath()
  c.roundRect(-5.5, -height / 4, 16.5, height / 4, [2.5, 4, 0, 0])
  c.clip()
  c.rotate(angle * (Math.PI / 180))
  c.drawImage(sheet, outfit[0] + dx - 60, baseline + dy - 60, 120, 120, -15, -15, 30, 30)
  c.restore()
}

function profile(
  c: Context,
  sheet: HTMLImageElement,
  outfit: Registration,
  baseline: number,
  a: Foot,
  b: Foot,
  scale: number,
  top: number,
) {
  const [poseA, poseB, , , hem] = outfit
  const bob = (a.rise + b.rise) * 0.24
  const hip = -Math.max(15, hem + 1) - bob
  leg(c, sheet, baseline, a, false, outfit, hip, scale)
  leg(c, sheet, baseline, b, true, outfit, hip, scale)
  // Swing the nearer arm opposite the nearer leg. The two poses have
  // different origins even on the same row (hats and backpacks overhang).
  const sx = b.reach > 0 ? poseA : poseB
  c.save()
  c.translate(0, -bob)
  if (hem < 14 || outfit === traveler) {
    // Follow the curved edge of skirts, aprons and coats. The notch below
    // the hem excludes the painted trailing shoe and preserves both hands.
    const edge = -hem
    c.beginPath()
    c.moveTo(-28, -66)
    c.lineTo(28, -66)
    c.lineTo(28, edge - 6)
    c.lineTo(13, edge - 6)
    const narrow = sx === poseB && (outfit === registration[13] || outfit === registration[14])
    c.lineTo(10, edge - 1.8)
    c.quadraticCurveTo(1, edge + 1.3, narrow ? -8 : -11, edge - (narrow ? 4.4 : 1.7))
    c.lineTo(-14, edge - 6)
    c.lineTo(-28, edge - 6)
    c.closePath()
    c.clip()
  }
  const h = top - hem * 4
  c.drawImage(sheet, sx - 108, baseline - top, 216, h, -27, -top / 4, 54, h / 4)
  c.restore()
}

// An oblique stride has a shorter horizontal reach, and a component
// into the image plane. The near boot passes in front of the far one.
// Keep the character's original shoes, including the heels on north turns.
function oblique(
  c: Context,
  sheet: HTMLImageElement,
  outfit: Registration,
  back: boolean,
  sx: number,
  sy: number,
  h: number,
  w: number,
  unit: number,
  a: Foot,
  b: Foot,
  step: number,
) {
  const cut = Math.round(Math.min(outfit[4] - 1, 8) / unit)
  const bob = (a.rise + b.rise) * 0.22
  const sway = (a.rise - b.rise) * 0.15
  const reachScale = Math.SQRT1_2 / (outfit === traveler ? 4 * 0.49 * 0.49 : 1) / residentScale(0)
  const hip = -Math.max(14, outfit[4])
  const reach = (foot: Foot) => foot.reach * reachScale
  const shift = (foot: Foot) => 5.2 * Math.tanh(reach(foot) * 0.155)
  const depth = (foot: Foot) => ((back ? -1 : 1) * foot.reach * 2.45) / step
  for (const foot of [a, b]) {
    const left = back ? foot === a : foot === b
    const sourceX = left ? -w : 0
    const side = left ? -1 : 1
    const lift = Math.min(foot.rise * 0.82, cut * unit * 0.8)
    const height = depth(foot) - lift
    const x = side * 5.5 + shift(foot)
    const y = height - cut * unit * 0.5
    const knee = side * 5 + shift(foot) * 0.71 + foot.rise * 0.6
    c.lineJoin = c.lineCap = 'round'
    c.beginPath()
    c.moveTo(side * 4 + sway, hip)
    c.lineTo(knee, (hip + y) * 0.5)
    c.lineTo(x, y)
    c.lineWidth = 6.3
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 4.6
    c.strokeStyle = outfit === traveler ? '#efad85' : outfit[5]
    c.stroke()
    if (foot === a) {
      c.lineWidth = 3
      c.strokeStyle = '#311c3d45'
      c.stroke()
    }
    // The shoe rotates forward on lift and settles level on contact.
    c.save()
    c.translate(x, height)
    c.rotate(foot.rise * (back ? 0.045 : 0.065))
    c.drawImage(
      sheet,
      sx + sourceX,
      sy - cut,
      w,
      cut + 5,
      (sourceX * unit - side * 5) * 0.94,
      -cut * unit,
      w * unit * 0.94,
      (cut + 5) * unit,
    )
    c.restore()
  }
  // Advance the shoulder over the leading leg. The torso and head keep
  // their own contact, while the shin and heel follow the arc above.
  const body = outfit === traveler ? 13 : Math.min(11, Math.max(6, outfit[4] - 2))
  const crop = Math.max(cut, Math.round(body / unit))
  c.save()
  c.translate(sway * 0.8, -bob)
  c.rotate(0.044 + ((b.reach - a.reach) * 0.017) / step)
  c.drawImage(
    sheet,
    sx - w,
    sy - h,
    2 * w,
    h - crop + 2,
    -w * unit * 0.94,
    -h * unit,
    2 * w * unit * 0.94,
    (h - crop + 2) * unit,
  )
  c.restore()
}

// Across the camera axis the foot travels into depth. Keep the original
// painted shoes and their individual split registration, even on long skirts.
function endOn(
  c: Context,
  sheet: HTMLImageElement,
  p: Resident,
  back: boolean,
  baseline: number,
  a: Foot,
  b: Foot,
) {
  const [, , frontSplit, northOffset, hem] = registration[p.id]
  const unit = back ? 0.3 : 0.25
  const sx = back ? (p.id % 5) * 216 + 108 + northOffset : frontSplit
  const sy = back ? Math.floor(p.id / 5) * 212 + 204 + Number([6, 7, 10].includes(p.id)) : baseline
  const h = back ? 202 : p.sheet === 'residents' ? 243 : 252
  const w = back ? 98 : 108
  const cut = Math.round(Math.min(hem - 1, 8) / unit)
  const bob = (a.rise + b.rise) * 0.25
  const sway = (a.rise - b.rise) * 0.17
  const left = back ? a : b
  const right = back ? b : a
  for (const foot of [left, right]) {
    const sourceX = foot === left ? -w : 0
    const lift = Math.min(foot.rise * 0.84, cut * unit * 0.8)
    const depth = foot.reach * (back ? -0.17 : 0.17)
    c.drawImage(
      sheet,
      sx + sourceX,
      sy - cut,
      w,
      cut + 5,
      sourceX * unit + sway,
      -cut * unit - lift + depth,
      w * unit,
      (cut + 5) * unit,
    )
  }
  // The hem covers both shoe tops throughout their swing.
  const low = Math.max(a.reach, b.reach) * 0.17
  c.drawImage(
    sheet,
    sx - w,
    sy - h,
    2 * w,
    h - cut + 2,
    -w * unit + sway,
    -h * unit - bob,
    2 * w * unit,
    (h - cut + 2) * unit + bob + low,
  )
}

export function walkingResident(
  c: Context,
  p: Resident,
  facing: Facing,
  sheet: HTMLImageElement,
  back: HTMLImageElement | undefined,
  baseline: number,
  scale: number,
) {
  const dir = walkOctant(p, facing)
  const diagonal = dir % 2 === 1
  const side = dir === 2 || dir === 6
  const away = (dir === 0 || dir === 1 || dir === 7) && !!back
  const source = away ? back : sheet
  const key = p.id * 5 + (diagonal ? (away ? 3 : 4) : side ? 0 : away ? 1 : 2)
  // Looking at the other side of a walker exchanges the near and far legs.
  // A half-cycle offset preserves the supporting foot through the turn.
  const distance = p.stride + (dir > 4 ? residentStep : 0)
  const paint = (ctx: Context, d: number) => {
    const a = footfall(d, false)
    const b = footfall(d, true)
    if (diagonal) {
      const outfit = registration[p.id]
      const sx = away ? (p.id % 5) * 216 + 108 + outfit[3] : outfit[2]
      const sy = away ? Math.floor(p.id / 5) * 212 + 204 + Number([6, 7, 10].includes(p.id)) : baseline
      const h = away ? 202 : p.sheet === 'residents' ? 243 : 252
      oblique(ctx, source, outfit, away, sx, sy, h, away ? 98 : 108, away ? 0.3 : 0.25, a, b, residentStep)
    } else if (side)
      profile(ctx, sheet, registration[p.id], baseline, a, b, scale, p.sheet === 'residents' ? 243 : 251)
    else endOn(ctx, source, p, away, baseline, a, b)
  }
  if (scale === residentScale(p.y)) drawWalkFrame(c, source, key, distance, 2 * residentStep, paint)
  else paint(c, distance)
}

export function walkTraveler(
  c: Context,
  cast: HTMLImageElement,
  distance: number,
  flip: boolean,
  diagonal?: 'up' | 'down',
) {
  const stride = distance + (flip ? 1.5 : 0.5) * playerStep
  drawWalkFrame(c, cast, diagonal ? (diagonal === 'up' ? -2 : -3) : -1, stride, 2 * playerStep, (ctx, d) => {
    const a = footfall(d, false, playerStep)
    const b = footfall(d, true, playerStep)
    if (diagonal)
      oblique(
        ctx,
        cast,
        traveler,
        diagonal === 'up',
        150,
        diagonal === 'up' ? 812 : 535,
        253,
        120,
        0.25,
        a,
        b,
        playerStep,
      )
    else profile(ctx, cast, traveler, 258, a, b, 4 * 0.49 * 0.49 * residentScale(0), 252)
  })
}
