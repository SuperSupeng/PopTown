import { markShared } from '../residentCare'
import { meetingTime, planGrace } from '../boardPlans'
import { useState, useEffect, useMemo, useRef } from 'react'
import type { Lang } from '../../../shared/street'
import type { Destination } from '../../packs/districts'
import {
  label,
  stops,
  stations,
  sourceFor,
  type Piece,
  type Item,
  ancestors,
  isSite,
  trailLink,
} from './trailMap'
import { clayPet } from '../keepsakes'
import { useKeepsakes, CupLaunch } from '../TownKeepsakes'
import TrailDesk, { DeskPreview } from './TrailDesk'
import TrailMusic from './TrailMusic'
import TrailWellness from './TrailWellness'
import TrailArt, { ArtPreview } from './TrailArt'
import { readArt } from './trailArtwork'
import { CinderPrint } from './TrailCinder'
import TrailKitchen, { KitchenPrint } from './TrailKitchen'
import TrailToys, { ToyPrint } from './TrailToys'
import { MonsterPrint } from '../TownPlayground'
import { interval, scoreFor, sound, type Part } from './trailScore'
import MotionGame from '../motion/MotionGame'
import type { Bookmark } from './fieldStops'
import MotionBook, { lessons } from '../motion/MotionBook'
import { validCards } from '../motion/motionRound'
import { saveTrailCard } from './trailCard'
import { canShip } from '../harbor/harborClient'
import { worldLaunch } from '../living/worldClient'

async function printBeads(grid:string[]) {
  const path = '/cup/fabricate.js'
  const {beadPlan,saveObject}:typeof import('../../../public/cup/fabricate.js') = await import(/* @vite-ignore */path)
  saveObject(beadPlan(grid),'image/svg+xml','PopTown-12x12.svg')
}

