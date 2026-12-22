import { follow, streetZoom } from './streetCamera'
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
  paused: boolean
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
) {
  const { stops, paths, tour, size, arrival } = map
  const { canWalk, route: plan } = paths
  const closeZoom = () => (map.area ? streetZoom(canvas.clientWidth, canvas.clientHeight) : 1.7)
  let zoom = map.area ? closeZoom() : 1,
    desiredZoom = zoom
  let crossing = false
  const gates = Object.keys(stops).filter((k) => stops[k].to)
  const ctx = canvas.getContext('2d', { alpha: false })!
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const player: Player = { ...arrival, facing: 'right', step: 0 }
  let pending: string | undefined, hint: string | undefined
  let leg = -1,
    pause = 0
  let route: Point[] = []
  let onArrival: (() => void) | undefined
  let guided = false
  const pressed = new Set<string>()
  let scale = 1,
    left = 0,
    top = 0,
    travel = 0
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
    const density = Math.min(window.devicePixelRatio, 2, 2600 / canvas.clientWidth)
    if (!canvas.clientWidth || !canvas.clientHeight) return
    if (map.area && desiredZoom > 1.05) zoom = desiredZoom = closeZoom()
    canvas.width = Math.round(canvas.clientWidth * density)
    canvas.height = Math.round(canvas.clientHeight * density)
    ctx.imageSmoothingQuality = 'medium'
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
    desiredZoom = clamp(next, 1, 2.25)
  }

  function wheel(e: WheelEvent) {
    if (state().paused || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    setZoom(desiredZoom * Math.exp(-e.deltaY * 0.002))
  }

  function walkTo(point: Point, action?: string) {
    leg = -1
    pressed.clear()
    guided = false
    onArrival = undefined
    route = plan(player, point)
    pending = route.length ? action : undefined
  }

  function startTour() {
    guided = false
    onArrival = undefined
    pending = undefined
    route = []
    leg = 0
    pause = 0.7
    state().setTime('day')
  }

  function advanceTour(dt: number) {
    if (leg < 0 || route.length) return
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
    guided = false
    onArrival = undefined
    route = plan(player, point)
    pause = map.pause
  }

  function visit(key: string, arrived?: () => void, duringActivity = false) {
    walkTo(stops[key], interactive(key) ? key : undefined)
    if (!pending) return
    onArrival = arrived
    guided = duringActivity
  }

  function world(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    return {
      x: left + ((e.clientX - rect.left) * canvas.width) / (rect.width * scale),
      y: top + ((e.clientY - rect.top) * canvas.height) / (rect.height * scale),
    }
  }

  function select(point: Point) {
    if (map.area && state().life?.surprises.pop(point)) return
    const sign =
      map.area && (pieceAt(state().life?.places ?? [], point) || pieceAt(state().life?.displays ?? [], point))
    if (sign) {
      pending = undefined
      route = []
      leg = -1
      if (sign.kind === 'place')
        window.dispatchEvent(new CustomEvent('town:living', { detail: { tab: 'street', id: sign.id } }))
      else if (sign.mug) state().onCup?.(sign.id)
      else window.dispatchEvent(new CustomEvent('town:piece', { detail: sign.id }))
      return
    }
    const person = map.area && state().life?.pick(map.area, point)
    if (person) {
      route = []
      pending = undefined
      leg = -1
      state().onPerson?.(person)
      return
    }
    const shop = map.hit(point)
    if (shop) visit(shop)
    else walkTo(point)
  }

  function click(e: PointerEvent) {
    if (crossing || state().paused || e.button !== 0 || !e.isPrimary) return
    canvas.focus({ preventScroll: true })
    select(world(e))
  }

  function hover(e: PointerEvent) {
    const point = world(e)
    canvas.style.cursor =
      map.hit(point) ||
      (map.area &&
        (state().life?.surprises.find(point) ||
          pieceAt(state().life?.places ?? [], point) ||
          pieceAt(state().life?.displays ?? [], point) ||
          state().life?.pick(map.area, point)))
        ? 'pointer'
        : 'default'
  }

  function keydown(e: KeyboardEvent) {
    if (state().paused || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.key === '+' || e.key === '=') setZoom(desiredZoom + 0.4)
    if (e.key === '-') setZoom(desiredZoom - 0.4)
    if (keys.has(e.code)) {
      e.preventDefault()
      leg = -1
      pressed.add(e.code)
      route = []
      pending = undefined
    } else if (e.code === 'KeyF' && !e.repeat) {
      state().life?.surprises.pop()
    } else if (e.code === 'KeyE' && !e.repeat) {
      const action = nearby()
      if (action) visit(action)
    } else if (e.code === 'Escape') {
      leg = -1
      route = []
      pending = undefined
    }
  }
  const keyup = (e: KeyboardEvent) => pressed.delete(e.code)
  const release = () => pressed.clear()

  function move(dt: number) {
    const start = { x: player.x, y: player.y }
    if (crossing) return
    advanceTour(dt)
    let budget = dt * (leg < 0 ? map.speed : map.tourSpeed)
    if (pressed.size) {
      let x = 0,
        y = 0
      for (const code of pressed) {
        const [dx, dy] = keys.get(code)!
        x += dx
        y += dy
      }
      const length = Math.hypot(x, y) || 1
      // Slide against the curb. Short substeps prevent crossing a corner on slow devices.
      while (budget > 0) {
        const d = Math.min(2, budget)
        const nx = player.x + (x * d) / length,
          ny = player.y + (y * d) / length
        if (canWalk(nx, player.y)) player.x = nx
        if (canWalk(player.x, ny)) player.y = ny
        budget -= d
      }
    } else {
      while (route.length && budget > 0) {
        const next = route[0],
          d = distance(player, next)
        if (d <= budget) {
          player.x = next.x
          player.y = next.y
          route.shift()
          budget -= d
        } else {
          player.x += ((next.x - player.x) * budget) / d
          player.y += ((next.y - player.y) * budget) / d
          budget = 0
        }
      }
    }
    const moved = distance(start, player)
    if (moved > 0.05) {
      const dx = player.x - start.x,
        dy = player.y - start.y
      // Keep the current axis on nearly diagonal segments instead of
      // flickering between the front and profile poses at each corner.
      const horizontal = player.facing === 'left' || player.facing === 'right'
      const sideways = Math.abs(dx) > Math.abs(dy) * (horizontal ? 0.85 : 1.15)
      player.facing = sideways ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
      travel += moved
      const gait = travel / map.stride
      player.step = Math.floor(gait + 0.5) % 4
      player.lift = reduceMotion.matches ? 0 : Math.sin(gait * (Math.PI / 2)) ** 2
      placePin()
    } else {
      travel = player.step = player.lift = 0
    }
    // Crossing a marked trail by foot and clicking its sign use one action.
    // Passing near one on a tour or during a guided errand must not interrupt it.
    if (leg < 0 && !pending && moved > 0 && (pressed.size || !route.length)) {
      pending = gates.find((key) => distance(stops[key], player) < 24)
    }
    if (!route.length && pending) {
      const action = pending
      pending = undefined
      player.step = player.lift = 0
      player.facing = stops[action].facing ?? 'up'
      const arrived = onArrival
      onArrival = undefined
      guided = false
      if (stops[action].to) crossing = true
      if (arrived) arrived()
      else state().enter(action)
    }
    const nextHint = route.length || leg >= 0 ? undefined : nearby()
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
  void map.load().then(
    (paint) => {
      if (disposed) return
      onLoad('ready')
      function frame(now: number) {
        raf = requestAnimationFrame(frame)
        // The display clock already paces animation. Dropping frames with a
        // fixed interval halves the rate on many 75–120 Hz displays.
        const dt = last ? clamp((now - last) / 1000, 0, 0.06) : 0
        last = now
        const { paused, me, timeOfDay, life } = state()
        if (life?.deskRequest && map.area === 'commons' && !pending) {
          walkTo(life.deskRequest)
          life.deskRequest = undefined
        }
        if (life?.meetAt && life.meetAt.area === map.area) {
          walkTo(life.meetAt)
          life.meetAt = undefined
        }
        if (paused) release()
        // A workshop may open immediately while the avatar walks there.
        if (!paused || (guided && pending)) move(dt)
        if (life && map.area) {
          life.area = map.area
          life.player = player
          if (!paused) life.surprises.update(dt, player, map.area, reduceMotion.matches)
          life.update(dt, timeOfDay)
        }
        if (!reduceMotion.matches) time += dt
        else time = 0
        zoom += (desiredZoom - zoom) * (reduceMotion.matches ? 1 : 1 - Math.exp(-12 * dt))
        if (Math.abs(zoom - desiredZoom) < 0.001) zoom = desiredZoom
        camera(dt)
        ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale)
        paint(ctx, me, player, time, timeOfDay, leg < 0 ? route.at(-1) : undefined, life)
        if (life && map.area) {
          drawDisplays(ctx, life.displays, time)
          drawDisplays(ctx, life.places, time)
        }
      }
      frame(performance.now())
      canvas.addEventListener('wheel', wheel, { passive: false })
      canvas.addEventListener('pointerdown', click)
      canvas.addEventListener('pointermove', hover)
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
    toggleZoom: () => setZoom(desiredZoom > 1.05 ? 1 : closeZoom()),
    select,
    startTour,
    destroy() {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('pointerdown', click)
      canvas.removeEventListener('pointermove', hover)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', release)
    },
  }
}
