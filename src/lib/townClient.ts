import { commandFetch } from './commandFetch'
import { MAIN_STREET_SHOPS } from '../../shops'
import { createDefaultClayRadii } from '../core/clay'
import { BEAD_TEMPLATES } from '../core/perler'
import { SLOT_BY_ID, SPAWN_POINT } from '../packs/main-street'
import type {
  AvatarId,
  BeadArtwork,
  BulletinNote,
  ClaySculpture,
  ClaySticker,
  DistrictId,
  EmoteBurst,
  Facing,
  LiveClayTable,
  StatusMood,
  TownActor,
  TownSnapshot,
  WishLantern,
} from '../../shared/street'

/**
 * Fallback actors for solo exploration while the server is unavailable.
 * Shared work, letters and invitations still require a server.
 */
export function buildSoloFallbackSnapshot(me: TownActor): TownSnapshot {
  const now = Date.now()
  const shopkeepers: TownActor[] = MAIN_STREET_SHOPS.map((shop) => {
    const slot = SLOT_BY_ID.get(shop.slot)
    return {
      id: shop.shopkeeper.id,
      name: shop.shopkeeper.name,
      avatar: shop.shopkeeper.avatar,
      kind: 'shopkeeper',
      headline: shop.shopkeeper.role.en,
      mood: 'open_to_chat',
      isOnline: true,
      x: slot ? slot.keeperX : 12,
      y: slot ? slot.keeperY : 14,
      facing: 'down',
      district: 'shops',
      equippedHat: shop.shopkeeper.equippedHat,
      equippedHandheld: shop.shopkeeper.equippedHandheld,
      shopId: shop.id,
      lastSeenAt: now,
    }
  })

  const twins: TownActor[] = [
    {
      id: 'twin-momo',
      name: 'Momo',
      avatar: 'explorer_coral',
      kind: 'twin',
      headline: 'Indie artist · strolling while human sleeps',
      mood: 'strolling',
      isOnline: false,
      x: 25.0,
      y: 25.5,
      facing: 'right',
      district: 'square',
      equippedHat: 'frog_cap',
      equippedHandheld: 'iced_latte',
      lastSeenAt: now,
    },
    {
      id: 'twin-kai',
      name: 'Kai',
      avatar: 'builder_cyan',
      kind: 'twin',
      headline: 'Crate-digging at Nightbreeze Vinyl',
      mood: 'vibing',
      isOnline: false,
      x: 14.5,
      y: 15.4,
      facing: 'down',
      district: 'shops',
      equippedHat: 'tv_helmet',
      equippedHandheld: 'rubber_duck',
      lastSeenAt: now,
    },
    {
      id: 'twin-yuna',
      name: 'Yuna',
      avatar: 'designer_indigo',
      kind: 'twin',
      headline: 'Collecting every gacha hat on Main Street',
      mood: 'open_to_chat',
      isOnline: false,
      x: 31.2,
      y: 24.6,
      facing: 'left',
      district: 'square',
      equippedHat: 'pixel_shades',
      equippedHandheld: 'matcha_tonic',
      lastSeenAt: now,
    },
  ]

  const wishes: WishLantern[] = [
    {
      id: 'wish-solo-1',
      authorName: 'Hana',
      authorAvatar: 'researcher_sage',
      text: 'May every passerby find one tiny spark of joy today 🌸',
      color: 'sakura',
      createdAt: now - 1800_000,
    },
    {
      id: 'wish-solo-2',
      authorName: 'Momo',
      authorAvatar: 'explorer_coral',
      text: '希望这周的独立小项目顺利上线，顺便喝到超好喝的生椰拿铁！',
      color: 'lime',
      createdAt: now - 900_000,
    },
  ]

  const notes: BulletinNote[] = [
    {
      id: 'note-solo-1',
      authorId: 'keeper-sunbeam',
      authorName: 'Koji',
      tag: 'coffee',
      text: 'Fresh iced coconut lattes ready at Sunbeam Pour-Over!',
      createdAt: now - 1200_000,
    },
    {
      id: 'note-solo-2',
      authorId: 'keeper-gacha',
      authorName: 'Pip',
      tag: 'shop',
      text: 'Oddities Gacha just restocked the Glowing Mini-TV Helmet 📺',
      createdAt: now - 600_000,
    },
  ]

  const beadGallery: BeadArtwork[] = [
    {
      id: 'bead-solo-1',
      title: 'Sakura Kitty Charm',
      authorName: 'Nori',
      grid: [...BEAD_TEMPLATES[0].grid],
      likes: 7,
      createdAt: now - 1200_000,
    },
    {
      id: 'bead-solo-2',
      title: 'PopTown Mini TV',
      authorName: 'Momo',
      grid: [...BEAD_TEMPLATES[2].grid],
      likes: 5,
      createdAt: now - 600_000,
    },
  ]

  const clayShelf: ClaySculpture[] = [
    {
      id: 'clay-solo-1',
      title: 'Sakura Mochi Cat',
      makers: ['Taro', 'Momo'],
      radii: createDefaultClayRadii(),
      colorHex: '#FFA6CB',
      stickers: [
        { id: 'cs1', kind: 'eyes', x: 0, y: -0.08 },
        { id: 'cs2', kind: 'blush', x: 0, y: 0.08 },
        { id: 'cs3', kind: 'smile', x: 0, y: 0.14 },
      ],
      likes: 6,
      createdAt: now - 900_000,
    },
  ]

  const liveClay: LiveClayTable = {
    radii: createDefaultClayRadii(),
    colorHex: '#E38B62',
    glazeFired: false,
    stickers: [
      { id: 'lc1', kind: 'eyes', x: 0, y: -0.08 },
      { id: 'lc2', kind: 'smile', x: 0, y: 0.14 },
    ],
    collaborators: ['Taro'],
    updatedBy: 'Taro',
    updatedAt: now,
  }

  return {
    townName: 'PopTown',
    packId: 'main-street',
    layoutVersion: 'poptown-64x38-v2-craft',
    serverTime: now,
    actors: [me, ...shopkeepers, ...twins],
    wishes,
    notes,
    worldChat: [
      {
        id: 'chat-solo-1',
        actorId: 'keeper-sunbeam',
        actorName: 'Koji',
        actorKind: 'shopkeeper',
        text: 'Welcome to PopTown Main Street! Try the Bead Lab or Co-op Clay Studio ✨',
        createdAt: now - 200_000,
      },
    ],
    beadGallery,
    clayShelf,
    liveClay,
    stats: {
      onlineHumans: 1,
      strollingTwins: twins.length,
      connectedAgents: 0,
      openShops: MAIN_STREET_SHOPS.length,
      wishesHung: wishes.length,
      craftsMade: beadGallery.length + clayShelf.length,
    },
  }
}

