import { distance, type Point } from '../../packs/walk-map'
import type { Neighbor } from '../townLife'
import type { Player } from './streetActors'

type Sample = Player & { at: number }
type Track = { samples: Sample[]; offset: Point; last: number }
type VisibleNeighbor = Neighbor & { grouped: number }

// The wire sends integer positions every 85 ms. Keep one sample of history
// plus a little jitter margin. Never feed presentation offsets back to the room.
const delay = 95
const origin = { x: 0, y: 0 }
const slots = [46, 68, 92, 106].flatMap((radius) =>
  Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8
    return { x: Math.round(radius * Math.cos(angle)), y: Math.round(radius * Math.sin(angle)) }
  }),
)

function pose(p: Neighbor, at: number): Sample {
  return { x: p.x, y: p.y, step: p.step, facing: p.facing, at }
}

function interpolate(samples: Sample[], p: Neighbor, now: number): Player {
  const last = samples[samples.length - 1]
  if (last.x !== p.x || last.y !== p.y || last.facing !== p.facing || last.step !== p.step) {
    // Don't spend a long idle interval sliding toward the first new packet.
    last.at = Math.max(last.at, now - delay)
    samples.push(pose(p, now))
  }
  const t = now - delay
  while (samples.length > 1 && samples[1].at <= t) samples.shift()
  const [a, b] = samples
  if (!b || t <= a.at) return a
  const f = (t - a.at) / (b.at - a.at)
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    facing: b.facing,
    step: f < 0.5 ? a.step : b.step,
    lift: (a.step % 2) + ((b.step % 2) - (a.step % 2)) * f,
  }
}

export class StreetCrowd {
  private tracks = new Map<string, Track>()

  constructor(private paths: { canWalk(x: number, y: number): boolean }) {}

  frame(peers: Neighbor[], player: Point, now: number) {
    const next = new Map<string, Track>()
    const visible: VisibleNeighbor[] = []
    const occupied: Point[] = [player]
    const free = (x: number, y: number) =>
      occupied.every((q) => Math.abs(q.x - x) >= 39 || Math.abs(q.y - y) >= 54)
    // A room snapshot may reorder the list. Prefer the same spots every time.
    for (const peer of peers.slice().sort((a, b) => a.id.localeCompare(b.id))) {
      let track = this.tracks.get(peer.id)
      const latest = track?.samples.at(-1)
      const delta = latest ? distance(latest, peer) : 0
      const fresh = !latest || delta > 112 || (now - latest.at > 500 && delta > 45)
      if (!track || fresh) track = { samples: [pose(peer, now)], offset: origin, last: now }
      next.set(peer.id, track)
      // Local agents are already integrated at display frequency.
      const point = peer.actor ? peer : interpolate(track.samples, peer, now)
      if (peer.actor) track.samples[0] = pose(peer, now)
      const elapsed = now - track.last
      track.last = now
      let slot = origin
      const moving = peer.actor ? delta > 0 : track.samples.length > 1
      if (!moving && !peer.step && !free(point.x, point.y)) {
        const spot = slots.find(
          ({ x, y }) => free(point.x + x, point.y + y) && this.paths.canWalk(point.x + x, point.y + y),
        )
        if (spot) slot = spot
        else {
          // A full arrival point has finite pavement. Group the overflow
          // without changing the identities or the online list.
          const host = visible.find((q) => distance(q, point) < 110)
          if (host) {
            host.grouped++
            continue
          }
        }
      }
      occupied.push({ x: point.x + slot.x, y: point.y + slot.y })
      const blend = fresh ? 1 : 1 - Math.exp(-Math.max(0, elapsed) / 95)
      const offset = {
        x: track.offset.x + (slot.x - track.offset.x) * blend,
        y: track.offset.y + (slot.y - track.offset.y) * blend,
      }
      track.offset = offset
      visible.push({ ...peer, ...point, x: point.x + offset.x, y: point.y + offset.y, grouped: 0 })
    }
    this.tracks = next
    return visible
  }
}
