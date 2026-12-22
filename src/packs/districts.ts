import { inside, rect } from './neighborhoods'
import type { TRAIL_PLACES } from '../../shared/places.mjs'
import { TOWN_STOPS, townPaths } from './harbor-town'
import { makePaths, type Point } from './walk-map'

export type Zone = 'bay' | 'commons' | 'valley'
export const zoneNames = {
  bay: { zh: '樱花海湾', en: 'Cherry Bay' },
  commons: { zh: '溪畔工坊', en: 'Commons' },
  valley: { zh: '竹泉山谷', en: 'Bamboo Falls' },
}
// prettier-ignore
export const rooms = {
  office: { x:451,y:378, area:'commons', name:{zh:'共享办公室', en:'Coworking studio'} },
  library: { x:1315,y:347, area:'commons', name:{zh:'溪畔图书馆', en:'Library'} },
  diner: { x:464,y:786, area:'commons', name:{zh:'日光小食堂', en:'Sunlit diner'} },
  games: { x:1239,y:798, area:'commons', name:{zh:'桌游客厅', en:'Games lounge'} },
  zen: { x:835,y:350, area:'valley', name:{zh:'听瀑冥想堂', en:'Meditation hall'} },
  yoga: { x:257,y:456, area:'valley', name:{zh:'临水瑜伽台', en:'Yoga deck'} },
  gym: { x:1454,y:426, area:'valley', name:{zh:'山间健身房', en:'Gym'} },
} as const
export type RoomKey = keyof typeof rooms
export type Destination = (typeof TRAIL_PLACES)[number]
export const allStops = { ...TOWN_STOPS, ...rooms }
export function areaOf(key: Destination): Zone {
  const loc = allStops[key]
  return 'area' in loc ? loc.area : 'bay'
}
export const campusSize = { width: 1672, height: 941 }

// prettier-ignore
const roofs:Record<RoomKey,number[]>={
  office:[147,218,190,156,172,144,202,30,552,47,634,144,606,354,520,353,504,380,390,380,373,355,146,320],
  library:[1086,187,1110,84,1398,76,1484,159,1455,308,1364,323,1354,350,1267,350,1255,317,1108,299],
  diner:[136,628,241,529,582,529,634,621,619,771,525,778,510,792,419,792,402,774,160,753],
  games:[1006,640,1075,559,1234,511,1448,546,1498,622,1464,763,1300,784,1296,802,1185,802,1180,778,1033,772],
  zen:[610,172,835,16,1053,174,1013,320,912,323,889,355,773,355,760,321,648,308],
  yoga:[28,435,62,319,335,278,352,393,457,443,160,507],
  gym:[1193,290,1395,166,1517,107,1641,205,1651,432,1406,437,1210,410]
}
// prettier-ignore
export const paths = {
  bay: townPaths,
  commons: makePaths(campusSize, [
    [72,346,86,191,158,141,233,381,550,374,662,317,779,230,814,86,857,86,891,135,931,255,1035,304,1113,354,1347,338,1482,301,1536,189,1579,280,1528,371,1306,456,1458,521,1547,565,1575,741,1413,833,1063,849,813,849,538,825,208,809,84,746,41,557,171,468,252,449,261,419,125,395],
    rect(744,786,889,928),rect(249,361,596,457),rect(1174,322,1391,390),
    rect(183,373,400,398),rect(624,165,907,397),rect(758,84,885,281)
  ],[rect(142,115,612,358),rect(1105,199,1464,320),rect(134,552,627,770),rect(1014,563,1483,775),
    rect(854,423,930,459),rect(935,368,1042,470),rect(638,226,764,272),rect(206,397,305,453)]),
  valley: makePaths(campusSize, [
    [86,551,414,505,500,421,464,336,522,270,609,279,674,367,1015,360,1180,246,1216,273,1174,387,1231,425,1583,407,1596,496,1254,561,1100,659,906,740,727,745,502,588,227,577],
    [643,930,724,698,901,698,956,930],
    rect(778,248,893,401),rect(170,436,390,513),rect(1434,409,1488,484),
    [143,466,352,402,423,452,353,539,171,559],rect(455,374,549,529)
  ],[[665,592,730,541,832,512,932,525,989,567,905,613,813,624,728,612],rect(1334,405,1392,453)])
}

// Both directions of every crossing have distinct arrival points. They lie
// far enough inside the trail that standing still cannot send anyone back.
export const exits = {
  bay: { commons: { x: 410, y: 68 }, valley: { x: 1573, y: 90 } },
  commons: { bay: { x: 813, y: 906 }, valley: { x: 836, y: 112 } },
  valley: { commons: { x: 802, y: 899 }, bay: { x: 508, y: 342 } },
}
export function passage(from: Zone, to: Zone): Point {
  return (exits[from] as Partial<Record<Zone, Point>>)[to]!
}
// Keep signs off the path a walker takes when arriving from the other side.
export function trailSign({ x, y }: Point): Point {
  return { x: x > 1500 ? x : x + 81, y: y < 160 ? y + 70 : y > 750 ? y - 60 : y - 24 }
}
export function entrance(area: Zone, from: Zone) {
  if (area === 'bay') return from === 'commons' ? { x: 421, y: 135 } : { x: 1590, y: 153 }
  if (area === 'commons') return from === 'bay' ? { x: 813, y: 819 } : { x: 834, y: 196 }
  return from === 'commons' ? { x: 805, y: 809 } : { x: 534, y: 418 }
}
export function hitRoom(area: Zone, point: Point): RoomKey | undefined {
  return (Object.keys(rooms) as RoomKey[]).find(
    (key) => rooms[key].area === area && inside(point, roofs[key]),
  )
}
