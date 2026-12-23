import { rooms, type Station } from './rooms'
import type { Destination } from '../../../packs/districts'
import { rect } from '../../../packs/neighborhoods'
import { distance, makePaths, type Point } from '../../../packs/walk-map'
import { palettes, furnitureKinds } from '../../../../shared/decor.mjs'

export { palettes, furnitureKinds }

export const roomSize = { width: 816, height: 612 }
export const threshold = { x: 408, y: 588 }
export const welcome = { x: 408, y: 508 }
export const counter = { x: 408, y: 286 }

export type FurnitureKind = (typeof furnitureKinds)[number]
export type Decor = {
  palette: (typeof palettes)[number]
  furniture: { kind: FurnitureKind; slot: number }[]
}

type Style = [Decor['palette'], ...FurnitureKind[]]
// Slots run across the room in pairs from the back to the doorway.
const presets = {
  coffee: ['honey', 'plant', 'shelf', 'table', 'table', 'chair', 'plant'],
  vinyl: ['indigo', 'shelf', 'lamp', 'chair', 'rug', 'plant', 'chair'],
  photo: ['rose', 'lamp', 'shelf', 'rug', 'chair', 'plant', 'lamp'],
  clay: ['honey', 'shelf', 'shelf', 'table', 'rug', 'plant', 'lamp'],
  beads: ['rose', 'shelf', 'plant', 'table', 'chair', 'lamp', 'shelf'],
  tea: ['sage', 'plant', 'lamp', 'table', 'table', 'plant', 'plant'],
  arcade: ['indigo', 'lamp', 'lamp', 'rug', 'chair', 'chair', 'rug'],
  hall: ['indigo', 'shelf', 'shelf', 'chair', 'chair', 'plant', 'plant'],
  stage: ['rose', 'plant', 'lamp', 'chair', 'chair', 'chair', 'chair'],
  office: ['sage', 'shelf', 'plant', 'chair', 'table', 'lamp', 'chair'],
  library: ['sage', 'shelf', 'shelf', 'lamp', 'shelf', 'chair', 'chair'],
  diner: ['honey', 'shelf', 'lamp', 'table', 'table', 'table', 'chair'],
  games: ['indigo', 'shelf', 'shelf', 'table', 'table', 'rug', 'rug'],
  zen: ['sage', 'plant', 'plant', 'rug', 'rug', 'lamp', 'lamp'],
  gym: ['honey', 'lamp', 'plant', 'rug', 'rug', 'chair', 'shelf'],
} satisfies Partial<Record<Destination, Style>>
export type InteriorSite = keyof typeof presets
export function hasInterior(key: string): key is InteriorSite {
  return Object.hasOwn(presets, key)
}

export function defaultDecor(site: Destination): Decor {
  const [palette, ...types]: Style = presets[hasInterior(site) ? site : 'coffee']
  return { palette, furniture: types.map((kind, slot) => ({ kind, slot })) }
}

// Source rectangles are derived from the same dimensions used to draw the
// objects. The physical depth is the footprint of the legs on the floor.
const sizes: Record<FurnitureKind, [width: number, height: number, depth: number]> = {
  chair: [95, 104, 46],
  plant: [89, 110, 37],
  table: [119, 103, 54],
  lamp: [52, 119, 30],
  shelf: [112, 119, 33],
  rug: [174, 80, 0],
}
export type Fixture = Point & {
  kind: FurnitureKind
  slot: number
  width: number
  height: number
  depth: number
  approach: Point
}
export type IndoorTarget =
  | { key: 'counter'; at: Point }
  | { key: 'station'; at: Point; spot: Station }
  | { key: 'exit'; at: Point }
  | { key: 'fixture'; at: Point; item: Fixture }
