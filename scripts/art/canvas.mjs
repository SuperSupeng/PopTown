import { deflateSync } from 'node:zlib'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

// --- Zero-dep PNG encoder ---
const CRC = new Uint32Array(256)
for (let n = 0; n < 256; n += 1) {
  let c = n
  for (let k = 0; k < 8; k += 1) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const t = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
  return Buffer.concat([len, t, data, crc])
}

export function hex(c, a = 255) {
  const s = c.startsWith('#') ? c.slice(1) : c
  return [
    Number.parseInt(s.slice(0, 2), 16),
    Number.parseInt(s.slice(2, 4), 16),
    Number.parseInt(s.slice(4, 6), 16),
    a,
  ]
}

export function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
    Math.round(a[3] + (b[3] - a[3]) * k),
  ]
}

export function alpha(c, a) {
  return [c[0], c[1], c[2], Math.max(0, Math.min(255, Math.round(a)))]
}

export function hash2(x, y, seed = 1337) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function smoothNoise(x, y, scale, seed = 1337) {
  const sx = x / scale
  const sy = y / scale
  const x0 = Math.floor(sx)
  const y0 = Math.floor(sy)
  const fx = sx - x0
  const fy = sy - y0
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash2(x0, y0, seed)
  const b = hash2(x0 + 1, y0, seed)
  const c = hash2(x0, y0 + 1, seed)
  const d = hash2(x0 + 1, y0 + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export function tileableNoise(x, y, period, scale, seed = 1337) {
  const p = Math.max(1, Math.round(period / scale))
  const sx = (x / period) * p
  const sy = (y / period) * p
  const x0 = ((Math.floor(sx) % p) + p) % p
  const y0 = ((Math.floor(sy) % p) + p) % p
  const x1 = (x0 + 1) % p
  const y1 = (y0 + 1) % p
  const fx = sx - Math.floor(sx)
  const fy = sy - Math.floor(sy)
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash2(x0, y0, seed)
  const b = hash2(x1, y0, seed)
  const c = hash2(x0, y1, seed)
  const d = hash2(x1, y1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export function fbm(x, y, seed = 1337) {
  return (
    smoothNoise(x, y, 9, seed) * 0.55 +
    smoothNoise(x, y, 4.5, seed + 17) * 0.3 +
    smoothNoise(x, y, 2.2, seed + 53) * 0.15
  )
}

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

export function bayer(x, y) {
  return (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16
}

// --- PopTown Sunlit Warm Hue-Shifted Pixel Palette ---
export const P = {
  // Core Neutrals & Warm Espresso Ink (#251A13)
  ink: hex('#251A13'),
  inkDeep: hex('#1C130E'),
  inkSoft: hex('#4A372B'),
  inkWarm: hex('#3D2B22'),

  creamHi: hex('#FFFDF6'),
  cream: hex('#FFF9EB'),
  creamMid: hex('#F2E6CC'),
  creamShade: hex('#D8C8AA'),
  creamDeep: hex('#B5A284'),

  // Acid Lime (#DFFF2F / #B4F022) — sunlit yellow hi -> lush leaf shadow
  limeSpec: hex('#FFFFBD'),
  limeHi: hex('#F2FF70'),
  lime: hex('#DFFF2F'),
  limePcb: hex('#AEEA1E'),
  limeShade: hex('#6CB814'),
  limeDeep: hex('#3A7312'),

  // Warm Sakura Rose-Pink (#F9A6CB / #FF78AE) — joyful blossom hi -> warm berry shadow
  lilacSpec: hex('#FFF2F7'),
  lilacHi: hex('#FFC8DF'),
  lilac: hex('#F98AB9'),
  lilacShade: hex('#DB5B93'),
  lilacDeep: hex('#993062'),
  lilacDark: hex('#5E1C3D'),

  // Dedicated Coral-Pink Sakura & Pixel Heart Ramp (from town.png / heart.png)
  sakuraSpec: hex('#FFF3F8'),
  sakuraHi: hex('#FFC4DD'),
  sakura: hex('#FF78AE'),
  sakuraShade: hex('#E24887'),
  sakuraDeep: hex('#9E265B'),

  // Opening Indigo (#5456BE) — periwinkle hi -> midnight blue shadow
  indigoSpec: hex('#B5B8FF'),
  indigoHi: hex('#8285E6'),
  indigo: hex('#5456BE'),
  indigoShade: hex('#3B3D96'),
  indigoDeep: hex('#252763'),

  // Biotech / Electric Cyan (#00B3FA) — ice aqua hi -> deep ocean shadow
  cyanSpec: hex('#D9F7FF'),
  cyanHi: hex('#7CE0FF'),
  cyan: hex('#00B3FA'),
  cyanShade: hex('#0085C7'),
  cyanDeep: hex('#0A5385'),
  cyanDark: hex('#0A2F52'),

  // Hardware Bronze (#795E4B)
  bronzeHi: hex('#B89880'),
  bronze: hex('#795E4B'),
  bronzeShade: hex('#5D4637'),
  bronzeDeep: hex('#3F2D23'),

  // Sunlit Terracotta Red Brick (#D86842) — sunny peach hi -> rich terracotta mortar
  brickSpec: hex('#FFD0AE'),
  brickHi: hex('#F08E62'),
  brickMid: hex('#D86842'),
  brickShade: hex('#B24A2C'),
  brickDeep: hex('#762D1D'),

  // Architectural Warm Steel & Slate
  slateSpec: hex('#9BA1AD'),
  slateHi: hex('#6C717E'),
  slateMid: hex('#474B57'),
  slateShade: hex('#30323B'),
  slateDeep: hex('#222126'),

  // Subtropical Shenzhen Foliage (Sunlit town.png golden-yellow sunlit crown -> lush emerald shadow)
  grassSpec: hex('#F5FF78'),
  grassHi: hex('#C8F246'),
  grassLit: hex('#8ED63C'),
  grassMid: hex('#54B034'),
  grassShade: hex('#2F8030'),
  grassDeep: hex('#1A4E28'),

  // Warm Teak / Cedar Timber
  woodSpec: hex('#FAE0B4'),
  woodHi: hex('#E8B77D'),
  woodMid: hex('#BE814A'),
  woodShade: hex('#915B32'),
  woodDeep: hex('#5F3820'),

  // Stardew Cedar / Terracotta Roof Shingles
  shingleHi: hex('#D9875E'),
  shingleMid: hex('#B56143'),
  shingleShade: hex('#8B4232'),
  shingleDeep: hex('#5E2924'),

  // Coastal Village Stone & Mossy Bridge Masonry
  stoneSpec: hex('#F4EFE2'),
  stoneHi: hex('#DDD7C7'),
  stoneMid: hex('#B6B1A2'),
  stoneShade: hex('#86847A'),
  stoneDeep: hex('#575854'),

  // Subtropical Bamboo Grove Ramp
  bambooSpec: hex('#E3F79B'),
  bambooHi: hex('#B5DF68'),
  bambooMid: hex('#7AB34B'),
  bambooShade: hex('#4B823E'),
  bambooDeep: hex('#28522E'),

  // Cozy Campfire Flame & Ember Ramp
  fireSpec: hex('#FFFDE0'),
  fireHi: hex('#FFD95E'),
  fireMid: hex('#FA8C32'),
  fireDeep: hex('#C94228'),

  // Glass & Warm Lit Interiors
  glassSpec: hex('#FFFFFF'),
  glassHi: hex('#D9F6FF'),
  glassMid: hex('#6EC2E6'),
  glassShade: hex('#3A88B4'),
  glassDeep: hex('#1F5178'),

  warmSpec: hex('#FFFBE0'),
  warmHi: hex('#FFEBA3'),
  warmMid: hex('#F4BD62'),
  warmDeep: hex('#BA7834'),

  // Accents & Extended Character Palette
  coralHi: hex('#FFB6A3'),
  coral: hex('#EC705D'),
  coralDeep: hex('#A83C35'),
  amberHi: hex('#FFE48C'),
  amber: hex('#F2B03E'),
  amberDeep: hex('#A86919'),
  mintHi: hex('#C2F8E3'),
  mint: hex('#6ED8B8'),
  mintDeep: hex('#348C79'),
  sageHi: hex('#BFE0B6'),
  sage: hex('#7BA878'),
  sageDeep: hex('#4A6E4E'),
  roseHi: hex('#F7B5C8'),
  rose: hex('#D96B8C'),
  roseDeep: hex('#8F3958'),
  tealHi: hex('#8CE0DE'),
  teal: hex('#2C9CA0'),
  tealDeep: hex('#185E68'),
  goldHi: hex('#FFE98F'),
  gold: hex('#E5AE32'),
  goldDeep: hex('#9E6A14'),

  // Shadows (warm espresso-violet tint for sunlit town.png warmth!)
  shadowFaint: hex('#261B1A', 38),
  shadowSoft: hex('#221818', 66),
  shadowMed: hex('#1D1415', 102),
  shadowDeep: hex('#160F11', 146),
  white: hex('#FFFFFF'),
}

// Compact 3x5 pixel font for micro-signage (W03, C2, AI, CAFE, DEMO, LIVE, etc.)
const FONT3X5 = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['111', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '111', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['110', '001', '010', '100', '111'],
  3: ['110', '001', '010', '001', '110'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '110', '001', '110'],
  6: ['011', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '110'],
  '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '.': ['000', '000', '000', '000', '010'],
  '/': ['001', '001', '010', '100', '100'],
  ' ': ['000', '000', '000', '000', '000'],
}

export class Canvas {
  constructor(w, h) {
    this.width = w
    this.height = h
    this.data = new Uint8Array(w * h * 4)
  }

  get(x, y) {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return [0, 0, 0, 0]
    const i = (iy * this.width + ix) * 4
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]]
  }

  set(x, y, col) {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return
    const [r, g, b, a] = col
    const i = (iy * this.width + ix) * 4
    if (a >= 255) {
      this.data[i] = r
      this.data[i + 1] = g
      this.data[i + 2] = b
      this.data[i + 3] = 255
      return
    }
    if (a <= 0) return
    const sa = a / 255
    const da = this.data[i + 3] / 255
    const oa = sa + da * (1 - sa)
    if (oa <= 0) return
    this.data[i] = Math.round((r * sa + this.data[i] * da * (1 - sa)) / oa)
    this.data[i + 1] = Math.round((g * sa + this.data[i + 1] * da * (1 - sa)) / oa)
    this.data[i + 2] = Math.round((b * sa + this.data[i + 2] * da * (1 - sa)) / oa)
    this.data[i + 3] = Math.round(oa * 255)
  }

  replace(x, y, col) {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return
    const i = (iy * this.width + ix) * 4
    this.data[i] = col[0]
    this.data[i + 1] = col[1]
    this.data[i + 2] = col[2]
    this.data[i + 3] = col[3]
  }

  rect(x, y, w, h, col) {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const x1 = Math.floor(x + w)
    const y1 = Math.floor(y + h)
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) this.set(px, py, col)
    }
  }

  ditherRect(x, y, w, h, colA, colB, ratio = 0.5) {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const x1 = Math.floor(x + w)
    const y1 = Math.floor(y + h)
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        this.set(px, py, bayer(px, py) < ratio ? colB : colA)
      }
    }
  }

  gradRect(x, y, w, h, topCol, botCol, dither = true) {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const iw = Math.floor(w)
    const ih = Math.floor(h)
    for (let py = 0; py < ih; py += 1) {
      const t = py / Math.max(1, ih - 1)
      for (let px = 0; px < iw; px += 1) {
        const col = dither ? (bayer(x0 + px, y0 + py) < t ? botCol : topCol) : mix(topCol, botCol, t)
        this.set(x0 + px, y0 + py, col)
      }
    }
  }

  stroke(x, y, w, h, col) {
    this.rect(x, y, w, 1, col)
    this.rect(x, y + h - 1, w, 1, col)
    this.rect(x, y, 1, h, col)
    this.rect(x + w - 1, y, 1, h, col)
  }

  line(x0, y0, x1, y1, col, thickness = 1) {
    let ix0 = Math.round(x0)
    let iy0 = Math.round(y0)
    const ix1 = Math.round(x1)
    const iy1 = Math.round(y1)
    const dx = Math.abs(ix1 - ix0)
    const dy = Math.abs(iy1 - iy0)
    const sx = ix0 < ix1 ? 1 : -1
    const sy = iy0 < iy1 ? 1 : -1
    let err = dx - dy
    while (true) {
      if (thickness <= 1) this.set(ix0, iy0, col)
      else this.rect(ix0 - Math.floor(thickness / 2), iy0 - Math.floor(thickness / 2), thickness, thickness, col)
      if (ix0 === ix1 && iy0 === iy1) break
      const e2 = err * 2
      if (e2 > -dy) {
        err -= dy
        ix0 += sx
      }
      if (e2 < dx) {
        err += dx
        iy0 += sy
      }
    }
  }

  ellipse(cx, cy, rx, ry, col) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y += 1) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x += 1) {
        const dx = (x + 0.5 - cx) / rx
        const dy = (y + 0.5 - cy) / ry
        if (dx * dx + dy * dy <= 1) this.set(x, y, col)
      }
    }
  }

  ring(cx, cy, rx, ry, innerRatio, col) {
    const ir2 = innerRatio * innerRatio
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y += 1) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x += 1) {
        const dx = (x + 0.5 - cx) / rx
        const dy = (y + 0.5 - cy) / ry
        const d2 = dx * dx + dy * dy
        if (d2 <= 1 && d2 >= ir2) this.set(x, y, col)
      }
    }
  }

  roundRect(x, y, w, h, r, col) {
    for (let py = Math.floor(y); py < Math.floor(y + h); py += 1) {
      for (let px = Math.floor(x); px < Math.floor(x + w); px += 1) {
        const lx = px - x
        const ly = py - y
        const dx = lx < r ? r - lx - 0.5 : lx >= w - r ? lx - (w - r) + 0.5 : 0
        const dy = ly < r ? r - ly - 0.5 : ly >= h - r ? ly - (h - r) + 0.5 : 0
        if (dx * dx + dy * dy <= r * r + 0.25) this.set(px, py, col)
      }
    }
  }

  poly(pts, col) {
    let minY = Infinity
    let maxY = -Infinity
    for (const [, y] of pts) {
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += 1) {
      const xs = []
      for (let i = 0; i < pts.length; i += 1) {
        const [x1, y1] = pts[i]
        const [x2, y2] = pts[(i + 1) % pts.length]
        if ((y1 <= y + 0.5 && y2 > y + 0.5) || (y2 <= y + 0.5 && y1 > y + 0.5)) {
          xs.push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1))
        }
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.ceil(xs[i] - 0.5); x <= Math.floor(xs[i + 1] - 0.5); x += 1) {
          this.set(x, y, col)
        }
      }
    }
  }

  text(str, x, y, col, scale = 1, shadowCol = null) {
    const up = str.toUpperCase()
    let cx = Math.floor(x)
    const cy = Math.floor(y)
    for (let i = 0; i < up.length; i += 1) {
      const glyph = FONT3X5[up[i]] || FONT3X5[' ']
      for (let gy = 0; gy < 5; gy += 1) {
        for (let gx = 0; gx < 3; gx += 1) {
          if (glyph[gy][gx] === '1') {
            if (shadowCol) this.rect(cx + gx * scale + 1, cy + gy * scale + 1, scale, scale, shadowCol)
            this.rect(cx + gx * scale, cy + gy * scale, scale, scale, col)
          }
        }
      }
      cx += 4 * scale
    }
  }

  blit(src, dx, dy) {
    for (let y = 0; y < src.height; y += 1) {
      for (let x = 0; x < src.width; x += 1) {
        const c = src.get(x, y)
        if (c[3] > 0) this.set(dx + x, dy + y, c)
      }
    }
  }

  blitScaled(src, dx, dy, scale = 2) {
    for (let y = 0; y < src.height; y += 1) {
      for (let x = 0; x < src.width; x += 1) {
        const c = src.get(x, y)
        if (c[3] > 0) this.rect(dx + x * scale, dy + y * scale, scale, scale, c)
      }
    }
  }

  outline(dark, light = dark, thresh = 190) {
    const snap = new Uint8Array(this.data)
    const aAt = (x, y) =>
      x < 0 || y < 0 || x >= this.width || y >= this.height ? 0 : snap[(y * this.width + x) * 4 + 3]
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        if (aAt(x, y) >= thresh) continue
        const n = aAt(x, y - 1) >= thresh
        const s = aAt(x, y + 1) >= thresh
        const w = aAt(x - 1, y) >= thresh
        const e = aAt(x + 1, y) >= thresh
        if (!n && !s && !w && !e) continue
        // Selective outline: softer/lighter on top-left lit edge, deeper on bottom-right shadow edge
        this.set(x, y, (s || e) && !n && !w ? light : dark)
      }
    }
  }

  async save(path) {
    const stride = this.width * 4 + 1
    const raw = Buffer.alloc(stride * this.height)
    for (let y = 0; y < this.height; y += 1) {
      raw[y * stride] = 0
      raw.set(this.data.subarray(y * this.width * 4, (y + 1) * this.width * 4), y * stride + 1)
    }
    const ihdr = Buffer.alloc(13)
    ihdr.writeUInt32BE(this.width, 0)
    ihdr.writeUInt32BE(this.height, 4)
    ihdr[8] = 8
    ihdr[9] = 6
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ])
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, png)
  }
}

