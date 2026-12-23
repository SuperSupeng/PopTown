import type { Zone } from '../../../packs/districts'
import { seasonalColor, type Season } from '../climate'
import { liteDistrict } from '../streetDetail'
import type { Context } from '../streetActors'
import type { Model } from './layout'
import type { Lens } from './projection'

export function surface(w: number, h: number) {
  const layer = document.createElement('canvas')
  layer.width = w
  layer.height = h
  return layer.getContext('2d')!
}

// Ground is in the same coordinates as navigation. Keep raised objects out of
// the floor texture, so the back of a house never appears underfoot.
function terrain(area: Zone, tiles: HTMLImageElement, objects: Model[]) {
  const ctx = surface(1984, 1450)
  const textures = [0, 1, 2, 3].map((i) => {
    const n = [176, 168, 148, 252][i],
      tile = surface(n, n)
    tile.drawImage(tiles, (i % 2) * 627 + 2, Math.floor(i / 2) * 627 + 2, 623, 623, 0, 0, n, n)
    return ctx.createPattern(tile.canvas, 'repeat')!
  })
  ctx.translate(144, 144)
  const [dirt, grass, planks, sea] = textures
  ctx.fillStyle = sea
  ctx.fillRect(-144, -144, 1984, 1450)
  function track(material: CanvasPattern, size: number, points: number[]) {
    ctx.strokeStyle = material
    ctx.lineWidth = size
    ctx.beginPath()
    ctx.moveTo(points[0], points[1])
    for (let k = 2; k < points.length; k += 2) ctx.lineTo(points[k], points[k + 1])
    ctx.stroke()
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.fillStyle = grass
  ctx.fillRect(-108, -100, 1890, area === 'bay' ? 856 : area === 'valley' ? 838 : 984)
  let seed = 127
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function road(size: number, ...points: number[]) {
    ctx.globalAlpha = 0.47
    track(dirt, size + 10, points)
    ctx.globalAlpha = 1
    track(dirt, size, points)
    for (let k = 2; k < points.length; k += 2) {
      const dx = points[k] - points[k - 2],
        dy = points[k + 1] - points[k - 1]
      const len = Math.hypot(dx, dy)
      for (let i = 0; i < len; i += 3) {
        const r = (size * 0.5 + rand() * 13 - 6) * (rand() > 0.5 ? 1 : -1)
        ctx.fillStyle = rand() < 0.28 ? grass : dirt
        ctx.fillRect(
          points[k - 2] + (dx * i + dy * r) / len,
          points[k - 1] + (dy * i - dx * r) / len,
          2 + rand() * 7,
          2 + rand() * 6,
        )
      }
    }
  }
  if (area === 'bay') {
    track(sea, 87, [0, 67, 795, 96, 1300, 76, 1700, 101])
    road(92, 830, 790, 830, 584, 842, 526, 845, 314)
    road(81, 108, 399, 382, 431, 600, 418, 838, 500, 1130, 410, 1514, 390)
    road(84, 87, 634, 442, 626, 645, 617, 835, 570, 1046, 620, 1217, 642, 1480, 632)
    road(54, 121, 637, 148, 367, 323, 296, 381, 158, 410, 43)
    road(59, 507, 439, 594, 204, 474, 156, 278, 150)
    road(64, 1048, 449, 1093, 234, 1249, 177, 1588, 163, 1573, 74)
    road(59, 1510, 668, 1530, 385)
    road(42, 246, 827, 373, 805)
    ctx.fillStyle = planks
    ctx.fillRect(286, 791, 916, 75)
    ctx.fillRect(690, 741, 259, 120)
    ctx.fillRect(365, 42, 85, 98)
    ctx.fillRect(1537, 43, 85, 100)
    ctx.fillStyle = dirt
    ctx.fillRect(53, 728, 254, 136)
    // Individually laid sun-bleached pavers around the spring.
    for (let k = 0; k < 6; k++) {
      const count = 15 + k * 5
      for (let j = 0; j < count; j++) {
        const a = ((j + (k % 2) * 0.5) * Math.PI * 2) / count
        ctx.save()
        ctx.translate(837, 496)
        ctx.rotate(a)
        ctx.translate(56 + k * 14, 0)
        ctx.fillStyle = '#86634c'
        ctx.fillRect(-7, -11, 15, 23)
        ctx.fillStyle = ['#dcc2a1', '#dbc19d', '#cbab8a', '#efcba2'][Math.floor(rand() * 4)]
        ctx.fillRect(-6.6, -10, 13.6, 21)
        ctx.fillStyle = '#ffdfa6'
        ctx.fillRect(-6, -9, 1.6, 19)
        ctx.restore()
      }
    }
  } else if (area === 'commons') {
    track(sea, 65, [700, 12, 1150, 35, 1470, 96, 1590, 272])
    road(88, 814, 911, 838, 705, 737, 525, 800, 279, 833, 71)
    road(69, 151, 382, 441, 389, 633, 399, 759, 496, 1045, 541, 1297, 367, 1475, 340)
    road(79, 443, 777, 695, 820, 842, 719, 1044, 819, 1290, 801)
    road(53, 221, 810, 99, 578, 173, 398)
    road(53, 1372, 793, 1510, 687, 1431, 515, 1271, 395)
    ctx.fillStyle = planks
    ctx.fillRect(737, 857, 157, 187)
    ctx.fillRect(765, 32, 142, 106)
  } else {
    track(sea, 128, [625, 53, 401, 218, 356, 299, 8, 287])
    track(sea, 89, [1086, 132, 1134, 282, 1270, 320])
    road(90, 212, 498, 476, 479, 749, 428, 879, 394, 1205, 447, 1536, 458)
    road(78, 492, 316, 503, 522, 674, 648, 815, 735, 1092, 625, 1338, 506)
    road(68, 817, 449, 835, 293)
    ctx.fillStyle = planks
    ctx.fillRect(700, 716, 202, 282)
    ctx.fillRect(117, 388, 259, 122)
  }
  // Tie each shop to its doorstep. These foundations follow the building if
  // the layout changes. In particular the waterside stage needs a deck.
  for (const m of objects) {
    if (!m.thickness) continue
    const width = m.w * 0.87
    const left = m.x - width / 2
    const top = m.y - m.thickness
    if (m.kind === 'stage') {
      ctx.fillStyle = '#543229'
      ctx.fillRect(left - 8, top - 3, width + 16, m.thickness + 47)
      ctx.fillStyle = planks
      ctx.fillRect(left - 6, top, width + 12, m.thickness + 42)
      continue
    }
    ctx.fillStyle = '#665348'
    ctx.fillRect(left, top, width, m.thickness + 4)
    const length = Math.ceil(width / 22)
    const stone = width / length
    for (let row = 0; row < 3; row++) {
      const margin = row === 2 ? Math.floor(length / 4) : 0
      const y = m.y - 1 + row * 11
      for (let col = margin; col < length - margin; col++) {
        const x = left + col * stone
        ctx.fillStyle = '#76614e'
        ctx.fillRect(x, y, stone + 0.5, 12)
        ctx.fillStyle = ['#b99979', '#c9ae88', '#cfb591'][(row * 5 + col * 7) % 3]
        ctx.fillRect(x + 0.5, y, stone - 0.7, 10)
        ctx.fillStyle = '#ffe8ba'
        ctx.fillRect(x + 1, y + 0.5, stone - 1.5, 1)
      }
    }
  }
  for (const m of objects) {
    if (m.kind === 'boat' || m.kind === 'sign') continue
    const tree = m.kind === 'oak' || m.kind === 'cherry'
    ctx.fillStyle = tree ? '#38354948' : '#39253847'
    ctx.beginPath()
    ctx.ellipse(m.x - m.w * 0.1, m.y, m.w * 0.55, m.h * (tree ? 0.3 : 0.12), 0.14, 0, Math.PI * 2)
    ctx.fill()
    if (tree)
      for (let n = 0; n < 82; n++) {
        ctx.fillRect(
          m.x + (rand() - 0.6) * m.w,
          m.y + (rand() - 0.5) * m.h * 0.6,
          rand() * 12 + 3,
          rand() * 8 + 4,
        )
      }
  }
  return ctx.canvas
}

// The ground is opaque. Blend pairs of channels together in integer lanes
// so a paving stone close to the camera doesn't jump a whole texel per step.
function mix(a: number, b: number, t: number) {
  const s = 256 - t
  const rb = Math.imul(a & 0xff00ff, s) + Math.imul(b & 0xff00ff, t)
  const g = Math.imul(a & 0xff00, s) + Math.imul(b & 0xff00, t)
  return 0xff000000 | ((rb >>> 8) & 0xff00ff) | ((g >>> 8) & 0xff00)
}

// A level lens projects the floor to parallel scanlines. Walk a constant
// world vector per row, sampling the prelit texture without copying a canvas
// for each scanline. Cache the finished sky and ground when standing still.
export function landscape(area: Zone, ground: HTMLImageElement, sky: HTMLImageElement, objects: Model[]) {
  const lite = liteDistrict(area)
  const back = surface(1, 1),
    floor = surface(1, 1)
  const field = terrain(area, ground, objects)
  const { width: stride, height: limit } = field
  const pixels = field.getContext('2d')!.getImageData(0, 0, stride, limit).data
  field.width = 1
  const data = new Uint32Array(pixels.buffer)
  // Only land can change colour. Retain the original paint once, then
  // restore it before tinting so season changes never compound.
  const land = pixels.subarray(0, stride * (144 + 884) * 4)
  let original: Uint8ClampedArray | undefined
  let painted: Season = 'spring'
  let rows: ImageData | undefined
  let out: Uint32Array
  let old: Lens | undefined
  return (c: Context, v: Lens, season: Season = 'spring') => {
    if (season !== painted) {
      if (!original) original = land.slice()
      else land.set(original)
      seasonalColor(land, season)
      painted = season
      old = undefined
    }
    const { width: w, height: h, horizon, f } = v
    if (
      !old ||
      v.width !== old.width ||
      v.height !== old.height ||
      old.x !== v.x ||
      old.y !== v.y ||
      v.yaw !== old.yaw ||
      v.f !== old.f ||
      v.setback !== old.setback ||
      v.horizon !== old.horizon ||
      old.eye !== v.eye
    ) {
      // Only the projected landscape changes resolution. Window panels,
      // actor frames and hit tests still use the actual viewport.
      const ratio = lite ? Math.min(1, 640 / w, 432 / h) : Math.min(1, 1024 / w, 720 / h)
      const W = Math.max(1, Math.round(w * ratio)),
        H = Math.max(1, Math.round(h * ratio))
      if (back.canvas.width !== W || back.canvas.height !== H) {
        back.canvas.width = W
        back.canvas.height = H
      }
      const half = W / 2,
        skyW = Math.ceil(Math.max(Math.PI * f * ratio, H * 1.7, half)),
        skyH = skyW * 0.5
      const edge = horizon * ratio,
        pan = (((v.yaw / Math.PI + 0.5) % 2) + 2) % 2
      back.fillStyle = '#0074ba'
      back.fillRect(0, 0, W, H)
      for (let i = -1; i <= 3; i++) {
        const dx = Math.round(half + (i - pan) * skyW)
        if (dx > W || dx + skyW < 0) continue
        back.save()
        back.translate(dx, edge - skyH * 0.95)
        if (Math.abs(i) % 2) {
          back.translate(skyW, 0)
          back.scale(-1, 1)
        }
        back.drawImage(sky, 0, 0, skyW, skyH)
        back.restore()
      }
      const focal = f * ratio
      const first = Math.min(H - 1, Math.max(0, Math.floor(edge + (v.eye * focal) / (1600 + v.setback))))
      const n = H - first
      // Allocate in bands so small changes of camera pitch reuse storage.
      if (!rows || rows.width !== W || rows.height < n || rows.height > H + 64) {
        const capacity = Math.ceil(n / 64) * 64
        floor.canvas.width = W
        floor.canvas.height = capacity
        rows = floor.createImageData(W, capacity)
        out = new Uint32Array(rows.data.buffer)
      }
      const centerX = v.x + 144,
        centerY = v.y + 144
      for (let y = first, j = 0; y < H; y++) {
        const k = v.eye / (y + 0.5 - edge),
          d = focal * k - v.setback
        // Increment 16.16 texture coordinates instead of flooring two
        // floats and rebuilding both fractional weights at every pixel.
        const dx = Math.round(v.cos * k * 65536),
          dy = Math.round(v.sin * k * 65536)
        let x0 = Math.round((centerX + v.sin * d) * 65536 - dx * (half - 0.5)),
          y0 = Math.round((centerY - v.cos * d) * 65536 - dy * (half - 0.5))
        for (let x = 0; x < W; x++, x0 += dx, y0 += dy) {
          let u = x0 >> 16,
            b = y0 >> 16
          if (b >= limit - 1 || b < 0 || u < 0 || u >= stride - 1) {
            u = (((u % 1512) + 1512) % 1512) + 145
            b = 1210 + Math.abs(b % 231)
            out[j++] = data[b * stride + u]
            continue
          }
          const index = b * stride + u
          if (k >= 1) out[j++] = data[index]
          else {
            const tx = (x0 >>> 8) & 255
            const ty = (y0 >>> 8) & 255
            const row = index + stride
            out[j++] = mix(mix(data[index], data[index + 1], tx), mix(data[row], data[row + 1], tx), ty)
          }
        }
      }
      floor.putImageData(rows, 0, 0)
      back.drawImage(floor.canvas, 0, 0, W, n, 0, first, W, n)
      const haze = back.createLinearGradient(0, edge - 6, 0, first + H * 0.084)
      haze.addColorStop(0, '#d5f1efb9')
      haze.addColorStop(1, '#fbe2b700')
      back.fillStyle = haze
      back.fillRect(0, edge - 6, W, first + H * 0.084 - edge + 6)
      old = v
    }
    c.imageSmoothingEnabled = false
    c.drawImage(back.canvas, 0, 0, w, h)
    c.imageSmoothingEnabled = true
  }
}
