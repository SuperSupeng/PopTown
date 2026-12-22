import { useEffect, useRef, useState } from 'react'
import './fieldMusic.css'

type Props = { index: number; lang: 'zh' | 'en'; onDiscover: () => void }
type Part = 0 | 1
type Clip = Part | 'pair'
type Frame = { part: Part; progress: number }
type Session = { ctx?: AudioContext; raf?: number }
const colors = ['#ffbd6b', '#71dac0']
const scales = [261.63, 329.63, 392, 523.25]

// Each comparison uses two equal time windows. Only the property in the lesson changes.
function strikes(index: number, part: Part) {
  if (index === 0) return part ? 4 : 2
  if (index === 2) return 4
  return 1
}
function silent(index: number, part: Part, beat: number) {
  return index === 2 && part === 1 && beat === 2
}
function drawPulse(index: number, part: Part, phase: number) {
  if (index !== 3) return Math.sin(phase)
  return part
    ? Math.sin(phase) + 0.48 * Math.sin(2 * phase) + 0.22 * Math.sin(3 * phase)
    : Math.sin(phase) + 0.09 * Math.sin(2 * phase)
}

function soundPart(ctx: AudioContext, index: number, part: Part, start: number, duration: number) {
  const beats = strikes(index, part)
  for (let i = 0; i < beats; i++) {
    if (silent(index, part, i)) continue
    const at = start + (i * duration) / beats
    const len = index === 0 ? 0.09 : index === 2 ? 0.26 : duration - 0.13
    const frequency = index === 0 ? 820 : index === 1 ? (part ? 440 : 220) : index === 2 ? scales[i] : 440
    const overtones = index === 3 ? (part ? [1, 0.48, 0.22] : [1, 0.09]) : [1]
    const gain = ctx.createGain()
    const peak = 0.085 / Math.hypot(...overtones)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(peak, at + (index === 3 && !part ? 0.075 : 0.007))
    if (index === 1 || (index === 3 && !part)) gain.gain.setValueAtTime(peak, at + len * 0.7)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len)
    gain.connect(ctx.destination)
    overtones.forEach((level, j) => {
      const osc = ctx.createOscillator()
      const weight = ctx.createGain()
      weight.gain.value = level
      osc.type = 'sine'
      osc.frequency.value = frequency * (j + 1)
      osc.connect(weight).connect(gain)
      osc.start(at)
      osc.stop(at + len + 0.01)
    })
  }
}

