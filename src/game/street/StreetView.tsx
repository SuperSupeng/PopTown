import { hasInterior } from './interior/layout'
import IndoorVisit from './IndoorVisit'
import { districtEdition, saveEdition, type Edition } from './streetDetail'
import { StreetSettings, useEnvironment } from './StreetSettings'
import ResidentPrompt from './ResidentPrompt'
import type { ResidentPage } from '../../components/WelcomeModal'
import type { BoardPlan } from '../boardPlans'
import { useScout } from '../useTownScout'
import { space } from '../bayIdentity'
import TownTrail from '../trails/TownTrail'
import TownLiving from '../living/TownLiving'
import { restoreTimer } from '../trails/deskMemory'
import { isSite } from '../trails/trailMap'
import { useKeepsakes } from '../TownKeepsakes'
import { useEffect, useImperativeHandle, type Ref, useLayoutEffect, useRef, useState } from 'react'
import { SHOP_BY_ID } from '../../../shops'
import { t } from '../../core/i18n'
import type { Lang, TimeOfDay, TownActor, TownSpotId } from '../../../shared/street'
import { TOWN_SPOTS } from '../../packs/main-street'
import {
  allStops,
  entrance,
  areaOf,
  rooms,
  zoneNames,
  type Destination,
  type RoomKey,
  type Zone,
} from '../../packs/districts'
import { TownLife } from '../townLife'
import TownDay, { type DayPanel } from '../TownDay'
import { courtyard, districts } from './streetMaps'
import { mountStreet, type StreetState } from './streetController'
import type { EyeMode } from './eye/view'
import './west.css'

type Props = {
  town: boolean
  actors: TownActor[]
  onAgent: () => void
  onHall: () => void
  first: boolean
  onProfile: (page?: ResidentPage) => void
  travelRef: Ref<(id: string) => void>
  lang: Lang
  me: TownActor
  modalOpen: boolean
  timeOfDay: TimeOfDay
  onShop: (id: string) => void
  onSpot: (id: TownSpotId) => void
  onPocket: () => void
  onTime: () => void
  setTime: (phase: TimeOfDay) => void
  onLang: () => void
}

const icons = {
  zoom: <path fill="#ffe5ae" d="M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4z" />,
  town: (
    <>
      <path fill="#ffc557" d="M1 7h2V5h2V3h2V1h2v2h2v2h2v2h2v2H1z" />
      <path fill="#fff1cc" d="M3 9h10v6H9v-4H7v4H3z" />
    </>
  ),
  day: (
    <>
      <path fill="#ffb72c" d="M6 4h4v2h2v4h-2v2H6v-2H4V6h2z" />
      <path
        stroke="#ffcb49"
        strokeWidth="2"
        d="M8 0v3m0 10v3M0 8h3m10 0h3M2 2l2 2m8 8 2 2M2 14l2-2m8-8 2-2"
      />
    </>
  ),
  sunset: (
    <>
      <path fill="#ff9250" d="M5 5h6v2h2v4H3V7h2z" />
      <path stroke="#ffd665" strokeWidth="2" d="M8 1v2m-6 0 2 2m8 0 2-2M0 11h16m-13 3h10" />
    </>
  ),
  night: (
    <>
      <path fill="#fff1a8" d="M7 1v2H5v5h2v2h2v1h4V9h2v3h-2v2h-3v1H5v-1H3v-2H1V5h2V3h2V1z" />
      <path fill="#9ceaff" d="M11 1h1v2h2v1h-2v2h-1V4H9V3h2z" />
    </>
  ),
  bag: (
    <>
      <path fill="#c6683b" d="M5 1h6v3h2v3h2v7h-2v1H3v-1H1V7h2V4h2z" />
      <path fill="#ffbe58" d="M5 2h6v2H5zM4 5h8v3h-2v1H6V8H4zm0 6h8v2H4z" />
      <path fill="#fff8b5" d="M7 8h2v3H7z" />
    </>
  ),
  flower: (
    <>
      <path fill="#fc84a9" d="M6 1h4v2h1v2h4v4h-2v1h-2v1h2v3h-3v1H8v-2H7v2H4v-1H3v-3h2v-1H3V9H1V5h4V3h1z" />
      <path fill="#ffd5e3" d="M6 1h4v2H6zM1 5h4v2H1zm10 0h4v2h-4zM3 11h2v2H3zm8 0h2v2h-2z" />
      <path fill="#ffe866" d="M7 6h2v1h1v2H9v1H7V9H6V7h1z" />
    </>
  ),
  arrow: <path fill="#fff0c4" d="M1 7h2V5h2V3h3v3h7v4H8v3H5v-2H3V9H1z" />,
}

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" shapeRendering="crispEdges">
      {icons[name]}
    </svg>
  )
}

