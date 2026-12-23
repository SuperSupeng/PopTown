import { afterEach, expect, it, vi } from 'vitest'
import { TownLife, type Neighbor } from '../src/game/townLife'
import { StreetFrames, type StreetFrame } from '../src/game/street/streetFrame'
import { StreetJourney } from '../src/game/street/streetJourney'
import { mountStreet, type StreetState } from '../src/game/street/streetController'
import { courtyard, districts, type StreetMap } from '../src/game/street/streetMaps'
import { type Player, type StreetPainter } from '../src/game/street/streetActors'
import { distance } from '../src/packs/walk-map'
import type { EyeMode } from '../src/game/street/eye/view'
import type { Hit } from '../src/game/street/eye/visibility'
import { displayAnchor } from '../src/packs/districts'

const rig = vi.hoisted(() => ({ loadScene: vi.fn() }))
vi.mock('../src/game/street/eye/scene', () => ({ loadScene: rig.loadScene }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  rig.loadScene.mockReset()
})

async function start(map: StreetMap = districts.bay) {
  let tick: FrameRequestCallback = () => {}
  let current: StreetFrame | undefined, hit: Hit | undefined
  const samples: Player[] = [],
    modes: EyeMode[] = []
  const life = new TownLife()
  const update = vi.spyOn(life, 'update')
  const enter = vi.fn()
  const state = {
    life: map.area ? life : undefined,
    paused: false,
    timeOfDay: 'day',
    enter,
    setTime: vi.fn(),
  } as unknown as StreetState
  const keyTarget = Object.assign(new EventTarget(), {
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: true }),
  })
  const key = (code: string, kind = 'keydown') =>
    keyTarget.dispatchEvent(Object.assign(new Event(kind), { code }))
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 1280,
    clientHeight: 720,
    style: {},
    focus() {},
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    getContext: () => ({ setTransform() {}, save() {}, restore() {}, fillRect() {} }),
  })
  function tap(target: Hit) {
    hit = target
    for (const kind of ['pointerdown', 'pointerup'])
      canvas.dispatchEvent(
        Object.assign(new Event(kind), {
          button: 0,
          isPrimary: true,
          pointerId: 3,
          clientX: 520,
          clientY: 333,
        }),
      )
  }
  vi.stubGlobal('window', keyTarget)
  vi.stubGlobal('document', { querySelector: () => null })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    tick = fn
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    tick = () => {}
  })
  const paint: StreetPainter = (_ctx, _me, p, _t, _phase, _target, _life, frame) => {
    samples.push({ ...p })
    current = frame
  }
  const draw = vi.fn((...args: unknown[]) => {
    current = args[7] as StreetFrame
    samples.push({ ...current.player })
  })
  rig.loadScene.mockResolvedValue({ draw, pick: () => hit })
  const controller = mountStreet(
    { ...map, load: async () => paint },
    canvas as unknown as HTMLCanvasElement,
    { style: { setProperty() {} } } as unknown as HTMLElement,
    () => state,
    () => {},
    () => {},
    map.area ? { enabled: false, notify: (mode) => modes.push(mode) } : undefined,
  )
  await Promise.resolve()
  let now = performance.now()
  function frames(n: number) {
    for (let i = 0; i < n; i++) tick((now += 20))
  }
  return {
    controller,
    frames,
    key,
    tap,
    enter,
    state,
    life,
    samples,
    modes,
    update,
    draw,
    current: () => current!,
  }
}

it('retains the same trip and simulation over 20 camera changes, arriving exactly once', async () => {
  const r = await start()
  const arrived = vi.fn()
  try {
    r.controller.visit('coffee', arrived)
    r.frames(4)
    for (let i = 0; i < 20; i++) {
      const p = { ...r.current().player }
      const n = r.current().sequence
      r.key('KeyV')
      if (!i) await vi.waitFor(() => expect(r.modes.at(-1)).toBe('eye'))
      expect(r.current().player).toEqual(p)
      if (!i) r.key('ArrowRight')
      r.frames(5)
      if (!i) r.key('ArrowRight', 'keyup')
      expect(r.current().sequence).toBe(n + 5)
      expect(r.current().player.gaitDistance! - p.gaitDistance!).toBeCloseTo(districts.bay.speed * 0.1, 5)
    }
    r.frames(300)
    expect(r.draw).toHaveBeenCalledTimes(50)
    expect(r.update).toHaveBeenCalledTimes(r.samples.length)
    expect(rig.loadScene).toHaveBeenCalledOnce()
    expect(arrived).toHaveBeenCalledOnce()
    expect(r.enter).not.toHaveBeenCalled()
    expect(distance(r.current().player, districts.bay.stops.coffee)).toBe(0)
    expect(r.current().player.gaitDistance).toBe(0)
  } finally {
    r.controller.destroy()
  }
})

