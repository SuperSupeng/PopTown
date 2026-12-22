import { makePaths, type Point } from './walk-map'

export const TOWN_SIZE = { width: 1671, height: 941 }
export const TOWN_ARRIVAL = { x: 830, y: 674 }
export const TOWN_STOPS = {
  coffee: { x: 102, y: 367, shop: 'sunbeam-coffee' },
  vinyl: { x: 447, y: 511, shop: 'nightbreeze-vinyl' },
  photo: { x: 84, y: 648, shop: 'snapbox-polaroid' },
  gacha: { x: 480, y: 664, shop: 'oddities-gacha' },
  clay: { x: 1214, y: 453, shop: 'clay-studio' },
  beads: { x: 1177, y: 666, shop: 'perler-studio' },
  tea: { x: 1519, y: 417, shop: 'sakura-tea' },
  arcade: { x: 1469, y: 644, shop: 'pixel-arcade' },
  fountain: { x: 835, y: 576, spot: 'wishing_fountain' },
  hall: { x: 834, y: 354, name: { zh: '市政厅 · 小镇报', en: 'Town Hall · Gazette' } },
  board: { x: 967, y: 511, spot: 'bulletin_board' },
  picnic: { x: 369, y: 137, spot: 'picnic_glade', facing: 'left' },
  stage: { x: 1256, y: 154, spot: 'street_stage', facing: 'right' },
  camp: { x: 302, y: 827, spot: 'campfire', facing: 'left' },
  pier: { x: 1088, y: 816, spot: 'harbor_pier', facing: 'down' },
  gate: { x: 832, y: 826, name: { zh: '海湾门楼', en: 'Harbor gate' } },
  lighthouse: { x: 1554, y: 654, name: { zh: '灯塔观景处', en: 'Lighthouse overlook' } },
} as const
export type TownStop = keyof typeof TOWN_STOPS

// Facades have their own silhouettes. A click on a roof, window or shopkeeper
// goes to the same foot anchor as a visit from the guide.
const targets: [TownStop, ...number[]][] = [
  ['hall', 648,175, 745,134, 785,134, 796,63, 834,24, 879,63, 887,134, 931,134, 1020,204, 982,309, 915,331, 879,360, 766,360, 750,330, 686,321],
  ['fountain', 761,493, 791,448, 795,422, 839,397, 878,425, 879,464, 915,503, 863,551, 788,543],
  ['board', 924,437, 964,416, 1004,433, 1001,501, 927,491],
  ['coffee', 35,283, 75,229, 202,210, 290,242, 309,343, 235,388, 117,383, 38,369],
  ['vinyl', 393,400, 447,307, 579,310, 627,389, 635,431, 592,440, 611,502, 403,499],
  ['photo', 46,524, 92,487, 151,479, 190,539, 170,631, 50,633],
  ['gacha', 442,571, 444,527, 502,515, 532,573, 523,655, 444,653],
  ['clay', 1044,337, 1125,249, 1282,222, 1313,376, 1270,420, 1195,439, 1066,408],
  ['beads', 1076,531, 1146,446, 1272,488, 1300,571, 1262,643, 1103,647],
  ['tea', 1397,289, 1516,211, 1640,280, 1648,402, 1422,405],
  ['arcade', 1350,529, 1410,456, 1550,469, 1600,511, 1585,625, 1376,631],
  ['picnic', 116,16, 346,0, 369,134, 302,170, 186,155],
  ['stage', 1271,43, 1401,12, 1527,51, 1512,186, 1300,198],
  ['camp', 78,741, 240,737, 307,802, 206,848, 95,823],
  ['pier', 1118,748, 1214,717, 1254,852, 1123,819],
  ['gate', 709,700, 802,695, 834,678, 861,695, 950,700, 941,785, 903,811, 857,811, 857,844, 807,844, 807,811, 746,811, 730,785],
  ['lighthouse', 1519,685, 1548,641, 1588,676, 1590,762, 1627,841, 1468,843, 1519,763],
]

export function hitTown({ x, y }: Point) {
  for (const [key, ...p] of targets) {
    let inside = false
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const a = p[i+1], b = p[j+1]
      if ((a > y) !== (b > y) && x < p[i] + (p[j] - p[i]) * (y - a) / (b - a)) inside = !inside
    }
    if (inside) return key
  }
}

// Path widths are measured at the feet. The small overlapping end caps
// connect curved segments without opening the interiors of the planted islands.
const paths: number[][] = []
function lane(radius: number, ...p: number[]) {
  for (let i = 0; i < p.length - 2; i += 2) {
    const x = p[i], y = p[i+1], u = p[i+2], v = p[i+3]
    const k = radius / Math.hypot(u-x, v-y)
    const a = (v-y)*k, b = (x-u)*k
    paths.push([x+a,y+b, u+a,v+b, u-a,v-b, x-a,y-b])
    paths.push([x-radius,y, x,y-radius, x+radius,y, x,y+radius])
  }
  const x = p.at(-2)!, y = p.at(-1)!
  paths.push([x-radius,y, x,y-radius, x+radius,y, x,y+radius])
}

