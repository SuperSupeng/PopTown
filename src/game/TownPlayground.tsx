import { commandFetch } from '../lib/commandFetch'
import { traveler } from './traveler'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from '../../shared/street'
import { space } from './bayIdentity'
import './townPlayground.css'

type Relay = {
  id: string | null
  turn: number
  seam: string
  contributed: boolean
  last: { id: string; pixels: string[]; bots: number; published: boolean } | null
}
type Tavern = {
  id: string
  end: number
  canJoin: boolean
  canReset: boolean
  me: number | null
  vote: number | null
  published: boolean
  seats: { mask: number; role?: 'visitor' | 'npc' | 'agent' }[]
  messages: { mask: number; body: string }[]
}
type State = { now: number; relay: Relay; tavern: Tavern | null }
type Send = (action: Record<string, unknown>) => Promise<boolean>
type Props = { site: string; lang: Lang }
type PanelProps = Props & { busy: boolean; send: Send; state: State }

const paper = '#ffedce'
const palette = [paper, '#3d2939', '#ee7863', '#f4ba47', '#6cae82', '#4d9abe', '#b283c8']
const blank = () => Array<string>(8).fill('000000000000')
const samples = [
  [
    '010000000010',
    '011000000110',
    '012111111210',
    '012222222210',
    '012112211210',
    '012223322210',
    '001222222100',
    '000111111000',
  ],
  [
    '000111111000',
    '001555555100',
    '015556655510',
    '155566665551',
    '155556655551',
    '010155551010',
    '000155551000',
    '000110011000',
  ],
  [
    '000110011000',
    '000440044000',
    '000330033000',
    '000440044000',
    '001110011100',
    '012210012210',
    '122210012221',
    '111110011111',
  ],
]
function Print({ pixels }: { pixels: string[] }) {
  return (
    <svg className="pg-print" aria-hidden viewBox={'0 0 12 ' + pixels.length} shapeRendering="crispEdges">
      {pixels.flatMap((row, y) =>
        Array.from(row, (c, x) =>
          c === '0' ? null : <rect key={y * 12 + x} x={x} y={y} width="1" height="1" fill={palette[Number(c)]} />,
        ),
      )}
    </svg>
  )
}

export function MonsterPrint({ pixels }: { pixels: unknown }) {
  if (
    !Array.isArray(pixels) ||
    pixels.length !== 24 ||
    !pixels.every((row) => typeof row === 'string' && /^[0-6]{12}$/.test(row))
  )
    return null
  return (
    <div className="pg-monster" role="img" aria-label="盲接力怪兽 · Relay monster">
      <Print pixels={pixels} />
    </div>
  )
}

function Invite({ site, lang, table }: Props & { table: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const url = new URL('/town', window.location.origin)
  url.search = new URLSearchParams({ space, trail: site, play: '1', table, lang }).toString()
  const zh = lang === 'zh'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url.toString())
      setState('copied')
    } catch {
      setState('manual')
    }
  }
  useEffect(() => {
    if (state !== 'copied') return
    const timer = window.setTimeout(() => setState('idle'), 2400)
    return () => window.clearTimeout(timer)
  }, [state])
  return state === 'manual' ? (
    <input
      readOnly
      onFocus={(event) => event.currentTarget.select()}
      value={url.toString()}
      aria-label={zh ? '同桌链接' : 'Table link'}
    />
  ) : (
    <button type="button" className="pg-invite" onClick={copy}>
      {state === 'copied'
        ? zh
          ? '同桌链接已复制'
          : 'Link copied'
        : zh
          ? '复制同桌链接 ↗'
          : 'Copy table link ↗'}
    </button>
  )
}