export type Floorplan = ReturnType<typeof floorplan>
export function floorplan(site: Destination, decor?: Decor) {
  const scene = !decor && hasInterior(site) ? rooms[site] : undefined
  const stations = scene?.stations ?? []
  const style = decor ?? defaultDecor(site)
  const items = scene ? scene.props.map(([kind], slot) => ({ kind, slot })) : style.furniture
  const furniture: Fixture[] = []
  const filled = new Set<number>()
  for (const { slot, kind } of items) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= 6 || filled.has(slot) || !Object.hasOwn(sizes, kind))
      continue
    filled.add(slot)
    const x = scene?.props[slot][1] ?? (slot % 2 === 0 ? 165 : 651)
    const y = scene?.props[slot][2] ?? 291 + Math.floor(slot / 2) * 117
    const [width, height, depth] = sizes[kind]
    const approach =
      kind === 'rug'
        ? { x, y: y - 21 }
        : kind === 'chair'
          ? { x, y: y + 14 }
          : { x: x + (x < 408 ? 1 : -1) * (Math.ceil(width / 2) + 30), y: y - Math.floor(depth / 4) }
    furniture.push({ kind, slot, x, y, width, height, depth, approach })
  }
  furniture.sort((a, b) => a.y - b.y)
  const blocked = furniture
    .filter((f) => f.depth)
    .map((f) => {
      const half = f.kind === 'lamp' ? 31 : f.kind === 'plant' ? 39 : f.width / 2 + 9
      return rect(f.x - half, f.y - f.depth, f.x + half, f.y + 7)
    })
  const paths = makePaths(
    roomSize,
    [rect(52, 238, 765, 555), rect(353, 541, 464, 601)],
    scene
      ? [
          ...stations
            .filter((s) => s.depth)
            .map((s) => rect(s.x - s.width / 2 - 5, s.y - s.depth, s.x + s.width / 2 + 5, s.y + 5)),
          ...blocked,
        ]
      : [rect(269, 193, 548, 275), ...blocked],
  )
  const door: IndoorTarget = { key: 'exit', at: threshold }
  const desk: IndoorTarget = { key: 'counter', at: counter }
  const targets: IndoorTarget[] = [
    ...(scene ? stations.map((spot) => ({ key: 'station' as const, spot, at: spot.approach })) : [desk]),
    door,
    ...furniture.map((item) => ({ key: 'fixture' as const, item, at: item.approach })),
  ]
  function select(p: Point): IndoorTarget | undefined {
    if (Math.abs(p.x - threshold.x) < 75 && p.y >= 543) return door
    if (!scene && Math.abs(p.x - counter.x) < 139 && p.y >= 97 && p.y <= 270) return desk
    return targets
      .filter((t) => {
        const f = t.key === 'fixture' ? t.item : t.key === 'station' ? t.spot : undefined
        if (
          t.key === 'station' &&
          Math.hypot(p.x - (t.spot.x + t.spot.width * 0.33), p.y - (t.spot.y - t.spot.height)) <= 17
        )
          return true
        return f && Math.abs(f.x - p.x) <= f.width / 2 && p.y > f.y - f.height && p.y <= f.y + 8
      })
      .sort((a, b) => b.at.y - a.at.y)[0]
  }
  function nearby(p: Point) {
    const proximity = (t: IndoorTarget) => {
      if (t.key === 'exit') return distance(t.at, p)
      if (t.key === 'station' && distance(t.at, p) < 32) return 0
      const f =
        t.key === 'counter'
          ? { x: 408, y: 265, width: 227, depth: 60 }
          : t.key === 'station'
            ? t.spot
            : t.item
      const dx = Math.max(0, Math.abs(f.x - p.x) - f.width / 2)
      const dy = Math.max(0, p.y - f.y, f.y - (f.depth || 40) - p.y)
      return Math.hypot(dx, dy)
    }
    return targets
      .filter((t) => proximity(t) < (t.key === 'counter' ? 75 : 58))
      .sort(
        (a, b) => (distance(p, a.at) < 1 ? -1 : proximity(a)) - (distance(p, b.at) < 1 ? -1 : proximity(b)),
      )[0]
  }
  return { scene, stations, paths, furniture, targets, select, nearby, palette: style.palette }
}
