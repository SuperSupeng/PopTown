import { petGrid } from '../../../shared/cup-shape.mjs'
import { allStops, type Destination } from '../../packs/districts'
import { isSite, type Item } from './trailMap'

type Material = Record<string, unknown> | undefined
const valid = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0

// A 24-row co-drawing becomes a 12-row stamp. Keep the first nonblank
// pixel in each pair of rows, so that all three contributors are visible.
export function imprint(input: Material): string[] | undefined {
  const existing = petGrid(input?.motif) || petGrid(input?.grid)
  if (existing?.some(Boolean)) return existing
  const rows = input?.pixels
  if (
    !Array.isArray(rows) ||
    rows.length !== 24 ||
    !rows.every((row) => typeof row === 'string' && /^[0-6]{12}$/.test(row))
  )
    return
  const ink = ['', '#3d2939', '#ee7863', '#f4ba47', '#6cae82', '#4d9abe', '#b283c8']
  return Array.from({ length: 144 }, (_, i) => {
    const y = Math.floor(i / 12) * 2,
      x = i % 12
    return ink[Number(rows[y][x]) || Number(rows[y + 1][x])]
  })
}

export function relayNotes(input: Material) {
  const motif = imprint(input)
  if (motif && !Array.isArray(input?.notes)) {
    // A bookmark encodes the page and the heights of twelve painted columns.
    const notes = [1 + valid(input?.book, 6), 1 + valid(input?.page, 7)]
    for (let x = 0; x < 12; x++) {
      let top = -1,
        count = 0
      for (let y = 0; y < 12; y++) {
        if (!motif[y * 12 + x]) continue
        if (top === -1) top = y
        count++
      }
      notes.push(count ? 1 + ((11 - top + count) % 8) : 0)
    }
    return [...notes, notes[0], notes[1]]
  }
  if (Array.isArray(input?.notes))
    return Array.from({ length: 16 }, (_, i) => valid((input.notes as unknown[])[i], 8))
  if (Array.isArray(input?.route)) {
    const places = input.route.filter(isSite).slice(0, 3)
    if (places.length)
      return Array.from({ length: 16 }, (_, i) => {
        const p = allStops[places[Math.floor(i / 4) % places.length]]
        return i % 4 === 3 ? 0 : 1 + ((Math.floor((i % 2 ? p.y : p.x) / 40) + i) % 8)
      })
  }
  if (input?.kind === 'invite' && typeof input.at === 'string' && /^\d{2}:\d{2}$/.test(input.at)) {
    const [hour, minute] = input.at.split(':').map(Number)
    const tune = [hour, minute, valid(input.topic, 5), hour + minute]
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 3 ? 0 : 1 + ((tune[Math.floor(i / 4)] + i) % 8)))
  }
}

export function civicRoute(input: Material, collection: Item[]): Destination[] {
  const selected = Array.isArray(input?.route) ? input.route.filter(isSite).slice(0, 3) : []
  if (!selected.length && Array.isArray(input?.exhibit)) {
    for (const id of input.exhibit.slice(0, 3)) {
      const item = collection.find((p) => !p.local && p.id === id)
      if (item) selected.push(item.from)
    }
  }
  if (!selected.length && isSite(input?.sourceSite) && input.sourceSite !== 'gate') selected.push(input.sourceSite)
  for (const key of ['office', 'clay', 'coffee'] as const) if (!selected.includes(key)) selected.push(key)
  return selected.slice(0, 3)
}
export function initialExhibit(input: Material, collection: Item[]) {
  const ids = Array.isArray(input?.exhibit) ? input.exhibit : [input?.sourceId]
  return [
    ...new Set(
      ids.filter((id): id is string => typeof id === 'string' && collection.some((i) => !i.local && i.id === id)),
    ),
  ].slice(0, 3)
}
export const meetingPlaces: Destination[] = ['diner', 'gacha', 'stage', 'office', 'games', 'picnic']
export function inviteTopic(input: Material) {
  if (input?.kind === 'invite') return valid(input.topic, 5)
  if (input?.kind === 'mat' || input?.kind === 'bento') return 5
  if (input?.kind === 'desk') return 3
  if (input?.kind === 'melody') return 2
  if (input?.kind === 'idea' || input?.kind === 'plan') return 1
  return 0
}

export function brewFromSteps(input: Material) {
  const beat = input?.beat
  if (!Array.isArray(beat) || beat.length !== 16 || !beat.some((n) => valid(n, 3))) return
  const taps = beat.map((v) => valid(v, 3))
  const left = taps.filter((n) => n === 1).length,
    right = taps.filter((n) => n === 2).length
  return {
    base: (left + 2 * right) % 3,
    fruit: (taps.find(Boolean) ?? 1) % 3,
    syrup: Math.min(5, Math.round(right / 3)),
    time: 1 + (taps.filter(Boolean).length % 5),
  }
}
