import { commandFetch } from '../../lib/commandFetch'
import { traveler } from '../traveler'
import { useEffect, useState, useRef, useCallback } from 'react'
import type { Lang } from '../../../shared/street'
import { space } from '../bayIdentity'
import { label } from './trailMap'
import './trailMeet.css'

const spots = ['coffee', 'office', 'clay', 'games', 'library', 'vinyl', 'camp', 'picnic'] as const
type Site = (typeof spots)[number]
const names = {
  friend: ['交朋友', 'Friends'],
  work: ['工作交流', 'Work chat'],
  buddy: ['找搭子', 'Activities'],
  early: ['一早', 'Morning'],
  day: ['白天', 'Daytime'],
  late: ['夜晚', 'Evening'],
  flex: ['随时', 'Flexible'],
  quiet: ['安静陪伴', 'Quiet'],
  chat: ['爱聊天', 'Chatty'],
  mix: ['都可以', 'Either'],
  sent: ['等对方点头', 'Waiting'],
  received: ['对方已点头', 'Invitation'],
  linked: ['已牵线', 'Connected'],
  new: ['分身候选', 'Match'],
} as const
type Mode = 'friend' | 'work' | 'buddy'
type Hours = 'early' | 'day' | 'late' | 'flex'
type Pace = 'quiet' | 'chat' | 'mix'
type Profile = { id: string; alias: string; mode: Mode; hours: Hours; pace: Pace; interests: Site[] }
type Match = {
  id: string
  state: 'new' | 'sent' | 'received' | 'linked'
  hours: Hours
  pace: Pace
  common: Site[]
  overlap: boolean
  compatible: boolean
  alias?: string
  messages?: { mine: boolean; body: string; site: Site | null; createdAt: number }[]
}
type Result = { profile: Profile | null; matches: Match[] }
type Props = { lang: Lang; busy: boolean; send: (msg: Record<string, unknown>) => Promise<boolean> }
const tr = (key: keyof typeof names, lang: Lang) => names[key][lang === 'zh' ? 0 : 1]

function Pair({ mode }: { mode: Mode }) {
  return (
    <svg aria-hidden="true" className="meet-pair" viewBox="0 0 58 25" shapeRendering="crispEdges">
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(58 0) scale(-1 1)' : ''}>
          <path fill="#381f36" d="M4 7H8V5H15V7H19V10H21V19H17V23H6V21H2V17H0V13H2V10H4Z" />
          <path fill={i ? '#e99b57' : '#80c6a6'} d="M5 9H9V7H14V9H17V11H19V17H15V21H9V19H6V17H4V12H5Z" />
          <path fill="#f8edc8" d="M10 10H18V12H20V16H18V18H10V16H8V12H10Z" />
          <path fill="#321930" d="M11 12H13V15H11ZM16 12H18V15H16Z" />
          <path fill="#e05e68" d="M10 16H13V17H10Z" />
          {i === 0 ? (
            <path fill="#f5c053" d="M5 6V2H7V4H10V1H12V6Z" />
          ) : (
            <path fill="#d0546c" d="M4 6V2H7V4H10V2H13V6H10V5H8V6Z" />
          )}
        </g>
      ))}
      <path
        fill="#ff8292"
        d={
          mode === 'friend'
            ? 'M24 4H28V6H30V4H34V8H32V10H30V12H28V10H26V8H24Z'
            : mode === 'work'
              ? 'M23 4H35V11H25V13H22V11H23Z'
              : 'M28 2H31V6H35V9H31V13H28V9H24V6H28Z'
        }
      />
    </svg>
  )
}

