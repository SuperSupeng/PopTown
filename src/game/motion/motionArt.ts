export type MotionFrame = {
  mode: 'pushup' | 'squat'
  time: number
  height: number
  duck: number
  score: number
  targets: { x: number; y: number; hit: boolean; label: string }[]
  theme: 'tide' | 'music' | 'nature'
  paused: boolean
}

type Pen = CanvasRenderingContext2D
type Theme = MotionFrame['theme']
type Mark = MotionFrame['targets'][number]
const W = 480,
  H = 224,
  horizon = 159
const colors = {
  tide: {
    sky: ['#58afdc', '#81cee6', '#a9e4eb', '#ffedc6'],
    cloud: ['#a3d5e8', '#ddf4ec', '#fff9df'],
    ridges: ['#9cd2cf', '#74b5b9', '#53949e', '#407b81'],
    stone: ['#3a6172', '#50848a', '#84b6a0'],
    leaves: ['#215767', '#2b887d', '#69b16a', '#d2da70'],
    water: ['#61bcc6', '#49b0bc', '#2f99b0', '#246d99'],
    paper: '#fff5cd',
    light: '#ffe49b',
    ink: '#302c4d',
    accent: '#ef865c',
    spark: '#fffbe5',
  },
  music: {
    sky: ['#433878', '#745192', '#e68794', '#ffc389'],
    cloud: ['#bc7394', '#ef9792', '#ffc990'],
    ridges: ['#bf7896', '#935e8b', '#644877', '#523a66'],
    stone: ['#322b58', '#51376a', '#825087'],
    leaves: ['#24294d', '#3b3866', '#765087', '#d37695'],
    water: ['#b96597', '#90588f', '#62477d', '#423668'],
    paper: '#fff0c4',
    light: '#ffc077',
    ink: '#2f203f',
    accent: '#e36567',
    spark: '#fff6c9',
  },
  nature: {
    sky: ['#66bfaf', '#95d7b5', '#d2e6ac', '#fff2c2'],
    cloud: ['#afd9b6', '#ecf4c3', '#fffce0'],
    ridges: ['#b0d594', '#80b78e', '#58978a', '#34766f'],
    stone: ['#305564', '#527c77', '#81a480'],
    leaves: ['#224f58', '#397d62', '#8cbd55', '#eee975'],
    water: ['#86cabb', '#63bbab', '#389b95', '#216d78'],
    paper: '#fff2bf',
    light: '#fff4af',
    ink: '#30314c',
    accent: '#fd8e49',
    spark: '#fffde1',
  },
}
type Palette = (typeof colors)[Theme]
const mod = (n: number, m: number) => ((n % m) + m) % m
const sat = (n: number) => Math.max(0, Math.min(1, n))
const sin = Math.sin,
  round = Math.round
function box(c: Pen, x: number, y: number, w: number, h: number, paint: string) {
  c.fillStyle = paint
  c.fillRect(round(x), round(y), w, h)
}
function oval(c: Pen, x: number, y: number, rx: number, ry: number, paint: string) {
  for (let j = -ry; j <= ry; j++) {
    const r = round(rx * Math.sqrt(1 - (j / (ry + 0.45)) ** 2))
    box(c, x - r, y + j, r * 2 + 1, 1, paint)
  }
}
function oct(c: Pen, x: number, y: number, w: number, h: number, k: number, paint: string) {
  box(c, x + k, y, w - 2 * k, h, paint)
  for (let j = 0; j < k; j++) {
    box(c, x + j, y + k - j, 1, h - 2 * (k - j), paint)
    box(c, x + w - j - 1, y + k - j, 1, h - 2 * (k - j), paint)
  }
}
function shine(c: Pen, x: number, y: number, r: number, fill: string) {
  box(c, x - r, y, 2 * r + 1, 1, fill)
  box(c, x, y - r, 1, 2 * r + 1, fill)
  if (r > 3) box(c, x - 1, y - 1, 3, 3, fill)
}
function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 1, x, y, r)
  g.addColorStop(0, color + 'bc')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function seeded(n: number) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
}
function bands(c: Pen, ramp: string[], from: number, to: number) {
  const gradient = c.createLinearGradient(0, from, 0, to)
  ramp.forEach((v, i) => gradient.addColorStop(i / (ramp.length - 1), v))
  c.fillStyle = gradient
  c.fillRect(0, from, W, to - from)
}

