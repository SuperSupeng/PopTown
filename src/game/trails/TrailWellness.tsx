import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { bars, interval, scoreFor, silent, sound, type Score } from './trailScore'
import './trailBenches.css'
import './trailWellness.css'

type Place = 'zen' | 'gym' | 'yoga'
type Props = {
  site: Place
  input?: Record<string, unknown>
  lang: Lang
  onChange: (value: { title: string; text: string; data: Record<string, unknown> }) => void
}
const inks = ['#87cad1', '#ffd989', '#ff9780', '#e8a2d4']
const poses = ['▲', '↑', '↖', '↗']
const petals = [0, 1, 3, 5, 6]

export function valleyPattern(site: Place, score: Score, input?: Record<string, unknown>) {
  const prior = input?.pattern
  const notes = score.notes
  const pattern = notes.map((n, i) => {
    if (input?.origin === site && Array.isArray(prior)) {
      const p = prior[i]
      if (Number.isInteger(p) && p >= (site === 'yoga' ? 1 : 0) && p <= (site === 'gym' ? 2 : 4)) return p
    }
    if (site === 'yoga' && input?.origin === 'zen' && Array.isArray(prior)) {
      const petals = prior.slice(i, i + 4).filter((v) => Number.isInteger(v) && v > 0 && v <= 4)
      if (petals.length) return petals[0]
    }
    if (site === 'gym' && input?.origin === 'yoga' && Array.isArray(prior)) {
      const pose = prior[i - (i % 4)]
      const sequences = [
        [1, 0, 2, 0],
        [1, 2, 0, 0],
        [1, 1, 2, 0],
        [2, 2, 1, 0],
      ]
      if (Number.isInteger(pose) && pose >= 1 && pose <= 4) return sequences[pose - 1][i % 4]
    }
    if (site === 'gym') return score.beat[i] ? (score.beat[i] === 2 ? 2 : 1) : n && i % 2 === 0 ? 1 + (n % 2) : 0
    if (site === 'zen') return n ? 1 + (n % 4) : 0
    const k = i - (i % 4)
    return 1 + ((notes[k] + notes[k + 1] + score.beat[k] + k / 4) % 4)
  })
  if (site === 'yoga') return pattern.map((_, i) => pattern[i - (i % 4)])
  if (site === 'gym' && !pattern.some(Boolean)) return pattern.map((_, i) => (i % 2 ? 0 : 1 + ((i / 2) % 2)))
  return pattern
}

export function valleyGift(site: Place, score: Score, pattern: number[]) {
  // Preserve the upstream melody. Each place edits just one accompaniment.
  const layer =
    site === 'gym'
      ? { beat: pattern }
      : {
          harmony: pattern.map((v, i) => (site === 'zen' ? petals[v] : i % 2 ? 0 : petals[v])),
        }
  return { ...score, ...layer, origin: site, pattern }
}

function Valley({ site }: { site: Place }) {
  return (
    <>
      <path fill={site === 'zen' ? '#665988' : site === 'gym' ? '#f7ac77' : '#83c6cf'} d="M0 0h160v58H0z" />
      <path fill="#ffdf9d" d="M119 5h9v2h3v3h2v8h-2v3h-3v2h-9v-2h-3v-3h-2v-8h2V7h3z" />
      <path fill="#fff2ce" opacity=".7" d="M100 17h7v-2h10v2h18v2h-35zM16 8h12V6h9v2h8v2H16zM38 12h22v1H38z" />
      <path
        fill="#796d8d"
        d="M0 20h9v-3h8v-4h5v3h6v4h7v4h7v3h15v4h18v4h21v-4h7v-4h9v-3h7v-3h6v2h8v3h8v-5h7v-5h5v-5h7v43H0z"
      />
      <path fill="#33585c" d="M0 24h11v3h13v-2h8v4h8v3h10v3h12v3h43v-3h17v-3h16v-3h12v-4h10v31H0z" />
      {[4, 12, 18, 33, 43, 126, 133, 144, 152, 157].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' ' + (i % 3) * 3 + ')'}>
          <path fill="#27464c" d="M0 19h2v5h2v4h2v4H4v2h4v5H-6v-5h3v-2h-1v-4h2v-4h2z" />
          <path fill="#56836d" d="M0 23h2v4H0v3h-3v-2h2v-4h1z" />
        </g>
      ))}
      {site === 'zen' && <path fill="#72b3c0" d="M28 30h9v12h-9zM127 34h4v8h-4z" />}
      <path fill={site === 'gym' ? '#92ab60' : '#42768b'} d="M0 40h160v18H0z" />
      <path
        fill="#b6dfc6"
        opacity=".8"
        d="M3 44h27v1H3zM18 48h25v1H18zM9 54h19v1H9zM114 43h34v1h-34zM128 50h18v1h-18zM46 52h13v1H46z"
      />
      {site === 'gym' && (
        <>
          <path fill="#7b533d" d="M0 44h160v11H0z" />
          <path fill="#e6b770" d="M0 45h160v7H0z" />
          <path fill="#fff1be" d="M149 23h2v22h-2z" />
          <path fill="#e26950" d="M151 23h9v7h-9z" />
        </>
      )}
      {site === 'yoga' && (
        <>
          <path fill="#694435" d="M47 44h66v6H47zM52 50h4v8h-4zM104 50h4v8h-4z" />
          <path fill="#db945d" d="M47 44h66v3H47z" />
          <path fill="#fac275" d="M56 43h48v2H56z" />
        </>
      )}
    </>
  )
}

