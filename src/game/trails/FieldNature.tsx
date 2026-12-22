import './fieldNature.css'
import { useRef, useState } from 'react'

type Props = { index: number; lang: 'zh' | 'en'; onDiscover: () => void }

export default function FieldNature(props: Props) {
  return <Garden key={props.index} {...props} />
}

function Garden({ index, lang, onDiscover }: Props) {
  const [step, setStep] = useState(0)
  const [sun, shine] = useState(50)
  const [turn, setTurn] = useState(0)
  const done = useRef(false)
  const zh = lang === 'zh'
  const t = (cn: string, en: string) => (zh ? cn : en)
  const complete = (value: number, last: number) => {
    setStep(value)
    if (value >= last && !done.current) {
      done.current = true
      onDiscover()
    }
  }
  const follow = (v: number) => {
    shine(v)
    if (!done.current) complete(step | (v <= 20 ? 1 : v >= 80 ? 2 : 0), 3)
  }
  function reset() {
    done.current = false
    setStep(0)
    shine(50)
    setTurn((n) => n + 1)
  }
  const isLight = index === 0
  const end = index === 1 ? 2 : 3
  const finished = step === end
  const instructions = [
    step === 1
      ? t('把太阳移到右边。', 'Move the sun to the right.')
      : step === 2
        ? t('把太阳移到左边。', 'Move the sun to the left.')
        : t('把阳光移到两边，看看嫩芽的方向。', 'Move the sun to both sides. Watch the shoot.'),
    step === 0
      ? t('点左边的花，让蜜蜂沾上花粉。', 'Tap the left flower to collect pollen.')
      : t('飞到右边，把花粉带到花心。', 'Visit the right flower with the pollen.'),
    t('轻点草地，给白色小伞送三阵风。', 'Tap the meadow to send three gusts.'),
    t('轻点落叶，让林地的时间快一点。', 'Tap the leaf to speed up time on the forest floor.'),
  ][index]
  const answers = [
    t(
      '许多幼苗的茎会向光弯曲。这里加快了生长过程。',
      'Many young shoots grow toward light. Here you saw it in fast-forward.',
    ),
    t(
      '花粉粘在蜂毛上，落到同种花的柱头上，完成了传粉。',
      'Pollen clings to the bee and reaches the stigma of another flower of the same species.',
    ),
    t(
      '白色小伞叫冠毛。它让带着种子的果实落得慢，随风飘得远。',
      'The white tuft slows the fall of the seed-bearing fruit so wind can carry it farther.',
    ),
    t(
      '真菌和细菌慢慢分解落叶，释放的养分又能被植物吸收。',
      'Fungi and bacteria break leaves down. Plants can reuse the released nutrients.',
    ),
  ][index]
  const action = [
    '',
    step === 0 ? t('飞去采粉', 'Collect pollen') : t('飞向右花', 'Visit the right bloom'),
    t('送一阵风', 'Blow a gust'),
    [t('落下一场雨', 'Send rain'), t('过些日子', 'Skip ahead'), t('等到来春', 'Wait for spring')][step],
  ][index]
  const advance = () => {
    if (!done.current && !isLight) complete(step + 1, end)
  }
  return (
    <section className="field-nature">
      <div key={turn} className="fn-picture">
        <svg viewBox="0 0 320 152" shapeRendering="crispEdges" aria-hidden>
          <Landscape autumn={index === 3 && step < 3} />
          {isLight ? (
            <Sunlight sun={sun} step={step} />
          ) : index === 1 ? (
            <Pollination step={step} />
          ) : index === 2 ? (
            <Dandelion step={step} />
          ) : (
            <Decompose step={step} />
          )}
        </svg>
        {!finished &&
          (isLight ? (
            <input
              type="range"
              min={0}
              max={100}
              value={sun}
              className="fn-sky"
              aria-label={t('在天空移动太阳', 'Move sunlight across the sky')}
              onChange={(e) => follow(+e.target.value)}
            />
          ) : (
            <button
              className="fn-touch"
              type="button"
              aria-label={instructions}
              onClick={advance}
              style={index === 1 ? { left: step ? '57%' : '6%', width: '37%' } : undefined}
            />
          ))}
      </div>
      <p aria-live="polite">{finished ? answers : instructions}</p>
      {finished ? (
        <button type="button" onClick={reset}>
          ↻ {t('再试一次', 'Try again')}
        </button>
      ) : isLight ? (
        <input
          type="range"
          min={0}
          max={100}
          value={sun}
          aria-label={t('移动太阳', 'Move sunlight')}
          onChange={(e) => follow(+e.target.value)}
        />
      ) : (
        <button type="button" onClick={advance}>
          {action} · {step}/{end}
        </button>
      )}
    </section>
  )
}