function cloud(c: Pen, x: number, y: number, u: number, p: Palette) {
  const shapes = [
    [0, 0, 9],
    [10, -4, 11],
    [20, -9, 14],
    [30, -3, 10],
    [37, -1, 7],
    [43, 1, 4],
  ]
  for (let i = 0; i < 3; i++) {
    for (const [a, b, r] of shapes) {
      const h = Math.max(1, round((r / 2 - i) * u))
      oval(c, x + a * u, y + (b - i) * u, round(r * u), h, p.cloud[i])
    }
  }
  box(c, x - u * 6, y, round(54 * u), 2, p.cloud[0])
  box(c, x - u * 14, y + 4, round(14 * u), 1, p.cloud[1])
  box(c, x + u * 24, y + 6, round(18 * u), 1, p.cloud[2])
}

function crown(c: Pen, x: number, y: number, r: number, p: Palette, rand: () => number) {
  const [shade, middle, leaf, tip] = p.leaves
  oval(c, x, y, r, round(0.67 * r), shade)
  for (let i = 0; i < 8; i++) {
    const a = x + (rand() - 0.5) * r * 1.8,
      b = y - r * rand() * 0.7
    const w = round(r * (0.2 + 0.31 * rand()))
    oval(c, a, b, w, Math.max(1, w - 1), middle)
    oval(c, a - 1, b - 1, w, Math.max(1, w - 2), leaf)
    box(c, a - w, b - w + 2, Math.max(2, w), 1, tip)
  }
}
function pine(c: Pen, x: number, y: number, h: number, p: Palette) {
  box(c, x - 1, y - h, 3, h, '#583b47')
  for (let k = 0; k < 3; k++) {
    const half = round(h * (0.26 - 0.04 * k))
    for (let l = 0; l <= half; l++) {
      const a = y - h * (0.18 + k * 0.26) - l * 1.45
      box(c, x - half + l, a, 2 * (half - l) + 1, 2, p.leaves[k === 2 ? 1 : 0])
      box(c, x - half + l, a, Math.max(1, half - l), 2, p.leaves[k === 2 ? 2 : 1])
    }
  }
}

