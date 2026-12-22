import { CLAY_COLORS, CLAY_PRESETS } from '../../core/clay'
import { BEAD_PALETTE, BEAD_TEMPLATES } from '../../core/perler'
import type { ClaySticker } from '../../../shared/street'
import { clayPet } from '../keepsakes'
import { scoreFor, silent, type Score } from './trailScore'

type Scene = { map: string; zh: string; en: string; x: number; y: number }
export const scenes: Scene[] = [
  { map: 'empty-bay', zh: '樱花喷泉', en: 'Cherry Plaza', x: 835, y: 475 },
  { map: 'empty-bay', zh: '西街咖啡', en: 'West Street', x: 260, y: 315 },
  { map: 'empty-bay', zh: '海边灯塔', en: 'Lighthouse', x: 1455, y: 767 },
  { map: 'empty-bay', zh: '夜风舞台', en: 'Seaside Stage', x: 1398, y: 140 },
  { map: 'commons', zh: '窗边工位', en: 'The Studio', x: 470, y: 236 },
  { map: 'commons', zh: '溪畔书房', en: 'The Library', x: 1250, y: 264 },
  { map: 'valley', zh: '竹泉飞瀑', en: 'Bamboo Falls', x: 835, y: 241 },
  { map: 'valley', zh: '临水木台', en: 'Lakeside', x: 335, y: 419 },
]
export type Photo = {
  kind: 'photo'
  scene: number
  x: number
  y: number
  zoom: number
  filter: number
  stamp: number
  left: boolean
  motif?: string[]
}
export type Beads = { kind: 'beads'; grid: string[] }
export type Clay = { kind: 'clay'; radii: number[]; colorHex: string; stickers: ClaySticker[] }
export type Artwork = Photo | Beads | Clay
export type ArtSite = Artwork['kind']
export const stamps = ['eyes', 'smile', 'flower', 'star', 'blush', 'crown'] as const
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const read = (v: unknown, min: number, max: number, otherwise: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : otherwise
function color(v: unknown, fallback = '') {
  return typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v) ? v : fallback
}

// Copy only bounded drawing instructions. Old names, titles, ids and metadata
// must never travel along with a visual import from a shelf or public card.
function gridOf(grid: unknown) {
  return Array.isArray(grid) && grid.length === 144 ? grid.map((c) => color(c)) : undefined
}
export function importClay(piece: { radii?: unknown; colorHex?: unknown; stickers?: unknown }): Clay {
  const stickers: ClaySticker[] = []
  if (Array.isArray(piece.stickers))
    for (const s of piece.stickers.slice(0, 16)) {
      if (s && stamps.includes(s.kind))
        stickers.push({ id: 's' + stickers.length, kind: s.kind, x: read(s.x, -1, 1, 0), y: read(s.y, -1, 1, 0) })
    }
  const profile = piece.radii
  const radii = Array.from({ length: 24 }, (_, i) =>
    read(Array.isArray(profile) ? profile[i] : null, 0.45, 1.42, 0.92),
  )
  return { kind: 'clay', radii, colorHex: color(piece.colorHex, CLAY_COLORS[0].hex), stickers }
}
export function readArt(data?: Record<string, unknown>): Artwork | undefined {
  if (data?.kind === 'latte' && Array.isArray(data.cells) && data.cells.length === 81) {
    const cells = data.cells
    const grid = Array.from({ length: 144 }, (_, i) => {
      const x = (i % 12) - 1,
        y = Math.floor(i / 12) - 1
      if (Math.hypot(x - 4, y - 4) > 4.5) return ''
      const n = cells[y * 9 + x]
      return Number.isInteger(n) ? (['#884333', '#fff1bd', '#ffc082', '#a3ca84'][n] ?? '') : ''
    })
    return { kind: 'beads', grid }
  }
  if (data?.kind === 'photo') {
    const scene = Math.trunc(read(data.scene, 0, scenes.length - 1, 0))
    const from = scenes[scene]
    return {
      kind: 'photo',
      scene,
      x: Math.round(read(data.x, 0, 1670, from.x)),
      y: Math.round(read(data.y, 0, 941, from.y)),
      zoom: Math.trunc(read(data.zoom, 0, 4, 2)),
      filter: Math.trunc(read(data.filter, 0, 2, 0)),
      stamp: Math.trunc(read(data.stamp, 0, 3, 0)),
      left: data.left === true,
      motif: gridOf(data.motif),
    }
  }
  if (data?.kind === 'beads' || data?.kind === 'bookmark') {
    const grid = gridOf(data.grid)
    if (grid) return { kind: 'beads', grid }
  }
  if (data?.kind === 'clay') return importClay(data)
  return undefined
}