it('cancels stale callbacks on manual takeover, replacement, and disposal', async () => {
  const r = await start()
  const stale = vi.fn()
  r.controller.visit('vinyl', stale)
  r.frames(9)
  r.key('KeyA')
  r.frames(3)
  r.key('KeyA', 'keyup')
  r.frames(320)
  r.controller.visit('coffee', stale)
  r.frames(10)
  r.controller.visit('fountain')
  r.frames(140)
  expect(r.enter.mock.calls).toEqual([['fountain']])
  r.controller.visit('hall', stale)
  r.controller.destroy()
  const n = r.samples.length
  r.frames(140)
  expect(r.samples).toHaveLength(n)
  expect(stale).not.toHaveBeenCalled()
})

it('accepts map selections while the menu closes and advances only a guided trip under a panel', async () => {
  const r = await start()
  try {
    r.state.paused = true
    r.controller.select({ x: 170, y: 300 })
    r.frames(20)
    expect(distance(r.current().player, districts.bay.arrival)).toBe(0)
    r.state.paused = false
    r.frames(360)
    expect(r.enter.mock.calls).toEqual([['coffee']])
    r.state.paused = true
    const stamp = vi.fn()
    r.controller.visit('vinyl', stamp, true)
    r.frames(250)
    expect(stamp).toHaveBeenCalledOnce()
    expect(distance(r.current().player, districts.bay.stops.vinyl)).toBe(0)
  } finally {
    r.controller.destroy()
  }
})

it('rejects a withdrawn artwork in both views and routes the current artwork to the same window', async () => {
  const r = await start()
  try {
    const opened = vi.fn()
    window.addEventListener('town:piece', (event) => opened((event as CustomEvent).detail))
    const artwork = { key: 'vinyl' as const, id: 'a', kind: 'melody', ...displayAnchor('vinyl', 'melody') }
    const next = { ...artwork, id: 'b' }
    r.life.displays = [artwork]
    r.frames(1)
    r.life.displays = [next]
    r.controller.select(artwork)
    expect(opened).not.toHaveBeenCalled()
    r.frames(1)
    r.controller.select(next)
    r.key('KeyV')
    await vi.waitFor(() => expect(r.modes.at(-1)).toBe('eye'))
    r.frames(1)
    r.tap({ display: artwork })
    r.tap({ display: next })
    expect(opened.mock.calls).toEqual([['b'], ['b']])
    r.tap({ stop: 'vinyl' })
    r.frames(300)
    expect(r.enter.mock.calls).toEqual([['vinyl']])
  } finally {
    r.controller.destroy()
  }
})

it('discards network samples and pet offsets after disconnect even if a visitor rejoins under the same id', () => {
  const life = new TownLife(),
    simulation = new StreetFrames('bay', districts.bay.paths)
  const self: Player = { x: 624, y: 644, facing: 'up', step: 0 }
  const other = {
    id: 'friend',
    name: 'friend',
    x: 830,
    y: 674,
    area: 'bay',
    facing: 'left',
    step: 0,
    pet: ['#fff'],
  } as Neighbor
  const at = (now: number) => simulation.advance(life, self, now, 0.02, 'day', false, false)
  life.neighbors = [other]
  expect(at(0).pets.has(other.id)).toBe(true)
  other.x += 18
  at(85)
  expect(at(140).peers[0].x).toBeLessThan(848)
  life.neighbors = []
  expect(at(150).pets.size).toBe(0)
  life.neighbors = [other]
  expect(at(160).peers[0].x).toBe(848)
})