const ink = '#423243',
  forest = '#296156',
  green = '#6dad4a',
  light = '#c3df66'

function Landscape({ autumn = false }: { autumn?: boolean }) {
  const tree = autumn ? '#b17542' : '#3e8c72'
  return (
    <>
      <path fill={autumn ? '#ebc69a' : '#86d1dc'} d="M0 0H320V152H0Z" />
      <path fill={autumn ? '#f4d29e' : '#a5ddda'} d="M0 34H320V152H0Z" />
      <path fill={autumn ? '#f8dfb1' : '#cce6c8'} d="M0 62H320V152H0Z" />
      {[
        ['18', '17'],
        ['184', '42'],
        ['230', '14'],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path fill="#fff4d2" d="M0 9H7V6H13V3H19V0H27V3H31V7H38V10H47V12H0Z M38 15H59V16H38Z" />
          <path fill="#ffffff" d="M13 4H19V1H27V3H20V5H13Z" />
        </g>
      ))}
      <path
        fill={autumn ? '#d99565' : '#7cbaa0'}
        d="M0 67H25V60H35V55H53V61H69V70H90V80H103V74H132V68H153V73H189V85H213V74H226V63H242V57H265V65H288V71H320V129H0Z"
      />
      <path
        fill={autumn ? '#c27d48' : '#519577'}
        d="M0 76H42V84H96V90H117V84H148V81H169V87H206V91H230V84H255V76H276V73H320V134H0Z"
      />
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'translate(320 7) scale(-1 1)' : ''}>
          <path fill="#75504a" d="M4 0H17V67H24V51H31V45H39V51H34V59H29V74H20V104H4Z" />
          <path fill="#ad7350" d="M8 44H13V88H8Z M18 75H20V99H18Z" />
          <path fill={forest} d="M0 -8H47V-3H55V6H41V11H37V22H29V30H36V40H30V46H18V51H0Z" />
          <path fill={tree} d="M0 -8H42V2H31V8H35V16H22V23H27V30H22V39H9V44H0Z" />
          <path
            fill={autumn ? '#ee9b47' : green}
            d="M0 3H16V9H23V15H11V20H6V15H0Z M22 -6H42V1H28V6H22Z M5 22H14V25H19V31H7V35H5Z"
          />
          <path fill={autumn ? '#ffca76' : light} d="M24 0H33V3H24Z M9 5H15V8H9Z M11 24H14V27H11Z" />
          <path fill={forest} d="M0 89H10V79H21V81H27V87H38V91H44V98H52V106H0Z" />
          <path fill={tree} d="M0 82H8V77H19V80H24V83H32V90H43V97H29V92H13V86H0Z" />
        </g>
      ))}
      <path fill={autumn ? '#d99148' : '#85bb57'} d="M0 102H17V98H66V102H119V105H189V101H270V96H303V101H320V152H0Z" />
      <path fill={autumn ? '#a97741' : '#448955'} d="M0 116H51V119H119V122H179V119H235V113H320V152H0Z" />
      {Array.from({ length: 52 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${(i * 47) % 320} ${104 + ((i * 19) % 44)})`}
          fill={i % 3 === 0 ? '#f9d781' : autumn ? '#c18148' : i % 2 ? light : '#366e52'}
          d="M0 0V-3H2V-1H4V-5H5V1H2V2H0Z"
        />
      ))}
    </>
  )
}

function Sprout({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <path fill={forest} d="M1 2V-8H5V-15H13V-20H31V-9H25V-3H15V1H1Z M-1 2V-6H-6V-12H-13V-16H-27V-6H-21V-1H-12V2Z" />
      <path
        fill={green}
        d="M3 -1V-7H7V-13H15V-18H29V-10H23V-5H13V-2Z M-3 -1V-5H-8V-10H-15V-14H-25V-8H-19V-3H-10V0Z"
      />
      <path
        fill={light}
        d="M6 -5H10V-10H17V-16H28V-13H22V-9H14V-5H10V-3H6Z M-5 -3H-12V-7H-18V-11H-23V-13H-17V-10H-12V-8H-8V-5H-5Z"
      />
    </g>
  )
}
function Sunlight({ sun, step }: { sun: number; step: number }) {
  const source = 40 + sun * 2.4,
    lean = (sun - 50) / 50
  const top = 160 + lean * 54,
    base = 53 + Math.abs(lean) * 8
  return (
    <>
      <path fill="#fff5a6" opacity=".38" d={`M${source - 10} 26 L${top - 52} 101 H${top + 52} L${source + 10} 26Z`} />
      {[40, 280].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={27} r={13} stroke="#fff1ad" strokeDasharray="3 3" strokeWidth={2} fill="none" />
          {!!(step & (1 << i)) && <path d={`M${x - 6} 26l4 5 9-10`} stroke={forest} fill="none" strokeWidth="3" />}
        </g>
      ))}
      <g transform={`translate(${source} 26)`}>
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} transform={`rotate(${45 * i})`} x={-1} y={16} width={3} height={5} fill="#fff9a2" />
        ))}
        <circle r={13} fill="#ffb636" stroke="#f4943d" strokeWidth={2} />
        <circle r={10} fill="#fff178" />
        <path fill="#fffee1" d="M-8 -3V-6H-5V-9H0V-6H-4V-3Z" />
      </g>
      {Array.from({ length: 26 }, (_, i) => {
        const n = i / 25,
          x = 160 + 54 * lean * n * n,
          y = 110 - (110 - base) * n
        return (
          <g key={i}>
            <rect x={x - 3} y={y - 2} width="7" height="6" fill={forest} />
            <rect x={x - 1} y={y - 2} width="3" height="5" fill={green} />
          </g>
        )
      })}
      <Sprout x={top} y={base} rotate={lean * 22} />
      <path fill={ink} d="M129 106H191V117H187V131H183V141H137V131H133V117H129Z" />
      <path fill="#c96245" d="M136 115H184V130H180V138H140V130H136Z" />
      <path fill="#ec9255" d="M138 119H167V136H141V129H138Z" />
      <path fill="#ffb467" d="M131 108H189V114H131Z M143 121H147V129H143Z" />
      <path fill={ink} d="M151 123H154V127H151Z M166 123H169V127H166Z M157 128H163V130H157Z" />
    </>
  )
}
function Flower({ x, dusted }: { x: number; dusted: boolean }) {
  return (
    <g transform={`translate(${x} 77)`}>
      <path fill={forest} d="M-3 3H3V46H-3Z" />
      <Sprout x={0} y={41} />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${45 * i})`}>
          <path fill="#b04463" d="M-6 6V14H-9V24H-5V27H5V24H9V14H6V6Z" />
          <path fill="#ff8e92" d="M-4 5H4V15H7V22H4V25H-4V22H-7V15H-4Z" />
          <path fill="#ffd0af" d="M-4 19H-1V22H4V24H-4Z" />
        </g>
      ))}
      <circle r="12" fill="#a95c32" />
      <circle r="10" fill="#f9b43e" />
      <path fill="#fff3a7" d="M-7 -5H-4V-8H4V-5H-3V-2H-7Z" />
      {dusted && (
        <g className="fn-twinkle">
          <path fill="#fffa9f" d="M-6 1H-2V5H-6Z M3 -4H6V0H3Z M2 4H5V7H2Z" />
          <path fill="#ffffbb" d="M27 -21H30V-16H35V-13H30V-8H27V-13H22V-16H27Z" />
        </g>
      )}
    </g>
  )
}

