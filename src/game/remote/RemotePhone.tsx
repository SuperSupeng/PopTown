import { useEffect, useRef, useState } from 'react'
import { dial, games, tiltAxes, usePeer, type Cue, type Game, type Packet } from './remotePad'
import RemotePhoto from './RemotePhoto'
import './remote.css'

const signals = {
  stamp: ['收下一枚印章！', 'Stamp collected!'],
  bite: ['咬钩了！抬腕收线', 'A bite! Lift to reel in'],
  catch: ['钓到了！', 'Caught it!'],
  thin: ['杯沿薄了，松手定型', 'Thin rim. Release to hold'],
  done: ['完成！看大屏', 'Done! Look up'],
}
const moves = {
  flight: ['左倾降低，右倾飞高', 'Left to descend, right to rise'],
  frog: ['左倾蓄力，右倾起跳', 'Left to crouch, right to hop'],
  pier: ['轻轻前倾抛竿，等震动再抬腕', 'Tip forward to cast, lift at the bite'],
  wheel: ['按住，左右调宽，前后调高度', 'Hold, tilt sideways for width or forward for height'],
  coffee: ['左右轻摇六次', 'Gently rock side to side six times'],
  vinyl: ['左右倾斜调整唱片速度', 'Tilt left or right to change tempo'],
}
const buttons = {
  flight: ['按住降低 · 松开飞高', 'Hold to dip · Release to rise'],
  frog: ['按住蓄力 · 松开起跳', 'Hold to crouch · Release to hop'],
  pier: ['抛竿 / 收线', 'Cast / Reel'],
  coffee: ['摇一摇', 'Shake'],
  wheel: ['拖动塑形', 'Drag to shape'],
  vinyl: ['滑动变速', 'Slide for tempo'],
}

export default function RemotePhone() {
  const en = new URLSearchParams(location.search).get('lang') === 'en'
  const [code] = useState(() => location.hash.slice(1))
  const [mode, choose] = useState<Game>('flight')
  const [cue, show] = useState<Cue>()
  const { state, send, reconnect, disconnect } = usePeer('phone', code, (packet) => {
    if (packet.type === 'mode' && Object.hasOwn(games, packet.mode)) {
      choose(packet.mode)
      show(undefined)
    } else if (packet.type === 'cue' && Object.hasOwn(signals, packet.cue)) {
      show(packet.cue)
      if (!document.hidden) navigator.vibrate?.(packet.cue === 'bite' ? [45, 70, 45] : 24)
    }
  })
  useEffect(() => {
    const id = setTimeout(() => show(undefined), 2600)
    return () => clearTimeout(id)
  }, [cue])
  const valid = /^[a-f0-9]{36}$/.test(code)
  return (
    <main className="rp-phone" lang={en ? 'en' : 'zh-CN'}>
      <div className="rp-board rp-flow">
        <div className="rp-row">
          <strong>PopTown · {en ? 'Pocket pad' : '口袋手柄'}</strong>
          {state === 'paired' && <button onClick={disconnect}>{en ? 'Disconnect' : '断开'}</button>}
        </div>
        {state === 'paired' ? <>
          <div className="rp-row">
            <strong className="rp-name">{games[mode][Number(en)]}</strong>
            <span role="status">{cue ? signals[cue][Number(en)] : en ? '● Linked' : '● 已连接'}</span>
          </div>
          {mode === 'beads'
            ? <RemotePhoto en={en} submit={(cells) => send({ type: 'beads', cells })} />
            : <Pad key={mode} {...{ mode, en, send }} />}
        </> : state === 'connecting' && valid ? <p>{en ? 'Connecting…' : '配对中…'}</p> : <>
          <h2>{state === 'taken'
            ? en ? 'Another phone is connected' : '已有一部手机连接'
            : en ? 'Scan the code on the main screen' : '请扫大屏上的配对码'}</h2>
          <p>{en ? 'Open the phone controller in town on your computer. Keep it open while you play.' : '在电脑上进入小镇，打开手机手柄。游玩时请保持电脑端手柄页面开启。'}</p>
          {valid && <button className="rp-action" onClick={reconnect}>{en ? 'Try this link again' : '重新连接'}</button>}
          <a href="/town">{en ? 'Go to town' : '进入小镇'} ↗</a>
        </>}
      </div>
    </main>
  )
}

