import type { ClaySculpture } from '../../shared/street'
import type { CupShape } from '../../shared/cup-shape.mjs'

export type { CupShape }
export type TinyCup = { id: string; shape: CupShape }
export type CupNews = { id: string; cupId: string; kind: 'created' | 'selected' | 'gift'; createdAt: number }
type CupLetter = { id: string; incoming: boolean; status: string; messages: { id: string; mine: boolean }[] }
export type CupOverview = {
  shelf?: TinyCup[]
  mine: (TinyCup & { uses: number; name: string; active: boolean })[]
  orders: { cup: TinyCup & { name: string } }[]
  letters: CupLetter[]
  gifts: { id: string; incoming?: boolean; status?: string }[]
  carried: TinyCup | null
  events: CupNews[]
  foam?: { id: string; cupId: string; createdAt: number }[]
}
export type Pet = { title: string; grid: string[]; id?: string; maker?: string }
export type Extras = { cup?: CupShape | null; pet?: string[] | null }

// Keep private stories and conversations in the café. The town only
// observes counters, artwork and anonymous shelf events.
export function receipts(state: CupOverview) {
  return [
    ...state.mine.filter((c) => c.uses).map((c) => c.id + '-' + c.uses),
    ...(state.foam ?? []).map((piece) => 'foam-' + piece.id),
    ...state.letters.flatMap((l) => [
      ...(l.incoming || l.status === 'accepted' ? [l.id + '-' + l.status] : []),
      ...l.messages.filter((m) => !m.mine).map((m) => m.id),
    ]),
    ...state.gifts.map((g) => g.id),
  ]
}

export function clayPet(piece: Pick<ClaySculpture, 'radii' | 'colorHex' | 'stickers' | 'title'>): Pet {
  const grid = Array.from({ length: 144 }, (_, i) => {
    const x = (i % 12) - 5.5,
      y = Math.floor(i / 12) - 5.5
    const degrees = (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1
    const radius = piece.radii[Math.round(degrees * 24) % 24] * 4.55
    const ratio = Math.hypot(x, y) - radius
    return ratio > 0 ? '' : ratio > -0.86 ? '#653746' : x < -1 && y < -1 && ratio > -2 ? '#ffeac1' : piece.colorHex
  })
  for (const sticker of piece.stickers) {
    const x = Math.round(sticker.x * 4 + 5.5),
      y = Math.round(sticker.y * 4 + 5.5)
    const ink = sticker.kind === 'flower' ? '#fff5dc' : sticker.kind === 'eyes' ? '#391c38' : '#ffbb45'
    for (const side of sticker.kind === 'eyes' ? [-1, 1] : [0]) {
      const i = y * 12 + x + side
      if (grid[i]) grid[i] = ink
    }
  }
  return { title: piece.title, grid }
}

declare global {
  interface Window {
    Pottery?: { paint: (canvas: HTMLCanvasElement, shape: CupShape, filled?: boolean) => void }
  }
}
let painter: Promise<void> | undefined
export function loadCupPainter() {
  if (!painter)
    painter = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.onload = () => resolve()
      script.onerror = () => {
        painter = undefined
        reject(new Error('Cup art unavailable'))
      }
      script.src = '/cup/pottery.js'
      document.head.append(script)
    })
  return painter
}

const cups = new Map<string, HTMLCanvasElement>()
export function getCupArt(shape: CupShape) {
  const key = JSON.stringify(shape)
  if (!cups.has(key)) {
    if (!window.Pottery) return
    const canvas = document.createElement('canvas')
    window.Pottery.paint(canvas, shape, true)
    if (cups.size > 63) cups.clear()
    cups.set(key, canvas)
  }
  return cups.get(key)
}