export type ServerEvent =
  | { type: 'snapshot'; snapshot: TownSnapshot }
  | { type: 'move'; id: string; x: number; y: number; facing: Facing; district: DistrictId }
  | { type: 'bubble'; id: string; text: string; until: number; chat?: TownSnapshot['worldChat'][number] }
  | { type: 'emote'; emote: EmoteBurst }
  | { type: 'clay_update'; liveClay: LiveClayTable }

type VisitorSession = { token: string; actor: TownActor; snapshot: TownSnapshot }
const sessions = new Map<string, string>()
export async function apiJoinTown(
  payload: {
    name: string
    avatar: AvatarId
    headline: string
    mood: StatusMood
    equippedHat?: string
    equippedHandheld?: string
    customBeadGrid?: string[]
  },
  scope: 'bay' | 'main' = 'main',
): Promise<VisitorSession | null> {
  const key = 'poptown.street.session.v2.' + scope
  async function resume() {
    let token = sessions.get(key)
    try {
      token = localStorage.getItem(key) || undefined
    } catch {
      /* in-memory session when storage is unavailable */
    }
    const send = (token?: string) =>
      fetch('/api/join', {
        referrerPolicy: 'no-referrer',
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify(payload),
      })
    let resp = await send(token)
    if (resp.status === 401 && token) resp = await send()
    if (!resp.ok) return null
    const joined = (await resp.json()) as VisitorSession
    if (
      typeof joined?.token !== 'string' ||
      !/^[-a-f\d]{36}$/i.test(joined.token) ||
      !joined.actor?.id ||
      !Array.isArray(joined.snapshot?.actors)
    )
      return null
    sessions.set(key, joined.token)
    try {
      localStorage.setItem(key, joined.token)
    } catch {
      /* keep this tab connected */
    }
    return joined
  }
  try {
    // Two tabs opened together must not claim two fresh visitor identities.
    return await (typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(key, resume)
      : resume())
  } catch {
    return null
  }
}

