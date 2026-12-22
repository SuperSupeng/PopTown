import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { Expedition } from '../motion/MotionGame'
import { useKeepsakes } from '../TownKeepsakes'
import { loadCupPainter } from '../keepsakes'
import { space } from '../bayIdentity'
import { loadShelf, type Item } from '../trails/trailMap'
import { interval, scoreFor, sound } from '../trails/trailScore'
import { type Control, type Cue, type Game, type Packet } from './remotePad'
import { decodeGrid } from './remotePixels'
import RemotePhoto, { PixelPreview } from './RemotePhoto'
import { STALE_MS } from '../motion/wingControl'

type Listener = (value: Control | null) => void
type Props = {
  mode: Game
  controller: RefObject<Listener>
  en: boolean
  send: (packet: Packet) => boolean
  close: () => void
  cells: string
  setCells: (value: string) => void
}
type Station = Pick<Props, 'controller' | 'en' | 'close'> & { cue: (name: Cue) => void }

export function RemoteGames(props: Props) {
  const { mode, send } = props
  const cue = useCallback((cue: Cue) => { send({ type: 'cue', cue }) }, [send])
  switch (mode) {
    case 'flight':
    case 'frog':
      return <Flight {...props} cue={cue} fly={mode === 'flight'} />
    case 'wheel':
      return <Wheel {...props} cue={cue} />
    case 'pier':
      return <Pier {...props} cue={cue} />
    case 'coffee':
      return <Shaker {...props} cue={cue} />
    case 'vinyl':
      return <Turntable {...props} cue={cue} />
    case 'beads':
      return <Beads {...props} />
  }
}

function useControls(controller: RefObject<Listener>, receive: Listener) {
  const latest = useRef(receive)
  latest.current = receive
  useEffect(() => {
    controller.current = (value) => latest.current(value)
    return () => { controller.current = () => {} }
  }, [controller])
}

function Flight({ fly, en, controller, cue }: Station & { fly: boolean }) {
  const height = useRef(1)
  const stamp = useRef(0)
  const held = useRef(false)
  const local = useRef(false)
  const lowUntil = useRef(0)
  const requested = useRef(1)
  const [turn, restart] = useState(0)
  const [paused, pause] = useState(true)
  function stop() {
    held.current = false
    local.current = false
    stamp.current = 0
    lowUntil.current = 0
    height.current = 1
    pause(true)
  }
  function move(value: number, press: boolean) {
    stamp.current = performance.now()
    requested.current = value
    if (press && !lowUntil.current) lowUntil.current = stamp.current + 195
    if (press || stamp.current >= lowUntil.current) height.current = value
    pause(false)
  }
  useControls(controller, (value) => {
    if (!value) return stop()
    local.current = false
    move(value.x / 100, value.pressed)
  })
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = performance.now()
      if (!stamp.current) return
      if (!held.current && now - stamp.current > (local.current ? 1200 : STALE_MS)) stop()
      else if (!held.current && lowUntil.current && now >= lowUntil.current && requested.current > 0) {
        lowUntil.current = 0
        height.current = requested.current
      }
    }, 30)
    return () => clearInterval(timer)
  }, [])
  function hold() {
    held.current = true
    local.current = true
    move(0, true)
  }
  function release() {
    if (!held.current) return
    held.current = false
    move(1, false)
  }
  return (
    <div className="rp-flow">
      <Expedition key={turn} lang={en ? 'en' : 'zh'} topic="tide" mode={fly ? 'pushup' : 'squat'}
        restart={() => { stop(); restart((i) => i + 1) }}
        wing={{ height, paused, finish: () => cue('done'), phoneStamp: () => cue('stamp') }} />
      <button className="rp-action rp-hold" onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        hold()
      }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onBlur={release}
        onKeyDown={(e) => { if (!e.repeat && [' ', 'Enter'].includes(e.key)) hold() }}
        onKeyUp={release}>
        {fly ? en ? 'Hold to dive · Release to rise' : '按住降低 · 松开飞高' : en ? 'Hold to crouch · Release to hop' : '按住蓄力 · 松开起跳'}
      </button>
    </div>
  )
}

