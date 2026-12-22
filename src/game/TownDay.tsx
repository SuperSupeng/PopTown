import { desks } from '../packs/neighborhoods'
import { planGrace, type BoardPlan } from './boardPlans'
import { useScout } from './useTownScout'
import { focusStarted, focusEnded, restoreTimer, persistTimer } from './trails/deskMemory'
import { isSite, stops } from './trails/trailMap'
import TownFestival from './TownFestival'
import { useKeepsakes, CupPreview } from './TownKeepsakes'
import { useCallback, useEffect, useMemo, useState } from 'react'
import ModalDialog from '../components/ModalDialog'
import type { Lang, TownActor } from '../../shared/street'
import { rooms, zoneNames, type Destination, type RoomKey, type Zone } from '../packs/districts'
import { Diner, PracticeRoom, Reading } from './Leisure'
import { space, useBay } from './useBay'
import type { Resident, TownLife } from './townLife'
import './townDay.css'

export type DayPanel = RoomKey | 'letter' | 'friends' | { person: Resident }
type Props = {
  life: TownLife
  me: TownActor
  lang: Lang
  peer?: string
  panel?: DayPanel
  setPanel: (panel?: DayPanel) => void
  area: Zone
  jump: (zone: Zone) => void
  travel: (dest: Destination) => void
  plans: BoardPlan[]
  presence?: Destination
  hidden: boolean
  onAgent: () => void
}
const trips = stops
// prettier-ignore
const chapters:[Destination[],string,string,string,string][]=[
  [['office'],'窗边有个空位','A desk by the creek','在共享办公室完成一轮专注，或和朋友同步收工。','Complete a focus session at the studio.'],
  [['coffee','tea'],'店主的招待','A little break','冲一杯咖啡、点一杯杯底来信，或在茶屋泡一杯茶。','Order or brew coffee, or steep some tea.'],
  [['diner'],'食堂的香味','Something smells good','到食堂吃完一份热饭，或做好便当私藏、接力。','Finish a meal or pack a bento to send on.'],
  [['library'],'夹在书里的信','Between the pages','去图书馆读完一篇海湾故事。','Finish a story in the library.'],
  [['zen','yoga','gym'],'往山里走','Into the hills','沿竹林小径，跟着做完一组喜欢的练习。','Finish a session in the valley.'],
  [['games'],'下班后见','After hours','翻出一对牌、掷故事骰子，或和朋友一起盲画怪兽。','Match two cards, roll story dice or draw a monster.'],
  [['camp'],'晚风里的歌','A song on the breeze','在海边烤颗棉花糖，或者听完自己编的篝火晚歌。','Roast a marshmallow or play your campfire song.'],
]
const bayNames = {
  coffee: ['晴光咖啡', 'Sunbeam Coffee'],
  tea: ['樱花茶屋', 'Sakura Tea'],
  camp: ['海边篝火', 'Campfire'],
  stage: ['草地舞台', 'Stage'],
  arcade: ['像素街机', 'Arcade'],
  pier: ['钓鱼码头', 'Pier'],
  photo: ['拍立得相馆', 'Photo shop'],
  vinyl: ['晚风唱片', 'Vinyl shop'],
  beads: ['拼豆屋', 'Bead studio'],
  clay: ['陶艺坊', 'Pottery'],
  gacha: ['扭蛋铺', 'Gacha'],
  board: ['布告栏', 'Noticeboard'],
  fountain: ['喷泉广场', 'Fountain'],
  picnic: ['野餐草坪', 'Picnic lawn'],
  hall: ['市政厅', 'Town Hall'],
  lighthouse: ['灯塔', 'Lighthouse'],
  gate: ['海湾门楼', 'Harbor gate'],
}
const activities: Record<Destination, [string, string]> = {
  zen: ['静坐听瀑', 'Meditating'],
  yoga: ['练瑜伽', 'Practicing yoga'],
  gym: ['健身', 'Working out'],
  coffee: ['品尝手冲', 'Tasting coffee'],
  tea: ['喝茶', 'Having tea'],
  office: ['专心工作', 'Working'],
  diner: ['吃饭', 'Eating'],
  library: ['翻书', 'Reading'],
  games: ['玩桌游', 'Playing cards'],
  camp: ['围着篝火听歌', 'By the fire'],
  stage: ['听现场演出', 'Listening to music'],
  pier: ['看海', 'Watching the waves'],
  arcade: ['打街机', 'Playing arcade games'],
  beads: ['挑选拼豆', 'Choosing beads'],
  clay: ['做陶器', 'Making pottery'],
  photo: ['拍照', 'Taking photos'],
  vinyl: ['选唱片', 'Browsing records'],
  gacha: ['抽扭蛋', 'Opening capsules'],
  fountain: ['坐在泉边', 'Resting'],
  board: ['看布告', 'Checking the board'],
  picnic: ['野餐', 'Picnicking'],
  hall: ['读小镇报', 'Reading the Gazette'],
  lighthouse: ['看灯塔', 'Enjoying the view'],
  gate: ['散步', 'Strolling'],
}
const clock = (left: number) => {
  const sec = Math.max(0, Math.ceil(left / 1000))
  return [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
const when = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
const pieces = ['🍓', '🍋', '🌿', '🍄', '🍑', '🌸', '🌙', '⭐']
const zones = Object.keys(zoneNames) as Zone[]
const diaryFor = (time: number) => 'poptown.bay.diary.' + space + '.' + new Date(time).toDateString()
function progress(diaryKey: string): Destination[] {
  try {
    const values = JSON.parse(localStorage.getItem(diaryKey) || '[]')
    return Array.isArray(values) ? values.filter(isSite) : []
  } catch {
    return []
  }
}

export default function TownDay({
  life,
  me,
  lang,
  panel,
  peer,
  setPanel,
  area,
  jump,
  travel,
  presence,
  plans,
  hidden,
  onAgent,
}: Props) {
  const roomLink = location.origin + '/town?' + new URLSearchParams({ space, lang })
  const zh = lang === 'zh'
  const l = (cn: string, en: string) => (zh ? cn : en)
  const name = (dest: Destination) =>
    dest in rooms ? rooms[dest as RoomKey].name[lang] : bayNames[dest as keyof typeof bayNames][zh ? 0 : 1]
  const [now, tick] = useState(Date.now)
  const [saved] = useState(restoreTimer)
  const [end, setEnd] = useState(saved?.end ?? 0)
  const [task, setTask] = useState(saved?.task ?? '')
  const keep = useKeepsakes()
  const scout = useScout()
  const scoutHere = () => {
    setPanel(undefined)
    onAgent()
  }
  const carried = keep?.overview?.carried
  const [desk, pickDesk] = useState(saved?.desk ?? 0)
  const [intent, write] = useState('')
  const [message, compose] = useState('')
  const [place, choose] = useState<Destination>('games')
  const [delay, schedule] = useState(0)
  const [seen, read] = useState('')
  const [diaryKey, setDiaryKey] = useState(() => diaryFor(now))
  const [opened, open] = useState(() => {
    try {
      return !!localStorage.getItem(diaryKey)
    } catch {
      return false
    }
  })
  const [stamps, setStamps] = useState<Destination[]>(() => progress(diaryKey))
  const today = diaryFor(now)
  useEffect(() => {
    if (diaryKey === today) return
    setDiaryKey(today)
    setStamps(progress(today))
    open(false)
  }, [today, diaryKey])
  const [reply, respond] = useState('')
  const [arrived, remember] = useState<string[]>([])
  const [finished, finish] = useState(false)
  const [copied, setCopied] = useState(false)
  const active = typeof panel === 'string' && panel in rooms ? (panel as RoomKey) : ''
  const activity = presence || active
  const {
    id,
    people,
    notes: chat,
    invites,
    send,
    board,
    play,
    festival,
    full,
  } = useBay(life, me, activity, end, task, desk)
  const [muted, mute] = useState<string[]>([])
  const notes = useMemo(() => chat.filter((note) => !muted.includes(note.sender)), [chat, muted])
  const check = useCallback((key: Destination) => {
    setStamps((prev) => (prev.includes(key) ? prev : [...prev, key]))
  }, [])
  useEffect(() => {
    const read = (event: Event) => {
      const key = (event as CustomEvent).detail
      if (isSite(key) && chapters.some(([places]) => places.includes(key))) check(key)
    }
    window.addEventListener('town:completed', read)
    return () => window.removeEventListener('town:completed', read)
  }, [check])
  const complete = useCallback(() => {
    if (active) check(active)
  }, [check, active])
  useEffect(() => {
    if (today !== diaryKey || (!opened && !stamps.length)) return
    try {
      const merged = [...new Set([...progress(diaryKey), ...stamps])]
      if (!localStorage.getItem(diaryKey) || merged.length !== progress(diaryKey).length)
        localStorage.setItem(diaryKey, JSON.stringify(merged))
    } catch {
      /* In private mode the diary can stay in memory. */
    }
  }, [stamps, opened, today, diaryKey])
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === diaryKey && e.newValue) {
        setStamps(progress(diaryKey))
        open(true)
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [diaryKey])
  const assigned = people.find((p) => p.id === id && p.end > now)?.desk
  useEffect(() => {
    life.focusing = !!end
    const seat = assigned ?? (id ? -1 : desk)
    if (end && seat >= 0 && area === 'commons' && (!activity || activity === 'office'))
      life.deskRequest = desks[seat]
    else life.deskRequest = undefined
  }, [assigned, id, desk, end, life, area, activity])
  useEffect(() => {
    persistTimer(
      end ? { end, task, desk: assigned !== undefined && assigned >= 0 ? assigned : desk } : undefined,
    )
  }, [assigned, desk, end, task])
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (end && now >= end) {
      focusEnded(end)
      if (diaryFor(end) === today) check('office')
      try {
        const marker = 'poptown.focus-finished.' + space
        if (!(Number(localStorage.getItem(marker)) >= end)) localStorage.setItem(marker, String(end))
      } catch {
        /* Timers also work without storage. */
      }
      setEnd(0)
      setTask('')
      finish(true)
    }
  }, [end, now, check, today])
  useEffect(() => {
    if (panel === 'letter') open(true)
    if (panel === 'friends') read([notes.at(-1)?.id, invites[0]?.id].join())
  }, [panel, notes, invites])
  const next = chapters.find(([keys]) => !keys.some((k) => stamps.includes(k)))
  const count = chapters.filter(([keys]) => keys.some((k) => stamps.includes(k))).length
  const unread =
    (notes.length > 0 || invites.length > 0) && seen !== [notes.at(-1)?.id, invites[0]?.id].join()
  const scheduled = plans.filter((p) => p.at > now - planGrace)
  const appointments = [
    ...invites.filter((i) => id && i.going.includes(id) && i.at > now - planGrace),
    ...scheduled,
  ]
  const due = appointments.find((i) => i.at <= now && i.dest !== activity && !arrived.includes(i.id))
  useEffect(() => {
    if (!activity) return
    const here = appointments.filter((i) => i.dest === activity && i.at <= now && !arrived.includes(i.id))
    if (here.length) remember((prev) => [...new Set([...prev, ...here.map((i) => i.id)])])
  }, [activity, invites, id, now, plans, arrived])
  const agenda = (panel === 'letter' || panel === 'friends') && scheduled.length > 0 && (
    <>
      <b>{l('布告栏约定 · 本地时间', 'Board plans · Local time')}</b>
      {scheduled.map((p) => (
        <div key={p.id} className="day-row">
          <button
            onClick={() => {
              setPanel(undefined)
              window.dispatchEvent(new CustomEvent('town:piece', { detail: p.id }))
            }}
          >
            {p.title} ↗
          </button>
          <small>
            {p.host ? l('我发起的', 'Hosting') : l('已报名', 'Going')} ·{' '}
            {new Date(p.at).toLocaleString(zh ? 'zh-CN' : 'en', { dateStyle: 'short', timeStyle: 'short' })} ·{' '}
            {name(p.dest)}
          </small>
          <button className={p.at <= now ? 'primary' : ''} onClick={() => travel(p.dest)}>
            {l('出发', 'Go')} →
          </button>
        </div>
      ))}
    </>
  )
  const start = (until: number) => {
    tick(Date.now())
    if (selected >= 0) pickDesk(selected)
    setTask(intent.trim() || l('安静办公', 'Quiet work'))
    focusStarted(until)
    setEnd(until)
    finish(false)
  }
  function friends(key: Destination) {
    choose(key)
    setPanel('friends')
  }
  const focused = people.filter((p) => p.id !== id && p.end > now)
  const occupied = desks.map((_, n) => focused.find((p) => p.desk === n))
  const selected = occupied[desk] ? occupied.findIndex((p) => !p) : desk
  const roomMates = people.filter((p) => p.id !== id && p.activity === active)
  const person = typeof panel === 'object' ? panel.person : null
  const title = person
    ? person.name
    : panel === 'friends'
      ? l('一起在线', 'Together')
      : panel === 'letter'
        ? l('在海湾的一天', 'A day in the bay')
        : active
          ? name(active)
          : ''
  const intro = next ? next[zh ? 1 : 2] : l('今天的回信', 'A reply')
  return (
    <>
      <TownFestival
        lang={lang}
        area={area}
        hidden={hidden || !!panel}
        festival={festival}
        online={!!id}
        send={send}
      />
      {!hidden && !panel && (
        <div className="day-toolbar">
          <button
            aria-label={opened ? l('今日手记', 'Journal') : l('读来信', 'New letter')}
            className="day-letter"
            onClick={() => setPanel('letter')}
          >
            <svg width="20" height="16" viewBox="0 0 20 16" shapeRendering="crispEdges" aria-hidden>
              <path fill="#ffe2a4" d="M0 1H20V15H0z" />
              <path strokeWidth="2" stroke="#be7039" fill="none" d="M1 2L10 9L19 2" />
              <path fill="#d55450" d="M8 6H12V10H8z" />
            </svg>
            <span>{opened ? l('今日手记', 'Journal') : l('初来 · 读信', 'New letter')}</span>
            {opened && <small>{count}/7</small>}
          </button>
          <nav aria-label={l('切换街区', 'Districts')}>
            {zones.map((zone, i) => (
              <button
                key={zone}
                aria-current={area === zone ? 'location' : undefined}
                onClick={() => jump(zone)}
              >
                <span className={'day-pixel zone-' + i} />
                {(zh ? ['海湾', '工坊', '山谷'] : ['Bay', 'Commons', 'Valley'])[i]}
              </button>
            ))}
          </nav>
          <button
            aria-label={full ? l('房间已满', 'Room full') : l('一起在线', 'Together') + ' · ' + people.length}
            className="day-online"
            onClick={() => setPanel('friends')}
          >
            <i className={id ? 'live' : ''} />
            {id ? (
              <>
                <span>{l('在线', 'Online')}</span> {people.length}
              </>
            ) : full ? (
              l('已满', 'Full')
            ) : (
              l('单人', 'Solo')
            )}
            {unread && <b>!</b>}
          </button>
          {due ? (
            <button className="day-toast" onClick={() => travel(due.dest)}>
              {l('到约定时间了', 'Meet now')} · {name(due.dest)} · {l('出发', 'Go')} →
            </button>
          ) : scout?.report?.unread ? (
            <button className="day-toast" onClick={scoutHere}>
              {scout.report.story
                ? l('分身带回一条发现', 'A find from your scout')
                : l('分身回来了', 'Your scout is back')}{' '}
              →
            </button>
          ) : end > 0 || finished ? (
            <button
              className="day-toast"
              onClick={() => {
                finish(false)
                if (end) setPanel('office')
                else travel('coffee')
              }}
            >
              {finished
                ? l('专注完成，去喝咖啡 →', 'Done · Coffee →')
                : l('专注中 ', 'Focus ') + clock(end - now)}
            </button>
          ) : (
            !opened && (
              <button className="day-toast welcome" onClick={() => keep?.open('cafe')}>
                {l('挑一只杯子，喝杯咖啡', 'Choose a cup for your coffee')} →
              </button>
            )
          )}
        </div>
      )}
      {panel && (
        <ModalDialog
          key={person?.name || String(panel)}
          open
          onClose={() => {
            respond('')
            setPanel(undefined)
          }}
          title={title}
          kicker={
            person
              ? l('海湾居民', 'LOCAL')
              : panel === 'letter'
                ? l('邮差 Bo 的来信', 'FROM BO')
                : panel === 'friends'
                  ? 'POPTOWN  /  LIVE'
                  : zoneNames[rooms[active as RoomKey].area][lang]
          }
          accentHex="#ffbe75"
        >
          <div className="day-body">
            {active && rooms[active].area === 'commons' && (
              <div className={'day-interior day-interior-' + active} aria-hidden />
            )}
            {panel === 'letter' && (
              <>
                <div className="day-paper">
                  <b>
                    {me.name}
                    {l('，', ', ')}
                    {next
                      ? l('欢迎来到海湾！', 'welcome to the bay!')
                      : l('谢谢你的回信。', 'thanks for writing back.')}
                  </b>
                  <p>
                    {next
                      ? l(
                          '早班船刚走。我把钥匙放在溪畔工坊，窗边有张空桌。忙完去街对面吃饭吧，天黑后我们在海边生火。',
                          'The ferry just left. Your key is on the upstairs desk at the Commons. Eat downstairs when you’re done. Meet us by the fire tonight.',
                        )
                      : l(
                          '今夜，工坊的窗又多亮了一扇。明早的船会带走我的信，记得留一盏灯给下一个旅人。',
                          'One more window glows by the creek. Leave a light on for the next traveler.',
                        )}
                  </p>
                  <small>
                    — Bo　·　{count} / {chapters.length}
                  </small>
                </div>
                {agenda}
                {next && (
                  <>
                    <b>{intro}</b>
                    <p>{next[zh ? 3 : 4]}</p>
                    <div className="day-flex">
                      {next[0].map((k) => (
                        <button className="primary" key={k} onClick={() => travel(k)}>
                          {name(k)} →
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <button onClick={scoutHere}>
                  {scout?.trip
                    ? l('分身寻访中', 'Scout exploring') +
                      ' · ' +
                      Math.max(0, Math.ceil((scout.trip.until - scout.now) / 1000)) +
                      's'
                    : l('我的分身 · 去街上逛逛', 'My agent · Explore the town')}{' '}
                  →
                </button>
                <div className="day-list">
                  {chapters.map(([keys, cn, en], i) => (
                    <button key={cn} onClick={() => travel(keys[0])}>
                      <b>{keys.some((k) => stamps.includes(k)) ? '✓' : String(i + 1).padStart(2, '0')}</b>{' '}
                      {l(cn, en)}
                      <small>{name(keys[0])} →</small>
                    </button>
                  ))}
                </div>
                <div className="day-flex">
                  {(['zen', 'yoga', 'gym'] as const).map((k) => (
                    <button key={k} onClick={() => travel(k)}>
                      {name(k)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {person && (
              <>
                <small>
                  {person.route.length
                    ? l('正前往 ', 'Walking to ') + name(person.goal)
                    : person.name === 'Leo' && person.special
                      ? l('在舞台弹琴', 'Playing guitar')
                      : person.name === 'Kai' && person.special
                        ? l('在码头钓鱼', 'Fishing')
                        : activities[person.goal][zh ? 0 : 1] + ' · ' + name(person.goal)}
                </small>
                <p className="day-paper">{person.greeting[lang]}</p>
                <div className="day-flex">
                  <button
                    onClick={() =>
                      respond(
                        l('白天常去', 'I spend my mornings at ') +
                          name(person.day) +
                          l('，傍晚去', ' and sunsets at ') +
                          name(person.sunset) +
                          l('，入夜后在', '. After dark, try ') +
                          name(person.night) +
                          l('就能找到我。', '.'),
                      )
                    }
                  >
                    {l('今天有什么安排？', 'Plans today?')}
                  </button>
                  <button
                    onClick={() => {
                      const dest = person.goal === 'coffee' ? 'tea' : 'coffee'
                      if (life.send(person, dest, true)) {
                        respond('')
                        travel(dest)
                      }
                    }}
                  >
                    {l('约杯', 'Meet for ')}
                    {person.goal === 'coffee' ? l('茶', 'tea') : l('咖啡', 'coffee')} →
                  </button>
                </div>
                {reply && <p>{reply}</p>}
                <button
                  onClick={() => {
                    respond('')
                    travel(person.goal)
                  }}
                >
                  {l('去', 'Visit ')}
                  {name(person.goal)} →
                </button>
              </>
            )}
            {panel === 'office' && (
              <>
                <small>
                  {l('溪边长桌', 'Window desk')}　·　{focused.length + (end ? 1 : 0)}{' '}
                  {l('人专注中', 'focusing')}
                </small>
                {carried && (
                  <button
                    className="cup-at-desk"
                    onClick={() => {
                      setPanel(undefined)
                      keep?.open({ receipt: carried.id })
                    }}
                  >
                    <CupPreview shape={carried.shape} />
                    <span>{l('桌上的杯子 · 翻看小票和故事', 'My desk cup · Receipts and stories')}</span> →
                  </button>
                )}
                <div className="day-desks">
                  {desks.map((_, n) => {
                    const coworker = occupied[n]
                    const mine =
                      (assigned !== undefined && assigned >= 0 ? assigned : selected) === n && !coworker
                    return (
                      <button
                        key={n}
                        disabled={!!coworker || (!!end && !mine)}
                        aria-pressed={mine}
                        onClick={() => {
                          if (!end) pickDesk(n)
                        }}
                      >
                        <svg viewBox="0 0 22 18" shapeRendering="crispEdges" aria-hidden>
                          <path fill="#503046" d="M2 1H20V13H13V15H17V17H5V15H9V13H2Z" />
                          <path fill={mine ? '#53ad91' : '#e48d5a'} d="M4 3H18V11H4Z" />
                          <path fill="#fff6ce" d="M6 5H13V6H6Z M6 8H10V9H6Z" />
                        </svg>
                        <b>
                          {coworker
                            ? coworker.name
                            : mine && end
                              ? l('我', 'Me')
                              : l('工位 ', 'Desk ') + (n + 1)}
                        </b>
                      </button>
                    )
                  })}
                </div>
                {selected < 0 && assigned === -1 && (
                  <small>
                    {l(
                      '靠窗工位已满，可以在长桌加入专注。',
                      'All window seats taken. Join at the long desk.',
                    )}
                  </small>
                )}
                {end > 0 ? (
                  <div className="day-feature">
                    <b>{task}</b>
                    <strong>{clock(end - now)}</strong>
                    <small>
                      {l('关上窗口后继续计时。', 'The timer keeps running when you close this panel.')}
                    </small>
                    <button
                      onClick={() => {
                        focusEnded(end)
                        setEnd(0)
                        setTask('')
                      }}
                    >
                      {l('结束专注', 'End focus')}
                    </button>
                  </div>
                ) : (
                  <>
                    <label>
                      {l(
                        '这一轮想完成什么？同房间的人能看到你的目标。',
                        'Your goal is visible to others in this room.',
                      )}
                      <input
                        value={intent}
                        maxLength={56}
                        placeholder={l('安静办公', 'Quiet work')}
                        onChange={(e) => write(e.target.value)}
                      />
                    </label>
                    <div className="day-flex">
                      {[5, 25, 50].map((n) => (
                        <button
                          className={n === 25 ? 'primary' : ''}
                          key={n}
                          onClick={() => start(Date.now() + 60000 * n)}
                        >
                          {l('专注 ', 'Focus ') + n + l(' 分钟', ' min')}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {focused.map((p) => (
                  <div className="day-row" key={p.id}>
                    {p.name} · {p.task} · {clock(p.end - now)}{' '}
                    {!end && <button onClick={() => start(p.end)}>{l('同步结束', 'Join timer')}</button>}
                  </div>
                ))}
                <div className="day-flex">
                  <button onClick={() => travel('coffee')}>☕ {name('coffee')} →</button>
                  <button onClick={() => travel('diner')}>{name('diner')} →</button>
                </div>
              </>
            )}
            {panel === 'diner' && <Diner lang={lang} done={complete} />}
            {panel === 'library' && <Reading lang={lang} done={complete} />}
            {(panel === 'zen' || panel === 'yoga' || panel === 'gym') && (
              <PracticeRoom kind={panel} lang={lang} done={complete} />
            )}
            {panel === 'games' && (
              <>
                <b>
                  {board.pairs === 8
                    ? l('全部配对成功！', 'All pairs found!')
                    : l('记住位置，翻出两张相同的牌。', 'Turn over two matching cards.')}
                </b>
                <small>
                  {id ? l('同一张牌桌', 'Shared table') : l('单人练习', 'Solo practice')} · {board.pairs} /
                  8　
                  {board.turns} {l('回合', board.turns === 1 ? 'turn' : 'turns')}
                </small>
                <div className="day-cards">
                  {board.cards.map((card, i) => (
                    <button
                      key={i}
                      disabled={card !== null || !!board.until}
                      aria-label={String(i + 1) + (card !== null ? pieces[card] : '')}
                      onClick={() => play(i)}
                    >
                      {card === null ? '✦' : pieces[card]}
                    </button>
                  ))}
                </div>
                {board.pairs === 8 && <button onClick={() => play(-1)}>{l('再来一局', 'Deal again')}</button>}
              </>
            )}
            {(active === 'gym' || active === 'library') && (
              <button
                className="primary"
                onClick={() => {
                  setPanel(undefined)
                  window.dispatchEvent(new CustomEvent('town:trail', { detail: { site: active } }))
                }}
              >
                {active === 'gym'
                  ? l('体感乐园 · 逐浪飞行与蛙跳浮台', 'Motion games')
                  : l('读小镇知识册 · 海湾、音乐和自然', 'Field guide')}{' '}
                →
              </button>
            )}
            {active && (
              <>
                {roomMates.length > 0 && (
                  <small>
                    {l('也在这里', 'Also here')} · {roomMates.map((p) => p.name).join(' · ')}
                  </small>
                )}
                <div className="day-flex">
                  <button
                    onClick={() => {
                      setPanel(undefined)
                      window.dispatchEvent(new CustomEvent('town:trail', { detail: active }))
                    }}
                  >
                    {active === 'office'
                      ? l('布置工位 · 写段旋律', 'Set my desk to music')
                      : active === 'library'
                        ? l('画书签 · 传阅这一页', 'Make a bookmark')
                        : l('这里的故事', 'Local stories')}{' '}
                    →
                  </button>
                  <button onClick={() => friends(active)}>
                    {l('＋ 约朋友来这里', '＋ Invite a friend')}
                  </button>
                  {next && !next[0].includes(active) && (
                    <button onClick={() => setPanel('letter')}>
                      {l('下一站', 'Next')} · {intro} →
                    </button>
                  )}
                </div>
              </>
            )}
            {panel === 'friends' && (
              <>
                <div className="day-row">
                  <b>
                    {id
                      ? people.length + l(' 人在小镇', ' online')
                      : full
                        ? l('房间已满，正在等待空位…', 'Room full · waiting for a spot…')
                        : l('单人模式，正在重连…', 'Solo · reconnecting…')}
                  </b>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(roomLink)
                        setCopied(true)
                      } catch {
                        window.prompt(l('同房间链接', 'Room link'), roomLink)
                      }
                    }}
                  >
                    {copied ? l('已复制', 'Copied') : l('复制房间链接', 'Copy link')}
                  </button>
                </div>
                <small>
                  {l('房间 ', 'Room ')}
                  <b>{space}</b>
                  {l(
                    ' · 知道房间名的人都能加入和查看聊天。',
                    ' · Anyone with the room name can join and read chat.',
                  )}
                  {['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
                    l('本机地址仅限这台设备使用。', 'Localhost links only work on this device.')}
                </small>
                {[...people].sort((a,b)=>Number(b.id===peer)-Number(a.id===peer)).map((p) => (
                  <div className="day-row" key={p.id} style={p.id===peer?{backgroundColor:'#ffebba'}:undefined}>
                    <b>
                      {p.name}
                      {p.id === id ? l('（我）', ' (me)') : ''}
                    </b>
                    <span>
                      {p.end > now
                        ? p.task + ' ' + clock(p.end - now)
                        : p.activity
                          ? name(p.activity as Destination)
                          : zoneNames[p.area][lang]}
                    </span>
                    {p.id !== id && (
                      <button
                        onClick={() => {
                          if (p.activity && isSite(p.activity)) return travel(p.activity)
                          if (p.end > now) return travel('office')
                          const friend = life.neighbors.find((person) => person.id === p.id)
                          if (friend) {
                            life.meetAt = { x: friend.x, y: friend.y, area: friend.area }
                            jump(friend.area)
                          }
                        }}
                      >
                        {l('去找TA', 'Join')}
                      </button>
                    )}
                  </div>
                ))}
                <hr />
                {agenda}
                <b>{l('约好碰面', 'Make a plan')}</b>
                <div className="day-flex">
                  <select
                    aria-label={l('地点', 'Where')}
                    value={place}
                    onChange={(e) => choose(e.target.value as Destination)}
                  >
                    {trips.map((k) => (
                      <option value={k} key={k}>
                        {name(k)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={l('时间', 'When')}
                    value={delay}
                    onChange={(e) => schedule(Number(e.target.value))}
                  >
                    {[0, 5, 15, 30, 60, 120].map((n) => (
                      <option key={n} value={n}>
                        {n ? n + l(' 分钟后', ' min later') : l('现在', 'Now')}
                      </option>
                    ))}
                  </select>
                  <button
                    className="primary"
                    disabled={!id}
                    onClick={() =>
                      send({
                        type: 'invite',
                        dest: place,
                        delay: delay * 60000,
                        replaces: invites.find((plan) => plan.owner === id)?.id ?? null,
                      })
                    }
                  >
                    {l('发起邀约', 'Invite')}
                  </button>
                </div>
                {invites
                  .filter((i) => i.at > now - 600000)
                  .map((i) => (
                    <div className="day-row" key={i.id}>
                      <span>
                        {i.name} · {when(i.at)} · {name(i.dest)} · {i.going.length}
                        {l('人', ' going')}
                      </span>
                      <button onClick={() => send({ type: 'rsvp', id: i.id, going: !i.going.includes(id) })}>
                        {i.owner === id
                          ? l('撤回', 'Cancel')
                          : i.going.includes(id)
                            ? l('已报名 ✓', 'Going ✓')
                            : l('报名', 'RSVP')}
                      </button>
                      <button onClick={() => travel(i.dest)}>{l('出发', 'Go')} →</button>
                    </div>
                  ))}
                <hr />
                <div className="day-row">
                  <b>{l('房间聊天', 'Room chat')}</b>
                  {muted.length > 0 && (
                    <button onClick={() => mute([])}>{l('取消全部静音', 'Unmute all')}</button>
                  )}
                </div>
                <div className="day-chat" role="log">
                  {notes
                    .slice(-12)
                    .reverse()
                    .map((n) => (
                      <p key={n.id}>
                        <b>{n.name}</b>　{n.body}
                        {n.sender && n.sender !== id && (
                          <button
                            className="day-mute"
                            aria-label={l('本次静音 ', 'Mute for this visit ') + n.name}
                            onClick={() => mute((current) => [...current.slice(-63), n.sender])}
                          >
                            {l('本次静音', 'Mute')}
                          </button>
                        )}
                      </p>
                    ))}
                </div>
                <form
                  className="day-flex"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (message.trim() && id) {
                      send({ type: 'chat', body: message })
                      compose('')
                    }
                  }}
                >
                  <input
                    value={message}
                    onChange={(e) => compose(e.target.value)}
                    maxLength={180}
                    placeholder={l('跟大家说点什么…', 'Say hello…')}
                  />
                  <button disabled={!id || !message.trim()}>{l('发送', 'Send')}</button>
                </form>
              </>
            )}
          </div>
        </ModalDialog>
      )}
    </>
  )
}