function Painter({ state, send, lang, busy }: PanelProps) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const { turn, id, seam } = state.relay
  const [rows, update] = useState(blank)
  const [history, remember] = useState<string[][]>([])
  const [ink, select] = useState(1)
  const active = useRef<number | undefined>(undefined)
  const cellNames =
    lang === 'zh'
      ? ['橡皮', '墨黑', '珊瑚', '向日葵', '绿松', '海水', '丁香']
      : ['Erase', 'Ink', 'Coral', 'Sun', 'Fern', 'Sea', 'Lilac']
  function save() {
    remember((h) => [...h.slice(-23), rows])
  }
  function paint(event: React.PointerEvent<HTMLDivElement>) {
    if (active.current !== event.pointerId || busy) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor(((event.clientX - rect.left) * 12) / rect.width)
    const y = Math.floor(((event.clientY - rect.top) * 8) / rect.height)
    if (x < 0 || x > 11 || y < 0 || y > 7) return
    update((before) => {
      if (before[y][x] === String(ink)) return before
      const result = before.slice()
      result[y] = result[y].slice(0, x) + ink + result[y].slice(x + 1)
      return result
    })
  }
  return (
    <div className="pg-painter">
      <div>
        <div className="pg-sheet">
          {seam && (
            <div className="pg-seam">
              <Print pixels={[seam]} />
            </div>
          )}
          <div
            className="pg-grid"
            role="img"
            aria-label={t('点按或拖动绘制', 'Tap or drag to draw')}
            onPointerDown={(event) => {
              if (busy || event.button !== 0 || active.current != null) return
              event.currentTarget.setPointerCapture(event.pointerId)
              active.current = event.pointerId
              save()
              paint(event)
            }}
            onPointerMove={paint}
            onLostPointerCapture={() => (active.current = undefined)}
          >
            <Print pixels={rows} />
          </div>
        </div>
        <div className="pg-palette">
          {palette.map((c, i) => (
            <button
              key={c}
              style={{ backgroundColor: c }}
              title={cellNames[i]}
              aria-label={cellNames[i]}
              aria-pressed={ink === i}
              onClick={() => select(i)}
            >
              {i === 0 ? '×' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="pg-tools">
        <b>
          {turn === 0
            ? t('先捏一颗脑袋', 'Start with a head')
            : turn === 1
              ? t('接上腰和手臂', 'Add a body and arms')
              : t('给它一双脚', 'Give it feet')}
        </b>
        <p>
          {seam
            ? t(
                '灰线以上是上一棒最后一行。对准它，画出你想的下一段。',
                'Only the seam above the line is visible. Match your piece to it.',
              )
            : t(
                '点按或拖动上色。脖子画到最底下，下一位才知道从哪儿接。',
                'Tap or drag to paint. Draw the neck up to the bottom edge for the next player.',
              )}
        </p>
        <div className="pg-actions">
          <button
            disabled={busy}
            onClick={() => {
              save()
              update(samples[turn])
            }}
          >
            {t('试用样板', 'Template')}
          </button>
          <button
            disabled={!history.length || busy}
            onClick={() => {
              update(history.at(-1)!)
              remember((h) => h.slice(0, -1))
            }}
          >
            {t('撤销', 'Undo')}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              save()
              update(blank())
            }}
          >
            {t('清空', 'Clear')}
          </button>
        </div>
        <button
          className="pg-primary"
          disabled={busy || !rows.some((r) => /[1-6]/.test(r))}
          onClick={() => void send({ action: 'draw', id, turn, pixels: rows })}
        >
          {turn === 2 ? t('合体揭晓！', 'Reveal!') : t('封好，交给下一位 →', 'Seal & pass →')}
        </button>
        <small>
          {t(
            '每人一段。交棒后，同桌都可把成品送上舞台。',
            'One piece per player. Anyone at the table may exhibit the result on stage.',
          )}
        </small>
      </div>
    </div>
  )
}

function Studio(props: PanelProps) {
  const { state, lang, site, busy, send } = props
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const { last, id, turn, contributed } = state.relay
  const [dismissed, hide] = useState<string>()
  const titles = lang === 'zh' ? ['头', '身体', '腿'] : ['Head', 'Body', 'Legs']
  return (
    <>
      <div className="pg-intro">
        <div className="pg-steps">
          {titles.map((part, i) => (
            <b key={part} data-active={turn === i} data-done={turn > i}>
              {turn > i ? '✓' : i + 1} {part}
            </b>
          ))}
        </div>
        {id && (turn > 0 || !last || last.id === dismissed) && (
          <Invite key={id} site={site} lang={lang} table={id} />
        )}
      </div>
      {last && dismissed !== last.id && !contributed ? (
        <div className="pg-reveal">
          <MonsterPrint pixels={last.pixels} />
          <div className="pg-tools">
            <b>
              {t('出炉了！盲拼怪兽', 'Fresh from the kiln!')} #{last.id.slice(0, 4)}
            </b>
            <p>
              {last.bots
                ? t(
                    '同行旅人 ' + (3 - last.bots) + ' 位，小镇 NPC 帮画了 ' + last.bots + ' 段。',
                    3 - last.bots + ' visitors · ' + last.bots + ' segments by NPCs.',
                  )
                : t('三位旅人隔着一条线，画出了同一只怪兽。', 'Three people, one tiny seam and one monster.')}
            </p>
            <button
              className="pg-primary"
              disabled={busy || last.published}
              onClick={() => void send({ action: 'show', site, id: last.id })}
            >
              {last.published ? t('已送上舞台 ✓', 'On stage ✓') : t('送上舞台展出 →', 'Exhibit on stage →')}
            </button>
            <button onClick={() => hide(last.id)}>
              {turn ? t('参加下一桌', 'Join next table') : t('再来一只', 'Make another')}
            </button>
          </div>
        </div>
      ) : contributed ? (
        <div className="pg-wait">
          <div className="pg-envelope" aria-hidden>
            ✦
          </div>
          <div className="pg-tools">
            <b>
              {t('已封好，等人来画', 'Sealed! Next up · ')}
              {titles[turn]}
            </b>
            <p>
              {t(
                '把同桌链接发给朋友。也可以先去逛逛，这里会保存你的进度。',
                'Copy the table link for a friend. You can come back later to this table.',
              )}
            </p>
            <button
              className="pg-primary"
              disabled={busy}
              onClick={() => void send({ action: 'help', id, turn })}
            >
              {t('请小镇 NPC 画', 'Ask an NPC to draw · ')}
              {titles[turn]}
            </button>
          </div>
        </div>
      ) : (
        <Painter {...props} key={String(id) + turn} />
      )}
    </>
  )
}

const masks = ['#ed8b62', '#88c595', '#efb449', '#dc8ad6', '#78bae6', '#f1728e', '#a695dd', '#93d5cd']
function Mask({ id }: { id: number }) {
  return (
    <svg aria-hidden viewBox="0 0 20 18" className="pg-mask" shapeRendering="crispEdges">
      <path fill="#251a2a" d="M0 1H4V3H16V1H20V12H18V15H15V17H5V15H2V12H0Z" />
      <path fill={masks[id]} d="M1 2H3V4H17V2H19V11H17V14H14V16H6V14H3V11H1Z" />
      <path fill="#ffefbf" d="M3 5H17V7H3Z M6 12H14V14H6Z M8 14H12V16H8Z" />
      <path
        fill="#251a2a"
        d={
          id % 2 === 0
            ? 'M4 8H8V11H6V10H4Z M12 8H16V10H14V11H12Z'
            : 'M4 9H5V8H8V10H6V11H4Z M12 8H15V9H16V11H14V10H12Z'
        }
      />
      {id % 3 === 0 && <path fill="#ffda7f" d="M8 1H12V5H8Z" />}
      <path fill="#732f43" d="M9 12H11V13H9Z" />
    </svg>
  )
}
function TavernPanel({ state, lang, site, busy, send }: PanelProps) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const table = state.tavern
  const joined = table?.me != null
  const voted = table?.vote != null
  const [draft, type] = useState('')
  const [candidate, pick] = useState<number>()
  const log = useRef<HTMLDivElement>(null)
  const remaining = Math.max(0, Math.ceil(((table?.end ?? 0) - state.now) / 1000))
  const names =
    lang === 'zh'
      ? ['余烬', '苔藓', '麦芽', '晚樱', '潮汐', '玫瑰', '星轨', '薄荷']
      : ['Ember', 'Moss', 'Malt', 'Petal', 'Tide', 'Rose', 'Comet', 'Mint']
  const role = { npc: 'NPC', agent: 'Agent', visitor: t('访客', 'Visitor') }
  const result = table?.seats.find((s) => s.mask === table.vote)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [table?.messages.length])
  const join = () => void send({ action: 'join', id: table?.id, restart: table?.canReset, lang })
  return (
    <>
      <div className="pg-intro">
        <b>
          {joined
            ? t('篝火旁 · ', 'Fireside · ') + names[table.me!]
            : t('匿名围炉 · 3 分钟', 'Masked fireside · 3 min')}
        </b>
        {joined && !voted && (
          <b>
            {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
          </b>
        )}
        {table && table.end > state.now && !table.canReset && (
          <Invite key={table.id} site={site} lang={lang} table={table.id} />
        )}
      </div>
      {!joined ? (
        <div className="pg-welcome">
          <div className="pg-masks" aria-hidden>
            {masks.slice(0, 4).map((_, i) => (
              <Mask key={i} id={i} />
            ))}
          </div>
          <b>{t('谁躲在面具后？', 'Who’s behind the mask?')}</b>
          <p>
            {t(
              '最多 4 位访客与 4 位 Agent 围炉接话。空的 Agent 座由脚本 NPC 补位。和同桌聊几句，投票猜出一位 Agent 或 NPC。',
              'Chat with up to four visitors and four agents. Scripted NPCs fill empty agent seats. Guess one agent or NPC.',
            )}
          </p>
          <small>
            {t(
              '只有同桌能看见发言。请别透露私人信息。',
              'Only players can read the chat. Keep personal details private.',
            )}
          </small>
          <button
            className="pg-primary"
            disabled={busy || (!!table && !(table.canJoin || table.canReset))}
            onClick={join}
          >
            {!table || table.canReset
              ? t('戴上面具，开一桌', 'Start a table')
              : table.canJoin
                ? t('加入这一桌', 'Take a seat')
                : t('等待下一轮', 'Waiting for next round')}
          </button>
        </div>
      ) : (
        <>
          <div className="pg-chat" role="log" ref={log}>
            <small>{t('木柴噼啪，谁来讲第一个故事？', 'The fire crackles. Who has a story?')}</small>
            {table.messages.map((m, i) => (
              <div key={i} className={m.mask === table.me ? 'mine' : ''}>
                <b style={{ color: masks[m.mask] }}>{names[m.mask]}</b>
                <span>{m.body}</span>
              </div>
            ))}
          </div>
          {!voted && remaining > 0 && (
            <form
              className="pg-talk"
              onSubmit={(event) => {
                event.preventDefault()
                if (!busy && draft.trim())
                  void send({ action: 'talk', id: table.id, text: draft }).then((ok) => {
                    if (ok) type('')
                  })
              }}
            >
              <input
                value={draft}
                maxLength={96}
                disabled={busy}
                placeholder={t('接一句，或问点什么…', 'Ask a question…')}
                aria-label={t('围炉发言', 'Message')}
                onChange={(event) => type(event.target.value)}
              />
              <button disabled={busy || !draft.trim()}>{t('发言', 'Send')}</button>
            </form>
          )}
          <b>
            {voted
              ? result?.role === 'visitor'
                ? t('猜错啦，这是一位访客。', 'That was a visitor!')
                : t('猜中了！', 'You found one!')
              : t('谁是 Agent 或 NPC？', 'Which seat is an agent or NPC?')}
          </b>
          <div className="pg-seats">
            {table.seats.map((s) => (
              <button
                key={s.mask}
                aria-pressed={(table.vote ?? candidate) === s.mask}
                disabled={busy || voted || s.mask === table.me}
                onClick={() => pick(s.mask)}
              >
                <Mask id={s.mask} />
                <span>{names[s.mask]}</span>
                {s.mask === table.me ? (
                  <small>{t('自己', 'You')}</small>
                ) : (
                  s.role && <small>{role[s.role]}</small>
                )}
              </button>
            ))}
          </div>
          {!voted ? (
            <div className="pg-actions">
              <small>
                {t('投票后会揭晓身份，本轮不能再发言。', 'Voting reveals the roles and ends your chat.')}
              </small>
              <button
                className="pg-primary"
                disabled={busy || candidate === undefined}
                onClick={() => void send({ action: 'vote', mask: candidate, id: table.id })}
              >
                {t('投票揭晓', 'Vote & reveal')}
              </button>
            </div>
          ) : (
            <div className="pg-actions">
              <button
                className="pg-primary"
                disabled={busy || table.published}
                onClick={() => void send({ action: 'share', id: table.id })}
              >
                {table.published
                  ? t('已上告示板 ✓', 'On the noticeboard ✓')
                  : t('仅把竞猜结果贴到告示板', 'Post only my result')}
              </button>
              <button disabled={busy || !table.canReset} onClick={join}>
                {table.canReset ? t('再来一桌', 'Play again') : t('等待同桌投票', 'Waiting for votes')}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}

export default function TownPlayground(props: Props) {
  const { site, lang } = props
  const game = site === 'camp' ? 'tavern' : 'relay'
  const [state, set] = useState<State>()
  const [invited, setInvited] = useState(() => {
    const query = new URLSearchParams(location.search)
    return query.get('trail') === site && query.has('table') ? query.get('table')! : null
  })
  const current = state?.[game]
  const expired =
    invited !== null &&
    state &&
    (current?.id !== invited ||
      (game === 'tavern' &&
        state.tavern &&
        state.tavern.me === null &&
        (state.tavern.end <= state.now || state.tavern.canReset)))
  const leaveInvitation = () => {
    const url = new URL(location.href)
    url.searchParams.delete('table')
    history.replaceState(history.state, '', url)
    setInvited(null)
  }
  const [error, warn] = useState('')
  const [busy, setBusy] = useState(false)
  const writing = useRef(false)
  const reading = useRef(false)
  const epoch = useRef(0)
  const sync = useCallback(
    async (action?: Record<string, unknown>) => {
      if (!space || writing.current || (!action && reading.current)) return false
      const generation = ++epoch.current
      if (action) {
        writing.current = true
        setBusy(true)
      } else reading.current = true
      try {
        const token = traveler()
        const response = await commandFetch('/play-api?space=' + space, {
          method: action ? 'POST' : 'GET',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: action ? JSON.stringify({ game, ...action }) : undefined,
        })
        const result = await response.json()
        if (generation !== epoch.current) return false
        if (!response.ok) {
          warn(result.error)
          return false
        }
        if (action?.action === 'vote' || action?.action === 'draw') {
          window.dispatchEvent(new CustomEvent('town:completed', { detail: game === 'relay' ? 'games' : 'camp' }))
        }
        if (action?.action === 'join' && action.restart && invited !== null) leaveInvitation()
        set(result)
        warn('')
        if (action?.action === 'share' || action?.action === 'show')
          window.dispatchEvent(new Event('town:trail-changed'))
        return true
      } catch {
        if (generation === epoch.current)
          warn(lang === 'zh' ? '暂时没连上同桌，稍后再试。' : 'Can’t reach the table. Try again.')
        return false
      } finally {
        if (action) {
          writing.current = false
          setBusy(false)
        } else reading.current = false
      }
    },
    [game, lang, invited],
  )
  useEffect(() => {
    void sync()
    const timer = setInterval(
      () => {
        if (!document.hidden) void sync()
      },
      game === 'tavern' ? 1000 : 3000,
    )
    return () => {
      epoch.current++
      clearInterval(timer)
    }
  }, [sync, game])
  const panel = state && { ...props, state, busy, send: sync }
  return (
    <div
      className="town-play"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') event.stopPropagation()
      }}
    >
      {error && <div role="alert">{error}</div>}
      {expired ? (
        <div className="pg-welcome">
          {game === 'relay' && state?.relay.last?.id === invited && (
            <MonsterPrint pixels={state.relay.last.pixels} />
          )}
          <b>{lang === 'zh' ? '这张邀请的那一局已经结束了' : 'The round on your invitation has ended'}</b>
          <p>
            {lang === 'zh' ? '留在这里，或看看现在的桌子。' : 'You can stay here or visit the current table.'}
          </p>
          <button className="pg-primary" onClick={leaveInvitation}>
            {lang === 'zh' ? '看看现在的桌子 →' : 'View the current table →'}
          </button>
        </div>
      ) : panel ? (
        game === 'tavern' ? (
          <TavernPanel key={state?.tavern?.id} {...panel} />
        ) : (
          <Studio {...panel} />
        )
      ) : (
        !error && (lang === 'zh' ? '正在找座位…' : 'Finding a seat…')
      )}
    </div>
  )
}