const original = { rim: 25, belly: 29, tall: 49, glaze: 0, stamp: 0, lean: 0, dent: 0 }
function Wheel({ en, controller, close, cue }: Station) {
  const [shape, shapeCup] = useState(original)
  const [handle, pick] = useState<'rim' | 'belly'>('rim')
  const [notice, tell] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const pressed = useRef(false)
  const lastThin = useRef(0)
  const [undo, remember] = useState<typeof original>()
  useEffect(() => {
    let live = true
    void loadCupPainter().then(() => {
      if (canvas.current && live) window.Pottery?.paint(canvas.current, shape)
    }).catch(() => tell(en ? 'Cup art unavailable.' : '暂时无法显示杯子。'))
    return () => { live = false }
  }, [shape])
  useControls(controller, (value) => {
    if (!value?.pressed) {
      pressed.current = false
      return
    }
    if (!pressed.current) remember(shape)
    pressed.current = true
    const { x, y } = value
    const width = handle === 'rim' ? 18 + Math.round(13 * x / 100) : 19 + Math.round(14 * x / 100)
    shapeCup({ ...shape, [handle]: width, tall: 57 - Math.round(19 * y / 100), lean: Math.round((x - 50) / 11) })
    if (width <= 20 && Date.now() - lastThin.current > 1000) {
      lastThin.current = Date.now()
      cue('thin')
    }
  })
  function kiln() {
    try {
      if (localStorage.getItem('poptown.kiln.' + space)) {
        tell(en ? 'A cup is already in the kiln. Finish that cup before transferring this one.' : '陶窑里还有一只杯子，请先取出。')
        return
      }
      sessionStorage.setItem('poptown.remote.shape.' + space, JSON.stringify(shape))
      close()
      window.dispatchEvent(new CustomEvent('town:cup', { detail: 'make' }))
    } catch {
      tell(en ? 'Storage unavailable. Allow session storage to transfer.' : '请允许本机暂存后再转入陶轮。')
    }
  }
  return (
    <div className="rp-stage">
      <canvas className="rp-cup" ref={canvas} width="96" height="80" aria-label={en ? 'Pottery' : '陶轮'} />
      <div className="rp-flow">
        <strong>{en ? 'Hold the phone pad to shape' : '按住手机面板，倾斜或拖动塑形'}</strong>
        <div className="rp-row">
          <button aria-pressed={handle === 'rim'} onClick={() => pick('rim')}>{en ? 'Rim' : '杯口'}</button>
          <button aria-pressed={handle === 'belly'} onClick={() => pick('belly')}>{en ? 'Belly' : '杯身'}</button>
          <button onClick={() => shapeCup({ ...shape, glaze: (shape.glaze + 1) % 6 })}>{en ? 'Glaze' : '换釉色'}</button>
        </div>
        <label>{en ? 'Width' : '宽度'}
          <input type="range" min={handle === 'rim' ? 18 : 19} max={handle === 'rim' ? 31 : 33}
            value={shape[handle]} onChange={(e) => shapeCup({ ...shape, [handle]: Number(e.target.value) })} />
        </label>
        <label>{en ? 'Height' : '高度'}<input type="range" min="38" max="57" value={shape.tall}
          onChange={(e) => shapeCup({ ...shape, tall: Number(e.target.value) })} /></label>
        <div className="rp-row">
          <button disabled={!undo} onClick={() => { if (undo) shapeCup(undo); remember(undefined) }}>{en ? 'Undo' : '撤销'}</button>
          <button className="rp-action" onClick={kiln}>{en ? 'Continue in pottery' : '去陶艺馆入窑'} ↗</button>
        </div>
        {notice && <small role="status">{notice}</small>}
      </div>
    </div>
  )
}

