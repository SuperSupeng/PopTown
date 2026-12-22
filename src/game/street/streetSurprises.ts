import type { Context, Player } from './streetActors'
import { distance, type Point } from '../../packs/walk-map'
import type { Zone } from '../../packs/districts'

type Soap = Point & { age: number; ink: string; start: number }
const colors = ['#78effc', '#ffa6e0', '#ffdf61', '#a7f88b']
const frog = [
  '  ###      ###  ',
  ' #ggg######ggg# ',
  ' #gwwgllllgwwg# ',
  ' #gw#ggllgg#wg# ',
  ' #gggggggggggg# ',
  '#lrrggggggggrrl#',
  '#gggg#gggg#gggg#',
  '#ggggg####ggggg#',
  ' #gggyyyyyyggg# ',
  '  #gyyyyyyyyg#  ',
  ' ##gyyyyyyyyg## ',
  '#gggggyyyyggggg#',
  '#sgggg####ggggs#',
  ' #sss#    #sss# ',
  '  ###      ###  ',
]
const palette: Record<string, string> = {
  '#': '#492c3c',
  g: '#88bb4e',
  l: '#c7e977',
  w: '#fff6d3',
  r: '#f39469',
  s: '#4e974f',
  y: '#ffe58b',
}

// The surprise belongs to this walk. It never changes the saved profile,
// shared avatar, focus timer or the position of the player's feet.
export class StreetSurprises {
  bubbles: Soap[] = []
  caught = 0
  frogLeft = 0
  notice = 0
  private previous?: Point
  private area?: Zone
  private walked = 0
  private number = 0
  private spark?: Point
  private burst = 0

  update(dt: number, p: Point, zone: Zone, reduced: boolean) {
    if (zone !== this.area) {
      this.area = zone
      this.previous = undefined
      this.bubbles = []
      this.walked = 0
      this.burst = 0
    }
    this.frogLeft = Math.max(0, this.frogLeft - dt)
    this.notice = Math.max(0, this.notice - dt)
    this.burst = Math.max(0, this.burst - dt)
    const d = this.previous ? distance(p, this.previous) : 0
    this.previous = { x: p.x, y: p.y }
    if (d < 30 && !this.frogLeft) this.walked += d
    for (const b of this.bubbles) {
      b.age += dt
      if (!reduced) {
        b.y -= dt * 17
        b.x = b.start + Math.sin(b.age * 2) * 10
      }
    }
    if (this.bubbles[0]?.age > 7) this.bubbles.shift()
    if (this.walked < 190 || this.bubbles.length >= 4) return
    this.walked = 0
    const i = this.number++
    const x = Math.max(25, Math.min(1640, p.x + (i % 2 ? 1 : -1) * 64))
    this.bubbles.push({ x, y: Math.max(95, p.y - 44), ink: colors[i % 4], age: 0, start: x })
  }

  find(point: Point) {
    return this.bubbles.find((b) => distance(b, point) < 22)
  }

  pop(point?: Point) {
    const bubble = point ? this.find(point) : this.bubbles.at(-1)
    if (!bubble) return false
    this.burst = 0.38
    this.spark = bubble
    this.notice = 2.1
    this.caught++
    if (this.caught === 3) {
      this.caught = 0
      this.frogLeft = 18
      this.bubbles = []
    } else {
      this.bubbles = this.bubbles.filter((v) => v !== bubble)
    }
    return true
  }

  paint(ctx: Context) {
    for (const b of this.bubbles) {
      const x = Math.round(b.x),
        y = Math.round(b.y)
      ctx.beginPath()
      ctx.arc(x, y, 13, 0, Math.PI * 2)
      ctx.fillStyle = b.ink + '90'
      ctx.fill()
      ctx.strokeStyle = '#76467288'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.strokeStyle = b.ink
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#fffbe4'
      ctx.fillRect(x - 7, y - 7, 5, 4)
      ctx.fillRect(x - 2, y - 9, 4, 3)
      ctx.fillRect(x + 5, y + 6, 3, 3)
    }
    if (this.burst && this.spark) {
      const r = 7 + (1 - this.burst / 0.38) * 36
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        ctx.fillStyle = colors[i % 4]
        ctx.fillRect(Math.round(this.spark.x + Math.cos(a) * r), Math.round(this.spark.y + Math.sin(a) * r), 5, 5)
      }
    }
  }
}

let sprite: HTMLCanvasElement | undefined
export function drawFrog(ctx: Context, p: Player, time: number) {
  const bounce = p.step ? Math.round(Math.abs(Math.sin(time * 9)) * 22) : 0
  ctx.fillStyle = '#532f3b66'
  ctx.beginPath()
  ctx.ellipse(0, 0, 34 - bounce / 3, 9, 0, 0, Math.PI * 2)
  ctx.fill()
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = 16
    sprite.height = frog.length
    const art = sprite.getContext('2d')!
    frog.forEach((line, y) =>
      [...line].forEach((c, x) => {
        if (!palette[c]) return
        art.fillStyle = palette[c]
        art.fillRect(x, y, 1, 1)
      }),
    )
  }
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(sprite, -40, -70 - bounce, 80, 75)
}
