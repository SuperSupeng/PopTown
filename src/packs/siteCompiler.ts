import type { TRAIL_PLACES } from '../../shared/places.mjs'
import type { Facing, LocalizedText, TownSpotId } from '../../shared/street'
import { inside, rect } from './neighborhoods'
import type { Point } from './walk-map'

export type Zone = 'bay' | 'commons' | 'valley'
export type Destination = (typeof TRAIL_PLACES)[number]
export type Light = [x: number, y: number, radius: number, height?: number, color?: string]
export type WindowBox = [x: number, y: number, width: number, height: number]
type Offset = [dx: number, dy: number]
type Stop = Point & { area?: Zone; facing?: Facing; name?: LocalizedText; shop?: string; spot?: TownSpotId }
type SiteKind = Exclude<Destination, 'gate' | 'picnic' | 'camp' | 'yoga'> | 'arch' | 'mat' | 'fire'
type SiteModel = Point & { kind: SiteKind; w: number; h: number; thickness?: number }

// The foot anchor in the source painting is the local origin. A cutout
// follows the paint including trim and overhangs. A roof is a simpler hit
// target, while footprints block walking at ground level.
export type SiteDefinition = {
  source: Stop
  roof: number[]
  cutout: number[]
  /** A walkable deck or mat is painted under the actors. */
  occludes?: boolean
  footprints?: number[][]
  model: SiteModel
  artwork?: Offset
  /** Street-level artwork distance from centre, as a fraction of facade width. */
  artworkInset?: number
  sign?: Offset
  lights?: Light[]
  windows?: WindowBox[]
}

export function building(
  kind: SiteKind,
  w: number,
  h: number,
  thickness: number,
  setback = 82,
  x = 0,
): SiteModel {
  return { kind, w, h, thickness, x, y: -setback }
}

function offsetPolygon(vertices: number[], origin: Point) {
  if (vertices.length < 6 || vertices.length % 2 || !vertices.every(Number.isFinite))
    throw new Error('Invalid site polygon')
  return vertices.map((v, i) => v + (i % 2 ? origin.y : origin.x))
}

function boundsOf(vertices: number[]) {
  const xs = vertices.filter((_, i) => i % 2 === 0)
  const ys = vertices.filter((_, i) => i % 2 === 1)
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
}

type PropKind = 'cherry' | 'oak' | 'seat' | 'lamp' | 'mill'
export type PropDefinition = {
  source: Point & { area: Zone }
  cutout: number[]
  occludes?: boolean
  model: Point & { kind: PropKind; w: number; h: number }
  footprints?: number[][]
  lights?: Light[]
}

export function placeProp<K extends string, T extends PropDefinition | SiteDefinition>(
  key: K,
  local: T,
  origin: Point = local.source,
) {
  const { x, y } = origin
  const area = local.source.area ?? 'bay'
  const stop = { ...local.source, x, y }
  const source = { x: local.source.x, y: local.source.y }
  const cutout = offsetPolygon(local.cutout, stop)
  const model = { ...local.model, x: x + local.model.x, y: y + local.model.y } as T['model']
  const thickness = 'thickness' in model ? model.thickness : undefined
  if (
    ![x, y, model.x, model.y, model.w, model.h].every(Number.isFinite) ||
    model.w <= 0 ||
    model.h <= 0 ||
    (thickness !== undefined && (!Number.isFinite(thickness) || thickness <= 0))
  )
    throw new Error('Invalid site model ' + key)
  const footprints = (local.footprints ?? []).map((p) => offsetPolygon(p, stop))
  // Buildings on inaccessible terrain must stay solid when moved onto a
  // walkable patch. Include the wall volume as well as its larger plinth.
  if (thickness) {
    const { x, y, w } = model
    footprints.push(rect(x - w / 2, y - thickness, x + w / 2, y))
  }
  const lights = (local.lights ?? []).map<Light>(([dx, dy, ...style]) => [x + dx, y + dy, ...style])
  return {
    key,
    area,
    id: area + '.' + key + '.01',
    source,
    stop,
    local,
    model,
    cutout,
    cutoutBounds: boundsOf(cutout),
    occludes: local.occludes ?? true,
    footprints,
    lights,
  }
}

export function placeSite(key: Destination, local: SiteDefinition, origin: Point = local.source) {
  const placed = placeProp(key, local, origin)
  const { x, y } = placed.stop
  const model = { ...placed.model, stop: key }
  const roof = offsetPolygon(local.roof, placed.stop)
  const at = ([dx, dy]: Offset) => ({ x: x + dx, y: y + dy })
  const windows = (local.windows ?? []).map<WindowBox>(([dx, dy, w, h]) => [x + dx, y + dy, w, h])

  // A street-level exhibit on a wall must be in front of its surface and
  // clear of the doorway. Open-air venues use the edges of the path.
  const slot = (side: -1 | 1) => {
    if (!model.thickness) return at([side * 37, -13])
    const fraction = side === -1 ? (local.artworkInset ?? 0.235) : 0.235
    return { x: model.x + side * Math.min(42, model.w * fraction), y: model.y + 8 }
  }
  return {
    ...placed,
    model,
    roof,
    bounds: boundsOf(roof),
    windows,
    slots: {
      map: { place: at(local.sign ?? [0, 32]), artwork: at(local.artwork ?? [0, -115]) },
      eye: { place: slot(1), artwork: slot(-1) },
    },
  }
}
export type Site = ReturnType<typeof placeSite>

// Compile once per layout. Preserve the original key-specific stop shape for
// the existing tour, NPC schedules, shop links, and main-street adapters.
export function compileSites<T extends Record<string, SiteDefinition>>(
  definitions: T & Record<Exclude<keyof T, Destination>, never>,
  origins: Partial<Record<keyof T, Point>> = {},
) {
  type Key = keyof T & Destination
  const keys = Object.keys(definitions) as Key[]
  const sites = {} as Record<Key, Site>
  const stops = {} as { [K in Key]: T[K]['source'] }
  for (const key of keys) {
    const site = placeSite(key, definitions[key], origins[key])
    sites[key] = site
    stops[key] = site.stop as T[Key]['source']
  }
  const footprints = (area: Zone) =>
    keys.filter((k) => sites[k].area === area).flatMap((k) => sites[k].footprints)
  function hit(p: Point, area: Zone) {
    for (const key of keys) {
      const site = sites[key]
      if (site.area !== area) continue
      const b = site.bounds
      if (p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom && inside(p, site.roof))
        return key
    }
  }
  return { sites, stops, footprints, hit }
}