// --- Shared AAA Pixel Material Helpers ---

/**
 * Rich Digital Town storybook foliage mass with sunlit golden-lime/sakura puffs & crisp internal lobe contour!
 */
export function drawFoliage(c, clusters, ramp, seed = 101) {
  const [hi, lit, mid, shade, deep] = ramp
  for (let i = 0; i < clusters.length; i += 1) {
    const [cx, cy, rx, ry] = clusters[i]
    const inside = new Set()
    const key = (x, y) => `${x},${y}`
    for (let y = Math.floor(cy - ry - 3); y <= Math.ceil(cy + ry + 3); y += 1) {
      for (let x = Math.floor(cx - rx - 3); x <= Math.ceil(cx + rx + 3); x += 1) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        const wobble = (fbm(x * 1.45, y * 1.45, seed + i * 23) - 0.5) * 0.42
        const d = Math.hypot(dx, dy) + wobble
        if (d <= 1) {
          inside.add(key(x, y))
          // Crisp sunny upper-left illumination matching town.png illustrated pixel trees!
          const sun = -(dx * 0.52 + dy * 0.86) + (fbm(x * 1.85, y * 1.85, seed + 89 + i * 7) - 0.5) * 0.42
          let col = mid
          if (sun > 0.48) col = hi
          else if (sun > 0.12) col = lit
          else if (sun < -0.46) col = deep
          else if (sun < -0.1) col = shade
          if (sun > 0.28 && hash2(x, y, seed + 311) > 0.88) col = hi
          c.set(x, y, col)
        }
      }
    }
    // Crisp dark bottom-right lobe rim separating layered pixel leaf clusters (gives town.png storybook depth!)
    for (const k of inside) {
      const [xs, ys] = k.split(',')
      const x = Number(xs)
      const y = Number(ys)
      if (!inside.has(key(x, y + 1)) || !inside.has(key(x + 1, y))) {
        if (y > cy - ry * 0.25) c.set(x, y, deep)
      }
    }
  }
}

