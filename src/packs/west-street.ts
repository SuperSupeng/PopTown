// Positions are foot anchors in the 1672 × 941 courtyard painting.
import { makePaths, type Point } from './walk-map'
export { distance, type Point } from './walk-map'
export const WEST_SIZE = { width: 1672, height: 941 }
export const ARRIVAL = { x: 756, y: 735 }
export const WEST_STOPS = {
  coffee: { x: 252, y: 303, shop: 'sunbeam-coffee' },
  vinyl: { x: 1194, y: 611, shop: 'nightbreeze-vinyl' },
  photo: { x: 272, y: 813, shop: 'snapbox-polaroid' },
  pier: { x: 1200, y: 813, spot: 'harbor_pier' },
  bridge: { x: 1040, y: 192 },
} as const
export type WestStop = keyof typeof WEST_STOPS
export const stopNames = Object.keys(WEST_STOPS) as WestStop[]
export type WestAction = Exclude<WestStop, 'bridge'>

export function hitWest(p: Point): WestAction | undefined {
  const inside = (x: number, y: number, w: number, h: number) =>
    p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h
  if (inside(133, 89, 476, 232) || inside(301, 55, 202, 40)) return 'coffee'
  if (inside(1090, 315, 382, 270) || inside(1212, 202, 233, 134) ||
      inside(1470, 367, 85, 86) || inside(1272, 491, 236, 115)) return 'vinyl'
  if (inside(208, 567, 233, 224) || inside(267, 514, 120, 59)) return 'photo'
  if (inside(1132, 794, 117, 46) || inside(1254, 655, 157, 76) || inside(1368, 795, 161, 86)) return 'pier'
}

// Walkable polygons inset from the curbs. Overlapping ends connect adjacent
// paths. Draw the north and south halves separately to leave the tree island out.
const ground = [
  // South gate, south arc and right bend
  [665,924, 662,810, 613,739, 536,683, 458,647, 452,600, 489,599,
    578,644, 672,674, 785,685, 893,670, 935,645, 970,592, 979,525,
    1002,453, 1045,448, 1032,553, 1045,599, 1103,622, 1096,654,
    970,692, 870,733, 801,793, 761,845, 758,924],
  // West curve and terrace stairs
  [462,634, 418,563, 341,511, 335,478, 358,443, 365,403, 404,403,
    479,421, 602,382, 621,419, 505,459, 446,500, 467,562, 514,615, 495,646],
  [348,315, 410,314, 418,423, 354,435],
  [215,294, 275,291, 329,307, 405,319, 405,339, 344,333, 314,319, 219,312],
  // Northern path behind the crown
  [479,419, 593,382, 719,332, 884,307, 926,293, 992,296, 974,358,
    1045,427, 1043,484, 1002,492, 951,419, 851,379, 702,385, 565,429, 491,450],
  // Bridge, including its stone approach
  [888,328, 952,279, 988,239, 991,211, 1026,164, 1095,143,
    1155,126, 1214,113, 1224,125, 1143,163, 1070,177, 1040,226, 1029,262, 961,344],
  // Record store and lane to the east
  [1001,608, 1080,622, 1146,620, 1160,601, 1258,600, 1278,621, 1480,620,
    1533,604, 1565,554, 1553,495, 1505,463, 1543,463, 1598,514, 1599,566,
    1561,609, 1491,633, 1201,642, 1076,660, 1015,678],
  // Stepping stones south of the camera kiosk
  [657,753, 612,766, 541,785, 508,842, 474,878, 361,863, 273,830, 242,822,
    249,804, 327,807, 402,836, 466,843, 485,817, 502,755, 561,736, 616,707],
  // Pier entrance, space in front of bench and stairs
  [1172,629, 1221,627, 1237,703, 1273,733, 1408,732, 1468,696,
    1497,707, 1411,752, 1306,763, 1253,758, 1212,824, 1174,818, 1195,746, 1170,708],
]

export const westPaths = makePaths(WEST_SIZE, ground)
export const { canWalk, clearPath, route: westRoute } = westPaths