function landmark(c: Pen, theme: Theme, p: Palette, rand: () => number) {
  const x = 395
  for (let n = 0; n < 17; n++) {
    const side = n < 8 ? -1 : 1
    const y = 135 + Math.abs(n - 8) * 2
    box(c, x + (n - 8) * 9, y, 10, 160 - y, p.stone[n % 3])
    box(c, x + (n - 8) * 9, y + 3, 5, 146 - y + 12, p.stone[0])
    if (n === 8 || n === 9) continue
    const tx = x + (n - 8) * 9 + 5
    if (n % 3 === 0) pine(c, tx, y + 2, round(rand() * 29 + 17), p)
    crown(c, tx, y + 1, round(5 + rand() * 6), p, rand)
    if (side < 0) box(c, tx, y - 3, 4, 1, p.leaves[3])
  }
  if (theme === 'nature') {
    for (const a of [-30, -19, 12, 24, 32]) pine(c, x + a, 140, 40 + round(rand() * 25), p)
    for (const n of [-2, 0, 2]) {
      box(c, x + n * 4, 112, 7, 48, n === 0 ? '#baf0d5' : '#74cabb')
      box(c, x + n * 4 + 1, 117, 2, 41, '#e3facc')
    }
    box(c, x - 20, 108, 40, 6, p.stone[0])
    for (let n = -2; n <= 2; n++) crown(c, x + n * 10, 104, 7, p, rand)
    box(c, x - 12, 103, 24, 5, p.water[1])
    return
  }
  const red = theme === 'music' ? '#c35468' : '#cd5249'
  if (theme === 'tide') {
    for (let k = 0; k < 40; k++) {
      const w = 6 + Math.floor(k / 10)
      box(c, x - w, 95 + k, w * 2 + 1, 1, p.ink)
      box(c, x - w + 1, 95 + k, w * 2 - 1, 1, k < 5 || (k >= 18 && k < 25) ? red : '#fce8ba')
      box(c, x + w - 4, 95 + k, 4, 1, k < 5 || (k >= 18 && k < 25) ? '#913b46' : '#cf9076')
    }
    box(c, x - 2, 123, 5, 12, p.ink)
    box(c, x - 1, 104, 3, 5, p.ink)
    box(c, x - 8, 94, 17, 3, p.ink)
    box(c, x - 6, 84, 13, 11, p.ink)
    box(c, x - 4, 86, 9, 7, p.light)
    box(c, x, 86, 1, 7, '#985654')
    for (let k = 0; k < 8; k++) box(c, x - k, 77 + k, k * 2 + 1, 1, k < 6 ? red : p.ink)
    box(c, x, 71, 1, 7, p.ink)
    box(c, x + 1, 71, 7, 3, red)
    halo(c, x, 89, 10, p.spark)
  } else {
    for (let j = 0; j < 3; j++) {
      const tx = x - 19 + j * 18,
        ty = 122 - (j === 1 ? 11 : 0)
      box(c, tx - 9, ty, 19, 140 - ty, p.stone[0])
      for (let k = 0; k < 11; k++) box(c, tx - k, ty - 10 + k, k * 2 + 1, 1, k % 3 ? red : p.ink)
      for (let k = 0; k < 5; k++) {
        box(c, tx - 7 + (k % 3) * 5, ty + 3 + Math.floor(k / 3) * 6, 3, 4, p.light)
      }
    }
    box(c, x - 1, 72, 2, 30, p.ink)
    box(c, x + 1, 73, 10, 4, p.light)
    box(c, x + 1, 77, 3, 3, p.light)
    oval(c, x - 5, 95, 5, 3, p.light)
    halo(c, x - 5, 95, 17, p.light)
  }
  for (let i = -1; i <= 1; i += 2) crown(c, x + i * 15, 138, 8, p, rand)
}

