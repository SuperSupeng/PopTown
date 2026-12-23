import type { Decor } from '../street/interior/layout'
import { commandFetch } from '../../lib/commandFetch'
import { traveler } from '../traveler'
import {
  games,
  media,
  themes,
  cycles,
  blueprintKeys,
  type Rule,
  type Theme,
  type Medium,
} from '../../../shared/blueprint.mjs'
import { areaOf, displayAnchor, type Zone } from '../../packs/districts'
import type { Lang } from '../../../shared/street'
import { space } from '../bayIdentity'
import { isSite, label } from '../trails/trailMap'
export type Place = {
  decor?: Decor
  revision?: number
  id: string
  rule: Rule
  mine: boolean
  created: number
  archived: boolean
  count: number
  requests: number
  requested: boolean
  following: boolean
  open: boolean
  next?: number
  end?: number
}
export type ShopSign = Pick<Place, 'id' | 'mine' | 'open' | 'archived' | 'rule' | 'decor' | 'revision'>
export async function getSigns(signal: AbortSignal, place = ''): Promise<ShopSign[]> {
  const response = await commandFetch('/world-api?' + new URLSearchParams({ space, signs: '1', place }), {
    signal,
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + traveler() },
  })
  if (!response.ok) throw Error('无法读取店铺')
  return (await response.json()).places
}