export async function apiFetchSnapshot(): Promise<TownSnapshot | null> {
  try {
    const resp = await fetch('/api/snapshot')
    if (!resp.ok) return null
    return (await resp.json()) as TownSnapshot
  } catch {
    return null
  }
}

export async function apiUpdateProfile(
  token: string,
  patch: Partial<
    Pick<TownActor, 'name' | 'avatar' | 'headline' | 'mood' | 'equippedHat' | 'equippedHandheld' | 'customBeadGrid'>
  >,
): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export async function apiSay(token: string, text: string): Promise<boolean> {
  try {
    const resp = await commandFetch('/api/say', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
    })
    return resp.ok
  } catch {
    return false
  }
}

export async function apiEmote(token: string, emoji: string): Promise<boolean> {
  try {
    const resp = await commandFetch('/api/emote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ emoji }),
    })
    return resp.ok
  } catch {
    return false
  }
}

export async function apiHangWish(
  token: string,
  text: string,
  color: WishLantern['color'],
): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/wish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text, color }),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export async function apiPostNote(
  token: string,
  text: string,
  tag: BulletinNote['tag'],
): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text, tag }),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export async function apiPublishBead(
  token: string,
  title: string,
  grid: string[],
  equipLive: boolean,
): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/craft/bead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title, grid, equipLive }),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export async function apiLikeBead(token: string, id: string): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/craft/bead/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ id }),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export async function apiFireClay(
  token: string,
  payload: {
    title: string
    radii: number[]
    colorHex: string
    stickers: ClaySticker[]
    makers: string[]
    isCoop: boolean
  },
): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/craft/clay/fire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export async function apiLikeClay(token: string, id: string): Promise<TownSnapshot | null> {
  try {
    const resp = await commandFetch('/api/craft/clay/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ id }),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { snapshot: TownSnapshot }
    return data.snapshot
  } catch {
    return null
  }
}

export function createTownSocket(token: string | null, onEvent: (ev: ServerEvent) => void): WebSocket | null {
  if (typeof window === 'undefined') return null
  try {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`)
    if (token) ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'auth', token })), { once: true })
    ws.addEventListener('message', (e) => {
      try {
        onEvent(JSON.parse(String(e.data)) as ServerEvent)
      } catch {
        // ignore malformed message
      }
    })
    return ws
  } catch {
    return null
  }
}

export function createDefaultLocalActor(name: string, avatar: AvatarId): TownActor {
  return {
    id: `local-${Math.random().toString(36).slice(2, 10)}`,
    name,
    avatar,
    kind: 'human',
    headline: 'Strolling PopTown Main Street',
    mood: 'strolling',
    isOnline: true,
    x: SPAWN_POINT.x,
    y: SPAWN_POINT.y,
    facing: 'up',
    district: 'harbor',
    lastSeenAt: Date.now(),
  }
}