/**
 * Iconic Digital Town warm-cream pixel speech bubble with `•••` & bold espresso ink contour (from town.png / origin.png!)
 */
export function drawSpeechBubble(c, cx, cy, rx, ry) {
  // Subtle drop shadow
  c.ellipse(cx + 2, cy + 3, rx + 2, ry + 2, P.shadowMed)
  // Bold 2px dark espresso outer border + tail
  c.ellipse(cx, cy, rx + 2, ry + 2, P.inkDeep)
  c.poly(
    [
      [cx - Math.round(rx * 0.28), cy + ry - 2],
      [cx - Math.round(rx * 0.04), cy + ry - 1],
      [cx - Math.round(rx * 0.32), cy + ry + 11],
    ],
    P.inkDeep,
  )
  // Warm cream inner fill + sunny top highlight + gentle cream lower bevel
  c.ellipse(cx, cy, rx, ry, P.cream)
  c.ellipse(cx - 2, cy - 2, rx - 3, ry - 4, P.creamHi)
  c.poly(
    [
      [cx - Math.round(rx * 0.23), cy + ry - 3],
      [cx - Math.round(rx * 0.09), cy + ry - 3],
      [cx - Math.round(rx * 0.28), cy + ry + 7],
    ],
    P.cream,
  )
  // 3 crisp dark espresso dots `• • •`
  const gap = Math.max(7, Math.round(rx * 0.42))
  const dotR = Math.max(2.5, Math.round(ry * 0.22))
  for (const dx of [-gap, 0, gap]) {
    c.ellipse(cx + dx, cy, dotR, dotR, P.inkDeep)
  }
}

