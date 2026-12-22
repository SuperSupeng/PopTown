import { commandFetch } from '../../lib/commandFetch'
import { traveler } from '../traveler'
import { allStops, areaOf, type Destination } from '../../packs/districts'
import type { Lang } from '../../../shared/street'
import { space } from '../bayIdentity'

export type Piece = { title: string; text: string; data: Record<string, unknown> }
export type Item = Piece & {
  id: string
  from: Destination
  to: Destination
  kind: string
  author: string
  parentId: string | null
  createdAt: number
  stars: number
  mine: boolean
  local?: boolean
}
export type TownShelf = { items: Item[]; mine: Item[]; extra?: Item[]; stars: string[] }
export type BenchProps<S extends Destination> = {
  site: S
  input?: Record<string, unknown>
  lang: Lang
  onChange: (p: Piece) => void
}
type Station = { name: string; en: string; action: string; hint: string; next: Destination[] }
function at(name: string, en: string, action: string, hint: string, ...next: Destination[]): Station {
  return { name, en, action, hint, next }
}
export const stations: Record<Destination, Station> = {
  clay: at(
    '海湾陶艺馆',
    'Pottery',
    '捏出一位新朋友',
    '在陶轮上捏杯，或替一块软泥做一张脸。',
    'coffee',
    'beads',
    'photo',
  ),
  coffee: at(
    '晴光咖啡',
    'Sunbeam Café',
    '画一朵奶泡',
    '选杯读信，或把拉花变成工位上陪你的小图案。',
    'office',
    'diner',
    'beads',
  ),
  office: at(
    '共享办公室',
    'Coworking',
    '工位的节拍',
    '把带回来的东西摆在桌边，让敲键盘的节奏变成歌。',
    'vinyl',
    'coffee',
    'board',
  ),
  vinyl: at(
    '晚风唱片',
    'Records',
    '把哼唱刻进唱片',
    '接过一小节旋律，再用自己的声音补上后半句。',
    'stage',
    'zen',
    'gym',
  ),
  stage: at(
    '露天舞台',
    'Stage',
    '给晚风配鼓点',
    '一张唱片，一段现场。收工后去照相馆印一张纪念照。',
    'photo',
    'camp',
    'gym',
  ),
  photo: at(
    '咔嚓照相馆',
    'Photo booth',
    '拍一张现场照',
    '给刚才的故事留个画面，夹进溪畔图书馆的一页。',
    'library',
    'hall',
    'gacha',
  ),
  library: at(
    '溪畔图书馆',
    'Library',
    '书页里的暗号',
    '画一枚书签，留在喜欢的那一页，等下一位读者。',
    'pier',
    'beads',
    'office',
  ),
  pier: at(
    '海港码头',
    'Harbor pier',
    '捞起半个故事',
    '捞一只漂流瓶，再接写半段。灯塔会记得你的信号。',
    'lighthouse',
    'board',
    'library',
  ),
  lighthouse: at(
    '灯塔观景处',
    'Lighthouse',
    '给海面发个信号',
    '编一组明灭的灯语，另一头能把它当作谱子演奏。',
    'arcade',
    'vinyl',
    'pier',
  ),
  arcade: at(
    '像素街机厅',
    'Arcade',
    '跟着灯光敲节奏',
    '记住亮起的四盏灯，按顺序敲回来，再向下一位下战帖。',
    'games',
    'gym',
    'stage',
  ),
  games: at(
    '桌游客厅',
    'Game lounge',
    '掷出一段奇遇',
    '锁住喜欢的骰子，让三个词拼成今晚的故事。',
    'camp',
    'gacha',
    'library',
  ),
  camp: at(
    '篝火海滩',
    'Campfire',
    '添一段和声',
    '把舞台上的歌改编成晚安曲，也可以围坐玩一局图灵酒馆。',
    'zen',
    'vinyl',
    'board',
  ),
  zen: at(
    '听瀑冥想堂',
    'Meditation',
    '把杂念放进水里',
    '伴着带来的旋律放下花瓣，给下一站留一段水声。',
    'yoga',
    'tea',
    'fountain',
  ),
  yoga: at(
    '临水瑜伽台',
    'Yoga deck',
    '编一组舒展动作',
    '跟着水纹排动作，将一段舒展的律动送回山间。',
    'gym',
    'zen',
    'tea',
  ),
  gym: at(
    '山间健身房',
    'Gym',
    '双脚打鼓',
    '踩中节拍，拼出自己的鼓组，再去山下歇会儿。',
    'tea',
    'stage',
    'arcade',
  ),
  tea: at(
    '樱花茶屋',
    'Tea house',
    '调一杯山风',
    '把节拍变成配方。挑茶底、调花果、等茶色慢慢变深。',
    'diner',
    'picnic',
    'zen',
  ),
  diner: at(
    '日光小食堂',
    'Diner',
    '装满一只便当盒',
    '用刚才的饮料配一份饭，格子里的菜色会跟着你去野餐。',
    'picnic',
    'office',
    'tea',
  ),
  picnic: at(
    '野餐草坪',
    'Picnic',
    '铺开一张野餐垫',
    '把接到的便当摆上野餐垫，再给晚到的人留一个位子。',
    'photo',
    'board',
    'fountain',
  ),
  fountain: at(
    '许愿喷泉',
    'Fountain',
    '投一枚星币',
    '点一下水面，让愿望随着涟漪漂进下一件作品。',
    'gacha',
    'pier',
    'zen',
  ),
  gacha: at(
    '奇物扭蛋',
    'Capsules',
    '藏一颗小惊喜',
    '把图案装进扭蛋，等下一位客人转动旋钮。',
    'beads',
    'clay',
    'games',
  ),
  beads: at(
    '拼豆小屋',
    'Bead shop',
    '一格一格拼起来',
    '接过图案，换个表情或画顶帽子，再让它跑回街上。',
    'clay',
    'photo',
    'office',
  ),
  board: at(
    '布告栏',
    'Bulletin',
    '约一桌同好',
    '选时间、挑主题，公开一张招募卡。有人接帖后可以一起出发。',
    'office',
    'games',
    'picnic',
    'camp',
  ),
  hall: at(
    '市政厅',
    'Town hall',
    '办一期小镇展览',
    '从镇民公开的作品里挑出几件，用一句展评把它们串起来。',
    'gate',
    'board',
    'photo',
  ),
  gate: at(
    '海湾门楼',
    'Harbor gate',
    '收集沿途的印章',
    '挑三个想去的地方，寄出一张可以照着走的旅行票。',
    'clay',
    'hall',
    'office',
    'fountain',
  ),
}
export const stops = Object.keys(stations) as Destination[]
export function isSite(key: unknown): key is Destination {
  return typeof key === 'string' && Object.hasOwn(stations, key)
}
export function label(key: Destination, lang: Lang) {
  return lang === 'zh' ? stations[key].name : stations[key].en
}
export function scene(key: Destination) {
  const { x, y } = allStops[key],
    zone = areaOf(key)
  return { url: '/assets/town/' + (zone === 'bay' ? 'empty-bay' : zone) + '.webp', x, y }
}
export function landscape(key: Destination) {
  const { url, x, y } = scene(key)
  return {
    backgroundImage: 'linear-gradient(90deg, #251a30e6, #40223866 70%, #44263933), url(' + url + ')',
    backgroundPosition: 'center, ' + x / 16.72 + '% ' + Math.max(0, y - 68) / 9.41 + '%',
  }
}
export function uniq(items: Item[]) {
  return Array.from(new Map(items.map((i) => [i.id, i])).values())
}
export function ancestors(item: Item, inventory: Item[]) {
  const items = new Map(inventory.map((i) => [i.id, i])),
    out: Item[] = [],
    seen = new Set([item.id])
  let parent = item.parentId
  while (parent && !seen.has(parent)) {
    const p = items.get(parent)
    if (!p) break
    seen.add(parent)
    out.unshift(p)
    parent = p.parentId
  }
  return out
}
// Walk forward once, even if pieces arrived in reverse order or in the same millisecond.
export function continuations(items: Item[]) {
  const children = new Map<string, string[]>()
  const pending: string[] = []
  for (const item of items) {
    if (item.local) continue
    if (item.mine) pending.push(item.id)
    if (item.parentId) {
      const branch = children.get(item.parentId) ?? []
      branch.push(item.id)
      children.set(item.parentId, branch)
    }
  }
  const found = new Set<string>()
  for (const id of pending) {
    if (found.has(id)) continue
    found.add(id)
    for (const child of children.get(id) ?? []) pending.push(child)
  }
  return items.filter((item) => !item.mine && !item.local && found.has(item.id))
}

export function sourceFor(item?: Item) {
  if (!item) return
  const data = {
    ...item.data,
    kind: item.kind,
    sourceId: item.local ? '' : item.id,
    sourceSite: item.from,
    sourceTo: item.to,
    sourceTitle: item.local ? '' : item.title,
    sourceText: item.local ? '' : item.text,
  }
  return data
}
export const trailLink = (to: Destination, id?: string) =>
  location.origin +
  '/town?' +
  new URLSearchParams({ lang: 'zh', space, trail: to, ...(id ? { piece: id } : {}) })
export async function loadShelf(action?: Record<string, unknown>, piece?: string): Promise<TownShelf> {
  if (!space) throw Error('请先选择有效的小镇房间。')
  const token = traveler()
  const res = await commandFetch('/trail-api?' + new URLSearchParams({ space, ...(piece ? { piece } : {}) }), {
    method: action ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: action && JSON.stringify(action),
  })
  const value = await res.json()
  if (!res.ok) throw new Error(value.error || '作品柜暂时休息中')
  return value
}
