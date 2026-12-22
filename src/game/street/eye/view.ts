import type { Zone } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'
import type { Player } from '../streetActors'
import { direction, heading, lens, strideVector, turnTowards } from './projection'
import type { Scene } from './scene'

export type EyeMode = 'map' | 'loading' | 'eye' | 'error'
export type CameraPreference = { enabled: boolean; notify: (mode: EyeMode) => void }
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

export function viewpoint(
  area: Zone,
  player: Player,
  canvas: HTMLCanvasElement,
  pin: HTMLElement,
  pref: CameraPreference,
  reduced: MediaQueryList,
) {
  let scene: Scene | undefined
  let bearing: number | undefined
  let pending: Promise<Scene> | undefined
  let current: EyeMode = 'map'
  let version = 0,
    yaw = heading(player.facing),
    tilt = 0
  let drag: { id: number; x: number; y: number; yaw: number; tilt: number; moved: boolean } | undefined
  let fade: { frame: HTMLCanvasElement; progress: number; into: boolean } | undefined
  function transition(into: boolean) {
    fade = undefined
    if (reduced.matches || !canvas.width || !canvas.height) return
    const frame = document.createElement('canvas')
    frame.width = canvas.width
    frame.height = canvas.height
    frame.getContext('2d')!.drawImage(canvas, 0, 0)
    fade = { frame, progress: 0, into }
  }
  function notify(mode: EyeMode) {
    current = mode
    pref.notify(mode)
  }
  async function set(on: boolean) {
    const request = ++version
    drag = undefined
    pref.enabled = on
    if (!on) {
      if (current === 'eye') transition(false)
      notify('map')
      canvas.style.cursor = ''
      return
    }
    if (!scene) {
      notify('loading')
      try {
        pending ??= import('./scene').then(({ loadScene }) => loadScene(area))
        const ready = await pending
        if (version !== request) return
        scene = ready
      } catch {
        if (version !== request) return
        pending = undefined
        pref.enabled = false
        notify('error')
        return
      }
    }
    if (direction(yaw) !== player.facing) yaw = heading(player.facing)
    tilt = 0
    transition(true)
    notify('eye')
  }
  function look(angle: number) {
    yaw = angle
    player.facing = direction(yaw)
    if (bearing !== yaw) {
      pin.style.setProperty('--yaw', yaw + 'rad')
      bearing = yaw
    }
  }
  function pointerDown(e: PointerEvent) {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, tilt, moved: false }
    canvas.setPointerCapture(e.pointerId)
  }
  function pointerMove(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 6) return
    drag.moved = true
    look(drag.yaw - (dx * 3.1) / Math.max(280, canvas.clientWidth))
    tilt = clamp(drag.tilt + dy / canvas.clientHeight, -0.3, 0.26)
  }
  function pointerUp(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return
    pointerMove(e)
    const tap = !drag.moved
    drag = undefined
    if (!tap) return
    const r = canvas.getBoundingClientRect()
    return scene?.pick({
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    })
  }
  function blend(c: CanvasRenderingContext2D, dt: number) {
    if (!fade) return
    fade.progress += dt / 0.46
    const u = fade.progress
    if (u >= 1 || reduced.matches) {
      fade = undefined
      return
    }
    const f = u * u * (3 - 2 * u)
    c.save()
    c.resetTransform()
    c.globalAlpha = 1 - f
    const k = fade.into ? 1 + f * 1.7 : 1 + f * 0.23
    c.translate(canvas.width * 0.5, canvas.height * 0.56)
    c.scale(k, k)
    c.drawImage(fade.frame, -canvas.width * 0.5, -canvas.height * 0.56, canvas.width, canvas.height)
    c.restore()
  }
  return {
    get active() {
      return current === 'eye'
    },
    get scene() {
      return current === 'eye' ? scene : undefined
    },
    resume() {
      if (pref.enabled) void set(true)
      else notify('map')
    },
    toggle() {
      void set(!pref.enabled)
    },
    leave() {
      if (pref.enabled) void set(false)
    },
    cancel() {
      drag = undefined
    },
    dispose() {
      ++version
      fade = undefined
      scene = undefined
      pending = undefined
      drag = undefined
    },
    pointerDown,
    pointerMove,
    pointerUp,
    blend,
    view() {
      look(yaw)
      const descent = fade?.into ? (1 - fade.progress) ** 3 : 0
      return lens(player, yaw, tilt - descent * 0.14, canvas.width, canvas.height, 43 + descent * 64)
    },
    move(x: number, y: number, turn: number, dt: number) {
      if (turn) look(yaw + turn * dt * 2.05)
      return strideVector(x, y, yaw)
    },
    follow(d: Point, dt: number) {
      if (!drag?.moved)
        look(turnTowards(yaw, Math.atan2(d.x, -d.y), reduced.matches ? 1 : 1 - Math.exp(-9 * dt)))
    },
  }
}
