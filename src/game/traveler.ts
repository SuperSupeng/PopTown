import { defaultProfile, loadProfile, portrait, profileKey, type Portrait } from './profile'

// One origin-wide credential shared with the standalone café. The server
// derives a separate owner ID in each room. Nicknames are never credentials.
const identityKey = 'poptown.cup.token'
const previousKey = 'poptown.harbor.previous'
const previousProfile = 'poptown.harbor.previousProfile'
export const localTagKey = 'poptown.account.drafts'
const valid = (v: string | null): v is string => !!v && /^[A-Za-z0-9_-]{32,180}$/.test(v)
export function existingTraveler() {
  try {
    const value = localStorage.getItem(identityKey)
    return valid(value) ? value : null
  } catch {
    return null
  }
}
export function traveler() {
  const existing = existingTraveler()
  if (existing) return existing
  const id = crypto.randomUUID()
  localStorage.setItem(identityKey, id)
  return id
}
export function previousTraveler() {
  try {
    const value = localStorage.getItem(previousKey)
    return valid(value) && value !== existingTraveler() ? value : null
  } catch {
    return null
  }
}
export function canKeepIdentity() {
  try {
    const id = traveler()
    localStorage.setItem('poptown.storage-check', '1')
    localStorage.removeItem('poptown.storage-check')
    return id === existingTraveler()
  } catch {
    return false
  }
}
export function switchTraveler(
  value: string,
  style?: Portrait,
  restored = false,
  transition: 'legacy' | 'login' | 'upgrade' | 'leave' | 'resume' = 'legacy',
  localTag?: string,
) {
  if (!valid(value)) throw Error('无效的通行证。')
  if (transition === 'resume' && (!localTag || localStorage.getItem(localTagKey) !== localTag))
    throw Error('本机草稿属于其他账号。')
  const current = traveler()
  if (value === current) return
  const previous = value === previousTraveler() ? localStorage.getItem(previousProfile) : null
  const active = loadProfile()
  const keep = transition === 'upgrade' || transition === 'resume'
  const next =
    keep && style
      ? JSON.stringify({ ...active, ...portrait(style) })
      : style || !previous
        ? JSON.stringify({ ...defaultProfile(), lang: active.lang, ...(style ? portrait(style) : {}) })
        : previous
  const changes = new Map<string, string | null>([
    [
      previousProfile,
      keep ? localStorage.getItem(previousProfile) : transition === 'leave' ? null : JSON.stringify(active),
    ],
    [previousKey, keep ? previousTraveler() : transition === 'leave' ? null : current],
    [profileKey, next],
    [localTagKey, localTag ?? null],
    ['poptown.street.session.v2.bay', null],
    ['poptown.street.session.v2.main', null],
    ['poptown.invite.visitor', null],
    ['poptown.passport.notice', restored ? 'recovered' : 'switched'],
    ['poptown.passport.reminded', null],
  ])
  // Keep guest drafts off the signed-in surface, restore them only on an
  // explicit return to this device's guest. Never archive street tokens.
  const isolate = transition === 'login' || transition === 'leave'
  if (isolate) {
    const cache = 'poptown.guest.cache'
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    const reserved = new Set(changes.keys())
    const own = (k: string) =>
      k.startsWith('poptown.') && !reserved.has(k) && k !== cache && k !== identityKey
    const stash: Record<string, string> = {}
    for (const k of keys)
      if (k && own(k)) {
        if (transition === 'login') stash[k] = localStorage.getItem(k)!
        changes.set(k, null)
      }
    if (transition === 'leave') {
      const saved = JSON.parse(localStorage.getItem(cache) || '{}')
      for (const [k, v] of Object.entries(saved)) if (typeof v === 'string' && own(k)) changes.set(k, v)
      changes.set(cache, null)
    } else if (transition === 'login') changes.set(cache, JSON.stringify(stash))
  }
  changes.set(identityKey, value)
  // Publish the new bearer last. Roll back if browser storage is full.
  const old = new Map<string, string | null>()
  const write = (k: string, v: string | null) =>
    v === null ? localStorage.removeItem?.(k) : localStorage.setItem(k, v)
  try {
    for (const [k, v] of changes) {
      old.set(k, localStorage.getItem(k))
      write(k, v)
    }
  } catch (error) {
    for (const [k, v] of [...old].reverse())
      try {
        write(k, v)
      } catch {
        /* Storage is unavailable. */
      }
    throw error
  }
  if (isolate) {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i)
      if (key?.startsWith('poptown.')) sessionStorage.removeItem(key)
    }
  }
  location.reload()
}

export function signOutHere() {
  // This is an explicit shared-device reset. Keep unrelated origin data.
  for (const store of [sessionStorage, localStorage]) {
    const keys = Array.from({ length: store.length }, (_, i) => store.key(i))
    for (const key of keys) if (key?.startsWith('poptown.') && key !== identityKey) store.removeItem(key)
  }
  localStorage.removeItem(identityKey)
  location.reload()
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === null || (event.key === identityKey && event.oldValue !== null)) location.reload()
  })
}