// The detailed landscape is painted once per palette. All moving layers
// are overlaid in world pixels; the foreground scrolls fastest.
function landscape(c: Pen, theme: Theme) {
  const p = colors[theme],
    rand = seeded(4921)
  bands(c, p.sky, 0, horizon)
  const moon = theme === 'music'
  const sx = 306,
    sy = moon ? 47 : 59
  halo(c, sx, sy, 68, p.light)
  oval(c, sx, sy, 21, 21, p.light)
  oval(c, sx, sy, 19, 19, p.spark)
  if (moon) {
    oval(c, sx + 8, sy - 5, 17, 17, '#75528e')
    for (let i = 0; i < 58; i++) {
      const x = rand() * W,
        y = rand() * 86
      if (i % 14) box(c, x, y, 1, 1, '#fcddab')
      else shine(c, x, y, 2, '#fffaeb')
    }
  }
  for (let i = 0; i < 23; i++) {
    const y = 72 + rand() * 49,
      x = rand() * W
    box(c, x, y, round(rand() * 49 + 8), 1, p.cloud[1] + '70')
  }
  for (let layer = 0; layer < 4; layer++) {
    const peaks = [109, 128, 140, 157]
    const base = peaks[layer]
    for (let x = 0; x < 480; x += 2) {
      const ridge =
        base -
        18 * sin(x * 0.019 + layer * 1.7) -
        11 * sin(x * 0.032 + layer) -
        6 * sin(x * 0.094 + layer * 3) -
        rand() * 2
      const y = Math.floor(ridge / 2) * 2
      if (y >= horizon) continue
      box(c, x, y, 2, horizon - y, p.ridges[layer])
      if (layer > 1 && rand() > 0.45) box(c, x, y - 1 - rand() * 3, 1, 5, p.ridges[layer])
      if (layer <= 1 && rand() > 0.3) box(c, x, y, 2, round(2 + rand() * 4), p.cloud[2] + '40')
    }
  }
  for (let i = 0; i < 21; i++) {
    const x = round(rand() * 174),
      y = 145 + round(rand() * 9),
      w = round(rand() * 10) + 5
    if (i % 6 === 0) pine(c, x, y + 6, w + 10, p)
    else {
      box(c, x, y, w, 160 - y, p.stone[1])
      for (let k = 0; k < 4; k++) box(c, x - 1 + k, y - k, w + 2 - 2 * k, 1, i % 3 ? p.stone[0] : p.accent)
      box(c, x + 2, y + 3, 2, 3, p.light)
      if (w > 8) box(c, x + 6, y + 3, 2, 3, p.light)
    }
  }
  landmark(c, theme, p, rand)
  bands(c, p.water, horizon, H)
  for (let i = 0; i < 180; i++)
    box(c, rand() * W, horizon + rand() ** 1.6 * 65, round(2 + rand() * 16), 1, p.paper + '31')
  for (let n = 0; n < 27; n++) {
    const w = round(rand() * 22 + 7 + n * 0.75)
    box(c, sx + rand() * 22 - 12 - w / 2, horizon + n * 2, w, 1, p.light + '76')
  }
  for (let n = 0; n < 16; n++) {
    box(c, 371 + rand() * 40, horizon + n * 2, round(rand() * 33), 1, p.ink + '30')
  }
}
type Backdrop = { view: HTMLCanvasElement; clouds: HTMLCanvasElement; shore: HTMLCanvasElement }
const landscapes = new Map<Theme, Backdrop>()
function layers(canvas: HTMLCanvasElement, theme: Theme) {
  const known = landscapes.get(theme)
  if (known) return known
  const p = colors[theme],
    rand = seeded(6148)
  function surface(paint: (ctx: Pen) => void) {
    const layer = canvas.ownerDocument.createElement('canvas')
    layer.width = W
    layer.height = H
    paint(layer.getContext('2d')!)
    return layer
  }
  const view = surface((c) => landscape(c, theme))
  const clouds = surface((c) => {
    cloud(c, 14, 59, 1.5, p)
    cloud(c, 111, 38, 0.85, p)
    cloud(c, 207, 72, 1.2, p)
    cloud(c, 335, 47, 1.6, p)
    cloud(c, 421, 77, 0.75, p)
  })
  const shore = surface((c) => {
    for (const x of [34, 243, 415]) {
      oval(c, x, 228, 45, 12, p.leaves[0])
      for (let i = 0; i < 6; i++) crown(c, x - 27 + i * 10, 219 + rand() * 6, round(rand() * 8) + 6, p, rand)
      for (let i = 0; i < 17; i++) {
        const fx = x + rand() * 64 - 32,
          fy = round(205 + rand() * 16)
        box(c, fx, fy, 1, 224 - fy, p.leaves[1])
        if (i % 3 === 0) {
          box(c, fx - 2, fy, 5, 2, p.accent)
          box(c, fx, fy - 2, 1, 6, p.light)
        }
      }
    }
  })
  const result = { view, clouds, shore }
  landscapes.set(theme, result)
  return result
}
function scroll(c: Pen, image: HTMLCanvasElement, t: number) {
  const left = -Math.floor(mod(t, W))
  c.drawImage(image, left, 0)
  c.drawImage(image, left + W, 0)
}

