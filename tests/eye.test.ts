import { viewpoint, type EyeMode } from '../src/game/street/eye/view'
import { describe, it, expect, vi } from 'vitest'
import {
  billboard,
  direction,
  heading,
  strideVector,
  lens,
  project,
  relativeFacing,
  unproject,
  turnTowards,
  wallSlices,
} from '../src/game/street/eye/projection'
import { districts } from '../src/game/street/streetMaps'
import { scenery } from '../src/game/street/eye/layout'
import { exits } from '../src/packs/districts'

describe('street-level camera', () => {
  it('keeps the original heading on entry and converts controls to world coordinates', () => {
    for (const f of ['up', 'right', 'down', 'left'] as const) expect(direction(heading(f))).toBe(f)
    expect(strideVector(0, -1, heading('up'))).toEqual({ x: 0, y: -1 })
    expect(strideVector(0, -1, heading('right')).x).toBeCloseTo(1)
    expect(strideVector(1, 0, heading('right')).y).toBeCloseTo(1)
    expect(turnTowards(Math.PI - 0.1, -Math.PI + 0.1, 0.5)).toBeCloseTo(Math.PI)
  })
  it('inverts ground taps at any bearing on landscape and portrait screens', () => {
    for (const [w, h] of [
      [1280, 720],
      [2560, 1080],
      [390, 844],
      [720, 720],
    ])
      for (const yaw of [0, 0.33, Math.PI, -1.9]) {
        const p = { x: 830, y: 766 },
          v = lens(p, yaw, 0.06, w, h)
        const delta = strideVector(20, -160, yaw)
        const point = { x: p.x + delta.x, y: p.y + delta.y }
        const at = project(v, point)!
        const back = unproject(v, at)!
        expect(back.x).toBeCloseTo(point.x)
        expect(back.y).toBeCloseTo(point.y)
        expect(project(v, { x: p.x - delta.x, y: p.y - delta.y })).toBeUndefined()
        expect(unproject(v, { x: 0, y: 1 })).toBeUndefined()
      }
  })
  it.each([
    [1280, 720],
    [1440, 900],
    [2560, 1080],
    [844, 390],
    [390, 844],
  ])('limits horizontal stretch at the edge without enlarging the doorway on %d by %d', (w, h) => {
    const origin = { x: 0, y: 0 }
    const front = lens(origin, 0, 0, w, h)
    expect(2 * Math.atan(w / (2 * front.f))).toBeLessThanOrEqual(Math.PI / 2)
    expect(project(front, { x: 0, y: -82 })!.scale * 148).toBeLessThan(1.15 * h)
    // Turn in place until a square sign near the middle of a wall is
    // almost at the edge. Measure its aspect ratio in actual pixels.
    const v = lens(origin, w < h ? 0.6 : Math.PI / 4, 0, w, h)
    const a = project(v, { x: -4, y: -82 }, 43)!
    const b = project(v, { x: 4, y: -82 }, 43)!
    expect(a.x).toBeGreaterThan(0)
    const aspect = (b.x - a.x) / (4 * (a.scale + b.scale))
    expect(Math.abs(aspect - 1)).toBeLessThan(0.2)
  })
  it('keeps a stationary walker the same size and facing as the lens pans', () => {
    const p = { x: 10, y: -165 }
    const origin = { x: 10, y: 20 }
    const front = lens(origin, 0, 0, 1280, 720)
    const size = project(front, p)!.scale
    for (const yaw of [-0.84, -0.4, 0, 0.52, 0.84]) {
      const v = lens(origin, yaw, 0, front.width, front.height)
      const walker = billboard(v, p)!
      expect(walker.x).toBeGreaterThan(0)
      expect(walker.x).toBeLessThan(front.width)
      expect(walker.scale).toBeCloseTo(size)
      expect(walker.y).toBeCloseTo(project(v, p)!.y)
      expect(relativeFacing(v, p, 'right')).toBe('right')
    }
    expect(billboard(front, { x: 10, y: 25 })).toBeUndefined()
  })
  it('keeps wall texture coordinates and floor contacts aligned while panning', () => {
    const a = { x: -110, y: -82 },
      b = { x: 110, y: -82 }
    for (const yaw of [0, 0.24, -0.65, 1.1]) {
      const v = lens({ x: 0, y: 0 }, yaw, 0, 1440, 900)
      const strips = wallSlices(v, a, b)
      expect(strips.length).toBeGreaterThan(0)
      for (const strip of strips) {
        for (const [u, px] of [
          [strip.start, strip.left],
          [strip.end, strip.right],
        ]) {
          const p = project(v, { x: a.x + (b.x - a.x) * u, y: a.y })!
          expect(Math.abs(p.x - px)).toBeLessThanOrEqual(0.501)
          const ground = unproject(v, p)!
          expect(ground.y).toBeCloseTo(a.y)
        }
      }
    }
  })
  it('clips solid walls at the walker and the open gate at the optical centre', () => {
    const v = lens({ x: 0, y: 0 }, 0, 0, 2520, 1080)
    const a = { x: -85, y: 8 },
      b = { x: 85, y: 8 }
    expect(wallSlices(v, a, b)).toHaveLength(0)
    const posts = wallSlices(v, a, b, 137, false, true)
    expect(posts.length).toBeGreaterThan(0)
    for (const strip of posts) {
      expect(strip.depth + v.setback).toBeGreaterThanOrEqual(5)
      expect(strip.start).toBeLessThan(strip.end)
    }
    expect(wallSlices(v, { ...a, y: 100 }, { ...b, y: 100 }, 137, false, true)).toHaveLength(0)
  })
  it('clips face strips at the near plane and at screen edges', () => {
    const v = lens({ x: 0, y: 0 }, 0, 0, 900, 650)
    const strips = wallSlices(v, { x: -15, y: 15 }, { x: 75, y: -190 })
    expect(strips.length).toBeGreaterThan(1)
    for (const s of strips) {
      expect(Number.isInteger(s.left) && Number.isInteger(s.right)).toBe(true)
      expect(s.left).toBeGreaterThanOrEqual(0)
      expect(s.right).toBeLessThanOrEqual(v.width)
      expect(s.depth).toBeGreaterThan(0)
      expect(s.end).toBeGreaterThan(s.start)
    }
  })
  it('keeps a passing walker facing the direction of travel on both sides of the street', () => {
    const p = { x: 0, y: 0 }
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.63]) {
      const offset = strideVector(0, 200, angle)
      const v = lens(offset, angle, 0, 1280, 720)
      for (const [x, y, face] of [
        [1, 0, 'right'],
        [-1, 0, 'left'],
        [0, 1, 'down'],
        [0, -1, 'up'],
      ] as const)
        expect(relativeFacing(v, p, 'up', strideVector(x, y, angle))).toBe(face)
    }
    const v = lens({ x: 0, y: -200 }, Math.PI, 0, 1280, 720)
    expect(relativeFacing(v, p, 'right', { x: 1, y: 0 })).toBe('left')
  })
  it('has an interaction for every place and district crossing', () => {
    for (const zone of Object.keys(exits) as (keyof typeof exits)[]) {
      const visible = new Set(scenery(zone).map((s) => s.stop))
      for (const key of Object.keys(districts[zone].stops))
        expect(visible.has(key), zone + '/' + key).toBe(true)
    }
  })
})

