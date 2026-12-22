import { describe, it, expect, vi, afterEach } from 'vitest'
import { poseHeight, smoothPose, startPose, type BodyPoint } from '../src/game/motion/motionPose'
function points(joints: number[], positions: number[][], aspect = 1, side = 0) {
  const pose = Array.from({ length: 33 }, (): BodyPoint => ({ x: 0, y: 0, visibility: 0 }))
  joints.forEach((idx, i) => {
    pose[idx + side] = { x: positions[i][0] / aspect, y: positions[i][1], visibility: 0.96 }
  })
  return pose
}
const leg = [11, 23, 25, 27]
const arm = [23, 11, 13, 15]
const standing = [
  [0.4, 0.2],
  [0.4, 0.47],
  [0.4, 0.67],
  [0.4, 0.87],
]
const squat = [
  [0.3, 0.43],
  [0.22, 0.68],
  [0.42, 0.68],
  [0.42, 0.88],
]
const lifted = [
  [0.35, 0.43],
  [0.65, 0.4],
  [0.65, 0.58],
  [0.65, 0.76],
]
const lowered = [
  [0.35, 0.55],
  [0.65, 0.57],
  [0.47, 0.57],
  [0.47, 0.75],
]
describe('pose game camera input', () => {
  it('maps upright and flexed knees on either visible side in portrait and landscape', () => {
    for (const ratio of [0.75, 1, 16 / 9])
      for (const side of [0, 1]) {
        expect(poseHeight('squat', points(leg, standing, ratio, side), ratio)).toBeCloseTo(1)
        expect(poseHeight('squat', points(leg, squat, ratio, side), ratio)).toBeCloseTo(0)
      }
  })
  it('maps a bent elbow to the low position and ignores upright curls', () => {
    expect(poseHeight('pushup', points(arm, lifted), 1)).toBeCloseTo(1)
    expect(poseHeight('pushup', points(arm, lowered), 1)).toBeCloseTo(0)
    expect(poseHeight('pushup', points(arm, [[0.65, 0.82], ...lowered.slice(1)]), 1)).toBeNull()
  })
  it('uses the depth estimate if a bent leg is foreshortened', () => {
    const image = points(leg, [
      [0.45, 0.4],
      [0.45, 0.6],
      [0.45, 0.62],
      [0.45, 0.82],
    ])
    const world = image.map((p) => ({ ...p, z: 0 }))
    world[23].z = -0.24
    expect(poseHeight('squat', image, 1, world)).toBeCloseTo(0)
  })
  it('rejects blank, partial, low confidence, clipped or invalid poses', () => {
    expect(poseHeight('squat', [], 1)).toBeNull()
    expect(poseHeight('pushup', points(arm, lifted), NaN)).toBeNull()
    for (const override of [{ visibility: 0.2 }, { presence: 0.3 }, { x: -0.1 }, { y: NaN }]) {
      const pose = points(leg, standing)
      Object.assign(pose[25], override)
      expect(poseHeight('squat', pose, 1)).toBeNull()
    }
  })
  it('damps a noisy frame while resetting immediately after lost tracking', () => {
    const filter = smoothPose()
    expect(filter(1, 0)).toBe(1)
    expect(filter(0, 72)).toBeGreaterThan(0.37)
    expect(filter(0, 145)).toBeLessThan(0.37)
    expect(filter(null, 250)).toBeNull()
    expect(filter(1, 300)).toBe(1)
    expect(filter(0, 7200)).toBe(0)
  })
})

describe('camera privacy when leaving the game', () => {
  afterEach(() => vi.unstubAllGlobals())
  function mockCamera() {
    const track = Object.assign(new EventTarget(), { stop: vi.fn() })
    const media = { getTracks: () => [track], getVideoTracks: () => [track] }
    const play = vi.fn(() => new Promise<void>(() => {}))
    const remove = vi.fn()
    const getUserMedia = vi.fn(async () => media)
    const host = Object.assign(new EventTarget(), { isSecureContext: true })
    const createElement = () => ({
      style: {},
      setAttribute: vi.fn(),
      getContext: () => null,
      append: vi.fn(),
      play,
      remove,
      isConnected: true,
    })
    vi.stubGlobal('document', Object.assign(new EventTarget(), { createElement, hidden: false }))
    vi.stubGlobal('window', host)
    vi.stubGlobal(
      'MutationObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const onLost = vi.fn(),
      onValue = vi.fn(),
      onStatus = vi.fn()
    const stop = startPose({ container: document.createElement('div'), mode: 'squat', onLost, onValue, onStatus })
    return { stop, track, host, play, getUserMedia, remove, onLost, onValue }
  }
  it('stops a late stream even when the permission prompt resolves after unmount', async () => {
    const { stop, track, play, getUserMedia, remove } = mockCamera()
    stop()
    await Promise.resolve()
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false }))
    expect(track.stop).toHaveBeenCalledOnce()
    expect(play).not.toHaveBeenCalled()
    expect(remove).toHaveBeenCalledOnce()
  })
  it('closes the stream on pagehide during video startup and reports loss just once', async () => {
    const { stop, track, host, onLost, onValue, play } = mockCamera()
    await Promise.resolve()
    expect(play).toHaveBeenCalledOnce()
    host.dispatchEvent(new Event('pagehide'))
    stop()
    expect(track.stop).toHaveBeenCalledOnce()
    expect(onLost).toHaveBeenCalledOnce()
    expect(onValue).not.toHaveBeenCalled()
  })
})