function Yogi({ pose }: { pose: number }) {
  const lean = pose === 3 ? -24 : pose === 4 ? 24 : 0
  return (
    <g transform="translate(80 31)">
      <path fill="none" stroke="#432e47" strokeWidth="4" d="M-2 0L-5 11h-4M2 0l3 11h4" />
      <g transform={'rotate(' + lean + ')'}>
        <path
          fill="none"
          stroke="#ffce96"
          strokeWidth="3"
          d={pose === 1 ? 'M-4 -8L-10 -1M4 -8L10 -1' : 'M-4 -8L-8 -19L-3 -24M4 -8L8 -19L3 -24'}
        />
        <path fill="#be4756" d="M-5 -10H5V0H-5z" />
        <path fill="#f9926c" d="M-5 -10H5v6H-5z" />
        <path fill="#503046" d="M-5 -12v-7h3v-3h4v3h3v7z" />
        <path fill="#ffd09a" d="M-4 -16h8v5h-8z" />
        <path fill="#573447" d="M-3 -14h2v1h-2zM1 -14h2v1H1z" />
      </g>
    </g>
  )
}

function Sprinter({ slot, foot }: { slot: number; foot: number }) {
  return (
    <g transform={'translate(' + (12 + slot * 9) + ' ' + (foot ? 46 : 48) + ')'}>
      <path
        fill="none"
        stroke="#412a41"
        strokeWidth="3"
        d={
          foot === 1
            ? 'M0 -8L6 -5L4 0M0 -8L-5 -2h-4'
            : foot === 2
              ? 'M0 -8L3 -4L9 -2M0 -8L-4 -5L-5 0'
              : 'M0 -8L3 0M0 -8L-3 0'
        }
      />
      <path fill="#bc474d" d="M-3 -16h7v9h-7z" />
      <path fill="#ffd09a" d="M-3 -22h8v6h-8zM-3 -14h-4v3h4zM4 -15h5v3H4z" />
      <path fill="#4c3140" d="M-5 -24h9v3h-6v4h-3zM3 -20h1v2H3z" />
      <path fill="#ff784e" d="M-5 -22h9v2h-9zM-10 -21h5v2h-5z" />
    </g>
  )
}

function Lotus({ pattern, slot }: { pattern: number[]; slot: number }) {
  const size = 8 + Math.min(slot, 16 - slot) * 1.6
  return (
    <g transform="translate(80 29)">
      <circle fill="#82e6dd" opacity=".25" r={size + 4} />
      <circle fill="#ffedbd" r={size * 0.55} />
      {pattern.map((petal, i) => (
        <g key={i} transform={'rotate(' + i * 22.5 + ') translate(0 -' + (size + 2) + ')'}>
          <path d="M-1 -4h2v2h1v5h-4v-5h1z" fill={i === slot ? '#fffbd2' : petal ? inks[petal - 1] : '#553e67'} />
        </g>
      ))}
    </g>
  )
}