function Dial({ index, frame }: { index: number; frame: Frame | null }) {
  const part = frame?.part ?? 0
  const count = strikes(index, part)
  const pos = (frame?.progress ?? 0) * count
  const beat = Math.min(count - 1, Math.floor(pos))
  const hush = silent(index, part, beat)
  const hit = !!frame && !hush && pos - beat < 0.36
  const tint = colors[part]
  const eye = hit ? 'M18 26H20V29H18Z M30 26H32V29H30Z' : 'M17 27H21V28H17Z M29 27H33V28H29Z'
  return (
    <svg className="field-music-dial" viewBox="0 0 172 51" shapeRendering="crispEdges" aria-hidden>
      <rect width="172" height="51" fill="#2e213d" />
      <path fill="#543756" d="M0 1H172V3H0Z M1 3H3V47H1Z M169 3H171V47H169Z" />
      <path fill="#864e52" d="M0 45H172V48H0Z M0 43H172V44H0Z" />
      <path fill="#ed9b62" d="M0 43H172V44H0Z M8 45H37V46H8Z M119 46H164V47H119Z" />
      <g className="fm-fox" transform={hit ? 'translate(0 -1)' : ''}>
        <path
          fill="#20182e"
          d="M10 34V21H9V8H14V10H18V13H21V16H29V13H32V10H36V8H41V21H40V34H36V38H33V42H16V38H13V34Z"
        />
        <path fill="#db7049" d="M12 20V11H15V14H19V17H31V14H35V11H38V20H40V32H35V36H29V39H21V36H15V32H10V22H12Z" />
        <path fill="#ffa65c" d="M14 22H17V17H33V20H37V25H34V28H29V32H21V28H16V25H14Z" />
        <path fill="#ffdb9f" d="M12 30H20V32H22V30H28V32H30V30H38V34H34V37H30V39H20V37H16V34H12Z" />
        <path fill="#fff1ca" d="M19 34H31V36H27V38H23V36H19Z" />
        <path fill="#351d34" d={eye + ' M23 31H27V33H26V34H24V33H23Z'} />
        <path
          fill="#7fc4b1"
          d="M5 24V14H8V10H13V6H18V4H32V6H37V10H42V14H45V24H42V15H39V12H35V9H30V7H20V9H15V12H11V15H8V24Z"
        />
        <path fill="#242038" d="M5 20H13V35H5V33H3V22H5Z M37 20H45V22H47V33H45V35H37Z" />
        <path fill={tint} d="M6 22H10V33H6Z M40 22H44V33H40Z" />
      </g>
      <path fill="#201831" d="M12 39H21V44H12Z M29 39H38V44H29Z" />
      <path fill="#fff1ca" d="M13 40H20V43H13Z M30 40H37V43H30Z" />
      <path fill="#6d4561" d="M51 7H164V40H51Z" />
      <path fill="#1b2336" d="M53 9H162V38H53Z" />
      {([0, 1] as const).map((row) => {
        const y = 17 + 13 * row
        const active = !!frame && part === row
        const wave = index === 1 || index === 3
        const steps = strikes(index, row)
        return (
          <g key={row} opacity={!frame || active ? 1 : 0.52}>
            <path
              transform={'translate(56 ' + (y - 4) + ')'}
              fill={colors[row]}
              fillRule="evenodd"
              d={
                row === 0
                  ? 'M0 8V2H1V1H2V0H5V1H6V2H7V8H5V6H2V8ZM2 4H5V2H2Z'
                  : 'M0 0H6V1H7V3H6V5H7V7H6V8H0ZM2 2V3H5V2ZM2 5V6H5V5Z'
              }
            />
            <rect x="67" y={y} width="91" height="1" fill="#3f4a60" />
            {wave
              ? Array.from({ length: 88 }, (_, x) => {
                  const phase = (x / 88) * Math.PI * 2 * (index === 1 && row ? 6 : 3)
                  const height = Math.round(drawPulse(index, row, phase) * 4)
                  return <rect key={x} x={68 + x} y={y - height} width="1" height="2" fill={colors[row]} />
                })
              : Array.from({ length: steps }, (_, i) => {
                  const x = 68 + (index === 2 ? i * 23 : (i * 92) / steps)
                  const glow = active && beat === i
                  return silent(index, row, i) ? (
                    <path
                      key={i}
                      transform={'translate(' + x + ' ' + y + ')'}
                      d="M1 -3H6V-1H1ZM1 1H6V3H1Z"
                      fill={glow ? '#fffbe5' : '#9d89a1'}
                    />
                  ) : (
                    <rect
                      key={i}
                      x={x}
                      y={y - (glow ? 5 : 3)}
                      width={glow ? 9 : 7}
                      height={glow ? 10 : 6}
                      fill={glow ? '#fffbe5' : colors[row]}
                    />
                  )
                })}
            {active && (
              <rect x={68 + Math.round((frame?.progress ?? 0) * 90)} y={y - 5} width="1" height="11" fill="#fff8cb" />
            )}
          </g>
        )
      })}
    </svg>
  )
}

export default function FieldMusic(props: Props) {
  return <ListeningBox key={props.index} {...props} />
}