function Pollination({ step }: { step: number }) {
  return (
    <>
      <path d="M78 52Q160 -10 242 52" fill="none" stroke="#fff8cc" strokeDasharray="3 5" strokeWidth="2" />
      <Flower x={78} dusted={step === 0} />
      <Flower x={242} dusted={step === 2} />
      {step < 2 && (
        <path
          className="fn-hint"
          transform={`translate(${step ? 242 : 78} 36)`}
          fill="#ffe082"
          stroke="#793e31"
          strokeWidth={2}
          d="M-7 -14H7V-6H12L0 5L-12 -6H-7Z"
        />
      )}
      <g className={'fn-flight fn-stop-' + step}>
        <g className="fn-wings">
          <path
            fill="#f1fffa"
            stroke="#4a5360"
            strokeWidth="1.5"
            d="M-4 -5V-11H-9V-17H-3V-15H1V-9H4V-15H10V-9H8V-5Z"
          />
        </g>
        <path
          fill={ink}
          d="M-18 -2H-14V-6H-9V-9H6V-7H12V-4H15V5H10V9H-8V7H-13V3H-18Z M9 -5V-11H12V-14H14V-10H11V-5Z"
        />
        <path fill="#ffc842" d="M-11 -4H-8V4H-11Z M-4 -7H1V7H-4Z M5 -5H11V-2H13V4H9V7H5Z" />
        <path fill={ink} d="M8 -2H10V2H8Z M-5 9H-3V12H-5Z M4 9H6V12H4Z" />
        {step === 1 && (
          <path
            fill="#ffeb59"
            stroke="#a0672d"
            strokeWidth={1}
            d="M-10 3H-4V10H-10Z M-3 7H4V13H-3Z M-14 1H-11V5H-14Z"
          />
        )}
      </g>
    </>
  )
}

