import { useRef, useState } from 'react'
import './fieldTide.css'

type Props = { index: number; lang: 'zh' | 'en'; onDiscover: () => void }
const at = (m: number) => 116 - 12 * m
const marks = [2, 3, 4, 5]

function Beacon() {
  return (
    <g transform="translate(190 15)">
      <path fill="#ffe798" opacity=".23" d="M-2 10L-67 1V20L-2 13z" />
      <path fill="#593d54" d="M-12 31h2v-8h2V13h-1V6h3V3h3V1h2V0h2v1h2v2h3v3h3v7H8v10h2v8h2v4h-24z" />
      <path fill="#eb6648" d="M-6 6h12v2H-6zM-7 20H7v5H-7z" />
      <path fill="#ffe5b8" d="M-5 14H5v6H-5zM-8 25H8v7H-8z" />
      <path fill="#ed9863" d="M2 14h3v6H2zM4 25h4v7H4z" />
      <path className="ft-lamp" fill="#fff6a5" d="M-6 9h3v3h-3zM-2 9h4v3h-4zM3 9h3v3H3z" />
      <path fill="#633b45" d="M-2 26h4v6h-4zM-1 16h2v2h-2zM-11 12h22v2h-22z" />
    </g>
  )
}

function Horizon({ night }: { night: boolean }) {
  return (
    <>
      <path fill={night ? '#242443' : '#6e6da0'} d="M0 0h216v108H0z" />
      {(night ? ['#34365f', '#4a4c79', '#655584', '#975d85'] : ['#a57ca2', '#e4948f', '#ffaf78', '#ffd994']).map(
        (ink, i) => (
          <path key={ink} d={'M0 ' + (12 + i * 9) + 'h216v76H0z'} fill={ink} />
        ),
      )}
      {Array.from({ length: night ? 41 : 9 }, (_, i) => (
        <rect
          key={i}
          x={((i + 7) * 71) % 215}
          y={2 + ((i * i * 19) % 31)}
          width={i % 5 ? 1 : 2}
          height="1"
          fill="#fff6c0"
        />
      ))}
      {!night && (
        <>
          <path fill="#fff4ac" d="M100 18h10v2h4v3h2v3h2v10h-2v3h-2v3h-4v2h-10v-2h-4v-3h-2v-3h-2V26h2v-3h2v-3h4z" />
          <path fill="#ffdcaa" d="M0 21h12v-3h12v-3h14v4h19v2h8v3H0zM127 30h15v-3h19v3h13v2h-47zM85 34h21v2H85z" />
          <path fill="#674256" d="M62 14h4v2h2v-2h4v1h-3v2h-3v-2h-4zM74 10h3v1h1v-1h4v1h-3v2h-3v-2h-2z" />
        </>
      )}
      <path
        fill="#665273"
        d="M0 35h12v-5h13v5h13v3h14v2h9v3h15v4h21v7H0zM102 48h20v-5h7v-4h14v-4h9v3h12v5h9v4h43v10H102z"
      />
      <path fill="#3e485e" d="M0 44h9v-6h11v-3h6v5h13v5h13v2h26v4H0zM144 49h13v-3h20v-4h13v-3h15v-3h11v18h-72z" />
      <Beacon />
      <path fill="#243548" d="M166 51v-3h10v-3h13v1h16v-4h11v14h-50z" />
      <path fill="#347287" d="M0 51h216v57H0z" />
      <path
        fill="#fbd490"
        opacity=".85"
        d="M78 52h56v1H78zM90 55h28v2H90zM95 59h24v1H95zM88 64h31v1H88zM97 68h17v1H97z"
      />
    </>
  )
}