/**
 * Weathered Warm Terracotta Red Brick Wall with varied brick hues, mortar, and subtle wear
 */
export function drawBrickWall(c, x, y, w, h, seed = 1, aoTop = 3) {
  for (let py = 0; py < h; py += 1) {
    const row = Math.floor(py / 5)
    for (let px = 0; px < w; px += 1) {
      const shift = (row % 2) * 6
      const bx = (px + shift) % 12
      const cellX = Math.floor((px + shift) / 12)
      const hVal = hash2(cellX, row, seed)
      let col = hVal > 0.72 ? P.brickHi : hVal < 0.22 ? P.brickShade : P.brickMid
      if (hVal > 0.92 && py % 5 === 1) col = P.brickSpec
      // Mortar lines
      if (py % 5 === 4 || bx === 11) {
        col = hash2(px, py, seed + 9) > 0.6 ? P.brickDeep : mix(P.brickDeep, P.creamDeep, 0.22)
      } else if (py % 5 === 0) {
        col = mix(col, P.brickSpec, 0.22)
      }
      // Subtle top eaves ambient occlusion
      if (py < aoTop) col = mix(col, P.inkDeep, (aoTop - py) * 0.24)
      // Subtle base grime
      if (py >= h - 3) col = mix(col, P.brickDeep, 0.35)
      c.set(x + px, y + py, col)
    }
  }
}