function Enroll({ lang, busy, send }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [mode, setMode] = useState<Mode>('buddy')
  const [hours, setHours] = useState<Hours>('flex')
  const [pace, setPace] = useState<Pace>('mix')
  const [alias, type] = useState('')
  const [interests, select] = useState<Site[]>(['coffee', 'games'])
  function choices<K extends keyof typeof names>(keys: K[], current: K, choose: (key: K) => void) {
    return (
      <div className="meet-row">
        {keys.map((k) => (
          <button key={k} aria-pressed={current === k} onClick={() => choose(k)}>
            {tr(k, lang)}
          </button>
        ))}
      </div>
    )
  }
  return (
    <>
      <div className="meet-cover">
        <Pair mode={mode} />
        <div>
          <b>{t('让分身先打个招呼', 'Send a tiny scout')}</b>
          <p>
            {t(
              '用本地规则比对时间、偏好和共同去处。两个人都点头，才交换昵称、开放聊天。',
              'Local rules compare times, pace and places. Both players must opt in to reveal nicknames and open chat.',
            )}
          </p>
        </div>
      </div>
      {choices(['friend', 'work', 'buddy'], mode, setMode)}
      <label>
        {t('此处的昵称', 'Nickname')}
        <input
          autoComplete="off"
          maxLength={16}
          value={alias}
          onChange={(e) => type(e.target.value)}
          placeholder={t('只有互相点头后才显示', 'Hidden until both agree')}
        />
      </label>
      <b>{t('方便见面的时段', 'Available hours')}</b>
      {choices(['early', 'day', 'late', 'flex'], hours, setHours)}
      <b>{t('喜欢的相处方式', 'Social pace')}</b>
      {choices(['quiet', 'chat', 'mix'], pace, setPace)}
      <b>{t('想去的地方 · 选 1–3 个', 'Choose 1–3 places')}</b>
      <div className="meet-row">
        {spots.map((s) => (
          <button
            key={s}
            aria-pressed={interests.includes(s)}
            disabled={!interests.includes(s) && interests.length === 3}
            onClick={() => select((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))}
          >
            {label(s, lang)}
          </button>
        ))}
      </div>
      <small>
        {mode === 'work' ? t('仅用于兴趣交流，不做招聘筛选。', 'For conversations only, not hiring. ') : ''}
        {t(
          '开启后，同房间同类访客能看到时段、相处方式和共同去处。请勿填写联系方式。',
          'Visitors in this room and category can see your hours, pace and shared places. Keep contact details private.',
        )}
      </small>
      <button
        className="meet-main"
        disabled={busy || !alias.trim() || !interests.length}
        onClick={() => void send({ action: 'join', mode, hours, pace, alias, interests })}
      >
        {t('开启匹配', 'Start matching')}
      </button>
    </>
  )
}

function Scout({ profile, match: m, lang }: { profile: Profile; match: Match; lang: Lang }) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const target = m.common.length ? label(m.common[0], lang) : t('镇口', 'the gate')
  const talks = {
    work: [
      t('试着把需求减半，先做哪件事？', 'If we cut the task in half, where do we start?'),
      m.pace === 'quiet'
        ? t('先各自做个小样，再碰头。', 'Sketch separately first, then compare.')
        : t('我想先问清楚，谁会用它？', 'First, who would use it?'),
    ],
    friend: [
      t('今天有一小时空闲，你会怎么花？', 'What if you had one free hour today?'),
      m.pace === 'quiet'
        ? t('带一本书，和人安静坐坐。', 'Read beside someone, in silence.')
        : t('听一个只有小镇居民才知道的故事。', 'Hear a story only locals know.'),
    ],
    buddy: [
      t('一起出去，有什么小规矩吗？', 'Any rules for an outing?'),
      m.pace === 'quiet'
        ? t('偶尔不说话，也算一起玩。', 'It’s fine to enjoy it in silence.')
        : t('玩砸了也算，最好还留张合影。', 'Even a mess counts. Bring a camera!'),
    ],
  }
  const lines = [
    ...talks[profile.mode],
    t('那就约在', 'Meet by ') + target + t('？', '?'),
    m.overlap
      ? t('时间对得上。带上好奇心就行！', 'Our times overlap. Bring your curiosity!')
      : t('我们作息不同，先给彼此留张纸条吧。', 'Different hours. How about leaving notes?'),
  ]
  return (
    <div className="meet-scout">
      <small>{t('分身排练 · 由选项生成，并非本人发言', 'A scripted rehearsal based on your choices')}</small>
      {lines.map((line, i) => (
        <div key={i}>
          <b>{i % 2 ? t('对方分身', 'Their scout') : t('我的分身', 'My scout')}</b>
          {line}
        </div>
      ))}
      <b>
        {t('默契小笺', 'Field notes')} ·{' '}
        {t(m.overlap ? '时间合拍' : '错峰留言', m.overlap ? 'Hours align' : 'Leave notes')} ·{' '}
        {t(m.compatible ? '节奏相近' : '沟通偏好不同', m.compatible ? 'Similar pace' : 'Different pace')}
      </b>
    </div>
  )
}