function Dandelion({ step }: { step: number }) {
  return (
    <>
      <path d="M66 131Q76 81 66 70" stroke={forest} strokeWidth={5} fill="none" />
      <path d="M66 131Q76 81 66 70" stroke={green} strokeWidth={2} fill="none" />
      <Sprout x={67} y={124} />
      <circle cx={66} cy={69} r={6} fill="#a4743e" />
      <circle cx={65} cy={68} r={4} fill="#d9903d" />
      {Array.from({ length: 18 }, (_, i) => {
        const sent = i < step * 6,
          angle = (i * 140 * Math.PI) / 180
        const x = sent ? 126 + ((i * 71) % 172) : 66 + Math.round(17 * Math.sin(angle))
        const y = sent ? 21 + ((i * 33) % 74) : 69 - Math.round(17 * Math.cos(angle))
        return (
          <g
            key={i}
            className="fn-sail"
            style={{
              transform: `translate(${x}px,${y}px) rotate(${sent ? 18 + (i % 5) * 5 : i * 140}deg)`,
              transitionDelay: (i % 6) * 0.055 + 's',
            }}
          >
            <g className={sent ? 'fn-float' : ''}>
              <path
                stroke="#fffcef"
                strokeWidth={1.5}
                fill="none"
                d="M0 13V-8M0 0L-7 -5M0 0L7 -5M0 0L-4 -8M0 0L4 -8M-8 -2L0 1L8 -2"
              />
              <path fill="#804b26" d="M-1 10H2V15H-1Z" />
            </g>
          </g>
        )
      })}
      <path
        className="fn-wind"
        fill="none"
        stroke="#fff5c8"
        strokeWidth={2}
        d="M11 74H39V68H34M19 80H44M124 105H178V98H170M186 103H210M222 57H281V51H273"
      />
    </>
  )
}

