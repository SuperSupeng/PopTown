import { describe, expect, it } from 'vitest'
import { humNote, scoreFor, silent } from '../src/game/trails/trailScore'

describe('town music', () => {
  it('preserves melody, beat and harmony across locations without sharing mutable arrays', () => {
    const record = scoreFor('vinyl')
    const show = scoreFor('stage', record)
    show.beat[0] = 3
    const camp = scoreFor('camp', show)
    expect(camp.notes).toEqual(record.notes)
    expect(camp.beat).toEqual(show.beat)
    expect(record.beat).toEqual(silent())
    expect(camp.tone).toBe('camp')
    expect(camp.bpm).toBe(record.bpm)
  })
  it('bounds incoming notes and pads short inputs with rests', () => {
    const score = scoreFor('camp', { kind: 'melody', notes: [8, 9, '2', 0.5, -1], beat: [3, 4], bpm: 500 })
    expect(score.notes).toEqual([8, ...silent().slice(1)])
    expect(score.beat).toEqual([3, ...silent().slice(1)])
    expect(score.bpm).toBe(136)
  })
  it('makes repeatable motifs from non-musical gifts', () => {
    const gift = { kind: 'flower', color: 'orange' }
    expect(scoreFor('stage', gift).notes).toEqual(scoreFor('camp', gift).notes)
    expect(scoreFor('stage', gift).notes).not.toEqual(silent())
  })
  it('recognizes sustained notes across voices and rejects silence', () => {
    for (const rate of [44100, 48000]) {
      for (const [frequency, expected] of [
        [220, 6],
        [440, 6],
        [261.63, 1],
        [329.63, 3],
        [392, 5],
        [0, 0],
      ]) {
        const wave = Float32Array.from(
          { length: 2048 },
          (_, i) => 0.1 * Math.sin((2 * Math.PI * frequency * i) / rate),
        )
        expect(humNote(wave, rate)).toBe(expected)
      }
    }
  })
})
