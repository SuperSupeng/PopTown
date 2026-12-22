import { useEffect, useRef, useState, type ReactNode } from 'react'
import { connectTilt, serialSupported, type TiltFrame } from './tiltSerial'
import { space } from '../bayIdentity'
import { newWing, STALE_MS, updateWing, wingSteps, type WingKey } from './wingControl'
import './wingDesk.css'

type Connection = 'off' | 'request' | 'demo' | 'usb'
export type WingInput = { height: { current: number }; paused: boolean; finish: () => void }
type Props = { back: () => void; swap: () => void; again: () => void; children: (pad: WingInput) => ReactNode }
const empty = { x: 0, y: 0, a: false, b: false, stage: 0, progress: 0, value: 0.5 }
const tips = ['平放', '压左翼', '压右翼']

function Wing({ degrees = 0, pressed = 0 }: { degrees?: number; pressed?: number }) {
  return (
    <svg viewBox="0 0 220 90" aria-label="蓝翼号纸板手柄" role="img" shapeRendering="crispEdges">
      <path d="M110 42V3H168" stroke="#271f36" strokeWidth="5" fill="none" />
      <path d="M110 42V3H168" stroke="#eda65d" strokeWidth="2" fill="none" />
      <g transform={'rotate(' + degrees + ' 110 45)'}>
        <path
          fill="#373149"
          d="M16 21h45v6h102v-6h41v12h-6v11h-9v10h-12v10h-22v6h-22v6H88v-6H64v-6H41V54H31V44H22V33h-6Z"
        />
        <path fill="#5097bd" d="M20 25h36v6h110v-6h34v6h-7v10h-8v9h-14v9h-23v7H70v-7H45v-9H35v-9h-9V31h-6z" />
        <path fill="#90dcdc" d="M20 25h36v6h110v-6h34v4h-12v6h-19v4H54v-4H35v-4H20Z" />
        <path fill="#3975a1" d="M35 43h26v5h16v5H46v-5H35zM185 43h-26v5h-16v5h31v-5h11z" />
        <path fill="#fff2b0" d="M51 37h5v5h5v5h-5v5h-5v-5h-5v-5h5zM164 37h5v5h5v5h-5v5h-5v-5h-5v-5h5z" />
        <path fill="#483042" d="M74 17h72v56H74z" />
        <path fill="#f9b75f" d="M77 20h66v50H77z" />
        <path fill="#282337" d="M80 23h60v43H80z" />
        <path fill="#cdc4ab" d="M104 15h12v8h-12z" />
        {[0, 1].map((i) => (
          <g key={i} transform={'translate(' + (87 + 46 * i) + ' 43)'}>
            <rect x="-5" y="-5" width="10" height="10" fill="#8d9ba3" />
            <rect x="-3" y="-3" width="6" height="6" fill={pressed & (1 << i) ? '#fd795f' : '#ffdc88'} />
          </g>
        ))}
        {['01010', '11111', '11111', '01110', '00100'].flatMap((s, y) =>
          [...s].map((v, x) => (
            <rect
              key={y * 5 + x}
              x={96 + x * 6}
              y={29 + y * 6}
              width="4"
              height="4"
              fill={v === '1' ? '#ff725f' : '#664056'}
            />
          )),
        )}
        {[84, 97, 110, 123, 136].map((x) => (
          <rect key={x} x={x - 3} y={60} width="6" height="6" fill="#dfaa52" />
        ))}
      </g>
    </svg>
  )
}