// Central ring, radial paths and civic stairs
lane(21, 830,673, 834,608, 834,579)
lane(12, 834,577, 779,570, 752,560, 728,527, 761,498)
lane(12, 834,577, 890,572, 929,555, 933,531, 972,509, 1043,517)
lane(11, 729,525, 691,510, 644,525, 611,548)
lane(11, 625,510, 649,463, 677,420, 709,404)
lane(11, 687,418, 745,434, 782,424, 811,405)
lane(11, 1002,453, 1025,468, 1049,466)
lane(19, 689,403, 771,396, 895,393, 974,402, 1021,454)
lane(24, 833,408, 834,350)
lane(12, 621,645, 738,666, 830,673, 945,656, 1026,653)
lane(16, 756,674, 831,647, 918,681)
lane(13, 754,661, 789,655, 804,632, 816,595)
lane(14, 929,661, 890,654, 865,634, 860,597)

// West loop, courtyard under the cherry tree, kiosk stepping stones
lane(15, 678,411, 636,443, 616,511, 598,540, 591,576, 624,628, 622,647)
lane(11, 617,503, 563,516, 466,516, 391,521, 374,501, 367,462, 356,410, 343,375)
lane(13, 392,517, 359,552, 306,579, 249,581, 202,557, 151,508, 132,468, 160,428, 176,399)
lane(14, 279,583, 278,632, 298,666, 370,683, 492,685, 566,681, 621,644)
lane(10, 471,660, 505,664, 540,658, 564,669)
lane(10, 280,636, 239,615, 212,590, 204,556, 184,527, 149,505)
lane(10, 247,618, 190,645, 141,660, 83,648)
lane(12, 170,423, 171,377, 121,365, 95,368)
lane(10, 172,424, 206,419, 224,399)

// Bridges to the north bank and the lane behind the record shop
lane(11, 680,399, 663,353, 606,298, 580,263, 622,219, 581,187, 550,143, 505,137, 452,111, 411,84)
lane(11, 462,120, 417,124, 371,138, 348,148)
lane(11, 579,254, 479,272, 439,280, 400,314, 351,359, 342,384)
lane(12, 961,388, 1001,346, 1079,278, 1069,245, 1049,218, 1096,176, 1124,146, 1176,137, 1237,108)
lane(12, 1209,121, 1247,148, 1282,173, 1325,202, 1390,205, 1485,198, 1551,176, 1557,130, 1520,78)

// East studio court, tea garden stepping stones and arcade
lane(12, 1018,440, 1049,470, 1074,474, 1117,464)
lane(9, 1100,469, 1123,446, 1149,437, 1214,448)
lane(13, 1049,470, 1029,494, 1046,542, 1030,601, 1016,640, 1067,666, 1142,680, 1245,679, 1330,663)
lane(11, 1176,664, 1170,680)
lane(11, 1208,435, 1214,458, 1271,462, 1332,441, 1361,378, 1329,342, 1364,297)
lane(12, 1307,450, 1333,499, 1335,567, 1324,620, 1349,676, 1417,678, 1468,648, 1562,656, 1617,615, 1621,572, 1597,516)
lane(9, 1335,436, 1426,453, 1490,439, 1519,417, 1557,451, 1590,471, 1606,517)
lane(9, 1469,643, 1469,632)

// Open passage under the arch, landing and lower boardwalk
lane(22, 832,654, 834,774, 832,825)
lane(14, 786,668, 728,700, 707,778, 681,809, 611,815, 444,814, 353,820)
lane(14, 889,672, 926,710, 980,810, 1119,808)
lane(12, 681,810, 745,823, 834,833, 928,823, 993,808)
lane(9, 364,820, 321,818, 284,831, 242,832)
lane(10, 261,830, 211,840, 134,828, 93,813)
lane(9, 1079,805, 1115,796)

// Short approaches to the seats, counters, stage and fishing stool.
lane(10, 1199,400, 1215,422, 1214,451)
lane(9, 1176,665, 1216,646, 1246,632)
lane(10, 1519,417, 1523,393, 1476,385)
lane(10, 1519,417, 1554,395, 1562,382)
lane(9, 1524,655, 1525,631)
lane(10, 170,400, 162,371)
lane(9, 514,516, 562,504)
lane(11, 960,514, 966,581, 1001,571)
lane(10, 691,515, 728,541, 714,588, 674,590)
lane(9, 369,142, 310,146, 258,143)
lane(11, 1250,154, 1289,129, 1369,119)
lane(11, 1282,175, 1320,174, 1360,191, 1423,179, 1479,175)
lane(10, 154,831, 160,797)
lane(10, 253,831, 253,797)
lane(9, 1099,815, 1162,809)
lane(9, 553,520, 590,549)
export const townPaths = makePaths(TOWN_SIZE, paths)