function ambient(c: Pen, t: number, theme: Theme) {
  const p = colors[theme]
  for (let n = 0; n < 38; n++) {
    const x = mod(179 * n - 7 * t + 2 * sin(n + t), W)
    const y = horizon + 2 + mod(n * 19, 54)
    box(c, x, y, round(6 + sin(t * 3 + n) * 4), 1, p.spark + '8c')
    if (n % 6 === 0 && sin(t * 3 + n) > 0.38) shine(c, x + 2, y, 2, p.spark)
  }
  if (theme === 'nature') {
    for (let i = 0; i < 8; i++) box(c, 388 + i * 2, 115 + mod(t * 20 + i * 11, 32), 1, 6, p.spark)
    for (let i = 0; i < 7; i++) oval(c, 386 + i * 3, 158 + round(sin(i + t * 4)), 3, 2, p.spark)
  }
  if (theme === 'tide') {
    const bx = mod(533 - t * 7, 560) - 40,
      by = 170 + round(sin(t * 2))
    box(c, bx - 10, by, 19, 2, p.ink)
    box(c, bx - 8, by + 2, 15, 2, p.accent)
    box(c, bx - 1, by - 20, 1, 20, p.ink)
    for (let i = 0; i < 8; i++) box(c, bx - i - 2, by - 18 + i * 2, i + 1, 2, p.paper)
    for (let i = 0; i < 5; i++) box(c, bx + 1, by - 14 + i * 2, i + 1, 2, p.light)
    box(c, bx - 6, by + 5, 17, 1, p.spark)
  }
  for (let i = 0; i < 14; i++) {
    const x = mod(i * 107 - t * (18 + (i % 5)), W + 28) - 14
    const y = 31 + mod(i * 51, 118) + sin(t * 1.8 + i) * 6
    if (theme === 'music' && i % 4 === 1) {
      box(c, x, y - 6, 1, 6, p.light)
      box(c, x, y - 6, 3, 2, p.light)
      oval(c, x - 1, y, 2, 1, p.light)
    } else if (theme === 'nature') {
      box(c, x, y, 4, 2, i % 2 ? p.light : '#ffbaa0')
      box(c, x + 2, y - 1, 3, 1, p.leaves[2])
    } else if (i < 5) {
      const h = round(1 + sin(i + t * 3))
      box(c, x, y, 2, 1, p.ink + '99')
      box(c, x - 2, y - h, 2, 1, p.ink + '99')
      box(c, x + 2, y - h, 2, 1, p.ink + '99')
    } else if (sin(i + t * 2) > 0.68) shine(c, x, y, 1, p.spark)
  }
}

function pixels(c: Pen, x: number, y: number, rows: string[], ink: Record<string, string>) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = ink[row[i]]
      if (color) box(c, x + i * 2, y + j * 2, 2, 2, color)
    }
  })
}
const birdInk = {
  k: '#262746',
  d: '#295684',
  b: '#278eca',
  u: '#48d5f2',
  c: '#c0feff',
  w: '#fffadb',
  p: '#f7bf85',
  s: '#f56b48',
  y: '#ffc341',
  r: '#b83d4a',
}
const wingFrames = [
  [' kk', 'kubkk', 'kcuubk', ' kbubdk', ' kdbbbk', ' kcbubdk', '  kbbbdk', '   kddk'],
  [' kkkkk', 'kcuuubkk', ' kbbuubdk', 'kcuubbbdk', ' kbbddddk', '  kkkkkk'],
  ['     kkk', '    kubbk', '   kuubdk', '  kcuubdk', '  kbbbddk', ' kucubdk', ' kbbbdk', ' kddkk', '  kk'],
]
function bluebird(c: Pen, x: number, y: number, t: number) {
  const beat = sin(t * 16),
    stage = beat < -0.4 ? 2 : beat > 0.4 ? 0 : 1
  const a = x - 19,
    b = y - 16 + round(sin(t * 4))
  pixels(
    c,
    a,
    b,
    [
      '        kk kk',
      '        kbkubk',
      '         kuubkk',
      '       kkbcuubbk',
      '      kbubuuubbdk',
      '      kdbbuuwwwwk',
      '     kdbbbwwwkwkkk',
      '     kdbbbwwwkkyyykk',
      'kk   kdbbwppwwwkssk',
      'kubkkkdbbwwwwwwwkk',
      ' kbubkkdbrrssssk',
      'kkddbbkddwwwwwwk',
      'kubbdbbddwwwwpk',
      ' kkkkdkddppppk',
      '     kkkykkyk',
      '        kk kk',
    ],
    birdInk,
  )
  pixels(c, a - 2, b + (stage === 0 ? -2 : stage === 1 ? 10 : 17), wingFrames[stage], birdInk)
  box(c, a + 27, b + 13, 1, 1, '#ffffff')
  box(c, a + 16, b + 18, 5, 2, birdInk.r)
  box(c, a + 19, b + 20, 6, 2, birdInk.s)
}

