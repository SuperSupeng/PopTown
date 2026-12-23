import type { Point } from '../../../packs/walk-map'
import type { FurnitureKind, InteriorSite } from './layout'

export type Words = readonly [string, string]
export const equipment = [
  'desk',
  'board',
  'espresso',
  'deck',
  'camera',
  'wheel',
  'pegboard',
  'teapot',
  'cabinet',
  'press',
  'piano',
  'book',
  'cart',
  'cards',
  'bell',
  'bag',
] as const
export type Equipment = (typeof equipment)[number] | 'cushion' | 'sofa' | 'books' | 'tray' | 'mat'
export const verbs = {
  work: ['坐下办公', 'Take a desk'],
  plan: ['写便签', 'Pin a note'],
  breathe: ['坐上蒲团', 'Meditate'],
  bell: ['敲磬', 'Sound the bowl'],
  read: ['读故事', 'Read a story'],
  pour: ['萃取咖啡', 'Pull a shot'],
  steep: ['泡茶', 'Brew tea'],
  eat: ['坐下吃面', 'Eat noodles'],
  listen: ['放唱片', 'Spin vinyl'],
  keys: ['弹钢琴', 'Play piano'],
  pose: ['拍纪念照', 'Take a photo'],
  throw: ['拉坯', 'Shape clay'],
  bead: ['拼图案', 'Place beads'],
  echo: ['记住灯序', 'Echo the lights'],
  match: ['翻牌配对', 'Match pairs'],
  box: ['打沙袋', 'Box'],
  print: ['印今日小报', 'Print today’s news'],
  make: ['创作', 'Create'],
  play: ['游戏', 'Play'],
} as const
export type Act = keyof typeof verbs
export type Station = Point & {
  art: Equipment
  act: Act
  label: Words
  width: number
  height: number
  depth: number
  approach: Point
  index: number
}
type Prop = [kind: FurnitureKind, x: number, y: number]
type Room = {
  intro: Words
  activity: Words
  stations: Station[]
  props: Prop[]
}
function at(
  art: Equipment,
  act: Act,
  x: number,
  y: number,
  width: number,
  height: number,
  index = 0,
  label: Words = verbs[act],
): Station {
  const flat = art === 'cushion' || art === 'mat'
  const depth = flat ? 0 : Math.min(50, Math.round(height * 0.33))
  const approach = flat ? { x, y: y - 16 } : { x, y: y + 20 }
  // Approach from the same side as the hands, leaving a little space for
  // pulling up a chair. The hero never crosses the furniture to use it.
  switch (act) {
    case 'box':
      Object.assign(approach, { x: x - 90, y: y - 52 })
      break
    case 'pose':
      approach.y = y + 96
      break
    case 'listen':
    case 'pour':
    case 'steep':
    case 'eat':
      approach.x += 56
      break
    case 'bell':
    case 'throw':
    case 'bead':
    case 'print':
    case 'plan':
      Object.assign(approach, { x: x + Math.ceil(width / 2) + 12, y: y - 19 })
      break
  }
  return { art, act, x, y, width, height, depth, approach, index, label }
}
const extra = (
  art: Equipment,
  x: number,
  y: number,
  w: number,
  h: number,
  zh: string,
  en: string,
  act: 'make' | 'play' = 'make',
) => at(art, act, x, y, w, h, 0, [zh, en])
const desk = (x: number, y: number, n: number) =>
  at('desk', 'work', x, y, 152, 134, n, ['坐到 ' + (n + 1) + ' 号位', 'Take desk ' + (n + 1)])
const cushion = (x: number, y: number, i: number) => at('cushion', 'breathe', x, y, 106, 56, i)
const nook = (x: number, y: number, i: number) => at('sofa', 'read', x, y, 105, 113, i)
const tatami = (x: number, y: number, i: number) => at('tray', 'steep', x, y, 128, 97, i)
const booth = (x: number, y: number, i: number) => at('tray', 'eat', x, y, 150, 107, i)
const sprout: Prop = ['plant', 165, 291]

