import { afterEach, it, expect, vi } from 'vitest'
import { districtEdition, liteDistrict, saveEdition } from '../src/game/street/streetDetail'
import { signs, type Place } from '../src/game/living/worldClient'
import { sketch } from '../shared/blueprint.mjs'

afterEach(() => vi.unstubAllGlobals())
it('pins one presentation per town and area, allowing URL overrides independent of lite textures', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
    removeItem: store.delete.bind(store),
  })
  saveEdition('bay', 'river', 'classic')
  expect(districtEdition('bay', 'river')).toBe('classic')
  expect(districtEdition('bay', 'river', '?current=bay')).toBe('current')
  expect(districtEdition('bay', 'other')).toBe('current')
  expect(districtEdition('valley', 'river')).toBe('current')
  expect(districtEdition('valley', 'river', '?classic=commons&classic=valley')).toBe('classic')
  expect(liteDistrict('valley', '?classic=valley')).toBe(false)
  saveEdition('bay', 'river', 'current')
  expect(store.size).toBe(0)
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw Error('no access')
    },
  })
  expect(districtEdition('bay', 'river', '?lite=all')).toBe('current')
})
it('the open storefront reflects the palette, lamp and plant without moving the target', () => {
  const place = {
    id: 'first',
    open: true,
    rule: sketch('在咖啡馆「甜甜」交换明信片'),
    decor: {
      palette: 'rose',
      furniture: [
        { slot: 2, kind: 'plant' },
        { slot: 3, kind: 'lamp' },
      ],
    },
  } as Place
  const one = signs([place], 'bay')[0],
    old = signs([place], 'bay', true)[0]
  expect(one).toMatchObject({ id: old.id, x: old.x, y: old.y, lantern: true, planter: true, tint: '#d95476' })
  expect(old).not.toHaveProperty('lantern')
  expect(signs([{ ...place, archived: true }], 'bay')).toHaveLength(0)
})