function LinkCard({
  profile,
  match: m,
  demo = false,
  lang,
  busy,
  send,
}: Props & { profile: Profile; match: Match; demo?: boolean }) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [scouted, open] = useState(false)
  const [draft, type] = useState('')
  const [site, choose] = useState<Site>(m.common[0] ?? 'coffee')
  const [confirm, set] = useState<'close' | 'block'>()
  const history = useRef<HTMLDivElement>(null)
  const connected = m.state === 'linked'
  const act = (action: string, data?: Record<string, unknown>) =>
    send({ action, self: profile.id, id: m.id, ...data })
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [m.messages?.at(-1)?.createdAt])
  return (
    <article className="meet-card">
      <div className="meet-row">
        <b>
          {demo
            ? t('练习桌 · 小镇 NPC', 'Practice · NPC')
            : connected
              ? m.alias
              : t('面具客 ', 'Mask ') + m.id.slice(0, 4)}
        </b>
        {!demo && <strong>{tr(m.state, lang)}</strong>}
        <small>
          {tr(m.hours, lang)} · {tr(m.pace, lang)}
        </small>
      </div>
      <p>
        {m.common.length
          ? t('都想去 ', 'Both like ') + m.common.map((k) => label(k, lang)).join(' / ')
          : t('去处不一样，试试交换路线。', 'Try swapping routes.')}
      </p>
      {!connected && (
        <>
          {scouted && <Scout profile={profile} match={m} lang={lang} />}
          <div className="meet-row">
            <button onClick={() => open(!scouted)}>
              {scouted ? t('收起排练', 'Hide') : t('让分身先聊聊', 'Rehearse a chat')}
            </button>
            {!demo && m.state !== 'sent' && (
              <button className="meet-main" disabled={busy} onClick={() => void act('nod')}>
                {m.state === 'received' ? t('也点头，开启聊天', 'Agree & chat') : t('点头，等回应', 'Send a nod')}
              </button>
            )}
          </div>
        </>
      )}
      {connected && (
        <>
          <div className="meet-chat" ref={history} role="log">
            {!m.messages?.length && (
              <small>
                {t('你们都点了头。说声你好，或约个地方碰面。', 'You both agreed. Say hello or pick a place.')}
              </small>
            )}
            {m.messages?.map((msg, i) => (
              <div key={i} className={msg.mine ? 'my-line' : ''}>
                <b>{msg.mine ? t('我', 'Me') : m.alias}</b>
                {msg.site ? (
                  <a
                    href={
                      '/town?' +
                      new URLSearchParams({
                        space,
                        lang,
                        trail: msg.site,
                        ...(['games', 'camp', 'clay'].includes(msg.site) ? { play: '1' } : {}),
                      })
                    }
                  >
                    {t('一起去 ', 'Let’s visit ')}
                    {label(msg.site, lang)} ↗
                  </a>
                ) : (
                  msg.body
                )}
              </div>
            ))}
          </div>
          <form
            className="meet-row"
            onSubmit={(e) => {
              e.preventDefault()
              if (draft.trim() && !busy)
                void act('chat', { body: draft }).then((ok) => {
                  if (ok) type('')
                })
            }}
          >
            <input
              maxLength={180}
              value={draft}
              name="message"
              disabled={busy}
              placeholder={t('只发给这位搭子', 'Only this partner sees it')}
              onChange={(e) => type(e.target.value)}
            />
            <button className="meet-main" disabled={busy || !draft.trim()}>
              {t('发送', 'Send')}
            </button>
          </form>
          <div className="meet-row">
            <select
              value={site}
              onChange={(e) => choose(e.target.value as Site)}
              aria-label={t('邀请去处', 'Meeting place')}
            >
              {spots.map((k) => (
                <option key={k} value={k}>
                  {label(k, lang)}
                </option>
              ))}
            </select>
            <button disabled={busy} onClick={() => void act('chat', { site })}>
              {t('发出同游邀请', 'Invite to meet')}
            </button>
          </div>
        </>
      )}
      {!demo && (
        <div className="meet-row">
          {confirm ? (
            <>
              <small>
                {confirm === 'block'
                  ? t('屏蔽会永久关闭双方的搭子与咖啡馆联系。', 'Permanently close meet and café contact?')
                  : t('这张卡片和对话将从双方消失。', 'Remove this connection and conversation?')}
              </small>
              <button disabled={busy} onClick={() => void act(confirm)}>
                {t('确认', 'Confirm')}
              </button>
              <button onClick={() => set(undefined)}>{t('取消', 'Cancel')}</button>
            </>
          ) : (
            <>
              <button className="meet-link" onClick={() => set('close')}>
                {connected
                  ? t('断开联系', 'Disconnect')
                  : m.state === 'sent'
                    ? t('撤回', 'Withdraw')
                    : t('略过', 'Skip')}
              </button>
              <button className="meet-link" onClick={() => set('block')}>
                {t('屏蔽', 'Block')}
              </button>
            </>
          )}
        </div>
      )}
    </article>
  )
}

