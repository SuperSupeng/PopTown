import { localMeeting } from '../boardPlans'
import { civicRoute, initialExhibit, inviteTopic, meetingPlaces, relayNotes, imprint } from './trailRelay'
import { useState, useEffect } from 'react'
import { isSite, label, stops, stations, type BenchProps, type Item } from './trailMap'
import type { Destination } from '../../packs/districts'
type Site = 'arcade' | 'lighthouse' | 'games' | 'fountain' | 'pier' | 'gacha' | 'board' | 'gate' | 'hall'
type Props = BenchProps<Site> & {
  collection: Item[]
  visited: Destination[]
  take: (piece: Item, at: Destination) => void
}
const shades = ['#f48b6a', '#72ccc8', '#efbd54', '#c594c9']
const faces = ['◆', '◉', '▲', '✦']
const prompts = [
  ['邮差', '火星来客', '橘猫', '夜班店主', '失眠的鱼', '陶罐'],
  ['捡到', '梦见', '错过', '藏起', '学会了', '爱上了'],
  ['一块云', '十年前的信', '最后一班船', '一个星期天', '落日', '反着走的钟'],
]
const random = (max: number) => Math.floor(Math.random() * max)
const num = (n: unknown, max = 3): number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max ? n : 0
export function lights(input?: Record<string, unknown>) {
  const bars = input?.lights
  if (Array.isArray(bars) && bars.length === 8) return bars.map((n) => num(n))
  const melody = relayNotes(input)
  if (melody) return melody.slice(0, 8).map((n) => n % 4)
  return [0, 2, 1, 3, 3, 2, 0, 1]
}
function strip(seq: number[], lit = -1) {
  return (
    <div className="tr-lights">
      {seq.map((n, i) => (
        <span key={i} style={{ backgroundColor: shades[n], opacity: lit === -1 || lit === i ? 1 : 0.35 }}>
          {faces[n]}
        </span>
      ))}
    </div>
  )
}
function Signal({ site, input, onChange }: Props) {
  const tower = site === 'lighthouse'
  const [seq, set] = useState(() => lights(input)),
    [cursor, jump] = useState(-1),
    [round, start] = useState(0),
    [tries, count] = useState<number[]>([])
  const playing = cursor >= 0
  const hit = tries.length === round && round > 0 && tries.every((v, i) => v === seq[i])
  const miss = tries.some((v, i) => v !== seq[i])
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => jump(cursor + 1 >= (tower ? 8 : round) ? -1 : cursor + 1), 480)
    return () => clearTimeout(t)
  }, [cursor, round, playing, tower])
  useEffect(() => {
    const notes = seq.flatMap((n) => [1 + n * 2, n % 2 ? 0 : 3 + n])
    onChange({
      title: tower ? '海面闪了八次' : '海湾灯光挑战',
      text: tower
        ? '约好看见这段暗号就向海面挥挥手。'
        : hit
          ? '我记住了 ' + round + ' 盏灯，轮到你啦！'
          : '记住四盏灯的顺序，试试看能不能点亮全部八盏。',
      data: {
        kind: tower ? 'signal' : 'arcade',
        lights: seq,
        notes,
        beat: seq.flatMap((n) => [1 + (n % 3), 0]),
        record: hit ? round : 0,
      },
    })
  }, [seq, onChange, tower, round, hit])
  function play(n: number) {
    jump(0)
    start(n)
    count([])
  }
  return (
    <div className="tr-stack">
      <div className="tr-night">
        {tower ? (
          <>
            <div style={{ color: shades[seq[Math.max(cursor, 0)]] }} className="tr-beam">
              ✦
            </div>
            {seq.map((n, i) => (
              <button
                className="tr-lamp"
                key={i}
                style={{ backgroundColor: shades[n], opacity: !playing || cursor === i ? 1 : 0.32 }}
                aria-label={'灯 ' + (i + 1)}
                onClick={() => set(seq.map((k, j) => (i === j ? (k + 1) % 4 : k)))}
              >
                {faces[n]}
              </button>
            ))}
          </>
        ) : (
          <>
            {strip(playing || !round || hit || miss ? seq.slice(0, round || 4) : tries, cursor)}
            <div>
              {shades.map((c, n) => (
                <button
                  key={n}
                  disabled={playing || !round || miss || hit}
                  style={{
                    backgroundColor: c,
                    transform: playing && seq[cursor] === n ? 'translateY(-6px)' : 'none',
                  }}
                  className="tr-lamp"
                  onClick={() => count([...tries, n])}
                >
                  {faces[n]}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="tr-row">
        <button
          className="tr-btn go"
          disabled={playing}
          onClick={() => play(hit && round < 8 ? round + 1 : miss ? round : 4)}
        >
          {tower ? '试亮灯塔' : hit && round < 8 ? '下一关' : miss ? '再试一次' : '开始挑战'}
        </button>
        <button
          className="tr-btn"
          disabled={playing}
          onClick={() => {
            set(seq.map(() => random(4)))
            start(0)
            count([])
          }}
        >
          换一组
        </button>
        <strong role="status">
          {tower
            ? '点灯换色，同一个符号对应同一颗音符。'
            : playing
              ? '记住顺序…'
              : hit
                ? '全对！'
                : miss
                  ? '第 ' + tries.length + ' 盏没跟上。'
                  : round
                    ? '请重复刚才的顺序 · ' + tries.length + '/' + round
                    : '看完再按，最多八盏。'}
        </strong>
      </div>
    </div>
  )
}
function Dice({ input, onChange }: Props) {
  const [dice, roll] = useState(() => lights(input).slice(0, 3)),
    [locked, hold] = useState([false, false, false])
  const words = dice.map((n, i) => prompts[i][n]).join('')
  useEffect(() => {
    onChange({
      title: '今夜的三个词',
      text: words + '……',
      data: { kind: 'dice', dice, notes: Array.from({ length: 16 }, (_, i) => dice[i % 3] + 1) },
    })
  }, [onChange, dice, words])
  return (
    <div className="tr-stack">
      <div className="tr-night">
        {dice.map((n, i) => (
          <button
            key={i}
            className="tr-die"
            aria-pressed={locked[i]}
            onClick={() => hold(locked.map((v, k) => (k === i ? !v : v)))}
          >
            <b>{'⚀⚁⚂⚃⚄⚅'[n]}</b>
            {prompts[i][n]}
          </button>
        ))}
      </div>
      <div className="tr-row">
        <button
          className="tr-btn go"
          disabled={locked.every(Boolean)}
          onClick={() => {
            roll(dice.map((v, i) => (locked[i] ? v : random(6))))
            window.dispatchEvent(new CustomEvent('town:completed', { detail: 'games' }))
          }}
        >
          掷骰子
        </button>
        点一下锁住喜欢的词，再掷一次。用这三个词开个头吧。
      </div>
    </div>
  )
}
const seals = ['落樱', '海风', '余晖', '月光']
function Harbor({ site, input, onChange, take, collection }: Props) {
  const fountain = site === 'fountain',
    egg = site === 'gacha'
  const [melody] = useState(() => relayNotes(input))
  const [motif] = useState(() => imprint(input))
  const [seal, pick] = useState(() => lights(input)[0]),
    [coin, toss] = useState([48, 57]),
    [wish, write] = useState(''),
    [opened, turn] = useState(false)
  const bottles = collection.filter((i) => i.kind === 'bottle' && !i.local)
  const [bottle, draw] = useState<Item>()
  useEffect(() => {
    const seed = coin[0] + coin[1] + seal
    const notes = Array.from({ length: 16 }, (_, i) => {
      const note = melody?.[i]
      if (note !== undefined) return note ? 1 + ((note - 1 + seal + coin[0] + coin[1] + 7) % 8) : 0
      return (i + seal) % 3 === 0 ? 0 : 1 + ((seed * (i + 1) + i) % 8)
    })
    const title = seals[seal] + (fountain ? '许愿币' : egg ? '扭蛋' : '漂流瓶')
    const text =
      wish || (fountain ? '想听一首属于海面的歌。' : egg ? '今天的好运，分一半给你。' : '如果码头的船今晚开往月亮……')
    const kind = fountain ? 'wish' : egg ? 'capsule' : 'bottle'
    onChange({ title, text, data: { kind, coin, seal, notes, ...(motif ? { motif } : {}) } })
  }, [onChange, coin, seal, wish, egg, fountain, motif, melody])
  const [x, y] = coin
  return (
    <div className="tr-stack">
      {motif && <small>已将图案压在封口，灯色会跟着图案起伏。带到拼豆小屋还能重新上色。</small>}
      {fountain ? (
        <button
          className="tr-pond"
          aria-label="点水面投币"
          onClick={(e) => {
            const b = e.currentTarget.getBoundingClientRect()
            toss(
              e.detail
                ? [Math.round(((e.clientX - b.x) / b.width) * 100), Math.round(((e.clientY - b.y) / b.height) * 100)]
                : [20 + random(60), 20 + random(60)],
            )
          }}
        >
          <i key={coin.join()} style={{ left: x + '%', top: y + '%', color: shades[seal] }}>
            {faces[seal]}
          </i>
          <strong>点水面，投下愿望</strong>
        </button>
      ) : egg ? (
        <div className="tr-night">
          <button
            className={'tr-egg ' + (opened ? 'open' : '')}
            style={{ backgroundColor: shades[seal] }}
            onClick={() => turn(!opened)}
          >
            {opened ? faces[seal] : '?'}
          </button>
          <p>{opened ? seals[seal] + ' · ' + (wish || '今天的好运，分一半给你。') : '点一下，试开这颗扭蛋'}</p>
        </div>
      ) : (
        <div className="tr-night">
          <button className="tr-btn" disabled={!bottles.length} onClick={() => draw(bottles[random(bottles.length)])}>
            捞一只瓶子 · {bottles.length}
          </button>
          {bottle ? (
            <p>
              {bottle.text}{' '}
              <button className="tr-btn go" onClick={() => take(bottle, 'pier')}>
                接写它
              </button>
            </p>
          ) : (
            <p>{bottles.length ? '海面上有信在漂。' : '潮水还没带来新信，投下第一只吧。'}</p>
          )}
        </div>
      )}
      <div className="tr-row">
        {seals.map((name, i) => (
          <button key={i} className="tr-btn" aria-pressed={i === seal} onClick={() => pick(i)}>
            {faces[i]} {name}
          </button>
        ))}{' '}
      </div>
      <input
        className="tr-field"
        placeholder={egg ? '放进扭蛋的祝福' : fountain ? '默念一个小愿望' : '写个未完的开头，或接续上一只瓶子'}
        maxLength={200}
        value={wish}
        onChange={(e) => write(e.target.value)}
      />
    </div>
  )
}
const events = ['下班拼桌', '半夜脑洞当铺', '招募合奏', '一起专注', '周五快闪', '野餐带菜']
function Civic({ site, input, onChange, collection, visited }: Props) {
  const [ticket, plan] = useState<Destination[]>(() => civicRoute(input, collection))
  const parentTitle = typeof input?.sourceTitle === 'string' ? input.sourceTitle.slice(0, 36) : ''
  const meeting = input?.kind === 'invite' ? input : undefined
  const [group, pick] = useState(() => inviteTopic(input)),
    [at, schedule] = useState(() =>
      typeof meeting?.at === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(meeting.at) ? meeting.at : '18:30',
    ),
    [exhibit, curate] = useState<string[]>(() => initialExhibit(input, collection))
  const [day, choose] = useState(() => {
    const now = new Date()
    if (
      typeof meeting?.day === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(meeting.day) &&
      Date.parse(meeting.day + 'T' + at) > now.getTime()
    )
      return meeting.day
    const next = new Date()
    const [hour, minute] = at.split(':').map(Number)
    next.setHours(hour, minute, 0, 0)
    if (next <= now) next.setDate(next.getDate() + 1)
    return new Date(next.getTime() - next.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  })
  const choices = collection.filter((i) => !i.local).filter((i, n) => n < 40 || exhibit.includes(i.id))
  const destination =
    meeting && inviteTopic(input) === group && isSite(input?.sourceTo) ? input.sourceTo : meetingPlaces[group]
  const selected = exhibit.map((id) => collection.find((i) => i.id === id)).filter((v): v is Item => !!v)
  const venues = selected.map((i) => i.from).join(',')
  const titles = selected.map((i) => '《' + i.title + '》').join('、')
  const stopsText = ticket.map((k) => stations[k].name).join(' → ')
  useEffect(() => {
    if (site === 'gate') onChange({ title: '海湾三站票', text: stopsText, data: { kind: 'ticket', route: ticket } })
    else if (site === 'board')
      onChange({
        title: events[group],
        text:
          day + ' · ' + at + (parentTitle && !meeting ? '，带上《' + parentTitle + '》' : '') + '，来下一站碰面吧！',
        data: { kind: 'invite', topic: group, day, at, startsAt: localMeeting(day, at), destination },
      })
    else
      onChange({
        title: '镇民口袋展',
        text: titles ? '今日展品有' + titles + '。欢迎留下观后感。' : '给下一位镇民留个展位。',
        data: { kind: 'show', exhibit, route: venues.split(',').filter(isSite) },
      })
  }, [titles, ticket, stopsText, group, at, day, exhibit, onChange, site, venues, parentTitle, meeting, destination])
  return (
    <div className="tr-stack">
      {site === 'gate' ? (
        <>
          {input?.kind === 'show' && <small>已按展品的创作地点排好旅程。可以换站，也可以照着走。</small>}
          <div className="tr-ticket">
            <strong>POP TOWN　✦　海湾三站票</strong>
            <div className="tr-row">
              {ticket.map((k, i) => (
                <select
                  key={i}
                  className="tr-field"
                  value={k}
                  onChange={(e) => {
                    const value = e.target.value
                    if (isSite(value)) plan(ticket.map((v, j) => (j === i ? value : v)))
                  }}
                >
                  {stops.map((v) => (
                    <option key={v} value={v}>
                      {label(v, 'zh')}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>
          <small>
            本机足迹 · {visited.length}/24　
            {visited.map((k) => label(k, 'zh')).join(' / ') || '从地图走进各个地点，沿途就能盖章。'}
          </small>
        </>
      ) : site === 'board' ? (
        <>
          <div className="tr-row">
            {events.map((name, i) => (
              <button key={name} className="tr-btn" aria-pressed={i === group} onClick={() => pick(i)}>
                {name}
              </button>
            ))}
          </div>
          <div className="tr-row">
            碰面时间{' '}
            <input
              aria-label="碰面日期"
              type="date"
              className="tr-field"
              value={day}
              onChange={(e) => choose(e.target.value)}
            />
            <input
              aria-label="几点"
              className="tr-field"
              type="time"
              value={at}
              onChange={(e) => schedule(e.target.value)}
            />
            （本地时间 · {Intl.DateTimeFormat().resolvedOptions().timeZone}）
          </div>
          <small>选择下方目的地公开招募。你和报名者会在约定时间收到小镇内的出发提醒。</small>
        </>
      ) : (
        <>
          <b>策展台 · 已挑 {selected.length}/3</b>
          <div className="tr-row">
            {choices.length
              ? choices.map((p) => (
                  <button
                    className="tr-btn"
                    key={p.id}
                    aria-pressed={exhibit.includes(p.id)}
                    disabled={exhibit.length === 3 && !exhibit.includes(p.id)}
                    onClick={() =>
                      curate(exhibit.includes(p.id) ? exhibit.filter((i) => i !== p.id) : [...exhibit, p.id])
                    }
                  >
                    {p.title}
                  </button>
                ))
              : '展厅刚开门。先写一张征集卡吧。'}
          </div>
        </>
      )}
    </div>
  )
}
export function ToyPrint({ data: d }: { data: Record<string, unknown> }) {
  if (d.kind === 'signal' || d.kind === 'arcade') return strip(lights(d))
  if (d.kind === 'dice' && Array.isArray(d.dice))
    return (
      <div className="tr-symbol">
        {d.dice
          .slice(0, 3)
          .map((n) => '⚀⚁⚂⚃⚄⚅'[num(n, 5)])
          .join('')}
      </div>
    )
  const glyphs: Record<string, string> = {
    wish: '✦',
    bottle: '✉',
    capsule: '◒',
    ticket: '✈',
    show: '▧',
    invite: '⚑',
    tavern: '♟',
  }
  return (
    <div className="tr-symbol" style={{ color: shades[num(d.seal)] }}>
      {typeof d.kind === 'string' && Object.hasOwn(glyphs, d.kind) ? glyphs[d.kind] : '★'}
    </div>
  )
}
export default function TrailToys(props: Props) {
  switch (props.site) {
    case 'lighthouse':
    case 'arcade':
      return <Signal {...props} />
    case 'games':
      return <Dice {...props} />
    case 'fountain':
    case 'pier':
    case 'gacha':
      return <Harbor {...props} />
    default:
      return <Civic {...props} />
  }
}
