import { useEffect, useRef, useState } from 'react'
import type { Theme } from '../../../shared/blueprint.mjs'
import type { Lang } from '../../../shared/street'
import { pitch } from '../trails/trailScore'
import { ink, paint, type Craft } from './worldClient'

// Small pieces can be displayed on the street, the living-room shelf and the event wall.
export function Pot({ stage = 3 }: { stage?: number }) {
  return (
    <svg
      role="img"
      aria-label={['种子', '发芽', '花苞', '开花'][stage]}
      viewBox="0 0 24 26"
      className="lv-pot"
      shapeRendering="crispEdges"
    >
      <path fill="#563338" d="M5 15h14v4h-2v5H7v-5H5z" />
      <path fill="#d76840" d="M6 16h12v2H6zm2 3h8v4H8z" />
      <path fill="#ffa766" d="M6 16h9v1H6zm3 3h2v3H9z" />
      {stage === 0 ? (
        <path fill="#51333c" d="M9 15v-2h2v-1h3v1h2v2z" />
      ) : (
        <>
          <path fill="#316054" d="M11 16v-4H8v-2H6V8h4v2h2v2h1v-2h2V8h4v2h-2v2h-4v4z" />
          <path fill="#82b34c" d="M6 8h4v1H6zm9 0h4v1h-4z" />
        </>
      )}
      {stage > 1 && (
        <>
          <path fill="#367058" d="M11 6h2v8h-2z" />
          <path fill="#ed5d64" d="M9 5h6v3H9zm1-2h4v2h-4z" />
        </>
      )}
      {stage === 3 && (
        <>
          <path fill="#e34d58" d="M7 3h10v5H7zm3-2h4v9h-4z" />
          <path fill="#ffd783" d="M10 4h4v3h-4z" />
          <path fill="#ff9f99" d="M7 3h3v2H7zm3-2h4v2h-4z" />
        </>
      )}
    </svg>
  )
}
export function Awning({ theme }: { theme: Theme }) {
  return (
    <svg className="lv-shop" aria-hidden viewBox="0 0 44 38" shapeRendering="crispEdges">
      <path fill="#4f3038" d="M3 34h38v3H3zM6 9h32v25H6zM4 9h36v5H4zM6 6h32v4H6zM8 2h28v5H8z" />
      <path fill="#e8ad6a" d="M8 15h28v19H8z" />
      <path fill="#fff2b4" d="M9 18h26v12H9z" />
      <path fill="#4b3544" d="M10 19h14v10H10zm16-1h8v16h-8z" />
      <path fill="#87bbb7" d="M11 20h5v7h-5zm6 0h6v7h-6zm11 0h4v6h-4z" />
      <path fill="#fbe2a3" d="M4 11h36v4H4zm2-3h32v3H6zm2-4h28v4H8z" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          fill={paint[theme]}
          d={'M' + (8 + i * 6) + ' 4h4v4h-4zM' + (6 + 7 * i) + ' 8h4v3h-4zM' + (4 + i * 8) + ' 11h4v5h-4z'}
        />
      ))}
      <path fill="#ffce73" d="M27 28h2v2h-2z" />
      <path fill="#854132" d="M9 29h16v2H9z" />
      <path fill="#487143" d="M1 30h2v-4h4v4h2v3H1z" />
      <path fill="#f79452" d="M3 33h4v3H3z" />
    </svg>
  )
}
export function Visual({ art }: { art: Craft }) {
  if (art.stage !== undefined) return <Pot stage={art.stage} />
  if (art.cells && art.medium === 'pixel')
    return (
      <svg
        className="lv-print"
        viewBox="0 0 8 8"
        role="img"
        aria-label={art.text}
        shapeRendering="crispEdges"
      >
        {art.cells.map((c, i) =>
          c ? <rect key={i} x={i % 8} y={Math.floor(i / 8)} width="1" height="1" fill={ink[c]} /> : null,
        )}
      </svg>
    )
  if (art.cells && art.medium === 'tune')
    return (
      <svg className="lv-print" viewBox="0 0 32 20" aria-label={art.text} role="img">
        {art.cells.map((n, i) => (
          <rect
            key={i}
            width="1.6"
            x={i * 2}
            height={n * 2 + 1}
            y={19 - n * 2}
            fill={i % 4 ? '#ae4857' : '#287a76'}
          />
        ))}
      </svg>
    )
  return (
    <svg className="lv-note" viewBox="0 0 26 24" shapeRendering="crispEdges" aria-hidden>
      <path fill="#563340" d="M4 1h18v22H4z" />
      <path fill="#ffdfa0" d="M5 2h16v20H5z" />
      <path fill="#fff8d9" d="M6 3h13v16H6z" />
      <path fill="#985448" d="M8 6h9v2H8zm0 4h7v1H8zm0 3h9v1H8z" />
      <path fill="#c34249" d="M16 15h7v6h-7zm2-1h3v8h-3z" />
    </svg>
  )
}
export function Listen({ cells, lang }: { cells: number[]; lang: Lang }) {
  const audio = useRef<AudioContext | null>(null)
  const [playing, set] = useState(false)
  const [failed, fail] = useState(false)
  useEffect(
    () => () => {
      void audio.current?.close()
      audio.current = null
    },
    [],
  )
  async function toggle() {
    if (audio.current) {
      void audio.current.close()
      audio.current = null
      set(false)
      return
    }
    try {
      const ac = new AudioContext()
      audio.current = ac
      set(true)
      await ac.resume()
      if (audio.current !== ac) return
      const at = ac.currentTime
      cells.forEach((n, i) => {
        if (!n) return
        const o = ac.createOscillator(),
          gain = ac.createGain(),
          start = at + i * 0.23
        o.type = 'triangle'
        o.frequency.value = pitch(n)
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.1, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42)
        o.connect(gain).connect(ac.destination)
        o.start(start)
        o.stop(start + 0.43)
      })
      setTimeout(
        () => {
          if (ac === audio.current) {
            set(false)
            void ac.close()
            audio.current = null
          }
        },
        cells.length * 230 + 480,
      )
    } catch {
      fail(true)
      set(false)
    }
  }
  return (
    <button type="button" disabled={failed || !cells.some(Boolean)} onClick={toggle}>
      {failed ? '×' : playing ? '■' : '▶'}{' '}
      {lang === 'zh'
        ? failed
          ? '声音不可用'
          : playing
            ? '停下'
            : '试听'
        : failed
          ? 'No audio'
          : playing
            ? 'Stop'
            : 'Listen'}
    </button>
  )
}
export function Drawing({
  cells,
  change,
  lang,
}: {
  cells: number[]
  change: (c: number[]) => void
  lang: Lang
}) {
  const [color, pick] = useState(2)
  const zh = lang === 'zh'
  const fill = (i: number) => {
    const next = [...cells]
    next[i] = color
    change(next)
  }
  if (cells.length === 16)
    return (
      <div className="lv-line">
        <div className="lv-score">
          {cells.map((n, i) => (
            <button
              type="button"
              key={i}
              aria-label={(zh ? '第几拍 ' : 'Beat ') + (i + 1) + ' · ' + n}
              onClick={() => {
                const next = [...cells]
                next[i] = (n + 1) % 9
                change(next)
              }}
              style={{
                background: 'linear-gradient(to top,#ec9868 ' + n * 10 + '%,#fff6dc ' + n * 10 + '%)',
              }}
            >
              {n || '·'}
            </button>
          ))}
        </div>
        <Listen lang={lang} cells={cells} />
        <small>{zh ? '每拍点一下升一音，八音后休止。' : 'Tap to raise a note. After 8 comes a rest.'}</small>
      </div>
    )
  return (
    <div className="lv-line">
      <div
        className="lv-board"
        onPointerMove={(e) => {
          if (!(e.buttons & 1)) return
          const rect = e.currentTarget.getBoundingClientRect()
          const x = Math.floor(((e.clientX - rect.left) * 8) / rect.width),
            y = Math.floor(((e.clientY - rect.top) * 8) / rect.height)
          if (x >= 0 && x < 8 && y >= 0 && y < 8 && cells[y * 8 + x] !== color) fill(y * 8 + x)
        }}
      >
        {cells.map((v, i) => (
          <button
            type="button"
            key={i}
            aria-label={'Pixel ' + (i + 1)}
            style={{ background: ink[v] || '#fff8e1' }}
            onPointerDown={() => fill(i)}
            onClick={(e) => {
              if (!e.detail) fill(i)
            }}
          />
        ))}
      </div>
      <div className="lv-inks">
        {ink.map((v, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={i === color}
            aria-label={v || 'Eraser'}
            style={{ background: v || '#fff8e1' }}
            onClick={() => pick(i)}
          >
            {!i ? '×' : ''}
          </button>
        ))}
        <button type="button" onClick={() => change(Array(64).fill(0))}>
          {zh ? '清空' : 'Clear'}
        </button>
      </div>
    </div>
  )
}
