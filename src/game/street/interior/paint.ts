import type { TimeOfDay, TownActor } from '../../../../shared/street'
import type { Destination } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'
import { RoomMotion, actionFeet, FinalStep, type RoomDay } from './session'
import { roomLight, station } from './stationArt'
import { cast, readySheet, resident } from '../../townArt'
import { shopkeeper } from '../../townLife'
import { drawPlayer, glimmer, picture, type Context, type Player } from '../streetActors'
import { backdrop, desk, ellipse, fixture, glow, ready } from './art'
import { hasInterior, roomSize, type Floorplan, type Fixture } from './layout'

type Frame = {
  play?: RoomMotion
  day?: RoomDay
  reduced?: boolean
  player: Player
  me: TownActor
  phase: TimeOfDay
  t: number
  target?: Point
  seated?: Fixture
  active?: Fixture
  unlit?: Set<number>
}
const { width, height } = roomSize
function character(ctx: Context, me: TownActor, p: Player, t: number, site: Destination, seated?: Fixture) {
  ctx.save()
  ctx.translate(Math.round(seated?.x ?? p.x), Math.round(seated?.kind === 'chair' ? seated.y - 10 : p.y))
  if (ready(cast)) {
    ctx.scale(0.78, 0.78)
    const pose = seated
      ? site === 'coffee' || site === 'tea'
        ? 'drink'
        : site === 'library'
          ? 'read'
          : 'sit'
      : undefined
    drawPlayer(ctx, { cast }, { ...p, x: 0, y: 0, pose, idleTime: t }, me)
  } else {
    ellipse(ctx, '#2717287a', 0, 0, 24, 7)
    ctx.fillStyle = '#335544'
    ctx.fillRect(-14, -40, 28, 40)
    ctx.fillStyle = '#ecba7d'
    ctx.fillRect(-17, -65, 34, 29)
    ctx.fillStyle = '#632d24'
    ctx.fillRect(-17, -70, 34, 13)
  }
  ctx.restore()
}