export default function WingDesk({ back, swap, again, children }: Props) {
  const [connection, set] = useState<Connection>('off')
  const [message, tell] = useState(''),
    [paused, pause] = useState(false),
    [complete, finish] = useState(false)
  const [frame, show] = useState(empty),
    [alive, signal] = useState(false)
  const calibration = useRef(newWing()),
    height = useRef(0.5)
  const simulated = useRef<TiltFrame>({ ...empty })
  const stop = useRef<() => Promise<void>>(() => Promise.resolve()),
    session = useRef(0)
  const demo = connection === 'demo',
    linked = connection === 'usb' || demo,
    ready = frame.stage === 3
  const press = useRef((_: WingKey) => {})
  press.current = (key) => {
    if (key === 'both') {
      pause(false)
      finish(false)
      again()
      return
    }
    if (key === 'b') {
      pause(false)
      finish(false)
      swap()
      return
    }
    if (complete) {
      again()
      finish(false)
      pause(false)
    } else pause((v) => !v)
  }
  function read(packet: TiltFrame) {
    if (document.hidden) return
    const data = updateWing(calibration.current, packet, performance.now())
    if (data.key) press.current(data.key)
    height.current = data.value
    signal(true)
    show({ ...packet, stage: data.stage, progress: data.progress, value: data.value })
  }
  function disconnect() {
    session.current++
    const close = stop.current
    stop.current = () => Promise.resolve()
    void close().catch(() => {})
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        pause(true)
        signal(false)
      }
    }
    const leave = () => {
      disconnect()
      set('off')
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', leave)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', leave)
      disconnect()
    }
  }, [])
  useEffect(() => {
    if (!linked) return
    const id = window.setInterval(() => {
      if (demo) read(simulated.current)
      if (performance.now() - calibration.current.last > STALE_MS) signal(false)
    }, 50)
    return () => clearInterval(id)
  }, [linked, demo])
  function reset() {
    disconnect()
    show(empty)
    signal(false)
    tell('')
    pause(false)
    finish(false)
    set('off')
    calibration.current = newWing()
    simulated.current = { ...empty }
    height.current = 0.5
    again()
  }
  async function start(real: boolean) {
    reset()
    if (!real) {
      set('demo')
      return
    }
    set('request')
    const id = session.current
    const failed = (reason: string) => {
      if (id !== session.current) return
      reset()
      tell(reason)
    }
    try {
      const close = await connectTilt((data) => {
        if (id === session.current) read(data)
      }, failed)
      if (session.current !== id) {
        await close()
        return
      }
      stop.current = close
      set('usb')
    } catch (e) {
      failed(e instanceof Error ? e.message : '连接未完成，检查数据线后再试一次。')
    }
  }
  const degrees = (ready ? frame.value - 0.5 : Math.max(-0.5, Math.min(0.5, frame.x / 1120))) * 38
  const keys = Number(frame.a) + 2 * Number(frame.b)
  function simulate(key: WingKey) {
    if (!demo) return
    read({ ...simulated.current, a: key !== 'b', b: key !== 'a' })
    read(simulated.current)
  }
  return (
    <div className="tr-stack wing-kit">
      {!linked ? (
        <section className="wk-make">
          <div className="wk-intro">
            <Wing />
            <div>
              <small>海湾造物工坊　/　01</small>
              <h2>蓝翼号 · 纸板体感手柄</h2>
              <p>给一块 micro:bit 装上翅膀。左翼压低，蓝翅鸟就贴着海面飞。换一个游戏，倾斜手柄还能让青蛙起跳。</p>
            </div>
          </div>
          <ol>
            <li>
              <b>剪出机翼</b>
              <p>备好硬纸板、纸胶带、micro:bit V2 和 Micro USB 数据线。把板子固定在中央，灯面朝上。</p>
              <a href={'/controller/build.html?space=' + encodeURIComponent(space)} target="_blank" rel="noopener">
                看图组装 ↗
              </a>
              　
              <a href="/controller/wing.svg" download>
                下载 1:1 图纸
              </a>
            </li>
            <li>
              <b>装入程序</b>
              <p>
                写入会覆盖板上原有程序，请先备份。把 HEX 拖到 MICROBIT
                盘，等它写完。也可以改一改源码，试试自己的想法。
              </p>
              <a href="/controller/poptown.hex" download>
                下载手柄程序
              </a>
              　
              <a href="/controller/poptown.py" download>
                Python 源码
              </a>
            </li>
            <li>
              <b>试飞</b>
              <p>关闭其他串口窗口。点连接，选 micro:bit 对应的串口。照提示摆三个姿势，校准后就能只用手柄玩。</p>
            </li>
          </ol>
          <div className="tr-row">
            <button
              className="tr-btn go"
              disabled={!serialSupported() || connection === 'request'}
              onClick={() => void start(true)}
            >
              {connection === 'request' ? '等待选择串口…' : '连接我的手柄'}
            </button>
            <button className="tr-btn gold" disabled={connection === 'request'} onClick={() => void start(false)}>
              没有板子，先模拟试飞
            </button>
            <button className="tr-btn" onClick={back}>
              回体感乐园
            </button>
          </div>
          {message && <p role="alert">{message}</p>}
          <small>
            {!serialSupported()
              ? '此处无法连接串口。请用电脑 Chrome 或 Edge 打开本机或 HTTPS 地址。'
              : '只在本机读取倾斜和按键。离开工坊自动断开。'}
          </small>
        </section>
      ) : (
        <>
          <div className="wk-bar">
            <span className={demo ? 'wk-demo' : ''}>
              {demo ? '模拟手柄' : 'USB 手柄'} · {alive ? (ready ? '已校准' : '校准中') : '等待信号'}
            </span>
            <b>
              {ready
                ? paused
                  ? '暂停中 · 按 A 继续'
                  : complete
                    ? '按 A 重玩，按 B 换游戏'
                    : '左翼下降 · 右翼上升'
                : wingSteps[frame.stage]}
            </b>
            <button className="tr-btn" onClick={reset}>
              {demo ? '结束模拟' : '断开手柄'}
            </button>
          </div>
          {!alive && !demo && <p role="status">还没收到有效数据。检查板上程序和 USB 连接，信号恢复后继续。</p>}
          {!ready && (
            <section className="wk-cal">
              <Wing degrees={degrees} pressed={keys} />
              <div className="wk-marks">
                {tips.map((t, i) => (
                  <b data-lit={i <= frame.stage} key={t}>
                    {i < frame.stage ? '✓' : i + 1} {t}
                  </b>
                ))}
              </div>
              <progress max={1} value={frame.progress} />
              <strong>
                每个姿势稳住半秒。
                {demo ? '试着按下方左右翼，或拖动滑杆调节幅度。' : 'USB 线朝前，尽量只向左右倾斜。'}
              </strong>
            </section>
          )}
          {ready && children({ height, paused: paused || !alive, finish: () => finish(true) })}
          <div className="wk-panel">
            <div className="wk-meter">
              <span>
                横向加速度 <b>{frame.x} mg</b>
              </span>
              {demo ? (
                <input
                  aria-label="连续模拟倾斜"
                  type="range"
                  min={-900}
                  max={900}
                  step={10}
                  value={frame.x}
                  onChange={(e) => {
                    simulated.current.x = Number(e.target.value)
                    show({ ...frame, x: simulated.current.x })
                  }}
                />
              ) : (
                <span className="wk-gauge">
                  <i style={{ left: (ready ? frame.value : degrees / 38 + 0.5) * 100 + '%' }} />
                </span>
              )}
              <span>{ready ? '高度 ' + Math.round(100 * frame.value) + '%' : '读取中'}</span>
            </div>
            {demo && (
              <div className="tr-row wk-sim">
                {[-560, 0, 560].map((x, i) => (
                  <button
                    key={x}
                    className="tr-btn"
                    aria-pressed={frame.x === x}
                    onClick={() => {
                      simulated.current.x = x
                      read(simulated.current)
                    }}
                  >
                    {['压左翼', '平放', '压右翼'][i]}
                  </button>
                ))}
                <button className="tr-btn" onClick={() => simulate('a')}>
                  A
                </button>
                <button className="tr-btn" onClick={() => simulate('b')}>
                  B
                </button>
                <button className="tr-btn" onClick={() => simulate('both')}>
                  A + B
                </button>
              </div>
            )}
            <small>A 暂停或继续，通关后重玩　·　B 换游戏　·　同时按 A + B 重新校准</small>
            <details>
              <summary>为什么同一块板子，每个人握起来都不一样？</summary>
              <p>
                板子倾斜时，重力在横轴上的分量跟着变化。平放时接近 0 mg，左倾和右倾时符号相反。这里的 1000 mg
                约为一个重力加速度。
              </p>
              <p>
                你测到的三个位置是 {tips.map((t, i) => t + ' ' + (calibration.current.marks[i] ?? '…')).join('、')}{' '}
                mg。游戏把左右两个值分别当作最低和最高。按 A + B 再校准一次，这次只轻轻倾斜，看看手感有什么变化。
              </p>
            </details>
          </div>
        </>
      )}
    </div>
  )
}
