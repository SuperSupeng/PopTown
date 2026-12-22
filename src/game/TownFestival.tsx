import { useEffect, useState } from 'react'
import type { Lang } from '../../shared/street'
import type { Zone } from '../packs/districts'
import './townFestival.css'

export type Festival = {
  id: string
  end: number
  pets: number
  goal: number
  helpers: number
  outcome: 'playing' | 'awake' | 'asleep'
}
type Props = {
  lang: Lang
  area: Zone
  hidden: boolean
  online: boolean
  festival: Festival | null
  send: (msg: object) => void
}

// The face, ears, tail and paws move independently on a shared pixel grid.
function Tabby({ awake = false, small = false }: { awake?: boolean; small?: boolean }) {
  return (
    <svg
      className="town-tabby"
      aria-hidden="true"
      viewBox={small ? '7 7 49 35' : '0 0 100 54'}
      shapeRendering="crispEdges"
    >
      {!small && (
        <>
          <ellipse cx="51" cy="47" rx="46" ry="5" fill="#391a3866" />
          <g className="tabby-tail">
            <path fill="#452737" d="M74 41V36H86V32H91V23H88V17H86V12H89V10H95V14H98V19H100V36H96V40H91V43H74Z" />
            <path fill="#e97a35" d="M74 39H88V36H93V21H91V17H89V13H94V16H96V20H98V34H94V38H89V41H74Z" />
            <path fill="#ffe1a7" d="M89 13H94V16H96V20H92V18H89Z" />
            <path fill="#b34b29" d="M93 25H98V29H93Z M92 34H96V38H92Z" />
          </g>
          <g className="tabby-belly">
            <path fill="#452737" d="M24 30H34V23H43V19H52V15H73V17H81V21H86V27H89V40H86V44H82V47H24Z" />
            <path fill="#f99537" d="M25 32H37V25H45V21H54V17H72V19H79V23H84V28H87V40H84V43H79V45H25Z" />
            <path fill="#ffbf57" d="M46 23H54V17H72V19H79V23H66V25H46Z" />
            <path fill="#ba572b" d="M55 17H60V24H58V27H55Z M66 17H71V26H68V29H66Z M77 20H81V28H78V30H76Z" />
            <path fill="#ffdf98" d="M41 36H56V34H72V36H78V39H83V43H79V45H41Z" />
          </g>
        </>
      )}
      <g className="tabby-face">
        <path
          fill="#452737"
          d="M10 23H12V8H16V10H19V12H22V15H38V13H41V10H44V8H48V23H51V34H48V38H44V41H38V43H22V41H16V39H12V35H9V23Z"
        />
        <path
          fill="#ffae44"
          d="M12 25H14V11H16V13H19V15H22V17H39V15H42V13H44V11H46V25H49V33H46V37H42V39H36V41H24V39H18V37H14V33H11V25Z"
        />
        <path fill="#e07154" d="M16 15H18V18H20V20H16Z M44 15H42V18H40V20H44Z" />
        <path
          fill="#bd5628"
          d="M23 17H26V22H23Z M29 17H32V24H29Z M35 17H38V22H35Z M12 25H17V28H12Z M44 25H49V28H44Z"
        />
        <path fill="#fff0bb" d="M14 33H22V32H26V29H34V32H39V33H46V37H42V39H36V41H24V39H18V37H14Z" />
        <path fill="#f58761" d="M16 31H21V33H16Z M39 31H44V33H39Z" />
        <path
          fill="#452737"
          d={
            awake ? 'M20 25H24V30H20Z M36 25H40V30H36Z' : 'M18 27H20V29H24V27H26V31H18Z M34 27H36V29H40V27H42V31H34Z'
          }
        />
        <path fill="#693039" d="M28 31H32V33H31V35H34V34H36V37H31V36H29V37H24V34H26V35H29V33H28Z" />
      </g>
      {!small && (
        <path
          stroke="#452737"
          strokeWidth="2"
          fill="#ffe1a3"
          d="M14 41H24V43H26V48H12V44H14Z M34 41H44V43H46V48H32V44H34Z M69 41H79V43H81V48H67V44H69Z"
        />
      )}
    </svg>
  )
}

export default function TownFestival({ lang, area, hidden, online, festival, send }: Props) {
  const zh = lang === 'zh'
  const [opened, setOpened] = useState(false)
  const [now, tick] = useState(Date.now)
  const [asked, setAsked] = useState(false)
  const playing = festival?.outcome === 'playing'
  const awake = festival?.outcome === 'awake'
  useEffect(() => {
    if (asked && festival) {
      setOpened(true)
      setAsked(false)
    }
    if (!festival) setOpened(false)
  }, [asked, festival])
  useEffect(() => {
    if (!playing || !opened) return
    tick(Date.now())
    const timer = setInterval(() => tick(Date.now()), 250)
    return () => clearInterval(timer)
  }, [opened, playing])
  if (hidden || area !== 'bay' || !online) return null
  const label = playing
    ? zh
      ? '一起撸猫'
      : 'Join the pat'
    : awake
      ? zh
        ? '醒啦'
        : 'Awake!'
      : zh
        ? '广场奇遇'
        : 'Cat visit'
  return (
    <>
      <button
        className={'tabby-call' + (playing ? ' active' : '')}
        title={zh ? '和镇民一起用 60 秒唤醒大橘' : 'Wake Marmalade together in 60 seconds'}
        onClick={() => {
          if (festival) setOpened(!opened)
          else {
            setAsked(true)
            send({ type: 'festival', action: 'start' })
          }
        }}
      >
        <Tabby small awake={!!awake} />
        {label}
      </button>
      {festival && opened && (
        <section className="tabby-event" aria-label={label}>
          <div>
            <button className="tabby-hide" onClick={() => setOpened(false)} aria-label={zh ? '收起奇遇' : 'Minimize'}>
              ×
            </button>
            <b>
              {playing
                ? zh
                  ? '点点大橘，叫它起床！'
                  : 'Tap to wake Marmalade!'
                : awake
                  ? zh
                    ? '喵！闻到晴光咖啡的香气啦。'
                    : 'Mmm! I smell coffee!'
                  : zh
                    ? '再让它睡一会儿吧。'
                    : 'Let’s let it sleep.'}
            </b>
            {playing ? (
              <>
                <progress max={festival.goal} value={festival.pets} />
                <span>
                  {festival.pets}/{festival.goal} · {festival.helpers} {zh ? '人参与' : 'helpers'} ·{' '}
                  {Math.max(0, Math.min(60, Math.ceil((festival.end - now) / 1000)))}s
                </span>
              </>
            ) : (
              awake && (
                <button
                  className="tabby-cafe"
                  onClick={() => {
                    setOpened(false)
                    window.dispatchEvent(new CustomEvent('town:cup', { detail: 'cafe' }))
                  }}
                >
                  {zh ? '跟它去喝一杯 →' : 'Follow to the café →'}
                </button>
              )
            )}
          </div>
          <button
            className="tabby-pat"
            disabled={!playing}
            onClick={() => send({ type: 'festival', action: 'pet', id: festival.id })}
            aria-label={zh ? '摸摸大橘' : 'Pet Marmalade'}
          >
            <Tabby awake={!!awake} />
            {festival.pets > 0 && <i key={festival.pets}>♥</i>}
          </button>
        </section>
      )}
    </>
  )
}
