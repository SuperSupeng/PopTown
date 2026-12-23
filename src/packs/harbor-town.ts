import { rect } from './neighborhoods'
import { propFootprints } from './sceneProps'
import { harbor } from './siteLayout'
import { makePaths, type Point } from './walk-map'

export const TOWN_SIZE = { width: 1672, height: 941 }
export const TOWN_ARRIVAL = { x: 830, y: 766 }
export const TOWN_STOPS = harbor.stops
export type TownStop = keyof typeof TOWN_STOPS

export function hitTown(point: Point) {
  return harbor.hit(point, 'bay')
}

// prettier-ignore
const paths: number[][] = [
  [18,375,211,356,298,288,321,306,558,230,601,218,649,291,721,353,943,344,1056,230,1110,214,1327,273,1414,281,1638,345,1643,607,1583,648,1476,697,1164,705,996,696,946,689,926,810,728,814,712,700,357,681,32,643],
  rect(774,337,913,394),rect(686,780,935,856),rect(331,819,1156,845),
  rect(79,790,286,848),rect(944,818,1182,839),
]

// Tree trunk, benches and lamps. Site footprints come from the same
// instance that supplies both the roof hit and street-level wall geometry.
const obstacles = [...harbor.footprints('bay'), ...propFootprints('bay')]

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