function MoonModel({ angle }: { angle: number }) {
  // A simplified two-bulge equilibrium model, separate from local harbor timing.
  return (
    <g>
      <path fill="#242846" stroke="#736b98" strokeWidth="2" d="M39 4h138v89H39z" />
      <path stroke="#645884" strokeDasharray="2 3" fill="none" d="M161 53A53 40 0 0 0 108 13" />
      <g transform="translate(108 53)">
        <g transform={'rotate(' + -angle + ')'}>
          <ellipse rx="34" ry="22" fill="#459eb9" stroke="#95e4d2" strokeWidth="2" />
        </g>
        <circle r="20" fill="#28628c" stroke="#bfe0cb" strokeWidth="1" />
        <path
          fill="#74b67e"
          d="M-18 -6h5v-5h4v-5h11v3h6v5H4v4h-8v6h-6v-4h-8zM-5 3h10v4h5v5H5v5h-6v-6h-4zM13 -5h5v10h-4z"
        />
        <path fill="#c1de98" d="M-12 -9h4v-5h8v2h-5v5h-7zM-4 4h6v2h-6z" />
        <path fill="#eff8cf" d="M-6 -18h13v2H-6zM-5 17h11v2H-5z" />
      </g>
      <g
        transform={
          'translate(' +
          (108 + 53 * Math.cos((angle * Math.PI) / 180)) +
          ' ' +
          (53 - 40 * Math.sin((angle * Math.PI) / 180)) +
          ')'
        }
      >
        <path fill="#fff4c6" d="M-4 -8h8v2h3v3h1v6H7v3H4v2h-8v-2h-3V3h-1v-6h1v-3h3z" />
        <path fill="#dcaf80" d="M-5 -2h3v3h-3zM1 -5h3v2H1zM2 2h3v3H2z" />
      </g>
    </g>
  )
}

function Pool({ found }: { found: boolean }) {
  return (
    <g>
      <path fill="#503b4d" d="M76 108V94h7v-7h7v-5h10v-7h10v-6h12v4h8v-4h16v5h8v-3h14v5h11v5h9v7h10v6h18v14z" />
      <path fill="#ad6661" d="M82 108V94h6v-5h13v-7h3v-6h13v-4h4v5h17v-4h7v5h16v-4h6v5h9v4h8v8h9v5h23v12z" />
      <path
        fill="#ea9c73"
        d="M96 87h7v-9h7v-5h9v5h-5v5h-11v5h-7zM127 77h10v-5h6v5h-5v3h-11zM154 79h9v-4h4v4h7v3h-20zM186 92h7v3h-7z"
      />
      <path fill="#244958" d="M109 84h9v-4h32v2h10v3h9v8h-10v4h-39v-2h-11v-3h-5v-5h5z" />
      <path fill="#5dc7b5" d="M111 85h9v-3h29v2h9v3h8v4h-8v4h-37v-2h-10z" />
      <path fill="#d9f5bb" d="M113 86h9v1h-9zM145 90h13v1h-13zM120 91h5v1h-5z" />
      <g transform={'translate(' + (found ? 143 : 132) + ' 88)'}>
        <g className={found ? 'ft-claws' : ''}>
          <path fill="#ba4145" d="M-8 -1h4v2h-5v-3h-2v-4h2v2h2v-2h2v4h-3zM8 -1H4v2h5v-3h2v-4H9v2H7v-2H5v4h3z" />
        </g>
        <path fill="#ac3342" d="M-5 0h10v3H3v1h-6V3h-2zM-7 3h3v1h-3zM4 3h3v1H4z" />
        <path fill="#ff784d" d="M-5 -2H5v4H-5z" />
        <path fill="#4d2635" d="M-3 -4h2v3h-2zM1 -4h2v3H1z" />
      </g>
      <path fill="#6c4347" d="M109 98h9v2h-9zM165 99h12v2h-12zM180 91h5v1h-5zM88 102h8v2h-8z" />
    </g>
  )
}

