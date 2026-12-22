import { label, scene, type Item } from './trailMap'
import type { Lang } from '../../../shared/street'

type Paint = CanvasRenderingContext2D
const ink = '#3a2839',
  plum = '#533347',
  red = '#bc5541',
  gold = '#ffbd68',
  cream = '#ffedc2',
  mint = '#7eb59b'
const pad = (n: number) => String(n).padStart(2, '0')

function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  return ctx
}
function rect(c: Paint, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function frame(c: Paint, x: number, y: number, w: number, h: number, color: string) {
  rect(c, x + 6, y, w - 12, h, color)
  rect(c, x + 3, y + 3, w - 6, h - 6, color)
  rect(c, x, y + 6, w, h - 12, color)
}
function star(c: Paint, x: number, y: number, n: number, color: string) {
  rect(c, x - n, y - 1, n * 2 + 1, 3, color)
  rect(c, x - 1, y - n, 3, 2 * n + 1, color)
  rect(c, x - 3, y - 3, 7, 7, color)
}
function text(
  c: Paint,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  width: number,
  align: CanvasTextAlign = 'left',
  weight = 700,
) {
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.font = weight + ' ' + size + 'px "Chakra Petch","PingFang SC","Noto Sans SC",system-ui,sans-serif'
  c.fillText(s, x, y, width)
}
function lines(c: Paint, s: string, width: number, limit: number) {
  const out: string[] = []
  let row = ''
  const units =
    s
      .replace(/\s+/g, ' ')
      .trim()
      .match(/[a-zA-Z0-9'-]+|.[，。？！、：；,.!?]*/gu) ?? []
  for (const ch of units.flatMap((u) => (c.measureText(u).width <= width ? [u] : Array.from(u)))) {
    if (c.measureText(row + ch).width > width) {
      if (out.length === limit - 1) {
        while (c.measureText(row + '…').width > width) row = Array.from(row).slice(0, -1).join('')
        row = row.trimEnd() + '…'
        break
      }
      out.push(row.trimEnd())
      row = ''
    }
    if (!row && !ch.trim()) continue
    row += ch
  }
  if (row) out.push(row)
  return out
}

async function image(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

// Only the print supplied by the public shelf is eligible. Ignore all other UI, including
// siblings, inputs, story text and external resources. Preserve SVG paths at print size.
async function icon(svg: SVGSVGElement) {
  if (svg.querySelector('image,script,foreignObject,use')) throw Error('Unsupported drawing')
  const copy = svg.cloneNode(true) as SVGSVGElement
  const box = svg.viewBox.baseVal
  if (!box.width || !box.height) throw Error('Missing viewBox')
  const scale = 640 / Math.max(box.width, box.height)
  copy.setAttribute('width', String(Math.round(box.width * scale)))
  copy.setAttribute('height', String(Math.round(box.height * scale)))
  const xml = new XMLSerializer().serializeToString(copy)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
  try {
    return await image(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}
async function artwork(el: HTMLElement | null) {
  if (!el) return
  const canvas = el instanceof HTMLCanvasElement ? el : el.querySelector('canvas')
  if (canvas?.width && canvas.height) {
    const c = sheet(canvas.width, canvas.height)
    c.drawImage(canvas, 0, 0)
    // Ensure a cross-origin texture cannot taint the downloadable card.
    c.getImageData(0, 0, 1, 1)
    return c.canvas
  }
  const tiles = el.querySelectorAll<HTMLElement>('.tr-foam i,.td-grid span')
  if (tiles.length === 81 || tiles.length === 144) {
    const edge = Math.sqrt(tiles.length)
    const c = sheet(edge * 6, edge * 6)
    tiles.forEach((tile, i) =>
      rect(c, (i % edge) * 6, Math.floor(i / edge) * 6, 6, 6, getComputedStyle(tile).backgroundColor),
    )
    return c.canvas
  }
  const icons = [...el.querySelectorAll('svg')].slice(0, 12)
  if (icons.length === 1) return icon(icons[0])
  if (icons.length > 1) {
    const count = icons.length > 6 ? 4 : Math.min(icons.length, 3)
    const c = sheet(count * 96, Math.ceil(icons.length / count) * 96)
    const drawings = await Promise.all(icons.map(icon))
    drawings.forEach((drawing, i) => c.drawImage(drawing, (i % count) * 96, Math.floor(i / count) * 96, 96, 96))
    return c.canvas
  }
}
function stamp(c: Paint, art: HTMLCanvasElement | HTMLImageElement) {
  const k = Math.min(229 / art.width, 225 / art.height)
  const w = Math.round(k * art.width),
    h = Math.round(k * art.height)
  const x = 474 - w,
    y = 215 - Math.round(h / 2)
  frame(c, x - 8, y - 6, w + 24, h + 24, '#2d1d3480')
  frame(c, x - 12, y - 12, w + 24, h + 24, ink)
  frame(c, x - 9, y - 9, w + 18, h + 18, '#fff4da')
  rect(c, x, y, w, h, '#f4d7aa')
  c.drawImage(art, x, y, w, h)
  for (const edge of [0, 1]) {
    const left = edge ? x + w - 21 : x - 17
    const top = edge ? y + h + 1 : y - 10
    rect(c, left, top, 37, 10, '#f5bc65e3')
    for (let j = 0; j < 4; j++) rect(c, left + 4 + j * 8, top, 3, 10, '#fbd694')
  }
}
function route(c: Paint, item: Item, history: Item[], lang: Lang) {
  const stops = [...history.map((h) => h.from), item.from, item.to]
  const path = stops.length > 4 ? [stops[0], ...stops.slice(-3)] : stops
  const gap = 418 / path.length
  const px = (i: number) => Math.round(61 + gap * (i + 0.5))
  for (let x = px(0); x < px(path.length - 1); x += 10) rect(c, x, 605, 6, 2, '#9b6b59')
  path.forEach((place, i) => {
    const current = i === path.length - 1
    const x = px(i)
    rect(c, x - 7, 599, 14, 14, cream)
    rect(c, x - 5, 601, 10, 10, current ? red : plum)
    rect(c, x - 2, 604, 4, 4, current ? gold : cream)
    text(c, label(place, lang), x, 628, 13, current ? red : ink, gap - 6, 'center')
  })
  if (stops.length > 4) text(c, '…', px(0) + gap / 2, 597, 15, ink, 20, 'center')
}

export async function saveTrailCard(item: Item, history: Item[], lang: Lang, preview: HTMLElement | null) {
  const zh = lang === 'zh'
  if (item.local) throw Error(zh ? '请先公开作品。' : 'Publish the work first.')
  const path = history.filter((h) => !h.local)
  const s = scene(item.from)
  const [land, art] = await Promise.all([image(s.url), artwork(preview).catch(() => undefined)])
  const c = sheet(1080, 1440)
  c.scale(2, 2)
  rect(c, 0, 0, 540, 720, ink)
  frame(c, 10, 10, 520, 700, gold)
  frame(c, 13, 13, 514, 694, plum)
  frame(c, 18, 18, 504, 684, cream)
  frame(c, 23, 23, 494, 674, ink)
  rect(c, 29, 68, 482, 588, cream)
  const number = item.id
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase()
  star(c, 46, 46, 8, gold)
  text(c, 'POP TOWN', 66, 46, 19, cream, 118)
  text(c, zh ? '小镇图鉴' : 'FIELD NOTES', 193, 46, 14, mint, 128)
  text(c, '№ ' + number, 488, 46, 16, gold, 143, 'right')
  const scale = land.naturalWidth / 1672
  const w = Math.round(512 * scale),
    h = Math.round(338 * scale)
  const left = Math.max(0, Math.min(land.naturalWidth - w, Math.round(s.x * scale - w * (art ? 0.3 : 0.5))))
  const top = Math.max(0, Math.min(land.naturalHeight - h, Math.round((s.y - 57) * scale - h * 0.5)))
  rect(c, 27, 65, 486, 313, ink)
  c.drawImage(land, left, top, w, h, 32, 69, 476, 305)
  if (art) stamp(c, art)
  const from = label(item.from, lang)
  const width = Math.max(112, Math.min(218, from.length * (zh ? 16 : 10) + 43))
  frame(c, 44, 325, width, 34, ink)
  star(c, 60, 341, 6, gold)
  text(c, from, 74, 342, 16, cream, width - 37)
  const date = new Date(item.createdAt)
  const calendar = date.getFullYear() + '.' + pad(date.getMonth() + 1) + '.' + pad(date.getDate())
  text(c, item.author || (zh ? '匿名旅人' : 'A traveler'), 50, 403, 15, red, 286)
  text(c, calendar, 488, 403, 15, plum, 146, 'right')
  const size = c.measureText(item.title).width > 430 ? 24 : 28
  text(c, '', 0, 0, size, ink, 430)
  const title = lines(c, item.title, 434, 2)
  title.forEach((row, i) => text(c, row, 49, 439 + i * 33, size, ink, 440))
  const y = title.length > 1 ? 504 : 474
  text(c, '', 0, 0, 16, ink, 430, 'left', 500)
  lines(c, item.text, 434, title.length > 1 ? 2 : 3).forEach((row, i) =>
    text(c, row, 50, y + i * 23, 16, plum, 440, 'left', 500),
  )
  for (let x = 49; x < 490; x += 11) rect(c, x, 550, 6, 2, '#c88a5d')
  text(c, zh ? '沿途印章' : 'ON THE TRAIL', 50, 574, 14, plum, 220)
  text(c, zh ? '第 ' + (path.length + 1) + ' 棒' : 'LEG ' + (path.length + 1), 488, 574, 14, red, 132, 'right')
  route(c, item, path, lang)
  rect(c, 29, 651, 482, 6, ink)
  for (let x = 41; x < 493; x += 12) {
    rect(c, x, 648, 6, 5, ink)
    rect(c, x, 656, 6, 4, mint)
  }
  text(
    c,
    zh ? '樱花海湾   ×   溪畔工坊   ×   竹泉山谷' : 'CHERRY BAY   ×   COMMONS   ×   BAMBOO FALLS',
    270,
    676,
    13,
    cream,
    386,
    'center',
  )
  star(c, 48, 676, 6, gold)
  star(c, 492, 676, 6, gold)
  const blob = await new Promise<Blob | null>((resolve) => c.canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw Error(zh ? '无法生成图鉴卡。' : 'Unable to create card.')
  const a = document.createElement('a')
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = 'PopTown-' + number + '.png'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
