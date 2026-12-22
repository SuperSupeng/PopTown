import { commandFetch } from '../../lib/commandFetch'
import { traveler } from '../traveler'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { space } from '../bayIdentity'
import { loadShelf, uniq, type Item } from './trailMap'
import { Print } from './TrailWork'
import './trailBenches.css'
import './trailAuction.css'

type Props = { lang: Lang; collection: Item[]; view: (item: Item) => void }
type Bid = { id: string; highest: number; mine: number; winning: boolean; count: number }
type Winner = { id: string; title: string; amount: number; round: string }
type Market = {
  now: number
  round: string
  end: number
  flash: boolean
  remaining: number
  bids: Bid[]
  wins: Winner[]
  featured: Winner[]
}
type Raise = { action: 'bid'; id: string; amount: number; round: string }

export function auctionLots(collection: Item[]) {
  return uniq(collection.filter((item) => !item.local && item.kind !== 'bid'))
}

export function bidRange(remaining: number, entry?: Bid) {
  const mine = entry?.mine ?? 0
  return { mine, min: (entry?.highest ?? 0) + 1, max: remaining + mine }
}
const themes = [
  {
    zh: '不开心像素粉碎机',
    en: 'Pixel shredder',
    choices: ['加班', '下雨', '堵车'],
    options: ['Overtime', 'Rain', 'Traffic'],
    result: '粉碎完毕，碎片落在了',
    reply: 'The scraps landed on',
  },
  {
    zh: '无用发明社',
    en: 'Useless inventions',
    choices: ['隐形伞', '回声罐', '倒走钟'],
    options: ['Ghost umbrella', 'Echo jar', 'Reverse clock'],
    result: '的最后一块零件藏在',
    reply: 'needs one more part from',
  },
  {
    zh: '失物招领夜市',
    en: 'Lost & found',
    choices: ['左袜子', '梦的结尾', '星期一'],
    options: ['Left sock', 'A dream ending', 'Monday'],
    result: '被发现夹在了',
    reply: 'was found tucked inside',
  },
]
export function flashTheme(round: string) {
  const date = new Date(round + 'T00:00:00Z')
  const untilFriday = (5 - date.getUTCDay() + 7) % 7
  const week = Math.floor((date.getTime() + untilFriday * 86400000) / 604800000)
  return themes[week % themes.length]
}
function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

function review(item: Item, lang: Lang) {
  const zh = lang === 'zh'
  const data = item.data
  if (item.kind === 'beads' && Array.isArray(data.grid)) {
    const n = data.grid.slice(0, 144).filter(Boolean).length
    return zh
      ? '我数了 ' + n + ' 颗豆子。等我抬起头，例会已经开完了。'
      : 'I counted ' + n + ' beads and missed my meeting.'
  }
  if (item.kind === 'clay')
    return zh ? '这道弧线躲过了圆规。圆规已经递交辞呈。' : 'This curve has convinced the compass to retire.'
  if (item.kind === 'photo')
    return zh ? '照片里最贵的是没拍进去的那阵风。' : 'The most precious part? The breeze just outside the frame.'
  if (item.kind === 'melody')
    return zh
      ? '市政厅的钟坚持要学这首，整点报时可能会迟到。'
      : 'Our clock is learning this tune. Expect late chimes.'
  if (['latte', 'bento', 'mat', 'blend'].includes(item.kind))
    return zh ? '上一位评委留下了空盘，没留下分数。' : 'The last judge left an empty plate and no score.'
  if (item.parentId)
    return zh ? '有人把上一位旅人的句号，偷偷改成了逗号。' : 'A traveler turned the last full stop into a comma.'
  return zh
    ? '我们试过把它锁进展柜。第二天，它在门口等开馆。'
    : 'We locked it in the gallery. At dawn it was waiting by the door.'
}

async function fetchMarket(action?: Raise, signal?: AbortSignal): Promise<Market> {
  if (!space) throw Error('小镇房间无效。')
  const token = traveler()
  const res = await commandFetch('/market-api?' + new URLSearchParams({ space }), {
    method: action ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: action && JSON.stringify(action),
    signal,
  })
  if (!res.headers.get('Content-Type')?.includes('application/json')) throw Error('拍卖厅暂未开放。')
  const value = await res.json()
  if (!res.ok) throw Error(value.error || '拍卖厅暂时休息中。')
  return value
}

