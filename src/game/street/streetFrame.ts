import type { Climate } from './climate'
import type { TimeOfDay } from '../../../shared/street'
import { areaOf, type Zone } from '../../packs/districts'
import type { Point } from '../../packs/walk-map'
import type { Resident, TownLife } from '../townLife'
import { StreetCrowd } from './streetCrowd'
import type { Player } from './streetActors'
import type { Display } from './streetShowcase'

// Valid for the duration of one draw. The simulation owns the actors. A
// renderer must never advance a clock or hold onto a mutable network sample.
type Peer = ReturnType<StreetCrowd['frame']>[number]
export type StreetFrame = Readonly<{
  climate?: Climate
  sequence: number
  area: Zone
  player: Readonly<Player>
  residents: readonly Resident[]
  peers: readonly Peer[]
  displays: readonly Display[]
  places: readonly Display[]
  pets: ReadonlyMap<string, Point & { moving: boolean }>
}>

export class StreetFrames {
  private readonly crowd: StreetCrowd
  private sequence = 0
  private pets = new Map<string, Point & { moving: boolean }>()
  constructor(
    private readonly area: Zone,
    paths: { canWalk(x: number, y: number): boolean },
  ) {
    this.crowd = new StreetCrowd(paths)
  }

  advance(
    life: TownLife,
    player: Player,
    now: number,
    dt: number,
    phase: TimeOfDay,
    paused: boolean,
    reduced: boolean,
    climate?: Climate,
  ): StreetFrame {
    const area = this.area
    life.area = area
    life.player = player
    if (!paused) life.surprises.update(dt, player, area, reduced)
    life.update(dt, phase)
    const visitors = [...life.neighbors, ...life.agents]
    if (life.scout) visitors.push(life.scout)
    const peers = this.crowd.frame(
      visitors.filter((p) => p.area === area),
      player,
      now,
    )
    // Pets follow even while the owner's camera is in the other view.
    const pets: typeof this.pets = new Map()
    const follow = (id: string, p: Player) => {
      const x = p.x + (p.facing === 'left' ? 38 : -38),
        y = p.y + 10
      const prev = this.pets.get(id) ?? { x, y }
      const d = Math.hypot(x - prev.x, y - prev.y)
      const alpha = d > 165 || dt === 0 ? 1 : 1 - Math.exp(-dt * 6.3)
      pets.set(id, { x: prev.x + (x - prev.x) * alpha, y: prev.y + (y - prev.y) * alpha, moving: d > 3 })
    }
    if (life.extras.pet && !life.scout) follow('self', player)
    for (const p of peers) if (p.pet) follow(p.id, p)
    this.pets = pets
    return {
      climate,
      sequence: ++this.sequence,
      area,
      player: { ...player },
      peers,
      pets,
      residents: life.residents.filter((p) => p.area === area),
      displays: life.displays.filter((p) => areaOf(p.key) === area),
      places: life.places.filter((p) => areaOf(p.key) === area),
    }
  }
}
