import type { Board } from '../../../../shared/pairs.mjs'
import type { Neighbor } from '../../townLife'
import type { Station } from './rooms'
import type { Fixture } from './layout'
import type { Player } from '../streetActors'
import type { Point } from '../../../packs/walk-map'
import { steps, walkFacing } from '../walkCycle'

export type RoomDay = {
  now: number
  end: number
  task: string
  seat: number
  occupied: (Neighbor | undefined)[]
  focused: Neighbor[]
  finished: boolean
  online: boolean
  start(seat: number, until: number, goal: string): void
  stop(): void
  board: Board
  play(card: number): void
}

export function timeLeft(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

export const cycleSeconds = 8
export const breaths = 4
export function breathing(seconds: number) {
  const elapsed = Math.max(0, seconds)
  const progress = (elapsed % cycleSeconds) / cycleSeconds
  return {
    lift: (1 - Math.cos(2 * Math.PI * progress)) / 2,
    inhale: progress < 0.5,
    round: Math.min(breaths, 1 + Math.floor(elapsed / cycleSeconds)),
    done: elapsed >= cycleSeconds * breaths,
  }
}
export const beadColors = ['#fff2c8', '#e85872', '#41b8ae', '#f8b637', '#7556a7']
export const glazes = ['#db8049', '#399a94', '#556dc9', '#cf6082']
export const notes = [262, 294, 330, 349, 392, 440, 494, 523]
export const signals = ['#ff7364', '#ffdf72', '#69e8ce', '#ae99ff']
export const suits = ['🍓', '🍋', '🌿', '🍄', '🍑', '🌸', '🌙', '⭐']
export function strikeWindow(seconds: number) {
  const turn = (seconds % 1.6) / 1.6
  return { turn, ready: turn < 0.16 || turn > 0.84 }
}

// A visitor may look at a neighbour's screen without taking their chair.
export function visitingDesk(s: Station, day?: RoomDay) {
  return s.act === 'work' && !!(day?.occupied[s.index] || (day?.end && day.seat !== s.index))
}

// Keep pathfinding outside the furniture. Only the short final step from
// the aisle to the seat, or back to the aisle, crosses its footprint.
export function actionFeet(s?: Station, seat?: Fixture, day?: RoomDay): Point | undefined {
  if (seat) return seat.kind === 'rug' ? seat.approach : { x: seat.x, y: seat.y - 10 }
  if (!s) return
  const { x, y } = s
  switch (s.act) {
    case 'work':
      return visitingDesk(s, day) ? { x: x + 50, y: y + 17 } : { x: x - 12, y: y - 7 }
    case 'keys':
      return { x, y: y - 27 }
    case 'read':
      return { x, y: y - 10 }
    case 'throw':
    case 'bead':
      return { x: x + 58, y: y - 35 }
    case 'print':
    case 'plan':
      return { x: x + 48, y: y - 13 }
    case 'bell':
      return { x: x + 62, y: y + 9 }
    case 'listen':
      return { x: x + 74, y: y + 13 }
    case 'pour':
    case 'steep':
      return { x: x + 62, y: y + 12 }
    case 'echo':
      return { x, y: y + 8 }
    case 'match':
      return { x, y: y + 34 }
    case 'breathe':
      return { x, y: y - 12 }
    case 'eat':
      return { x: x + 55, y: y + 15 }
    default:
      return s.approach
  }
}

export class FinalStep {
  private dest?: Point
  private from?: Point
  private visible?: Point
  private start = 0
  private duration = 0

  frame(player: Player, dest: Point | undefined, t: number, reduced: boolean): Player | undefined {
    if (this.dest?.x !== dest?.x || this.dest?.y !== dest?.y) {
      this.from = this.visible ?? this.dest ?? { x: player.x, y: player.y }
      this.dest = dest
      this.start = t
      const end = dest ?? player
      const d = Math.hypot(end.x - this.from.x, end.y - this.from.y)
      this.duration = d < 7 ? 0 : Math.min(0.28, 0.07 + d / 315)
    }
    if (reduced || !this.from || t - this.start >= this.duration) {
      this.from = this.visible = undefined
      return
    }
    const end = dest ?? player
    const dx = end.x - this.from.x,
      dy = end.y - this.from.y
    const progress = (t - this.start) / this.duration
    const ease = progress * progress * (3 - 2 * progress)
    const x = this.from.x + dx * ease,
      y = this.from.y + dy * ease
    const last = this.visible ?? this.from
    this.visible = { x, y }
    return {
      x,
      y,
      facing: walkFacing(x - last.x, y - last.y, walkFacing(dx, dy)),
      ...steps(Math.hypot(dx, dy) * ease, 10),
    }
  }
}

// Values shared by the animation loop and the controls. No personal notes
// are drawn on the public board or sent to another client.
export class RoomMotion {
  station?: Station
  seconds = 0
  pulse = -10
  beat = -1
  playing = false
  clay = 50
  glaze = 0
  fired?: { glaze: number; clay: number }
  bites = 0
  tea = 0
  flower = -1
  pour = 0
  served = false
  beads = Array<number>(25).fill(0)
  pinned: number[] = []
  checks = 0
  activate(spot?: Station) {
    this.station = spot
    this.seconds = 0
    this.pulse = -10
    this.beat = -1
    this.playing = this.served = false
    this.bites = this.pour = 0
  }
  touch(n = 0) {
    this.pulse = this.seconds
    this.beat = n
  }
  get since() {
    return this.seconds - this.pulse
  }
}
