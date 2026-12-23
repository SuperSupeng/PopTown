import { getPocketItem } from '../../core/pocket'
import type { Facing, TimeOfDay, TownActor } from '../../../shared/street'
import type { Point } from '../../packs/walk-map'
import type { TownLife } from '../townLife'

export type Context = CanvasRenderingContext2D
export type Player = Point & { facing: Facing; step: number; lift?: number }
export type StreetPainter = (
  ctx: Context,
  me: TownActor,
  player: Player,
  time: number,
  phase: TimeOfDay,
  target?: Point,
  life?: TownLife,
) => void

export function picture(src: string) {
  const image = new Image()
  image.src = src
  return image
}

const extras = new Map<string, HTMLImageElement>()
function accessory(key?: string) {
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
) {
  const cx = [150, 426, 701, 976][frame]
  const baseline = [258, 535, 812, 1093, 1372][row]
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flip ? -scale : scale, scale)
  ctx.fillStyle = '#371c46a1'
  ctx.beginPath()
  ctx.ellipse(-18, -8, 78, 15, 0.06, 0, Math.PI * 2)
  ctx.fill()
  const top = -255 - lift * 4
  // Both front contact frames in the painted sheet lead with the same
  // boot. Swap the contact below the hoodie, keeping the bag on its strap.
  if (row === 1 && frame === 3) {
    ctx.drawImage(art.cast, cx - 126, baseline - 255, 252, 178, -126, top, 252, 178)
    ctx.scale(-1, 1)
    ctx.drawImage(art.cast, cx - 126, baseline - 77, 252, 88, -126, top + 178, 252, 88)
  } else ctx.drawImage(art.cast, cx - 126, baseline - 255, 252, 266, -126, top, 252, 266)
  ctx.restore()
}

export function drawPlayer(ctx: Context, art: { cast: HTMLImageElement }, p: Player, me: TownActor) {
  const { x, y, facing, step } = p
  const hat = accessory(getPocketItem(me.equippedHat)?.spriteKey)
  const hand = accessory(getPocketItem(me.equippedHandheld)?.spriteKey)
  const avatar = me.avatar !== 'hacker_lime' && accessory('avatar_' + me.avatar)
  const row = facing === 'down' ? 1 : facing === 'up' ? 2 : 0
  const side = facing === 'left' ? -1 : 1
  const lift = p.lift ?? step % 2
  const bob = -3 * lift
  if (avatar) {
    const dir = ['down', 'left', 'right', 'up'].indexOf(facing)
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(avatar, step * 32, dir * 48, 32, 48, x - 44, y - 122 + ((step % 2) - lift) * 2.75, 88, 132)
    ctx.restore()
  } else {
    actor(ctx, art, x, y, row, step, 0.49, side < 0, lift)
  }
  if (hat) ctx.drawImage(hat, x - 39, y - 138 + bob, 78, 78)
  if (hand) ctx.drawImage(hand, x + side * 26 - 23, y - 66 + bob, 46, 46)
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
