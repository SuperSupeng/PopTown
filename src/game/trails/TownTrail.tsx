import { boardPlans, type BoardPlan } from '../boardPlans'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { areaOf, zoneNames, type Zone, type Destination } from '../../packs/districts'
import ModalDialog from '../../components/ModalDialog'
import { space } from '../bayIdentity'
import {
  continuations,
  label,
  landscape,
  loadShelf,
  uniq,
  stations,
  stops,
  isSite,
  type Item,
  type TownShelf,
} from './trailMap'
import { TrailEditor, TrailReader, type Draft } from './TrailWork'
import TownPlayground from '../TownPlayground'
import TrailIdeas from './TrailIdeas'
import TrailCinder from './TrailCinder'
import FieldStudy from './FieldStudy'
import { fieldAt, type Bookmark } from './fieldStops'
import TrailMeet from './TrailMeet'
import TrailAuction from './TrailAuction'
import './townTrail.css'

import type { TownLife } from '../townLife'
import { storefronts } from '../street/streetShowcase'
import { useKeepsakes } from '../TownKeepsakes'
type TrailProps = {
  life: TownLife
  area: Zone
  travel: (dest: Destination, arrived?: () => void) => void
  onActivity: (site?: Destination) => void
  onPlans: (plans: BoardPlan[]) => void
  lang: Lang
  hidden: boolean
  onOpenChange: (value: boolean) => void
}
type Page = 'atlas' | 'make' | 'works' | 'play' | 'pocket' | 'read'
const routes: [Destination, string, string][] = [
  ['clay', '藏一封杯底信', '捏杯 · 点单 · 相遇'],
  ['office', '把工作日谱成歌', '工位 · 唱片 · 舞台'],
  ['tea', '带一餐去野外', '茶屋 · 食堂 · 草坪'],
  ['zen', '听着水声舒展', '冥想 · 瑜伽 · 健身'],
  ['pier', '写半个故事', '漂流瓶 · 灯塔 · 街机'],
  ['games', '和陌生人合画', '盲接力 · 舞台 · 合影'],
]
const special: Partial<Record<Destination, string>> = {
  gym: '体感乐园',
  library: '知识册',
  games: '盲画怪兽',
  clay: '盲画怪兽',
  camp: '图灵酒馆',
  board: '找搭子',
  hall: '限时拍卖',
  gacha: '脑洞当铺',
  fountain: '放飞煤球',
}
const storage = (k: string) => 'poptown.trail.' + space + '.' + k
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(storage(key)) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
function persist(key: string, value: unknown) {
  try {
    localStorage.setItem(storage(key), JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
function initial() {
  const params = new URLSearchParams(location.search)
  const key = params.get('trail')
  const site = isSite(key) ? key : 'gate'
  const piece = params.get('piece') || ''
  return { site, piece, open: isSite(key) || !!piece, play: params.get('play') === '1' && !!special[site] }
}
export default function TownTrail({
  life,
  area,
  travel,
  lang,
  hidden,
  onOpenChange,
  onActivity,
  onPlans,
}: TrailProps) {
  const mug = useKeepsakes()?.overview?.shelf?.[0]
  const [start] = useState(initial),
    [open, toggle] = useState(start.open)
  const [site, setSite] = useState<Destination>(start.site),
    [page, go] = useState<Page>(start.piece ? 'read' : start.play ? 'play' : start.open ? 'make' : 'atlas')
  const [maker, build] = useState(() => new URLSearchParams(location.search).get('maker') === '1')
  const [bookmark, mark] = useState<Bookmark>()
  const [experiment, expand] = useState(
    () => !!fieldAt(start.site) && new URLSearchParams(location.search).get('field') === '1',
  )
  const [current, focus] = useState(start.piece),
    [parent, attach] = useState<Item>()
  const [shelf, setShelf] = useState<TownShelf>({ items: [], mine: [], stars: [] })
  const [local, keep] = useState<Item[]>(() => read('pocket', []))
  const [visited, stamp] = useState<Destination[]>(() => read('visited', []))
  const [at, reached] = useState<Destination>()
  const [last, seen] = useState(() => read('seen', 0))
  const [busy, wait] = useState(false),
    [offline, fail] = useState(false),
    [ready, loaded] = useState(false)
  const [notice, notify] = useState(''),
    [zone, locate] = useState(area)
  const [count, setCount] = useState(12)
  const [tab, choose] = useState<'all' | 'local' | 'mine' | 'stars' | 'replies'>('all')
  const [reading, point] = useState(start.piece)
  const top = useRef<HTMLDivElement>(null),
    epoch = useRef(0),
    posting = useRef(false)
  const zh = lang === 'zh',
    t = (z: string, e: string) => (zh ? z : e)
  const name = (k: Destination) => label(k, lang)
  const close = () => toggle(false)
  useEffect(() => {
    onOpenChange(open)
  }, [open, onOpenChange])
  useEffect(() => {
    locate(area)
  }, [area])
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(''), 4400)
      return () => clearTimeout(id)
    }
  }, [notice])
  useEffect(() => {
    const body = top.current?.closest('.pt-modal-body')
    if (body) body.scrollTop = 0
    setCount(12)
  }, [page, site, current, open, tab])
  useEffect(() => {
    const office = () => {
      toggle(false)
      travel('office')
    }
    window.addEventListener('town:office', office)
    return () => window.removeEventListener('town:office', office)
  }, [travel])
  const sync = useCallback(
    async (action?: Record<string, unknown>) => {
      if (posting.current) return
      if (action) {
        posting.current = true
        wait(true)
      }
      const generation = ++epoch.current
      try {
        const data = await loadShelf(action, reading)
        if (generation === epoch.current) {
          setShelf(data)
          fail(false)
          loaded(true)
        }
        return data
      } catch (e) {
        if (generation === epoch.current) {
          if (!action) fail(true)
          loaded(true)
          if (action) notify(e instanceof Error ? e.message : '未能保存。')
        }
      } finally {
        if (action) {
          posting.current = false
          wait(false)
        }
      }
    },
    [reading],
  )
  useEffect(() => {
    const update = () => {
      if (!document.hidden) void sync()
    }
    update()
    const timer = setInterval(update, open ? 12500 : 40000)
    window.addEventListener('town:trail-changed', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('town:trail-changed', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [sync, open])
  const collection = useMemo(
    () =>
      uniq([...local, ...shelf.items, ...shelf.mine, ...(shelf.extra ?? [])]).sort(
        (a, b) => b.createdAt - a.createdAt,
      ),
    [local, shelf],
  )
  useEffect(() => {
    const plans = offline ? [] : boardPlans(collection)
    onPlans(plans)
    // The regular shelf refresh can lag behind a last-minute withdrawal.
    // Recheck on the host's exact start time, including after a tab wake.
    const now = Date.now()
    const next = plans.find((p) => p.at > now)
    if (!next || next.at - now > 60000) return
    const timer = window.setTimeout(() => {
      if (!document.hidden) void sync()
    }, next.at - now)
    return () => window.clearTimeout(timer)
  }, [onPlans, collection, offline, sync])
  useEffect(() => {
    life.displays = storefronts(shelf.items, area, mug)
    return () => {
      life.displays = []
    }
  }, [shelf.items, area, life, mug])
  const selected = collection.find((p) => p.id === current)
  const activity = !open
    ? undefined
    : page === 'make' || page === 'play'
      ? site
      : page === 'read' && current === start.piece
        ? selected?.to
        : undefined
  useEffect(() => {
    reached(undefined)
    onActivity(activity)
  }, [onActivity, activity])
  const received = collection.filter((p) => !p.local && p.to === site)
  const replies = useMemo(() => continuations(collection), [collection])
  const unread = replies.filter((p) => p.createdAt > last).length
  const works = collection.filter((i) => i.from === site || i.to === site)
  const pocket =
    tab === 'local'
      ? local
      : tab === 'stars'
        ? collection.filter((p) => shelf.stars.includes(p.id))
        : tab === 'mine'
          ? shelf.mine
          : tab === 'replies'
            ? replies
            : uniq([...replies, ...collection.filter((p) => p.mine || shelf.stars.includes(p.id))])
  function pick(site: Destination, view: Page = 'make', item?: Item) {
    mark(undefined)
    build(false)
    expand(false)
    setSite(site)
    attach(item)
    focus('')
    go(view)
    toggle(true)
  }
  function openBook(note: Bookmark) {
    pick('library', 'play')
    mark(note)
  }
  function openLab(k: Destination) {
    pick(k)
    expand(true)
  }
  function view(item: Item) {
    focus(item.id)
    point(item.local ? '' : item.id)
    setSite(item.to)
    go('read')
  }
  function take(item: Item, to: Destination) {
    pick(
      to,
      (to === 'gym' || to === 'library') && ['fieldtrip', 'almanac'].includes(item.kind) ? 'play' : 'make',
      item,
    )
  }
  function visit(k: Destination, source?: Item) {
    close()
    travel(k, source ? () => take(source, k) : undefined)
  }
  function pocketTab(filter: typeof tab) {
    choose(filter)
    go('pocket')
    if (filter === 'replies' && replies.length) {
      const at = replies[0].createdAt
      seen(at)
      persist('seen', at)
    }
  }
  useEffect(() => {
    const arrive = (e: Event) => {
      const k = (e as CustomEvent).detail
      if (!isSite(k)) return
      reached(k)
      stamp((prev) => {
        if (prev.includes(k)) return prev
        const s = [...prev, k]
        persist('visited', s)
        return s
      })
    }
    const launch = (e: Event) => {
      const k = (e as CustomEvent).detail
      if (isSite(k)) pick(k)
      else if (isSite(k?.site) && special[k.site as Destination]) pick(k.site, 'play')
    }
    const show = (e: Event) => {
      const id = (e as CustomEvent).detail
      if (typeof id === 'string') {
        point(id)
        focus(id)
        go('read')
        toggle(true)
      }
    }
    const mine=()=>{pocketTab('mine');toggle(true)}
    window.addEventListener('town:mine',mine)
    window.addEventListener('town:arrive', arrive)
    window.addEventListener('town:trail', launch)
    window.addEventListener('town:piece', show)
    window.addEventListener('town:living', close)
    return () => {
      window.removeEventListener('town:mine',mine)
      window.removeEventListener('town:arrive', arrive)
      window.removeEventListener('town:trail', launch)
      window.removeEventListener('town:piece', show)
      window.removeEventListener('town:living', close)
    }
  }, [])
  function saveLocal(list: Item[]) {
    if (!persist('pocket', list)) {
      notify('浏览器没有足够的空间，请先清理一些私藏。')
      return false
    }
    keep(list)
    return true
  }
  function completed(draft: Draft) {
    if (
      draft.kind === 'latte' ||
      (draft.kind === 'bento' &&
        Array.isArray(draft.data.cells) &&
        draft.data.cells.some((n) => typeof n === 'number' && n < 8))
    )
      window.dispatchEvent(new CustomEvent('town:completed', { detail: draft.from }))
  }
  async function save(draft: Draft, privateCopy: boolean) {
    if (privateCopy) {
      const item = {
        ...draft,
        id: 'local-' + crypto.randomUUID(),
        local: true,
        createdAt: Date.now(),
        mine: true,
        stars: 0,
      }
      if (saveLocal([item, ...local])) {
        completed(draft)
        view(item)
        notify('已收进口袋，只有这个浏览器看得见。')
      }
      return
    }
    const result = await sync({ action: 'post', ...draft })
    if (result?.mine[0]) {
      window.dispatchEvent(new Event('town:work-saved'))
      completed(draft)
      view(result.mine[0])
      notify('已经送到' + name(draft.to) + '，可以接着做了。')
    }
  }
  async function remove(item: Item) {
    const ok = item.local
      ? saveLocal(local.filter((i) => i.id !== item.id))
      : await sync({ action: 'remove', id: item.id })
    if (ok) {
      focus('')
      point('')
      pocketTab('all')
      notify('作品已移除。')
    }
  }
  const actions = { lang, collection, view, take, travel: visit, close, busy, notify }
  const list = (items: Item[], empty: string) => (
    <div className="tr-stack">
      {items.slice(0, count).map((item) => (
        <button className="tr-item" key={item.id} onClick={() => view(item)}>
          <span className="tr-stamp" style={landscape(item.from)}>
            {name(item.from)}
          </span>
          <span>
            <b>{item.title}</b>
            <small>
              {item.local ? '私藏' : item.author || '匿名旅人'} → {name(item.to)}　
              {item.stars > 0 ? '★ ' + item.stars : ''}
            </small>
          </span>
          <strong>›</strong>
        </button>
      ))}
      {!items.length && <div className="tr-empty">{empty}</div>}
      {items.length > count && (
        <button className="tr-btn" onClick={() => setCount(count + 12)}>
          再翻一页
        </button>
      )}
    </div>
  )
  const zoneStations = stops.filter((k) => areaOf(k) === zone)
  const localTab = ['make', 'works', 'play'].includes(page)
  return (
    <>
      {!hidden && !open && (
        <button
          className="tr-launch"
          onClick={() => {
            toggle(true)
            if (unread) pocketTab('replies')
            else go('atlas')
          }}
        >
          <svg viewBox="0 0 28 22" width="27" height="22" shapeRendering="crispEdges" aria-hidden>
            <path fill="#69364a" d="M0 4h10V1h8v3h10v18H0z" />
            <path fill="#ffd380" d="M1 5h8v15H1zM10 2h8v15h-8zM19 5h8v15h-8z" />
            <path stroke="#934741" strokeWidth="2" strokeDasharray="2 2" fill="none" d="M3 16L8 10l6 4 9-7" />
            <path fill="#ea634a" d="M18 1h8v7h-2v2h-3V8h-3z" />
            <path fill="#fff5bc" d="M20 3h4v3h-4z" />
          </svg>
          {t('小镇接力', 'Town trails')}
          {unread > 0 && <b>{unread}</b>}
        </button>
      )}
      <ModalDialog
        open={open}
        wide
        title={
          page === 'atlas'
            ? t('今天想去哪儿？', 'Where to next?')
            : page === 'pocket'
              ? t('我的口袋', 'My pocket')
              : page === 'read'
                ? t('作品的旅行', 'The story so far')
                : name(site)
        }
        kicker={'POP TOWN　/　' + (localTab ? zoneNames[areaOf(site)][lang] : 'TOWN TRAILS')}
        accentHex="#90d5b2"
        onClose={close}
      >
        <div
          className="tr-shell"
          ref={top}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') e.stopPropagation()
          }}
        >
          <nav className="tr-row tr-nav">
            <button aria-pressed={page === 'atlas'} className="tr-btn" onClick={() => go('atlas')}>
              {t('全镇地图', 'Explore')}
            </button>
            {localTab && (
              <>
                <button className="tr-btn" aria-pressed={page === 'make'} onClick={() => go('make')}>
                  {t('动手做', 'Create')}
                </button>
                <button className="tr-btn" aria-pressed={page === 'works'} onClick={() => go('works')}>
                  本店作品 · {works.length}
                </button>
                {special[site] && (
                  <button className="tr-btn gold" aria-pressed={page === 'play'} onClick={() => go('play')}>
                    {special[site]}
                  </button>
                )}
              </>
            )}
            <button
              className="tr-btn tr-pocket"
              aria-pressed={page === 'pocket'}
              onClick={() => pocketTab(unread ? 'replies' : 'all')}
            >
              {t('我的口袋', 'My pocket')}
              {unread > 0 ? ' · ' + unread : ''}
            </button>
          </nav>
          {offline && (
            <div role="alert" className="tr-alert">
              作品柜暂时无法同步，可以先私藏。
              <button className="tr-btn" onClick={() => void sync()}>
                重连
              </button>
            </div>
          )}
          {notice && (
            <div className="tr-notice" role="status">
              {notice}
            </div>
          )}
          {page === 'atlas' && (
            <>
              <div className="tr-row">
                <button className="tr-btn gold" onClick={() => pick('gym', 'play')}>
                  体感乐园
                </button>
                <button
                  className="tr-btn gold"
                  onClick={() => {
                    pick('gym', 'play')
                    build(true)
                  }}
                >
                  造物工坊 · 自制体感手柄
                </button>
                <button className="tr-btn" onClick={() => pick('library', 'play')}>
                  图书馆 · 探索知识册
                </button>
                <button className="tr-btn" onClick={() => pick('board', 'play')}>
                  找个搭子
                </button>
              </div>
              <div className="tr-routes">
                {routes.map(([k, title, info]) => (
                  <button
                    className="tr-route"
                    key={k}
                    style={landscape(k)}
                    onClick={() => pick(k, k === 'games' ? 'play' : 'make')}
                  >
                    <strong>{zh ? title : name(k)}</strong>
                    <small>{zh ? info : stations[k].next.map(name).join(' → ')}</small>
                  </button>
                ))}
              </div>
              <div className="tr-row">
                {(['bay', 'commons', 'valley'] as Zone[]).map((key) => (
                  <button
                    className="tr-btn"
                    key={key}
                    aria-pressed={zone === key}
                    onClick={() => locate(key)}
                  >
                    {zoneNames[key][lang]}
                  </button>
                ))}
                <small>
                  {visited.length}/24 · {t('走过的地点', 'Places visited')}
                </small>
              </div>
              <div className="tr-stations">
                {zoneStations.map((k) => {
                  const n = shelf.items.filter((p) => p.to === k).length
                  return (
                    <button key={k} className="tr-stop" onClick={() => pick(k)}>
                      <b>
                        {name(k)}
                        {n > 0 && <i>{n}</i>}
                      </b>
                      <small>{zh ? stations[k].action : stations[k].next.map(name).join(' / ')}</small>
                    </button>
                  )
                })}
              </div>
              <b>最近的接力 · {space}</b>
              {list(shelf.items, '等你留下第一件作品。可以先点上方的一条路线，也可以从任意一家店开始。')}
            </>
          )}
          {localTab && (
            <div className="tr-banner" style={landscape(site)}>
              <div>
                <strong>{page === 'play' ? special[site] : zh ? stations[site].action : name(site)}</strong>
                {page !== 'play' && (
                  <small>
                    {zh ? stations[site].hint : 'Make something here and send it to the next place.'}
                  </small>
                )}
              </div>
              {parent && page !== 'works' ? (
                <small role="status">
                  {at === site ? t('✓ 已抵达', '✓ Arrived') : t('正在走过去…', 'On the way…')}
                </small>
              ) : (
                <button className="tr-btn" onClick={() => visit(site)}>
                  {t('走过去', 'Visit')} ↗
                </button>
              )}
            </div>
          )}
          {page === 'make' && (
            <>
              <FieldStudy key={'study-' + site} {...{ site, lang, openBook }} expanded={experiment} />
              {!parent && received[0] && (
                <button className="tr-incoming" onClick={() => view(received[0])}>
                  ✉　{name(received[0].from)} 送来了《{received[0].title}》　看看 →
                </button>
              )}
              <TrailEditor
                key={site + (parent?.id || '')}
                {...actions}
                {...{ site, parent, save, visited }}
              />
            </>
          )}
          {page === 'play' &&
            (site === 'gym' || site === 'library' ? (
              <TrailEditor
                key={'play' + site + (parent?.id || '')}
                expedition
                {...actions}
                {...{ site, parent, save, visited, bookmark, openBook, openLab, maker }}
              />
            ) : site === 'board' ? (
              <TrailMeet lang={lang} />
            ) : site === 'gacha' ? (
              <TrailIdeas {...{ lang, collection, view }} />
            ) : site === 'fountain' ? (
              <TrailCinder {...{ lang, collection, view }} />
            ) : site === 'hall' ? (
              <TrailAuction {...{ lang, collection, view }} />
            ) : (
              <TownPlayground lang={lang} site={site} />
            ))}
          {page === 'works' && (
            <>
              {list(works, '这里暂时没有来信。点「动手做」，给下一站留件作品吧。')}
              <button className="tr-btn" onClick={() => pick(site)}>
                从头做一件
              </button>
            </>
          )}
          {page === 'pocket' && (
            <>
              <div className="tr-row">
                {(
                  [
                    ['all', '全部'],
                    ['local', '私藏'],
                    ['mine', '已公开'],
                    ['stars', '收藏'],
                    ['replies', '别人接了我的作品'],
                  ] as const
                ).map(([k, label]) => (
                  <button className="tr-btn" key={k} aria-pressed={tab === k} onClick={() => pocketTab(k)}>
                    {label}
                  </button>
                ))}
              </div>
              {list(pocket, '这一页还是空白。打开全镇地图，选一站试试吧。')}
            </>
          )}
          {page === 'read' &&
            (selected ? (
              <TrailReader
                key={selected.id}
                {...actions}
                item={selected}
                starred={shelf.stars.includes(selected.id)}
                remove={() => void remove(selected)}
                star={() => void sync({ action: 'star', id: selected.id, on: !shelf.stars.includes(selected.id) })}
                publish={(draft) => void save(draft, false)}
              />
            ) : (
              <div className="tr-empty">
                {offline ? '暂时连不上作品柜，正在重试。' : ready ? '作品已经撤下或链接无效。' : '正在取件…'}
              </div>
            ))}
        </div>
      </ModalDialog>
    </>
  )
}