// All coordinates describe the feet of a prop. The first station is the
// suggested first action, never a requirement for exploring the rest.
export const rooms: Record<InteriorSite, Room> = {
  office: {
    intro: [
      '选一台电脑坐下。中间的便签板只给自己看。',
      'Pick a computer. Keep a private checklist on the board.',
    ],
    activity: ['更多工位选项', 'Desk options'],
    stations: [
      desk(194, 302, 0),
      desk(622, 302, 1),
      desk(194, 486, 2),
      desk(622, 486, 3),
      at('board', 'plan', 408, 265, 116, 127),
      extra('deck', 408, 386, 93, 94, '用专注节奏编曲', 'Desk music'),
    ],
    props: [
      ['plant', 79, 411],
      ['plant', 737, 411],
    ],
  },
  zen: {
    intro: ['选一只蒲团坐下，跟着水纹呼吸。', 'Sit on a cushion and breathe with the ripples.'],
    activity: ['引导练习', 'Guided practice'],
    stations: [
      cushion(408, 425, 0),
      cushion(215, 353, 1),
      cushion(601, 353, 2),
      at('bell', 'bell', 408, 268, 107, 103),
      extra('teapot', 699, 500, 107, 90, '放一瓣花入水', 'Float petals'),
    ],
    props: [
      ['plant', 97, 288],
      ['plant', 719, 286],
      ['lamp', 99, 519],
    ],
  },
  library: {
    intro: [
      '三把椅子，三个故事。坐下后会翻到上次读的那页。',
      'Three armchairs, three stories. Your place is saved.',
    ],
    activity: ['阅读室', 'Reading room'],
    stations: [
      nook(226, 444, 0),
      nook(409, 384, 1),
      nook(592, 444, 2),
      extra('book', 410, 251, 107, 110, '手绘书签', 'Draw a bookmark'),
      extra('books', 693, 294, 133, 139, '翻知识册', 'Field guide', 'play'),
    ],
    props: [
      ['shelf', 122, 312],
      ['lamp', 98, 478],
      ['lamp', 723, 478],
      ['shelf', 245, 281],
      ['shelf', 564, 279],
    ],
  },
  coffee: {
    intro: ['走到咖啡机前，试着萃取一杯浓缩。', 'Walk to the espresso machine and pull a shot.'],
    activity: ['咖啡菜单', 'Café menu'],
    stations: [
      at('espresso', 'pour', 494, 299, 173, 178),
      extra('tray', 228, 422, 141, 110, '画一朵奶泡', 'Latte art'),
    ],
    props: [sprout, ['chair', 105, 466], ['chair', 691, 482], ['table', 563, 454], ['lamp', 700, 299]],
  },
  tea: {
    intro: [
      '挑张茶席，选茶配花。续到第三泡，茶色就淡了。',
      'Pick tea and blossoms. Watch the third cup turn pale.',
    ],
    activity: ['点茶', 'Tea menu'],
    stations: [
      at('teapot', 'steep', 408, 316, 161, 137),
      tatami(197, 448, 1),
      tatami(619, 448, 2),
      extra('board', 681, 278, 98, 109, '配一盏花茶', 'Blend flowers'),
    ],
    props: [
      ['plant', 118, 299],
      ['lamp', 86, 509],
      ['lamp', 732, 509],
    ],
  },
  diner: {
    intro: ['面摊出锅了。挑个位置，趁热吃。', 'Noodles are ready. Take a seat while they’re hot.'],
    activity: ['今日菜单', 'Menu'],
    stations: [
      booth(216, 404, 0),
      booth(593, 455, 1),
      extra('cart', 550, 288, 182, 182, '打包便当', 'Pack a bento'),
    ],
    props: [
      ['plant', 99, 295],
      ['lamp', 726, 312],
      ['chair', 97, 502],
      ['chair', 338, 502],
    ],
  },
  vinyl: {
    intro: ['在唱机旁落针，换一张唱片听听。', 'Drop the needle and try another side.'],
    activity: ['唱片目录', 'Catalog'],
    stations: [
      at('deck', 'listen', 276, 323, 171, 181),
      extra('piano', 628, 315, 167, 158, '录一段旋律', 'Record a tune'),
    ],
    props: [
      ['lamp', 90, 335],
      ['chair', 277, 501],
      ['chair', 531, 501],
      ['plant', 711, 508],
    ],
  },
  stage: {
    intro: ['坐上琴凳，弹一小段给自己听。', 'Take the piano bench and play a phrase.'],
    activity: ['舞台演出', 'Show'],
    stations: [
      at('piano', 'keys', 409, 302, 209, 195),
      extra('deck', 680, 307, 136, 145, '给舞台配鼓点', 'Mix a beat'),
    ],
    props: [
      ['lamp', 109, 303],
      ['chair', 130, 476],
      ['chair', 282, 476],
      ['chair', 534, 476],
      ['chair', 686, 476],
    ],
  },
  photo: {
    intro: ['站到灯光下，换个姿势，拍一张留念。', 'Step into the light, pick a pose and take a portrait.'],
    activity: ['拍立得', 'Photo booth'],
    stations: [
      at('camera', 'pose', 408, 321, 98, 159),
      extra('board', 663, 450, 138, 151, '印故事照片', 'Print a story'),
    ],
    props: [
      ['lamp', 255, 315],
      ['lamp', 561, 315],
      ['chair', 143, 461],
      ['plant', 700, 298],
    ],
  },
  clay: {
    intro: ['走到转盘前，用手收窄瓶口，试试不同釉色。', 'Shape the neck on the wheel and choose a glaze.'],
    activity: ['陶艺工坊', 'Clay studio'],
    stations: [
      at('wheel', 'throw', 305, 364, 183, 174),
      extra('board', 620, 287, 127, 142, '捏一张脸', 'Model a face'),
      extra('books', 611, 484, 141, 133, '做陶艺接力', 'Clay relay'),
    ],
    props: [
      ['shelf', 106, 297],
      ['plant', 94, 511],
      ['lamp', 733, 508],
    ],
  },
  beads: {
    intro: ['在拼豆台排出图案，熨好后就挂在屋里。', 'Arrange beads, then iron and hang the pattern here.'],
    activity: ['拼豆工坊', 'Bead studio'],
    stations: [
      at('pegboard', 'bead', 506, 357, 191, 184),
      extra('board', 179, 317, 151, 165, '接力拼豆', 'Bead relay'),
    ],
    props: [
      ['lamp', 716, 302],
      ['shelf', 720, 499],
      ['chair', 173, 480],
    ],
  },
  arcade: {
    intro: ['靠近街机。记住闪灯顺序，照着敲回来。', 'Watch the lights and tap them back in order.'],
    activity: ['抓星星', 'Catch stars'],
    stations: [
      at('cabinet', 'echo', 410, 325, 159, 203),
      extra('deck', 660, 394, 126, 133, '发节奏挑战', 'Send a challenge'),
    ],
    props: [
      ['lamp', 90, 307],
      ['chair', 165, 423],
      ['lamp', 728, 292],
    ],
  },
  games: {
    intro: ['绿桌上有一局翻牌，来看看谁先找到一对。', 'Find a pair at the green table. Anyone can join.'],
    activity: ['整桌翻牌', 'Full table'],
    stations: [
      at('cards', 'match', 399, 355, 206, 179),
      extra('board', 146, 327, 134, 149, '盲画怪兽', 'Blind drawing', 'play'),
      extra('book', 664, 348, 119, 129, '掷故事骰子', 'Roll story dice'),
    ],
    props: [
      ['chair', 238, 508],
      ['chair', 560, 508],
      ['lamp', 740, 507],
    ],
  },
  gym: {
    intro: ['沙袋回正时再出拳。试着连续击中八次。', 'Hit as the bag returns. Try eight in a row.'],
    activity: ['跟练深蹲', 'Squats'],
    stations: [
      at('bag', 'box', 519, 372, 130, 207),
      extra('mat', 182, 412, 187, 101, '体感乐园', 'Motion games', 'play'),
      extra('deck', 685, 503, 97, 104, '双脚打鼓', 'Foot drums'),
    ],
    props: [
      ['plant', 88, 292],
      ['lamp', 712, 300],
    ],
  },
  hall: {
    intro: ['转动印刷机，看看今天的小镇报。', 'Run the press and read today’s town news.'],
    activity: ['读小镇报', 'Gazette'],
    stations: [
      at('press', 'print', 292, 320, 182, 184),
      extra('board', 633, 326, 156, 173, '限时拍卖', 'Auction', 'play'),
      extra('book', 539, 488, 117, 126, '策划展览', 'Curate a show'),
    ],
    props: [
      ['shelf', 93, 325],
      ['plant', 731, 506],
      ['chair', 174, 497],
    ],
  },
}
