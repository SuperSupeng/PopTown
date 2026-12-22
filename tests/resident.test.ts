import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  canKeepIdentity,
  previousTraveler,
  signOutHere,
  switchTraveler,
  traveler,
} from '../src/game/traveler'
import {
  firstVisit,
  loadProfile,
  portrait,
  profileKey,
  rememberWelcome,
  type Portrait,
} from '../src/game/profile'
import { parsePassportCode } from '../shared/passport.mjs'

class Store {
  data = new Map<string, string>()
  get length() {
    return this.data.size
  }
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
}
const alice: Portrait = { name: '航海家', avatar: 'artist_rose', headline: '随意逛逛', mood: 'creating' }
beforeEach(() => {
  vi.stubGlobal('location', { reload: vi.fn() })
  vi.stubGlobal('localStorage', new Store())
  vi.stubGlobal('sessionStorage', new Store())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
it('shows a first arrival only for casual visits, never on shared work, event or blueprint links', () => {
  expect(firstVisit('?lang=zh&space=m', '')).toBe(true)
  expect(firstVisit('?lang=zh&space=m&playtest=1', '')).toBe(true)
  expect(firstVisit('?playtest=1&living=home', '')).toBe(false)
  for (const key of ['cup', 'piece', 'living', 'play', 'place', 'trail', 'harbor', 'tour'])
    expect(firstVisit('?lang=en&' + key + '=any', '')).toBe(false)
  expect(firstVisit('', '#blueprint=example')).toBe(false)
  rememberWelcome()
  expect(firstVisit('', '')).toBe(false)
  localStorage.removeItem('poptown.welcomed')
  traveler()
  expect(firstVisit('', '')).toBe(false)
})
it('imports only the chosen portrait and restores the prior device profile when switching back', () => {
  const first = traveler()
  const prior = { ...loadProfile(), name: '本机', collectedIds: ['ice'], gazetteIssue: 5 }
  localStorage.setItem(profileKey, JSON.stringify(prior))
  for (const side of ['main', 'bay']) localStorage.setItem('poptown.street.session.v2.' + side, 'old-session')
  localStorage.setItem('poptown.invite.visitor', 'old-visitor')
  const second = crypto.randomUUID()
  switchTraveler(second, alice, true)
  expect(portrait(loadProfile())).toEqual(alice)
  expect(loadProfile().collectedIds).not.toEqual(prior.collectedIds)
  expect(localStorage.getItem('poptown.passport.notice')).toBe('recovered')
  expect(previousTraveler()).toBe(first)
  expect(traveler()).toBe(second)
  for (const side of ['main', 'bay'])
    expect(localStorage.getItem('poptown.street.session.v2.' + side)).toBeNull()
  expect(localStorage.getItem('poptown.invite.visitor')).toBeNull()
  switchTraveler(first)
  expect(loadProfile()).toEqual(prior)
  expect(previousTraveler()).toBe(second)
})
it('storage failures cannot silently replace the current identity or leave mixed profiles', () => {
  const first = traveler()
  localStorage.setItem(profileKey, JSON.stringify({ ...loadProfile(), name: 'old' }))
  const write = localStorage.setItem.bind(localStorage)
  vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
    if (k === 'poptown.cup.token' || k === 'poptown.storage-check') throw Error('full')
    write(k, v)
  })
  expect(canKeepIdentity()).toBe(false)
  expect(() => switchTraveler(crypto.randomUUID(), alice)).toThrow()
  expect(traveler()).toBe(first)
  expect(previousTraveler()).toBeNull()
  expect(loadProfile().name).toBe('old')
  expect(location.reload).not.toHaveBeenCalled()
})
it('signing out clears only PopTown data on this device and does not erase unrelated storage', () => {
  traveler()
  switchTraveler(crypto.randomUUID(), alice)
  localStorage.setItem('poptown.scout.saved', 'test')
  sessionStorage.setItem('poptown.remote.shape.river', '[]')
  localStorage.setItem('unrelated', 'keep')
  signOutHere()
  expect(localStorage.length).toBe(1)
  expect(localStorage.getItem('unrelated')).toBe('keep')
  expect(sessionStorage.length).toBe(0)
  expect(previousTraveler()).toBeNull()
})
it('distinguishes a one-use recovery code from a short device code and rejects nicknames', () => {
  const hex = 'ABCD'.repeat(8)
  expect(parsePassportCode(hex)?.action).toBe('redeem')
  expect(parsePassportCode('pt-r-' + hex.toLowerCase())?.action).toBe('recover')
  for (const s of ['', 'Darren', 'PT-R-1234', 'WWW-' + hex, hex + '9'])
    expect(parsePassportCode(s)).toBeNull()
})

it('upgrades the guest in place, never saving its obsolete bearer as a fallback', () => {
  const original = traveler()
  const device = 'ptd_' + crypto.randomUUID().replaceAll('-', '')
  const saved = { ...loadProfile(), gazetteIssue: 8 }
  localStorage.setItem(profileKey, JSON.stringify(saved))
  localStorage.setItem('poptown.kiln.river', 'guest-draft')
  switchTraveler(device, alice, false, 'upgrade')
  expect(previousTraveler()).toBeNull()
  expect(traveler()).not.toBe(original)
  expect(loadProfile().gazetteIssue).toBe(8)
  expect(localStorage.getItem('poptown.kiln.river')).toBe('guest-draft')
})
it('keeps browser guest drafts separate from the arriving account and restores them at sign-out', () => {
  const original = traveler()
  const device = 'ptd_' + crypto.randomUUID().replaceAll('-', '')
  localStorage.setItem('poptown.kiln.river', 'guest-draft')
  localStorage.setItem('poptown.invite.visitor', 'old-visitor')
  localStorage.setItem('elsewhere', 'untouched')
  switchTraveler(device, alice, false, 'login')
  expect(previousTraveler()).toBe(original)
  expect(localStorage.getItem('poptown.kiln.river')).toBeNull()
  localStorage.setItem('poptown.kiln.river', 'account-draft')
  switchTraveler(original, undefined, false, 'leave')
  expect(traveler()).toBe(original)
  expect(localStorage.getItem('poptown.kiln.river')).toBe('guest-draft')
  expect(localStorage.getItem('poptown.invite.visitor')).toBeNull()
  expect(localStorage.getItem('elsewhere')).toBe('untouched')
  expect(previousTraveler()).toBeNull()
})

it('resumes unpublished drafts only after re-verification of the same account', () => {
  traveler()
  switchTraveler('ptd_' + crypto.randomUUID(), alice, false, 'upgrade', 'first')
  localStorage.setItem('poptown.kiln.river', 'my-draft')
  const renewed = 'ptd_' + crypto.randomUUID()
  expect(() => switchTraveler(renewed, alice, false, 'resume', 'different')).toThrow()
  expect(traveler()).not.toBe(renewed)
  switchTraveler(renewed, alice, false, 'resume', 'first')
  expect(traveler()).toBe(renewed)
  expect(localStorage.getItem('poptown.kiln.river')).toBe('my-draft')
})
