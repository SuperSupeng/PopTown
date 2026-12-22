import { imprint, relayNotes } from './trailRelay'
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import {
  accompaniment,
  bars,
  humNote,
  interval,
  scoreFor,
  silent,
  sound,
  type Part,
  type Score,
  type Venue,
} from './trailScore'
import './trailBenches.css'
import './trailMusic.css'

type Props = {
  site: Venue
  input?: Record<string, unknown>
  lang: Lang
  onChange: (value: { title: string; text: string; data: Record<string, unknown> }) => void
}

const keys = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do↑']
const tracks: Part[] = ['notes', 'beat', 'harmony']
const voiceName = { vinyl: 'notes', stage: 'beat', camp: 'harmony' } as const
const hasSound = (score: Score) => tracks.some((part) => score[part].some(Boolean))
const stopMedia = (stream?: MediaStream) => stream?.getTracks().forEach((t) => t.stop())

export default function TrailMusic(props: Props) {
  return <MusicBench key={props.site + JSON.stringify(props.input)} {...props} />
}

function MusicBench({ site, input, lang, onChange }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [motif] = useState(() => imprint(input))
  const [score, setScore] = useState(() => {
    const notes = relayNotes(input)
    return scoreFor(site, notes ? { ...input, notes } : input)
  })
  const [track, setTrack] = useState<Part>(voiceName[site])
  const [cursor, seek] = useState(0)
  const [mode, setMode] = useState<'play' | 'mic' | 'idle'>('idle')
  const [hint, notify] = useState('')
  const [listening, picked] = useState(0)
  const [undo, setUndo] = useState<Score>()
  const previous = useRef(score)
  const context = useRef<AudioContext | null>(null)
  const stream = useRef<MediaStream | undefined>(undefined)
  const serial = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const update = useRef(onChange)
  update.current = onChange
  const editable = mode === 'idle'
  const names = { notes: t('旋律', 'Melody'), beat: t('鼓点', 'Drums'), harmony: t('和声', 'Harmony') }
  const title = {
    vinyl: t('窗边的唱片', 'At the window'),
    stage: t('海风合奏', 'Harbor band'),
    camp: t('篝火晚歌', 'Campfire song'),
  }[site]
  const voices = [t('底鼓', 'Kick'), t('拍手', 'Clap'), t('沙锤', 'Shaker')]
  const pads = track === 'beat' ? voices : keys
  const description =
    site === 'stage'
      ? t('给舞台加一段鼓点。', 'Add a beat on stage.')
      : site === 'camp'
        ? t('留一段低音和声，围炉听一遍。', 'Play a soft harmony by the fire.')
        : t('按键写曲，或哼一段旋律。', 'Tap the keys or hum a tune.')
  const parts = tracks
    .filter((k) => score[k].some(Boolean))
    .map((k) => names[k])
    .join(' · ')
  useEffect(() => {
    update.current({
      title,
      text: parts ? parts + ' · ' + score.bpm + ' BPM' : t('留白的两个小节', 'Two silent bars'),
      data: motif ? { ...score, motif } : score,
    })
  }, [title, score, parts, lang])

  function commit(next: Score) {
    setUndo(previous.current)
    previous.current = next
    setScore(next)
  }

  function release() {
    serial.current++
    window.clearInterval(timer.current)
    stopMedia(stream.current)
    stream.current = undefined
    if (context.current) void context.current.close().catch(() => {})
    context.current = null
  }
  function stop() {
    release()
    setMode('idle')
    picked(0)
  }
  useEffect(() => {
    function quiet() {
      if (document.hidden) {
        stop()
        notify('')
      }
    }
    document.addEventListener('visibilitychange', quiet)
    return () => {
      document.removeEventListener('visibilitychange', quiet)
      release()
    }
  }, [])

  function noAudio() {
    stop()
    notify(t('无法使用声音，仍可按键写谱。', 'Audio unavailable. You can still edit notes.'))
  }
  function engine() {
    if (!context.current) context.current = new AudioContext()
    return context.current
  }
  function audition(fn: (ctx: AudioContext) => void) {
    try {
      const audio = engine()
      if (audio.state !== 'running')
        void audio.resume().catch(() => {
          if (audio === context.current) noAudio()
        })
      fn(audio)
    } catch {
      noAudio()
    }
  }
  function write(n: number) {
    const line = score[track].slice()
    line[cursor] = n
    commit({ ...score, [track]: line })
    seek((cursor + 1) % bars)
    notify('')
    if (n) audition((ctx) => sound(ctx, score, track, n))
  }

  function play() {
    if (!editable) {
      stop()
      notify('')
      return
    }
    notify('')
    audition((ctx) => {
      setMode('play')
      const start = ctx.currentTime + 0.05
      const step = interval(score.bpm) / 1000
      for (let i = 0; i < bars; i++)
        for (const key of tracks) {
          sound(ctx, score, key, score[key][i], start + step * i)
        }
      timer.current = window.setInterval(() => {
        const n = Math.floor((ctx.currentTime - start) / step)
        if (n >= bars) {
          window.clearInterval(timer.current)
          setMode('idle')
          if (site === 'camp') window.dispatchEvent(new CustomEvent('town:completed', { detail: site }))
          seek(0)
        } else if (n >= 0) seek(n)
      }, 32)
    })
  }

  async function listen() {
    stop()
    const id = serial.current
    setMode('mic')
    notify(t('请允许使用麦克风。', 'Allow microphone access.'))
    try {
      const audio = engine()
      await audio.resume()
      if (serial.current !== id) return
      const media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false })
      if (serial.current !== id) {
        stopMedia(media)
        return
      }
      stream.current = media
      media.getAudioTracks()[0].addEventListener(
        'ended',
        () => {
          if (serial.current === id) {
            stop()
            notify(t('麦克风已断开。', 'Microphone disconnected.'))
          }
        },
        { once: true },
      )
      const analyser = audio.createAnalyser()
      analyser.fftSize = audio.sampleRate > 72000 ? 4096 : 2048
      audio.createMediaStreamSource(media).connect(analyser)
      const wave = new Float32Array(analyser.fftSize)
      const line = silent()
      const windowSize = interval(score.bpm)
      const ready = performance.now()
      let start = 0
      let pending = 0
      let last = 0
      const counts = Array.from({ length: bars }, () => Array<number>(9).fill(0))
      setTrack('notes')
      seek(0)
      notify(t('开始哼唱，听到第一个音才开始计拍。', 'Hum now. Timing starts with the first note.'))
      timer.current = window.setInterval(() => {
        if (serial.current !== id) return
        analyser.getFloatTimeDomainData(wave)
        const n = humNote(wave, audio.sampleRate)
        const now = performance.now()
        picked(n)
        if (!start) {
          if (now - ready > 9000) {
            stop()
            notify(t('没听清，已关麦。试着哼长一点，或直接按键。', 'Mic off. Try a longer note or use the keys.'))
            return
          }
          if (!n || pending !== n) {
            pending = n
            return
          }
          start = now
          notify(t('正在记谱，唱满两小节会自动关麦。', 'The mic turns off after two bars.'))
        }
        const slot = Math.floor((now - start) / windowSize)
        if (slot >= bars) {
          stop()
          seek(0)
          commit({ ...score, notes: line })
          notify(t('旋律已记下，麦克风已关闭。', 'Notes ready. Microphone off.'))
          return
        }
        if (slot !== last) {
          seek(slot)
          last = slot
        }
        const votes = counts[slot]
        votes[n]++
        line[slot] = votes.indexOf(Math.max(...votes))
      }, 42)
    } catch {
      if (serial.current === id) {
        stop()
        notify(t('麦克风不可用，可以按下方琴键写曲。', 'Microphone unavailable. Tap the keys instead.'))
      }
    }
  }

  return (
    <section className={'trail-music venue-' + site} aria-label={title}>
      {motif && (
        <div className="tr-row">
          <svg
            viewBox="0 0 12 12"
            width="48"
            height="48"
            shapeRendering="crispEdges"
            role="img"
            aria-label={t('唱片图章', 'Record stamp')}
          >
            {motif.map((ink, i) =>
              ink ? <rect key={i} x={i % 12} y={Math.floor(i / 12)} width="1" height="1" fill={ink} /> : null,
            )}
          </svg>
          <small>
            {t(
              '图案已压进唱片，送去照相馆可以盖在明信片上。',
              'Your design travels with this record to the photo booth.',
            )}
          </small>
        </div>
      )}
      <div className={'tm-deck ' + (mode === 'play' ? 'playing' : '')}>
        <span className="tm-disc" aria-hidden="true" />
        <div className="tm-track">
          <b>{title}</b>
          <span>{hint || description}</span>
          <div className="tm-meter" aria-hidden="true">
            {score.notes.map((n, i) => (
              <i
                key={i}
                className={i === cursor ? 'hot' : ''}
                style={{
                  height:
                    (mode === 'mic' && i === cursor ? listening : n || score.harmony[i] || score.beat[i]) * 2 + 3,
                }}
              />
            ))}
          </div>
        </div>
        <button type="button" className="tm-play" disabled={!hasSound(score) && editable} onClick={play}>
          {mode === 'mic' ? t('取消', 'Cancel') : mode === 'play' ? t('■ 停止', '■ Stop') : t('▶ 试听', '▶ Play')}
        </button>
      </div>
      <div className="tm-tabs">
        {tracks.map((key) => (
          <button
            type="button"
            key={key}
            disabled={!editable}
            aria-pressed={track === key}
            onClick={() => {
              setTrack(key)
              seek(0)
              notify('')
            }}
          >
            {names[key]}
          </button>
        ))}
        <label>
          <span>{score.bpm} BPM</span>
          <input
            type="range"
            min="64"
            max="136"
            step="2"
            disabled={!editable}
            aria-label={t('速度', 'Tempo')}
            value={score.bpm}
            onChange={(e) => commit({ ...score, bpm: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="tm-bars" aria-label={names[track]}>
        {score[track].map((v, i) => (
          <button
            key={i}
            type="button"
            disabled={!editable}
            className={i === cursor ? 'at' : ''}
            aria-label={t('第', 'Step ') + (i + 1) + t('格 ', ' ') + (v ? pads[v - 1] : t('休止', 'Rest'))}
            aria-pressed={i === cursor}
            onClick={() => {
              seek(i)
              audition((ctx) => tracks.forEach((k) => sound(ctx, score, k, score[k][i])))
            }}
          >
            {v ? (track === 'beat' ? ['●', '✦', '♦'][v - 1] : pads[v - 1]) : '·'}
            <span>
              {tracks.map((part) => (
                <i key={part} className={score[part][i] ? part : ''} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <div className={'tm-pads ' + (track === 'beat' ? 'drums' : '')}>
        {pads.map((name, i) => (
          <button type="button" key={i} disabled={!editable} onClick={() => write(i + 1)} aria-label={name}>
            {name}
          </button>
        ))}
      </div>
      <div className="tm-controls">
        <button type="button" disabled={!editable} onClick={() => write(0)}>
          {t('休止', 'Rest')}
        </button>
        <button
          type="button"
          disabled={!editable}
          onClick={() => {
            commit({ ...score, [track]: accompaniment(score.notes, track) })
            seek(0)
          }}
        >
          {t('配一段', 'Suggest')}
        </button>
        <button
          type="button"
          disabled={!editable}
          onClick={() => {
            commit({ ...score, [track]: silent() })
            seek(0)
          }}
        >
          {t('清空此轨', 'Clear')}
        </button>
        <button
          type="button"
          disabled={!editable || !undo}
          onClick={() => {
            if (undo) {
              commit(undo)
              setUndo(undefined)
              seek(0)
            }
          }}
        >
          {t('撤销', 'Undo')}
        </button>
      </div>
      <small>
        {t(
          '点上方格子选位置，再敲键写入。三个小点代表旋律、鼓点和和声。',
          'Pick a slot, then tap a key. The dots show melody, drums and harmony.',
        )}
      </small>
      {site === 'vinyl' && (
        <div className="tm-hum">
          <button type="button" disabled={!editable} onClick={listen}>
            {t('哼一段', 'Hum a tune')}
          </button>
          <small>
            {t(
              '自愿开麦，哼满两小节替换旋律。只保留音符。',
              'Optional mic. Two bars replace the tune. Only notes are kept.',
            )}
          </small>
        </div>
      )}
    </section>
  )
}