function frog(c: Pen, x: number, y: number, depth: number, t: number, h: number) {
  const ink = { k: '#31293c', g: '#86c947', d: '#3b9050', l: '#d0ef68', w: '#ffffe5', r: '#fb8270', b: '#fff3a9' }
  const compressed = round(depth * 6),
    jump = h > 0.15 && depth < 0.25
  const a = x - 17,
    b = y - 17 + compressed
  // Anchor the feet on the pad while the hips and shoulders lower.
  const pose = jump
    ? [
        '  kgggbbbbbgggk',
        ' kgggbbwwwbbgggk',
        ' kggdbbwwwbbdggk',
        '  kkdbbbbbbbdkk',
        '   kdgdddddgdk',
        '  kgdgkkkkkgdgk',
        '  kgdk     kdgk',
        ' kgdk       kdgk',
        'kkgk         kgkk',
        'kkk           kkk',
      ]
    : [
        '  kgggbbbbbgggk',
        '  kggbbwwwbbggk',
        ' kdgdbbwwwbbdgdk',
        'kgdgdbbbbbbdbgdgk',
        'kgggdggbbbggdgggk',
        'kddggdgggggdggddk',
        ' kkdgkkkkkkkgdkk',
        ' kggk       kggk',
        'kkkkk       kkkkk',
      ]
  pixels(c, a, y - 1, pose, ink)
  const blink = mod(t, 3.6) > 3.48
  pixels(
    c,
    a,
    b,
    [
      '   kkk     kkk',
      '  klglk   klglk',
      ' klwwwgkkkgwwwlk',
      blink ? ' kgggglllllggggk' : ' kgwkkglllggkkwk',
      blink ? ' kgkkkgggggkkkgk' : ' kgwkkggggggkkwk',
      ' kglggggggggglgk',
      'kgrrggkgggkggrrgk',
      'kggggggkkkggggggk',
      ' kddgbbbbbbbgddk',
      '  kgggbbbbbgggk',
      '   kkgggggggkk',
    ],
    ink,
  )
}