it('drops a transition frame when the phone rotates during entry', async () => {
  vi.doMock('../src/game/street/eye/scene', () => ({ loadScene: () => ({}) }))
  const snapshot = vi.fn()
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ drawImage: snapshot }) }) })
  const canvas = { width: 390, height: 844, style: {} } as HTMLCanvasElement
  const eye = viewpoint(
    'bay',
    { x: 830, y: 766, facing: 'up', step: 0 },
    canvas,
    { style: { setProperty() {} } } as unknown as HTMLElement,
    { enabled: false, notify() {} },
    { matches: false } as MediaQueryList,
  )
  try {
    eye.toggle()
    await vi.waitFor(() => expect(eye.active).toBe(true))
    expect(snapshot).toHaveBeenCalledOnce()
    canvas.width = 844
    canvas.height = 390
    const drawImage = vi.fn()
    eye.blend({ drawImage } as unknown as CanvasRenderingContext2D, 0.02)
    expect(drawImage).not.toHaveBeenCalled()
    expect(eye.view()).toEqual(lens({ x: 830, y: 766 }, 0, 0, 844, 390))
  } finally {
    eye.dispose()
    vi.unstubAllGlobals()
    vi.doUnmock('../src/game/street/eye/scene')
  }
})

it('ignores a late scene after a cancelled entry and leaves a failed load retryable', async () => {
  const states: EyeMode[] = []
  const request = vi.fn()
  vi.doMock('../src/game/street/eye/scene', () => ({ loadScene: request }))
  try {
    const player = { x: 830, y: 766, facing: 'up' as const, step: 0 }
    const pref = { enabled: false, notify: (m: EyeMode) => states.push(m) }
    const eye = viewpoint(
      'bay',
      player,
      { style: {} } as HTMLCanvasElement,
      { style: { setProperty() {} } } as unknown as HTMLElement,
      pref,
      { matches: true } as MediaQueryList,
    )
    let complete!: () => void
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = () => resolve({})
        }),
    )
    eye.toggle()
    await vi.waitFor(() => expect(request).toHaveBeenCalledOnce())
    eye.toggle()
    complete()
    await Promise.resolve()
    expect(eye.active).toBe(false)
    expect(states).toEqual(['loading', 'map'])
    eye.toggle()
    await vi.waitFor(() => expect(eye.active).toBe(true))
    eye.leave()
    eye.dispose()
    request.mockRejectedValueOnce(Error('network')).mockResolvedValueOnce({})
    const next = viewpoint('valley', player, { style: {} } as HTMLCanvasElement, {} as HTMLElement, pref, {
      matches: true,
    } as MediaQueryList)
    next.toggle()
    await vi.waitFor(() => expect(states.at(-1)).toBe('error'))
    expect(pref.enabled).toBe(false)
    next.toggle()
    await vi.waitFor(() => expect(next.active).toBe(true))
    expect([player.x, player.y]).toEqual([830, 766])
    next.dispose()
  } finally {
    vi.doUnmock('../src/game/street/eye/scene')
  }
})
