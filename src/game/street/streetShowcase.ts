import { allStops, areaOf, type Destination, type Zone } from '../../packs/districts'
import type { Item } from '../trails/trailMap'
import type { Point } from '../../packs/walk-map'
import { readArt } from '../trails/trailArtwork'
import { clayPet, getCupArt, type TinyCup } from '../keepsakes'
import { scoreFor } from '../trails/trailScore'

type Display = Point & {
  key: Destination
  id: string
  kind: string
  tint?: string
  grid?: string[]
  notes?: number[]
  mug?: TinyCup
}
const offsets: Partial<Record<Destination, Point>> = {
  picnic: { x: -86, y: -77 },
  stage: { x: 117, y: -82 },
  camp: { x: -90, y: -90 },
  pier: { x: 80, y: -86 },
  fountain: { x: 0, y: -144 },
  hall: { x: -72, y: -109 },
  lighthouse: { x: -13, y: 57 },
  gate: { x: 68, y: -121 },
  board: { x: 1, y: -91 },
  coffee: { x: 40, y: -111 },
  arcade: { x: 20, y: -128 },
  clay: { x: -81, y: -133 },
  vinyl: { x: 62, y: -123 },
  beads: { x: -60, y: -124 },
}
function pin(key: Destination) {
  const off = offsets[key] ?? { x: 0, y: -115 },
    p = allStops[key]
  return { key, x: p.x + off.x, y: p.y + off.y }
}
export function storefronts(items: Item[], zone: Zone, mug?: TinyCup): Display[] {
  const display: Display[] = []
  if (zone === 'bay' && mug) display.push({ ...pin('coffee'), id: mug.id, kind: 'shelf', mug })
  for (const item of items) {
    if (item.local || areaOf(item.to) !== zone || display.some((d) => d.key === item.to)) continue
    const art = readArt(item.data)
    const grid =
      art?.kind === 'clay' ? clayPet({ ...art, title: '' }).grid : art?.kind === 'beads' ? art.grid : art?.motif
    const notes = item.kind === 'melody' ? scoreFor('vinyl', item.data).notes : undefined
    display.push({ ...pin(item.to), kind: item.kind, id: item.id, grid, notes })
    if (display.length === 5) break
  }
  return display
}
export function pieceAt(displays: Display[], point: Point) {
  return displays.find((p) => Math.abs(point.x - p.x) <= 29 && Math.abs(point.y - p.y) <= 31)
}
export function drawDisplays(ctx: CanvasRenderingContext2D, displays: Display[], time: number) {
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
      rect('#42243166',-25,19,53,7)
      rect(border,-21,-15,42,37)
      rect('#b97746',-18,-7,36,26)
      rect('#ffeb99',-15,-4,17,18)
      rect(border, -8,-4,2,18)
      rect(border, -15,3,17,2)
      rect(border, 5,-3,11,22)
      rect('#e5a854', 7,6,3,3)
      rect(border,-24,-20,48,15)
      rect(border,-20,-24,40,7)
      rect(paper,-21,-17,42,9)
      rect(paper,-18,-21,36,5)
      for(let i=-2;i<=2;i++){
        rect(p.tint||'#c44c49',i*9-3,-17,6,11)
        rect(p.tint||'#c44c49',i*7-3,-21,6,5)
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