export function createInteriorPainter(site: Destination, plan: Floorplan) {
  const wall = picture('/assets/town/interior-' + (hasInterior(site) ? site : 'workshop') + '.webp')
  const furniture = picture('/assets/town/interior-furniture.webp')
  const atlas = plan.scene ? picture('/assets/town/interior-stations.webp') : furniture
  const hosts: Partial<Record<Destination, number>> = {
    coffee: 332,
    tea: 244,
    arcade: 218,
    diner: 352,
    clay: 474,
    beads: 331,
    photo: 155,
    gym: 291,
    vinyl: 454,
    hall: 462,
    games: 542,
  }
  const keeper = {
    ...shopkeeper(site),
    x: plan.scene ? (hosts[site] ?? 408) : 408,
    y: plan.scene ? 259 : 226,
  }
  const objects = [...plan.stations, ...plan.furniture].sort((a, b) => a.y - b.y)
  const idle = new RoomMotion()
  const step = new FinalStep()
  const floor = document.createElement('canvas')
  floor.width = width
  floor.height = height
  const layer = floor.getContext('2d')!
  let cached = ''
  wall.onload = furniture.onload = () => {
    cached = ''
  }
  return function paint(
    ctx: Context,
    { player, me, phase, t, target, seated, active, unlit, play = idle, day, reduced = false }: Frame,
  ) {
    const state = [ready(wall), ready(furniture)].join('-')
    if (cached !== state) {
      backdrop(layer, plan.palette, wall, plan.scene ? site : undefined)
      for (const f of objects) {
        if ('act' in f) {
          ellipse(layer, '#39152966', f.x, f.y - 7, f.width * 0.52, 14)
          continue
        }
        if (f.kind === 'rug') fixture(layer, f, furniture)
        else {
          const w = f.width * (f.kind === 'plant' ? 0.32 : 0.47)
          ellipse(layer, '#42182347', f.x + 6, f.y - 7, w + 14, 18)
          ellipse(layer, '#41162466', f.x, f.y - 7, w, 12)
        }
      }
      cached = state
    }
    ctx.drawImage(floor, 0, 0)
    if (plan.scene) roomLight(ctx, site, play, t, reduced)
    const sheet = !plan.scene || hosts[site] ? readySheet(keeper.sheet) : undefined
    ctx.imageSmoothingEnabled = false
    if (sheet) resident(ctx, sheet, keeper, t, Math.sin(t * 0.52) < -0.8 ? 'up' : 'down', 1.56)
    if (!plan.scene) desk(ctx, plan.palette)
    if (target) {
      ellipse(ctx, '#39212f6b', target.x, target.y, 15, 8)
      ellipse(ctx, '#ffec8e', target.x, target.y, 11 + Math.sin(8 * t), 5)
      ellipse(ctx, '#ad623b', target.x, target.y, 7, 3)
    }
    // Painter's order uses the feet, not the top-left sprite coordinate.
    // Rugs were drawn with the floor. A sitter is in front of the cushion.
    const crossing = step.frame(player, actionFeet(play.station, seated, day), t, reduced)
    let painted = !!play.station || !!crossing
    for (const f of objects) {
      if ('kind' in f && f.kind === 'rug') continue
      const onFloor = 'act' in f && !f.depth
      if (!onFloor && !painted && f.y > (seated ?? player).y) {
        character(ctx, me, player, t, site, seated)
        painted = true
      }
      ctx.save()
      ctx.imageSmoothingEnabled = true
      if (
        !onFloor &&
        !crossing &&
        !seated &&
        !play.station &&
        player.y < f.y &&
        player.y > f.y - f.height &&
        Math.abs(player.x - f.x) < f.width / 2 + 13
      )
        ctx.globalAlpha = 0.48
      if ('act' in f) station(ctx, f, atlas, furniture, play, day, me, t, reduced, !!crossing)
      else {
        if (f.kind === 'lamp' && unlit?.has(f.slot)) ctx.filter = 'brightness(0.55)'
        fixture(ctx, f, furniture)
      }
      ctx.restore()
    }
    if (crossing) character(ctx, me, crossing, t, site)
    if (!painted) character(ctx, me, player, t, site, seated)
    if (phase !== 'day') {
      ctx.fillStyle = phase === 'night' ? '#21194861' : '#ff962c22'
      ctx.fillRect(0, 0, width, height)
      if (!plan.scene) glow(ctx, 408, 203, 195, 0.45)
      else for (const spot of plan.stations) glow(ctx, spot.x, spot.y - 67, 137, 0.3)
    }
    for (const f of plan.furniture) {
      if (f.kind === 'lamp' && !unlit?.has(f.slot))
        glow(ctx, f.x, f.y - 93, 134, 0.69 + 0.03 * Math.sin(t * 4))
    }
    if (active) {
      const { x, y, height: h, kind } = active
      for (let i = 0; i < 5; i++) {
        const step = (t * 1.4 + i * 0.6) % 1
        const dx = Math.round(Math.sin(i * 26 + step) * 34)
        const dy = Math.round(y - h - 4 + step * 43)
        if (kind === 'plant') {
          ctx.fillStyle = '#9fe8fa'
          ctx.fillRect(x + dx, dy, 4, 6)
          ctx.fillStyle = '#fff9cf'
          ctx.fillRect(x + dx + 1, dy, 2, 2)
        } else glimmer(ctx, x + dx, dy, 2 + Math.round(3 * step))
      }
    }
    // Brass bell catches the light, arrow marks the only exit.
    if (!plan.scene) glimmer(ctx, 480, 196, 3 + Math.round(2 * Math.sin(t * 3)))
    for (let i = -4; i <= 4; i++) {
      const y = Math.round(584 + 3 * Math.sin(t * 4)) - Math.abs(i) * 3
      ctx.fillStyle = '#6b321e'
      ctx.fillRect(405 + i * 5, y + 2, 6, 9)
      ctx.fillStyle = '#ffeeb0'
      ctx.fillRect(405 + i * 5, y, 6, 7)
    }
  }
}
