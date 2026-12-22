import { afterEach, expect, it, vi } from 'vitest'
import { existingTraveler, traveler, previousTraveler, switchTraveler } from '../src/game/traveler'

afterEach(() => vi.unstubAllGlobals())

it('looks up without enrolling, reuses one identity and follows passport switches immediately', () => {
  const data = new Map<string, string>()
  const setItem = vi.fn((key: string, value: string) => data.set(key, value))
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem })
  vi.stubGlobal('location', { reload: vi.fn() })
  expect(existingTraveler()).toBeNull()
  expect(setItem).not.toHaveBeenCalled()
  const first = traveler()
  expect(traveler()).toBe(first)
  expect(setItem).toHaveBeenCalledTimes(1)
  expect(() => switchTraveler('invalid')).toThrow()
  expect(traveler()).toBe(first)
  const second = crypto.randomUUID()
  switchTraveler(second)
  expect(traveler()).toBe(second)
  expect(previousTraveler()).toBe(first)
  expect(location.reload).toHaveBeenCalledTimes(1)
})
