import type { Facing, LocalizedText, TimeOfDay, TownSpotId } from '../../../shared/street'
import { TOWN_ARRIVAL, TOWN_SIZE, TOWN_STOPS, hitTown, townPaths } from '../../packs/harbor-town'
import { ARRIVAL, WEST_SIZE, WEST_STOPS, hitWest, westPaths } from '../../packs/west-street'
import {
  campusSize,
  exits,
  hitRoom,
  paths,
  rooms,
  trailSign,
  zoneNames,
  type Zone,
} from '../../packs/districts'
import { distance, type Point } from '../../packs/walk-map'
import type { StreetPainter } from './streetActors'

export type Place = Point & {
  to?: Zone
  facing?: Facing
  shop?: string
  spot?: TownSpotId
  name?: LocalizedText
}
export type StreetMap = {
  area?: Zone
  size: typeof WEST_SIZE
  arrival: Point
  stops: Record<string, Place>
  paths: typeof westPaths
  hit: (p: Point) => string | undefined
  load: () => Promise<StreetPainter>
  tour: [Point, TimeOfDay, Facing][]
  speed: number
  stride: number
  tourSpeed: number
  pause: number
  thumbnail: string
}

export const courtyard: StreetMap = {
  size: WEST_SIZE,
  arrival: ARRIVAL,
  paths: westPaths,
  hit: hitWest,
  stops: {
    ...WEST_STOPS,
    bridge: { ...WEST_STOPS.bridge, name: { zh: '溪上石桥', en: 'Stone bridge' } },
    pier: { ...WEST_STOPS.pier, facing: 'down' },
  },
  async load() {
    const { loadWestArt, drawWest } = await import('./westArt')
    const art = await loadWestArt()
    return (ctx, me, p, t, phase, target) => drawWest(ctx, art, me, p, t, phase, target)
  },
  speed: 266,
  stride: 28,
  tourSpeed: 140,
  pause: 2.5,
  thumbnail: '/assets/west/courtyard.webp',
  tour: [
    [WEST_STOPS.coffee, 'day', 'right'],
    [WEST_STOPS.bridge, 'day', 'down'],
    [WEST_STOPS.vinyl, 'sunset', 'right'],
    [WEST_STOPS.pier, 'sunset', 'down'],
    [WEST_STOPS.photo, 'night', 'up'],
    [ARRIVAL, 'night', 'right'],
  ],
}

export const panorama: StreetMap = {
  size: TOWN_SIZE,
  arrival: TOWN_ARRIVAL,
  paths: townPaths,
  hit: hitTown,
  stops: TOWN_STOPS,
  async load() {
    const { loadTownPainter } = await import('../townArt')
    return loadTownPainter()
  },
  speed: 210,
  stride: 18,
  tourSpeed: 148,
  pause: 1.7,
  thumbnail: '/assets/town/bay-walk.webp',
  tour: [
    [TOWN_STOPS.gacha, 'day', 'left'],
    [TOWN_STOPS.photo, 'day', 'up'],
    [TOWN_STOPS.coffee, 'day', 'right'],
    [TOWN_STOPS.vinyl, 'day', 'right'],
    [TOWN_STOPS.picnic, 'day', 'left'],
    [TOWN_STOPS.hall, 'day', 'down'],
    [TOWN_STOPS.stage, 'sunset', 'right'],
    [TOWN_STOPS.clay, 'sunset', 'up'],
    [TOWN_STOPS.tea, 'sunset', 'up'],
    [TOWN_STOPS.arcade, 'sunset', 'left'],
    [TOWN_STOPS.beads, 'night', 'up'],
    [TOWN_STOPS.fountain, 'night', 'up'],
    [TOWN_STOPS.pier, 'night', 'down'],
    [TOWN_STOPS.camp, 'night', 'left'],
    [TOWN_STOPS.gate, 'night', 'up'],
    [TOWN_ARRIVAL, 'day', 'right'],
  ],
}

function district(area: Zone): StreetMap {
  const gates = Object.fromEntries(
    Object.entries(exits[area]).map(([key, p]) => [
      'to_' + key,
      { ...p, name: zoneNames[key as Zone], to: key as Zone },
    ]),
  )
  const local = Object.entries(rooms).filter(([, r]) => r.area === area)
  const stops = area === 'bay' ? TOWN_STOPS : Object.fromEntries(local)
  const tour: StreetMap['tour'] =
    area === 'bay'
      ? panorama.tour
      : local.map(([, r], i) => [r, i < 2 ? 'day' : i === 2 ? 'sunset' : 'night', 'down'])
  return {
    ...panorama,
    area,
    paths: paths[area],
    stops: { ...stops, ...gates },
    tour,
    size: area === 'bay' ? TOWN_SIZE : campusSize,
    arrival: area === 'bay' ? TOWN_ARRIVAL : area === 'commons' ? { x: 836, y: 482 } : { x: 836, y: 690 },
    thumbnail: '/assets/town/' + area + '-walk.webp',
    hit(point) {
      return (
        Object.keys(gates).find((k) => {
          const sign = trailSign(gates[k])
          return (
            distance(gates[k], point) < 32 ||
            (Math.abs(point.x - sign.x) < 62 && Math.abs(point.y - sign.y + 5) < 17)
          )
        }) ?? (area === 'bay' ? hitTown(point) : hitRoom(area, point))
      )
    },
    async load() {
      const { loadTownPainter } = await import('../townArt')
      return loadTownPainter(area)
    },
  }
}
export const districts = { bay: district('bay'), commons: district('commons'), valley: district('valley') }