function fromMusic(score: Score) {
  // Each note produces one colored column. The low line follows the drums.
  return Array.from({ length: 144 }, (_, i) => {
    const row = Math.floor(i / 12),
      step = Math.round(((i % 12) * 15) / 11)
    const n = score.notes[step] || score.harmony[step] || score.beat[step]
    if (row === 10 && score.beat[step]) return '#FFB830'
    if (!n || row < 9 - n || row > 9) return ''
    return row === 9 - n ? '#FFFDF6' : BEAD_PALETTE[n - 1].hex
  })
}

export function prepareArt(site: ArtSite, input?: Record<string, unknown>): Artwork {
  const prior = readArt(input)
  if (prior?.kind === site) return prior
  const score = scoreFor('vinyl', input)
  const motif =
    prior?.kind === 'beads'
      ? prior.grid
      : prior?.kind === 'clay'
        ? clayPet({ ...prior, title: '' }).grid
        : prior?.motif
  if (site === 'photo') {
    const origins: Record<string, number> = {
      coffee: 1,
      pier: 2,
      lighthouse: 2,
      stage: 3,
      camp: 3,
      office: 4,
      library: 5,
      zen: 6,
      yoga: 7,
      gym: 7,
    }
    const src = input?.sourceSite
    const scene =
      typeof src === 'string' && Object.hasOwn(origins, src)
        ? origins[src]
        : input
          ? score.notes.reduce((sum, n) => sum + n, 0) % scenes.length
          : 0
    return {
      kind: 'photo',
      scene,
      x: scenes[scene].x,
      y: scenes[scene].y,
      zoom: 2,
      filter: 0,
      stamp: 0,
      left: false,
      motif,
    }
  }
  if (site === 'beads')
    return { kind: 'beads', grid: motif ?? (input ? fromMusic(score) : BEAD_TEMPLATES[0].grid.slice()) }
  const radii = CLAY_PRESETS.cat.radii.map((r, i) =>
    input ? Math.round(clamp(0.78 + score.notes[Math.floor((16 * i) / 24)] * 0.059, 0.45, 1.35) * 100) / 100 : r,
  )
  return {
    kind: 'clay',
    radii,
    colorHex: motif?.find(Boolean) ?? CLAY_COLORS[score.notes[0] % CLAY_COLORS.length].hex,
    stickers: [
      { id: 's0', kind: 'eyes', x: 0, y: 0 },
      { id: 's1', kind: 'smile', x: 0, y: 0.26 },
    ],
  }
}

export function artGift(art: Artwork, input?: Record<string, unknown>) {
  const score = scoreFor('vinyl', input)
  // Carry a received song without copying the rest of a stranger's payload.
  // New crafts generate their own tune from the silhouette.
  let notes = score.notes
  if (!Array.isArray(input?.notes)) {
    if (art.kind === 'beads')
      notes = silent().map((_, i) => {
        const x = Math.round((i * 11) / 15)
        for (let y = 0; y < 12; y++) if (art.grid[y * 12 + x]) return clamp(10 - y, 1, 8)
        return 0
      })
    else if (art.kind === 'clay')
      notes = silent().map((_, i) => clamp(Math.round((art.radii[Math.floor(i * 1.5)] - 0.45) * 8), 1, 8))
    else notes = scoreFor('vinyl', { scene: art.scene, stamp: art.stamp, x: art.x, y: art.y }).notes
  }
  return { ...art, notes, bpm: score.bpm, beat: score.beat, harmony: score.harmony }
}

export const cropWidths = [1080, 800, 560, 416, 300]
export function crop(photo: Photo) {
  const w = cropWidths[photo.zoom],
    h = Math.round((w * 300) / 560)
  const x = clamp(Math.round(photo.x - w / 2), 0, 1670 - w)
  const y = clamp(Math.round(photo.y - h / 2), 0, 941 - h)
  return { x, y, w, h }
}
