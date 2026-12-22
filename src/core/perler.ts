import type { Lang } from '../../shared/street'

export const BEAD_GRID_SIZE = 12
export const BEAD_CELL_COUNT = BEAD_GRID_SIZE * BEAD_GRID_SIZE

export const BEAD_PALETTE = [
  { hex: '#FF78AE', nameEn: 'Sakura Pink', nameZh: '樱花粉' },
  { hex: '#FF5D5D', nameEn: 'Berry Red', nameZh: '草莓红' },
  { hex: '#FFB830', nameEn: 'Mango Amber', nameZh: '芒果黄' },
  { hex: '#FFE66D', nameEn: 'Butter Cream', nameZh: '奶油黄' },
  { hex: '#DFFF2F', nameEn: 'Pop Lime', nameZh: '荧光酸绿' },
  { hex: '#63D471', nameEn: 'Matcha Mint', nameZh: '抹茶绿' },
  { hex: '#48C9F5', nameEn: 'Harbor Cyan', nameZh: '海湾青' },
  { hex: '#5456BE', nameEn: 'Indigo Pop', nameZh: '电光靛蓝' },
  { hex: '#C78BFF', nameEn: 'Lilac Grape', nameZh: '葡萄紫' },
  { hex: '#D86842', nameEn: 'Terracotta', nameZh: '陶土棕' },
  { hex: '#FFFDF6', nameEn: 'Milk White', nameZh: '牛奶白' },
  { hex: '#F3D2B3', nameEn: 'Peach Sand', nameZh: '蜜桃米' },
  { hex: '#7A839E', nameEn: 'Pixel Silver', nameZh: '银灰' },
  { hex: '#251A13', nameEn: 'Espresso Ink', nameZh: '深咖描边' },
] as const

export type BeadTemplate = {
  id: string
  emoji: string
  name: { en: string; zh: string }
  grid: string[]
}

function parseTemplate(rows: string[], colorMap: Record<string, string>): string[] {
  const out = new Array<string>(BEAD_CELL_COUNT).fill('')
  for (let r = 0; r < BEAD_GRID_SIZE; r += 1) {
    const line = rows[r] || ''
    for (let c = 0; c < BEAD_GRID_SIZE; c += 1) {
      const ch = line[c]
      if (ch && colorMap[ch]) out[r * BEAD_GRID_SIZE + c] = colorMap[ch]
    }
  }
  return out
}

export const BEAD_TEMPLATES: readonly BeadTemplate[] = [
  {
    id: 'cat',
    emoji: '🐱',
    name: { en: 'Sakura Cat', zh: '樱花小猫' },
    grid: parseTemplate(
      [
        '............',
        '..KK....KK..',
        '.KPPK..KPPK.',
        '.KPPKKKKPPK.',
        '.KWWWWWWWWK.',
        '.KWWKWWKWWK.',
        '.KWPWWWWPWK.',
        '.KWWWKWWWWK.',
        '..KWWWWWWK..',
        '...KKKKKK...',
        '....KLLK....',
        '............',
      ],
      { K: '#251A13', W: '#FFFDF6', P: '#FF78AE', L: '#DFFF2F' },
    ),
  },
  {
    id: 'heart',
    emoji: '💖',
    name: { en: 'Pop Heart', zh: '糖果爱心' },
    grid: parseTemplate(
      [
        '............',
        '..KKK..KKK..',
        '.KPPPKKPPPK.',
        '.KPWPPPPPPK.',
        '.KPLCPPPYPK.',
        '.KPPPPPPPPK.',
        '..KPPCCPPK..',
        '...KPPPPK...',
        '....KPPK....',
        '.....KK.....',
        '............',
        '............',
      ],
      { K: '#251A13', P: '#FF78AE', W: '#FFFDF6', L: '#DFFF2F', C: '#48C9F5', Y: '#FFE66D' },
    ),
  },
  {
    id: 'tv',
    emoji: '📺',
    name: { en: 'Mini TV', zh: '发光小电视' },
    grid: parseTemplate(
      [
        '..L......P..',
        '...K....K...',
        '....K..K....',
        '.KKKKKKKKKK.',
        '.KWWWWWWWWK.',
        '.KWLLLLLLWK.',
        '.KWLKLLKLWK.',
        '.KWLLLLLLWK.',
        '.KWLKKKKLWK.',
        '.KWWWWWWWWK.',
        '.KKKKKKKKKK.',
        '............',
      ],
      { K: '#251A13', W: '#FFFDF6', L: '#DFFF2F', P: '#FF78AE' },
    ),
  },
  {
    id: 'coffee',
    emoji: '☕',
    name: { en: 'Pour-Over', zh: '手冲咖啡' },
    grid: parseTemplate(
      [
        '....W..W....',
        '...W..W.....',
        '..KKKKKKKK..',
        '..KWWWWWWK..',
        '.KKKKKKKKKK.',
        '..KWWWWWWK..',
        '..KBBBBBBK..',
        '..KBLLBBBK..',
        '..KBBBBBBK..',
        '...KWWWWK...',
        '...KKKKKK...',
        '............',
      ],
      { K: '#251A13', W: '#FFFDF6', B: '#D86842', L: '#DFFF2F' },
    ),
  },
  {
    id: 'duck',
    emoji: '🦆',
    name: { en: 'Rubber Duck', zh: '小黄鸭' },
    grid: parseTemplate(
      [
        '............',
        '....KKKK....',
        '...KYYYYK...',
        '...KYYKYKK..',
        '...KYYYYOOK.',
        '....KYYYK...',
        '..KKKYYYKK..',
        '.KYYWYYYYYK.',
        '.KYYYYYYYYK.',
        '..KYYYYYYK..',
        '...KKKKKK...',
        '............',
      ],
      { K: '#251A13', Y: '#FFE66D', O: '#FFB830', W: '#FFFDF6' },
    ),
  },
  {
    id: 'sakura',
    emoji: '🌸',
    name: { en: 'Sakura', zh: '像素樱花' },
    grid: parseTemplate(
      [
        '....PPPP....',
        '...PWWWWP...',
        '.PPPWWWWPPP.',
        'PWWWPYYPWWWP',
        'PWWPYYYYPWWP',
        '.PPPYYYYPPP.',
        '..PPWYYWPP..',
        '.PWWPPPPWWP.',
        '.PWWP..PWWP.',
        '..PP....PP..',
        '............',
        '............',
      ],
      { P: '#FF78AE', W: '#FFFDF6', Y: '#FFE66D' },
    ),
  },
]

