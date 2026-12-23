import type { SceneProp } from './sceneProps'
import type { Destination, Site, WindowBox } from './siteCompiler'

type Facade = {
  eaves: number
  entrance: WindowBox
  windows?: WindowBox[]
}

// Coordinates relative to the same foot anchor as siteDefinitions. A kiosk
// with a serving hatch, or an open stage, lights up at its step instead.
const facades: Partial<Record<Destination, Facade>> = {
  coffee: { eaves: -100, entrance: [-41, -93, 24, 58] },
  vinyl: { eaves: -91, entrance: [-11, -60, 28, 26] },
  photo: { eaves: -94, entrance: [-41, -36, 61, 9] },
  clay: { eaves: -107, entrance: [-11, -47, 36, 11], windows: [[-101, -101, 53, 24]] },
  beads: { eaves: -114, entrance: [-41, -110, 27, 67], windows: [[-7, -104, 41, 43]] },
  tea: { eaves: -111, entrance: [-36, -81, 82, 31] },
  arcade: { eaves: -117, entrance: [-22, -94, 23, 57] },
  hall: { eaves: -143, entrance: [-17, -130, 43, 66] },
  stage: { eaves: -101, entrance: [78, -37, 80, 12] },
  office: {
    eaves: -220,
    entrance: [-39, -81, 79, 45],
    windows: [
      [-202, -122, 112, 47],
      [-219, -209, 68, 40],
      [-137, -209, 66, 40],
      [-48, -209, 66, 40],
    ],
  },
  library: {
    eaves: -156,
    entrance: [-26, -121, 56, 86],
    windows: [
      [-147, -119, 50, 53],
      [63, -117, 39, 45],
    ],
  },
  diner: {
    eaves: -141,
    entrance: [-37, -87, 67, 53],
    windows: [
      [-149, -126, 93, 53],
      [48, -128, 49, 44],
    ],
  },
  games: {
    eaves: -155,
    entrance: [-36, -137, 59, 98],
    windows: [
      [-133, -138, 58, 61],
      [95, -145, 92, 58],
    ],
  },
  zen: {
    eaves: -178,
    entrance: [-56, -93, 105, 19],
    windows: [
      [-69, -171, 29, 37],
      [39, -172, 29, 37],
    ],
  },
  gym: { eaves: -143, entrance: [-36, -73, 98, 26], windows: [[-119, -128, 58, 52]] },
}

type Surface = 'roof' | 'facade' | 'window' | 'entrance' | 'canopy' | 'trunk'
export type Panel = { kind: Surface; boxes: WindowBox[] }

// Rectangles partition the local painted image. Intersect the combined
// result with the silhouette once at render time. An illuminated window in
// an upper story or a dormer must never also be painted as part of the roof.
export function architecture(item: Site | SceneProp): Panel[] {
  const { left, top, right, bottom } = item.cutoutBounds
  const { x, y } = item.stop
  let remaining: WindowBox[] = [[left, top, right - left, bottom - top]]
  const parts: Panel[] = []
  function take(kind: Surface, regions: WindowBox[]) {
    const boxes: WindowBox[] = []
    for (const [sx, sy, sw, sh] of regions) {
      const next: WindowBox[] = []
      for (const box of remaining) {
        const [bx, by, bw, bh] = box
        const l = Math.max(bx, sx),
          t = Math.max(by, sy),
          r = Math.min(bx + bw, sx + sw),
          b = Math.min(by + bh, sy + sh)
        if (l >= r || t >= b) {
          next.push(box)
          continue
        }
        boxes.push([l, t, r - l, b - t])
        if (t > by) next.push([bx, by, bw, t - by])
        if (b < by + bh) next.push([bx, b, bw, by + bh - b])
        if (l > bx) next.push([bx, t, l - bx, b - t])
        if (r < bx + bw) next.push([r, t, bx + bw - r, b - t])
      }
      remaining = next
    }
    if (boxes.length) parts.push({ kind, boxes })
  }
  if ('windows' in item) {
    const data = facades[item.key]
    if (!data) return []
    const place = ([dx, dy, w, h]: WindowBox): WindowBox => [x + dx, y + dy, w, h]
    take('entrance', [place(data.entrance)])
    take('window', data.windows?.map(place) ?? item.windows)
    take('roof', [[left, top, right - left, y + data.eaves - top]])
    parts.push({ kind: 'facade', boxes: remaining })
  } else if (item.model.kind === 'cherry' || item.model.kind === 'oak') {
    const fork = item.model.kind === 'oak' ? 78 : 53
    take('trunk', [[x - 42, y - fork, 84, bottom - y + fork]])
    parts.push({ kind: 'canopy', boxes: remaining })
  }
  return parts
}
