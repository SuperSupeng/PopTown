import { afterEach, describe, expect, it, vi } from 'vitest'
import { acoustics, StreetAmbience } from '../src/game/street/ambience'
import { climateAt, seasonalColor, seasonalMap, townDay } from '../src/game/street/climate'
import { atmosphere } from '../src/game/street/streetWeather'
import { eyeLighting } from '../src/game/street/eye/details'
import { cutout, visibleTags, type NameTag } from '../src/game/street/eye/visibility'
import { sites } from '../src/packs/siteLayout'

afterEach(() => vi.unstubAllGlobals())

describe('the town calendar and light', () => {
  it('rolls the date and season over at Shanghai midnight even for a client in another timezone', () => {
    for (const [month, season] of [
      [3, 'spring'],
      [6, 'summer'],
      [9, 'autumn'],
      [12, 'winter'],
    ] as const) {
      const at = Date.UTC(2026, month - 1, 1) - 8 * 3600_000
      expect(townDay(at)).toBe(townDay(at - 1) + 1)
      expect(climateAt(at).season).toBe(season)
      expect(climateAt(at - 1).season).not.toBe(season)
      expect(climateAt(at + 6 * 3600_000 - 1)).toEqual(climateAt(at))
    }
  })
  it('uses deterministic six-hour weather and keeps manual settings independent', () => {
    const fronts = Array.from({ length: 100 }, (_, i) => i * 6 * 3600_000)
    expect(new Set(fronts.map((t) => climateAt(t, 'spring').weather))).toEqual(new Set(['clear', 'rain']))
    expect(new Set(fronts.map((t) => climateAt(t, 'winter').weather))).toEqual(new Set(['clear', 'snow']))
    expect(climateAt(Date.UTC(2026, 1, 12), 'summer', 'snow')).toEqual({ season: 'summer', weather: 'snow' })
  })
  it('leaves red brick, outlines, water, alpha and fully transparent pixels intact', () => {
    const pixels = new Uint8ClampedArray([
      101, 174, 70, 199, 201, 107, 64, 255, 17, 24, 8, 255, 47, 133, 182, 255, 50, 139, 11, 0,
    ])
    for (const season of ['summer', 'autumn', 'winter'] as const) {
      const result = pixels.slice()
      seasonalColor(result, season)
      expect(result.slice(3)).toEqual(pixels.slice(3))
      expect(result.slice(0, 3)).not.toEqual(pixels.slice(0, 3))
      if (season === 'winter') expect(result[2]).toBeGreaterThan(result[1])
      else if (season === 'autumn') expect(result[0]).toBeGreaterThan(result[1])
      else expect(result[1]).toBeGreaterThan(pixels[1])
    }
  })
  it('reuses a seasonal layer between frames without tinting the source', () => {
    const getImageData = vi.fn(() => ({ data: new Uint8ClampedArray([48, 149, 65, 255]) }))
    const source = { width: 1, height: 1 } as HTMLImageElement
    vi.stubGlobal('document', {
      createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData, putImageData() {} }) }),
    })
    const painted = seasonalMap(source)
    expect(painted()).toBe(source)
    expect(painted('winter')).toBe(painted('winter'))
    expect(getImageData).toHaveBeenCalledTimes(1)
    expect(painted('autumn')).not.toBe(source)
    expect(getImageData).toHaveBeenCalledTimes(2)
    expect(painted('spring')).toBe(source)
  })
  it('cross-fades lamp and sky intensity over 750 ms without a jump on a second toggle', () => {
    const light = eyeLighting()
    expect(light('day', 1)).toEqual({ sunset: 0, night: 0 })
    expect(light('night', 2).night).toBe(0)
    expect(light('night', 2.375).night).toBe(0.5)
    expect(light('sunset', 2.375).night).toBe(0.5)
    expect(light('sunset', 3.125)).toEqual({ sunset: 1, night: 0 })
    expect(light('night', 0)).toEqual({ sunset: 0, night: 1 })
  })
  it('keeps an overcast wash with motion disabled and bounds particles on large displays', () => {
    const fillRect = vi.fn(),
      lineTo = vi.fn()
    const ctx = {
      canvas: { width: 3840, height: 2160 },
      save() {},
      restore() {},
      resetTransform() {},
      fillRect,
      lineTo,
      moveTo() {},
      beginPath() {},
      stroke() {},
    } as unknown as CanvasRenderingContext2D
    atmosphere(ctx, { season: 'winter', weather: 'snow' }, 'day', 0, false)
    expect(fillRect).toHaveBeenCalledOnce()
    atmosphere(ctx, { season: 'summer', weather: 'rain' }, 'day', 2, true)
    expect(lineTo).toHaveBeenCalledTimes(66)
    atmosphere(ctx, { season: 'summer', weather: 'rain' }, 'day', 2, false)
    expect(lineTo).toHaveBeenCalledTimes(66 + 194)
    fillRect.mockClear()
    atmosphere(ctx, { season: 'winter', weather: 'snow' }, 'day', 3, true)
    expect(fillRect).toHaveBeenCalledTimes(67)
  })
})

