import { drawClayPiece } from '../../core/clay'
import { crop, scenes, type Artwork, type Photo } from './trailArtwork'

type Pen = CanvasRenderingContext2D
const images = new Map<string, Promise<HTMLImageElement>>()
function image(map: string) {
  let pending = images.get(map)
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => {
        images.delete(map)
        reject(new Error('Town scene unavailable'))
      }
      img.src = '/assets/town/' + map + '.webp'
    })
    images.set(map, pending)
  }
  return pending
}
const stamps = [
  ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000'],
  ['00011000', '00111100', '01111110', '11111111', '00011000', '00011000'],
  ['00111100', '01111100', '11100000', '11100001', '01111111', '00111110'],
  ['00011000', '00111100', '11111111', '01111110', '00111100', '01100110'],
]
function postcard(ctx: Pen, photo: Photo, view: HTMLImageElement, notes: number[]) {
  const { x, y, w, h } = crop(photo)
  ctx.fillStyle = '#ffefce'
  ctx.fillRect(0, 0, 600, 386)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(view, x, y, w, h, 20, 20, 560, 300)
  if (photo.filter) {
    ctx.fillStyle = photo.filter === 1 ? '#ed68283b' : '#3039776b'
    ctx.fillRect(20, 20, 560, 300)
  }
  ctx.strokeStyle = '#543138'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 18, 564, 304)
  ctx.fillStyle = '#65353a'
  ctx.font = 'bold 19px monospace'
  ctx.fillText('POPTOWN  /  ' + scenes[photo.scene].en.toUpperCase(), 22, 360, 335)
  notes.forEach((n, i) => {
    ctx.fillStyle = ['#6f4551', '#cb7047', '#559990', '#b07b98'][i % 4]
    ctx.fillRect(360 + i * 7, 364 - n * 3, 5, n * 3 + 3)
  })
  ctx.save()
  ctx.translate(photo.left ? 68 : 528, photo.left ? 64 : 310)
  ctx.rotate(photo.left ? -0.13 : 0.12)
  ctx.fillStyle = '#ffefd4'
  ctx.fillRect(-42, -42, 84, 84)
  ctx.strokeStyle = '#a64542'
  ctx.lineWidth = 3
  ctx.setLineDash([5, 3])
  ctx.strokeRect(-37, -37, 74, 74)
  ctx.fillStyle = ['#bd4857', '#40816c', '#58508d', '#c98232'][photo.stamp]
  const motif = photo.motif
  if (motif?.some(Boolean))
    motif.forEach((v, i) => {
      if (!v) return
      ctx.fillStyle = v
      ctx.fillRect((i % 12) * 5 - 30, Math.floor(i / 12) * 5 - 30, 5, 5)
    })
  else
    stamps[photo.stamp].forEach((row, j) =>
      [...row].forEach((p, i) => {
        if (p === '1') ctx.fillRect(i * 7 - 28, j * 7 - 21, 7, 7)
      }),
    )
  ctx.restore()
}

function beads(ctx: Pen, grid: string[]) {
  grid.forEach((ink, i) => {
    const x = (i % 12) * 27,
      y = Math.floor(i / 12) * 27
    ctx.fillStyle = ink || '#ceaf82'
    ctx.beginPath()
    ctx.arc(x + 13.5, y + 13.5, ink ? 13 : 3, 0, Math.PI * 2)
    ctx.fill()
    if (ink) {
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#42243155'
      ctx.stroke()
      ctx.fillStyle = '#46293c66'
      ctx.fillRect(x + 10, y + 10, 7, 7)
      ctx.fillStyle = '#ffffffa8'
      ctx.fillRect(x + 6, y + 5, 6, 3)
    }
  })
}

export async function paintArt(canvas: HTMLCanvasElement, art: Artwork, notes: number[], current: () => boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (art.kind === 'photo') {
    const scene = await image(scenes[art.scene].map)
    if (current()) postcard(ctx, art, scene, notes)
    return
  }
  ctx.fillStyle = art.kind === 'beads' ? '#ffe8c3' : '#f5d4ab'
  ctx.fillRect(0, 0, 324, 324)
  if (art.kind === 'beads') beads(ctx, art.grid)
  else {
    const bottom = Math.max(...art.radii.map((radius, i) => radius * Math.sin((i * Math.PI) / 12)))
    const base = Math.min(291, 162 + bottom * 95)
    ctx.save()
    for (const inset of [6, 0]) {
      ctx.fillStyle = inset ? '#9e745b' : '#e6cda4'
      ctx.strokeStyle = '#51333d'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(162, base + inset, 109, 21, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
    drawClayPiece(ctx, { ...art, cx: 162, cy: 162, baseRadius: 102, glazeFired: true })
  }
}
