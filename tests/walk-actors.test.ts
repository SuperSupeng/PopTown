import { afterEach, expect, it, vi } from 'vitest'
import { TownLife } from '../src/game/townLife'
import { actor, type Context } from '../src/game/street/streetActors'
import { residentFeet, walkingResident } from '../src/game/street/residentWalk'
import { footfall, playerStep, residentScale, residentStep, steps } from '../src/game/street/walkCycle'
import { drawWalkFrame } from '../src/game/street/walkFrames'

const sheet = { src: 'residents' } as HTMLImageElement
const north = { src: 'walk-north' } as HTMLImageElement

function capture(zoom = 4) {
  const images: unknown[][] = []
  const ctx = new Proxy(
    {
      getTransform: () => ({ d: zoom }),
      drawImage: (...args: unknown[]) => images.push(args),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  ) as unknown as Context
  return { ctx, images }
}

afterEach(() => vi.unstubAllGlobals())

it('plants alternate soles by actual travel, even when a camera cut happens inside a step', () => {
  expect(residentScale(1)).toBe(residentScale(940))
  for (const step of [residentStep, playerStep]) {
    for (let d = 0; d < step * 2; d += 0.25) {
      const planted = footfall(d, d >= step, step)
      const swing = footfall(d, d < step, step)
      expect(planted.rise).toBe(0)
      expect(planted.reach + (d % step)).toBeCloseTo(step / 2)
      if (d % step) expect(swing.rise).toBeGreaterThan(0)
    }
  }
})

it('uses a moving pose on phase zero and matches West Street at twice the map scale', () => {
  const render = (d: number) => {
    const { ctx, images } = capture()
    const p = steps(d)
    actor(ctx, { cast: sheet }, 0, 0, 0, p.step, 0.49, false, p.lift, p.gaitDistance)
    return images
  }
  expect(steps(112, 28)).toEqual(steps(56))
  expect(steps(56).step).toBe(steps(0).step)
  expect(render(56)).not.toEqual(render(0))
  expect(render(56)).toEqual(render(112))
})

it('registers both shoes and the body for every resident and exchanges the nearer leg on a turn', () => {
  const life = new TownLife()
  expect(life.residents).toHaveLength(26)
  for (const p of life.residents) {
    const paint = (facing: typeof p.facing, stride: number, back?: HTMLImageElement) => {
      const { ctx, images } = capture()
      walkingResident(ctx, { ...p, stride }, facing, sheet, back, residentFeet(p), residentScale(p.y))
      expect(images).toHaveLength(3)
      for (const [source, ...rectangles] of images) {
        expect(source).toBe(facing === 'up' && back ? back : sheet)
        expect(rectangles.every(Number.isFinite)).toBe(true)
      }
      return images
    }
    const east = paint('right', 0)
    const west = paint('left', 0)
    expect(west).toEqual(paint('right', residentStep))
    expect(east).not.toEqual(west)
    expect(paint('up', 0, north)).not.toEqual(paint('up', 0))
    expect(paint('down', 0)).not.toEqual(paint('down', residentStep / 2))
  }
})

it('shares completed poses, replaces stale art and keeps close-ups continuous', () => {
  const createElement = vi.fn(() => ({ getContext: () => capture().ctx }))
  vi.stubGlobal('document', { createElement })
  const paint = vi.fn()
  const { ctx } = capture(1.5)
  drawWalkFrame(ctx, sheet, 0, 0, 38, paint)
  drawWalkFrame(ctx, sheet, 0, 38, 38, paint)
  expect(paint).toHaveBeenCalledTimes(1)
  drawWalkFrame(ctx, north, 0, 38, 38, paint)
  expect(paint).toHaveBeenCalledTimes(2)
  const close = capture().ctx
  drawWalkFrame(close, north, 0, 38.23, 38, paint)
  expect(paint.mock.lastCall?.[0]).toBe(close)
  expect(paint.mock.lastCall?.[1]).toBe(38.23)
  for (let id = 1; id < 78; id++) drawWalkFrame(ctx, sheet, id, 0, 38, paint)
  expect(createElement.mock.calls.length).toBeLessThanOrEqual(10)
})
