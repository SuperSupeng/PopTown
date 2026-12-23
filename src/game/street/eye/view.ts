import { areaSites, type Zone } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'
import type { Player } from '../streetActors'
import { heading, lens, strideVector, turnTowards } from './projection'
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
  let lastExit: Pick<Player, 'x' | 'y' | 'facing'> | undefined
  let tracking = true
  let destinationYaw: number | undefined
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
      destinationYaw = undefined
      if (current === 'eye') {
        lastExit = { x: player.x, y: player.y, facing: player.facing }
        transition(false)
      }
      notify('map')
      canvas.style.cursor = ''
      return
    }
    if (!scene) {
      notify('loading')
      const loading = (pending ??= import('./scene').then(({ loadScene }) => loadScene(area)))
      try {
        const ready = await loading
        if (version !== request) return
        scene = ready
      } catch {
        if (pending === loading) pending = undefined
        if (version !== request) return
        destinationYaw = undefined
        pref.enabled = false
        notify('error')
        return
      }
    }
    // Keep a glance across a quick toggle. Walking on the map starts the
    // next street view in the new direction of travel.
    if (
      !lastExit ||
      player.x !== lastExit.x ||
      player.y !== lastExit.y ||
      player.facing !== lastExit.facing
    ) {
      yaw = heading(player.facing)
      tilt = 0
      tracking = true
    }
    bearing = undefined
    transition(true)
    notify('eye')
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
    tracking = false
    destinationYaw = undefined
    yaw = drag.yaw - (dx * 3.1) / Math.max(280, canvas.clientWidth)
    tilt = clamp(drag.tilt + dy / Math.max(1, canvas.clientHeight), -0.3, 0.26)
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
    // The arrival panel may pause walking. Finish the turn behind the panel
    // using camera time so it does not restart when the player closes it.
    if (destinationYaw !== undefined && current === 'eye' && tracking && !drag) {
      const alpha = reduced.matches ? 1 : 1 - Math.exp(-10 * dt)
      yaw = turnTowards(yaw, destinationYaw, alpha)
      tilt *= 1 - alpha
      const end = turnTowards(yaw, destinationYaw, 1)
      if (Math.abs(yaw - end) + Math.abs(tilt) < 0.0005) {
        yaw = end
        tilt = 0
        destinationYaw = undefined
      }
    }
    if (!fade) return
    fade.progress += dt / 0.46
    const u = fade.progress
    // A phone can rotate during the crossfade. Never stretch the old view
    // onto the new aspect ratio, even for the last few frames.
    if (
      u >= 1 ||
      reduced.matches ||
      fade.frame.width !== canvas.width ||
      fade.frame.height !== canvas.height
    ) {
      fade = undefined
      return
    }
    const f = u * u * (3 - 2 * u)
    c.save()
    c.resetTransform()
    c.globalAlpha = 1 - f
    const k = 1 + f * (fade.into ? 0.28 : 0.08)
    c.translate(canvas.width * 0.5, canvas.height * 0.56)
    c.scale(k, k)
    c.drawImage(fade.frame, -canvas.width * 0.5, -canvas.height * 0.56, canvas.width, canvas.height)
    c.restore()
  }
  return {
    get yaw() {
      return yaw
    },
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
      current = 'map'
      destinationYaw = undefined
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
      if (bearing !== yaw) {
        pin.style.setProperty('--yaw', yaw + 'rad')
        bearing = yaw
      }
      const descent = fade?.into ? (1 - fade.progress) ** 3 : 0
      return lens(player, yaw, tilt - descent * 0.14, canvas.width, canvas.height, 43 + descent * 64)
    },
    move(x: number, y: number, turn: number, dt: number) {
      if (x || y || turn) destinationYaw = undefined
      if (turn) {
        tracking = false
        yaw += turn * dt * 2.05
      }
      return strideVector(x, y, yaw)
    },
    track() {
      destinationYaw = undefined
      tracking = true
    },
    focus(key: string) {
      if (!pref.enabled || !tracking || drag?.moved) return
      const model = areaSites[area].find((site) => site.key === key)?.model
      if (model?.thickness && player.y > model.y) {
        destinationYaw = Math.atan2(model.x - player.x, player.y - model.y)
      }
    },
    follow(d: Point, dt: number) {
      if (tracking && !drag && (d.x || d.y))
        yaw = turnTowards(yaw, Math.atan2(d.x, -d.y), reduced.matches ? 1 : 1 - Math.exp(-9 * dt))
    },
  }
}