type Phase = 'ready' | 'cast' | 'bite' | 'caught'
function Pier({ controller, en, close, cue }: Station) {
  const [phase, change] = useState<Phase>('ready')
  const [bottle, find] = useState<Item>()
  const [fish, catchFish] = useState(0)
  const [round, count] = useState(0)
  const pressed = useRef(false)
  const armed = useRef(true)
  const catches = en ? ['Coral goby', 'Sunrise puffer', 'Blue starfish'] : ['珊瑚虾虎鱼', '日出河豚', '蓝海星']
  function cast() {
    if (phase === 'cast') return
    if (phase === 'bite') {
      cue('catch')
      change('caught')
      count((i) => i + 1)
      window.dispatchEvent(new CustomEvent('town:completed', { detail: 'pier' }))
    } else {
      change('cast')
      find(undefined)
      catchFish(Math.floor(Math.random() * catches.length))
    }
  }
  useEffect(() => {
    if (phase !== 'cast') return
    let live = true
    void loadShelf().then(({ items }) => {
      const bottles = items.filter((item) => item.kind === 'bottle' && !item.local && item.text)
      if (live && bottles.length) find(bottles[Math.floor(Math.random() * bottles.length)])
    }).catch(() => {})
    const timer = window.setTimeout(() => {
      change('bite')
      cue('bite')
    }, 1500 + Math.random() * 1900)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [phase, cue])
  useControls(controller, (value) => {
    if (!value) {
      pressed.current = false
      armed.current = true
      return
    }
    const edge = value.pressed && !pressed.current
    pressed.current = value.pressed
    if (edge) return cast()
    if (value.pressed || phase === 'cast') return
    if (value.y > 33 && value.y < 67) armed.current = true
    if (!armed.current) return
    if (phase === 'bite' ? value.y > 78 : value.y < 22) {
      armed.current = false
      cast()
    }
  })
  const status = {
    ready: en ? 'Tip forward or tap to cast.' : '轻轻前倾，或点一下抛竿。',
    cast: en ? 'Watch the float…' : '海风吹过，等一等…',
    bite: en ? 'A bite! Lift or tap to reel.' : '有鱼咬钩！抬腕收线。',
    caught: bottle ? '✉ ' + bottle.title : '✦ ' + catches[fish],
  }
  return (
    <div className="rp-flow">
      <div className="rp-water" data-phase={phase}>
        <span aria-hidden="true" />
        <strong role="status">{status[phase]}</strong>
      </div>
      {phase === 'caught' && bottle && <div className="rp-flow">
        <small>{bottle.text}</small>
        <button onClick={() => {
          close()
          window.dispatchEvent(new CustomEvent('town:piece', { detail: bottle.id }))
        }}>{en ? 'Open this bottle' : '打开这只漂流瓶'} ↗</button>
      </div>}
      <button className="rp-action" onClick={cast} disabled={phase === 'cast'}>
        {phase === 'bite' ? en ? 'Reel in' : '收线' : en ? 'Cast' : '抛竿'} · {round}
      </button>
    </div>
  )
}

function Shaker({ en, controller, cue, close }: Station) {
  const [amount, fill] = useState(0)
  const edge = useRef(0)
  const held = useRef(false)
  function shake() {
    if (amount >= 6) return
    const done = amount === 5
    fill(amount + 1)
    cue(done ? 'done' : 'stamp')
    if (done) window.dispatchEvent(new CustomEvent('town:completed', { detail: 'coffee' }))
  }
  useControls(controller, (value) => {
    if (!value) {
      edge.current = 0
      held.current = false
      return
    }
    if (value.pressed && !held.current) shake()
    else if (!value.pressed && !held.current) {
      const tilt = value.x < 22 ? -1 : value.x > 78 ? 1 : 0
      if (tilt && edge.current !== tilt) {
        edge.current = tilt
        shake()
      }
    }
    held.current = value.pressed
  })
  return (
    <div className="rp-stage">
      <div className="rp-glass" style={{ transform: 'rotate(' + (amount % 2 ? 8 : -5) + 'deg)' }}>
        <i style={{ height: 20 + amount * 12 + '%' }} />
      </div>
      <div className="rp-flow">
        <strong>{en ? 'Iced coconut latte' : '冰生椰拿铁'} · {amount}/6</strong>
        {amount < 6 ? <>
          <small>{en ? 'Gently rock the phone or tap to shake.' : '左右轻轻晃动手机，也可以点一下摇一次。'}</small>
          <button className="rp-action" onClick={shake}>{en ? 'Shake' : '摇一摇'}</button>
        </> : <>
          <button className="rp-action" onClick={() => {
            close()
            window.dispatchEvent(new CustomEvent('town:trail', { detail: 'coffee' }))
          }}>{en ? 'Draw latte art' : '去晴光咖啡画拉花'} ↗</button>
          <button onClick={() => fill(0)}>{en ? 'Another round' : '再来一杯'}</button>
        </>}
      </div>
    </div>
  )
}

function Turntable({ controller, en }: Station) {
  const [tempo, spin] = useState(96)
  const [playing, play] = useState(false)
  const [silent, fail] = useState(false)
  const bpm = useRef(tempo)
  bpm.current = tempo
  const audio = useRef<AudioContext | null>(null)
  useControls(controller, (value) => {
    if (value) spin(64 + Math.round(value.x * 0.72))
  })
  function start() {
    if (playing) return play(false)
    try {
      audio.current ??= new AudioContext()
      void audio.current.resume().then(() => play(true)).catch(() => fail(true))
    } catch {
      fail(true)
    }
  }
  useEffect(() => () => { void audio.current?.close() }, [])
  useEffect(() => {
    if (!playing || !audio.current) return
    const ctx = audio.current
    const score = scoreFor('stage')
    let i = 0, timer = 0
    function beat() {
      if (document.hidden) return play(false)
      sound(ctx, score, 'notes', score.notes[i])
      sound(ctx, score, 'beat', score.beat[i])
      i = (i + 1) % 16
      timer = window.setTimeout(beat, interval(bpm.current))
    }
    beat()
    return () => clearTimeout(timer)
  }, [playing])
  return (
    <div className="rp-stage">
      <div className="rp-disc" style={{ animationDuration: 240 / tempo + 's', animationPlayState: playing ? 'running' : 'paused' }} />
      <div className="rp-flow">
        <strong>{en ? 'Harbor groove' : '晚风唱片'} · {tempo} BPM</strong>
        <small>{en ? 'Press play, then slide or tilt to set the tempo.' : '先点播放，再在手机上滑动或左右倾斜变速。'}</small>
        <input aria-label="BPM" type="range" min="64" max="136" value={tempo} onChange={(e) => spin(Number(e.target.value))} />
        <button className="rp-action" onClick={start}>{playing ? en ? 'Stop' : '停下' : en ? 'Play' : '播放'}</button>
        {silent && <small>{en ? 'Audio unavailable.' : '当前设备无法播放声音。'}</small>}
      </div>
    </div>
  )
}

function Beads({ cells, setCells, en, close }: Props) {
  const grid = decodeGrid(cells)
  return (
    <div className="rp-flow">
      {grid && <Pattern key={cells} {...{ en, close, grid }} />}
      <RemotePhoto en={en} submit={(value) => { setCells(value); return true }} />
    </div>
  )
}
function Pattern({ grid, en, close }: { grid: string[]; en: boolean; close: () => void }) {
  const keep = useKeepsakes()
  const [message, tell] = useState('')
  const [posting, busy] = useState(false)
  const [id, save] = useState('')
  const title = en ? 'Tiny handmade friend' : '掌心里的手作朋友'
  async function publish() {
    if (posting || id) return
    busy(true)
    try {
      const result = await loadShelf({
        action: 'post', from: 'beads', to: 'photo', kind: 'beads', title,
        author: '', text: en ? 'Add me to a postcard.' : '请把我印在下一张明信片上。',
        data: { kind: 'beads', grid },
      })
      save(result.mine[0].id)
      window.dispatchEvent(new Event('town:trail-changed'))
      tell(en ? 'Posted to the photo studio.' : '已送到照相馆。')
    } catch {
      tell(en ? 'Could not publish. Try again.' : '暂时无法公开发送，请重试。')
    } finally {
      busy(false)
    }
  }
  return (
    <div className="rp-stage">
      <PixelPreview grid={grid} />
      <div className="rp-flow">
        <strong>{title}</strong>
        <small>{en ? 'Private preview. A pet is visible in town. A public pattern can be reused by other players.' : '当前仅预览。带上跟宠后同镇玩家可以看到它，公开接力后别人还能用图案继续创作。'}</small>
        {keep?.enabled && <button className="rp-action" onClick={() => {
          keep.adopt({ title, grid })
          close()
        }}>{en ? 'Wear as pet' : '带着跟宠回街上'}</button>}
        {id ? <button onClick={() => {
          close()
          window.dispatchEvent(new CustomEvent('town:piece', { detail: id }))
        }}>{en ? 'Open pattern' : '打开接力作品'} ↗</button> :
          <button disabled={posting} onClick={publish}>{en ? 'Post publicly to photo studio' : '公开接力到照相馆'}</button>}
        {message && <small role="status">{message}</small>}
      </div>
    </div>
  )
}