function platform(c: Pen, x: number, y: number, p: Palette) {
  const [shadow, mid, light, high] = p.leaves
  oval(c, x, y + 6, 26, 4, p.ink + '5e')
  oct(c, x - 24, y, 48, 8, 4, p.ink)
  box(c, x - 20, y + 5, 40, 2, shadow)
  oct(c, x - 25, y - 2, 50, 8, 4, shadow)
  oct(c, x - 24, y - 3, 48, 7, 3, light)
  box(c, x - 18, y - 3, 36, 2, high)
  box(c, x - 19, y + 1, 38, 2, mid)
  box(c, x - 5, y - 3, 3, 2, mid)
  box(c, x - 7, y - 1, 4, 1, mid)
  box(c, x + 14, y - 6, 10, 3, '#e57382')
  box(c, x + 17, y - 9, 4, 5, '#ffcebc')
  box(c, x + 16, y - 6, 5, 2, p.light)
}
function seal(c: Pen, target: Mark, p: Palette, t: number) {
  const { hit, label } = target,
    x = round(target.x),
    y = round(target.y)
  if (hit) {
    for (let n = 0; n < 5; n++) {
      const a = (n / 5) * 2 * Math.PI + t
      shine(c, x + sin(a) * 16, y + sin(a + 1.57) * 14, 2, p.light)
    }
    return
  }
  const phase = t * 3.6 + x * 0.017
  const r = label.length > 1 ? 16 : 13
  halo(c, x, y, r + 12 + round(sin(phase) * 3), p.light)
  oct(c, x - r - 1, y - 13, 2 * r + 3, 29, 7, p.ink)
  oct(c, x - r, y - 12, 2 * r + 1, 26, 6, '#c56b37')
  oct(c, x - r, y - 12, 2 * r + 1, 24, 6, '#ffe37a')
  oct(c, x - r + 2, y - 10, 2 * r - 3, 20, 5, '#e49b4b')
  oct(c, x - r + 3, y - 9, 2 * r - 5, 18, 4, '#fff6ce')
  box(c, x - r + 7, y - 12, 7, 2, '#ffffee')
  box(c, x + 2, y + 10, 5, 1, p.spark)
  c.save()
  c.fillStyle = '#743246'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 13px "Noto Sans SC","PingFang SC",system-ui,sans-serif'
  c.fillText(label, x, y + 1, 2 * r - 5)
  c.restore()
  if (sin(phase) > -0.5) shine(c, x + r - 1, y - 9, round(3 + sin(phase)), p.spark)
  if (sin(phase) < -0.15) shine(c, x - r + 1, y + 9, 2, p.spark)
}
function points(c: Pen, p: Palette, score: number) {
  const value = String(Math.floor(score)).padStart(3, '0')
  const w = 33 + value.length * 10
  oct(c, 8, 7, w, 23, 4, p.ink)
  oct(c, 9, 8, w - 2, 20, 3, '#ffcc79')
  oct(c, 10, 9, w - 4, 18, 3, '#52334c')
  pixels(c, 14, 11, ['   y', '  ywy', 'yyyyyyy', ' oyyyo', '  yyy', ' y   y'], {
    y: '#ffdb63',
    o: '#ff9447',
    w: '#fff',
  })
  c.save()
  c.font = '900 15px ui-monospace,monospace'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff2cf'
  c.fillText(value, 33, 19)
  c.restore()
}
type Session = { time: number; score: number; flash: number; mode: MotionFrame['mode'] }
const sessions = new WeakMap<HTMLCanvasElement, Session>()
export function paintMotion(canvas: HTMLCanvasElement, frame: MotionFrame): void {
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const c = canvas.getContext('2d')
  if (!c) return
  let state = sessions.get(canvas)
  if (!state || frame.mode !== state.mode || frame.time < state.time) {
    state = { time: frame.time, score: frame.score, flash: -2, mode: frame.mode }
    sessions.set(canvas, state)
  }
  if (!frame.paused) state.time = frame.time
  const t = state.time
  if (frame.score > state.score) state.flash = t
  state.score = frame.score
  const { theme, mode } = frame
  const p = colors[theme],
    layer = layers(canvas, theme)
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.imageSmoothingEnabled = false
  c.drawImage(layer.view, 0, 0)
  scroll(c, layer.clouds, t * 3.4)
  ambient(c, t, theme)
  scroll(c, layer.shore, t * 28)
  const h = sat(frame.height),
    y = round(179 - 132 * h)
  if (mode === 'squat') {
    if (!frame.targets.some((m) => Math.abs(m.x - 95) < 49 && Math.abs(m.y - 179) < 30)) platform(c, 95, 197, p)
    for (const mark of frame.targets)
      if (mark.x >= -28 && mark.x < W + 28) platform(c, round(mark.x), round(mark.y) + 18, p)
  }
  for (const mark of frame.targets) if (mark.x >= -30 && mark.x < W + 30) seal(c, mark, p, t)
  for (let i = 0; i < 7; i++) {
    const f = mod(t * 1.6 + i * 0.143, 1)
    const x = 76 - f * 42
    c.globalAlpha = 1 - f
    shine(c, x, y + sin(i * 18 + f) * 7 + 3, 1 + (i % 2), p.spark)
  }
  c.globalAlpha = 1
  if (mode === 'squat') frog(c, 95, y, sat(frame.duck), t, h)
  else bluebird(c, 95, y, t)
  const age = t - state.flash
  if (age >= 0 && age < 0.52) {
    for (let i = 0; i < 13; i++) {
      const a = i * 0.483,
        r = 13 + age * 52
      shine(c, 95 + r * sin(a), y + r * sin(a + Math.PI / 2), age < 0.28 ? 3 : 1, i % 2 ? p.light : p.spark)
    }
  }
  points(c, p, frame.score)
  if (frame.paused) {
    box(c, 0, 0, W, H, p.ink + '26')
    oct(c, W - 34, 7, 25, 23, 4, p.ink)
    box(c, W - 27, 13, 4, 11, p.paper)
    box(c, W - 20, 13, 4, 11, p.paper)
  }
  c.restore()
}