/**
 * Multi-layered glass pane with visible warm interior elements + sky reflections + diagonal specular glare
 */
export function drawGlassInterior(c, x, y, w, h, opts = {}) {
  const {
    tint = P.glassMid,
    warmth = 0.55,
    pendants = true,
    furniture = 'desk', // 'desk' | 'lounge' | 'studio' | 'plants' | 'none'
    seed = 7,
  } = opts

  // 1. Cozy golden-amber sunlit interior backdrop (warm café glow matching town.png loft windows!)
  for (let py = 0; py < h; py += 1) {
    const v = py / Math.max(1, h - 1)
    for (let px = 0; px < w; px += 1) {
      const base =
        v < 0.28
          ? mix(P.inkWarm, P.warmDeep, 0.45 + warmth * 0.25)
          : v < 0.68
            ? mix(P.warmDeep, P.warmMid, 0.4 + warmth * 0.5)
            : mix(P.warmMid, P.warmHi, 0.45 + warmth * 0.45)
      c.set(x + px, y + py, base)
    }
  }

  // 2. Interior silhouettes (pendant lamps, furniture, monitors, books, plants)
  if (pendants && w >= 16 && h >= 18) {
    const count = Math.max(1, Math.floor(w / 18))
    for (let i = 0; i < count; i += 1) {
      const lx = x + Math.floor(((i + 0.5) * w) / count)
      c.rect(lx, y + 1, 1, 5, P.slateDeep)
      c.rect(lx - 2, y + 6, 5, 3, P.warmHi)
      c.rect(lx - 1, y + 7, 3, 2, P.warmSpec)
      // Soft downward lamp cone inside glass
      c.ellipse(lx, y + 12, 6, 5, alpha(P.warmHi, 68))
    }
  }

  if (furniture === 'desk' && h >= 20) {
    // Desk + glowing computer monitor + little office chair
    const dy = y + h - 8
    c.rect(x + 2, dy, w - 4, 3, P.woodMid)
    c.rect(x + 2, dy + 3, w - 4, 5, P.woodDeep)
    if (w >= 20) {
      c.rect(x + 5, dy - 7, 10, 6, P.inkDeep)
      c.rect(x + 6, dy - 6, 8, 4, P.cyanHi)
      c.rect(x + 9, dy - 1, 2, 1, P.slateHi)
    }
    if (w >= 30) {
      c.rect(x + w - 12, dy - 5, 6, 5, P.grassShade)
      c.rect(x + w - 11, dy - 7, 4, 3, P.grassLit)
    }
  } else if (furniture === 'lounge' && h >= 20) {
    // Cozy warm sofa, glowing candle, potted fern
    const dy = y + h - 9
    c.roundRect(x + 3, dy, Math.max(10, w - 14), 7, 2, P.lilacShade)
    c.rect(x + 4, dy + 1, Math.max(8, w - 16), 2, P.lilacHi)
    c.rect(x + w - 10, dy - 3, 7, 10, P.grassShade)
    c.rect(x + w - 9, dy - 5, 5, 4, P.grassHi)
    c.rect(x + Math.floor(w / 2), dy - 2, 2, 3, P.warmSpec)
  } else if (furniture === 'studio' && h >= 20) {
    // Whiteboard with sticky notes + glowing monitor
    c.rect(x + 3, y + 9, Math.max(8, Math.floor(w * 0.45)), 11, P.creamMid)
    c.rect(x + 5, y + 11, 3, 2, P.cyan)
    c.rect(x + 9, y + 12, 3, 2, P.lime)
    c.rect(x + 5, y + 15, 4, 2, P.lilac)
    const dy = y + h - 7
    c.rect(x + 2, dy, w - 4, 3, P.woodHi)
    c.rect(x + w - 13, dy - 6, 9, 5, P.ink)
    c.rect(x + w - 12, dy - 5, 7, 3, P.limeHi)
  } else if (furniture === 'plants' && h >= 14) {
    for (let px = x + 4; px < x + w - 6; px += 10) {
      c.rect(px + 1, y + h - 5, 5, 4, P.brickMid)
      c.ellipse(px + 3, y + h - 7, 4, 4, P.grassMid)
      c.ellipse(px + 2, y + h - 8, 2.5, 2.5, P.grassHi)
    }
  }

  // 3. Subtle warm sky sheen & crisp diagonal window reflections
  for (let py = 0; py < h; py += 1) {
    const v = py / Math.max(1, h - 1)
    for (let px = 0; px < w; px += 1) {
      const glassAlpha = Math.round(44 - v * 22)
      c.set(x + px, y + py, alpha(v < 0.35 ? P.warmSpec : tint, glassAlpha))
      const diag = (px + py + seed * 5) % 19
      if (diag === 3 || diag === 4) {
        c.set(x + px, y + py, alpha(P.white, diag === 3 ? 96 : 52))
      } else if (diag === 12) {
        c.set(x + px, y + py, alpha(P.warmSpec, 36))
      }
      if (py === 0) c.set(x + px, y + py, alpha(P.inkDeep, 145))
      if (py === h - 1) c.set(x + px, y + py, alpha(P.warmSpec, 70))
    }
  }
}

