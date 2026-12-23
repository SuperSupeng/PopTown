import { footfall, steps } from '../src/game/street/walkCycle'
import { StreetCrowd } from '../src/game/street/streetCrowd'
import { afterEach, expect, it, vi } from 'vitest'
import { mountStreet, type StreetState } from '../src/game/street/streetController'
import { districts } from '../src/game/street/streetMaps'
import { TownLife, type Neighbor } from '../src/game/townLife'
import { paths } from '../src/packs/districts'
import { distance } from '../src/packs/walk-map'

afterEach(() => vi.unstubAllGlobals())

it.each([60, 75, 90, 120, 144])(
  'renders each walking frame at %i Hz and travels at the same speed',
  async (hz) => {
    let tick: FrameRequestCallback = () => {}
    const windowMock = Object.assign(new EventTarget(), {
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
    })
    vi.stubGlobal('window', windowMock)
    vi.stubGlobal('document', { querySelector: () => null })
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
      tick = f
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const canvas = Object.assign(new EventTarget(), {
      clientWidth: 390,
      clientHeight: 844,
      getContext: () => ({ setTransform() {} }),
    })
    const frames: number[] = []
    const map = {
      ...districts.commons,
      arrival: { x: 600, y: 480 },
      load: async () => (_ctx: unknown, _me: unknown, p: { x: number }) => {
        frames.push(p.x)
      },
    }
    const scene = mountStreet(
      map,
      canvas as unknown as HTMLCanvasElement,
      { style: {} } as HTMLElement,
      () => ({ paused: false }) as StreetState,
      () => {},
      () => {},
    )
    try {
      await Promise.resolve()
      const start = performance.now() + 30
      tick(start)
      frames.length = 0
      windowMock.dispatchEvent(Object.assign(new Event('keydown'), { code: 'ArrowRight' }))
      for (let i = 1; i <= hz; i++) tick(start + (1000 * i) / hz)
      expect(frames.length).toBe(hz)
      expect(frames.at(-1)).toBeCloseTo(600 + map.speed, 4)
      for (let i = 1; i < frames.length; i++) expect(frames[i] - frames[i - 1]).toBeCloseTo(map.speed / hz, 5)
    } finally {
      scene.destroy()
    }
  },
)

it('opens a quieter bay and leaves room around the other districts’ destinations', () => {
  const life = new TownLife()
  expect(life.residents.filter((p) => p.area === 'bay').length).toBeLessThanOrEqual(14)
  for (const p of life.residents) {
    expect(paths[p.area].canWalk(p.x, p.y)).toBe(true)
    for (const q of life.residents)
      if (p.id < q.id && p.area === q.area) {
        expect(distance(p, q), p.name + ' and ' + q.name).toBeGreaterThan(36)
      }
  }
})

const visitor = (id: string, x = 830, y = 674) =>
  ({ id, name: id, x, y, step: 0, facing: 'right', area: 'bay' }) as Neighbor
const me = visitor('local', 624, 644)
it('renders intermediate positions between network samples and discards departed tracks', () => {
  const crowd = new StreetCrowd(paths.bay)
  const a = visitor('friend')
  const at = (now: number) => crowd.frame([a], me, now)[0]
  expect(at(0).x).toBe(830)
  a.x += 18
  expect(at(85).x).toBe(830)
  const half = at(140)
  expect(half.x).toBeGreaterThan(830)
  expect(half.x).toBeLessThan(848)
  expect(a.x).toBe(848)
  expect(at(200).x).toBe(848)
  a.x = 102
  a.y = 367
  expect(at(208).x).toBe(102)
  crowd.frame([], me, 220)
  a.x += 24
  expect(at(230).x).toBe(126)
})
it('keeps a full room on the plaza, never moves the local player or shifts by list index', () => {
  const crowd = new StreetCrowd(paths.bay)
  const people = Array.from({ length: 31 }, (_, i) => visitor('guest' + i))
  const player = visitor('local')
  const first = crowd.frame(people, player, 0)
  expect(first.length).toBeGreaterThan(1)
  expect(first.reduce((n, p) => n + 1 + p.grouped, 0)).toBe(31)
  expect(crowd.frame(people.slice().reverse(), player, 16)).toEqual(first)
  for (const p of first) {
    expect(paths.bay.canWalk(p.x, p.y)).toBe(true)
    expect(distance(p, player)).toBeLessThanOrEqual(108)
    expect(distance(p, player)).toBeGreaterThan(34)
    for (const q of first) if (p !== q) expect(distance(p, q)).toBeGreaterThan(34)
  }
  expect(people.every((p) => p.x === 830 && p.y === 674)).toBe(true)
})

