import { DecorEditor } from './DecorEditor'
import { markShared } from '../residentCare'
import { isDiscoverable } from '../../../shared/places.mjs'
import { useState, useEffect, useRef } from 'react'
import type { Lang } from '../../../shared/street'
import { label, landscape, loadShelf, type Item } from '../trails/trailMap'
import { space } from '../bayIdentity'
import type { Rule } from '../../../shared/blueprint.mjs'
import { Visual, Listen, Awning, Drawing } from './WorldArt'
import { Schedule } from './WorldStudio'
import {
  formatSchedule,
  gameLabel,
  gameHint,
  when,
  copyRule,
  placeURL,
  materialFor,
  swapOnly,
  type World,
  type PlaceDetail,
  type Craft,
} from './worldClient'
import { Print } from '../trails/TrailWork'

export type Send = (message: Record<string, unknown>) => Promise<World | undefined>
export function Copy({ url, children }: { url: string; children: string }) {
  const [state, set] = useState('')
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            markShared()
            set('✓')
            setTimeout(() => set(''), 2000)
          } catch {
            set('select')
          }
        }}
      >
        {state === '✓' ? '✓ ' : ''}
        {children}
      </button>
      {state === 'select' && (
        <input aria-label="Copy" readOnly value={url} onFocus={(e) => e.target.select()} />
      )}
    </>
  )
}
function Admin({ p, lang, send, busy }: { p: PlaceDetail; lang: Lang; send: Send; busy: boolean }) {
  const zh = lang === 'zh'
  const [rule, set] = useState(p.rule)
  const [room, to] = useState(space)
  const ok = /^[a-zA-Z0-9_-]{1,48}$/.test(room)
  return (
    <details>
      <summary>
        {p.mine ? (zh ? '经营与复制玩法' : 'Manage or copy') : zh ? '把这个玩法带走' : 'Take this recipe'}
      </summary>
      <div className="lv-stack">
        {p.impact && (
          <div className="lv-stack">
            <strong>
              {p.impact.visitors} {zh ? '位其他创作者' : 'other creators'}
            </strong>
            {p.rule.game === 'relay' && (
              <p>
                {zh
                  ? '有 ' +
                    p.impact.continued +
                    ' 件原作被续写，其中 ' +
                    p.impact.returned +
                    ' 件的作者点开回信看了续作。'
                  : p.impact.returned +
                    ' of ' +
                    p.impact.continued +
                    ' continued works had a return visit from their original creator.'}
              </p>
            )}
          </div>
        )}
        {p.mine && (
          <>
            <p>
              {p.requests
                ? zh
                  ? '已有 ' + p.requests + ' 人希望再开一期。可改为每周开放。'
                  : p.requests + ' people want to return. Consider a weekly schedule.'
                : p.count
                  ? zh
                    ? '店里已经留下作品，收摊后仍能回来看。'
                    : 'Guests may revisit archived work.'
                  : zh
                    ? '先留一件自己的作品，给下一位做个示范吧。'
                    : 'Try starting with your own example.'}
            </p>
            {!p.archived && <DecorEditor key={p.id} {...{ p, lang, send, busy }} />}
            <Schedule rule={rule} change={set} lang={lang} />
            <div className="lv-line">
              <button
                disabled={busy}
                onClick={() =>
                  void send({
                    action: 'schedule',
                    id: p.id,
                    at: rule.at,
                    hours: rule.hours,
                    cycle: rule.cycle,
                  })
                }
              >
                {zh ? '保存营业时间' : 'Save schedule'}
              </button>
              <button
                disabled={busy}
                onClick={() => void send({ action: 'archive', id: p.id, archived: !p.archived })}
              >
                {p.archived ? (zh ? '重新挂招牌' : 'Reopen') : zh ? '收摊并保留历史' : 'Archive'}
              </button>
            </div>
          </>
        )}
        <small>
          {zh
            ? '只带店名、位置、玩法和时间。检查邀请里有没有不想带走的内容。'
            : 'Only copies the sign, invitation, location, rules and schedule. Check your invitation first.'}
        </small>
        <div className="lv-line">
          <label>
            {zh ? '目标镇址' : 'Destination'}{' '}
            <input maxLength={48} value={room} onChange={(e) => to(e.target.value)} />
          </label>
          {ok ? (
            <>
              <a
                className="lv-action"
                href={copyRule(p.rule, room, lang)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {zh ? '带过去改编' : 'Remix there'} ↗
              </a>
              <Copy url={copyRule(p.rule, room, lang)}>{zh ? '复制玩法链接' : 'Copy recipe link'}</Copy>
            </>
          ) : (
            <small>
              {zh ? '镇址请用字母、数字、短横线和下划线。' : 'Use letters, digits, dashes and underscores.'}
            </small>
          )}
        </div>
        <Copy url={JSON.stringify(p.rule)}>{zh ? '复制规则 JSON' : 'Copy JSON'}</Copy>
      </div>
    </details>
  )
}
function Round({ p, send, lang, busy }: { p: PlaceDetail; send: Send; lang: Lang; busy: boolean }) {
  const r = p.round!,
    zh = lang === 'zh'
  const [choices, choose] = useState<string[]>(r.choices || ['', '', ''])
  return (
    <section className="lv-sheet lv-stack">
      <strong>
        {r.answers ? (zh ? '揭晓了！' : 'Revealed!') : zh ? '猜猜是谁写的？' : 'Who wrote each note?'}
      </strong>
      {r.clues.map((s, i) => (
        <label key={i} className="lv-line">
          <span>{s}</span>
          {r.answers ? (
            <b>
              {r.answers[i]}{' '}
              {r.answers[i] === r.choices?.[i]
                ? '✓'
                : '· ' + (zh ? '你猜的是 ' : 'You guessed ') + r.choices?.[i]}
            </b>
          ) : (
            <select
              value={r.choices?.[i] || choices[i]}
              disabled={!!r.choices}
              onChange={(e) => choose(choices.map((v, n) => (n === i ? e.target.value : v)))}
            >
              <option value="">{zh ? '选化名' : 'Choose'}</option>
              {r.names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          )}
        </label>
      ))}
      {!r.choices && (
        <button
          className="primary"
          disabled={busy || choices.includes('') || new Set(choices).size !== 3}
          onClick={() => void send({ action: 'vote', id: p.id, round: r.id, choices })}
        >
          {zh ? '提交猜测' : 'Vote'}
        </button>
      )}
      <small>
        {r.voted}/3 ·{' '}
        {zh ? '每个化名选一次，投齐才揭晓。' : 'Use each name once. Answers appear after all votes.'}
      </small>
    </section>
  )
}
export function WorldPlace({
  p,
  lang,
  send,
  busy,
  back,
  leave,
  focus,
  goHome,
}: {
  p: PlaceDetail
  lang: Lang
  send: Send
  busy: boolean
  back: () => void
  leave: () => void
  focus: string
  goHome: (art: Craft) => void
}) {
  const zh = lang === 'zh',
    i = zh ? 0 : 1,
    rule = p.rule,
    privateTable = swapOnly(rule)
  const [caption, write] = useState(''),
    [alias, nick] = useState(''),
    [parent, attach] = useState<Craft>()
  const [piece, select] = useState(''),
    [works, shelf] = useState<Item[]>([])
  const [problem, notice] = useState('')
  const [exporting, working] = useState(false)
  const [limit, more] = useState(12)
  const blank = () => Array(rule.medium === 'pixel' ? 64 : 16).fill(0)
  const [cells, set] = useState<number[]>(blank)
  const editor = useRef<HTMLFormElement>(null)
  const canPut = p.open && !p.waiting && (!p.round || p.round.answers) && (!p.ticket || p.round?.answers)
  const visible = p.items.filter(
    (a) => a.id === focus || a.id === parent?.id || a.id === p.items.find((x) => x.id === focus)?.parent,
  )
  const listing = [...visible, ...p.items.filter((a) => !visible.includes(a))]
  useEffect(() => {
    if (rule.medium !== 'piece') return
    let alive = true
    void loadShelf()
      .then((s) => {
        if (alive) shelf([...s.mine, ...s.items, ...(s.extra || [])])
      })
      .catch(() => {
        if (alive) notice(zh ? '暂时读不到作品柜' : 'Cannot load works')
      })
    return () => {
      alive = false
    }
  }, [rule.medium, zh, p.id, p.count])
  function clear() {
    write('')
    nick('')
    attach(undefined)
    set(blank())
    select('')
  }
  async function put() {
    const state = await send({
      action: 'put',
      id: p.id,
      text: caption,
      alias,
      piece,
      parent: parent?.id,
      cells,
    })
    if (state) {
      clear()
      notice('')
    }
  }
  const meetDesk = () => {
    leave()
    window.dispatchEvent(new CustomEvent('town:trail', { detail: { site: 'board' } }))
  }
  const openWork = (id: string) => {
    leave()
    window.dispatchEvent(new CustomEvent('town:piece', { detail: id }))
  }
  async function publish(art: Craft) {
    const item = materialFor(art.medium, art.cells)
    if (!item || exporting || !art.mine || privateTable) return
    working(true)
    try {
      const saved = await loadShelf({
        action: 'post',
        ...item,
        title: art.text.slice(0, 36),
        text: art.text,
        author: '',
        data: { ...item.data, place: p.id, artifact: art.id },
      })
      if (saved.mine[0]) {
        window.dispatchEvent(new Event('town:trail-changed'))
        openWork(saved.mine[0].id)
      }
    } catch (e) {
      notice(String(e))
    } finally {
      working(false)
    }
  }
  const remove = (item: string) => {
    const ask = privateTable
      ? zh
        ? '退出将清除本轮所有人的交换或猜信记录，确定吗？'
        : 'Remove this whole exchange or round for all players?'
      : zh
        ? '从展台和小屋中撤下这件作品？已产生的独立续作会保留。'
        : 'Remove this work from shelves? Independent remixes remain.'
    if (confirm(ask)) void send({ action: 'remove', id: p.id, item })
  }
  const ownWorks = works.filter((w) => w.mine && isDiscoverable(w.kind))
  return (
    <div className="lv-stack">
      <div className="lv-line">
        <button onClick={back}>← {zh ? '镇民街' : 'Street'}</button>
        <Copy url={placeURL(p.id, lang)}>{zh ? '邀请朋友' : 'Invite'}</Copy>
        <button
          disabled={busy}
          aria-pressed={p.following}
          onClick={() => void send({ action: 'follow', id: p.id, on: !p.following })}
        >
          {p.following ? (zh ? '已常来' : 'Following') : zh ? '记为常去' : 'Follow'}
        </button>
        {!p.mine && (
          <button
            disabled={busy}
            aria-pressed={p.requested}
            onClick={() => void send({ action: 'again', id: p.id, on: !p.requested })}
          >
            {zh ? '下次还想玩' : 'Play again'} · {p.requests}
          </button>
        )}
      </div>
      <div className="lv-panorama" style={landscape(rule.site)}>
        <Awning theme={rule.theme} />
        <span>
          {label(rule.site, lang)} · {gameLabel[rule.game][i]} · {formatSchedule(p, lang)}
        </span>
        <strong>{rule.title}</strong>
        <p>{rule.prompt}</p>
      </div>
      {p.open && (
        <button
          type="button"
          className="primary"
          onClick={() => {
            leave()
            window.dispatchEvent(
              new CustomEvent('town:enter-shop', { detail: { site: p.rule.site, id: p.id } }),
            )
          }}
        >
          {zh ? '走进这家店' : 'Walk into this shop'}
        </button>
      )}
      <small>{gameHint[rule.game][i]}</small>
      {p.round && <Round key={p.round.id} {...{ p, lang, busy, send }} />}
      {(p.waiting || p.ticket) && (
        <div className="lv-line">
          {p.waiting && (
            <strong>
              {zh
                ? '已封好，等下一位旅人。稍后可以回来查看。'
                : 'Sealed. Come back after another visitor arrives.'}
            </strong>
          )}
          {p.ticket && (
            <button disabled={busy} onClick={() => remove(p.ticket!)}>
              {zh ? '退出本局' : 'Leave round'}
            </button>
          )}
        </div>
      )}
      {canPut && (
        <form
          className="lv-sheet lv-stack"
          ref={editor}
          onSubmit={(e) => {
            e.preventDefault()
            void put()
          }}
        >
          {parent && (
            <div className="lv-line">
              {zh ? '接着做' : 'Continue'} · {parent.text}
              <button type="button" onClick={clear}>
                {zh ? '另起一件' : 'Start fresh'}
              </button>
            </div>
          )}
          {rule.game === 'guess' && (
            <input
              maxLength={16}
              required
              aria-label="Alias"
              placeholder={zh ? '给自己取个临时化名' : 'A nickname for this round'}
              value={alias}
              onChange={(e) => nick(e.target.value)}
            />
          )}
          {rule.medium === 'piece' ? (
            <div className="lv-line">
              <select aria-label="Work" required value={piece} onChange={(e) => select(e.target.value)}>
                <option value="">{zh ? '选一件自己的公开作品' : 'Choose your work'}</option>
                {ownWorks.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  leave()
                  window.dispatchEvent(new CustomEvent('town:trail', { detail: 'beads' }))
                }}
              >
                {zh ? '去拼一件' : 'Make bead art'} →
              </button>
            </div>
          ) : (
            <>
              {['pixel', 'tune'].includes(rule.medium) && <Drawing lang={lang} cells={cells} change={set} />}
              <input
                aria-label={zh ? '留下的文字' : 'Your contribution'}
                value={caption}
                maxLength={rule.game === 'garden' ? 24 : 160}
                required
                onChange={(e) => write(e.target.value)}
                placeholder={
                  rule.game === 'garden'
                    ? zh
                      ? '给花起个名字'
                      : 'Name this flower'
                    : rule.medium === 'text'
                      ? zh
                        ? '写下你想留下的一句话'
                        : 'Write your note'
                      : zh
                        ? '为这件作品起名'
                        : 'Name this piece'
                }
              />
            </>
          )}
          <div className="lv-line">
            <button className="primary" disabled={busy}>
              {privateTable
                ? zh
                  ? '封好，等待配对'
                  : 'Seal it'
                : rule.game === 'garden'
                  ? zh
                    ? '种下'
                    : 'Plant'
                  : zh
                    ? '公开留下'
                    : 'Post publicly'}
            </button>
            <small>
              {privateTable
                ? zh
                  ? '仅参与者可读，请勿填写隐私信息。'
                  : 'Participants only. No personal information.'
                : zh
                  ? '在当前镇和活动投屏可见，不含个人资料。'
                  : 'Visible in this town and on its event screen.'}
            </small>
          </div>
        </form>
      )}
      {focus && !privateTable && !p.items.some((a) => a.id === focus) && (
        <p role="status">{zh ? '这件作品已经撤下或无法访问。' : 'This work is no longer available.'}</p>
      )}
      {problem && <p role="alert">{problem}</p>}
      <div className="lv-art-list">
        {listing.slice(0, limit).map((art) => {
          const trail = art.piece && works.find((w) => w.id === art.piece)
          const source = art.parent && p.items.find((a) => a.id === art.parent)
          const remix = p.open && rule.game === 'relay'
          const transferable = art.mine && !privateTable && ['pixel', 'tune'].includes(art.medium)
          return (
            <article key={art.id} className={'lv-sheet lv-stack' + (art.id === focus ? ' featured' : '')}>
              <div className="lv-line">
                <small>
                  {art.mine
                    ? zh
                      ? '我留下的'
                      : 'Mine'
                    : privateTable
                      ? zh
                        ? '换来的作品'
                        : 'Received'
                      : zh
                        ? '镇民作品'
                        : 'Neighbor'}{' '}
                  · {privateTable ? '' : when(art.created, lang)}
                </small>
                {source && <small>↳ {source.text.slice(0, 30)}</small>}
              </div>
              {trail ? (
                <div className="tr-shell">
                  <Print item={trail} />
                </div>
              ) : (
                <Visual art={art} />
              )}
              <b>{art.text}</b>
              {art.stage !== undefined && (
                <small>
                  {(zh ? ['种子', '发芽', '花苞', '开花'] : ['Seed', 'Sprout', 'Bud', 'Flower'])[art.stage]} ·{' '}
                  {art.watered} {zh ? '次浇水' : 'waterings'}
                </small>
              )}
              <div className="lv-line">
                {art.medium === 'tune' && art.cells && <Listen lang={lang} cells={art.cells} />}
                {art.piece && (
                  <button onClick={() => openWork(art.piece!)}>{zh ? '查看原作' : 'Open work'}</button>
                )}
                {remix && (
                  <button
                    className="primary"
                    onClick={() => {
                      attach(art)
                      set(art.cells || blank())
                      write('')
                      editor.current?.scrollIntoView({ block: 'nearest' })
                      editor.current?.querySelector('input')?.focus()
                    }}
                  >
                    {zh ? '接着做' : 'Continue'}
                  </button>
                )}
                {p.open && !art.mine && !privateTable && (
                  <>
                    {art.stage !== undefined && art.stage < 3 && (
                      <button
                        disabled={busy || art.didWater}
                        onClick={() => void send({ action: 'water', id: p.id, item: art.id })}
                      >
                        {art.didWater ? (zh ? '今日已浇' : 'Watered') : zh ? '帮忙浇水' : 'Water'}
                      </button>
                    )}
                    <button
                      disabled={busy || art.didSave}
                      onClick={() => void send({ action: 'save', id: p.id, item: art.id })}
                    >
                      {art.didSave ? (zh ? '已收藏' : 'Saved') : zh ? '收藏' : 'Collect'} · {art.saved}
                    </button>
                  </>
                )}
                {!privateTable && (
                  <button onClick={() => goHome(art)}>{zh ? '摆在家里' : 'Display at home'}</button>
                )}
                {art.mine && !privateTable && (p.open || art.spark === 'on') && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (!p.matching) {
                        meetDesk()
                        return
                      }
                      if (
                        !art.spark &&
                        !confirm(
                          zh
                            ? '让同类搭子卡的访客从这件作品向你点头？双方都同意后才互见化名、可以聊天。关闭入口不影响已有关系。'
                            : 'Allow compatible members to nod here? Only mutual nods reveal aliases and unlock chat. Removing this invitation leaves existing links intact.',
                        )
                      )
                        return
                      void send({ action: 'spark', id: p.id, item: art.id, on: art.spark !== 'on' })
                    }}
                  >
                    {art.spark
                      ? zh
                        ? '关闭搭子邀请'
                        : 'Close invitation'
                      : p.matching
                        ? zh
                          ? '邀请同好点头'
                          : 'Invite nods'
                        : zh
                          ? '去办搭子卡'
                          : 'Set up matching'}
                  </button>
                )}
                {!art.mine && art.spark && p.open && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (art.spark === 'new' || art.spark === 'received') {
                        if (
                          confirm(
                            zh
                              ? '向作者点头？如果对方也点头，你们会在布告栏互见化名并开启聊天。'
                              : 'Nod to the creator? If mutual, the board shows both aliases and unlocks chat.',
                          )
                        )
                          void send({ action: 'nod', id: p.id, item: art.id })
                      } else meetDesk()
                    }}
                  >
                    {art.spark === 'new'
                      ? zh
                        ? '向作者点头'
                        : 'Nod to creator'
                      : art.spark === 'received'
                        ? zh
                          ? '也点头'
                          : 'Nod back'
                        : art.spark === 'sent'
                          ? zh
                            ? '已点头 · 看搭子卡'
                            : 'Pending · Board'
                          : art.spark === 'linked'
                            ? zh
                              ? '去布告栏聊天'
                              : 'Chat on board'
                            : zh
                              ? '作者在找搭子'
                              : 'Set up matching'}
                  </button>
                )}
                {transferable && (
                  <button disabled={exporting} onClick={() => void publish(art)}>
                    {zh ? '公开复制到小镇接力' : 'Copy to public trail'}
                  </button>
                )}
                {(art.mine || (p.mine && !privateTable)) && (
                  <button disabled={busy} onClick={() => remove(art.id)}>
                    {zh ? '撤下' : 'Remove'}
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
      {limit < listing.length && (
        <button onClick={() => more(limit + 12)}>{zh ? '再往前翻' : 'Earlier works'}</button>
      )}
      <Admin {...{ p, lang, send, busy }} />
    </div>
  )
}