function Booth({ theme }: { theme: (typeof themes)[number] }) {
  return (
    <svg className="auction-booth" viewBox="0 0 40 34" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M3 30h34v3H3z" fill="#96505e" />
      {theme === themes[0] ? (
        <>
          <g className="ab-letter">
            <path fill="#fff3c2" d="M12 1h16v16H12z" />
            <path fill="#bd4747" d="M15 4h2v3h-2zM23 4h2v3h-2zM17 9h6v2h-6zM15 11h2v1h-2zM23 11h2v1h-2z" />
          </g>
          <path fill="#523448" d="M5 13h30v11H5z" />
          <path fill="#619892" d="M7 15h26v7H7z" />
          <path fill="#ffc973" d="M25 17h3v3h-3zM29 17h2v3h-2z" />
          <path className="ab-bits" fill="#fff4c7" d="M10 23h3v4h-3zM16 23h2v6h-2zM21 23h3v3h-3zM26 23h3v5h-3z" />
        </>
      ) : theme === themes[1] ? (
        <>
          <path fill="#4a3548" d="M6 16h27v14H6zM18 8h4v8h-4z" />
          <path fill="#47998a" d="M8 18h23v10H8z" />
          <path fill="#ffe88a" d="M10 21h5v4h-5zM24 22h5v2h-5z" />
          <path className="ab-rotor" fill="#bd4d49" d="M10 6h20v4H10zM18 0h4v16h-4z" />
        </>
      ) : (
        <>
          <path fill="#713b3a" d="M5 14h30v16H5z" />
          <path fill="#db8342" d="M7 16h26v12H7z" />
          <path fill="#ffc761" d="M18 13h4v15h-4z" />
          <path className="ab-lid" fill="#a54537" d="M3 9h34v6H3z" />
          <path className="ab-bits" fill="#fff4c7" d="M14 5h3v3h-3zM23 3h3v3h-3z" />
        </>
      )}
    </svg>
  )
}

function Flash({
  market,
  lots,
  lang,
  pick,
  disabled,
}: {
  market: Market
  lots: Item[]
  lang: Lang
  pick: (id: string) => void
  disabled: boolean
}) {
  const [fortune, set] = useState('')
  const [turn, turnPage] = useState(0)
  const zh = lang === 'zh'
  const theme = flashTheme(market.round)
  const choices = zh ? theme.choices : theme.options
  function draw(i: number) {
    const available = lots.filter((item) => !item.mine)
    const pool = available.length ? available : lots
    const item = pool[Math.floor(Math.random() * pool.length)]
    if (!item) return
    pick(item.id)
    turnPage((n) => n + 1)
    set(
      zh
        ? choices[i] + theme.result + '《' + item.title + '》里。'
        : choices[i] + ' ' + theme.reply + ' “' + item.title + '”.',
    )
  }
  if (!market.flash)
    return (
      <small>
        {zh ? '周五快闪预告 · ' : 'Friday pop-up · '}
        {theme[lang]} · 48h
      </small>
    )
  return (
    <div className={'auction-flash' + (turn ? ' drawn' : '')}>
      <Booth key={turn} theme={theme} />
      <b>✦ 48h · {theme[lang]}</b>
      <small>
        {zh ? '选一件，抽出今天的奇遇。只选作品，不会花币。' : 'Pick a curiosity to discover a lot. No coins spent.'}
      </small>
      <div>
        {choices.map((v, i) => (
          <button type="button" key={v} disabled={disabled || !lots.length} onClick={() => draw(i)}>
            {v}
          </button>
        ))}
      </div>
      {fortune && <span role="status">{fortune}</span>}
    </div>
  )
}

