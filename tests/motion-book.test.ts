import { expect, it } from 'vitest'
import { almanac, lessons, mergePages, type Theme } from '../src/game/motion/MotionBook'
import { scoreFor } from '../src/game/trails/trailScore'

it('keeps four short, playable knowledge cards per collection', () => {
  expect(Object.keys(lessons).sort()).toEqual(['music', 'nature', 'tide'])
  for (const cards of Object.values(lessons)) {
    expect(cards).toHaveLength(4)
    expect(new Set(cards.map((c) => c.label)).size).toBe(4)
    for (const c of cards) {
      expect(c.label).toMatch(/^[\u4e00-\u9fff]{1,2}$/)
      expect(c.clue).toContain('？')
      expect(new Set(c.choices).size).toBe(3)
      expect(c.choices.filter((choice) => choice === c.answer)).toHaveLength(1)
      expect(c.why.length).toBeGreaterThan(10)
    }
  }
})
it('merges only valid card indices from gesture and reading sessions', () => {
  expect(mergePages([3, 1, 1, 99], null, ['0', '2', 0, 1.5, false, {}, -1], { page: 2 })).toEqual([0, 1, 3])
  expect(almanac('nature', 'zh', [0, 2, 3, 3])).toBeUndefined()
})
it('binds only complete books into a public-safe score with no input metadata', () => {
  for (const theme of Object.keys(lessons) as Theme[])
    for (const lang of ['zh', 'en'] as const) {
      const piece = almanac(theme, lang, [3, 1, 2, 0, 2, 8])!
      expect(piece.title.length).toBeLessThanOrEqual(36)
      expect(piece.text.length).toBeLessThanOrEqual(260)
      expect(piece.text.split('\n')).toHaveLength(4)
      expect(piece.data).toEqual({ kind: 'almanac', theme, found: [0, 1, 2, 3], notes: expect.any(Array) })
      expect(piece.data.notes).toHaveLength(16)
      expect(scoreFor('vinyl', piece.data).notes).toEqual(piece.data.notes)
    }
})
