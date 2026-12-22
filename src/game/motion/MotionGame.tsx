import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { type Piece } from '../trails/trailMap'
import { paintMotion } from './motionArt'
import {
  initialRound,
  advance,
  collectLesson,
  controllerHeight,
  interruptRound,
  type Mode,
  type Topic,
} from './motionRound'
import { cardsFor } from './MotionBook'
import { startPose } from './motionPose'
import { wingBadge } from './wingControl'
import WingDesk, { type WingInput } from './WingDesk'
import './motionGame.css'

const topics: Record<Topic, string> = { tide: '海湾观潮', nature: '林间观察', music: '音乐寻踪' }
type Input = 'touch' | 'camera' | 'device'
type Props = {
  lang: Lang
  maker?: boolean
  onReset: () => void
  theme: Topic
  onSave: (piece: Piece) => void
  onBook: (theme: Topic, found: number[]) => void
}

export default function MotionGame({ maker, lang, theme: initial, onSave, onBook, onReset }: Props) {
  const [mode, choose] = useState<Mode>('pushup'),
    [topic, study] = useState<Topic>(initial)
  const [turn, reset] = useState(0)
  const [making, build] = useState(!!maker)
  const restart = () => {
    onReset()
    reset((n) => n + 1)
  }
  function switchMode(next: Mode) {
    if (next !== mode) {
      onReset()
      choose(next)
    }
  }
  if (making)
    return (
      <WingDesk
        back={() => {
          onReset()
          build(false)
        }}
        again={restart}
        swap={() => switchMode(mode === 'pushup' ? 'squat' : 'pushup')}
      >
        {(wing) => (
          <Expedition key={mode + topic + turn} {...{ mode, topic, onSave, onBook, lang, restart, wing }} />
        )}
      </WingDesk>
    )
  return (
    <div className="tr-stack">
      <div className="tr-row">
        <button className="tr-btn" aria-pressed={mode === 'pushup'} onClick={() => switchMode('pushup')}>
          俯卧撑 · 逐浪飞行
        </button>
        <button className="tr-btn" aria-pressed={mode === 'squat'} onClick={() => switchMode('squat')}>
          深蹲 · 蛙跳浮台
        </button>
        <select
          className="tr-field"
          aria-label="游戏主题"
          value={topic}
          onChange={(e) => {
            onReset()
            study(e.target.value as Topic)
          }}
        >
          {(Object.keys(topics) as Topic[]).map((k) => (
            <option value={k} key={k}>
              {topics[k]}
            </option>
          ))}
        </select>
        <button
          className="tr-btn gold"
          onClick={() => {
            onReset()
            build(true)
          }}
        >
          自制体感手柄 ↗
        </button>
      </div>
      <Expedition key={mode + topic + turn} {...{ mode, topic, onSave, onBook, lang }} restart={restart} />
    </div>
  )
}
export function Expedition({
  wing,
  lang,
  mode,
  topic,
  onSave,
  onBook,
  restart,
}: Pick<Props, 'lang'> & Partial<Pick<Props, 'onSave' | 'onBook'>> & {
  wing?: WingInput & { phoneStamp?: () => void }
  mode: Mode
  topic: Topic
  restart: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    container = useRef<HTMLDivElement>(null)
  const height = useRef(1),
    stamp = useRef(0)
  const cards = cardsFor(topic, lang)
  const pad = useRef<HTMLButtonElement>(null),
    lowUntil = useRef(0)
  const [round] = useState(() =>
    initialRound(
      mode,
      topic,
      cards.map((c) => c.label),
    ),
  )
  const [input, control] = useState<Input>('touch')
  const [active, run] = useState(false),
    [signal, track] = useState(false)
  const [score, tally] = useState(0),
    [hint, say] = useState(''),
    [held, hold] = useState(false)
  const [answer, respond] = useState(''),
    [saved, mark] = useState(false)
  const done = score === 4,
    fly = mode === 'pushup'
  const wingHeight = wing?.height
  const playing = wing ? !wing.paused : active
  const canMove = input === 'touch' || signal
  function hand(down: boolean) {
    if (wingHeight || input !== 'touch' || done) return
    if (down) {
      // A tap should also complete the downward stroke on slow displays.
      lowUntil.current = round.frame.time + 0.2
      run(true)
    }
    hold(down)
    height.current = down ? 0 : 1
    // The resting pose is known when a physical button is used.
    round.armed = true
  }
  function pause() {
    run(false)
    height.current = 1
    hold(false)
    track(false)
    lowUntil.current = 0
    interruptRound(round)
  }
  function select(kind: Input) {
    lowUntil.current = 0
    height.current = 1
    stamp.current = 0
    track(false)
    hold(false)
    say('')
    interruptRound(round)
    round.flight = 0
    control(kind)
    run(kind !== 'touch')
  }
  useEffect(() => {
    if (!active || done) return
    const background = () => {
      if (document.hidden) pause()
    }
    document.addEventListener('visibilitychange', background)
    return () => document.removeEventListener('visibilitychange', background)
  }, [active, done])
  useEffect(() => {
    if (!active || done || input === 'touch') return
    let live = true
    function accept(value: number) {
      if (!live || typeof value !== 'number' || !Number.isFinite(value)) return
      height.current = Math.min(1, Math.max(0, value))
      stamp.current = performance.now()
      track(true)
    }
    function lost() {
      if (!live) return
      interruptRound(round)
      track(false)
    }
    let dispose: () => void
    if (input === 'camera') {
      dispose = startPose({
        mode,
        container: container.current!,
        onValue: accept,
        onStatus: (text) => {
          if (live) say(text)
        },
        onLost: lost,
      })
    } else {
      const sensor = (event: Event) => accept((event as CustomEvent).detail?.height)
      window.addEventListener('poptown:motion', sensor)
      const poll = window.setInterval(() => {
        const gamepad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p?.connected)
        if (gamepad) accept(controllerHeight(gamepad))
        if (performance.now() - stamp.current > 600) lost()
      }, 40)
      dispose = () => {
        clearInterval(poll)
        window.removeEventListener('poptown:motion', sensor)
      }
    }
    return () => {
      live = false
      dispose()
      track(false)
    }
  }, [input, mode, active, done, round])
  useEffect(() => {
    if (wingHeight || input !== 'touch' || done) return
    const id = requestAnimationFrame(() => pad.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(id)
  }, [input, done, active, wingHeight])
  useEffect(() => {
    if (wingHeight || input !== 'touch' || done) return
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input,select,textarea,[contenteditable="true"]')) return
      if (target instanceof HTMLElement && target.closest('button:not(.mg-pad)')) return
      event.preventDefault()
      if (event.repeat) return
      hand(event.type === 'keydown')
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onKey, true)
    }
  }, [input, done, wingHeight])
  useEffect(() => {
    let frame = 0,
      prev = performance.now()
    const draw = (now: number) => {
      const f = round.frame
      f.paused = !playing || !canMove || done
      if (wingHeight && f.paused) interruptRound(round)
      // A calibrated neutral pose is also a safe start after switching games.
      if (wingHeight && !f.paused && (wing.phoneStamp || wingHeight.current >= 0.47)) round.armed = true
      const collected = advance(
        round,
        wingHeight?.current ?? (f.time < lowUntil.current ? 0 : height.current),
        (now - prev) / 1000,
      )
      prev = now
      if (collected !== undefined) {
        collectLesson(topic, collected)
        tally(f.score)
        wing?.phoneStamp?.()
        if (f.score === 4) {
          wing?.finish()
          window.dispatchEvent(new CustomEvent('town:completed', { detail: 'gym' }))
        }
      }
      if (canvas.current) paintMotion(canvas.current, f)
      if (!f.paused) frame = requestAnimationFrame(draw)
    }
    draw(prev)
    return () => cancelAnimationFrame(frame)
  }, [playing, canMove, done, round, topic, wingHeight])
  const current = cards[score - 1]
  const instruction = fly
    ? score % 2
      ? '抬高，飞向下一枚印章'
      : '降低，掠过海面的印章'
    : '蹲下蓄力，起身跳向浮台'
  function make() {
    const notes = Array.from({ length: 16 }, (_, i) =>
      i % 4 === 3 ? 0 : 1 + ((Math.floor(i / 4) * 2 + (fly ? i % 2 : i % 4)) % 8),
    )
    onSave?.({
      title: topics[topic] + ' · ' + (fly ? '逐浪飞行' : '蛙跳浮台'),
      text: '四枚知识印章 · ' + cards.map((c) => c.label).join('、') + '。来图书馆，和我一起揭开答案。',
      data: { kind: 'fieldtrip', theme: topic, found: [0, 1, 2, 3], notes, bpm: fly ? 92 : 110 },
    })
    mark(true)
  }
  if (wing?.phoneStamp) {
    const en = lang === 'en'
    return (
      <div className="mg-trip">
        <div className="mg-sky">
          <canvas ref={canvas} width={480} height={224} aria-label={en ? 'Bluewing course' : '蓝翼号海湾探险'} />
        </div>
        <div className="mg-controls">
          <div className="mg-stamps" role="status">
            {cards.map((card, i) => (
              <b data-lit={score > i} key={i}>{score > i ? '✦' : '◇'} {card.label}</b>
            ))}
          </div>
          <strong>
            {done ? en ? 'All four stamps collected!' : '四枚印章都收好啦！'
              : !en ? instruction : !fly ? 'Crouch, then rise to hop' : score % 2 ? 'Fly high' : 'Dip down'}
          </strong>
          {done && <button onClick={restart}>{en ? 'Play again' : '再玩一轮'}</button>}
        </div>
      </div>
    )
  }
  return (
    <div className="mg-trip">
      <div className="mg-sky">
        <canvas ref={canvas} width={480} height={224} aria-label={fly ? '蓝翅鸟穿越海湾' : '小青蛙跳浮台'} />
        <div className="mg-lens" ref={container} />
      </div>
      <div className="mg-controls">
        <div className="mg-stamps" role="status">
          {cards.map((card, i) => (
            <b data-lit={score > i} key={i}>
              {score > i ? '✦' : '◇'} {card.label}
            </b>
          ))}
        </div>
        {done ? (
          <div className="mg-complete">
            <strong>四枚印章都收好啦！</strong> {wing ? '按 A 再玩，按 B 换游戏。' : '镜头和动作输入已停下。'}
          </div>
        ) : wing ? (
          <strong>
            {fly
              ? '逐浪飞行 · ' + (score % 2 ? '压右翼，飞高' : '压左翼，贴近海面')
              : '蛙跳浮台 · 压左翼蓄力，压右翼起跳'}
          </strong>
        ) : (
          <>
            <div className="tr-row">
              <button className="tr-btn" aria-pressed={input === 'touch'} onClick={() => select('touch')}>
                按键 / 触屏
              </button>
              <button
                className="tr-btn"
                aria-pressed={input === 'camera'}
                onClick={() => select(input === 'camera' ? 'touch' : 'camera')}
              >
                {input === 'camera' ? '关闭体感' : '开启摄像头体感'}
              </button>
              <button className="tr-btn" aria-pressed={input === 'device'} onClick={() => select('device')}>
                手柄 / 传感器
              </button>
              <button className="tr-btn" onClick={() => (active ? pause() : run(true))}>
                {active ? '暂停' : input === 'touch' ? '开始' : '重新连接'}
              </button>
              <button className="tr-btn" onClick={restart}>
                重新来
              </button>
            </div>
            {input === 'touch' ? (
              <button
                ref={pad}
                type="button"
                className="mg-pad"
                aria-pressed={held}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  hand(true)
                }}
                onPointerUp={() => hand(false)}
                onPointerCancel={() => hand(false)}
                onLostPointerCapture={() => hand(false)}
                onContextMenu={(e) => e.preventDefault()}
                onBlur={() => hand(false)}
              >
                {fly ? '按住降低，松开飞高' : '按住蹲下，松开起跳'} · 空格键也可以
              </button>
            ) : input === 'camera' ? (
              <small>
                {fly ? '侧对镜头，让肩、肘、手腕和髋部入画。' : '侧对镜头，确保肩、髋、膝和脚踝都入画。'}{' '}
                画面仅在设备上识别，关页或暂停即停。
                <br />
                {active ? hint : '已暂停，镜头已关闭。'}
              </small>
            ) : (
              <small>
                连接标准手柄，按住 A 键或向下推左摇杆。也可让传感器发送高度信号。
                {canMove ? '已连接。' : '等待输入…'}
              </small>
            )}
            <strong>{active && !canMove ? '等你回到画面或连接设备。' : instruction} · 目标会等你</strong>
          </>
        )}
        {current && !wing && (
          <div className="mg-clue">
            <strong>
              {current.label} · {current.clue}
            </strong>
            <div className="tr-row">
              {current.choices.map((s) => (
                <button
                  key={s}
                  className="tr-btn"
                  aria-pressed={answer === score + s}
                  onClick={() => respond(score + s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <small>
              {answer.startsWith(String(score))
                ? (answer === score + current.answer ? '答对了！' : '再看看线索。') + current.why
                : '想一想，或去图书馆慢慢读。'}
            </small>
          </div>
        )}
        {(!wing || done) && (
          <div className="tr-row">
            {done && (
              <>
                <button
                  className="tr-btn go"
                  onClick={() => {
                    if (wing) {
                      onSave?.(wingBadge(fly))
                      mark(true)
                    } else make()
                  }}
                >
                  {saved ? '已生成，下方选去向' : wing ? '把手柄变成拼豆跟宠' : '制成接力卡'}
                </button>
                {!wing && (
                  <button className="tr-btn" onClick={restart}>
                    再玩一轮
                  </button>
                )}
              </>
            )}
            <button
              className="tr-btn"
              onClick={() =>
                onBook?.(
                  topic,
                  Array.from({ length: score }, (_, i) => i),
                )
              }
            >
              图书馆 · 读知识册 →
            </button>
          </div>
        )}
        {!wing && (
          <small>只记录收集到的印章。按自己的节奏玩，随时能切回触屏。公开卡片只包含主题、印章与配乐。</small>
        )}
      </div>
    </div>
  )
}
