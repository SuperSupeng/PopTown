import { describe, expect, it } from 'vitest'
import { cinderShelf, makeCinder, makeFortune } from '../src/game/trails/TrailCinder'
import type { Item } from '../src/game/trails/trailMap'
import { scoreFor } from '../src/game/trails/trailScore'

describe('fountain puffs', () => {
  it('builds a puff from a fixed message and visual choice only', () => {
    expect(makeCinder('zh', 2)).toEqual({
      action: 'post',
      from: 'fountain',
      to: 'fountain',
      author: '',
      kind: 'cinder',
      title: '墨点小煤球',
      text: '原文已经散去。去许愿喷泉，戳出一张安慰签吧。',
      data: { kind: 'cinder', mood: 2 },
    })
    expect(makeCinder('en', 99).data.mood).toBe(0)
  })
  it('does not count private cards or another identity’s reply as a public reply by me', () => {
    const puff = { id: 'one', kind: 'cinder', mine: false } as Item
    const reply = { id: 'two', kind: 'fortune', mine: true, parentId: puff.id } as Item
    expect(
      cinderShelf([
        puff,
        { ...puff, id: 'mine', mine: true },
        { ...puff, id: 'local', local: true },
        { ...reply, local: true },
        { ...reply, mine: false },
      ]).ready,
    ).toEqual([puff])
    expect(cinderShelf([puff, reply]).ready).toEqual([])
  })
  it('passes only the generated wish, its notes and its public parent reference to the next station', () => {
    const action = makeFortune('zh', { mood: 1, index: 4, parentId: 'puff-id' }, 'vinyl')
    expect(action.parentId).toBe('puff-id')
    expect(action.to).toBe('vinyl')
    expect(action.author).toBe('')
    expect(action.data.notes).toHaveLength(16)
    expect(scoreFor('stage', action.data).notes).toEqual(action.data.notes)
  })
})
