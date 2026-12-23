import { getPocketItem } from '../../core/pocket'
import { walkOctant, type Heading } from './walkCycle'
import { seatedTraveler, type SeatPose } from './residentIdle'
import { walkTraveler } from './residentWalk'
import type { Facing, TimeOfDay, TownActor } from '../../../shared/street'
import type { Point } from '../../packs/walk-map'
import type { TownLife } from '../townLife'

export type Context = CanvasRenderingContext2D
export type Player = Point &
  Heading & {
    facing: Facing
    step: number
    lift?: number
    gaitDistance?: number
    pose?: SeatPose
    idleTime?: number
  }
export type StreetPainter = (
  ctx: Context,
  me: TownActor,
  player: Player,
  time: number,
  phase: TimeOfDay,
  target?: Point,
  life?: TownLife,
  frame?: import('./streetFrame').StreetFrame,
) => void

export function picture(src: string) {
  const image = new Image()
  image.src = src
  return image
}

const extras = new Map<string, HTMLImageElement>()
export function accessory(key?: string) {
  if (!key) return
  if (!extras.has(key)) extras.set(key, picture('/assets/poptown/' + key + '.png'))
  const image = extras.get(key)!
  return image.complete && image.naturalWidth ? image : undefined
}

// The transparent atlas uses foot registration points, not an equal grid.
// Rows: profile, front, back, Koji drinking, Mina inspecting a record.
export function actor(
  ctx: Context,
  art: { cast: HTMLImageElement },
  x: number,
  y: number,
  row: number,
  frame: number,
  scale: number,
  flip = false,
  lift = 0,
  gaitDistance = 0,
  diagonal?: 'up' | 'down',
) {
  const cx = [150, 426, 701, 976][frame]
  const baseline = [258, 535, 812, 1093, 1372][row]
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flip ? -scale : scale, scale)
  ctx.fillStyle = '#371c46a1'
  ctx.beginPath()
  ctx.ellipse(0, -4, 69, 15, 0, 0, Math.PI * 2)
  ctx.fill()
  if (diagonal || (row === 0 && gaitDistance > 0)) {
    ctx.scale(4, 4)
    walkTraveler(ctx, art.cast, gaitDistance, flip, diagonal)
    ctx.restore()
    return
  }
  const top = -255 + (row === 2 ? [2, 4, 2, 1][frame] : row < 2 ? 1 : 0)
  // Breathe through the torso, scaling around the foot contact. Lifting
  // the entire image puts the supporting shoe in mid-air.
  if (row === 1 || row === 2) ctx.scale(1, 1 + lift * 0.012)
  // Both front contact frames in the painted sheet lead with the same
  // boot. Swap the contact below the hoodie, keeping the bag on its strap.
  if (row === 1 && frame === 1) {
    ctx.drawImage(art.cast, cx - 126, baseline - 255, 252, 184, -126, top, 252, 184)
    ctx.scale(-1, 1)
    ctx.drawImage(art.cast, cx - 126, baseline - 71, 252, 82, -126, top + 184, 252, 82)
  } else ctx.drawImage(art.cast, cx - 126, baseline - 255, 252, 266, -126, top, 252, 266)
  ctx.restore()
}

