import type { Station } from './rooms'
import type { Point } from '../../../packs/walk-map'
import type { Player } from '../streetActors'
import { StreetJourney } from '../streetJourney'
import { updateHeading } from '../walkCycle'
import { welcome, type Fixture, type Floorplan, type IndoorTarget } from './layout'

export const actions = {
  counter: ['店内活动', 'Activities'],
  exit: ['离开', 'Leave'],
  chair: ['坐一会儿', 'Take a seat'],
  lamp: ['开关灯', 'Switch lamp'],
  table: ['喝杯茶', 'Have tea'],
  shelf: ['翻翻书', 'Read a book'],
  plant: ['浇水', 'Water plant'],
  rug: ['坐在地毯上', 'Sit on rug'],
  station: ['互动', 'Use'],
  rise: ['起身', 'Stand up'],
}
export const replies = {
  lampOn: ['灯亮了。', 'Switched on the lamp.'],
  lampOff: ['灯熄了。', 'Switched off the lamp.'],
  plant: ['叶尖挂着一颗水珠。', 'A drop clings to the tip of a leaf.'],
  shelf: ['书页间夹着一枚樱花书签。', 'A cherry blossom marks the page.'],
  table: ['茶还温着，闻起来像桂花。', 'Warm tea with a hint of osmanthus.'],
}

export class Visit {
  readonly player: Player = { ...welcome, facing: 'up', step: 0 }
  readonly journey: StreetJourney
  readonly unlit = new Set<number>()
  station?: Station
  seated?: Fixture
  active?: Fixture
  message?: keyof typeof replies
  private timer = 0
  private leaving = false

  constructor(
    readonly plan: Floorplan,
    private controls: { onExit(): void; onUse(): void; onStation?(spot?: Station): void },
  ) {
    this.journey = new StreetJourney(this.player, plan.paths, 10)
  }
  pause() {
    this.journey.cancel()
    this.journey.rest()
    updateHeading(this.player, undefined, 0)
  }
  private stand() {
    if (this.station) {
      this.player.facing = 'down'
      this.station = undefined
      this.controls.onStation?.(undefined)
    }
    this.seated = this.active = this.message = undefined
  }
  private use(target: IndoorTarget) {
    this.pause()
    if (target.key === 'exit') {
      this.leaving = true
      return this.controls.onExit()
    }
    if (target.key === 'counter') {
      this.player.facing = 'up'
      return this.controls.onUse()
    }
    if (target.key === 'station') {
      this.player.facing = 'up'
      if (target.spot.act !== 'make' && target.spot.act !== 'play') this.station = target.spot
      this.controls.onStation?.(target.spot)
      return
    }
    const f = target.item
    if (f.kind === 'chair' || f.kind === 'rug') {
      this.player.facing = 'down'
      this.seated = f
      return
    }
    this.player.facing = f.x < this.player.x ? 'left' : 'right'
    this.timer = 2.2
    if (f.kind === 'lamp') {
      if (!this.unlit.delete(f.slot)) this.unlit.add(f.slot)
      this.message = this.unlit.has(f.slot) ? 'lampOff' : 'lampOn'
    } else {
      this.message = f.kind
      this.active = f
    }
  }
  get action() {
    if (this.seated || this.station) return 'rise'
    const target = this.plan.nearby(this.player)
    return target?.key === 'fixture' ? target.item.kind : target?.key
  }
  interact() {
    if (this.seated || this.station) return this.stand()
    const near = this.plan.nearby(this.player)
    if (near) this.walk(near.at, near)
  }
  approach(spot: Station) {
    const target = this.plan.targets.find((t) => t.key === 'station' && t.spot === spot)
    if (target) this.walk(target.at, target)
  }
  walk(point: Point, target = this.plan.select(point)) {
    this.stand()
    if (!target) this.journey.begin(point)
    else this.journey.begin(target.at, { stop: target.key, guided: false, effect: () => this.use(target) })
  }
  advance(dt: number, input: Point | undefined, reduced: boolean) {
    if (this.leaving) return
    if (input) this.stand()
    if (this.timer > 0 && (this.timer -= dt) <= 0) this.active = this.message = undefined
    const { arrival, motion } = this.journey.advance(209 * dt, input, reduced)
    updateHeading(this.player, motion, dt)
    if (arrival) return arrival.effect?.()
    // Keyboard and pointer travellers share the same physical threshold.
    if (this.player.y >= 580 && !this.journey.active) {
      this.pause()
      this.leaving = true
      this.controls.onExit()
    }
  }
}
