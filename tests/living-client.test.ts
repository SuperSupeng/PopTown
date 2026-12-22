import { describe, expect, it } from 'vitest'
import { sketch } from '../shared/blueprint.mjs'
import {
  encodeBlueprint,
  decodeBlueprint,
  signs,
  materialFor,
  formatSchedule,
  choosePlace,
} from '../src/game/living/worldClient'
describe('portable places', () => {
  const rule = sketch('「一起画」在海边画一幅接力画')
  const place = {
    id: '1',
    mine: false,
    created: 1,
    archived: false,
    rule,
    open: true,
    requests: 0,
    count: 1,
    requested: false,
    following: false,
  }
  it('brings only rules, never a receipt or source room, and rejects unsupported actions', () => {
    const encoded = encodeBlueprint({ ...rule, ...{ owner: 'abc', activity: 'should not travel' } })
    expect(decodeBlueprint(encoded)).toEqual(rule)
    expect(decodeBlueprint(encodeURIComponent(JSON.stringify({ ...rule, game: 'eval' })))).toBeUndefined()
    expect(decodeBlueprint('bad-data')).toBeUndefined()
    expect(formatSchedule(place, 'zh')).toContain('营业')
  })
  it('maps an active shop to one clickable street sign and picks a real find only', () => {
    expect(signs([place, { ...place, id: '2' }], 'bay')).toHaveLength(1)
    expect(signs([place], 'commons')).toHaveLength(0)
    expect(choosePlace([place], '一起')?.id).toBe('1')
    expect(choosePlace([place], '找不到的店')).toBeUndefined()
    expect(choosePlace([{ ...place, mine: true }], '一起')).toBeUndefined()
  })
  it('exports drawings as genuine 12 × 12 bead work and tunes for the real stage', () => {
    const dot = materialFor('pixel', Array(64).fill(4))
    expect(dot?.data.grid).toHaveLength(144)
    expect(materialFor('tune', Array(16).fill(2))?.to).toBe('stage')
    expect(materialFor('text', null)).toBeUndefined()
  })
})
it('keeps every source row aligned when an 8×8 drawing becomes a 12×12 bead chart', () => {
  const grid = materialFor(
    'pixel',
    Array.from({ length: 64 }, (_, i) => (Math.floor(i / 8) % 2) + 1),
  )?.data.grid
  expect(grid?.slice(0, 24)).toEqual(Array(24).fill('#473052'))
  expect(grid?.slice(24, 36)).toEqual(Array(12).fill('#e76548'))
})