export function drawPlayer(ctx: Context, art: { cast: HTMLImageElement }, p: Player, me: TownActor) {
  const { x, y, step, pose, idleTime = 0 } = p
  const dir = walkOctant(p, p.facing)
  const diagonal = dir % 2 === 1 ? (dir === 1 || dir === 7 ? 'up' : 'down') : undefined
  const facing = diagonal ?? (dir === 0 ? 'up' : dir === 2 ? 'right' : dir === 4 ? 'down' : 'left')
  const hat = accessory(getPocketItem(me.equippedHat)?.spriteKey)
  const hand = accessory(getPocketItem(me.equippedHandheld)?.spriteKey)
  const avatar = me.avatar !== 'hacker_lime' && accessory('avatar_' + me.avatar)
  const row = facing === 'down' ? 1 : facing === 'up' ? 2 : 0
  const side = dir > 4 ? -1 : 1
  const breathing = !p.gaitDistance && !p.step && idleTime ? 0.5 + 0.5 * Math.sin(idleTime * 2.4) : 0
  const lift = breathing || (p.lift ?? step % 2)
  const walkingSide = !avatar && row === 0 && (p.gaitDistance ?? 0) > 0
  // At the side the head is highest while the legs pass one another.
  // The two contact drawings put the forward wrist at different heights.
  const bob = pose ? 12 - 1.6 * breathing : walkingSide ? -2.16 * (1 - lift) : -3 * lift
  if (avatar) {
    const dir = ['down', 'left', 'right', 'up'].indexOf(facing)
    ctx.save()
    ctx.imageSmoothingEnabled = false
    const sole = row === 0 ? 43 - (step % 2) : 43
    if (pose) {
      // Keep the head, coat and legs on the selected character sheet.
      ctx.drawImage(avatar, 0, 39, 32, 9, x - 39, y - 11, 88, 9 * 2.75)
      ctx.drawImage(avatar, 0, 0, 32, 39, x - 44, y - sole * 2.75 + 12, 88, 39 * 2.75)
    } else if (diagonal) {
      // The small 32 px outfits use their own boot animation. Stagger
      // the two steps in depth and bring the leading shoulder forward.
      const advance = Math.round(3 * Math.cos(((p.gaitDistance ?? step * 14) * Math.PI) / 28))
      for (const left of [true, false]) {
        const offset = left ? 0 : 16
        const forward = left ? advance : -advance
        ctx.drawImage(
          avatar,
          step * 32 + offset,
          dir * 48 + 36,
          16,
          12,
          x - 44 + offset * 2.75 + side * forward * 1.6,
          y - 7 * 2.75 + forward * 0.45,
          44,
          33,
        )
      }
      // The cap and eyes turn towards the walking side independently of
      // the coat. A rear diagonal keeps the backpack visible.
      const headRow = side < 0 ? 1 : 2
      ctx.drawImage(avatar, step * 32, dir * 48 + 20, 32, 17, x - 44, y - (sole - 20) * 2.75, 88, 17 * 2.75)
      ctx.drawImage(
        avatar,
        step * 32,
        headRow * 48,
        32,
        21,
        x - 44 + side * 2.75,
        y - sole * 2.75,
        88,
        21 * 2.75,
      )
    } else ctx.drawImage(avatar, step * 32, dir * 48, 32, 48, x - 44, y - sole * 2.75, 88, 132)
    ctx.restore()
  } else if (!pose) {
    actor(ctx, art, x, y, row, step, 0.49, side < 0, lift, p.gaitDistance, diagonal)
  }
  if (pose) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1.96, 1.96)
    seatedTraveler(ctx, art.cast, pose, idleTime, !!avatar)
    ctx.restore()
  }
  if (hat) ctx.drawImage(hat, x - 39, y - 138 + bob, 78, 78)
  if (hand && (!pose || pose === 'sit')) {
    const extended = walkingSide && (step === 1 || step === 2) === side > 0
    const wristX = extended ? 30 : 26
    const wristY = walkingSide ? (extended ? -53 : -50) : -43
    ctx.drawImage(hand, x + side * wristX - 23, y + wristY - 23 + bob, 46, 46)
  }
}

export function foreground(ctx: Context, layer: CanvasImageSource, path: Path2D, opacity: number) {
  ctx.save()
  ctx.clip(path)
  ctx.globalAlpha = opacity
  ctx.drawImage(layer, 0, 0)
  ctx.restore()
}

export function glimmer(ctx: Context, x: number, y: number, r: number) {
  ctx.fillStyle = '#fffde3'
  ctx.fillRect(x - 1, y - r, 2, 2 * r + 1)
  ctx.fillRect(x - r, y - 1, 2 * r + 1, 2)
  ctx.fillRect(x - 2, y - 2, 5, 5)
}