function Decompose({ step }: { step: number }) {
  return (
    <>
      <path fill="#643b3d" d="M0 109H320V152H0Z" />
      <path fill="#93553c" d="M0 113H78V117H143V113H199V117H251V110H320V145H0Z" />
      {Array.from({ length: 62 }, (_, i) => (
        <rect
          key={i}
          x={(i * 49) % 320}
          y={116 + ((i * 17) % 35)}
          width={2 + (i % 6)}
          height={2}
          fill={i % 3 ? '#6f4237' : '#ca8453'}
        />
      ))}
      {step > 0 && (
        <>
          <path
            stroke="#ffe0ab"
            strokeWidth={1.5}
            strokeDasharray={step === 1 ? '5 4' : undefined}
            fill="none"
            d="M88 103L101 128L119 122L131 115M101 128L86 140M119 122L136 135L171 122L202 135L213 124M136 135V149M171 122L164 108M202 135V146M213 124L225 128L246 109"
          />
          {[77, 235].map((x, i) => (
            <g key={x} transform={`translate(${x} ${104 + i * 3})`}>
              <path fill="#ffe3b2" d="M-4 2V-12H4V2Z" />
              <path fill="#ac4430" d="M-15 -8V-16H-11V-21H-6V-24H6V-21H11V-16H15V-8Z" />
              <path fill="#ff8c51" d="M-13 -10V-14H-9V-19H-5V-22H5V-19H9V-14H13V-10Z" />
              <path fill="#fff5c4" d="M-7 -17H-3V-13H-7Z M3 -20H6V-17H3Z" />
            </g>
          ))}
        </>
      )}
      {step < 3 && (
        <g transform={`translate(162 ${89 + 5 * step}) scale(${1 - step * 0.22})`}>
          <path
            fill="#7c3c2f"
            d="M-54 7H-42V-3H-36V-16H-21V-22H3V-28H21V-33H48V-12H43V1H36V10H25V16H12V21H-6V25H-28V20H-42V14H-54Z"
          />
          <path
            fill={step ? '#bc703d' : '#ea8a35'}
            d="M-42 10V-1H-33V-13H-18V-19H5V-25H23V-30H44V-14H39V-1H32V7H23V13H9V17H-9V21H-26V17H-39Z"
          />
          <path
            stroke="#ffd175"
            fill="none"
            strokeWidth={3}
            d="M-59 15L39 -23M-21 0L-26 -9M-10 -3L5 11M7 -10L12 -20M13 -13L29 -5"
          />
          {step > 0 && <path fill="#a97741" d="M-36 -16H-20V-9H-36ZM11 7H29V20H11ZM34 -29H48V-22H34Z" />}
          {step > 1 && <path fill="#a97741" d="M-4 -36H12V22H-2ZM-35 -8H-22V21H-35ZM19 -28H37V-18H19Z" />}
        </g>
      )}
      {step > 0 &&
        Array.from({ length: step * 8 }, (_, i) => (
          <rect
            key={i}
            x={101 + ((i * 41) % 119)}
            y={99 + ((i * 7) % 19)}
            width={4}
            height={3}
            fill={i % 2 ? '#84442e' : '#d49245'}
          />
        ))}
      {step === 1 &&
        Array.from({ length: 18 }, (_, i) => (
          <rect
            key={i}
            className="fn-rain"
            x={30 + ((i * 63) % 269)}
            y={12 + ((i * 31) % 60)}
            width="2"
            height="8"
            fill="#effafa"
            style={{ animationDelay: -i * 0.121 + 's' }}
          />
        ))}
      {step === 3 && (
        <>
          <path
            d="M158 109L153 126L141 136M153 126L163 137M158 109L169 122L187 130"
            fill="none"
            stroke="#f3c484"
            strokeWidth={2}
          />
          <g className="fn-sprout">
            <path fill={forest} d="M155 109V67H161V109Z" />
            <Sprout x={158} y={67} />
          </g>
          {Array.from({ length: 8 }, (_, i) => (
            <rect
              className="fn-twinkle"
              key={i}
              x={125 + ((i * 31) % 68)}
              y={120 + ((i * 7) % 23)}
              width="3"
              height="3"
              fill="#fff687"
            />
          ))}
        </>
      )}
    </>
  )
}
