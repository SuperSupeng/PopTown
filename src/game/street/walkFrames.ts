import type { Context } from './streetActors'

// Lazy full-body frames for the overview. The maximum quantization error
// of a planted shoe is 38/48 world units (56/48 for the player). Near the
// street camera use the source illustrations and continuous stride instead.
const columns = 6
const rows = 4
const frameCount = columns * rows
const w = 128
const h = 144
const maxSheets = 10 // Up to 16.9 MiB in RGBA, shared by both views.
type Sheet = { context: Context; source: HTMLImageElement; ready: number }
const sheets = new Map<number, Sheet>()

function sheetFor(key: number, source: HTMLImageElement) {
  let sheet = sheets.get(key)
  if (sheet) sheets.delete(key)
  if (!sheet && sheets.size === maxSheets) {
    const [oldest, recycled] = sheets.entries().next().value!
    sheets.delete(oldest)
    sheet = recycled
    sheet.ready = 0
  }
  if (!sheet) {
    const canvas = document.createElement('canvas')
    canvas.width = w * columns
    canvas.height = h * rows
    const context = canvas.getContext('2d')
    if (!context) return
    sheet = { context, source, ready: 0 }
  } else if (sheet.source !== source) {
    sheet.source = source
    sheet.ready = 0
  }
  sheets.set(key, sheet)
  return sheet
}

export function drawWalkFrame(
  c: Context,
  source: HTMLImageElement,
  key: number,
  distance: number,
  cycle: number,
  paint: (ctx: Context, distance: number) => void,
) {
  const transform = c.getTransform?.()
  const sheet =
    typeof document !== 'undefined' && transform && Math.abs(transform.d) <= 2
      ? sheetFor(key, source)
      : undefined
  if (!sheet) {
    c.save()
    paint(c, distance)
    c.restore()
    return
  }
  const frame = Math.round((distance / cycle) * frameCount) % frameCount
  const x = (frame % columns) * w
  const y = Math.floor(frame / columns) * h
  const ctx = sheet.context
  if (!(sheet.ready & (1 << frame))) {
    ctx.save()
    ctx.translate(x, y)
    ctx.clearRect(0, 0, w, h)
    ctx.translate(64, 132)
    ctx.scale(2, 2)
    paint(ctx, (frame * cycle) / frameCount)
    ctx.restore()
    sheet.ready |= 1 << frame
  }
  c.drawImage(ctx.canvas, x, y, w, h, -32, -66, 64, 72)
}