describe('first person occlusion', () => {
  it('uses the same cached alpha for culled strips and pointer hits, keeping the edge of a post', () => {
    const getImageData = vi.fn((_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(4 * w * h)
      for (let y = 0; y < h; y++) for (let x = 0; x < w / 4; x++) data[(y * w + x) * 4 + 3] = 255
      return { data }
    })
    const c = { canvas: {}, getImageData, drawImage() {} }
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => c }) })
    const texture = cutout({} as HTMLImageElement, 0, 0, 90, 90)
    expect(texture.empty!(0.4, 0.6, -1, 0.83)).toBe(true)
    expect(texture.empty!(0.25, 0.5, 0.5, 1.2)).toBe(false)
    expect(texture.covers!(0.24, 0.8)).toBe(true)
    expect(texture.covers!(0.4, 0.8)).toBe(false)
    expect(getImageData).toHaveBeenCalledOnce()
  })
  it('prioritizes the closest readable name and hides names behind scenery', () => {
    const tag: NameTag = { x: 100, y: 30, depth: 64, text: '近处', alpha: 1, size: 12 }
    const far = { ...tag, x: 119, depth: 90, text: '远处' }
    expect(visibleTags([far, tag], [])).toEqual([tag])
    const wall = { left: 0, right: 200, top: 50, bottom: 130, start: 0, end: 1, depth: 60 }
    expect(visibleTags([far, tag], [wall])).toEqual([])
    expect(visibleTags([far, tag], [{ ...wall, depth: 80 }])).toEqual([tag])
  })
})

describe('spatial street sound', () => {
  it('uses the lens right vector and attenuates distant sources', () => {
    const origin = { x: 0, y: 0 },
      east = { x: 50, y: 0 }
    expect(acoustics(origin, east, 0, 100)).toEqual({ pan: 1, level: 0.25 })
    expect(acoustics(origin, east, Math.PI, 100).pan).toBeCloseTo(-1)
    expect(acoustics(origin, east, Math.PI / 2, 100).pan).toBeCloseTo(0)
    expect(acoustics(origin, east, 0, 50).level).toBe(0)
    expect(acoustics(origin, origin, 0, 100)).toEqual({ pan: 0, level: 1 })
  })
  it('handles missing audio and cancellation during unlock', async () => {
    const audio = new StreetAmbience()
    vi.stubGlobal('AudioContext', undefined)
    expect(await audio.enable()).toBe(false)
    const close = vi.fn(async () => {})
    vi.stubGlobal(
      'AudioContext',
      class {
        async resume() {}
        close = close
      },
    )
    const pending = audio.enable()
    audio.disable()
    expect(await pending).toBe(false)
    expect(close).toHaveBeenCalledOnce()
  })
  it('synthesizes only after a click and releases the graph on pause, hiding, zoning, rollback and disable', async () => {
    const doc = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', doc)
    const start = vi.fn(),
      stop = vi.fn(),
      disconnect = vi.fn(),
      close = vi.fn(async () => {})
    const channels: Float32Array[] = []
    const param = () => ({ value: 0, setTargetAtTime: vi.fn() })
    const node = () => ({ connect() {}, disconnect })
    vi.stubGlobal(
      'AudioContext',
      class {
        async resume() {}
        close = close
        state = 'running'
        currentTime = 0
        createBuffer(_n: number, len: number) {
          const data = new Float32Array(len)
          channels.push(data)
          return { getChannelData: () => data }
        }
        createBufferSource() {
          return { ...node(), start, stop }
        }
        createGain() {
          return { ...node(), gain: param() }
        }
        createStereoPanner() {
          return { ...node(), pan: param() }
        }
      },
    )
    const sound = new StreetAmbience()
    const rain = climateAt(0, 'spring', 'rain')
    const update = (paused = false) => sound.update('bay', sites.fountain.model, 'day', rain, paused)
    update()
    expect(start).not.toHaveBeenCalled()
    expect(await sound.enable()).toBe(true)
    update()
    const count = start.mock.calls.length
    expect(count).toBeGreaterThanOrEqual(3)
    for (const data of channels) {
      expect(data[0]).toBeCloseTo(0)
      expect(data.at(-1)).toBeCloseTo(0)
      expect(data.some((x) => Math.abs(x) > 0.02)).toBe(true)
      expect(data.every(Number.isFinite)).toBe(true)
    }
    update()
    expect(start).toHaveBeenCalledTimes(count)
    update(true)
    expect(stop).toHaveBeenCalledTimes(count)
    update()
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(stop).toHaveBeenCalledTimes(count * 2)
    doc.hidden = false
    update()
    sound.update('valley', sites.zen.stop, 'day', rain, false)
    expect(stop).toHaveBeenCalledTimes(count * 3)
    sound.update('valley', sites.zen.stop, 'day', undefined, false)
    expect(stop.mock.calls.length).toBe(start.mock.calls.length)
    update()
    sound.disable()
    expect(close).toHaveBeenCalledOnce()
    expect(stop.mock.calls.length).toBe(start.mock.calls.length)
    expect(disconnect.mock.calls.length).toBe(start.mock.calls.length * 3)
  })
})
