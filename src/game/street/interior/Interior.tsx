import { useEffect, useMemo, useRef, useState } from 'react'
import type { Lang, TimeOfDay, TownActor } from '../../../../shared/street'
import type { Destination } from '../../../packs/districts'
import { floorplan, roomSize, type Decor } from './layout'
import { actions, replies, Visit } from './visit'
import './interior.css'

type Props = {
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
  const visit = useMemo(
    () =>
      new Visit(floorplan(site, props.decor), {
        onExit: () => live.current.onExit(),
        onUse: () => live.current.onUse(),
      }),
    [site, name, style],
  )
  const [action, setAction] = useState<keyof typeof actions>()
  const [message, setMessage] = useState<keyof typeof replies>()
  const [unavailable, setUnavailable] = useState(false)
  const index = lang === 'zh' ? 0 : 1
  const hint = index
    ? 'Tap to walk or use furniture. Move with WASD and interact with E.'
    : '点地面走动，点家具互动。也可用方向键移动、E 互动。'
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
    let current: typeof action, last: typeof message
    setAction(visit.action)
    setMessage(visit.message)
    current = visit.action
    last = visit.message
    const blur = () => {
      keys.clear()
      visit.pause()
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
      } else if (event.code === 'KeyE') {
        if (!event.repeat) {
          keys.clear()
          visit.interact()
        }
      } else if (event.code === 'Escape') {
        if (!event.repeat) live.current.onExit()
      } else return
      event.preventDefault()
      event.stopPropagation()
    }
    const up = (event: KeyboardEvent) => {
      keys.delete(event.code)
    }
    function pointer(event: PointerEvent) {
      if (event.button !== 0 || event.isPrimary === false || live.current.paused) return
      const bounds = element.getBoundingClientRect()
      const point = {
        x: ((event.clientX - bounds.left) * roomSize.width) / bounds.width,
        y: ((event.clientY - bounds.top) * roomSize.height) / bounds.height,
      }
      element.focus({ preventScroll: true })
      keys.clear()
      visit.walk(point)
    }
    element.addEventListener('pointerdown', pointer)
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
          const next = visit.action
          if (current !== next) setAction((current = next))
          if (last !== visit.message) setMessage((last = visit.message))
          const { me, phase } = live.current
          const { player, journey, active, seated, unlit } = visit
          paint(ctx, { player, me, phase, t, target: journey.target, active, seated, unlit })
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
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', blur)
    }
  }, [site, visit, paused])
  return (
    <section hidden={paused} className="indoor" aria-label={name || label}>
      <header>
        <strong>{name || label}</strong>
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
      <footer>
        <div aria-live="polite">{message ? replies[message][index] : hint}</div>
        {action && action !== 'counter' && (
          <button disabled={paused} onClick={() => visit.interact()}>
            <kbd>E</kbd> {actions[action][index]}
          </button>
        )}
        <button disabled={paused} className="indoor-use" onClick={onUse}>
          {action === 'counter' && <kbd>E </kbd>}
          {actions.counter[index]}
        </button>
      </footer>
    </section>
  )
}