type PadMode = Exclude<Game, 'beads'>
type Point = { x: number; y: number }
function Pad({ mode, en, send }: { mode: PadMode; en: boolean; send: (p: Packet) => boolean }) {
  const [tilt, enable] = useState(false)
  const [notice, warn] = useState('')
  const [held, hold] = useState(false)
  const [view, paint] = useState(50)
  const point = useRef<Point>({ x: 100, y: 50 })
  const zero = useRef<Point | null>(null)
  const pressed = useRef(false)
  const generation = useRef(0)
  const touchUntil = useRef(0)
  const lastDrag = useRef(0)
  const sensorTime = useRef(0)
  const releaseUntil = useRef(0)
  const drag = mode === 'wheel' || mode === 'vinyl'
  const index = Number(en)
  const unavailable = en ? 'Tilt unavailable. Use the touch pad below.' : '未收到倾斜信号，请用触屏按键。'
  function update(p: Point, down: boolean) {
    send({ type: 'input', mode, ...p, pressed: down })
    paint(p.x)
  }
  function reset() {
    generation.current++
    enable(false)
    pressed.current = false
    hold(false)
    zero.current = null
    releaseUntil.current = 0
    point.current = { x: 100, y: 50 }
    paint(50)
    send({ type: 'rest' })
  }
  async function startTilt() {
    reset()
    warn('')
    const id = generation.current
    try {
      if (!window.DeviceOrientationEvent || !window.isSecureContext) throw Error()
      const orientation = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>
      }
      if (orientation.requestPermission && (await orientation.requestPermission()) !== 'granted') throw Error()
      if (generation.current === id && !document.hidden) enable(true)
    } catch {
      if (generation.current === id) warn(unavailable)
    }
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) reset()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      generation.current++
      document.removeEventListener('visibilitychange', hide)
      send({ type: 'rest' })
    }
  }, [])
  useEffect(() => {
    let rotation: number | undefined
    sensorTime.current = 0
    const receive = (e: DeviceOrientationEvent) => {
      if (document.hidden || e.beta == null || e.gamma == null || ![e.beta, e.gamma].every(Number.isFinite)) return
      const angle = window.screen.orientation?.angle ?? window.orientation ?? 0
      const axes = tiltAxes(e.beta, e.gamma, angle)
      if (rotation !== angle || !zero.current) zero.current = axes
      rotation = angle
      point.current = { x: dial(axes.x - zero.current.x), y: dial(axes.y - zero.current.y) }
      sensorTime.current = performance.now()
    }
    if (tilt) window.addEventListener('deviceorientation', receive)
    const timeout = window.setTimeout(() => {
      if (tilt && !sensorTime.current) {
        reset()
        warn(unavailable)
      }
    }, 3000)
    const tick = window.setInterval(() => {
      if (document.hidden) return
      if ((mode === 'flight' || mode === 'frog') && (pressed.current || performance.now() < releaseUntil.current)) {
        update({ x: pressed.current ? 0 : 100, y: 50 }, pressed.current)
        return
      }
      if (!tilt || !sensorTime.current) return
      if (performance.now() - sensorTime.current > 1200) {
        reset()
        warn(unavailable)
        return
      }
      if (mode !== 'wheel' && (pressed.current || performance.now() < touchUntil.current)) return
      update(point.current, pressed.current)
    }, 60)
    return () => {
      clearTimeout(timeout)
      clearInterval(tick)
      window.removeEventListener('deviceorientation', receive)
    }
  }, [tilt])
  function press(p?: Point) {
    pressed.current = true
    hold(true)
    touchUntil.current = performance.now() + 200
    if (!tilt && p && drag) point.current = p
    update(drag ? point.current : { x: 0, y: 0 }, true)
    navigator.vibrate?.(10)
  }
  function release() {
    if (!pressed.current) return
    if (!tilt && drag) update(point.current, true)
    pressed.current = false
    hold(false)
    releaseUntil.current = performance.now() + (tilt ? 200 : 750)
    touchUntil.current = performance.now() + 200
    update(drag ? point.current : { x: 100, y: 50 }, false)
  }
  function position(e: React.PointerEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const percent = (x: number) => Math.round(Math.max(0, Math.min(100, x * 100)))
    return { x: percent((e.clientX - r.left) / r.width), y: percent((e.clientY - r.top) / r.height) }
  }
  return (
    <div className="rp-flow">
      <div className="rp-row">
        <button aria-pressed={!tilt} onClick={() => { reset(); warn('') }}>{en ? 'Touch' : '触屏'}</button>
        <button aria-pressed={tilt} onClick={startTilt}>
          {tilt ? en ? 'Recenter' : '重新校准' : en ? 'Enable tilt' : '开启倾斜'}
        </button>
      </div>
      <small role="status">{notice || (tilt ? moves[mode][index] : en ? 'Hold steady before enabling tilt. Only game commands leave your phone.' : '拿稳手机再开启倾斜。只发送游戏指令，原始角度留在手机。')}</small>
      <div className="rp-track"><i style={{ left: view + '%' }} /></div>
      <button className="rp-pad" aria-pressed={held}
        onPointerDown={(e) => {
          if (!e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          press(position(e))
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary || !drag || !pressed.current || tilt) return
          point.current = position(e)
          if (performance.now() - lastDrag.current < 40) return
          lastDrag.current = performance.now()
          update(point.current, true)
        }}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onBlur={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (!e.repeat && [' ', 'Enter'].includes(e.key)) press() }}
        onKeyUp={release}
        onClick={(e) => {
          if (e.detail === 0 && !pressed.current && performance.now() > touchUntil.current) { press(); release() }
        }}>
        {tilt && mode === 'wheel' ? en ? 'Hold to shape' : '按住塑形' : buttons[mode][index]}
      </button>
    </div>
  )
}