export function createEmptyBeadGrid(): string[] {
  return new Array<string>(BEAD_CELL_COUNT).fill('')
}

/**
 * Renders an ironed 12x12 Perler Bead keychain PNG card (`520×600`) for saving & sharing!
 */
export function renderPerlerKeychainPng(opts: {
  grid: string[]
  title: string
  authorName: string
  lang: Lang
}): string {
  const W = 520
  const H = 600
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Soft pastel grid paper backing
  ctx.fillStyle = '#FFF9EB'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(37,26,19,0.06)'
  ctx.lineWidth = 1
  for (let x = 20; x < W; x += 24) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 20; y < H; y += 24) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  // Outer card frame
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, W - 28, H - 28)

  // Silver metallic keyring at top center
  ctx.strokeStyle = '#7A839E'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(W / 2, 68, 22, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(W / 2, 68, 26, 0, Math.PI * 2)
  ctx.stroke()

  // Fused pixel beads (12x12 at 30px each = 360x360)
  const cell = 30
  const ox = Math.floor((W - cell * BEAD_GRID_SIZE) / 2)
  const oy = 104

  // Soft drop shadow behind fused charm
  for (let r = 0; r < BEAD_GRID_SIZE; r += 1) {
    for (let c = 0; c < BEAD_GRID_SIZE; c += 1) {
      if (!opts.grid[r * BEAD_GRID_SIZE + c]) continue
      ctx.fillStyle = 'rgba(37, 26, 19, 0.2)'
      ctx.beginPath()
      ctx.roundRect(ox + c * cell + 4, oy + r * cell + 6, cell, cell, 7)
      ctx.fill()
    }
  }

  // Fused glossy rounded beads with warm melted center dimple
  for (let r = 0; r < BEAD_GRID_SIZE; r += 1) {
    for (let c = 0; c < BEAD_GRID_SIZE; c += 1) {
      const col = opts.grid[r * BEAD_GRID_SIZE + c]
      if (!col) continue
      const bx = ox + c * cell
      const by = oy + r * cell
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.roundRect(bx, by, cell, cell, 6)
      ctx.fill()
      ctx.strokeStyle = 'rgba(37, 26, 19, 0.35)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      // Glossy ironed specular corner + soft melted pin dimple
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
      ctx.beginPath()
      ctx.arc(bx + 9, by + 9, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(37, 26, 19, 0.12)'
      ctx.beginPath()
      ctx.arc(bx + cell / 2, by + cell / 2, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Footer label
  ctx.fillStyle = '#251A13'
  ctx.fillRect(32, H - 102, W - 64, 66)
  ctx.fillStyle = '#DFFF2F'
  ctx.fillRect(32, H - 102, W - 64, 5)

  ctx.fillStyle = '#FFFDF6'
  ctx.font = 'bold 22px "IBM Plex Sans", "Noto Sans SC", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(opts.title || (opts.lang === 'zh' ? '我的像素拼豆挂件' : 'My Pixel Bead Charm'), 48, H - 64, 300)

  ctx.fillStyle = '#DFFF2F'
  ctx.font = 'bold 13px "Chakra Petch", "Noto Sans SC", monospace'
  ctx.fillText(`BY ${opts.authorName} · PIXEL BEAD LAB · POPTOWN`, 48, H - 44, 420)

  return canvas.toDataURL('image/png')
}