function Dock({
  level,
  mark,
  measured,
  pool,
  found,
}: {
  level: number
  mark: boolean
  measured: boolean
  pool: boolean
  found: boolean
}) {
  const y = at(level)
  return (
    <>
      <path fill="#46303e" d="M0 45h52v6H0zM11 49h8v59h-8zM36 48h9v60h-9zM55 39h14v69H55z" />
      <path fill="#ad6443" d="M0 44h56v4H0zM13 51h4v57h-4zM38 51h5v57h-5zM57 41h10v67H57z" />
      <path fill="#f1ad68" d="M0 43h54v2H0zM56 39h12v3H56zM57 44h2v64h-2z" />
      <path fill="#ffe1a1" d="M54 45h16v2H54zM54 49h16v2H54z" />
      <path stroke="#ffdda6" strokeWidth="2" d="M6 36q14 16 29 0M35 36q14 14 25 3" fill="none" />
      <path fill="#55303b" d="M4 31h5v14H4zM32 31h6v14h-6z" />
      <path fill="#eda86e" d="M4 31h5v2H4zM32 31h6v2h-6z" />
      {marks.map((n) => (
        <path key={n} fill="#fff3b8" d={'M59 ' + (at(n) - 1) + 'h10v2H59z'} />
      ))}
      {pool && (
        <g transform="translate(0 -8)">
          <Pool found={found} />
        </g>
      )}
      <path fill="#307c97" opacity=".92" d={'M0 ' + y + 'H216V108H0z'} />
      <path fill="#469eaa" d={'M0 ' + y + 'H216v4H0z'} />
      <path fill="#9bebe0" d={'M0 ' + y + 'H216v1H0z'} />
      {Array.from({ length: 28 }, (_, i) => {
        const top = y + 3 + ((i * 13) % 49)
        return (
          <rect
            key={i}
            x={(i * 79) % 216}
            y={top}
            width={5 + ((i * 19) % 14)}
            height={i % 5 ? 1 : 2}
            fill={i % 3 ? '#66bfc1' : '#a7e6cd'}
            opacity=".8"
          />
        )
      })}
      <g transform={'translate(' + (pool ? 186 : 128) + ' ' + (y - 2) + ')'}>
        <g className="ft-skiff">
          <path fill="#533345" d="M-17 -5h34v3h-2v2h-3v3h-24V1h-3v-3h-2zM-2 -27h2v22h-2z" />
          <path fill="#f08355" d="M-15 -4h30v2h-3v2h-24v-2h-3z" />
          <path fill="#fff0c1" d="M-4 -24v17h-10v-3h2v-4h2v-3h2v-4h2v-3zM1 -22h2v4h2v3h2v3h2v4H1z" />
          <path fill="#e25349" d="M0 -28h9v2H6v2H0z" />
        </g>
      </g>
      <path stroke="#3d3349" strokeWidth="1" fill="#ffedbc" d={'M48 ' + (y - 3) + 'l6 3 -6 3z'} />
      {marks.map((n) => (
        <text
          key={n}
          x="73"
          y={at(n) + 2.5}
          style={{ font: 'bold 7px monospace' }}
          fill="#fff8cd"
          stroke="#302c43"
          strokeWidth="1.9"
          paintOrder="stroke"
        >
          {n}m
        </text>
      ))}
      {mark && (
        <path
          fill="none"
          stroke="#ffdc69"
          strokeWidth="1.5"
          strokeDasharray="3 2"
          d={'M48 56H98' + (measured ? 'M48 92H98' : '')}
        />
      )}
      {measured && (
        <>
          <path stroke="#fff6a5" strokeWidth="2" d="M93 56v36M89 57h8M89 91h8" />
          <path fill="#422b42" d="M96 67h22v13H96z" />
          <text x="100" y="76" fill="#ffed8d" style={{ font: 'bold 7px monospace' }}>
            3m
          </text>
        </>
      )}
    </>
  )
}

export default function FieldTide(props: Props) {
  return <Survey key={props.index} {...props} />
}

