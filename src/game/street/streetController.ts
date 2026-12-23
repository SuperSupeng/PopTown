import type { Climate } from './climate'
import type { StreetAmbience } from './ambience'
import { viewpoint, type CameraPreference } from './eye/view'
import { follow, streetZoom, zoomLimit } from './streetCamera'
import { StreetJourney } from './streetJourney'
import { StreetFrames, type StreetFrame } from './streetFrame'
import type { Hit } from './eye/scene'
import { liteDistrict } from './streetDetail'
import { covered } from './townLayers'
import { hitsWalker, updateHeading } from './walkCycle'
import { drawDisplays, pieceAt } from './streetShowcase'
import type { TimeOfDay, TownActor } from '../../../shared/street'
import { distance, type Point } from '../../packs/walk-map'
import type { StreetMap } from './streetMaps'
import type { Player } from './streetActors'
import type { Resident, TownLife } from '../townLife'

export type StreetState = {
  life?: TownLife
  onCup?: (cup: string) => void
  onPerson?: (person: Resident) => void
  onPeer?: (id: string) => void
  paused: boolean
  suspended?: boolean
  classic?: boolean
  climate?: Climate
  sound?: StreetAmbience
  me: TownActor
  timeOfDay: TimeOfDay
  enter: (stop: string) => void
  setTime: (phase: TimeOfDay) => void
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
const keys = new Map([
  ['ArrowUp', [0, -1]],
  ['KeyW', [0, -1]],
  ['ArrowDown', [0, 1]],
  ['KeyS', [0, 1]],
  ['ArrowLeft', [-1, 0]],
  ['KeyA', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['KeyD', [1, 0]],
])

export function mountStreet(
  map: StreetMap,
  canvas: HTMLCanvasElement,
  mapPin: HTMLElement,
  state: () => StreetState,
  onHint: (stop?: string) => void,
  onLoad: (status: 'ready' | 'failed') => void,
  preference?: CameraPreference,
  facing?: Player['facing'],
) {
  const { stops, paths, tour, size, arrival } = map
  const { canWalk } = paths
  const maxDensity = map.area && liteDistrict(map.area) ? 1 : 2
  const closeZoom = () => (map.area ? streetZoom(canvas.clientWidth, canvas.clientHeight) : 1.7)
  let zoom = map.area ? closeZoom() : 1,
    desiredZoom = zoom
  let autoZoom = true
  const limit = () => (map.area ? zoomLimit(canvas.clientWidth, canvas.clientHeight, size, canvas) : 2.25)
  let crossing = false
  const gates = Object.keys(stops).filter((k) => stops[k].to)
  const ctx = canvas.getContext('2d', { alpha: false })!
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const player: Player = { ...arrival, facing: facing ?? (map.area ? 'up' : 'right'), step: 0 }
  const eye =
    map.area && preference ? viewpoint(map.area, player, canvas, mapPin, preference, reduceMotion) : undefined
  const journey = new StreetJourney(player, paths, map.area ? undefined : map.stride)
  const simulation = map.area ? new StreetFrames(map.area, paths) : undefined
  let shown: StreetFrame | undefined
  let hint: string | undefined
  let leg = -1,
    pause = 0
  const pressed = new Set<string>()
  let scale = 1,
    left = 0,
    top = 0
  let time = 0,
    last = 0,
    raf = 0,
    disposed = false

  let lastView: { left: number; top: number; w: number; h: number } | undefined
  function camera(dt?: number) {
    const view = follow(player, size, canvas, zoom)
    scale = view.scale
    const blend =
      dt === undefined || reduceMotion.matches || zoom !== desiredZoom ? 1 : 1 - Math.exp(-16 * dt)
    left = clamp(left + (view.left - left) * blend, 0, Math.max(0, size.width - view.w))
    top = clamp(top + (view.top - top) * blend, 0, Math.max(0, size.height - view.h))
    if (
      map.area &&
      mapPin.parentElement &&
      (!lastView ||
        Math.abs(lastView.left - left) > 0.1 ||
        Math.abs(lastView.top - top) > 0.1 ||
        lastView.w !== view.w ||
        lastView.h !== view.h)
    ) {
      lastView = { left, top, w: view.w, h: view.h }
      const marker = mapPin.parentElement.style
      marker.setProperty('--map-left', (left / size.width) * 100 + '%')
      marker.setProperty('--map-top', (top / size.height) * 100 + '%')
      marker.setProperty('--map-width', (view.w / size.width) * 100 + '%')
      marker.setProperty('--map-height', (view.h / size.height) * 100 + '%')
    }
  }

  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return
    const density = Math.min(
      window.devicePixelRatio,
      maxDensity,
      3200 / canvas.clientWidth,
      Math.sqrt(5_200_000 / (canvas.clientWidth * canvas.clientHeight)),
    )
    canvas.width = Math.round(canvas.clientWidth * density)
    canvas.height = Math.round(canvas.clientHeight * density)
    if (map.area) zoom = desiredZoom = autoZoom ? closeZoom() : Math.min(desiredZoom, limit())
    ctx.imageSmoothingQuality = 'high'
    camera()
  }

  // Warm the walk mask before the first keyboard event.
  canWalk(arrival.x, arrival.y)
  const interactive = (key: string) => !!(map.area || stops[key].shop || stops[key].spot)
  const actions = Object.keys(stops).filter(interactive)
  function nearby(): string | undefined {
    return actions.find((key) => distance(player, stops[key]) < (key === 'pier' ? 3.4 : 2.5) * map.stride)
  }

  function setZoom(next: number) {
    autoZoom = false
    desiredZoom = clamp(next, 1, limit())
  }

  function wheel(e: WheelEvent) {
    if (state().paused || eye?.active || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    setZoom(desiredZoom * Math.exp(-e.deltaY * 0.002))
  }

  function cancelTrip() {
    journey.cancel()
    leg = -1
  }

  function walkTo(point: Point, stop?: string, effect?: () => void, guided = false) {
    leg = -1
    pressed.clear()
    eye?.track()
    journey.begin(point, stop ? { stop, effect, guided } : undefined)
  }

  function startTour() {
    eye?.leave()
    pressed.clear()
    journey.cancel()
    leg = 0
    pause = 0.7
    state().setTime('day')
  }

  function advanceTour(dt: number) {
    if (leg < 0 || journey.active) return
    if (leg > 0) player.facing = tour[leg - 1][2]
    pause -= dt
    if (pause > 0) return
    if (leg === tour.length) {
      leg = -1
      state().setTime('day')
      return
    }
    const [point, phase] = tour[leg++]
    state().setTime(phase)
    journey.begin(point)
    pause = map.pause
  }

  function visit(key: string, arrived?: () => void, duringActivity = false) {
    if (disposed || crossing || !Object.hasOwn(stops, key)) return
    walkTo(stops[key], interactive(key) ? key : undefined, arrived, duringActivity)
  }

  function world(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    return {
      x: Math.round(left * scale) / scale + ((e.clientX - rect.left) * canvas.width) / (rect.width * scale),
      y: Math.round(top * scale) / scale + ((e.clientY - rect.top) * canvas.height) / (rect.height * scale),
    }
  }

  // Resolve exactly the objects that were on the last presented frame.
  // A withdrawn item must not redirect an old click to its replacement.
  function pick(point: Point): Hit {
    const life = state().life
    if (map.area && life) {
      const sign =
        pieceAt(shown?.places ?? life.places, point) ?? pieceAt(shown?.displays ?? life.displays, point)
      if (sign) return { display: sign }
      const person = life.pick(map.area, point)
      const resident = person && !covered(map.area, person, point, player) ? person : undefined
      let front = resident?.y ?? -Infinity
      let peer: string | undefined
      for (const p of shown?.peers ?? []) {
        if (p.y >= front && !p.actor && hitsWalker(p, point) && !covered(map.area, p, point, player)) {
          front = p.y
          peer = p.id
        }
      }
      if (peer) return { peer }
      if (resident) return { resident }
      if (life.surprises.find(point)) return { soap: point }
    }
    const stop = map.hit(point)
    return stop ? { stop } : { ground: point }
  }

  function interact(hit: Hit) {
    if (disposed || crossing) return
    if ('stop' in hit) return visit(hit.stop)
    if ('ground' in hit) {
      const { x, y } = hit.ground
      walkTo({ x: clamp(x, 0, size.width - 1), y: clamp(y, 0, size.height - 1) })
      return
    }
    const { life, onPerson, onPeer, onCup } = state()
    if (!life) return
    if ('soap' in hit) {
      life.surprises.pop(hit.soap)
      return
    }
    if ('resident' in hit) {
      if (hit.resident.area !== map.area) return
      cancelTrip()
      onPerson?.(hit.resident)
    } else if ('peer' in hit) {
      if (!life.neighbors.some((p) => p.id === hit.peer && p.area === map.area)) return
      cancelTrip()
      onPeer?.(hit.peer)
    } else {
      const sign = hit.display
      const visible = sign.kind === 'place' ? life.places : life.displays
      if (!visible.some((p) => p.key === sign.key && p.kind === sign.kind && p.id === sign.id)) return
      cancelTrip()
      if (sign.kind === 'place')
        window.dispatchEvent(new CustomEvent('town:living', { detail: { tab: 'street', id: sign.id } }))
      else if (sign.mug) onCup?.(sign.id)
      else window.dispatchEvent(new CustomEvent('town:piece', { detail: sign.id }))
    }
  }

  function select(point: Point) {
    interact(pick(point))
  }

  function toggleView() {
    if (!eye || crossing || state().paused || disposed) return
    release()
    // Only the automated sightseeing tour owns its camera. A player's trip
    // and its arrival callback survive every camera transition, even loading.
    if (leg >= 0) cancelTrip()
    eye.toggle()
  }
  // A tap selects a target. Dragging from anywhere on the overhead map
  // steers continuously until that finger leaves the screen.
  let touchPad: { id: number; origin: Point; point: Point; vector?: Point } | undefined
  function click(e: PointerEvent) {
    if (crossing || state().paused || e.button !== 0 || !e.isPrimary) return
    canvas.focus({ preventScroll: true })
    if (eye?.active) {
      eye.pointerDown(e)
      return
    }
    const point = world(e)
    if (e.pointerType === 'touch' && map.area) {
      touchPad = { id: e.pointerId, origin: { x: e.clientX, y: e.clientY }, point }
      canvas.setPointerCapture(e.pointerId)
      return
    }
    selectTap(point, 0)
  }
  function selectTap(point: Point, touch: number) {
    if (eye && hitsWalker(player, point, touch)) {
      toggleView()
      return
    }
    select(point)
  }
  function tap(e: PointerEvent) {
    if (touchPad?.id === e.pointerId) {
      const pad = touchPad
      touchPad = undefined
      if (!pad.vector && !state().paused && !crossing && !eye?.active)
        selectTap(pad.point, (12 * canvas.width) / canvas.clientWidth / scale)
      return
    }
    if (!eye?.active || state().paused || crossing) {
      eye?.cancel()
      return
    }
    const target = eye.pointerUp(e)
    if (target) interact(target)
  }
  const cancelPointer = (e: PointerEvent) => {
    if (touchPad?.id === e.pointerId) touchPad = undefined
    eye?.cancel()
  }
  function hover(e: PointerEvent) {
    if (touchPad?.id === e.pointerId && !state().paused) {
      const x = e.clientX - touchPad.origin.x,
        y = e.clientY - touchPad.origin.y
      if (Math.hypot(x, y) > 10) {
        if (!touchPad.vector) cancelTrip()
        touchPad.vector = { x, y }
      } else if (touchPad.vector) touchPad.vector = { x: 0, y: 0 }
      return
    }
    if (eye?.active) {
      if (!state().paused) eye.pointerMove(e)
      canvas.style.cursor = e.buttons ? 'grabbing' : 'grab'
      return
    }
    const point = world(e)
    canvas.style.cursor =
      (eye && hitsWalker(player, point)) || !('ground' in pick(point)) ? 'pointer' : 'default'
  }

  function keydown(e: KeyboardEvent) {
    if (state().paused || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (eye && e.code === 'KeyV' && !e.repeat) {
      e.preventDefault()
      toggleView()
      return
    }
    if ((eye?.active || preference?.enabled) && e.code === 'Escape') {
      toggleView()
      return
    }
    if (e.key === '+' || e.key === '=') setZoom(desiredZoom + 0.4)
    if (e.key === '-') setZoom(desiredZoom - 0.4)
    if (keys.has(e.code)) {
      e.preventDefault()
      const turnOnly = eye?.active && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
      if (!turnOnly) cancelTrip()
      pressed.add(e.code)
    } else if (e.code === 'KeyF' && !e.repeat) {
      state().life?.surprises.pop()
    } else if (e.code === 'KeyE' && !e.repeat) {
      const action = nearby()
      if (action) visit(action)
    } else if (e.code === 'Escape') {
      cancelTrip()
    }
  }
  const keyup = (e: KeyboardEvent) => pressed.delete(e.code)
  const release = () => {
    touchPad = undefined
    pressed.clear()
    eye?.cancel()
  }
  function advance(held: boolean) {
    if (!held) {
      pressed.delete('touch')
      return
    }
    if (!eye?.active || state().paused) return
    cancelTrip()
    pressed.add('touch')
  }

  function move(dt: number) {
    if (crossing) return
    advanceTour(dt)
    let x = 0,
      y = 0,
      turn = 0,
      manual = false
    for (const code of pressed) {
      if (eye?.active && (code === 'ArrowLeft' || code === 'ArrowRight')) {
        turn += code === 'ArrowLeft' ? -1 : 1
        continue
      }
      manual = true
      if (code === 'touch') y--
      else {
        const [dx, dy] = keys.get(code)!
        x += dx
        y += dy
      }
    }
    if (touchPad?.vector) {
      x = touchPad.vector.x
      y = touchPad.vector.y
      manual = true
    }
    const vector = eye?.active ? eye.move(x, y, turn, dt) : { x, y }
    const speed = leg >= 0 ? map.tourSpeed : map.speed * (manual && eye?.active ? 0.59 : 1)
    const { motion, walked, arrival } = journey.advance(
      dt * speed,
      manual ? vector : undefined,
      reduceMotion.matches,
    )
    updateHeading(player, state().classic ? undefined : motion, dt)
    if (walked) {
      if (!manual && eye?.active) eye.follow(motion, dt)
      placePin()
    }
    // Guided trips and tours can pass through a trail marker without
    // triggering it. Explicit destinations always take priority.
    const action =
      arrival?.stop ??
      (leg < 0 && walked && !journey.active
        ? gates.find((key) => distance(stops[key], player) < 24)
        : undefined)
    if (action) {
      journey.rest()
      updateHeading(player, undefined, dt)
      player.facing = stops[action].facing ?? 'up'
      if (stops[action].to) crossing = true
      else if (eye?.active) eye.focus(action)
      if (arrival?.effect) arrival.effect()
      else state().enter(action)
    }
    const nextHint = journey.active || leg >= 0 ? undefined : nearby()
    if (nextHint !== hint) onHint((hint = nextHint))
  }

  function placePin() {
    mapPin.style.left = (player.x / size.width) * 100 + '%'
    mapPin.style.top = (player.y / size.height) * 100 + '%'
    mapPin.parentElement?.classList.toggle('west-map-low', player.y > 792)
  }
  placePin()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  void map.load(state().classic).then(
    (paint) => {
      if (disposed) return
      onLoad('ready')
      eye?.resume()
      function frame(now: number) {
        raf = requestAnimationFrame(frame)
        // The display clock already paces animation. Dropping frames with a
        // fixed interval halves the rate on many 75–120 Hz displays.
        const dt = last ? clamp((now - last) / 1000, 0, 0.06) : 0
        last = now
        const { paused, me, timeOfDay, life, climate, sound, suspended } = state()
        if (life?.deskRequest && map.area === 'commons' && !journey.destination) {
          walkTo(life.deskRequest)
          life.deskRequest = undefined
        }
        if (life?.meetAt && life.meetAt.area === map.area) {
          walkTo(life.meetAt)
          life.meetAt = undefined
        }
        if (paused) release()
        // A workshop may open immediately while the avatar walks there.
        if (!paused || journey.guided) move(dt)
        if (disposed) return
        if (map.area) sound?.update(map.area, player, timeOfDay, climate, paused, eye?.active ? eye.yaw : 0)
        if (suspended) {
          life?.update(dt, timeOfDay)
          return
        }
        shown =
          life && simulation?.advance(life, player, now, dt, timeOfDay, paused, reduceMotion.matches, climate)
        if (!reduceMotion.matches) time += dt
        else time = 0
        zoom += (desiredZoom - zoom) * (reduceMotion.matches ? 1 : 1 - Math.exp(-12 * dt))
        if (Math.abs(zoom - desiredZoom) < 0.001) zoom = desiredZoom
        camera(dt)
        const target = leg < 0 ? journey.target : undefined
        if (eye?.scene && life && shown) {
          eye.scene.draw(ctx, eye.view(), time, timeOfDay, life, me, target, shown)
        } else {
          ctx.setTransform(scale, 0, 0, scale, -Math.round(left * scale), -Math.round(top * scale))
          paint(ctx, me, shown?.player ?? player, time, timeOfDay, target, life, shown)
          if (shown) {
            drawDisplays(ctx, shown.displays, time)
            drawDisplays(ctx, shown.places, time)
          }
        }
        eye?.blend(ctx, dt)
        if (touchPad?.vector) {
          const { origin, vector } = touchPad
          const length = Math.max(28, Math.hypot(vector.x, vector.y))
          const bounds = canvas.getBoundingClientRect()
          ctx.save()
          ctx.setTransform(canvas.width / bounds.width, 0, 0, canvas.height / bounds.height, 0, 0)
          ctx.translate(origin.x - bounds.left, origin.y - bounds.top)
          ctx.fillStyle = '#30192f77'
          ctx.strokeStyle = '#ffedc9cc'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(0, 0, 38, 0, 2 * Math.PI)
          ctx.fill()
          ctx.stroke()
          ctx.fillStyle = '#ffedc9ee'
          ctx.beginPath()
          ctx.arc((vector.x * 24) / length, (vector.y * 24) / length, 13, 0, 2 * Math.PI)
          ctx.fill()
          ctx.restore()
        }
      }
      frame(performance.now())
      canvas.addEventListener('wheel', wheel, { passive: false })
      canvas.addEventListener('pointerdown', click)
      canvas.addEventListener('pointermove', hover)
      canvas.addEventListener('pointerup', tap)
      canvas.addEventListener('pointercancel', cancelPointer)
      canvas.addEventListener('lostpointercapture', cancelPointer)
      window.addEventListener('keydown', keydown)
      window.addEventListener('keyup', keyup)
      window.addEventListener('blur', release)
    },
    () => {
      if (!disposed) onLoad('failed')
    },
  )

  return {
    visit,
    position: () => ({ x: player.x, y: player.y, facing: player.facing }),
    toggleView,
    advance,
    toggleZoom: () => {
      if (preference?.enabled) eye?.leave()
      autoZoom = desiredZoom <= 1.05
      desiredZoom = autoZoom ? closeZoom() : 1
    },
    select,
    startTour,
    destroy() {
      disposed = true
      state().sound?.pause()
      cancelTrip()
      shown = undefined
      eye?.dispose()
      observer.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('pointerdown', click)
      canvas.removeEventListener('pointermove', hover)
      canvas.removeEventListener('pointerup', tap)
      canvas.removeEventListener('pointercancel', cancelPointer)
      canvas.removeEventListener('lostpointercapture', cancelPointer)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', release)
    },
  }
}
