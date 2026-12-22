import { sameHarborCopy } from '../../../shared/commands.mjs'
import { commandFetch } from '../../lib/commandFetch'
import { traveler } from '../traveler'
import { space } from '../bayIdentity'
import { type Item, type TownShelf, isSite } from '../trails/trailMap'
import type { CupOverview } from '../keepsakes'
import type { Destination } from '../../packs/districts'
import type { Lang } from '../../../shared/street'

export const currents = {
  craft: ['治愈手作', 'Handmade'],
  sound: ['深夜声音', 'Midnight sounds'],
  relay: ['荒诞接力', 'Odd relays'],
  build: ['一起造东西', 'Build together'],
} as const
export type Current = keyof typeof currents
export type Work = Pick<Item, 'id' | 'from' | 'to' | 'title' | 'text' | 'kind' | 'data'>
export type Boat = Work & {
  current: Current
  remix: boolean
  created: number
  port: string
  source?: string
  mine?: boolean
  hidden: boolean
  sameRoom: boolean
  local?: string
  parent?: string
  journey: { port: string; landed: number; sequel?: string }[]
}
export type Shelf = { mine: Boat[]; passportUntil: number | null }
export type Tide = { items: Boat[]; before: number | null }
export const validPort = (name: string) => /^[\p{L}\p{N}· _-]{0,18}$/u.test(name)
const allowed = new Set([
  'clay',
  'photo',
  'beads',
  'bookmark',
  'monster',
  'melody',
  'latte',
  'bento',
  'mat',
  'blend',
  'desk',
  'bottle',
  'idea',
  'plan',
])
async function request<T>(url: string, token: string, action?: object): Promise<T> {
  if (!space || token !== traveler()) throw Error('请重新打开小镇。')
  const res = await commandFetch(url, {
    method: action ? 'POST' : 'GET',
    cache: 'no-store',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: action && JSON.stringify(action),
  })
  if (!res.headers.get('content-type')?.includes('application/json')) throw Error('港口暂时离线。')
  const result = await res.json()
  if (!res.ok) throw Error(result.error || '请求失败。')
  if (token !== traveler()) throw Error('身份有变化，请刷新页面。')
  return result
}
export function exchange<T>(action?: object) {
  return request<T>('/harbor-api', traveler(), action)
}
const trailUrl = '/trail-api?space=' + encodeURIComponent(space)
export function canShip(w: Item) {
  return !w.local && w.mine && !w.data.harborId && allowed.has(w.kind) && isSite(w.from) && isSite(w.to)
}
export async function ownWorks(): Promise<Work[]> {
  const token = traveler()
  const [shelf, cups] = await Promise.all([
    request<TownShelf>(trailUrl, token),
    request<CupOverview>('/cup-api?space=' + encodeURIComponent(space), token),
  ])
  const ceramics: Work[] = cups.mine
    .filter((c) => c.active)
    .map(({ id, shape, name }) => ({
      id,
      title: name,
      text: '',
      from: 'clay',
      to: 'office',
      kind: 'desk',
      data: { kind: 'desk', items: [0, 0, 0, 0, 0, 3], cup: shape },
    }))
  return [...shelf.mine.filter(canShip), ...ceramics]
}

// Recovery after a failed response or a refresh: reuse the previously saved
// copy. A receipt is generated only when the receiving room verifies the copy.
export async function importWork(id: string, port: string) {
  const token = traveler()
  const { draft } = await request<{ draft: Work }>('/harbor-api', token, { action: 'pickup', id, space })
  const prior = await request<TownShelf>(trailUrl, token)
  const find = (s: TownShelf) =>
    s.mine.find((p) => p.data.harborId === id && sameHarborCopy(p, draft))
  const copy = find(prior) ?? find(await request<TownShelf>(trailUrl, token, draft))
  if (!copy) throw Error('未找到本镇副本，请重试。')
  window.dispatchEvent(new Event('town:trail-changed'))
  const result = await request<{ local: string }>('/harbor-api', token, {
    action: 'land',
    id,
    local: copy.id,
    space,
    port,
  })
  return result.local
}

export const boatLink = (lang: Lang, id: string) => '/town?' + new URLSearchParams({ lang, harbor: id })
export const localLink = (lang: Lang, id: string, site: Destination) =>
  '/town?' + new URLSearchParams({ lang, space, piece: id, trail: site })
export const colors = ['#27776e', '#a54442', '#5a508a', '#295e86'] as const
export type Island = { room: string; name: string; hue: number; site: Destination }
export function island(params: URLSearchParams): Island | undefined {
  const room = params.get('space') || 'town'
  const name = params.get('port') || room
  const site = params.get('trail')
  const hue = Number(params.get('hue'))
  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(room)) return
  return {
    room,
    name: validPort(name) ? name : room,
    hue: Number.isInteger(hue) && colors[hue] ? hue : 0,
    site: isSite(site) ? site : 'pier',
  }
}
export const islandLink = (lang: Lang, item: Island) =>
  '/town?' +
  new URLSearchParams({
    lang,
    space: item.room,
    port: item.name,
    hue: String(item.hue),
    trail: item.site,
  })
