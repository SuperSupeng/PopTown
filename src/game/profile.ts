import { PLAYABLE_AVATAR_IDS, type Lang, type TownActor } from '../../shared/street'
import { profileMoods } from '../../shared/passport.mjs'

export const profileKey = 'poptown.profile.v1'
export type Portrait = Pick<TownActor, 'name' | 'headline' | 'avatar' | 'mood'>
export type SavedProfile = Portrait &
  Pick<TownActor, 'id' | 'equippedHat' | 'equippedHandheld' | 'customBeadGrid'> & {
    lang: Lang
    collectedIds: string[]
    gazetteIssue: number
  }

export function defaultProfile(): SavedProfile {
  const zh = typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')
  return {
    id: 'human-' + Math.random().toString(36).slice(2, 10),
    name: zh ? '街区旅人' : 'Street Stroller',
    avatar: 'hacker_lime',
    headline: zh ? '在泡泡镇散步' : 'Strolling through PopTown',
    mood: 'strolling',
    collectedIds: ['iced_latte'],
    gazetteIssue: 1,
    lang: zh ? 'zh' : 'en',
  }
}

// Explicit projection: a passport must not package local IDs, credentials,
// inventory, reading history or drafts from the device.
export function portrait(person: Portrait): Portrait {
  return { name: person.name, avatar: person.avatar, headline: person.headline, mood: person.mood }
}
export function loadProfile(): SavedProfile {
  const fallback = defaultProfile()
  try {
    const raw = localStorage.getItem(profileKey)
    if (!raw) return fallback
    const value = JSON.parse(raw)
    const result = { ...fallback, ...value }
    if (!PLAYABLE_AVATAR_IDS.includes(result.avatar)) result.avatar = fallback.avatar
    if (!profileMoods.includes(result.mood)) result.mood = fallback.mood
    if (typeof result.name !== 'string' || !result.name.trim()) result.name = fallback.name
    if (typeof result.headline !== 'string') result.headline = fallback.headline
    if (!['zh', 'en'].includes(result.lang)) result.lang = fallback.lang
    if (!Array.isArray(result.collectedIds)) result.collectedIds = fallback.collectedIds
    return result
  } catch {
    return fallback
  }
}

export function firstVisit(search: string, hash: string) {
  const query = new URLSearchParams(search)
  if (hash || [...query.keys()].some((k) => !['lang', 'space', 'playtest'].includes(k))) return false
  try {
    return (
      !localStorage.getItem('poptown.welcomed') &&
      !localStorage.getItem(profileKey) &&
      !localStorage.getItem('poptown.cup.token')
    )
  } catch {
    return true
  }
}
export function rememberWelcome() {
  try {
    localStorage.setItem('poptown.welcomed', '1')
  } catch {
    /* Session-only play. */
  }
}