it('eases aside on approach without snapping at the old 29-pixel boundary', () => {
  const crowd = new StreetCrowd(paths.bay)
  const guest = visitor('visiting')
  const start = crowd.frame([guest], visitor('self', 785), 0)[0]
  const near = crowd.frame([guest], visitor('self', 802), 16)[0]
  expect(distance(start, near)).toBeGreaterThan(0)
  expect(distance(start, near)).toBeLessThan(12)
  expect(guest.x).toBe(830)
})

it('keeps most doorsteps and paths open over a full routine', () => {
  const life = new TownLife()
  let count = 0
  let touching = 0
  for (let i = 0; i < 1800; i++) {
    life.update(0.2, i < 900 ? 'day' : i < 1350 ? 'sunset' : 'night')
    const standing = life.residents.filter((p) => !p.route.length)
    count += life.residents.filter((p) => p.area === 'bay').length
    for (const p of standing)
      for (const q of standing) {
        if (p.id < q.id && p.area === q.area && Math.abs(p.x - q.x) < 33 && Math.abs(p.y - q.y) < 45)
          touching++
      }
  }
  expect(count / 1800).toBeLessThan(16)
  expect(touching / 1800).toBeLessThan(0.15)
})

it('keeps a scout walking through its neutral frame instead of dodging on every fourth step', () => {
  const crowd = new StreetCrowd(paths.bay)
  const scout = visitor('scout', 790)
  scout.actor = {} as NonNullable<Neighbor['actor']>
  const player = visitor('local')
  crowd.frame([scout], player, 0)
  scout.x = 793
  expect(crowd.frame([scout], player, 16)[0].x).toBe(scout.x)
})

it('uses rendered displacement even when the sender is strafing or a packet repeats a pose', () => {
  const crowd = new StreetCrowd(paths.bay)
  const friend = visitor('friend')
  friend.facing = 'left'
  const at = (t: number) => crowd.frame([friend], me, t)[0]
  at(0)
  friend.x += 24
  at(85)
  const moving = at(142)
  expect(moving.facing).toBe('right')
  expect(moving.motion!.x).toBeGreaterThan(0)
  expect(moving.step).toBe(1)
  expect(friend.facing).toBe('left')
  expect(friend.step).toBe(0)
  at(180)
  expect(at(196).step).toBe(0)
  expect(at(212).motion).toBeUndefined()
})

it('plants alternate feet while passing through both contact and swing phases', () => {
  const right = footfall(0, false)
  expect(right.rise).toBe(0)
  expect(footfall(6, false).reach).toBeCloseTo(right.reach - 6)
  expect(footfall(6, true).rise).toBeGreaterThan(2)
  expect(footfall(19, true)).toEqual(right)
  expect(footfall(28.5, false).rise).toBeGreaterThan(4)
  expect(footfall(28.5, true).rise).toBe(0)
  expect(footfall(38, false)).toEqual(right)
  expect([0, 14, 28, 42, 56].map((d) => steps(d).step)).toEqual([0, 1, 2, 3, 0])
})

it('faces front, back and both sides on the road and resets the gait for a new walk', () => {
  const life = new TownLife()
  const p = life.residents[0]
  Object.assign(p, { x: 820, y: 609, area: 'bay', goal: 'fountain', stride: 0 })
  for (const [x, y, facing] of [
    [0, -10, 'up'],
    [0, 10, 'down'],
    [-10, 0, 'left'],
    [10, 0, 'right'],
  ] as const) {
    p.route = [{ x: p.x + x, y: p.y + y }]
    life.update(0.06, 'day')
    expect(p.facing).toBe(facing)
    expect(p.stride).toBeGreaterThan(0)
    expect(p.motion!.x * x + p.motion!.y * y).toBeGreaterThan(0)
    life.update(0.18, 'day')
    expect(p.route).toHaveLength(0)
    expect(p.motion).toBeUndefined()
  }
  expect(life.send(p, 'coffee')).toBe(true)
  expect(p.stride).toBe(0)
})
