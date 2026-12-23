import { distance, type Point } from '../../packs/walk-map'
import type { Player } from './streetActors'
import { steps, walkFacing } from './walkCycle'

type Arrival = { stop: string; effect?: () => void; guided: boolean }
type Trip = { path: Point[]; cursor: number; arrival?: Arrival }
type PathMap = {
  route(from: Point, to: Point): Point[]
  canWalk(x: number, y: number): boolean
}

// A target, its path and its callback have a single lifetime. Finishing or
// cancelling the trip releases all three before any user code runs.
export class StreetJourney {
  private trip?: Trip
  private travel = 0
  constructor(
    readonly player: Player,
    private paths: PathMap,
    private interval?: number,
  ) {}
  get active() {
    return !!this.trip
  }
  get target() {
    return this.trip?.path.at(-1)
  }
  get guided() {
    return this.trip?.arrival?.guided ?? false
  }
  get destination() {
    return this.trip?.arrival?.stop
  }
  cancel() {
    this.trip = undefined
  }
  begin(point: Point, arrival?: Arrival) {
    const path = this.paths.route(this.player, point)
    const end = path.at(-1)
    // A tap on invalid ground can be snapped to the bank. A shop may
    // never be opened by merely reaching the nearest walkable point.
    this.trip = end && (!arrival || distance(end, point) < 0.01) ? { path, cursor: 0, arrival } : undefined
    return !!this.trip
  }
  rest() {
    this.travel = 0
    this.player.gaitDistance = this.player.step = this.player.lift = 0
  }
  advance(budget: number, input: Point | undefined, reduced: boolean) {
    const p = this.player,
      sx = p.x,
      sy = p.y
    let walked = 0
    let arrival: Arrival | undefined
    if (input) {
      this.cancel()
      const length = Math.hypot(input.x, input.y)
      // Take short steps along each axis to slide along a blocked corner.
      while (length && budget > 0) {
        const d = Math.min(1, budget)
        const x = p.x,
          y = p.y,
          nx = x + (input.x * d) / length,
          ny = y + (input.y * d) / length
        if (this.paths.canWalk(nx, y)) p.x = nx
        if (this.paths.canWalk(p.x, ny)) p.y = ny
        walked += Math.hypot(p.x - x, p.y - y)
        budget -= d
      }
    } else {
      const trip = this.trip
      while (trip && budget > 0) {
        const next = trip.path[trip.cursor],
          d = distance(p, next)
        walked += Math.min(d, budget)
        if (d > budget) {
          p.x += ((next.x - p.x) * budget) / d
          p.y += ((next.y - p.y) * budget) / d
          break
        }
        p.x = next.x
        p.y = next.y
        budget -= d
        if (++trip.cursor === trip.path.length) {
          arrival = trip.arrival
          this.trip = undefined
          break
        }
      }
    }
    const motion = { x: p.x - sx, y: p.y - sy }
    if (walked > 0.0001) {
      p.facing = walkFacing(motion.x, motion.y, p.facing)
      this.travel += walked
      Object.assign(p, steps(this.travel, this.interval))
      if (reduced) p.lift = 0
    }
    if (!walked || (!this.trip && !input)) this.rest()
    return { walked, motion, arrival }
  }
}
