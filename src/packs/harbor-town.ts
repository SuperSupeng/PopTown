import { inside, rect } from './neighborhoods'
import { makePaths, type Point } from './walk-map'

export const TOWN_SIZE = { width: 1672, height: 941 }
export const TOWN_ARRIVAL = { x: 830, y: 766 }
export const TOWN_STOPS = {
  coffee: { x: 147, y: 398, shop: 'sunbeam-coffee' },
  vinyl: { x: 519, y: 414, shop: 'nightbreeze-vinyl' },
  photo: { x: 135, y: 640, shop: 'snapbox-polaroid' },
  gacha: { x: 442, y: 635, shop: 'oddities-gacha' },
  clay: { x: 1238, y: 402, shop: 'clay-studio' },
  beads: { x: 1190, y: 639, shop: 'perler-studio' },
  tea: { x: 1514, y: 395, shop: 'sakura-tea' },
  arcade: { x: 1477, y: 635, shop: 'pixel-arcade' },
  fountain: { x: 837, y: 557, spot: 'wishing_fountain' },
  hall: { x: 845, y: 378, name: { zh: '市政厅 · 小镇报', en: 'Town Hall · Gazette' } },
  board: { x: 1015, y: 516, spot: 'bulletin_board' },
  picnic: { x: 369, y: 137, spot: 'picnic_glade', facing: 'left' },
  stage: { x: 1335, y: 162, spot: 'street_stage', facing: 'right' },
  camp: { x: 249, y: 829, spot: 'campfire', facing: 'left' },
  pier: { x: 1082, y: 839, spot: 'harbor_pier', facing: 'down' },
  gate: { x: 832, y: 826, name: { zh: '海湾门楼', en: 'Harbor gate' } },
  lighthouse: { x: 1479, y: 684, name: { zh: '灯塔观景处', en: 'Lighthouse overlook' } },
} as const
export type TownStop = keyof typeof TOWN_STOPS

// Facades have their own silhouettes. A click on a roof, window or shopkeeper
// goes to the same foot anchor as a visit from the guide.
// prettier-ignore
const targets: [TownStop, ...number[]][] = [
  ['hall', 660,225, 748,151, 807,146, 804,111, 852,63, 904,107, 903,151, 977,149, 1031,226, 1009,330, 915,348, 907,368, 783,368, 755,335, 670,311],
  ['coffee', 23,284, 83,197, 185,186, 291,240, 315,355, 185,389, 37,371],
  ['vinyl', 369,301, 429,246, 548,245, 610,316, 569,363, 571,401, 406,402, 378,378],
  ['clay',1085,292,1214,208,1290,193,1305,263,1366,297,1355,364,1225,389,1098,366],
  ['tea',1413,281,1523,205,1613,254,1642,351,1604,383,1423,365],
  ['photo',36,530,84,485,143,482,178,524,184,623,42,625],
  ['gacha',403,542,417,518,444,511,470,536,464,612,407,611],
  ['beads',1094,517,1173,445,1289,444,1345,510,1332,604,1225,624,1097,610],
  ['arcade',1383,512,1445,458,1595,464,1621,510,1604,603,1400,617],
  ['fountain',776,499,814,488,820,451,842,441,858,467,867,488,903,506,896,531,787,535],
  ['board',955,401,1059,400,1055,499,961,489],
  ['picnic',194,109,354,115,378,173,222,179],
  ['stage',1324,39,1442,10,1578,52,1570,151,1330,151],
  ['camp',35,728,164,710,192,787,272,811,255,843,55,845],
  ['pier',1099,782,1196,787,1196,835,1099,849],
  ['gate',708,677,750,649,942,666,939,790,891,805,892,710,759,710,759,804,861,806,861,845,745,846,730,725],
  ['lighthouse',1462,668,1584,638,1628,838,1537,852,1519,750,1460,726],
]

export function hitTown(point: Point) {
  for (const [key, ...shape] of targets) if (inside(point, shape)) return key
}

// prettier-ignore
const paths: number[][] = [
  [18,375,211,356,298,288,321,306,558,230,601,218,649,291,721,353,943,344,1056,230,1110,214,1327,273,1414,281,1638,345,1643,607,1583,648,1476,697,1164,705,996,696,946,689,926,810,728,814,712,700,357,681,32,643],
  rect(774,337,913,394),rect(686,780,935,856),rect(331,819,1156,845),
  rect(79,790,286,848),rect(944,818,1182,839),
]
// prettier-ignore
const obstacles = [
  rect(19,206,292,380),rect(379,246,566,396),rect(1090,236,1350,374),
  rect(1417,246,1610,371),rect(45,541,177,627),rect(405,549,466,616),
  rect(1103,503,1330,616),rect(1395,509,1604,614),rect(653,243,1027,346),
  rect(779,477,898,535),rect(820,459,854,488),rect(963,423,1055,499),rect(239,499,295,584),
  rect(666,521,729,546),rect(948,522,1003,545),rect(629,495,650,536),
  rect(351,359,365,389),rect(1373,384,1395,412),rect(728,709,774,806),rect(888,716,924,806),
]
function lane(radius: number, ...p: number[]) {
  for (let i = 0; i < p.length - 2; i += 2) {
    const x = p[i],
      y = p[i + 1],
      u = p[i + 2],
      v = p[i + 3]
    const k = radius / Math.hypot(u - x, v - y)
    const a = (v - y) * k,
      b = (x - u) * k
    paths.push([x + a, y + b, u + a, v + b, u - a, v - b, x - a, y - b])
    paths.push([x - radius, y, x, y - radius, x + radius, y, x, y + radius])
  }
  const x = p.at(-2)!,
    y = p.at(-1)!
  paths.push([x - radius, y, x, y - radius, x + radius, y, x, y + radius])
}

// Stone bridges, trails and bank on each side of the river.
lane(18, 613, 342, 573, 257, 612, 219, 550, 186, 504, 153, 444, 164, 418, 136, 450, 93, 402, 62)
lane(21, 431, 144, 370, 145, 307, 151, 249, 147)
lane(
  18,
  1029,
  359,
  1081,
  274,
  1048,
  218,
  1107,
  187,
  1154,
  147,
  1216,
  154,
  1239,
  190,
  1296,
  218,
  1342,
  178,
  1440,
  155,
  1540,
  181,
  1596,
  145,
  1572,
  84,
)
lane(24, 1242, 191, 1295, 169, 1356, 169, 1509, 173, 1550, 173)
lane(15, 1355, 173, 1369, 119)
lane(13, 1565, 180, 1593, 156)
lane(24, 308, 823, 272, 822, 235, 835)
lane(12, 267, 829, 335, 835)
lane(17, 1091, 833, 1163, 813)
export const townPaths = makePaths(TOWN_SIZE, paths, obstacles)