export default function TrailWellness(props: Props) {
  return <Practice key={props.site + JSON.stringify(props.input)} {...props} />
}
function Practice({ site, input, lang, onChange }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const gym = site === 'gym',
    zen = site === 'zen'
  const [score] = useState(() => scoreFor(gym ? 'stage' : 'camp', input))
  const [seed] = useState(() => valleyPattern(site, score, input))
  const [pattern, set] = useState(seed)
  const [slot, seek] = useState(0)
  const [running, run] = useState(false)
  const [finished, finish] = useState(false)
  const [marks, mark] = useState(silent)
  useEffect(() => {
    if (finished && (!gym || marks.includes(1)))
      window.dispatchEvent(new CustomEvent('town:completed', { detail: site }))
  }, [finished, site, gym, marks])
  const [mute, muteAudio] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const patternRef = useRef(pattern)
  patternRef.current = pattern
  const change = useRef(onChange)
  change.current = onChange
  const title = zen
    ? t('瀑下的睡莲', 'Water lilies')
    : gym
      ? t('上坡的脚步', 'Uphill steps')
      : t('临水四式', 'Lake flow')
  const labels = zen
    ? [t('溪水', 'Pool'), t('晨光', 'Sun'), t('枫叶', 'Maple'), t('晚樱', 'Bloom')]
    : gym
      ? [t('左脚', 'Left'), t('右脚', 'Right')]
      : [t('山式', 'Stand'), t('上举', 'Reach'), t('左倾', 'Left'), t('右倾', 'Right')]
  const total = seed.filter(Boolean).length
  const hits = marks.filter((n) => n === 1).length
  const text = zen
    ? t(
        '水面亮起了 ' + pattern.filter(Boolean).length + ' 瓣花。',
        pattern.filter(Boolean).length + ' petals glow on the water.',
      )
    : gym
      ? t(
          '沿着山脊走了 ' + pattern.filter(Boolean).length + ' 步。',
          pattern.filter(Boolean).length + ' steps along the ridge.',
        )
      : pattern
          .filter((_, i) => i % 4 === 0)
          .map((p) => labels[p - 1])
          .join(' · ')
  useEffect(() => {
    change.current({ title, text, data: valleyGift(site, score, pattern) })
  }, [title, text, site, score, pattern])

  function close() {
    if (audio.current) void audio.current.close().catch(() => {})
    audio.current = null
  }
  function ring(n: number, foot = false) {
    if (!n || mute) return
    try {
      const ctx = audio.current ?? (audio.current = new AudioContext())
      if (ctx.state === 'suspended')
        void ctx.resume().catch(() => {
          if (ctx === audio.current) muteAudio(true)
        })
      sound(ctx, score, foot ? 'beat' : 'harmony', n)
    } catch {
      muteAudio(true)
    }
  }
  useEffect(() => {
    const quiet = () => {
      if (document.hidden) {
        run(false)
        close()
      }
    }
    document.addEventListener('visibilitychange', quiet)
    return () => {
      document.removeEventListener('visibilitychange', quiet)
      close()
    }
  }, [])
  const period = interval(score.bpm) * 2
  function tick(i: number) {
    seek(i)
    ring(score.notes[i] || score.harmony[i] || 1)
    if (gym && seed[i]) ring(3, true)
    if (!gym) ring(petals[patternRef.current[i]])
  }
  useEffect(() => {
    if (!running) return
    const start = performance.now()
    let last = 0
    const timer = window.setInterval(() => {
      const next = Math.floor((performance.now() - start) / period)
      if (next >= bars) {
        run(false)
        finish(true)
        return
      }
      if (next !== last) {
        tick(next)
        last = next
      }
    }, 40)
    return () => window.clearInterval(timer)
  }, [running, period])
  function play() {
    if (running) {
      run(false)
      close()
      return
    }
    mark(silent())
    finish(false)
    tick(0)
    run(true)
  }
  function write(value: number) {
    const next = pattern.slice()
    if (site === 'yoga') next.fill(value, slot - (slot % 4), slot - (slot % 4) + 4)
    else next[slot] = value
    if (gym && running) {
      const result = marks.slice()
      result[slot] = value === seed[slot] ? 1 : -1
      mark(result)
    }
    set(next)
    if (value) ring(gym ? value : petals[value], gym)
    if (!running) {
      finish(false)
      seek((slot + (site === 'yoga' ? 4 : 1)) % bars)
    }
  }
  const hint = gym
    ? t(
        '跟着亮格踩左脚或右脚，空拍歇一歇。也能直接编步子，脚步会变成鼓点。',
        'Match each lit step or compose your own. Your footsteps become drums.',
      )
    : zen
      ? t(
          '跟着花朵开合，自在呼吸。点颜色添花瓣，下一位可以听到花的和声。',
          'Breathe at your own pace as the flower opens. Add colored petals to build a harmony.',
        )
      : t(
          '选四个动作串成一套，随旋律练一遍。每一式都能为原曲添一层和声。',
          'Choose four poses and flow with the music. Each pose adds its own harmony.',
        )
  const cue = finished
    ? t('一圈完成', 'Round complete')
    : zen
      ? slot < 8
        ? t('花开 · 吸气', 'Open · In')
        : t('花合 · 呼气', 'Close · Out')
      : gym
        ? seed[slot]
          ? labels[seed[slot] - 1]
          : t('休息', 'Rest')
        : labels[pattern[slot] - 1]
  return (
    <section className={'valley-song vs-' + site} aria-label={title}>
      <div className="vs-window">
        <svg viewBox="0 0 160 58" shapeRendering="crispEdges" aria-hidden="true">
          <Valley site={site} />
          {zen ? (
            <Lotus slot={slot} pattern={pattern} />
          ) : gym ? (
            <Sprinter slot={slot} foot={running && marks[slot] === 0 ? 0 : pattern[slot]} />
          ) : (
            <Yogi pose={pattern[slot]} />
          )}
        </svg>
        <div>
          <b>{cue}</b>
          <span>
            {gym ? t('踩中 ', 'Hits ') + hits + '/' + total + ' · ' : ''}
            {slot + 1}/16
          </span>
        </div>
      </div>
      {site === 'yoga' && input?.origin === 'zen' && (
        <small>{t('每四拍的第一瓣花决定下一式。', 'The first petal in each four beats sets a pose.')}</small>
      )}
      {gym && input?.origin === 'yoga' && (
        <small>{t('左倾从左脚开始，右倾从右脚开始。', 'Each lean leads with the foot on that side.')}</small>
      )}
      <small>{hint}</small>
      <div className="vs-strip">
        {pattern.map((p, i) => {
          if (site === 'yoga' && i % 4) return null
          const show = gym && running && !marks[i] ? seed[i] : p
          return (
            <button
              key={i}
              type="button"
              disabled={running}
              aria-label={i + 1 + ' ' + (show ? labels[show - 1] : t('空拍', 'Rest'))}
              aria-pressed={site === 'yoga' ? i === slot - (slot % 4) : i === slot}
              className={gym && marks[i] ? (marks[i] === 1 ? 'hit' : 'miss') : ''}
              onClick={() => {
                seek(i)
                finish(false)
              }}
            >
              {zen ? (
                <i style={{ background: show ? inks[show - 1] : 'transparent' }} />
              ) : gym ? (
                ['·', '←', '→'][show]
              ) : (
                poses[show - 1] + ' ' + labels[show - 1]
              )}
            </button>
          )
        })}
      </div>
      <div className="vs-actions">
        {labels.map((l, i) => (
          <button key={i} type="button" onClick={() => write(i + 1)}>
            {zen ? <i style={{ background: inks[i] }} /> : gym ? i ? '→ ' : '← ' : poses[i] + ' '}
            {l}
          </button>
        ))}
      </div>
      <div className="vs-actions vs-tools">
        <button type="button" onClick={play}>
          {running ? t('■ 停止', '■ Stop') : t('▶ 跟一圈', '▶ Start')}
        </button>
        {site === 'yoga' ? (
          <button
            type="button"
            disabled={running}
            onClick={() => {
              set([
                ...pattern.slice(0, 8),
                ...pattern
                  .slice(0, 8)
                  .reverse()
                  .map((n) => (n > 2 ? 7 - n : n)),
              ])
              seek(8)
              finish(false)
            }}
          >
            {t('镜像后半', 'Mirror')}
          </button>
        ) : (
          <button type="button" disabled={running} onClick={() => write(0)}>
            {t('留空', 'Rest')}
          </button>
        )}
        <button
          type="button"
          disabled={running}
          onClick={() => {
            set(seed)
            mark(silent())
            seek(0)
            finish(false)
          }}
        >
          {t('重来', 'Reset')}
        </button>
        <button
          type="button"
          disabled={running}
          onClick={() => {
            if (!mute) close()
            muteAudio(!mute)
          }}
        >
          {mute ? t('开启声音', 'Sound on') : t('静音', 'Mute')}
        </button>
      </div>
    </section>
  )
}
