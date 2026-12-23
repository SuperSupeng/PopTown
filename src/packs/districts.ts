import { rect } from './neighborhoods'
import { propFootprints } from './sceneProps'
import { TOWN_ARRIVAL, TOWN_SIZE, townPaths } from './harbor-town'
import { campus, sites } from './siteLayout'
import type { Destination, Zone } from './siteCompiler'
import { distance, makePaths, type Point } from './walk-map'

export type { Destination, Zone, Site } from './siteCompiler'
export { props, type SceneProp } from './sceneProps'
export { sites, allStops, areaSites, displayAnchor, siteLights, siteWindows } from './siteLayout'

export const zoneNames = {
  bay: { zh: '樱花海湾', en: 'Cherry Bay' },
  commons: { zh: '溪畔工坊', en: 'Commons' },
  valley: { zh: '竹泉山谷', en: 'Bamboo Falls' },
}
export const rooms = campus.stops
export type RoomKey = keyof typeof rooms
export function areaOf(key: Destination): Zone {
  return sites[key].area
}
export function hitRoom(area: Zone, point: Point): RoomKey | undefined {
  return campus.hit(point, area)
}

export const campusSize = TOWN_SIZE
export const arrivals: Record<Zone, Point> = {
  bay: TOWN_ARRIVAL,
  commons: { x: 836, y: 482 },
  valley: { x: 836, y: 690 },
}

// prettier-ignore
export const paths = {
  bay: townPaths,
  commons: makePaths(campusSize, [
    [72,346,86,191,158,141,233,381,550,374,662,317,779,230,814,86,857,86,891,135,931,255,1035,304,1113,354,1347,338,1482,301,1536,189,1579,280,1528,371,1306,456,1458,521,1547,565,1575,741,1413,833,1063,849,813,849,538,825,208,809,84,746,41,557,171,468,252,449,261,419,125,395],
    rect(744,786,889,928),rect(249,361,596,457),rect(1174,322,1391,390),
    rect(183,373,400,398),rect(624,165,907,397),rect(758,84,885,281)
  ],[...campus.footprints('commons'), ...propFootprints('commons'), rect(206,397,305,453)]),
  valley: makePaths(campusSize, [
    [86,551,414,505,500,421,464,336,522,270,609,279,674,367,1015,360,1180,246,1216,273,1174,387,1231,425,1583,407,1596,496,1254,561,1100,659,906,740,727,745,502,588,227,577],
    [643,930,724,698,901,698,956,930],
    rect(778,248,893,401),rect(170,436,390,513),rect(1434,409,1488,484),
    [143,466,352,402,423,452,353,539,171,559],rect(455,374,549,529)
  ],[...campus.footprints('valley'), ...propFootprints('valley')])
}

// The map sign sits beside the trail. Street-level signs stand at the exit.
export function trailSign({ x, y }: Point): Point {
  // At the eastern boundary the usual right-hand placement would be
  // off-screen. Put the sign on the grass between the stage and tea shop.
  if (x > 1500) return { x: x - 81, y: y + 90 }
  return { x: x + 81, y: y < 160 ? y + 70 : y > 750 ? y - 60 : y - 24 }
}

// Each side of a crossing has an exit, a safe arrival offset and a sign.
// Both cameras use the same id. Arrivals must stay outside the return trigger.
function crossing(to: Zone, x: number, y: number, dx: number, dy: number) {
  const key = 'to_' + to
  const stop = { x, y }
  const sign = trailSign(stop)
  return {
    key,
    to,
    stop,
    sign,
    arrival: { x: x + dx, y: y + dy },
    model: { kind: 'sign' as const, x, y, w: 85, h: 71, stop: key },
    hit: (p: Point) =>
      distance(stop, p) < 32 || (Math.abs(p.x - sign.x) < 62 && Math.abs(p.y - sign.y + 5) < 17),
  }
}
export const crossings = {
  bay: [crossing('commons', 410, 68, 11, 67), crossing('valley', 1573, 90, 17, 63)],
  commons: [crossing('bay', 813, 906, 0, -87), crossing('valley', 836, 112, -2, 84)],
  valley: [crossing('commons', 802, 899, 3, -90), crossing('bay', 508, 342, 26, 76)],
}

function endpoints<T extends Zone>(area: T) {
  return Object.fromEntries(crossings[area].map((c) => [c.to, c.stop])) as Record<Exclude<Zone, T>, Point>
}
export const exits = { bay: endpoints('bay'), commons: endpoints('commons'), valley: endpoints('valley') }

export function passage(from: Zone, to: Zone): Point {
  return crossings[from].find((c) => c.to === to)!.stop
}

export function entrance(area: Zone, from: Zone): Point {
  return crossings[area].find((c) => c.to === from)!.arrival
}
