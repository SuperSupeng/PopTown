import { describe, expect, it } from 'vitest'
import { scoreFor } from '../src/game/trails/trailScore'
import { valleyGift, valleyPattern } from '../src/game/trails/TrailWellness'

describe('valley music relay', () => {
  it('turns steps into drums, petals into harmony and retains the upstream melody', () => {
    const base = scoreFor('vinyl')
    const steps = valleyPattern('gym', base)
    steps[0] = 2
    const stage = scoreFor('stage', valleyGift('gym', base, steps))
    expect(stage.beat).toEqual(steps)
    const petals = valleyPattern('zen', stage)
    petals[3] = 4
    const pond = scoreFor('camp', valleyGift('zen', stage, petals))
    expect(pond.harmony[3]).toBe(6)
    expect(pond.beat).toEqual(steps)
    expect(pond.notes).toEqual(base.notes)
  })
  it('keeps yoga pose groups valid even when upstream values are malformed', () => {
    const base = scoreFor('camp')
    const poses = valleyPattern('yoga', base, { origin: 'yoga', pattern: [-1, 0, 3, 1, 4, 6] })
    expect(poses).toHaveLength(16)
    expect(poses.every((n, i) => n >= 1 && n <= 4 && n === poses[i - (i % 4)])).toBe(true)
    expect(poses[7]).toBe(4)
    expect(valleyPattern('yoga', base, valleyGift('yoga', base, poses))).toEqual(poses)
  })
})
