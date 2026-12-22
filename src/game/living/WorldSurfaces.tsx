import { useRef, useEffect, useState } from 'react'
import { space } from '../bayIdentity'
import { deskKey, readLocal } from '../trails/deskMemory'
import { useTownKeepsakes } from '../TownKeepsakes'
import { loadCupPainter, type TinyCup } from '../keepsakes'
import { getWorld, type Place, type Craft, type World, formatSchedule, gameLabel } from './worldClient'
import { Visual, Awning } from './WorldArt'
import RemoteQR from '../remote/RemoteQR'
import './living.css'
import './surfaces.css'
const zh = document.documentElement.lang.startsWith('zh')
const lang = zh ? 'zh' : 'en'
const link = (query: string) => location.origin + '/?space=' + space + '&' + query
type Projection = {
  places: Place[]
  now: number
  cups: TinyCup[]
  latest: (Pick<Craft, 'text' | 'cells' | 'id' | 'place' | 'created'> & {
    rule: Place['rule']
    stage?: number
  })[]
}
function ProjectedCup({ cup }: { cup: TinyCup }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let active = true
    void loadCupPainter()
      .then(() => {
        if (active && ref.current) window.Pottery?.paint(ref.current, cup.shape, true)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [cup])
  return <canvas ref={ref} aria-label={zh ? '手捏杯' : 'Handmade cup'} />
}
function Wall() {
  const [data, set] = useState<Projection>()
  const [offline, fail] = useState(false)
  const [place, select] = useState(new URLSearchParams(location.search).get('place') || '')
  const [text, toggle] = useState(false)
  const [turn, advance] = useState(0)
  const [paused, pause] = useState(false)
  useEffect(() => {
    const ctrl = new AbortController()
    let loading = false
    const poll = async () => {
      if (document.hidden || loading) return
      loading = true
      try {
        const r = await fetch('/wall-api?' + new URLSearchParams({ space, place }), {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (!r.ok) throw Error()
        const snapshot = await r.json()
        if (!ctrl.signal.aborted) {
          set(snapshot)
          fail(false)
        }
      } catch {
        if (!ctrl.signal.aborted) {
          fail(true)
          set(undefined)
        }
      } finally {
        loading = false
      }
    }
    void poll()
    const id = setInterval(poll, 12000)
    document.addEventListener('visibilitychange', poll)
    return () => {
      clearInterval(id)
      ctrl.abort()
      document.removeEventListener('visibilitychange', poll)
    }
  }, [place])
  useEffect(() => {
    if (paused) return
    const id = setInterval(() => {
      if (!document.hidden) advance((n) => n + 1)
    }, 8000)
    return () => clearInterval(id)
  }, [paused])
  const stores = (data?.places || []).filter((p) => (place ? p.id === place : p.open))
  const tiles = (data?.latest || []).filter(
    (a) => (!place || a.place === place) && (text || a.cells || a.rule.game === 'garden'),
  )
  const cups = place ? [] : data?.cups || []
  const index = turn % (tiles.length + cups.length || 1)
  const cup = cups[index],
    art = tiles[index - cups.length]
  const shop = cup
    ? undefined
    : art
      ? data?.places.find((p) => p.id === art.place)
      : stores[turn % stores.length]
  const url = link(cup ? 'cup=' + cup.id : shop ? 'place=' + shop.id : 'living=street')
  return (
    <main className="lv-surface lv-wall">
      <header>
        <b>POPTOWN　/　{space}</b>
        <span>
          {offline ? (zh ? '正在重连' : 'Reconnecting') : !data ? '…' : zh ? '镇民作品展' : 'Town exhibition'}
        </span>
      </header>
      <section>
        <div className="lv-exhibit">
          <div className="lv-stage">
            {cup ? (
              <ProjectedCup cup={cup} />
            ) : art ? (
              <Visual art={{ ...art, medium: art.rule.medium, mine: false, saved: 0, watered: 0 }} />
            ) : (
              <Awning theme={shop?.rule.theme || 'tea'} />
            )}
          </div>
          <small>
            {cup
              ? zh
                ? '晴光咖啡馆'
                : 'Sunny café'
              : shop
                ? gameLabel[shop.rule.game][zh ? 0 : 1] + ' · ' + formatSchedule(shop, lang)
                : zh
                  ? '欢迎来到小镇'
                  : 'Welcome to PopTown'}
          </small>
          <strong>
            {text && art
              ? art.text
              : text && shop && !cup
                ? shop.rule.title
                : cup
                  ? zh
                    ? '选一只手捏杯喝咖啡'
                    : 'Pick a handmade cup'
                  : shop
                    ? zh
                      ? '来，留下一件作品'
                      : 'Make something together'
                    : zh
                      ? '来开第一家店吧'
                      : 'Start a shop'}
          </strong>
          {text && shop && !cup && (
            <p>
              {shop.rule.title} · {shop.rule.prompt}
            </p>
          )}
        </div>
        <aside>
          <RemoteQR url={url} label={zh ? '扫码入镇' : 'Join the town'} />
          <b>{zh ? '扫码入镇' : 'Scan to join'}</b>
          <small>{zh ? '带上手机，一起玩' : 'Play on your phone'}</small>
        </aside>
      </section>
      <footer>
        <select
          aria-label="Shop"
          value={place}
          onChange={(e) => {
            select(e.target.value)
            advance(0)
          }}
        >
          <option value="">{zh ? '全镇轮播' : 'All exhibits'}</option>
          {data?.places.map((p, i) => (
            <option key={p.id} value={p.id}>
              {text ? p.rule.title : i + 1 + ' · ' + gameLabel[p.rule.game][zh ? 0 : 1]}
            </option>
          ))}
        </select>
        <button onClick={() => toggle(!text)}>
          {text ? (zh ? '隐藏投稿文字' : 'Hide submissions') : zh ? '显示投稿文字' : 'Show submissions'}
        </button>
        <button onClick={() => pause(!paused)}>{paused ? '▶' : 'Ⅱ'}</button>
        <button onClick={() => advance((n) => n + 1)} aria-label="Next">
          →
        </button>
        <button
          onClick={() =>
            void (
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            )?.catch(() => {})
          }
        >
          {zh ? '全屏' : 'Fullscreen'}
        </button>
      </footer>
    </main>
  )
}

function Window() {
  const cup = useTownKeepsakes(true)
  const [clock, tick] = useState(Date.now)
  const [world, set] = useState<World>()
  const [rain, toggle] = useState(false)
  const [quiet, unavailable] = useState(false)
  useEffect(() => {
    const ctrl = new AbortController()
    const refresh = () => {
      if (!document.hidden)
        void getWorld('', undefined, ctrl.signal)
          .then(set)
          .catch(() => {})
    }
    refresh()
    const id = setInterval(refresh, 60000)
    const timer = setInterval(() => {
      if (!document.hidden) tick(Date.now())
    }, 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      clearInterval(id)
      ctrl.abort()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  useEffect(() => {
    if (!rain) return
    let ctx: AudioContext | undefined
    try {
      ctx = new AudioContext()
      const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
        samples = b.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.12
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      src.buffer = b
      src.loop = true
      filter.type = 'lowpass'
      filter.frequency.value = 1550
      src.connect(filter).connect(ctx.destination)
      src.start()
      void ctx.resume().catch(() => unavailable(true))
    } catch {
      unavailable(true)
    }
    return () => {
      void ctx?.close()
    }
  }, [rain])
  const now = new Date(clock),
    hh = now.getHours()
  const sessions = readLocal<{ end: number }[]>(deskKey + '.intervals', [])
  const end = Array.isArray(sessions) ? sessions.at(-1)?.end : 0
  const focus = end && end > clock ? Math.ceil((end - clock) / 1000) : 0
  const post =
    world?.inbox.find((n) => n.type === 'relay' && !n.seen) ||
    world?.pass?.draft ||
    world?.pass?.picked ||
    world?.pass?.finding
  const linkTo = cup.unread ? 'box' : post ? 'post' : 'street'
  return (
    <main
      className={
        'lv-surface lv-dock ' +
        (hh < 6 || hh >= 19 ? 'moon' : hh >= 16 ? 'sunset' : '') +
        (rain ? ' raining' : '')
      }
    >
      <header>
        <b>POPTOWN</b>
        <time>{now.toLocaleTimeString(zh ? 'zh-CN' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
      </header>
      <div className="lv-sill">
        <Awning theme="tea" />
        <a className="lv-action" href={link('living=' + linkTo)} target="_blank" rel="noopener noreferrer">
          {cup.unread
            ? zh
              ? '杯子有了新回音'
              : 'Café news'
            : post
              ? zh
                ? '有人留下了回信'
                : 'New mail'
              : focus
                ? (zh ? '专注中 ' : 'Focus ') +
                  Math.floor(focus / 60) +
                  ':' +
                  String(focus % 60).padStart(2, '0')
                : zh
                  ? '去镇上走走'
                  : 'Visit town'}{' '}
          →
        </a>
        {!quiet && (
          <button aria-pressed={rain} onClick={() => toggle(!rain)}>
            {rain ? (zh ? '停雨' : 'Dry') : zh ? '雨声' : 'Rain'}
          </button>
        )}
      </div>
    </main>
  )
}
export default function WorldSurfaces() {
  return location.pathname.startsWith('/window') ? <Window /> : <Wall />
}