/**
 * Draw crisp horizontal striped awning with scalloped bottom valence and drop shadow
 */
export function drawAwning(c, x, y, w, h, colA, colB, stripeW = 8) {
  // Drop shadow beneath awning
  c.rect(x + 2, y + h, w - 2, 4, P.shadowMed)
  for (let py = 0; py < h; py += 1) {
    const isBottom = py >= h - 3
    for (let px = 0; px < w; px += 1) {
      const idx = Math.floor(px / stripeW)
      let col = idx % 2 === 0 ? colA : colB
      if (py === 0 || py === 1) col = mix(col, P.white, 0.3)
      else if (py >= h - 4) col = mix(col, P.inkDeep, 0.25)
      // Scalloped fringe at very bottom
      if (isBottom) {
        const local = px % stripeW
        const edge = local === 0 || local === stripeW - 1
        if (py === h - 1 && edge) continue
      }
      c.set(x + px, y + py, col)
    }
  }
}

/**
 * Draw a crisp glowing pixel heart centered at (cx, cy)
 */
export function drawPixelHeart(
  c,
  cx,
  cy,
  size = 1,
  hi = P.sakuraSpec,
  mid = P.sakura,
  shade = P.sakuraShade,
  outline = P.inkDeep,
) {
  const pattern = [
    '01100110',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '00111100',
    '00011000',
  ]
  const ox = Math.floor(cx - (8 * size) / 2)
  const oy = Math.floor(cy - (7 * size) / 2)
  if (outline) {
    const pad = Math.max(1, Math.floor(size * 0.45))
    for (let r = 0; r < pattern.length; r += 1) {
      for (let k = 0; k < 8; k += 1) {
        if (pattern[r][k] !== '1') continue
        c.rect(ox + k * size - pad, oy + r * size - pad, size + pad * 2, size + pad * 2, outline)
      }
    }
  }
  for (let r = 0; r < pattern.length; r += 1) {
    for (let k = 0; k < 8; k += 1) {
      if (pattern[r][k] !== '1') continue
      let col = mid
      if (r === 1 && (k === 1 || k === 2)) col = hi
      else if (r === 0 && (k === 1 || k === 2 || k === 5)) col = mix(mid, hi, 0.45)
      else if (r >= 4 || k === 7) col = shade
      c.rect(ox + k * size, oy + r * size, size, size, col)
    }
  }
}

