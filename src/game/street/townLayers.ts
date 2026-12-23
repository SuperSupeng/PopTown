import { areaSites, props, type Zone } from '../../packs/districts'
import { architecture, type Panel } from '../../packs/architecture'
import { TOWN_SIZE } from '../../packs/harbor-town'
import { inside } from '../../packs/neighborhoods'
import { distance, type Point } from '../../packs/walk-map'
import { foreground, picture, type Context } from './streetActors'

type Cutout = (typeof areaSites)[Zone][number] | (typeof props)[Zone][number]
type Layer = Cutout & { baseline: number }

function path(points: number[]) {
  const shape = new Path2D()
  shape.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) shape.lineTo(points[i], points[i + 1])
  shape.closePath()
  return shape
}

function pieces(area: Zone): Layer[] {
  return [...areaSites[area], ...props[area]]
    .map((site) => {
      // A painted doorstep can extend onto walkable pavement. A resident
      // standing on that step must remain in front of the shop.
      const floor = site.footprints.flatMap((polygon) => polygon.filter((_, i) => i % 2 === 1))
      const baseline = Math.min(
        site.stop.y,
        site.cutoutBounds.bottom,
        floor.length ? Math.max(...floor) : Infinity,
      )
      return { ...site, baseline }
    })
    .sort((a, b) => a.baseline - b.baseline)
}

const layers = { bay: pieces('bay'), commons: pieces('commons'), valley: pieces('valley') }

// An actor whose feet are in front of an object remains fully visible,
// even when a second actor is behind the same object.
function behind(item: Layer, p: Point) {
  const b = item.cutoutBounds
  return item.occludes && p.x > b.left - 23 && p.x < b.right + 23 && p.y > b.top && p.y < item.baseline
}

export function covered(area: Zone, feet: Point, point: Point, player: Point) {
  return layers[area].some(
    (item) => behind(item, feet) && !behind(item, player) && inside(point, item.cutout),
  )
}

// The original painting doubles as an atlas. Unchanged layouts reuse its
// pixels directly. For a custom layout erase ALL old positions before
// stamping any of the new positions: two buildings can exchange places.
export function composeTown(
  ctx: Context,
  source: CanvasImageSource,
  ground: CanvasImageSource,
  objects: readonly Cutout[],
) {
  const { width, height } = TOWN_SIZE
  ctx.drawImage(source, 0, 0, width, height)
  for (const item of objects) {
    const dx = item.stop.x - item.source.x,
      dy = item.stop.y - item.source.y
    if (!dx && !dy) continue
    ctx.save()
    ctx.translate(-dx, -dy)
    ctx.clip(path(item.cutout))
    ctx.drawImage(ground, dx, dy, width, height)
    ctx.restore()
  }
  for (const item of objects) {
    const dx = item.stop.x - item.source.x,
      dy = item.stop.y - item.source.y
    ctx.save()
    ctx.clip(path(item.cutout))
    ctx.drawImage(source, dx, dy, width, height)
    ctx.restore()
  }
}

const opacity: Record<Panel['kind'], number> = {
  canopy: 0.18,
  trunk: 0.58,
  roof: 0.16,
  facade: 0.42,
  window: 0.24,
  entrance: 0.12,
}

function reveal(ctx: Context, lit: CanvasImageSource, panels: Panel[], shape: Path2D) {
  ctx.save()
  ctx.clip(shape)
  for (const { kind, boxes } of panels) {
    ctx.globalAlpha = opacity[kind]
    for (const region of boxes) ctx.drawImage(lit, ...region, ...region)
  }
  ctx.restore()
}

// Light the entry and panes as a visitor arrives, preserving their painted
// texture and the current season. Draw before anyone on the doorstep.
function welcome(ctx: Context, panels: Panel[], shape: Path2D, strength: number) {
  ctx.save()
  ctx.clip(shape)
  ctx.globalCompositeOperation = 'screen'
  for (const { kind, boxes } of panels) {
    if (kind !== 'entrance' && kind !== 'window') continue
    for (const [x, y, w, h] of boxes) {
      const door = kind === 'entrance'
      const light = ctx.createLinearGradient(0, y, 0, y + h)
      light.addColorStop(0, '#ff761500')
      light.addColorStop(1, door ? '#ffce71' : '#ff993e')
      ctx.globalAlpha = strength * (door ? 0.61 : 0.34)
      ctx.fillStyle = light
      ctx.fillRect(x, y, w, h)
      if (door) {
        ctx.fillStyle = '#fff4b3'
        ctx.fillRect(x, y + h - 2, w, 2)
      }
    }
  }
  ctx.restore()
}

export async function townLayers(area: Zone, source: HTMLImageElement, classic = false) {
  const objects = layers[area]
  let scene: CanvasImageSource = source
  if (objects.some((o) => o.source.x !== o.stop.x || o.source.y !== o.stop.y)) {
    const ground = picture('/assets/town/' + area + '-ground.webp')
    await ground.decode()
    const canvas = document.createElement('canvas')
    canvas.width = TOWN_SIZE.width
    canvas.height = TOWN_SIZE.height
    composeTown(canvas.getContext('2d')!, source, ground, objects)
    scene = canvas
  }
  const masks = objects
    .filter((item) => item.occludes)
    .map((item) => ({
      item,
      shape: path(item.cutout),
      panels: classic ? [] : architecture(item),
    }))
  function occlude(ctx: Context, lit: CanvasImageSource, actors: readonly Point[], player: Point) {
    let cursor = 0
    return (y: number) => {
      while (cursor < masks.length && masks[cursor].item.baseline <= y) {
        const { item, shape, panels } = masks[cursor++]
        const passing = behind(item, player)
        if (actors.some((p) => behind(item, p))) {
          if (passing && panels.length) reveal(ctx, lit, panels, shape)
          else foreground(ctx, lit, shape, passing ? 0.25 : 1)
        }
        if (!passing && panels.length && 'windows' in item) {
          const strength = 1 - distance(item.stop, player) / 94
          if (strength > 0) welcome(ctx, panels, shape, strength)
        }
      }
    }
  }
  return { scene, occlude }
}