export default function TrailMeet({ lang }: { lang: Lang }) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [result, update] = useState<Result>()
  const [busy, wait] = useState(false)
  const [confirm, ask] = useState(false)
  const [error, warn] = useState('')
  const pending = useRef(false)
  const seq = useRef(0)
  const sync = useCallback(
    async (msg?: Record<string, unknown>) => {
      if (!space || pending.current) return false
      const n = ++seq.current
      if (msg) {
        pending.current = true
        wait(true)
      }
      try {
        const token = traveler()
        const res = await commandFetch('/meet-api?space=' + space, {
          method: msg ? 'POST' : 'GET',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: msg ? JSON.stringify(msg) : undefined,
        })
        const data = await res.json()
        if (n !== seq.current) return false
        if (!res.ok) {
          warn(data.error)
          return false
        }
        update(data)
        warn('')
        if (msg) ask(false)
        return true
      } catch {
        if (n === seq.current) warn(lang === 'zh' ? '暂时连不上布告栏。' : 'Cannot reach the bulletin board.')
        return false
      } finally {
        if (msg) {
          pending.current = false
          wait(false)
        }
      }
    },
    [lang],
  )
  useEffect(() => {
    void sync()
    const timer = setInterval(() => {
      if (!document.hidden) void sync()
    }, 3200)
    return () => {
      seq.current++
      clearInterval(timer)
    }
  }, [sync])
  const p = result?.profile
  const props = { lang, busy, send: sync }
  return (
    <section
      className="trail-meet"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') e.stopPropagation()
      }}
    >
      {error && <p role="alert">{error}</p>}
      {!result ? (
        !error && t('在布告栏找找…', 'Checking the board…')
      ) : !p ? (
        <Enroll {...props} />
      ) : (
        <>
          <div className="meet-cover">
            <Pair mode={p.mode} />
            <div>
              <b>
                {p.alias} · {tr(p.mode, lang)}
              </b>
              <p>
                {tr(p.hours, lang)} · {tr(p.pace, lang)} · {p.interests.map((k) => label(k, lang)).join(' / ')}
              </p>
            </div>
          </div>
          {!result.matches.length ? (
            <>
              <small>
                {t(
                  '还没人与你同桌。搭子卡会留在这里，不妨先和 NPC 排练一下。',
                  'No matching visitors yet. Your card stays here. Rehearse with an NPC while you wait.',
                )}
              </small>
              <LinkCard
                {...props}
                demo
                profile={p}
                match={{
                  id: 'npc',
                  state: 'new',
                  common: p.interests.slice(0, 1),
                  hours: 'flex',
                  pace: 'mix',
                  compatible: true,
                  overlap: true,
                }}
              />
            </>
          ) : (
            result.matches.map((m) => <LinkCard {...props} key={m.id} profile={p} match={m} />)
          )}
          <div className="meet-row">
            {confirm ? (
              <>
                <small>
                  {t(
                    '撤下后，所有搭子联系和对话会一并删除。',
                    'Removing the card deletes all its matches and messages.',
                  )}
                </small>
                <button disabled={busy} onClick={() => void sync({ action: 'leave', id: p.id })}>
                  {t('确认撤下', 'Remove')}
                </button>
                <button onClick={() => ask(false)}>{t('取消', 'Cancel')}</button>
              </>
            ) : (
              <button className="meet-link" onClick={() => ask(true)}>
                {t('停止匹配并撤下我的卡', 'Stop matching & remove my card')}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
