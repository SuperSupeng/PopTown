import type { Lang } from '../../shared/street'
import type { Pet } from './keepsakes'

const habits = [
  ['把海风装进口袋，再一阵阵送给路人。', 'Pockets gusts of sea breeze to give away.'],
  ['只肯睡在别人忘了夹书签的那一页。', 'Naps inside books with missing bookmarks.'],
  ['一闻到烘豆的香味，脚步就快了一倍。', 'Doubles its speed at the scent of coffee.'],
  ['喜欢贴着唱片听雨，最爱那段前奏。', 'Listens for rain in the opening bars.'],
  ['每逢退潮，都会去找一只写了信的瓶子。', 'Hunts for bottled letters at low tide.'],
]
export function petTraits(grid: string[]) {
  const colors = new Set(grid.filter(Boolean))
  const dots = grid.filter(Boolean).length
  const seed = grid.reduce((n, c, i) => (c ? (n + i * 17 + parseInt(c.slice(1), 16)) % 10000 : n), 0)
  return {
    seed,
    dots,
    colors: colors.size,
    habit: seed % habits.length,
    power: Math.min(99, 10 + Math.round(dots * 0.45) + 3 * colors.size),
  }
}

function download(pet: Pet, lang: Lang) {
  const zh = lang === 'zh'
  const { seed, dots, colors, habit, power } = petTraits(pet.grid)
  const canvas = document.createElement('canvas')
  canvas.width = 750
  canvas.height = 1000
  const ctx = canvas.getContext('2d')!
  const ink = '#4b2a38',
    peach = '#ffc97e',
    cream = '#fff2cc',
    red = '#c35540',
    sage = '#508173'
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function text(value: string, x: number, y: number, size: number, max = 600, color = ink, center = false) {
    ctx.font = 'bold ' + size + 'px system-ui,sans-serif'
    ctx.fillStyle = color
    ctx.textAlign = center ? 'center' : 'left'
    ctx.fillText(value, x, y, max)
  }
  box(0, 0, 750, 1000, ink)
  box(20, 20, 710, 960, peach)
  box(29, 29, 692, 942, ink)
  box(34, 34, 682, 932, cream)
  text('POPTOWN   /   ' + (zh ? '海湾生物图鉴' : 'BAY CREATURES'), 65, 91, 30, 475)
  box(552, 53, 136, 54, ink)
  text('#' + String(seed).padStart(4, '0'), 620, 90, 29, 104, peach, true)
  box(62, 130, 626, 481, ink)
  box(68, 136, 614, 469, '#b8ddc6')
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 10; j++) {
      box(86 + i * 44, 159 + j * 44, 4, 4, '#90bcaa')
    }
  for (const [x, y] of [
    [154, 240],
    [570, 275],
    [585, 404],
    [139, 430],
  ]) {
    box(x - 15, y - 4, 34, 8, cream)
    box(x - 2, y - 17, 8, 34, cream)
  }
  box(240, 526, 270, 17, '#8ab599')
  box(213, 510, 324, 16, '#8ab599')
  box(287, 438, 48, 73, ink)
  box(404, 438, 48, 73, ink)
  pet.grid.forEach((color, i) => {
    if (!color) return
    const x = 207 + (i % 12) * 28,
      y = 164 + Math.floor(i / 12) * 28
    box(x - 3, y - 3, 34, 34, ink)
  })
  pet.grid.forEach((color, i) => {
    if (color) box(207 + (i % 12) * 28, 164 + Math.floor(i / 12) * 28, 28, 28, color)
  })
  text(
    (zh ? '像素 ' : 'PIXELS ') + dots + '     /     ' + (zh ? '色彩 ' : 'COLORS ') + colors,
    375,
    584,
    23,
    470,
    sage,
    true,
  )
  text(pet.title, 375, 682, 49, 610, ink, true)
  text(habits[habit][zh ? 0 : 1], 375, 732, 25, 604, ink, true)
  box(64, 770, 622, 80, '#f5dcaa')
  text((zh ? '战斗力 ' : 'POWER ') + power, 89, 822, 28, 150, red)
  for (let i = 0; i < 20; i++) box(259 + 20 * i, 798, 15, 27, i * 5 < power ? red : '#dbba82')
  text(
    pet.maker
      ? (zh ? '创作者   ' : 'MADE BY    ') + pet.maker
      : zh
        ? '手作跟宠   ·   樱花海湾'
        : 'Handmade companion   /   Cherry Bay',
    375,
    914,
    25,
    580,
    ink,
    true,
  )
  const link = document.createElement('a')
  link.download = 'poptown-buddy-' + seed + '.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}
export default function PetCard({ pet, lang }: { pet: Pet; lang: Lang }) {
  return (
    <button type="button" className="pt-chip" onClick={() => download(pet, lang)}>
      {lang === 'zh' ? '保存生物图鉴 ↓' : 'Pet card ↓'}
    </button>
  )
}