/**
 * Draw crisp Stardew Valley overlapping roof shingles with upper-left golden sunlight & subtle eaves shadow
 */
export function drawShingledRoof(c, x, y, w, h, ramp = [P.shingleHi, P.shingleMid, P.shingleShade, P.shingleDeep], seed = 41) {
  const [hi, mid, shade, deep] = ramp
  for (let py = 0; py < h; py += 1) {
    const row = Math.floor(py / 6)
    const ry = py % 6
    const shift = (row % 2) * 4
    const vRatio = py / Math.max(1, h - 1)
    for (let px = 0; px < w; px += 1) {
      const sx = (px + shift) % 8
      const cellX = Math.floor((px + shift) / 8)
      const hv = hash2(cellX, row, seed)
      let col = hv > 0.68 ? hi : hv < 0.25 ? shade : mid
      if (vRatio < 0.22) col = mix(col, hi, 0.35)
      if (vRatio > 0.82) col = mix(col, shade, 0.3)
      // Overlapping rounded bottom tab & crisp seam shadow
      if (ry === 5) col = deep
      else if (ry === 4 && (sx === 0 || sx === 7)) col = deep
      else if (sx === 7) col = mix(col, deep, 0.55)
      else if (ry === 0) col = mix(col, hi, 0.4)
      c.set(x + px, y + py, col)
    }
  }
}

/**
 * Draw charming creeping sunlit ivy tendrils draping down a brick or stone wall
 */
export function drawCreepingIvy(c, x, y, w, h, seed = 73) {
  const strands = Math.max(2, Math.floor(w / 9))
  for (let i = 0; i < strands; i += 1) {
    const sx = x + 3 + Math.floor(((i + 0.5) * (w - 6)) / strands)
    const len = Math.floor(h * (0.45 + hash2(i, seed, 19) * 0.55))
    for (let dy = 0; dy < len; dy += 1) {
      const sway = Math.round(Math.sin(dy * 0.35 + i * 1.7) * 2)
      const vx = sx + sway
      const vy = y + dy
      c.set(vx, vy, P.grassDeep)
      if (dy % 4 === 1) {
        const dir = ((dy + i) % 2 === 0 ? 1 : -1)
        c.rect(vx + dir, vy, 3, 2, P.grassShade)
        c.rect(vx + dir, vy - 1, 2, 2, dy < len * 0.45 ? P.grassHi : P.grassLit)
        if (hash2(i, dy, seed + 5) > 0.84) c.set(vx + dir, vy - 1, P.lilacHi)
      }
    }
  }
}
