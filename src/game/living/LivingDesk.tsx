import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import type { Lang } from '../../../shared/street'
import type { Rule } from '../../../shared/blueprint.mjs'
import { space } from '../bayIdentity'
import ModalDialog from '../../components/ModalDialog'
import { label, landscape } from '../trails/trailMap'
import { gameLabel, formatSchedule, getWorld, type Tab, type World, type Craft } from './worldClient'
import { Awning } from './WorldArt'
import { Studio } from './WorldStudio'
import { WorldPlace, type Send } from './WorldPlace'
import { Home, Post } from './WorldHome'
const Remote = lazy(() => import('../remote/Remote'))
const Harbor = lazy(() => import('../harbor/Harbor'))
const names = {
  street: ['镇民街', 'Street'],
  home: ['小屋', 'Home'],
  studio: ['开店', 'Create'],
  harbor: ['漂流港', 'Harbor'],
  remote: ['手柄', 'Phone'],
  post: ['回信', 'Mail'],
}
type Page = { tab: Tab; id?: string; focus?: string; rule?: Rule; art?: Craft; house?: string }
function Street({
  world,
  lang,
  go,
  close,
}: {
  world: World
  lang: Lang
  go: (page: Page) => void
  close: () => void
}) {
  const zh = lang === 'zh',
    i = zh ? 0 : 1
  const [search, edit] = useState(''),
    [mode, filter] = useState('all')
  const all = world.places
  const live = all.filter((p) => p.open)
  const shops = all
    .filter((p) =>
      mode === 'mine' ? p.mine : mode === 'regular' ? p.following : mode === 'open' ? p.open : !p.archived,
    )
    .filter((p) =>
      [p.rule.title, p.rule.prompt, label(p.rule.site, lang), gameLabel[p.rule.game][i]]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
    )
    .sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        Number(b.following) - Number(a.following) ||
        (a.next || Infinity) - (b.next || Infinity),
    )
  const wishes = all
    .filter((p) => p.mine && p.requests && !p.archived)
    .sort((a, b) => b.requests - a.requests)[0]
  const waiting = live.filter((p) => !p.mine && !p.count)[0]
  const query = '?' + new URLSearchParams({ space, lang })
  return (
    <div className="lv-stack">
      <div className="lv-panorama" style={landscape('hall')}>
        <span>
          {space} · {live.length} {zh ? '家营业中' : 'open'}
        </span>
        <strong>
          {live.length
            ? zh
              ? '今天，去哪家坐坐？'
              : 'Where to today?'
            : zh
              ? '给这条街开第一家店'
              : 'Open the street’s first shop'}
        </strong>
        <div className="lv-line">
          <button className="primary" onClick={() => go({ tab: 'studio' })}>
            ＋ {zh ? '开一家店' : 'Open a shop'}
          </button>
          <button
            onClick={() => {
              close()
              window.dispatchEvent(new CustomEvent('town:cup', { detail: 'cafe' }))
            }}
          >
            {zh ? '去喝咖啡' : 'Visit café'} →
          </button>
        </div>
      </div>
      {wishes ? (
        <button className="lv-mail" onClick={() => go({ tab: 'street', id: wishes.id })}>
          {zh
            ? wishes.requests + ' 人想再来「' + wishes.rule.title + '」，要不要多开一天？'
            : wishes.requests + ' visitors want to return to ' + wishes.rule.title}{' '}
          →
        </button>
      ) : (
        waiting && (
          <button className="lv-mail" onClick={() => go({ tab: 'street', id: waiting.id })}>
            {zh
              ? '来「' + waiting.rule.title + '」做第一位客人'
              : 'Be the first guest at ' + waiting.rule.title}{' '}
            →
          </button>
        )
      )}
      {all.length > 0 && (
        <div className="lv-line">
          <input
            type="search"
            placeholder={zh ? '搜店名、玩法或地点' : 'Search places'}
            aria-label="Search"
            value={search}
            onChange={(e) => edit(e.target.value)}
          />
          {['all', 'open', 'regular', 'mine'].map((m, j) => (
            <button key={m} aria-pressed={mode === m} onClick={() => filter(m)}>
              {(zh ? ['全部', '营业中', '常去', '我开的'] : ['All', 'Open', 'Following', 'My shops'])[j]}
            </button>
          ))}
        </div>
      )}
      {shops.length ? (
        <div className="lv-art-list">
          {shops.map((p) => (
            <button className="lv-card" key={p.id} onClick={() => go({ tab: 'street', id: p.id })}>
              <Awning theme={p.rule.theme} />
              <span>
                <small>
                  {label(p.rule.site, lang)} · {gameLabel[p.rule.game][i]} {p.mine ? '★' : ''}
                </small>
                <strong>{p.rule.title}</strong>
                <span>{p.rule.prompt}</span>
                <small>
                  {formatSchedule(p, lang)} · {p.count} {zh ? '件' : 'works'}
                </small>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p>
          {all.length
            ? zh
              ? '这里还没有匹配的店。'
              : 'No places match.'
            : zh
              ? '可以试试交换一句话、合画一张像素画，或发起一场周五猜信局。你离开后，街上的店仍按约定开门。'
              : 'Swap a note, draw together or host a Friday guessing game. Your place keeps its hours after you leave.'}
        </p>
      )}
      {world.houses.length > 0 && (
        <div className="lv-line">
          <b>{zh ? '亮灯的小屋' : 'Open homes'}</b>
          {world.houses.map((h) => (
            <button key={h.id} onClick={() => go({ tab: 'home', house: h.id })}>
              {h.title} →
            </button>
          ))}
        </div>
      )}
      <div className="lv-line">
        <a className="lv-action" target="_blank" rel="noopener noreferrer" href={'/screen' + query}>
          {zh ? '活动大屏' : 'Event screen'} ↗
        </a>
        <button
          onClick={() => window.open('/window' + query, '_blank', 'width=400,height=540,popup,noopener')}
        >
          {zh ? '桌面小窗' : 'Desk window'} ↗
        </button>
      </div>
    </div>
  )
}

export default function LivingDesk({ start, lang, close }: { start: Page; lang: Lang; close: () => void }) {
  const [page, set] = useState(start)
  const { tab, id = '', focus = '' } = page
  const zh = lang === 'zh',
    index = zh ? 0 : 1
  const [world, update] = useState<World>()
  const [issued, show] = useState<string>()
  const [error, fail] = useState('')
  const [busy, working] = useState(false)
  const serial = useRef(0),
    writing = useRef(false)
  const nav = useRef<HTMLElement>(null)
  const go = (next: Page) => {
    if (writing.current) return
    serial.current++
    fail('')
    show(undefined)
    set(next)
    nav.current?.parentElement?.scrollTo(0, 0)
  }
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (tab === 'harbor' || tab === 'remote') return
    const controller = new AbortController()
    let loading = false
    const read = async (initial = false) => {
      if (loading || writing.current || document.hidden) return
      loading = true
      const request = ++serial.current
      try {
        const result = await getWorld(id, undefined, controller.signal, focus)
        if (serial.current === request && !controller.signal.aborted) {
          update(result)
          if (initial) fail('')
        }
      } catch (e) {
        if (serial.current === request && !controller.signal.aborted && initial) fail((e as Error).message)
      } finally {
        loading = false
      }
    }
    const refresh = () => void read()
    void read(true)
    const timer = setInterval(refresh, id ? 9000 : 30000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [page, attempt, id, tab, focus])
  const send: Send = async (message) => {
    if (writing.current) return
    writing.current = true
    working(true)
    fail('')
    serial.current++
    try {
      const data = await getWorld(id, message, undefined, focus)
      if (message.action==='open'||message.action==='put')window.dispatchEvent(new Event('town:work-saved'))
      if (data.issued) show(data.issued)
      if (message.action === 'revoke') show(undefined)
      delete data.issued
      update(data)
      return data
    } catch (e) {
      fail((e as Error).message)
      nav.current?.parentElement?.scrollTo(0, 0)
    } finally {
      working(false)
      writing.current = false
    }
  }
  const visit = (id: string, focus = '') => go({ tab: 'street', id, focus })
  const common = { busy, lang, send, visit }
  const p = world?.detail
  const unread = world?.inbox.filter((n) => n.type === 'relay' && !n.seen).length
  return (
    <ModalDialog
      open
      title={p?.id === id ? p.rule.title : names[tab][index]}
      kicker={'POPTOWN  /  ' + space}
      wide
      onClose={close}
      accentHex="#ffce82"
    >
      <nav className="lv lv-tabs" ref={nav} aria-label={zh ? '镇民街导航' : 'Town navigation'}>
        {(Object.keys(names) as Tab[]).map((k) => (
          <button key={k} aria-pressed={tab === k} disabled={busy} onClick={() => go({ tab: k })}>
            {names[k][index]}
            {k === 'post' && (unread || world?.pass?.picked || world?.pass?.finding || world?.pass?.draft)
              ? ' ●'
              : ''}
          </button>
        ))}
      </nav>
      {error && (
        <div className="lv lv-line" role="alert">
          {error}
          <button onClick={() => retry((n) => n + 1)}>{zh ? '刷新' : 'Refresh'}</button>
        </div>
      )}
      <Suspense fallback={<p>…</p>}>
        {tab === 'remote' ? (
          <Remote {...{ lang, close }} />
        ) : tab === 'harbor' ? (
          <Harbor {...{ lang, close }} originWork={id} />
        ) : (
          <section className="lv">
            {tab === 'studio' ? (
              <Studio
                initial={page.rule}
                lang={lang}
                busy={busy}
                submit={async (rule) => {
                  const result = await send({ action: 'open', rule })
                  if (result?.detail) visit(result.detail.id)
                }}
              />
            ) : !world ? (
              !error && <p role="status">{zh ? '正在读小镇的来信…' : 'Checking the post…'}</p>
            ) : tab === 'home' ? (
              <Home {...common} world={world} add={page.art} house={page.house} />
            ) : tab === 'post' ? (
              <Post
                {...common}
                world={world}
                issued={issued}
                review={(rule) => go({ tab: 'studio', rule })}
              />
            ) : !id ? (
              <Street {...{ world, lang, go, close }} />
            ) : p?.id === id ? (
              <WorldPlace
                {...common}
                key={id}
                p={p}
                back={() => go({ tab: 'street' })}
                leave={close}
                focus={focus}
                goHome={(art) => go({ tab: 'home', art })}
              />
            ) : (
              <p role="status">
                {zh
                  ? '正在寻找店铺，若没有找到，请返回镇民街。'
                  : 'Looking for the shop. If unavailable, return to Street.'}
              </p>
            )}
          </section>
        )}
      </Suspense>
    </ModalDialog>
  )
}
