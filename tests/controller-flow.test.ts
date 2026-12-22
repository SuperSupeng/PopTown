import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'
import { initialRound, advance, interruptRound } from '../src/game/motion/motionRound'

it('keeps the completed low stamp through an input pause and accepts the requested rise', () => {
  const round = initialRound('pushup', 'tide', ['1', '2', '3', '4'])
  const move = (v: number) => {
    for (let i = 0; i < 60; i++) advance(round, v, 1 / 60)
  }
  round.frame.paused = false
  move(1)
  for (const count of [1, 3]) {
    move(0)
    expect(round.frame.score).toBe(count)
    round.frame.paused = true
    interruptRound(round)
    move(1)
    expect(round.frame.score).toBe(count)
    round.frame.paused = false
    move(1)
    expect(round.frame.score).toBe(count + 1)
  }
})

it('discards an incomplete squat after a signal loss', () => {
  const round = initialRound('squat', 'tide', ['1', '2', '3', '4'])
  round.frame.paused = false
  advance(round, 1, 0.05)
  advance(round, 0, 0.05)
  interruptRound(round)
  for (let i = 0; i < 60; i++) advance(round, 1, 1 / 60)
  expect(round.frame.score).toBe(0)
})

const html = readFileSync('public/controller/build.html', 'utf8')
function returnLink(search: string) {
  const game = {
    href: new URL(html.match(/id="game"[^>]+href="([^"]+)"/)![1].replaceAll('&amp;', '&'), 'https://test.invalid')
      .href,
    replaceWith: vi.fn(),
  }
  runInNewContext(html.split('<script>')[1].split('</script>')[0], {
    URL,
    URLSearchParams,
    location: { protocol: 'https:', search },
    document: {
      querySelector: vi.fn(),
      querySelectorAll: () => [],
      createElement: () => ({}),
      getElementById: (id: string) => (id === 'game' ? game : { addEventListener: vi.fn() }),
    },
  })
  return game.replaceWith.mock.calls.length ? null : new URL(game.href).searchParams
}

it('opens the hardware game in the original room and never substitutes an invalid room', () => {
  const params = returnLink('?space=my-Team_25')
  expect(params?.get('space')).toBe('my-Team_25')
  expect(params?.get('maker')).toBe('1')
  expect(returnLink('')?.get('space')).toBe('town')
  expect(returnLink('?space=')).toBeNull()
  expect(returnLink('?space=a&space=b')).toBeNull()
})