export default function StreetView({
  town,
  actors,
  onAgent,
  onHall,
  onProfile,
  first,
  travelRef,
  me,
  lang,
  modalOpen,
  timeOfDay,
  onShop,
  onSpot,
  onTime,
  setTime,
  onLang,
  onPocket,
}: Props) {
  const [landing] = useState(() => {
    if (!town) return
    const params = new URLSearchParams(location.search)
    const site = params.get('trail')
    if (isSite(site)) return site
    if (!isSite(params.get('play')) && !params.has('piece') && (restoreTimer()?.end ?? 0) > Date.now())
      return 'office'
  })
  const [entry] = useState(() => {
    const place = !landing && town && new URLSearchParams(location.search).get('play')
    return place && Object.hasOwn(allStops, place) ? (place as Destination) : undefined
  })
  const [area, setArea] = useState<Zone>(landing ? areaOf(landing) : entry ? areaOf(entry) : 'bay')
  const [life] = useState(() => (town ? new TownLife() : undefined))
  const [editions, setEditions] = useState<Partial<Record<Zone, Edition>>>({})
  const classic = town && (editions[area] ?? districtEdition(area, space)) === 'classic'
  const [inside, setInside] = useState<Destination>()
  const [placeId, setPlaceId] = useState<string>()
  const environment = useEnvironment()
  useEffect(() => life?.connectTown(space, me.id), [life, me.id])
  const map = town ? districts[area] : courtyard
  const [mode, setMode] = useState<EyeMode>('map')
  const cameraPreference = useRef({ enabled: false, notify: setMode })
  const eye = mode === 'eye'
  const [panel, setPanel] = useState<DayPanel>()
  const [peer, setPeer] = useState<string>()
  useEffect(() => {
    if (panel !== 'friends') setPeer(undefined)
  }, [panel])
  const [plans, setPlans] = useState<BoardPlan[]>([])
  const [shop, setShop] = useState<Destination>()
  const [trailSite, setTrailSite] = useState<Destination>()
  const [cupSite, setCupSite] = useState<Destination>()
  const venue = cupSite || trailSite
  const arrivalAction = useRef<(() => void) | undefined>(undefined)
  const spawn = useRef(landing)
  const previousArea = useRef<Zone | undefined>(undefined)
  useEffect(() => {
    if (!modalOpen) setShop(undefined)
  }, [modalOpen])
  useEffect(() => {
    if (!town) return
    const change = (e: Event) => {
      const place = (e as CustomEvent).detail
      setCupSite(place === 'clay' || place === 'coffee' ? place : undefined)
    }
    window.addEventListener('town:cup-presence', change)
    return () => window.removeEventListener('town:cup-presence', change)
  }, [town])
  useEffect(() => {
    if (!town) return
    const walkIn = (event: Event) => {
      const { id, site } = (event as CustomEvent).detail ?? {}
      if (!isSite(site) || typeof id !== 'string' || !id) return
      const zone = areaOf(site)
      if ((editions[zone] ?? districtEdition(zone, space)) === 'classic') {
        travel(site, () =>
          window.dispatchEvent(new CustomEvent('town:living', { detail: { tab: 'street', id } })),
        )
        return
      }
      travel(site, () => {
        setPlaceId(id)
        setInside(site)
      })
    }
    window.addEventListener('town:enter-shop', walkIn)
    return () => window.removeEventListener('town:enter-shop', walkIn)
  }, [town, area, editions])
  const pending = useRef<string | undefined>(entry)
  const autoTour = useRef(new URLSearchParams(window.location.search).get('tour') === '1')
  function jump(zone: Zone, key?: string, arrived?: () => void, from?: Zone) {
    setMenu(false)
    setPanel(undefined)
    setInside(undefined)
    setPlaceId(undefined)
    arrivalAction.current = arrived
    if (area === zone) {
      if (key) visit(key, arrived)
      return
    }
    previousArea.current = from
    spawn.current = undefined
    autoTour.current = false
    setHint(undefined)
    setStatus('loading')
    pending.current = key
    setArea(zone)
  }
  const stamp = (key: string) => window.dispatchEvent(new CustomEvent('town:arrive', { detail: key }))
  const travel = (key: Destination, arrived?: () => void) =>
    jump(
      areaOf(key),
      key,
      arrived &&
        (() => {
          stamp(key)
          arrived()
        }),
    )
  useEffect(() => {
    if (life) life.lang = lang
  }, [life, lang])
  useEffect(() => {
    if (!town) return
    const timer = setTimeout(
      () => setTime(timeOfDay === 'day' ? 'sunset' : timeOfDay === 'sunset' ? 'night' : 'day'),
      timeOfDay === 'day' ? 180000 : 90000,
    )
    return () => clearTimeout(timer)
  }, [timeOfDay, town, setTime])
  const canvas = useRef<HTMLCanvasElement>(null)
  const mapPin = useRef<HTMLSpanElement>(null)
  const controller = useRef<ReturnType<typeof mountStreet> | null>(null)
  const [hint, setHint] = useState<string>()
  const [menu, setMenu] = useState(false)
  const keep = useKeepsakes()
  const scout = useScout()
  const outing = scout?.trip
  useEffect(() => {
    if (!life) return
    life.explore(outing && outing.until > outing.start ? outing.tone : undefined, area, me, keep?.pet?.grid)
  }, [life, area, me, outing, keep?.pet])
  const [livingOpen, setLivingOpen] = useState(false)
  const [trailOpen, setTrailOpen] = useState(false)
  useEffect(() => {
    life?.syncAgents(actors)
  }, [life, actors])
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const label = (key: string) => {
    const stop = map.stops[key]
    if (stop.shop) return SHOP_BY_ID.get(stop.shop)!.name[lang]
    if (stop.spot) return TOWN_SPOTS[stop.spot].title[lang]
    return stop.name?.[lang] ?? key
  }
  function activate(key: string) {
    const stop = map.stops[key]
    if (town && key in rooms) return setPanel(key as RoomKey)
    if (town && isSite(key) && (stop.shop || stop.spot || key === 'hall')) setShop(key)
    if (stop.shop) onShop(stop.shop)
    else if (stop.spot) onSpot(stop.spot)
    else if (key === 'hall') onHall()
    else if (town) window.dispatchEvent(new CustomEvent('town:trail', { detail: key }))
  }
  const blocked = modalOpen || menu || !!panel || trailOpen || livingOpen
  const state: StreetState = {
    paused: blocked || !!inside,
    suspended: !!inside,
    climate: town && !classic ? environment.climate : undefined,
    sound: town ? environment.sound : undefined,
    classic,
    me,
    timeOfDay,
    setTime,
    life,
    onCup: (cup) => keep?.open({ cup }),
    onPerson: (person) => setPanel({ person }),
    onPeer: (id) => {
      setPeer(id)
      setPanel('friends')
    },
    enter(key) {
      const stop = map.stops[key]
      if (stop.to) return jump(stop.to, undefined, undefined, area)
      if (town) stamp(key)
      if (town && !classic && hasInterior(key)) {
        setPlaceId(undefined)
        return setInside(key)
      }
      activate(key)
    },
  }
  const resume = useRef<ReturnType<ReturnType<typeof mountStreet>['position']> | undefined>(undefined)
  function switchEdition() {
    const edition = classic ? 'current' : 'classic'
    resume.current = controller.current?.position()
    setHint(undefined)
    setMenu(false)
    setStatus('loading')
    setEditions((previous) => ({ ...previous, [area]: edition }))
    saveEdition(area, space, edition)
  }
  const latest = useRef(state)
  useLayoutEffect(() => {
    latest.current = state
  })
  useEffect(() => {
    const restore = resume.current
    const key = restore ? undefined : spawn.current
    const loaded = (next: 'ready' | 'failed') => {
      setStatus(next)
      if (next === 'ready' && key) stamp(key)
    }
    const from = previousArea.current
    const arrival =
      restore ?? (key ? map.stops[key] : from && map.area ? entrance(map.area, from) : map.arrival)
    const scene = mountStreet(
      { ...map, arrival },
      canvas.current!,
      mapPin.current!,
      () => latest.current,
      setHint,
      loaded,
      town ? cameraPreference.current : undefined,
      restore?.facing ?? (from && map.area ? (arrival.y < 450 ? 'down' : 'up') : undefined),
    )
    controller.current = scene
    const destination = pending.current
    if (!restore && destination) {
      // Direct activity links keep opening the requested workshop.
      scene.visit(
        destination,
        arrivalAction.current ??
          (destination === entry
            ? () => {
                stamp(destination)
                activate(destination)
              }
            : undefined),
      )
    } else if (!restore && autoTour.current) scene.startTour()
    resume.current = undefined
    return () => scene.destroy()
  }, [map, classic])

  const previousVenue = useRef<Destination | undefined>(undefined)
  useEffect(() => {
    const changed = previousVenue.current !== venue
    previousVenue.current = venue
    if (!venue) return
    const district = areaOf(venue)
    if (area !== district) {
      if (changed) jump(district)
      return
    }
    controller.current?.visit(venue, () => stamp(venue), true)
  }, [area, venue])

  const visit = (key: string, arrived?: () => void) => {
    setMenu(false)
    canvas.current?.focus({ preventScroll: true })
    controller.current?.visit(key, arrived)
  }
  useImperativeHandle(travelRef, () => (id: string) => {
    const stops = town ? districts.bay.stops : map.stops
    const key = Object.keys(stops).find((k) => k === id || stops[k].shop === id)
    if (key) jump('bay', key)
  })
  const name = town ? zoneNames[area][lang] : t(lang, '西街', 'West Street')
  const zoom = t(lang, '切换全景与近景', 'Toggle zoom')
  const back = t(lang, '前往公共主街', 'Visit public Main Street')
  const phase = t(lang, '切换时段', 'Change time of day')
  const bag = t(lang, '打开背包', 'Open pocket')
  const toggleEye = eye
    ? t(lang, '返回俯视', 'Overhead')
    : mode === 'loading'
      ? t(lang, '取消载入', 'Cancel loading')
      : t(lang, '第一人称', 'First person')
  const lookHelp = t(
    lang,
    '拖动环顾，点地面行走，点作品查看，点门进店。',
    'Drag to look. Tap to walk, view an exhibit or enter a shop.',
  )
  const instructions = eye
    ? lookHelp +
      t(lang, '左右键转向，WASD 移动，V 返回俯视。', ' Turn with ← →, move with WASD, return with V.')
    : (town
        ? t(
            lang,
            '点自己或按 V 切换视角，角色会继续前往目的地。走到路牌可换街区。',
            'Tap yourself or press V for first person. Your walk continues. Follow signs to cross districts. ',
          )
        : '') +
      t(
        lang,
        '点地面行走，触屏可按住拖动。点店铺自动走到门口。也可以用方向键或 WASD 移动，按 E 互动。',
        'Tap to walk, drag to steer on touchscreens or choose a shop. Move with WASD or arrows and press E to interact.',
      )

  return (
    <>
      <main
        className={town ? 'west town' : 'west'}
        data-view={mode}
        data-district={area}
        data-edition={classic ? 'classic' : 'current'}
        hidden={!!inside}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setMenu(false)
        }}
      >
        <canvas
          data-area={area}
          data-ready={status}
          tabIndex={0}
          ref={canvas}
          aria-label={name + ' · ' + instructions}
        />
        {status !== 'ready' && (
          <div className="west-loading" role="status">
            {status === 'loading' ? (
              name + '…'
            ) : (
              <>
                {town && !classic && (
                  <button onClick={switchEdition}>
                    {t(lang, '用旧版打开本区', 'Open classic district')}
                  </button>
                )}
                <a href={location.href}>
                  {t(lang, '场景加载失败，点此重试', 'Could not load scene. Try again')}
                </a>
              </>
            )}
          </div>
        )}
        {menu && (
          <button
            className="west-backdrop"
            aria-label={t(lang, '收起路牌', 'Close guide')}
            onClick={() => setMenu(false)}
          />
        )}
        <nav className="west-tools" aria-label={name}>
          <div className="west-panel">
            <a
              href={'/main?' + new URLSearchParams({ lang, returnSpace: space })}
              title={back}
              aria-label={back}
            >
              <Icon name="arrow" />
            </a>
            <button
              title={t(lang, '打开地图和路线', 'Open map and routes')}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icon name={town ? 'town' : 'flower'} />
              {name}
              <span className="west-chevron" />
            </button>
          </div>
          <div className="west-panel">
            {town && (
              <button
                type="button"
                className="eye-toggle"
                aria-label={toggleEye}
                aria-pressed={eye}
                title={toggleEye + ' (V)'}
                aria-keyshortcuts="V"
                disabled={status !== 'ready' || menu}
                onClick={() => {
                  setMenu(false)
                  controller.current?.toggleView()
                  canvas.current?.focus({ preventScroll: true })
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {eye ? (
                    <path fill="currentColor" d="M2 4h8v7H2zM13 4h9v4h-9zM2 14h8v6H2zM13 11h9v9h-9z" />
                  ) : (
                    <>
                      <path d="M1 12Q12 -3 23 12Q12 27 1 12Z" fill="#ffe1a3" />
                      <circle cx="12" cy="12" r="5" fill="#372440" />
                      <circle cx="13" cy="11" r="2" fill="white" />
                    </>
                  )}
                </svg>
                <span>{toggleEye}</span>
              </button>
            )}
            <button title={zoom} aria-label={zoom} onClick={() => controller.current?.toggleZoom()}>
              <Icon name="zoom" />
            </button>
            <button title={phase} aria-label={phase} onClick={onTime}>
              <Icon name={timeOfDay} />
            </button>
            {town && keep && (
              <button
                className="cup-inbox"
                title={t(lang, '杯底来信 · 小票匣', 'Cup letters · Receipt box')}
                aria-label={
                  t(lang, '杯底来信 · 小票匣', 'Cup letters · Receipt box') +
                  (keep.unread ? ' · ' + keep.unread : '')
                }
                onClick={() => {
                  setMenu(false)
                  keep.open('box')
                }}
              >
                <svg width="20" height="20" viewBox="0 0 20 20" shapeRendering="crispEdges" aria-hidden>
                  <path
                    fill="#a35030"
                    d="M2 6h16v7h-4v3H4v-2H2zm12 2v3h2V8zM1 17h16v2H1z"
                    fillRule="evenodd"
                  />
                  <path fill="#f6c37e" d="M4 8h8v5h-2v1H6v-1H4z" />
                  <path fill="#7a4534" d="M5 1h2v3H5zm5 1h2v3h-2z" />
                </svg>
                {!!keep.unread && <i>{keep.unread}</i>}
              </button>
            )}
            <button
              title={bag}
              aria-label={bag}
              onClick={() => {
                setMenu(false)
                onPocket()
              }}
            >
              <Icon name="bag" />
            </button>
            <button
              className="west-me"
              aria-label={t(lang, '我的 · 个人资料和镇民护照', 'Me · Profile and passport')}
              aria-haspopup="dialog"
              onClick={() => {
                setMenu(false)
                onProfile()
              }}
            >
              <img src={'/assets/poptown/portraits/avatar_' + me.avatar + '.png'} alt="" />
              {t(lang, '我的', 'Me')}
              <b>· {me.name}</b>
            </button>
          </div>
        </nav>
        {town && !menu && !modalOpen && !panel && !trailOpen && !livingOpen && status === 'ready' && (
          <>
            {mode !== 'map' && (
              <div className={'eye-note ' + mode} key={mode} role="status">
                {mode === 'loading'
                  ? t(lang, '正在走进小镇…', 'Entering the street…')
                  : mode === 'error'
                    ? t(lang, '街景载入失败，可点眼睛重试', 'Street unavailable. Tap the eye to retry.')
                    : lookHelp}
              </div>
            )}
            {eye && (
              <button
                type="button"
                className="eye-step"
                aria-label={t(lang, '按住向前走', 'Hold to walk forward')}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  e.currentTarget.setPointerCapture(e.pointerId)
                  controller.current?.advance(true)
                }}
                onContextMenu={(e) => e.preventDefault()}
                onPointerCancel={() => controller.current?.advance(false)}
                onPointerUp={() => controller.current?.advance(false)}
                onLostPointerCapture={() => controller.current?.advance(false)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') controller.current?.advance(true)
                }}
                onKeyUp={() => controller.current?.advance(false)}
                onBlur={() => controller.current?.advance(false)}
              >
                <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
                  <path d="M4 17 14 7l10 10M7 23l7-7 7 7" stroke="currentColor" strokeWidth="3" fill="none" />
                </svg>
              </button>
            )}
          </>
        )}
        {town && (
          <ResidentPrompt
            first={first}
            lang={lang}
            onOpen={onProfile}
            onMake={() => keep?.open('make')}
            hasValue={!!keep?.overview?.mine.length || !!keep?.overview?.letters.length}
            visible={!eye && !menu && !modalOpen && !panel && !trailOpen && !livingOpen && status === 'ready'}
          />
        )}
        <section className={menu ? 'west-guide west-panel' : 'west-mini'} hidden={!!hint && !menu}>
          {menu && (
            <header>
              {town ? t(lang, '全镇导览', 'Town guide') : t(lang, '樱花庭院', 'Cherry Courtyard')}
              <button onClick={onLang}>{lang === 'zh' ? 'EN' : '中文'}</button>
            </header>
          )}
          <button
            className="west-map"
            style={{ backgroundImage: 'url(' + map.thumbnail + ')' }}
            aria-label={t(lang, '全景地图', 'Panorama map')}
            onClick={(e) => {
              if (!menu) return setMenu(true)
              if (e.detail) {
                const rect = e.currentTarget.getBoundingClientRect()
                controller.current?.select({
                  x: ((e.clientX - rect.left) / rect.width) * map.size.width,
                  y: ((e.clientY - rect.top) / rect.height) * map.size.height,
                })
              }
              setMenu(false)
              canvas.current?.focus({ preventScroll: true })
            }}
          >
            <span ref={mapPin} />
          </button>
          {menu && (
            <>
              <button
                disabled={status !== 'ready'}
                onClick={() => {
                  setMenu(false)
                  controller.current?.startTour()
                  canvas.current?.focus({ preventScroll: true })
                }}
              >
                {t(lang, '自动漫游', 'Walking tour')}
                <span>▶ {town ? (area === 'bay' ? '80s' : '') : '45s'}</span>
              </button>
              <div className="street-destinations">
                {Object.keys(map.stops).map((key) => (
                  <button key={key} disabled={status !== 'ready'} onClick={() => visit(key)}>
                    {label(key)}
                    <span>→</span>
                  </button>
                ))}
              </div>
              <a
                className="street-link"
                href={(town ? '/west' : '/town') + '?' + new URLSearchParams({ lang, space })}
              >
                {town
                  ? t(lang, '前往西街庭院', 'Visit West Street')
                  : t(lang, '前往樱花海湾全镇', 'Explore the full town')}{' '}
                ↗
              </a>
              <button
                onClick={() => {
                  setMenu(false)
                  onProfile()
                }}
              >
                {t(lang, '我的 · 资料与护照', 'Me · Profile and passport')}
                <span>→</span>
              </button>
              {town && (
                <>
                  <button
                    onClick={() => {
                      setMenu(false)
                      onAgent()
                    }}
                  >
                    {t(lang, '我的分身', 'My agent')}
                    <span>→</span>
                  </button>
                  {keep?.pet && (
                    <button onClick={() => keep.adopt(null)}>
                      {t(lang, '让跟宠休息', 'Rest pet')} · {keep.pet.title}
                      <span>↩</span>
                    </button>
                  )}
                </>
              )}
              {town && (
                <StreetSettings
                  environment={environment}
                  lang={lang}
                  classic={classic}
                  switchEdition={switchEdition}
                />
              )}
              <p>{instructions}</p>
              {town && (
                <p>
                  {t(
                    lang,
                    '散步遇见彩泡泡？点破三颗，看看脚下发生什么。也可以按 F。',
                    'Pop three bubbles while walking for a surprise. Tap a bubble or press F.',
                  )}
                </p>
              )}
            </>
          )}
        </section>
        {!menu && !modalOpen && !panel && hint && map.stops[hint] && (
          <button className="west-panel west-hint" onClick={() => visit(hint)}>
            <kbd>E</kbd>
            {label(hint)}
          </button>
        )}
      </main>
      {life && (
        <div className="town-actions">
          <TownTrail
            life={life}
            area={area}
            travel={travel}
            lang={lang}
            hidden={!!inside || menu || modalOpen || livingOpen || !!panel || status !== 'ready'}
            onOpenChange={setTrailOpen}
            onActivity={setTrailSite}
            onPlans={setPlans}
          />
          <TownLiving
            {...{ life, area, lang, classic }}
            onOpenChange={setLivingOpen}
            hidden={!!inside || menu || modalOpen || trailOpen || !!panel || status !== 'ready'}
          />
        </div>
      )}
      {life && (
        <TownDay
          {...{ me, life, lang, panel, setPanel, area, jump, travel, onAgent }}
          peer={peer}
          plans={plans}
          presence={venue || inside || (modalOpen ? shop : undefined)}
          hidden={!!inside || menu || modalOpen || livingOpen || trailOpen || status !== 'ready'}
        >
          {(day) =>
            inside && (
              <IndoorVisit
                key={inside + (placeId ?? '')}
                {...{ placeId, day, me, lang }}
                site={inside}
                label={label(inside)}
                phase={timeOfDay}
                paused={blocked}
                onExit={() => {
                  setPlaceId(undefined)
                  setInside(undefined)
                  requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }))
                }}
                onUse={() => activate(inside)}
              />
            )
          }
        </TownDay>
      )}
    </>
  )
}