type Actions = {
  lang: Lang
  collection: Item[]
  view: (item: Item) => void
  take: (item: Item, at: Destination) => void
  travel: (dest: Destination, source?: Item) => void
  close: () => void
  busy: boolean
  notify: (msg: string) => void
}
export type Draft = Piece & {
  from: Destination
  to: Destination
  kind: string
  author: string
  parentId: string | null
}
type EditProps = Actions & {
  site: Destination
  expedition?: boolean
  maker?: boolean
  bookmark?: Bookmark
  openBook?: (b: Bookmark) => void
  openLab?: (k: Destination) => void
  parent?: Item
  visited: Destination[]
  save: (draft: Draft, local: boolean) => void
}
type ReadProps = Actions & {
  item: Item
  starred: boolean
  remove: () => void
  star: () => void
  publish: (draft: Draft) => void
}
function Melody({ data }: { data: Record<string, unknown> }) {
  const [playing, play] = useState(false)
  const score = scoreFor('vinyl', data)
  useEffect(() => {
    if (!playing) return
    const audio = new AudioContext()
    const period = interval(score.bpm)
    for (const part of ['notes', 'beat', 'harmony'] as Part[])
      score[part].forEach((n, i) => sound(audio, score, part, n, audio.currentTime + (period * i) / 1000))
    const timer = setTimeout(() => play(false), period * 16 + 500)
    return () => {
      clearTimeout(timer)
      void audio.close()
    }
  }, [playing])
  return (
    <button className="tr-record" onClick={() => play(!playing)}>
      <span>
        {score.notes.map((v, i) => (
          <i key={i} style={{ height: 6 + Math.max(v, score.beat[i], score.harmony[i]) * 4 + 'px' }} />
        ))}
      </span>
      {playing ? '■ 停止' : '▶ 试听'} · {score.bpm} BPM
    </button>
  )
}
export function Print({ item }: { item: Item }) {
  const d = item.data
  if (item.kind === 'fieldtrip' || item.kind === 'almanac') {
    const theme = d.theme === 'nature' || d.theme === 'music' ? d.theme : 'tide'
    return (
      <div className="mg-stamps">
        {validCards(d.found).map((n) => (
          <b key={n} data-lit>
            ✦ {lessons[theme][n].label}
          </b>
        ))}
      </div>
    )
  }
  if (item.kind === 'cinder' || item.kind === 'fortune') return <CinderPrint data={d} />
  if (item.kind === 'monster') return <MonsterPrint pixels={d.pixels} />
  if (['photo', 'clay', 'beads'].includes(item.kind)) return <ArtPreview data={d} />
  if (['bookmark', 'desk'].includes(item.kind)) return <DeskPreview data={d} />
  if (['latte', 'bento', 'mat', 'blend'].includes(item.kind)) return <KitchenPrint data={d} />
  if (item.kind === 'melody') return <Melody data={d} />
  return <ToyPrint data={{ ...d, kind: item.kind }} />
}
export function TrailEditor(props: EditProps) {
  const { lang, parent, take, collection, visited, close, busy, save, expedition } = props
  const { site, bookmark: book } = props
  const topic =
    book?.theme ??
    (parent?.data.theme === 'music' || parent?.data.theme === 'nature' ? parent.data.theme : 'tide')
  const found = book?.found ?? validCards(parent?.data.found)
  const zh = lang === 'zh'
  const [piece, update] = useState<Piece>()
  const [author, sign] = useState(''),
    [title, rename] = useState<string>(),
    [text, annotate] = useState<string>()
  const [target, send] = useState<Destination>()
  const input = useMemo(() => sourceFor(parent), [parent])
  const common = { input, lang, onChange: update }
  const name = (k: Destination) => label(k, lang)
  const next: Destination[] = expedition
    ? site === 'gym'
      ? piece?.data.kind === 'beads'
        ? ['beads', 'photo', 'clay']
        : ['library', 'vinyl', 'stage']
      : ['gym', 'vinyl', 'pier']
    : stations[site].next
  const route = piece?.data.route
  const suggested = piece?.data.destination
  const to =
    target ??
    (site === 'gate' && Array.isArray(route) && isSite(route[0])
      ? route[0]
      : site === 'board' && isSite(suggested)
        ? suggested
        : next[0])
  const finalTitle = title ?? piece?.title.slice(0, 36) ?? ''
  const finalText = text ?? piece?.text.slice(0, 260) ?? ''
  const write = (local: boolean) => {
    if (!piece || busy || !finalTitle.trim()) return
    if (piece.data.kind === 'invite' && (meetingTime(piece.data) ?? 0) <= Date.now()) {
      props.notify('请选择有效的未来日期和时间。')
      return
    }
    save(
      {
        from: site,
        to,
        title: finalTitle.trim(),
        text: finalText.trim(),
        data: piece.data.kind === 'invite' ? { ...piece.data, destination: to } : piece.data,
        author: author.trim(),
        parentId: parent && (!parent.local || local) ? parent.id : null,
        kind: String(piece.data.kind || site),
      },
      local,
    )
  }
  const source = parent && (
    <div className="tr-source">
      <div className="tr-mini">
        <Print item={parent} />
      </div>
      <div>
        <small>接过{parent.local ? '自己私藏的' : (parent.author || '匿名旅人') + '的'}作品</small>
        <b>《{parent.title}》</b>
        <p>{parent.text}</p>
        {parent.local && <small>发布新作时，原私藏和原留言仍然保密。请确认新作中使用的图案和声音。</small>}
      </div>
    </div>
  )
  const clear = () => {
    update(undefined)
    send(undefined)
    rename(undefined)
    annotate(undefined)
  }
  return (
    <div className="tr-stack">
      {expedition && parent ? (
        <details className="tr-fold">
          <summary>接过《{parent.title}》 · 查看原作</summary>
          {source}
        </details>
      ) : (
        source
      )}
      {(site === 'clay' || site === 'coffee') && (
        <CupLaunch make={site === 'clay'} lang={lang} leave={close} />
      )}
      {expedition ? (
        site === 'gym' ? (
          <MotionGame
            maker={props.maker}
            lang={lang}
            theme={topic}
            onSave={update}
            onReset={clear}
            onBook={(theme, found) => props.openBook?.({ theme, found, page: found.at(-1) })}
          />
        ) : (
          <>
            <strong>溪畔图书馆 · 知识册</strong>
            <MotionBook
              lang={lang}
              initialPage={book?.page}
              visit={props.openLab}
              onReset={clear}
              theme={topic}
              found={found}
              onSave={update}
            />
          </>
        )
      ) : site === 'vinyl' || site === 'stage' || site === 'camp' ? (
        <TrailMusic site={site} {...common} />
      ) : site === 'zen' || site === 'yoga' || site === 'gym' ? (
        <TrailWellness site={site} {...common} />
      ) : site === 'clay' || site === 'beads' || site === 'photo' ? (
        <TrailArt site={site} {...common} />
      ) : site === 'office' || site === 'library' ? (
        <TrailDesk site={site} {...common} />
      ) : site === 'coffee' || site === 'diner' || site === 'picnic' || site === 'tea' ? (
        <TrailKitchen site={site} {...common} />
      ) : (
        <TrailToys site={site} {...{ take, collection, visited }} {...common} />
      )}
      {piece && (
        <div className="tr-post">
          {expedition && piece.data.kind === 'beads' && (
            <div className="tr-source">
              <div className="tr-mini">
                <ArtPreview data={piece.data} />
              </div>
              <small>先私藏或公开，打开作品点「变成跟宠」，也可以带去拼豆小屋给机翼换色。</small>
            </div>
          )}
          <div className="tr-row">
            <strong>{zh ? '留给下一站' : 'For the next stop'}</strong>
            <input
              className="tr-field grow"
              aria-label="作品名"
              maxLength={36}
              value={finalTitle}
              onChange={(e) => rename(e.target.value)}
            />
            <input
              className="tr-field"
              aria-label="署名"
              maxLength={20}
              value={author}
              placeholder={zh ? '署名，可匿名' : 'Optional signature'}
              onChange={(e) => sign(e.target.value)}
            />
          </div>
          <textarea
            rows={2}
            className="tr-field"
            aria-label="作品留言"
            maxLength={260}
            value={finalText}
            onChange={(e) => annotate(e.target.value)}
          />
          <div className="tr-row">
            <span>{zh ? '下一站' : 'Next'} →</span>
            {next.map((k) => (
              <button className="tr-btn" key={k} aria-pressed={to === k} onClick={() => send(k)}>
                {name(k)}
              </button>
            ))}
            <select
              className="tr-field"
              aria-label="选择其他地点"
              value={next.includes(to) ? '' : to}
              onChange={(e) => {
                if (isSite(e.target.value)) send(e.target.value)
              }}
            >
              <option value="" disabled>
                {zh ? '更多地点' : 'More places'}
              </option>
              {stops
                .filter((k) => !next.includes(k))
                .map((k) => (
                  <option value={k} key={k}>
                    {name(k)}
                  </option>
                ))}
            </select>
          </div>
          <small>
            {zh
              ? '私藏只存在当前浏览器。公开后，同一房间的旅人能看到作品和留言，并能接着创作。'
              : 'Private copies stay on this browser. Shared pieces and notes can be remixed by visitors here.'}
          </small>
          <div className="tr-row">
            <button className="tr-btn" disabled={busy || !finalTitle.trim()} onClick={() => write(true)}>
              {zh ? '放进口袋 · 私藏' : 'Keep privately'}
            </button>
            <button className="tr-btn go" disabled={busy || !finalTitle.trim()} onClick={() => write(false)}>
              {zh ? '公开送往' : 'Send publicly to'} {name(to)} →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
export function TrailReader({
  item,
  lang,
  collection,
  busy,
  travel,
  view,
  take,
  notify,
  remove,
  star,
  starred,
  publish,
}: ReadProps) {
  const preview = useRef<HTMLDivElement>(null)
  const keep = useKeepsakes()
  const [opened, open] = useState(false),
    [deleting, confirm] = useState(false),
    [manual, show] = useState('')
  const sealed = item.kind === 'capsule' && !opened
  const meeting = item.kind === 'invite' ? meetingTime(item.data) : undefined
  const expired = !meeting || meeting + planGrace <= Date.now()
  const history = ancestors(item, collection)
  const following = collection.filter((c) => c.parentId === item.id)
  const rsvp = following.find((i) => i.mine && i.kind === 'rsvp')
  const art = readArt(item.data)
  const route = item.data.route,
    curated = item.data.exhibit
  const name = (k: Destination) => label(k, lang)
  const copy = async () => {
    const link = trailLink(item.to, item.id)
    try {
      await navigator.clipboard.writeText(link)
      markShared()
      notify('作品链接已复制')
    } catch {
      show(link)
    }
  }
  const pet =
    art?.kind === 'beads'
      ? { title: item.title, grid: art.grid }
      : art?.kind === 'clay'
        ? clayPet({ ...art, title: item.title })
        : null
  const followingMe =
    !!pet && keep?.pet?.title === item.title && keep.pet.grid.every((cell, i) => cell === pet.grid[i])
  function adopt() {
    if (!pet || !keep) return
    keep.adopt(
      followingMe
        ? null
        : {
            ...pet,
            ...(!item.local ? { maker: item.author, id: item.id } : {}),
          },
    )
    notify(followingMe ? '跟宠已回到口袋。' : '回到街上，' + item.title + ' 会跟着你。')
  }
  return (
    <div className="tr-stack">
      <div className="tr-letter">
        <div ref={preview} className="tr-print">
          <Print item={item} />
        </div>
        <section>
          <small>
            {name(item.from)} → {name(item.to)}　{item.local ? '私藏' : item.author || '匿名旅人'} ·{' '}
            {new Date(item.createdAt).toLocaleDateString()}
          </small>
          <h2>{item.title}</h2>
          {sealed ? (
            <button className="tr-btn go" onClick={() => open(true)}>
              转动旋钮 · 打开扭蛋
            </button>
          ) : (
            <p>{item.text}</p>
          )}
          {item.kind === 'invite' && !item.local && (
            <div className="tr-row">
              {meeting && (
                <small>
                  本地时间 ·{' '}
                  {new Date(meeting).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  · {name(item.to)}
                </small>
              )}
              <small>
                {expired
                  ? '招募已结束'
                  : item.mine || rsvp
                    ? '已加入手记，到时会在镇内提醒你出发。'
                    : '报名后加入手记，到时会在镇内提醒你出发。'}
              </small>
              {!expired && !item.mine && !rsvp && (
                <button
                  className="tr-btn gold"
                  disabled={busy}
                  onClick={() =>
                    publish({
                      from: 'board',
                      to: item.to,
                      title: '一起去' + name(item.to),
                      text: '算我一个，见面聊。',
                      kind: 'rsvp',
                      parentId: item.id,
                      author: '',
                      data: { kind: 'rsvp' },
                    })
                  }
                >
                  匿名公开报名
                </button>
              )}
              {rsvp && (
                <button className="tr-btn" onClick={() => view(rsvp)}>
                  查看报名 · 可撤回
                </button>
              )}
              <small>已有 {following.filter((i) => i.kind === 'rsvp').length} 位旅人报名</small>
            </div>
          )}
          {item.kind === 'ticket' && Array.isArray(route) && (
            <div className="tr-row">
              {route
                .filter(isSite)
                .slice(0, 3)
                .map((k, i) => (
                  <button className="tr-btn" key={i} onClick={() => travel(k)}>
                    {i + 1} · {name(k)}
                  </button>
                ))}
            </div>
          )}
          {item.kind === 'show' &&
            Array.isArray(curated) &&
            collection
              .filter((i) => !i.local && curated.includes(i.id))
              .slice(0, 3)
              .map((i) => (
                <button className="tr-btn" key={i.id} onClick={() => view(i)}>
                  看展品 · {i.title}
                </button>
              ))}
          {!sealed && (
            <div className="tr-row">
              <button className="tr-btn go" onClick={() => take(item, item.to)}>
                {name(item.to)} · 接着做 →
              </button>
              <button className="tr-btn" onClick={() => take(item, item.from)}>
                改编同款
              </button>
              {pet && keep?.enabled && (
                <>
                  <button className="tr-btn" aria-pressed={followingMe} onClick={adopt}>
                    {followingMe ? '已带上 · 放回口袋' : '变成跟宠'}
                  </button>
                  <small>同一房间的旅人能看到跟宠造型，私藏的文字仍只留在这里。</small>
                </>
              )}
            </div>
          )}
        </section>
      </div>
      <div className="tr-row">
        <button className="tr-btn" onClick={() => travel(item.to, item)}>
          带作品走到{name(item.to)}
        </button>
        {canShip(item) && (
          <button className="tr-btn" onClick={() => worldLaunch('harbor',item.id)}>
            {lang === 'zh' ? '带去漂流港' : 'Take to harbor'} →
          </button>
        )}
        {art?.kind === 'beads' && (
          <button className="tr-btn" onClick={() => void printBeads(art.grid).catch(() => notify('暂时无法绘制图纸。'))}>
            {lang === 'zh' ? '拼豆图纸与用色表' : 'Beading pattern'} ↓
          </button>
        )}
        {!item.local && (
          <>
            <button disabled={busy} className="tr-btn" aria-pressed={starred} onClick={star}>
              {starred ? '★ 已收藏' : '☆ 收藏'} · {item.stars}
            </button>
            <button className="tr-btn" onClick={copy}>
              复制链接
            </button>
            {!sealed && (
              <button
                className="tr-btn"
                onClick={() =>
                  void saveTrailCard(item, history, lang, preview.current).catch(() =>
                    notify('图鉴暂时没画好，请再试一次。'),
                  )
                }
              >
                下载图鉴 ↓
              </button>
            )}
          </>
        )}
        {item.local && (
          <button
            className="tr-btn"
            disabled={busy}
            onClick={() => {
              if (item.kind === 'invite' && (meeting ?? 0) <= Date.now()) {
                notify('招募时间已过，请点「改编同款」调整时间。')
                return
              }
              const { title, text, author, from, to, kind, data, parentId } = item
              publish({
                title,
                text,
                author,
                from,
                to,
                kind,
                data,
                parentId: collection.find((i) => i.id === parentId && !i.local)?.id ?? null,
              })
            }}
          >
            公开一份到{name(item.to)}
          </button>
        )}
        {item.mine && (
          <button disabled={busy} className="tr-btn" onClick={() => (deleting ? remove() : confirm(true))}>
            {deleting ? '确认移除？' : item.local ? '移出私藏' : '撤下作品'}
          </button>
        )}
      </div>
      {manual && (
        <input
          readOnly
          aria-label="复制作品链接"
          className="tr-field"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      {deleting && <small>会移除这件作品，其他人已经做好的改编会保留。</small>}
      {history.length > 0 && (
        <>
          <b>它从哪里来</b>
          <div className="tr-row">
            {history.map((p) => (
              <button key={p.id} className="tr-btn" onClick={() => view(p)}>
                {p.author || '旅人'} · {p.title} →
              </button>
            ))}
          </div>
        </>
      )}
      {following.length > 0 && (
        <>
          <b>后来发生了什么</b>
          {following.map((p) => (
            <button className="tr-btn" key={p.id} onClick={() => view(p)}>
              {p.author || '旅人'} 在 {name(p.from)} 做了《{p.title}》 →
            </button>
          ))}
        </>
      )}
    </div>
  )
}