it('rejects an unreachable shop and uses displacement after collision for footsteps', () => {
  const player: Player = { x: 0, y: 0, facing: 'right', step: 0 }
  const trip = new StreetJourney(player, { canWalk: (x) => x <= 2, route: () => [{ x: 2, y: 0 }] })
  expect(trip.begin({ x: 8, y: 0 }, { stop: 'coffee', guided: false })).toBe(false)
  expect(trip.advance(20, { x: 1, y: 0 }, false).walked).toBe(2)
  expect(player.gaitDistance).toBe(2)
  expect(trip.advance(20, { x: 1, y: 0 }, false).walked).toBe(0)
  expect(player.gaitDistance).toBe(0)
})

it('keeps the west courtyard independent of the district runtime', async () => {
  const r = await start(courtyard)
  try {
    r.controller.visit('coffee')
    r.frames(500)
    expect(r.enter.mock.calls).toEqual([['coffee']])
    expect(r.update).not.toHaveBeenCalled()
    expect(rig.loadScene).not.toHaveBeenCalled()
  } finally {
    r.controller.destroy()
  }
})

it.each(Object.values(districts))(
  'completes each exit just once from $area, even if a frame is late',
  async (map) => {
    for (const [key, stop] of Object.entries(map.stops)) {
      if (!stop.to) continue
      const r = await start(map)
      try {
        r.controller.visit(key)
        r.frames(560)
        expect(r.enter.mock.calls).toEqual([[key]])
        expect(distance(r.current().player, stop)).toBe(0)
      } finally {
        r.controller.destroy()
      }
    }
  },
)

it('keeps walking after a failed view load and retries without a second visit', async () => {
  const r = await start()
  try {
    rig.loadScene.mockRejectedValueOnce(new Error('offline'))
    r.controller.visit('coffee')
    r.key('KeyV')
    await vi.waitFor(() => expect(r.modes.at(-1)).toBe('error'))
    r.frames(60)
    expect(r.current().player.gaitDistance).toBeGreaterThan(150)
    r.key('KeyV')
    await vi.waitFor(() => expect(r.modes.at(-1)).toBe('eye'))
    r.frames(280)
    expect(r.enter.mock.calls).toEqual([['coffee']])
  } finally {
    r.controller.destroy()
  }
})

it('keeps the previous district’s signs out of the first frame after crossing', () => {
  const life = new TownLife()
  const sim = new StreetFrames('commons', districts.commons.paths)
  life.displays = [{ ...displayAnchor('coffee', 'shelf'), key: 'coffee', kind: 'shelf', id: 'old' }]
  const frame = sim.advance(
    life,
    { ...districts.commons.arrival, step: 0, facing: 'up' },
    0,
    0,
    'day',
    false,
    false,
  )
  expect(frame.displays).toHaveLength(0)
})

it('preserves tap targets in front of a shop and excludes actors behind solid scenery', async () => {
  const { covered } = await import('../src/game/street/townLayers')
  const local = districts.bay.arrival
  expect(covered('bay', { x: 1200, y: 375 }, { x: 1200, y: 350 }, local)).toBe(false)
  expect(covered('bay', { x: 270, y: 475 }, { x: 270, y: 449 }, local)).toBe(true)
  expect(covered('bay', { x: 832, y: 765 }, { x: 832, y: 750 }, local)).toBe(false)
  expect(covered('bay', { x: 305, y: 120 }, { x: 305, y: 114 }, local)).toBe(false)
})

it('falls back to packed art per area and reuses a single high-detail request', async () => {
  const { nearShops } = await import('../src/game/street/eye/nearShops')
  const seen: string[] = []
  vi.stubGlobal(
    'Image',
    class {
      complete = true
      naturalWidth = 800
      set src(value: string) {
        seen.push(value)
      }
    },
  )
  vi.stubGlobal('location', { search: '?lite=bay&lite=valley' })
  expect(nearShops('bay')('coffee')).toBeUndefined()
  expect(nearShops('valley')('gym')).toBeUndefined()
  const commons = nearShops('commons')
  expect(commons('office')).toBe(commons('office'))
  expect(commons('coffee')).toBeUndefined()
  expect(seen).toEqual(['/assets/town/near-office.webp'])
})
