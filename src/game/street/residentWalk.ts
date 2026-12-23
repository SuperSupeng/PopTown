import type { Facing } from '../../../shared/street'
import type { Resident } from '../townLife'
import type { Context } from './streetActors'
import { footfall } from './walkCycle'

// Cut at the hem, in local sprite units above the sole. Many pairs of
// profile poses on these sheets are both at full extension. Keep the
// original hand and coat motion and plant the feet independently.
const hem = [
  10, 10, 16, 7, 10, 15, 16, 14, 16, 11, 16, 11, 7, 11, 11, 16, 13, 11, 16, 11, 16, 11, 16, 10, 16, 16,
]
const pants = [
  '#48405a',
  '#fff4ec',
  '#334568',
  '#edcfe2',
  '#65443d',
  '#393348',
  '#604336',
  '#59434a',
  '#694636',
  '#ffdcc4',
  '#35324b',
  '#ffcda6',
  '#ffd8c1',
  '#ffdbc0',
  '#ffceb0',
  '#443242',
  '#443657',
  '#ffe3c9',
  '#40384c',
  '#ffd9b8',
  '#30568a',
  '#ffd7b5',
  '#345077',
  '#ffdcc2',
  '#334b71',
  '#344451',
]
const ink = '#2d1724'
function leg(c: Context, id: number, reach: number, rise: number, near: boolean, hip: number) {
  const x = reach - 0.35 * rise,
    y = -rise
  const kneeX = x * 0.46 + rise * 0.84,
    kneeY = (hip + y) * 0.5
  c.lineJoin = c.lineCap = 'round'
  c.beginPath()
  c.moveTo(near ? 1.5 : -1.5, hip)
  c.lineTo(kneeX, kneeY)
  c.lineTo(x, y - 3.8)
  c.lineWidth = 7.2
  c.strokeStyle = ink
  c.stroke()
  c.lineWidth = 5
  c.strokeStyle = pants[id]
  c.stroke()
  c.save()
  c.translate(x, y - 2.3)
  c.rotate(-reach * 0.018 + rise * 0.094)
  c.beginPath()
  c.roundRect(-3.5, -3.4, 9.2, 5.5, [1.5, 3, 1, 1])
  c.fillStyle = id === 2 ? '#f1b84c' : id === 1 ? '#af4646' : '#814833'
  c.fill()
  c.lineWidth = 1.2
  c.strokeStyle = ink
  c.stroke()
  c.fillStyle = id === 2 ? '#fff9ec' : '#e8a769'
  c.fillRect(1, -2.1, 2.5, 1.1)
  if (!near) {
    c.fillStyle = '#311c3d70'
    c.fillRect(-3.4, -2.8, 8.7, 4.5)
  }
  c.restore()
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
  const classic = p.sheet === 'residents'
  const a = footfall(p.stride, false),
    b = footfall(p.stride, true)
  const bob = (a.rise + b.rise) * 0.25
  const side = facing === 'left' || facing === 'right'
  if (side) {
    const cut = hem[p.id]
    const hip = -Math.max(12, cut + 1) - bob
    leg(c, p.id, a.reach / scale, a.rise, false, hip)
    leg(c, p.id, b.reach / scale, b.rise, true, hip)
    const alternate = b.reach > 0
    const cx = classic ? (alternate ? 870 : 401) : alternate ? 687 : 426
    const w = classic ? 192 : 262,
      h = classic ? 243 : 252
    const crop = h - 4 * cut
    // Keep out the old trailing shoe where it crosses behind a long coat.
    c.beginPath()
    c.rect(-36, -67, 72, 50)
    c.rect(-10, -18, 20, 18)
    c.clip()
    c.drawImage(sheet, cx - w / 2, baseline - h, w, crop, -w / 8, -h / 4 - bob, w / 4, crop / 4)
    return
  }

  // Front and back shoes have a clear separation on the neutral pose.
  // Lift one boot at a time, leaving the supporting sole on the pavement.
  const away = facing === 'up' && back
  const image = away || sheet
  const unit = away ? 0.3 : 0.25
  const sx = away ? (p.id % 5) * 216 + 108 : classic ? 163 : 157
  const sy = away ? Math.floor(p.id / 5) * 212 + 204 : baseline
  const h = away ? 202 : classic ? 243 : 252
  const w = away ? 105 : classic ? 96 : 131
  const cut = Math.round(Math.min(hem[p.id], 9) / unit)
  const sway = (a.rise - b.rise) * 0.2
  const stride = (foot: typeof a, offset: number) => {
    const lift = foot.rise * 0.85
    c.drawImage(
      image,
      sx + offset,
      sy - cut,
      w,
      cut + 5,
      offset * unit + sway,
      -cut * unit - lift,
      w * unit,
      (cut + 5) * unit,
    )
  }
  stride(a, -w)
  stride(b, 0)
  c.drawImage(
    image,
    sx - w,
    sy - h,
    2 * w,
    h - cut + 1,
    -w * unit + sway,
    -h * unit - bob,
    2 * w * unit,
    (h - cut + 1) * unit + bob,
  )
}
