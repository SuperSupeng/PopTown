import { markShared } from '../residentCare'
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { space } from '../bayIdentity'
import { label, landscape, loadShelf } from '../trails/trailMap'
import { Print } from '../trails/TrailWork'
import {
  boatLink,
  localLink,
  colors,
  currents,
  exchange,
  importWork,
  island,
  ownWorks,
  validPort,
  type Boat,
  type Current,
  type Shelf,
  type Tide,
  type Work,
} from './harborClient'
import HarborIslands from './HarborIslands'
import HarborPassport from './HarborPassport'
import './harbor.css'

type Tab = 'dock' | 'send' | 'log' | 'islands' | 'passport'
const tabs: Record<Tab, [string, string]> = {
  dock: ['靠岸', 'Arrivals'],
  send: ['出海', 'Send'],
  log: ['航海簿', 'Voyages'],
  islands: ['分镇', 'Islands'],
  passport: ['护照', 'Passport'],
}
const options = Object.keys(currents) as Current[]
const textKinds = ['idea', 'plan', 'bottle']
function Stamp({ work }: { work: Work }) {
  return (
    <div className="tr-print hb-print">
      <Print item={{ ...work, author: '', createdAt: 0, parentId: null, stars: 0, mine: false }} />
    </div>
  )
}
function suggested(w: Work): Current {
  if (w.kind === 'melody') return 'sound'
  if (w.kind === 'monster' || w.kind === 'bottle') return 'relay'
  if (w.kind === 'idea' || w.kind === 'plan') return 'build'
  return 'craft'
}