function Survey({ index, lang, onDiscover }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [progress, set] = useState(0)
  const [marked, mark] = useState(false)
  const [found, finish] = useState(false)
  const reported = useRef(false)
  const moon = index === 0,
    pool = index === 2,
    measure = index === 3
  // Half a cosine is one idealized rise/fall. This is a model, not a tide forecast.
  const rise = (1 - Math.cos((Math.PI * progress) / 100)) / 2
  const level = index === 1 ? 2 + 3 * rise : 5 - 3 * rise
  const visible = pool && progress >= 96
  function discover() {
    if (reported.current) return
    reported.current = true
    finish(true)
    onDiscover()
  }
  function move(next: number) {
    set(next)
    if (next === 100 && (moon || index === 1)) discover()
  }
  const hint = moon
    ? t('把月亮移到上方，看看蓝色海水往哪里鼓起。', 'Move the Moon overhead. Watch the two blue bulges.')
    : index === 1
      ? t('把时间往前推，看看木桩上的水线能升到哪里。', 'Move time forward and watch the marks on the pier post.')
      : pool
        ? visible
          ? t('海水退了，点一点岩石里留下的小水洼。', 'Tap the little pool left in the rocks.')
          : t('慢慢退潮，留意右边的礁石。', 'Let the tide go out. Watch the rocks to the right.')
        : !marked
          ? t('先在木桩上记下高潮水位。', 'First mark the high water level.')
          : progress < 100
            ? t('拖到下一次低潮，再量一次。', 'Advance to the next low tide and measure again.')
            : t('水落到 2 米了，给低潮也做个记号。', 'Mark the low water level at 2 m.')
  const lesson = [
    t(
      '月球对地球近侧和远侧的引力差，比太阳造成的更大。蓝色隆起是简化示意。',
      'The Moon creates a larger difference in pull across Earth than the Sun. The bulges are simplified.',
    ),
    t('海面渐渐升高，淹过木桩原本露出的刻度，这就是涨潮。', 'The rising tide covers the marks that were dry.'),
    t(
      '退潮后，礁石凹处留住一小汪海水，形成潮池。小螃蟹可以藏在这里。',
      'When the tide goes out, seawater trapped in rock hollows forms tide pools. Crabs can shelter here.',
    ),
    t(
      '相邻高潮与低潮的水位差就是潮差。这次是 5 米 − 2 米 = 3 米。',
      'Tidal range is the difference between adjacent high and low water levels. Here, 5 m − 2 m = 3 m.',
    ),
  ][index]
  return (
    <section className="field-tide">
      <div className="ft-view">
        <svg
          viewBox="0 0 216 108"
          aria-label={t('海湾观潮示意', 'Bay tide model')}
          role="img"
          shapeRendering="crispEdges"
        >
          <Horizon night={moon} />
          {moon ? (
            <MoonModel angle={progress * 0.9} />
          ) : (
            <Dock level={level} mark={marked} measured={measure && found} pool={pool} found={found} />
          )}
        </svg>
        {visible && !found && (
          <button className="ft-spot" type="button" aria-label={t('观察潮池', 'Explore pool')} onClick={discover} />
        )}
        {!moon && <span className="ft-level">{level.toFixed(1)} m</span>}
      </div>
      <div className="ft-tools">
        <label>
          {moon ? t('移动月亮', 'Move Moon') : index === 1 ? t('涨潮', 'Tide in') : t('退潮', 'Tide out')}
          <input
            type="range"
            min={0}
            max={100}
            value={progress}
            disabled={measure && !marked}
            aria-valuetext={moon ? Math.round(progress * 0.9) + '°' : level.toFixed(1) + ' m'}
            onChange={(e) => move(Number(e.target.value))}
          />
        </label>
        {measure && !found && (
          <button
            type="button"
            disabled={marked && progress < 100}
            onClick={() => {
              if (marked) discover()
              else mark(true)
            }}
          >
            {marked ? t('记低潮', 'Mark low') : t('记高潮', 'Mark high')}
          </button>
        )}
        {found && (
          <button
            type="button"
            onClick={() => {
              set(0)
              mark(false)
              finish(false)
              reported.current = false
            }}
          >
            {t('再试一次', 'Replay')}
          </button>
        )}
      </div>
      <div className={found ? 'ft-note done' : 'ft-note'} role="status">
        {found ? '✦ ' + lesson : hint}
      </div>
    </section>
  )
}
