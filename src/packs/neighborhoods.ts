import type { Point } from './walk-map'

// Facades accept a tap anywhere from roof to doorstep. Walking uses a
// separate ground mask, so the canopies can overlap the path behind them.
export function inside({ x, y }: Point, p: number[]) {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const a = p[i + 1],
      b = p[j + 1]
    if (a > y !== b > y && x < p[i] + ((p[j] - p[i]) * (y - a)) / (b - a)) hit = !hit
  }
  return hit
}
export const rect = (l: number, t: number, r: number, b: number) => [l, t, r, t, r, b, l, b]

export const desks = [329, 383, 514, 568].map((x) => ({ x, y: 385 }))