export default function Harbor({
  lang,
  close,
  originWork,
}: {
  lang: Lang
  close: () => void
  originWork?: string
}) {
  const zh = lang === 'zh'
  const t = (zhText: string, enText: string) => (zh ? zhText : enText)
  const [params] = useState(() => new URLSearchParams(location.search))
  const link = params.get('harbor') || ''
  const home = island(params)
  const [tab, setTab] = useState<Tab>(originWork ? 'send' : link === 'passport' ? 'passport' : 'dock')
  const [focus, setFocus] = useState(/^[a-f0-9-]{36}$/.test(link) ? link : '')
  const [filter, setFilter] = useState<Current | 'all'>('all')
  const [tide, setTide] = useState<Tide>()
  const [shelf, setShelf] = useState<Shelf>()
  const [catalog, setCatalog] = useState<Work[]>()
  const [imported, preview] = useState<Work>()
  const [selected, setSelected] = useState(originWork || '')
  const [port, setPort] = useState('')
  const [current, setCurrent] = useState<Current>('craft')
  const [remix, setRemix] = useState(false)
  const [shareText, setText] = useState(false)
  const [pending, setPending] = useState('')
  const [message, tell] = useState('')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [version, bump] = useState(0)
  const lock = useRef(false)
  const refresh = () => bump((v) => v + 1)
  const selectedWork = catalog?.find((w) => w.id === selected)
  const browse = (before?: number) =>
    exchange<Tide>({ action: 'browse', space, current: filter, focus: focus || undefined, before })
  useEffect(() => {
    let active = true
    setFailed(false)
    setLoading(true)
    const load = async () => {
      if (tab === 'islands'||tab==='passport') return
      const [log, arrivals, works] = await Promise.all([
        exchange<Shelf>(),
        tab === 'dock' ? browse() : undefined,
        tab === 'send' ? ownWorks() : undefined,
      ])
      if (!active) return
      setShelf(log)
      setTide(arrivals)
      if (works) {
        const available = works.filter((w) => !log.mine.some((b) => b.source === w.id))
        setCatalog(available)
        const preselected = available.find((w) => w.id === originWork)
        if (preselected && selected === originWork) setCurrent(suggested(preselected))
        if (!available.some((w) => w.id === selected)) setSelected('')
      }
    }
    void load()
      .catch(() => {
        if (active) setFailed(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [version, tab, filter, focus])
  const go = (next: Tab, id = '') => {
    setPending('')
    tell('')
    setFocus(id)
    setTab(next)
    if (id) setFilter('all')
  }
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    tell('')
    try {
      await fn()
      setPending('')
    } catch (e) {
      tell(
        zh && e instanceof Error
          ? e.message
          : t('请稍后重试。', 'Action unavailable. Refresh the harbor and retry.'),
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const saveFile = (id: string) =>
    run(async () => {
      const packet = await exchange({ action: 'export', id })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(packet)], { type: 'application/json' }))
      link.download = 'PopTown-drift.json'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      tell(
        t(
          '仅含已公开的标题、材料和授权正文。站外副本无法远程撤回。',
          'Export contains the published work only. External copies cannot be recalled.',
        ),
      )
    })
  const ship = () =>
    run(async () => {
      if (!selectedWork) return
      await exchange({ action: 'ship', id: selectedWork.id, space, current, port, remix, shareText })
      setSelected('')
      setRemix(false)
      setText(false)
      go('log')
      tell(
        remix
          ? t(
              '已出海。有人带回作品后，这里会留下港口印章。',
              'Underway. A stamp arrives when another traveler brings this home.',
            )
          : t('已出海。这件作品只供欣赏。', 'Underway. This work is view only.'),
      )
    })
  const land = (boat: Boat) =>
    run(async () => {
      const local = await importWork(boat.id, boat.local ? '' : port)
      setTide(
        (prev) => prev && { ...prev, items: prev.items.map((w) => (w.id === boat.id ? { ...w, local } : w)) },
      )
      tell(
        t(
          '已带回本镇。打开作品，选择下一站继续创作。',
          'Landed. Open your local copy and pick a stop to continue.',
        ),
      )
    })
  const copy = async (id: string) => {
    const link = location.origin + boatLink(lang, id)
    try {
      await navigator.clipboard.writeText(link)
      markShared()
      tell(t('已复制漂流链接，未附房间号。', 'Drift link copied without a room ID.'))
    } catch {
      tell(link)
    }
  }
  const name = (k: Current) => currents[k][zh ? 0 : 1]
  const date = (ts: number) =>
    new Date(ts).toLocaleDateString(zh ? 'zh-CN' : 'en', { timeZone: 'UTC', month: 'short', day: 'numeric' })
  const anon = t('无名港', 'Unnamed port')
  const portField = (
    <label>
      {t('公开港名 · 留空匿名', 'Public port name · optional')}
      <input
        className="hb-field"
        maxLength={18}
        placeholder={anon}
        value={port}
        onChange={(e) => setPort(e.target.value)}
      />
      {!validPort(port) && (
        <small>{t('请使用文字、数字、空格或 · _ -', 'Use letters, digits, spaces or · _ -')}</small>
      )}
    </label>
  )
  const newWork = (
    <div className="hb-row">
      {(['pier', 'vinyl', 'beads'] as const).map((site) => (
        <button
          key={site}
          className="hb-button"
          onClick={() => {
            close()
            window.dispatchEvent(new CustomEvent('town:trail', { detail: site }))
          }}
        >
          {label(site, lang)} ↗
        </button>
      ))}
    </div>
  )
  const item = (boat: Boat) => {
    const owned = boat.mine
    const status = boat.hidden
      ? t('已暂停展示', 'Hidden')
      : boat.remix
        ? t('可接力', 'Open to remix')
        : t('只欣赏', 'View only')
    const showActions = pending === boat.id
    const reporting = pending === 'report' + boat.id
    return (
      <article key={boat.id} className="hb-paper hb-boat">
        <Stamp work={boat} />
        <div className="hb-stack">
          <small>
            {name(boat.current)} · {date(boat.created)} · {status}
          </small>
          <h3>{boat.title}</h3>
          {boat.text && <p>{boat.text}</p>}
          <small>
            {label(boat.from, lang)} → {label(boat.to, lang)}
          </small>
          <div className="hb-route">
            {boat.parent && (
              <button className="hb-link" onClick={() => go('dock', boat.parent)}>
                {t('上一程', 'Previous leg')} ↗
              </button>
            )}
            <span>⚑ {boat.port || anon}</span>
            {boat.journey.slice(0, 3).map((leg, i) => (
              <span key={i}>
                → {leg.port || anon} · {date(leg.landed)}{' '}
                {leg.sequel && (
                  <button className="hb-link" onClick={() => go('dock', leg.sequel)}>
                    {t('看接力', 'Remix')} ↗
                  </button>
                )}
              </span>
            ))}
            {boat.journey.length > 3 && (
              <details>
                <summary>{t('更多印章', 'More stamps')}</summary>
                {boat.journey.slice(3).map((leg, i) => (
                  <p key={i}>
                    {leg.port || anon} · {date(leg.landed)}{' '}
                    {leg.sequel && (
                      <button className="hb-link" onClick={() => go('dock', leg.sequel)}>
                        {t('看接力', 'Remix')} ↗
                      </button>
                    )}
                  </p>
                ))}
              </details>
            )}
          </div>
          {owned && !boat.journey.length && boat.remix && (
            <small>{t('尚未收到回执。', 'No landings yet.')}</small>
          )}
          {showActions ? (
            <div className="hb-stack hb-confirm">
              {owned ? (
                <p>
                  {t(
                    '从漂流池撤回这件作品和它的航海记录？已经带到其他分镇的副本会保留。',
                    'Withdraw this work and its voyage log? Existing copies in other rooms remain.',
                  )}
                </p>
              ) : boat.local ? (
                <p>
                  {t(
                    '如果副本已删除，会重新公开到本镇。原港名和印章保留。',
                    'If deleted, the copy will be published again here. Your original port and stamp are kept.',
                  )}
                </p>
              ) : (
                <>
                  <p>
                    {t(
                      '在本镇的公开作品柜保存副本，向作者和其他访客展示到港日期及可选港名。不会公布房间号。',
                      'Save a public copy in this town. The date and optional port name will appear in the public log. The room ID stays private.',
                    )}
                  </p>
                  {portField}
                </>
              )}
              <div className="hb-row">
                <button
                  className="hb-button hb-primary"
                  disabled={busy || (!owned && !boat.local && !validPort(port))}
                  onClick={() =>
                    owned
                      ? run(async () => {
                          await exchange({ action: 'withdraw', id: boat.id })
                          go('log')
                          refresh()
                          tell(t('已撤回。', 'Withdrawn.'))
                        })
                      : land(boat)
                  }
                >
                  {owned ? t('确认撤回', 'Confirm withdrawal') : t('保存并盖章', 'Save & stamp')}
                </button>
                <button className="hb-button" disabled={busy} onClick={() => setPending('')}>
                  {t('取消', 'Cancel')}
                </button>
              </div>
            </div>
          ) : reporting ? (
            <div className="hb-row">
              <button
                className="hb-button"
                onClick={() =>
                  run(async () => {
                    await exchange({ action: 'report', id: boat.id })
                    setTide((prev) => prev && { ...prev, items: prev.items.filter((w) => w.id !== boat.id) })
                    tell(t('已举报并为你隐藏。', 'Reported and hidden for you.'))
                  })
                }
                disabled={busy}
              >
                {t('确认举报并隐藏', 'Report and hide')}
              </button>
              <button className="hb-link" onClick={() => setPending('')}>
                {t('取消', 'Cancel')}
              </button>
            </div>
          ) : (
            <div className="hb-row">
              {owned && boat.remix && !boat.hidden && (
                <button className="hb-button" disabled={busy} onClick={() => void saveFile(boat.id)}>
                  {t('导出跨站作品包', 'Export for another host')}
                </button>
              )}
              {owned ? (
                <button className="hb-button" onClick={() => setPending(boat.id)}>
                  {t('撤回', 'Withdraw')}
                </button>
              ) : boat.local ? (
                <>
                  <a className="hb-button hb-primary" href={localLink(lang, boat.local, boat.to)}>
                    {t('打开本镇副本', 'Open local copy')} ↗
                  </a>
                  <button className="hb-link" onClick={() => setPending(boat.id)}>
                    {t('找回已移除的副本', 'Restore deleted copy')}
                  </button>
                </>
              ) : boat.sameRoom ? (
                <button className="hb-button" onClick={() => go('islands')}>
                  {t('来自本镇 · 去别处', 'From here · travel')}
                </button>
              ) : (
                boat.remix && (
                  <button className="hb-button hb-primary" onClick={() => setPending(boat.id)}>
                    {t('带回本镇', 'Bring home')}
                  </button>
                )
              )}
              {!boat.hidden && (
                <button className="hb-link" onClick={() => copy(boat.id)}>
                  {t('复制链接', 'Copy link')}
                </button>
              )}
              {!owned && (
                <button className="hb-link" onClick={() => setPending('report' + boat.id)}>
                  {t('举报', 'Report')}
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    )
  }
  return (
    <section className="hb-harbor" aria-label={t('漂流港', 'Harbor')}>
      <header className="hb-head" style={{ ...landscape('pier'), borderColor: colors[home?.hue ?? 0] }}>
        <div>
          <strong>
            {home?.name || space} · {t('漂流港', 'Harbor')}
          </strong>
          <small>
            {t(
              '只有作品上船。对岸接住它，才有回执。',
              'Only the work travels. A real landing brings a stamp.',
            )}
          </small>
        </div>
        {tab !== 'islands' && (
          <button
            className="hb-button"
            disabled={loading || busy}
            onClick={() => {
              tell('')
              refresh()
            }}
          >
            {t('刷新', 'Refresh')}
          </button>
        )}
      </header>
      <nav className="hb-row" aria-label={t('港口服务', 'Harbor services')}>
        {(Object.keys(tabs) as Tab[]).map((k) => (
          <button
            key={k}
            className="hb-button"
            aria-pressed={k === tab}
            disabled={busy}
            onClick={() => go(k)}
          >
            {tabs[k][zh ? 0 : 1]}
            {k === 'log' && !!shelf?.mine.length ? ' · ' + shelf.mine.length : ''}
          </button>
        ))}
      </nav>
      {message && (
        <p className="hb-status" role="status">
          {message}
        </p>
      )}
      {failed && (
        <div className="hb-status" role="alert">
          {t('暂时连不上港口，请刷新重试。', 'Unable to reach the harbor. Refresh to retry.')}
        </div>
      )}
      {loading && tab !== 'islands' && <small role="status">{t('正在查收…', 'Checking the tide…')}</small>}
      {tab === 'islands' && (
        <>
          <HarborIslands lang={lang} />
          <details className="hb-paper">
            <summary>{t('从另一个站点带回作品', 'Bring a work from another PopTown host')}</summary>
            <div className="hb-stack">
              <small>
                {t(
                  '只使用对方在航海簿里授权导出的 JSON。预览会交给本站校验，确认后公开一份独立副本，不会记入原站的航海簿。',
                  'Use an authorized JSON export. Preview sends it here for validation. Confirm to post an independent public copy without a voyage stamp.',
                )}
              </small>
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  preview(undefined)
                  if (file)
                    void run(async () => {
                      if (file.size > 20000) throw Error('作品包过大。')
                      const packet = JSON.parse(await file.text())
                      if (packet?.protocol !== 'poptown/1') throw Error('不是有效的漂流作品包。')
                      const { draft } = await exchange<{ draft: Omit<Work, 'id'> }>({
                        action: 'preview',
                        packet,
                      })
                      preview({ ...draft, id: 'preview' })
                    })
                }}
              />
              {imported && (
                <>
                  <Stamp work={imported} />
                  <b>{imported.title}</b>
                  <p>{imported.text}</p>
                  <div className="hb-row">
                    <button
                      className="hb-button hb-primary"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const { title, text, kind, from, to, data } = imported
                          const shelf = await loadShelf({
                            action: 'post',
                            title,
                            text,
                            kind,
                            from,
                            to,
                            data,
                            author: '',
                          })
                          preview(undefined)
                          window.dispatchEvent(new Event('town:trail-changed'))
                          close()
                          if (shelf.mine[0])
                            window.dispatchEvent(new CustomEvent('town:piece', { detail: shelf.mine[0].id }))
                        })
                      }
                    >
                      {t('确认公开到本镇', 'Post to this town')}
                    </button>
                    <button className="hb-button" disabled={busy} onClick={() => preview(undefined)}>
                      {t('取消', 'Cancel')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </details>
        </>
      )}
      {tab === 'passport' && <HarborPassport lang={lang} initial="issue" />}
      {tab === 'dock' && (
        <>
          <div className="hb-row hb-filter">
            {focus ? (
              <button className="hb-link" onClick={() => go('dock')}>
                ← {t('回到洋流', 'Back to currents')}
              </button>
            ) : (
              (['all', ...options] as const).map((k) => (
                <button
                  key={k}
                  className="hb-link"
                  disabled={busy}
                  aria-pressed={filter === k}
                  onClick={() => {
                    setFilter(k)
                    setPending('')
                  }}
                >
                  {k === 'all' ? t('全部', 'All') : '#' + name(k)}
                </button>
              ))
            )}
          </div>
          {!loading && !failed && tide && (
            <>
              {!tide.items.length && (
                <div className="hb-paper">
                  <h3>
                    {focus
                      ? t('这条船已离港', 'This ship has left')
                      : t('潮水还没带来新作品', 'The tide is quiet')}
                  </h3>
                  <p>
                    {t(
                      '这里展示其他分镇旅人主动送出的作品。你也可以先寄出第一件。',
                      'Only works deliberately sent by people in other towns arrive here. Send the first one from yours.',
                    )}
                  </p>
                  <div className="hb-row">
                    <button className="hb-button hb-primary" onClick={() => go('send')}>
                      {t('挑一件出海', 'Choose a work')}
                    </button>
                  </div>
                  {newWork}
                </div>
              )}
              {tide.items.map(item)}
              {tide.before && (
                <button
                  className="hb-button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const more = await browse(tide.before!)
                      setTide({ items: [...tide.items, ...more.items], before: more.before })
                    })
                  }
                >
                  {t('更早的船', 'Earlier boats')}
                </button>
              )}
            </>
          )}
        </>
      )}
      {tab === 'log' && shelf && !loading && !failed && (
        <>
          {shelf.mine.length ? (
            shelf.mine.map(item)
          ) : (
            <div className="hb-paper">
              <h3>{t('还没有出海的作品', 'No voyages yet')}</h3>
              <p>{t('船靠岸后，这里会收到真实的印章。', 'Your first landing stamp will appear here.')}</p>
              <button className="hb-button" onClick={() => go('send')}>
                {t('送一件出海', 'Send a work')}
              </button>
            </div>
          )}
        </>
      )}
      {tab === 'send' && catalog && !loading && !failed && (
        <div className="hb-paper">
          <h3>{t('只寄出你挑中的作品', 'Choose one work to send')}</h3>
          <p>
            {t(
              '可选本镇自己公开的手作、旋律、漂流瓶、点子和上架杯子。原作留在本镇，杯子会变成工位上的杯印。',
              'Choose your own public crafts, tunes, bottles, ideas or listed cups. Originals stay here. Cups travel as desk stamps.',
            )}
          </p>
          {catalog.length ? (
            <select
              className="hb-field"
              aria-label={t('选择作品', 'Select work')}
              value={selected}
              onChange={(e) => {
                const w = catalog.find((w) => w.id === e.target.value)
                setSelected(e.target.value)
                setText(false)
                setRemix(false)
                if (w) setCurrent(suggested(w))
              }}
            >
              <option value="">{t('挑选一件…', 'Choose one…')}</option>
              {catalog.map((w) => (
                <option value={w.id} key={w.id}>
                  {label(w.from, lang)} · {w.title}
                </option>
              ))}
            </select>
          ) : (
            <>
              <small>
                {t(
                  '还没有可出海的作品。先去创作，再选择公开。',
                  'No eligible works yet. Make and publish one to get started.',
                )}
              </small>
              {newWork}
            </>
          )}
          {selectedWork && (
            <>
              <div className="hb-boat">
                <Stamp key={selectedWork.id} work={selectedWork} />
                <div className="hb-stack">
                  <strong>{selectedWork.title}</strong>
                  {portField}
                  <label>
                    {t('主题洋流', 'Current')}
                    <select
                      value={current}
                      className="hb-field"
                      onChange={(e) => setCurrent(e.target.value as Current)}
                    >
                      {options.map((k) => (
                        <option key={k} value={k}>
                          #{name(k)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              {textKinds.includes(selectedWork.kind) && selectedWork.text && (
                <label className="hb-check">
                  <input type="checkbox" checked={shareText} onChange={(e) => setText(e.target.checked)} />
                  {t('同时公开正文', 'Include the public text')} · {selectedWork.text}
                </label>
              )}
              <label className="hb-check">
                <input type="checkbox" checked={remix} onChange={(e) => setRemix(e.target.checked)} />
                {t(
                  '允许别人带回分镇、公开副本和改编。撤回不会删除已有副本。',
                  'Allow public copies and remixes in other towns. Withdrawal leaves existing copies intact.',
                )}
              </label>
              <p>
                {t(
                  '各镇和公开浏览工具都能看到标题。作品材料和港名会公开，不含房间号、署名、私信或杯底故事。请勿在标题或正文中留下隐私。',
                  'All towns and public browsing tools can see the title. Art materials and port names are public. Room IDs, signatures, letters and cup stories stay behind. Keep sensitive details out of titles and text.',
                )}
              </p>
              <button className="hb-button hb-primary" disabled={busy || !validPort(port)} onClick={ship}>
                {remix
                  ? t('公开出海 · 允许接力', 'Send · allow remixes')
                  : t('公开出海 · 只供欣赏', 'Send · view only')}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