export type Craft = {
  spark?: 'new' | 'sent' | 'received' | 'linked' | 'join' | 'on'
  id: string
  place: string
  text: string
  cells: number[] | null
  medium: Medium
  mine: boolean
  piece?: string
  parent?: string
  created: number
  watered: number
  stage?: number
  saved: number
  didWater?: boolean
  didSave?: boolean
}
export type PlaceDetail = Place & {
  impact?: { visitors: number; continued: number; returned: number }
  matching?: boolean
  items: Craft[]
  ticket?: string
  waiting?: boolean
  round?: {
    id: string
    names: string[]
    clues: string[]
    voted: number
    choices?: string[]
    answers?: string[]
  }
}
export type House = {
  id: string
  title: string
  visible: boolean
  theme: Theme
  mine: boolean
  pins: Craft[]
}
export type Notice = {
  item: string
  place: string
  at: number
  type: 'water' | 'relay' | 'save' | 'swap' | 'guess'
  seen?: number
}
export type World = {
  now: number
  screened: string[]
  places: Place[]
  detail?: PlaceDetail
  home?: House
  houses: House[]
  collection: Craft[]
  inbox: Notice[]
  issued?: string
  pass?: {
    expires: number
    finding?: { kind: 'piece' | 'harbor'; id: string; title: string }
    picked?: string
    draft?: Rule
  }
}
export type Tab = 'street' | 'home' | 'studio' | 'harbor' | 'remote' | 'post'
export const ink = ['', '#473052', '#e76548', '#ffca51', '#459878', '#4489ca', '#af7cc8']
export const paint = { plum: '#a8465a', sea: '#305977', tea: '#276353', sun: '#9c4c25' }
export const gameLabel = {
  garden: ['花圃', 'Garden'],
  relay: ['接力', 'Relay'],
  gallery: ['展览', 'Exhibit'],
  swap: ['匿名交换', 'Swap'],
  guess: ['三人猜信', 'Guess who'],
}
export const mediaLabel = {
  text: ['字条', 'Note'],
  pixel: ['像素画', 'Pixel art'],
  tune: ['旋律', 'Tune'],
  piece: ['已有作品', 'Existing work'],
}
export const gameHint = {
  garden: [
    '种一株花。每八小时长一阶段，邻居每天可帮它浇一次水。',
    'Plant a seed. Each eight hours or a neighbor’s watering adds one stage.',
  ],
  swap: [
    '留下自己的作品，换取另一位访客的作品。配对前只有自己可见，店主也不能旁观。',
    'Trade with one visitor. Only the two of you can see the pair.',
  ],
  guess: [
    '用化名写一句话。凑齐三人后互猜作者，全员投票后向三人揭晓。',
    'Write under a nickname. Three players guess, then see the answers.',
  ],
  relay: [
    '留下第一笔，或接着别人的作品往下做。原作者会收到回执。',
    'Start a piece or continue one. The original creator gets a receipt.',
  ],
  gallery: [
    '展示一件作品。喜欢的人可以收藏，在自己的房间里陈列。',
    'Show a piece that neighbors can collect and display at home.',
  ],
}
export const when = (ms: number, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', {
    timeZone: 'Asia/Shanghai',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(ms)
export function formatSchedule(p: Place, lang: Lang) {
  const zh = lang === 'zh'
  if (p.archived) return zh ? '已收摊' : 'Archived'
  if (p.open) return p.end ? (zh ? '营业至 ' : 'Until ') + when(p.end, lang) : zh ? '营业中' : 'Open'
  return p.next ? when(p.next, lang) + (zh ? ' 开门' : ' opens') : zh ? '已结束' : 'Ended'
}
export function encodeBlueprint(rule: Rule) {
  return encodeURIComponent(JSON.stringify(rule, blueprintKeys))
}
export function decodeBlueprint(encoded: string): Rule | undefined {
  if (!encoded || encoded.length > 4096) return
  try {
    const r = JSON.parse(decodeURIComponent(encoded))
    if (
      !r ||
      typeof r !== 'object' ||
      Array.isArray(r) ||
      Object.keys(r).some((k) => !blueprintKeys.includes(k))
    )
      return
    if (
      !isSite(r.site) ||
      !games.includes(r.game) ||
      !media.includes(r.medium) ||
      !themes.includes(r.theme) ||
      !cycles.includes(r.cycle) ||
      typeof r.title !== 'string' ||
      !r.title.trim() ||
      [...r.title].length > 24 ||
      typeof r.prompt !== 'string' ||
      !r.prompt.trim() ||
      [...r.prompt].length > 120 ||
      (['garden', 'guess'].includes(r.game) && r.medium !== 'text') ||
      (r.medium === 'piece' && r.game !== 'gallery') ||
      (r.cycle !== 'always' && r.at === 0) ||
      (r.cycle === 'daily' && r.hours > 24) ||
      !Number.isInteger(r.at) ||
      r.at < 0 ||
      r.at >= 4102444800000 ||
      !Number.isInteger(r.hours) ||
      r.hours < 1 ||
      r.hours > 168
    )
      return
    return JSON.parse(JSON.stringify(r, blueprintKeys))
  } catch {
    return
  }
}
const awning = { honey: '#d38c34', sage: '#3e8666', rose: '#d95476', indigo: '#515594' }
export function signs(places: ShopSign[], zone: Zone, classic = false) {
  const seen = new Set<string>()
  return places
    .filter((p) => {
      const k = p.rule.site
      if (p.archived || !p.open || !isSite(k) || areaOf(k) !== zone || seen.has(k)) return false
      seen.add(k)
      return true
    })
    .map((p) => {
      const key = p.rule.site
      return {
        id: p.id,
        key,
        ...displayAnchor(key, 'place'),
        kind: 'place',
        tint: !classic && p.decor ? awning[p.decor.palette] : paint[p.rule.theme],
        ...(!classic && p.decor
          ? {
              planter: p.decor.furniture.some((item) => item.kind === 'plant'),
              lantern: p.decor.furniture.some((item) => item.kind === 'lamp'),
            }
          : {}),
        title: p.rule.title,
      }
    })
}
export function choosePlace(places: Place[], input: string) {
  const term = input.trim().toLowerCase()
  return places
    .filter((p) => !p.mine && !p.archived && p.open)
    .find((p) =>
      [
        p.rule.title,
        p.rule.prompt,
        label(p.rule.site, 'zh'),
        label(p.rule.site, 'en'),
        ...gameLabel[p.rule.game],
        ...mediaLabel[p.rule.medium],
      ]
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
}
export function materialFor(medium: Medium, cells: number[] | null) {
  if (!cells) return
  if (medium === 'pixel')
    return {
      from: 'beads',
      to: 'clay',
      kind: 'beads',
      data: {
        kind: 'beads',
        grid: Array.from(
          { length: 144 },
          (_, i) => ink[cells[Math.floor((Math.floor(i / 12) * 2) / 3) * 8 + Math.floor(((i % 12) * 2) / 3)]],
        ),
      },
    }
  if (medium === 'tune')
    return {
      from: 'vinyl',
      to: 'stage',
      kind: 'melody',
      data: { kind: 'melody', notes: cells, bpm: 96, tone: 'record' },
    }
}
export async function getWorld(
  id = '',
  action?: Record<string, unknown>,
  signal?: AbortSignal,
  focus = '',
): Promise<World> {
  if (!space) throw Error('无效的小镇地址')
  const token = traveler()
  const response = await commandFetch('/world-api?' + new URLSearchParams({ space, place: id, focus }), {
    signal,
    method: action ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: action ? JSON.stringify(action) : undefined,
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || '小镇服务暂时休息中')
  return data
}
export const placeURL = (id: string, lang: Lang) =>
  location.origin + '/town?' + new URLSearchParams({ space, place: id, lang })
export function worldLaunch(tab: Tab, id = '') {
  window.dispatchEvent(new CustomEvent('town:living', { detail: { tab, id } }))
}
export function copyRule(rule: Rule, room: string, lang: Lang) {
  return (
    location.origin +
    '/town?' +
    new URLSearchParams({ space: room, lang }) +
    '#blueprint=' +
    encodeBlueprint(rule)
  )
}
export const swapOnly = (rule: Rule) => rule.game === 'guess' || rule.game === 'swap'