function ListeningBox({ index, lang, onDiscover }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const copy = [
    {
      a: '60 BPM',
      b: '120 BPM',
      intro: t('听两段各两秒的节拍，看看哪一排灯亮得更密。', 'Two seconds each. Count the clicks and lights.'),
      fact: t(
        '每分钟从 60 拍到 120 拍，两拍的间隔从 1 秒变成半秒。',
        'At 120 BPM the gap between clicks halves from one second to half a second.',
      ),
    },
    {
      a: '220 Hz',
      b: '440 Hz',
      intro: t(
        '听两个音，看看音调变高时，波峰之间的距离怎么变。',
        'Hear two pitches. Watch the peaks move closer together.',
      ),
      fact: t(
        '每秒振动次数翻倍，同一个音名就升高了一个八度。',
        'Double the frequency and the pitch rises by one octave.',
      ),
    },
    {
      a: t('四拍齐奏', 'Four notes'),
      b: t('第三拍休止', 'Rest on 3'),
      intro: t(
        '试着跟着小狐狸数到四。第二遍，第三拍只在心里数。',
        'Count with the fox. On the second pass, count beat three silently.',
      ),
      fact: t(
        '第三拍没有声音，却占了完整一拍。第四拍依然准时亮起。',
        'The third beat stays silent for a full beat. The last light still arrives on time.',
      ),
    },
    {
      a: t('笛声', 'Flute'),
      b: t('琴声', 'Piano'),
      intro: t('同样是 440 Hz，听听两种合成音色有什么不同。', 'Compare two synthesized instruments playing 440 Hz.'),
      fact: t(
        '起音、衰减和泛音不同，同一个音也能有两种音色。',
        'Attack, decay and harmonics give the same pitch two different timbres.',
      ),
    },
  ][index]
  const [frame, setFrame] = useState<Frame | null>(null)
  const [clip, choose] = useState<Clip | null>(null)
  const [quiet, mute] = useState(false)
  const [heard, mark] = useState(0)
  const current = useRef<Session | null>(null)
  const report = useRef(onDiscover)
  report.current = onDiscover
  function release() {
    const s = current.current
    current.current = null
    if (s?.raf !== undefined) cancelAnimationFrame(s.raf)
    if (s?.ctx && s.ctx.state !== 'closed') void s.ctx.close().catch(() => {})
  }
  function stop() {
    release()
    choose(null)
    setFrame(null)
  }
  useEffect(() => {
    const pause = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', pause)
    return () => {
      release()
      document.removeEventListener('visibilitychange', pause)
    }
  }, [])
  if (!copy) return null
  async function listen(want: Clip) {
    stop()
    if (want === clip) return
    const session: Session = {}
    current.current = session
    choose(want)
    const parts: Part[] = want === 'pair' ? [0, 1] : [want]
    const duration = index === 0 || index === 2 ? 2 : 1.1
    let time = 0
    try {
      const ctx = new AudioContext()
      session.ctx = ctx
      if (ctx.state === 'suspended') await ctx.resume()
      if (current.current !== session) return
      if (ctx.state !== 'running') throw Error('Audio unavailable')
      time = ctx.currentTime + 0.03
      parts.forEach((part, i) => soundPart(ctx, index, part, time + i * duration, duration))
      mute(false)
    } catch {
      if (current.current !== session) return
      if (session.ctx) void session.ctx.close().catch(() => {})
      session.ctx = undefined
      time = performance.now() / 1000
      mute(true)
    }
    let tick = -1
    function animate() {
      if (current.current !== session) return
      const elapsed = Math.max(0, (session.ctx?.currentTime ?? performance.now() / 1000) - time)
      const partIndex = Math.floor(elapsed / duration)
      if (partIndex >= parts.length) {
        const progress = want === 'pair' ? 3 : heard | (1 << want)
        stop()
        mark(progress)
        if (progress === 3 && heard !== 3) report.current()
        return
      }
      const next = Math.floor(elapsed * 24)
      if (next !== tick) {
        tick = next
        setFrame({ part: parts[partIndex], progress: elapsed / duration - partIndex })
      }
      session.raf = requestAnimationFrame(animate)
    }
    animate()
  }
  return (
    <div className="field-music">
      <Dial index={index} frame={frame} />
      <div className="fm-buttons">
        <button type="button" aria-pressed={clip === 'pair'} onClick={() => void listen('pair')}>
          {clip === 'pair' ? t('■ 停止', '■ Stop') : t('▶ 连听', '▶ Both')}
        </button>
        {([0, 1] as const).map((i) => (
          <button type="button" key={i} aria-pressed={clip === i} onClick={() => void listen(i)}>
            <span>{clip === i ? '■' : heard & (1 << i) ? '✓' : i ? 'B' : 'A'}</span> {i ? copy.b : copy.a}
          </button>
        ))}
      </div>
      <small aria-live="polite">
        {quiet ? t('当前仅显示灯谱。', 'Visual only. ') : ''}
        {heard === 3
          ? copy.fact
          : heard && clip === null
            ? t('再听另一段，就能收下印章。', 'Play the other sound for a stamp.')
            : copy.intro}
      </small>
    </div>
  )
}
