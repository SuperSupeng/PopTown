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
  office: { x:488, y:340, area:'commons', name:{zh:'共享办公室', en:'Coworking studio'} },
  library: { x:1251, y:379, area:'commons', name:{zh:'溪畔图书馆', en:'Library'} },
  diner: { x:519, y:701, area:'commons', name:{zh:'日光小食堂', en:'Sunlit diner'} },
  games: { x:1201, y:757, area:'commons', name:{zh:'桌游客厅', en:'Games lounge'} },
  zen: { x:841, y:396, area:'valley', name:{zh:'听瀑冥想堂', en:'Meditation hall'} },
  yoga: { x:305, y:502, area:'valley', name:{zh:'临水瑜伽台', en:'Yoga deck'} },
  gym: { x:1328, y:538, area:'valley', name:{zh:'山间健身房', en:'Gym'} },
} as const
export type RoomKey = keyof typeof rooms
export type Destination = (typeof TRAIL_PLACES)[number]
export const allStops = { ...TOWN_STOPS, ...rooms }
export function areaOf(key: Destination): Zone {
  const loc = allStops[key]
  return 'area' in loc ? loc.area : 'bay'
}
export const campusSize = { width: 1672, height: 941 }
const box = (x: number, y: number, w: number, h: number) => [x, y, x + w, y, x + w, y + h, x, y + h]
export const paths = {
  bay: townPaths,
  commons: makePaths(campusSize, [
    box(808, 103, 56, 798),
    box(100, 467, 1488, 27),
    box(238, 827, 1200, 24),
    box(432, 393, 93, 89),
    box(272, 393, 425, 18),
    box(467, 268, 51, 140),
    box(309, 253, 377, 18),
    box(283, 284, 29, 116),
    box(669, 268, 28, 132),
    box(1152, 394, 94, 86),
    box(1088, 379, 329, 24),
    box(1243, 297, 33, 99),
    box(959, 275, 355, 21),
    box(1079, 284, 30, 105),
    box(936, 294, 22, 69),
    box(1297, 380, 148, 19),
    box(431, 751, 98, 90),
    box(273, 751, 404, 18),
    box(493, 683, 50, 79),
    box(362, 680, 29, 82),
    box(293, 679, 416, 15),
    box(1157, 751, 86, 91),
    box(1073, 752, 332, 19),
    box(1069, 660, 27, 102),
    box(1327, 669, 17, 93),
    box(1122, 620, 186, 18),
    box(1286, 622, 51, 49),
  ]),
  valley: makePaths(campusSize, [
    box(771, 678, 127, 239),
    box(722, 649, 225, 52),
    [732, 697, 611, 633, 607, 557, 717, 494, 791, 505, 675, 571, 672, 613, 780, 660],
    [922, 690, 1059, 621, 1056, 551, 940, 494, 893, 513, 989, 568, 986, 611, 899, 668],
    box(715, 494, 243, 29),
    box(766, 393, 143, 116),
    box(685, 371, 316, 34),
    [674, 575, 524, 501, 460, 518, 453, 468, 528, 456, 709, 524],
    [984, 572, 1134, 495, 1225, 525, 1226, 555, 1124, 538, 1012, 598],
    box(100, 474, 396, 50),
    box(1203, 517, 178, 36),
    [528, 491, 520, 425, 559, 363, 574, 366, 548, 426, 565, 479],
    [1113, 502, 1116, 444, 1095, 381, 1116, 386, 1145, 447, 1137, 495],
  ]),
}

export const exits = {
  bay: { commons: { x: 415, y: 88 }, valley: { x: 1525, y: 85 } },
  commons: { bay: { x: 836, y: 892 }, valley: { x: 836, y: 132 } },
  valley: { commons: { x: 836, y: 890 }, bay: { x: 558, y: 383 } },
}
export function passage(from: Zone, to: Zone): Point {
  return (exits[from] as Partial<Record<Zone, Point>>)[to]!
}
export function hitRoom(area: Zone, { x, y }: Point): RoomKey | undefined {
  if (area === 'commons') {
    if (y > 102 && y < 431) {
      if (x > 161 && x < 780) return 'office'
      if (x > 900 && x < 1541) return 'library'
    }
    if (y > 504 && y < 780) {
      if (x < 775) return 'diner'
      if (x > 900) return 'games'
    }
  }
  if (area === 'valley') {
    if (y > 91 && y < 429 && x > 591 && x < 1087) return 'zen'
    if (x < 500 && y > 310 && y < 563) return 'yoga'
    if (x > 1150 && y > 268 && y < 561) return 'gym'
  }
}
