import { displayAnchor, areaOf, type Destination, type Zone } from '../../packs/districts'
import type { Item } from '../trails/trailMap'
import type { Point } from '../../packs/walk-map'
import { readArt } from '../trails/trailArtwork'
import { clayPet, getCupArt, type TinyCup } from '../keepsakes'
import { scoreFor } from '../trails/trailScore'

export type Display = Point & {
  key: Destination
  id: string
  kind: string
  tint?: string
  planter?: boolean
  lantern?: boolean
  grid?: string[]
  notes?: number[]
  mug?: TinyCup
}
function pin(key: Destination) {
  return { key, ...displayAnchor(key, 'work') }
}
export function storefronts(items: Item[], zone: Zone, mug?: TinyCup): Display[] {
  const display: Display[] = []
  if (zone === 'bay' && mug) display.push({ ...pin('coffee'), id: mug.id, kind: 'shelf', mug })
  for (const item of items) {
    if (item.local || areaOf(item.to) !== zone || display.some((d) => d.key === item.to)) continue
    const art = readArt(item.data)
    const grid =
      art?.kind === 'clay'
        ? clayPet({ ...art, title: '' }).grid
        : art?.kind === 'beads'
          ? art.grid
          : art?.motif
    const notes = item.kind === 'melody' ? scoreFor('vinyl', item.data).notes : undefined
    display.push({ ...pin(item.to), kind: item.kind, id: item.id, grid, notes })
    if (display.length === 5) break
  }
  return display
}
export function pieceAt(displays: readonly Display[], point: Point) {
  return displays.find((p) => Math.abs(point.x - p.x) <= 29 && Math.abs(point.y - p.y) <= 31)
}
export function drawDisplays(ctx: CanvasRenderingContext2D, displays: readonly Display[], time: number) {
  if (!displays.length) return
  ctx.save()
  ctx.imageSmoothingEnabled = false
  displays.forEach((p, k) => {
    const x = p.x,
      y = p.y + Math.round(Math.sin(time * 2.8 + k) * 2)
    const rect = (color: string, left: number, top: number, w: number, h: number) => {
      ctx.fillStyle = color
      ctx.fillRect(x + left, y + top, w, h)
    }
    const border = '#492339',
      paper = '#fff1bc'
    if (p.kind === 'place') {
      rect('#42243166', -25, 19, 53, 7)
      rect(border, -21, -15, 42, 37)
      rect('#b97746', -18, -7, 36, 26)
      rect('#ffeb99', -15, -4, 17, 18)
      rect(border, -8, -4, 2, 18)
      rect(border, -15, 3, 17, 2)
      rect(border, 5, -3, 11, 22)
      rect('#e5a854', 7, 6, 3, 3)
      rect(border, -24, -20, 48, 15)
      rect(border, -20, -24, 40, 7)
      rect(paper, -21, -17, 42, 9)
      rect(paper, -18, -21, 36, 5)
      for (let i = -2; i <= 2; i++) {
        rect(p.tint || '#c44c49', i * 9 - 3, -17, 6, 11)
        rect(p.tint || '#c44c49', i * 7 - 3, -21, 6, 5)
      }
      if (p.planter) {
        rect(border, -26, 10, 13, 12)
        rect('#d87543', -24, 12, 9, 8)
        rect('#195640', -26, 5, 13, 7)
        rect('#6caf57', -23, 2, 6, 7)
        rect('#a4d469', -28, 4, 5, 4)
      }
      if (p.lantern) {
        rect(border, 16, -9, 11, 16)
        rect('#ef8840', 18, -6, 7, 11)
        rect('#fff7a6', 20, -4, 3, 7)
        rect('#fcbe49', 20, 7, 3, 4)
      }
      return
    }
    rect('#32132966', -22, -17, 50, 46)
    rect(border, -25, -22, 50, 44)
    rect(border, -5, 21, 10, 5)
    rect(border, -2, 26, 4, 3)
    rect('#ee9843', -22, -19, 44, 38)
    rect(paper, -22, -19, 44, 34)
    rect(paper, -3, 20, 6, 4)
    if (p.mug) {
      const cup = getCupArt(p.mug.shape)
      if (cup) ctx.drawImage(cup, x - 21, y - 20, 44, 36)
    } else if (p.grid?.some(Boolean)) {
      p.grid.forEach((c, i) => {
        if (c) rect(c, (i % 12) * 3 - 18, Math.floor(i / 12) * 3 - 19, 3, 3)
      })
    } else if (p.notes) {
      p.notes.forEach((n, i) =>
        rect(i === Math.floor(time * 6) % 16 ? '#d45349' : '#356663', i * 2 - 16, 9 - n * 3, 2, n * 3 + 2),
      )
    } else {
      rect('#94443c', -16, -12, 32, 23)
      rect('#e59249', -14, -10, 28, 19)
      for (let i = 0; i < 7; i++) {
        rect(paper, -14 + i * 2, -9 + i * 1, 2, 3)
        rect(paper, 12 - i * 2, -9 + i, 2, 3)
      }
      rect('#b54038', -4, -5, 8, 8)
    }
    rect(border, 13, -26, 14, 14)
    rect('#db5248', 15, -24, 10, 10)
    rect('#fff7cb', 17, -23, 4, 4)
  })
  ctx.restore()
}
