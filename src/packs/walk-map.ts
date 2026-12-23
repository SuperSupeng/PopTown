export type Point = { x: number; y: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export function makePaths(
  { width, height }: { width: number; height: number },
  ground: number[][],
  blocked: number[][] = [],
) {
  // Precompute once, including the margins beside narrow passages. Both
  // keyboard motion and click routing consult the same one-pixel walk mask.

  let mask: Uint8Array | undefined
  function buildMask() {
    const result = new Uint8Array(width * height)
    for (const points of [...ground, ...blocked]) {
      const fill = blocked.includes(points) ? 0 : 1
      // Local building footprints usually span only a few rows. Clip them
      // to the zone so overhanging parts cannot fill a neighbouring row.
      const ys = points.filter((_, i) => i % 2 === 1)
      const first = Math.max(0, Math.ceil(Math.min(...ys)))
      const end = Math.min(height, Math.ceil(Math.max(...ys)))
      for (let y = first; y < end; y++) {
        const hits: number[] = []
        for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
          const y1 = points[j + 1],
            y2 = points[i + 1]
          if (y1 > y !== y2 > y) {
            hits.push(points[j] + ((points[i] - points[j]) * (y - y1)) / (y2 - y1))
          }
        }
        hits.sort((a, b) => a - b)
        for (let i = 0; i < hits.length; i += 2) {
          const left = Math.max(0, Math.ceil(hits[i]))
          const right = Math.min(width, Math.ceil(hits[i + 1]))
          if (right > left) result.fill(fill, y * width + left, y * width + right)
        }
      }
    }
    return result
  }

  function canWalk(x: number, y: number) {
    mask ??= buildMask()
    return x >= 0 && x < width && y >= 0 && y < height && mask[Math.floor(y) * width + Math.floor(x)] === 1
  }

  function clearPath(a: Point, b: Point) {
    // Visit every crossed cell. Sampling once per pixel can skip a thin
    // sliver of a blocked corner when a diagonal grazes a curb.
    if (!canWalk(a.x, a.y) || !canWalk(b.x, b.y)) return false
    let x = Math.floor(a.x),
      y = Math.floor(a.y)
    const endX = Math.floor(b.x),
      endY = Math.floor(b.y)
    const dx = b.x - a.x,
      dy = b.y - a.y
    const sx = Math.sign(dx),
      sy = Math.sign(dy)
    while (x !== endX || y !== endY) {
      const tx = x === endX ? Infinity : (x + (sx > 0 ? 1 : 0) - a.x) / dx
      const ty = y === endY ? Infinity : (y + (sy > 0 ? 1 : 0) - a.y) / dy
      if (tx <= ty) x += sx
      if (ty <= tx) y += sy
      if (!canWalk(x, y)) return false
    }
    return true
  }

  const STEP = 8
  const COLS = Math.ceil(width / STEP)
  const coords = (id: number) => ({ x: (id % COLS) * STEP, y: Math.floor(id / COLS) * STEP })
  function nearestId(p: Point) {
    // Most starts and destinations are already on pavement. The closest
    // lattice point is exact in that case if it is walkable.
    const col = Math.round(p.x / STEP),
      row = Math.round(p.y / STEP)
    if (canWalk(col * STEP, row * STEP)) return row * COLS + col
    let best = -1,
      shortest = Infinity
    for (let y = 0; y < height; y += STEP) {
      for (let x = 0; x < width; x += STEP) {
        const cost = (x - p.x) ** 2 + (y - p.y) ** 2
        if (cost < shortest && canWalk(x, y)) {
          best = (y * COLS + x) / STEP
          shortest = cost
        }
      }
    }
    return best
  }

  // A* on the walk mask, then join visible waypoints to remove grid zigzags.
  function route(from: Point, target: Point): Point[] {
    if (clearPath(from, target)) return [target]
    const start = nearestId(from),
      goal = nearestId(target)
    const end = canWalk(target.x, target.y) ? target : coords(goal)
    const frontier = new Map([[start, 0]])
    const costs = new Map([[start, 0]])
    const previous = new Map<number, number>()
    while (frontier.size) {
      let current = start,
        best = Infinity
      for (const [id, score] of frontier) {
        if (score < best) {
          best = score
          current = id
        }
      }
      if (current === goal) {
        const path = [end]
        for (let i: number | undefined = goal; i !== undefined; i = previous.get(i)) path.push(coords(i))
        const route: Point[] = []
        let pos = from
        while (path.length) {
          const idx = path.findIndex((pt) => clearPath(pos, pt))
          if (idx < 0) return []
          pos = path[idx]
          route.push(pos)
          path.length = idx
        }
        return route
      }
      frontier.delete(current)
      const pos = coords(current)
      for (const offset of [-COLS - 1, -COLS, -COLS + 1, -1, 1, COLS - 1, COLS, COLS + 1]) {
        const next = current + offset,
          pt = coords(next)
        if (!canWalk(pt.x, pt.y)) continue
        const cost = costs.get(current)! + distance(pos, pt)
        if (cost >= (costs.get(next) ?? Infinity) || !clearPath(pos, pt)) continue
        costs.set(next, cost)
        previous.set(next, current)
        frontier.set(next, cost + distance(pt, coords(goal)))
      }
    }
    return []
  }
  return { canWalk, clearPath, route }
}
