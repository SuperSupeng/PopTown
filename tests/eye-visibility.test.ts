import { describe, expect, it, vi } from 'vitest'
import { allStops, displayAnchor, sites } from '../src/packs/districts'
import { lens, project } from '../src/game/street/eye/projection'
import { viewpoint } from '../src/game/street/eye/view'
import { cutout, frontmost, type Face } from '../src/game/street/eye/visibility'

describe('street sightlines', () => {
  const plain: Face = {
    depth: 200,
    left: 0,
    right: 100,
    top: 0,
    bottom: 100,
    start: 0,
    end: 1,
    hit: { stop: 'coffee' },
  }

  it('lets a tap through glass or an arch but stops at opaque scenery without an action', () => {
    const tree = {
      ...plain,
      depth: 40,
      hit: undefined,
      texture: {
        image: {} as HTMLImageElement,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        covers: (u: number, v: number) => u < 0.5 || v < 0.2,
      },
    }
    const visible = [plain, tree]
    expect(frontmost(visible, { x: 4, y: 76 })).toBe(tree)
    expect(frontmost(visible, { x: 80, y: 13 })?.hit).toBeUndefined()
    expect(frontmost(visible, { x: 80, y: 76 })).toBe(plain)
    expect(frontmost(visible, { x: 80, y: 76 }, 100)).toBeUndefined()
    expect(frontmost(visible, { x: 100, y: 95 })).toBeUndefined()
  })

  it('samples the correct texture column of an oblique wall and replaces its mask with its art', () => {
    const sample = vi.fn((image: HTMLImageElement) => {
      current = image
    })
    const atlas = {} as HTMLImageElement
    let current: HTMLImageElement
    const pixels = vi.fn((x: number, y: number, w: number, h: number) => {
      const data = new Uint8Array(w * h * 4)
      if (current === atlas) {
        for (let row = 0; row < h; row++) data.fill(255, row * w * 4, row * w * 4 + w * 3)
      }
      return { data }
    })
    const ctx = { canvas: {}, drawImage: sample, getImageData: pixels }
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) })
    try {
      const arch = { ...plain, start: 0.5, end: 1, texture: cutout(atlas, 3, 4, 45, 56) }
      expect(pixels).not.toHaveBeenCalled()
      expect(frontmost([arch], { x: 40, y: 60 })).toBe(arch)
      expect(frontmost([arch], { x: 60, y: 60 })).toBeUndefined()
      expect(pixels).toHaveBeenCalledOnce()
      const upgraded = { ...arch, texture: cutout({} as HTMLImageElement, 0, 0, 870, 790) }
      expect(frontmost([upgraded], { x: 40, y: 60 })).toBeUndefined()
      expect(pixels).toHaveBeenCalledTimes(2)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it.each([
    [1280, 720],
    [768, 768],
    [390, 844],
  ])('frames the cafe and keeps all shop exhibits visible at arrival on %d by %d', (w, h) => {
    const model = sites.coffee.model
    const atDoor = lens(allStops.coffee, 0, 0, w, h)
    const street = lens({ x: model.x, y: model.y + 170 }, 0, 0, w, h)
    expect(project(street, model, model.h)!.y).toBeGreaterThan(0)
    expect(project(atDoor, model)!.scale * model.h).toBeLessThan(h * 1.15)
    for (const { model, stop, key } of Object.values(sites)) {
      if (!model.thickness) continue
      const yaw = Math.atan2(model.x - stop.x, stop.y - model.y)
      const v = lens(stop, yaw, 0, w, h)
      for (const slot of ['work', 'place']) {
        const center = project(v, displayAnchor(key, slot, 'eye'), Math.min(42, model.h * 0.28))!
        expect(center.x, key).toBeGreaterThan(24)
        expect(center.x, key).toBeLessThan(w - 24)
        expect(center.y, key).toBeGreaterThan(24)
        expect(center.y, key).toBeLessThan(h - 24)
      }
    }
  })
})

describe('independent look and walk directions', () => {
  it('holds a glance, cancels an arrival turn on input and follows again on a new trip', async () => {
    vi.doMock('../src/game/street/eye/scene', () => ({ loadScene: () => ({}) }))
    try {
      const player = { ...allStops.vinyl, step: 0, facing: 'up' as const }
      const canvas = {
        width: 1000,
        height: 600,
        clientWidth: 1000,
        clientHeight: 600,
        setPointerCapture() {},
        style: {},
      } as unknown as HTMLCanvasElement
      const pin = { style: { setProperty() {} } } as unknown as HTMLElement
      const pref = { enabled: false, notify() {} }
      const reduced = { matches: true } as MediaQueryList
      const eye = viewpoint('bay', player, canvas, pin, pref, reduced)
      eye.toggle()
      await vi.waitFor(() => expect(eye.active).toBe(true))
      const pointer = (x: number, y: number) => ({ pointerId: 2, clientX: x, clientY: y }) as PointerEvent
      eye.pointerDown(pointer(400, 200))
      eye.pointerUp(pointer(50, 270))
      const glance = eye.view()
      expect(glance.yaw).toBeGreaterThan(1)
      expect(player.facing).toBe('up')
      const ctx = {} as CanvasRenderingContext2D
      eye.follow({ x: -1, y: 0 }, 0.5)
      eye.focus('vinyl')
      eye.blend(ctx, 0.5)
      expect(eye.view()).toEqual(glance)
      eye.toggle()
      eye.toggle()
      expect(eye.view()).toEqual(glance)
      eye.track()
      eye.follow({ x: 0, y: -1 }, 0.5)
      eye.focus('vinyl')
      eye.blend(ctx, 0.5)
      const m = sites.vinyl.model
      expect(eye.view().yaw).toBeCloseTo(Math.atan2(m.x - player.x, player.y - m.y))
      eye.focus('vinyl')
      eye.move(0, 0, 1, 0.5)
      const turned = eye.view()
      eye.blend(ctx, 0.5)
      expect(eye.view()).toEqual(turned)
      eye.toggle()
      player.y += 2
      eye.toggle()
      expect(eye.view().yaw).toBe(0)
      expect(player.facing).toBe('up')
      eye.dispose()
    } finally {
      vi.doUnmock('../src/game/street/eye/scene')
    }
  })
})