export default function TrailAuction({ lang, collection, view }: Props) {
  const zh = lang === 'zh'
  const [market, setMarket] = useState<Market>()
  const [now, update] = useState(0)
  const [selected, pick] = useState('')
  const [offer, setOffer] = useState<{ id: string; round: string; value: number }>()
  const [busy, pending] = useState(false)
  const [message, say] = useState('')
  const [offline, fail] = useState(false)
  const sequence = useRef(0)
  const request = useRef<AbortController | null>(null)
  const offset = useRef(0)
  const lots = auctionLots(collection)
  const lot = lots.find((i) => i.id === selected) ?? lots.find((i) => !i.mine) ?? lots[0]
  const index = lots.indexOf(lot)
  // A refresh can prepend someone else's new work. Keep the bid tied to the
  // piece the visitor saw when opening the auction.
  useEffect(() => {
    if (lot && lot.id !== selected) pick(lot.id)
  }, [lot?.id, selected])
  useEffect(() => {
    if (!message || offline) return
    const timer = setTimeout(() => say(''), 4500)
    return () => clearTimeout(timer)
  }, [message, offline])
  const change = (id: string) => {
    pick(id)
    setOffer(undefined)
    say('')
  }
  const sync = useCallback(
    async (action?: Raise) => {
      if (request.current && !action) return
      request.current?.abort()
      const attempt = ++sequence.current
      const controller = new AbortController()
      request.current = controller
      const timer = setTimeout(() => controller.abort(), 10000)
      if (action) {
        pending(true)
        say('')
      }
      try {
        const next = await fetchMarket(action, controller.signal)
        if (attempt !== sequence.current) return
        offset.current = next.now - Date.now()
        update(next.now)
        setMarket(next)
        fail(false)
        if (action) {
          say(zh ? '举牌成功，等待落槌。' : 'Bid accepted. Waiting for the gavel.')
          setOffer(undefined)
        }
      } catch (e) {
        if (attempt !== sequence.current) return
        fail(true)
        say(
          zh
            ? controller.signal.aborted
              ? '连接超时，请刷新。'
              : e instanceof Error
                ? e.message
                : '拍卖厅暂时休息中。'
            : 'Market update failed. Refresh to check current bids.',
        )
      } finally {
        clearTimeout(timer)
        if (attempt === sequence.current) {
          pending(false)
          request.current = null
        }
      }
    },
    [zh],
  )
  useEffect(() => {
    void sync()
    const tick = setInterval(() => update(Date.now() + offset.current), 1000)
    const refresh = () => {
      if (!document.hidden) void sync()
    }
    const poll = setInterval(refresh, 10000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(tick)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', refresh)
      sequence.current++
      request.current?.abort()
      request.current = null
    }
  }, [sync])
  useEffect(() => {
    if (!market) return
    const end = setTimeout(
      () => {
        say('')
        setOffer(undefined)
        void sync()
      },
      Math.max(500, market.end - market.now + 250),
    )
    return () => clearTimeout(end)
  }, [market, sync])
  async function see(id: string) {
    const found = lots.find((i) => i.id === id)
    if (found) return view(found)
    try {
      const fresh = await loadShelf(undefined, id)
      const original = [...fresh.items, ...fresh.mine, ...(fresh.extra ?? [])].find((i) => i.id === id && !i.local)
      if (original) return view(original)
    } catch {
      /* A piece can be withdrawn after the page opens. */
    }
    say(zh ? '暂时找不到这件作品。' : 'The piece is unavailable.')
  }
  const entry = market?.bids.find((b) => b.id === lot?.id)
  const { min, max, mine } = bidRange(market?.remaining ?? 0, entry)
  const proposed = offer && offer.id === lot?.id && offer.round === market?.round ? offer.value : min
  const amount = Math.max(min, Math.min(max, proposed))
  const ended = !market || now >= market.end
  const locked = busy || ended || offline || min > max || !!lot?.mine
  const wins = market?.wins ?? []
  const leaders = market?.featured ?? []
  return (
    <section className="trail-auction" aria-label={zh ? '限时拍卖' : 'Auction'}>
      <div className="auction-board">
        <b>{zh ? '泡泡币拍卖厅' : 'Bubble auction'}</b>
        {market && (
          <strong>
            {zh ? '余 ' : 'Left '}
            {market.remaining} / 100
          </strong>
        )}
        <span>{market?.round ?? '…'} · UTC+8</span>
        <span>{market ? clock(market.end - now) : '—'}</span>
      </div>
      {market && (
        <Flash key={market.round} market={market} lots={lots} lang={lang} pick={change} disabled={busy || ended} />
      )}
      {lot ? (
        <>
          <div className="auction-nav">
            <button
              type="button"
              disabled={busy || lots.length < 2}
              aria-label={zh ? '上一件' : 'Previous'}
              onClick={() => change(lots[(index + lots.length - 1) % lots.length].id)}
            >
              ←
            </button>
            <select
              aria-label={zh ? '公开拍品' : 'Public lots'}
              value={lot.id}
              disabled={busy}
              onChange={(e) => change(e.target.value)}
            >
              {lots.map((item, i) => (
                <option value={item.id} key={item.id}>
                  {i + 1}. {item.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || lots.length < 2}
              aria-label={zh ? '下一件' : 'Next'}
              onClick={() => change(lots[(index + 1) % lots.length].id)}
            >
              →
            </button>
          </div>
          <div className="auction-lot">
            <div className="tr-print">
              <Print key={lot.id} item={lot} />
            </div>
            <div>
              <button type="button" className="auction-link" onClick={() => view(lot)}>
                《{lot.title}》 ↗
              </button>
              <small>{lot.author || (zh ? '匿名旅人' : 'Anonymous')}</small>
              <p>
                {zh ? '策展人说，' : 'Curator · '}
                {review(lot, lang)}
              </p>
            </div>
          </div>
          <div className="auction-line">
            <b>
              {zh ? '最高价 ' : 'Top '}
              {min - 1} · {entry?.count ?? 0}
              {zh ? ' 人' : ' bidders'}
            </b>
            <span>
              {zh ? '我的出价 ' : 'My bid '}
              {mine}
              {entry?.winning ? (zh ? ' · 领先' : ' · Leading') : ''}
            </span>
          </div>
          {lot.mine ? (
            <small>{zh ? '这是你的作品，看看其他人的出价吧。' : 'This is your piece. Watch the bidding.'}</small>
          ) : market && min > max ? (
            <small>{zh ? '剩余泡泡币不足以继续加价。' : 'Not enough coins for a higher bid.'}</small>
          ) : (
            market && (
              <>
                <div className="auction-offer">
                  <input
                    type="range"
                    aria-label={zh ? '出价' : 'Amount'}
                    min={min}
                    max={max}
                    value={amount}
                    disabled={locked}
                    onChange={(e) => {
                      say('')
                      setOffer({ id: lot.id, round: market.round, value: Number(e.target.value) })
                    }}
                  />
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => void sync({ action: 'bid', id: lot.id, amount, round: market.round })}
                  >
                    {busy ? '…' : (zh ? '举牌 ' : 'Bid ') + amount + (zh ? ' 币' : '')}
                  </button>
                </div>
                <small>
                  {amount !== proposed &&
                    (zh ? '拍价有变化，请确认新金额。' : 'Price changed. Check the new amount. ')}
                  {(zh ? '本次扣除 ' : 'Cost ') + (amount - mine) + (zh ? ' 币。' : ' coins.')}
                </small>
              </>
            )
          )}
        </>
      ) : (
        <small>
          {zh
            ? '这里还没有公开作品。把一件作品送到小镇，就能上展台。'
            : 'Send a creation publicly to put it on display.'}
        </small>
      )}
      <small>
        {zh
          ? '每期免费发 100 币，加价只扣差额，落后仍占用。举牌后不能撤回。落槌后最高出价者获得展品纪念，不涉及真钱或版权转让。'
          : '100 free coins per round. Each raise costs the difference. Bids stay committed even if outbid. Winners receive a memento only. No real money or rights transfer.'}
      </small>
      {(message || offline) && (
        <div className="auction-line">
          <span role="status">{message}</span>
          {offline && (
            <button
              type="button"
              onClick={() => {
                say('')
                void sync()
              }}
            >
              {zh ? '刷新' : 'Refresh'}
            </button>
          )}
        </div>
      )}
      {leaders.length > 0 && (
        <div className="auction-wins">
          <b>{zh ? '历届焦点' : 'Hall of fame'}</b>
          {leaders.map((w) => (
            <button type="button" key={w.round} onClick={() => void see(w.id)}>
              {w.round}　《{w.title}》 · {w.amount} ↗
            </button>
          ))}
        </div>
      )}
      {wins.length > 0 && (
        <details>
          <summary>
            {zh ? '我拍下的纪念' : 'My wins'} · {wins.length}
          </summary>
          <div className="auction-wins">
            {wins.map((w) => (
              <button type="button" key={w.round + w.id} onClick={() => void see(w.id)}>
                {w.round}　《{w.title}》 · {w.amount} ↗
              </button>
            ))}
          </div>
        </details>
      )}
    </section>
  )
}
