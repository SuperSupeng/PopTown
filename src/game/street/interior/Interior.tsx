import { useEffect, useMemo, useRef, useState } from 'react'
import type { Lang, TimeOfDay, TownActor } from '../../../../shared/street'
import type { Destination } from '../../../packs/districts'
import { defaultDecor, floorplan, roomSize, type Decor } from './layout'
import { actions, replies, Visit } from './visit'
import { RoomMotion, timeLeft, type RoomDay } from './session'
import type { Station } from './rooms'
import RoomControls from './RoomControls'
import './interior.css'

type Props = {
  day: RoomDay
  site: Destination
  label: string
  name?: string
  me: TownActor
  lang: Lang
  phase: TimeOfDay
  decor?: Decor
  paused?: boolean
  onUse(): void
  onExit(): void
  onEdit?(): void
  onShops?(): void
}

const directions: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
}

export default function Interior(props: Props) {
  const { site, label, name, lang, paused, onUse, onExit, onEdit, onShops } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = useRef(props)
  live.current = props
  // The room may receive a fresh network snapshot with identical decor.
  // Keep the visitor and switches until the actual layout or shop changes.
  const style = JSON.stringify(props.decor)
  const play = useMemo(() => new RoomMotion(), [site, name, style])
  const [spot, pick] = useState<Station>()
  const [near, setNear] = useState<Station>()
  const [hover, highlight] = useState<Station>()
  const visit = useMemo(
    () =>
      new Visit(floorplan(site, props.decor ?? (name ? defaultDecor(site) : undefined)), {
        onStation: (s) => {
          if (s?.act === 'make' || s?.act === 'play') {
            window.dispatchEvent(
              new CustomEvent('town:trail', { detail: s.act === 'play' ? { site } : site }),
            )
            return
          }
          play.activate(s)
          pick(s)
        },
        onExit: () => live.current.onExit(),
        onUse: () => live.current.onUse(),
      }),
    [site, name, style],
  )
  const { scene, stations } = visit.plan
  const day = props.day
  const desk = stations.find((s) => s.act === 'work' && s.index === day.seat)
  const suggested = desk ?? stations[0]
  const [action, setAction] = useState<keyof typeof actions>()
  const [message, setMessage] = useState<keyof typeof replies>()
  const [unavailable, setUnavailable] = useState(false)
  const index = lang === 'zh' ? 0 : 1
  const hint = index
    ? 'Tap a prop or move with WASD. E to use or leave, Space to act.'
    : '点地面走动，点物件互动。方向键移动，E 使用或起身，空格操作。'
  useEffect(() => {
    if (paused) return
    const element = canvas.current!
    const ctx = element.getContext('2d')
    if (!ctx) {
      setUnavailable(true)
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const keys = new Set<string>()
    let raf = 0,
      stopped = false,
      then = 0,
      t = 0
    let current: typeof action, last: typeof message, closest: Station | undefined
    setNear(undefined)
    highlight(undefined)
    setAction(visit.action)
    setMessage(visit.message)
    current = visit.action
    last = visit.message
    const blur = () => {
      keys.clear()
      visit.pause()
    }
    // Both tapping the prop and its accessible control perform the same action
    // in the original user gesture, including audio playback on mobile.
    function gesture(n = 0) {
      const controls = element
        .closest('.indoor')
        ?.querySelectorAll<HTMLButtonElement>('.room-dock [data-tap]')
      if (controls?.length) controls[controls.length === 1 ? 0 : n]?.click()
    }
    const down = (event: KeyboardEvent) => {
      if (live.current.paused || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable=true]')
      )
        return
      if (Object.hasOwn(directions, event.code)) {
        if (!event.repeat) keys.add(event.code)
      } else if (
        visit.station &&
        /^Digit[1-8]$/.test(event.code) &&
        ['keys', 'echo'].includes(visit.station.act)
      ) {
        if (!event.repeat) gesture(Number(event.code.slice(-1)) - 1)
      } else if (
        event.code === 'Space' &&
        visit.station &&
        (event.target === element || event.target === document.body)
      ) {
        if (!event.repeat) gesture()
      } else if (event.code === 'KeyE') {
        if (!event.repeat) {
          keys.clear()
          visit.interact()
        }
      } else if (event.code === 'Escape') {
        if (!event.repeat) {
          if (visit.station || visit.seated) visit.interact()
          else live.current.onExit()
        }
      } else return
      event.preventDefault()
      event.stopPropagation()
    }
    const up = (event: KeyboardEvent) => {
      keys.delete(event.code)
    }
    function locate(event: PointerEvent) {
      const bounds = element.getBoundingClientRect()
      const point = {
        x: ((event.clientX - bounds.left) * roomSize.width) / bounds.width,
        y: ((event.clientY - bounds.top) * roomSize.height) / bounds.height,
      }
      return point
    }
    function over(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      const item = visit.plan.select(locate(event))
      highlight(item?.key === 'station' ? item.spot : undefined)
    }
    function out() {
      highlight(undefined)
    }
    function pointer(event: PointerEvent) {
      if (event.button !== 0 || event.isPrimary === false || live.current.paused) return
      const point = locate(event)
      out()
      element.focus({ preventScroll: true })
      keys.clear()
      const hit = visit.plan.select(point)
      const active = visit.station
      if (active && hit?.key === 'station') {
        if (active.act === 'breathe' && hit.spot.act === 'bell') return gesture()
        if (active === hit.spot) {
          const fraction = Math.max(0, Math.min(0.999, (point.x - active.x) / active.width + 0.5))
          if (active.act === 'keys') return gesture(Math.floor(fraction * 8))
          if (active.act === 'listen') return gesture(Math.floor(fraction * 3))
          if (active.act === 'echo') return gesture(Math.floor(fraction * 4))
          if (active.act === 'bead') {
            const col = Math.floor((point.x - active.x + 25) / 10)
            const row = Math.floor((point.y - active.y + 116) / 10)
            if (col >= 0 && col < 5 && row >= 0 && row < 5) {
              const cells = element
                .closest('.indoor')
                ?.querySelectorAll<HTMLButtonElement>('.room-beads button')
              cells?.[row * 5 + col]?.click()
            }
            return
          }
          if (active.act === 'match') {
            const col = Math.max(0, Math.min(3, Math.floor((point.x - active.x + 64) / 32)))
            const row = Math.max(0, Math.min(3, Math.floor((point.y - active.y + 151) / 23)))
            if (Math.abs(point.x - active.x) <= 64 && point.y >= active.y - 151 && point.y < active.y - 59)
              return gesture(row * 4 + col)
            return
          }
          return gesture()
        }
      }
      visit.walk(point, hit)
    }
    element.addEventListener('pointerdown', pointer)
    element.addEventListener('pointermove', over)
    element.addEventListener('pointerleave', out)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', blur)
    // Keep the DOM controls usable while the art module and textures load.
    void import('./paint')
      .then(({ createInteriorPainter }) => {
        if (stopped) return
        setUnavailable(false)
        const paint = createInteriorPainter(site, visit.plan)
        const draw = (now: number) => {
          if (stopped || live.current.paused) return
          const dt = then ? Math.min(0.08, (now - then) / 1000) : 0
          then = now
          if (!reduced.matches) t += dt
          let x = 0,
            y = 0
          for (const key of keys) {
            x += directions[key][0]
            y += directions[key][1]
          }
          visit.advance(dt, x || y ? { x, y } : undefined, reduced.matches)
          if (visit.station) play.seconds += dt
          const next = visit.action
          const nearby = next === 'station' ? visit.plan.nearby(visit.player) : undefined
          const found = nearby?.key === 'station' ? nearby.spot : undefined
          if (found !== closest) setNear((closest = found))
          if (current !== next) setAction((current = next))
          if (last !== visit.message) setMessage((last = visit.message))
          const { me, phase } = live.current
          const { player, journey, active, seated, unlit } = visit
          paint(ctx, {
            player,
            me,
            phase,
            t,
            play,
            day: live.current.day,
            reduced: reduced.matches,
            target: journey.target,
            active,
            seated,
            unlit,
          })
          raf = requestAnimationFrame(draw)
        }
        raf = requestAnimationFrame(draw)
      })
      .catch(() => {
        if (!stopped) setUnavailable(true)
      })
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      blur()
      element.removeEventListener('pointerdown', pointer)
      element.removeEventListener('pointermove', over)
      element.removeEventListener('pointerleave', out)
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', blur)
    }
  }, [site, visit, paused])
  return (
    <section
      hidden={paused}
      className="indoor"
      data-room={scene ? site : undefined}
      aria-label={name || label}
    >
      <header>
        <strong>{name || label}</strong>
        {scene && site === 'office' && (
          <span className="focus-count">
            {day.focused.length + (day.end ? 1 : 0)} {index ? 'focusing' : '人专注中'}{' '}
            {day.end > 0 && timeLeft(day.end - day.now)}
          </span>
        )}
        {onEdit && (
          <button disabled={paused} onClick={onEdit}>
            {index ? 'Decorate' : '布置'}
          </button>
        )}
        {onShops && (
          <button disabled={paused} onClick={onShops}>
            {index ? 'Shops' : '切换店铺'}
          </button>
        )}
        <button disabled={paused} onClick={onExit}>
          {actions.exit[index]}
        </button>
      </header>
      <div className="indoor-frame">
        {unavailable && (
          <span role="status">
            {index ? 'Room unavailable. Activities are still open.' : '室内暂时无法显示，仍可进入店内活动。'}
          </span>
        )}
        <canvas ref={canvas} width={roomSize.width} height={roomSize.height} tabIndex={0} aria-label={hint} />
      </div>
      {scene && !unavailable && (
        <RoomControls
          {...{ play, spot, day, lang, canvas, paused, onUse }}
          move={(s) => visit.approach(s)}
          stations={stations}
        />
      )}
      <footer>
        <div aria-live="polite">
          {message
            ? replies[message][index]
            : hover && !spot
              ? hover.label[index]
              : spot
                ? spot.label[index]
                : (scene?.intro[index] ?? hint)}
        </div>
        {scene && !spot && !unavailable && action !== 'rise' && action !== 'exit' && (
          <button className="room-primary" onClick={() => visit.approach(near ?? suggested)}>
            {near && <kbd>E </kbd>}
            {(near ?? suggested).label[index]}
          </button>
        )}
        {action && action !== 'counter' && action !== 'station' && (
          <button disabled={paused} onClick={() => visit.interact()}>
            <kbd>E</kbd> {actions[action][index]}
          </button>
        )}
        <button disabled={paused} className="indoor-use" onClick={onUse}>
          {action === 'counter' && <kbd>E </kbd>}
          {scene?.activity[index] ?? actions.counter[index]}
        </button>
      </footer>
    </section>
  )
}
