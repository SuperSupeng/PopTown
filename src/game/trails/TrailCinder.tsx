import { useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import type { Destination } from '../../packs/districts'
import { type Item, loadShelf, label } from './trailMap'
import './trailBenches.css'
import './trailCinder.css'

type Props = { lang: Lang; collection: Item[]; view: (item: Item) => void }
const names = [
  ['雨云', 'Rain cloud'],
  ['煤团', 'Cinder'],
  ['墨点', 'Ink drop'],
  ['灰尾', 'Ash tail'],
]
const ribbons = ['#68c7b4', '#f48572', '#e8b851', '#bba1e0']
const fortunes = [
  ['晚一点也没关系，月亮会给你留灯。', 'The moon will leave a light on for you.'],
  ['今天的小幸运，藏在第一口热饮里。', 'Your first warm sip holds a little luck.'],
  ['只做完一小件事，也值得庆祝。', 'Even a small finish deserves a celebration.'],
  ['给自己留一张靠窗的空椅子吧。', 'Keep a window seat for yourself.'],
  ['把手掌摊开，接住一阵海风。', 'Open your palm and catch the sea breeze.'],
  ['今天的句号，可以留到明天再写。', 'Tomorrow can finish this sentence.'],
  ['累了就歇一歇，花也有合上花瓣的时候。', 'Rest when you need to. Even flowers fold their petals.'],
  ['小镇邮差替你捎来一声，辛苦啦。', 'The town courier says you worked hard today.'],
]
const destinations: Destination[] = ['coffee', 'zen', 'camp', 'vinyl', 'beads', 'library', 'fountain']
const random = (n: number) => Math.floor(Math.random() * n)
const token = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 4 ? n : 0)

// There is deliberately no text parameter. Cinder colors are random and do
// not encode the original words, their length or any other private input.
export function makeCinder(lang: Lang, shade: number) {
  const mood = token(shade)
  const zh = lang === 'zh'
  return {
    action: 'post',
    author: '',
    from: 'fountain',
    to: 'fountain',
    kind: 'cinder',
    title: zh ? names[mood][0] + '小煤球' : names[mood][1] + ' puff',
    text: zh
      ? '原文已经散去。去许愿喷泉，戳出一张安慰签吧。'
      : 'The original words are gone. Pop a puff at the fountain.',
    data: { kind: 'cinder', mood },
  }
}
type Fortune = { mood: number; index: number; parentId?: string }
export function makeFortune(lang: Lang, card: Fortune, to: Destination) {
  const zh = lang === 'zh',
    mood = token(card.mood)
  const notes = Array.from({ length: 16 }, (_, i) =>
    i % 4 === 3 ? 0 : [1, 2, 3, 5, 6, 8][(i + card.index + mood) % 6],
  )
  return {
    action: 'post',
    from: 'fountain',
    to,
    author: '',
    parentId: card.parentId ?? null,
    kind: 'fortune',
    title: zh ? '喷泉安慰签' : 'A fountain wish',
    text: fortunes[card.index][zh ? 0 : 1],
    data: { kind: 'fortune', mood, index: card.index, notes, bpm: 84 },
  }
}

export function cinderShelf(collection: Item[]) {
  const replied = new Set(collection.filter((i) => i.kind === 'fortune' && i.mine && !i.local).map((i) => i.parentId))
  const puffs = collection.filter((i) => !i.local && i.kind === 'cinder')
  return { ready: puffs.filter((p) => !p.mine && !replied.has(p.id)), mine: puffs.filter((p) => p.mine) }
}

export function CinderPrint({ data }: { data: Record<string, unknown> }) {
  const mood = token(data.mood),
    ink = ribbons[mood]
  const paper = data.kind === 'fortune'
  return (
    <svg
      className="cinder-print"
      viewBox="0 0 48 46"
      width="96"
      height="92"
      shapeRendering="crispEdges"
      role="img"
      aria-label={paper ? '安慰签 · A wish' : '小煤球 · Cinder'}
    >
      {paper ? (
        <g transform="rotate(-9 24 23)">
          <path fill="#633640" d="M10 2h28v42H10z" />
          <path fill="#fff2c7" d="M12 4h24v38H12z" />
          <path fill={ink} d="M14 6h20v3H14zM14 37h20v3H14z" />
          <path fill="#bd5a53" d="M18 14h4v2h4v-2h4v2h2v5h-2v2h-2v2h-2v2h-4v-2h-2v-2h-2v-2h-2v-5h2z" />
          <path fill="#976442" d="M17 30h14v1H17zM20 33h8v1h-8z" />
        </g>
      ) : (
        <>
          <path
            fill="#201b30"
            d="M12 12h4V8h5V5h3v3h9v5h5v6h4v4h-2v5h3v4h-6v5h-5v3h-5v-2h-9v3h-4v-4H9v-4H5v-5h3v-5H5v-4h5v-5h2z"
          />
          <path fill="#383249" d="M13 15h5v-4h11v3h5v5h3v8h-3v6H14v-4h-3V18h2z" />
          <path fill="#645677" d="M14 16h4v-3h6v3h-5v2h-5z" />
          <path fill="#fff3cc" d="M15 21h6v7h-6zM27 21h6v7h-6z" />
          <path fill="#311f34" d="M17 23h3v4h-3zM28 23h3v4h-3z" />
          <path fill={ink} d="M12 28h5v2h-5zM31 28h5v2h-5zM31 4h3v3h3v3h-3v3h-3v-3h-3V7h3z" />
          <path
            fill="#ead7cf"
            d={['M21 32v-2h6v2z', 'M21 30h2v2h-2zM25 30h2v2h-2z', 'M22 30h4v4h-4z', 'M21 31h6v1h-6z'][mood]}
          />
        </>
      )}
    </svg>
  )
}

export default function TrailCinder({ lang, collection, view }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const field = useRef<HTMLTextAreaElement>(null)
  const posting = useRef(false)
  const [written, enable] = useState(false)
  const [mood, roll] = useState<number>()
  const [card, unfold] = useState<Fortune>()
  const [to, choose] = useState<Destination>('coffee')
  const [message, say] = useState('')
  const [sent, hold] = useState<Item>()
  const [busy, wait] = useState(false)
  const [page, more] = useState(6)
  const { ready, mine } = cinderShelf(collection)
  const clean = () => {
    enable(false)
    if (field.current) field.current.value = ''
  }
  function crumple() {
    if (!field.current?.value.trim()) return
    clean()
    roll(random(4))
    say('')
    hold(undefined)
  }
  function pop(value: number, id?: string) {
    unfold({ mood: value, index: random(fortunes.length), parentId: id })
    if (!id) roll(undefined)
    say('')
    hold(undefined)
  }
  async function send(action: ReturnType<typeof makeCinder> | ReturnType<typeof makeFortune>) {
    if (posting.current) return
    posting.current = true
    wait(true)
    say('')
    try {
      // The normal UI checks both the current shelf and a fresh identity-
      // scoped copy, including replies sent in another tab.
      if ('parentId' in action && action.parentId) {
        const shelf = await loadShelf(undefined, action.parentId)
        const all = [...shelf.mine, ...shelf.items, ...(shelf.extra ?? [])]
        if (!cinderShelf(all).ready.some((i) => i.id === action.parentId)) {
          window.dispatchEvent(new Event('town:trail-changed'))
          unfold(undefined)
          say(t('这颗煤球已离开，或你已经送过签了。', 'Gone, or you already replied to this puff.'))
          return
        }
      }
      const result = await loadShelf(action)
      const posted = result.mine[0]
      hold(posted)
      if (action.kind === 'cinder') roll(undefined)
      else unfold(undefined)
      say(
        action.kind === 'cinder'
          ? t('小煤球飞到喷泉了，烦恼原文没有发出。', 'Your puff flew to the fountain. No private words were sent.')
          : t('安慰签已寄到', 'Wish sent to ') + label(to, lang),
      )
      window.dispatchEvent(new Event('town:trail-changed'))
    } catch {
      say(t('暂时没有收到回执，先看看作品柜再重试。', 'No receipt yet. Check your shelf before retrying.'))
    } finally {
      wait(false)
      posting.current = false
    }
  }
  return (
    <section className="trail-cinder" aria-label={t('放飞煤球', 'Release a puff')}>
      <div className="cinder-sky">
        <div className="cinder-stars" aria-hidden="true">
          ✧　 ·　　 ✦　　 ·　 ✧
        </div>
        {card ? (
          <div className="cinder-slip" role="status">
            <CinderPrint data={{ kind: 'fortune', mood: card.mood }} />
            <strong>{fortunes[card.index][lang === 'zh' ? 0 : 1]}</strong>
          </div>
        ) : mood !== undefined ? (
          <div className="cinder-local">
            <CinderPrint data={{ kind: 'cinder', mood }} />
            <b>{t('原文已清空。这颗煤球还在本机。', 'The words are gone. This puff is still on your device.')}</b>
          </div>
        ) : (
          <div className="cinder-local">
            <CinderPrint data={{ kind: 'cinder', mood: written ? 1 : 0 }} />
            <b>{t('有什么想先放一放的事？', 'What would you like to let go of?')}</b>
          </div>
        )}
      </div>
      <div hidden={!!card || mood !== undefined} className="cinder-form">
        <textarea
          ref={field}
          rows={2}
          autoComplete="off"
          spellCheck={false}
          maxLength={180}
          disabled={busy}
          aria-label={t('只在本机的烦恼', 'Private thoughts')}
          placeholder={t('写给自己。揉好以后，这句话就消失了。', 'For your eyes only. Crumpling clears these words.')}
          onChange={(e) => enable(!!e.currentTarget.value.trim())}
        />
        <small>
          {t(
            '这句话只留在输入框内，不保存、不上传。',
            'Only this box sees your words. They are never saved or uploaded.',
          )}
        </small>
        <div className="cinder-row">
          <button type="button" disabled={busy || !written} onClick={clean}>
            {t('清空', 'Clear')}
          </button>
          <button type="button" disabled={busy || !written} className="cinder-go" onClick={crumple}>
            {t('揉成小煤球', 'Crumple into a puff')}
          </button>
        </div>
      </div>
      {card ? (
        <>
          <div className="cinder-row">
            <button type="button" disabled={busy} onClick={() => unfold(undefined)}>
              {t('收起 · 不发送', 'Close privately')}
            </button>
            <select
              disabled={busy}
              aria-label={t('送签地点', 'Destination')}
              value={to}
              onChange={(e) => choose(e.target.value as Destination)}
            >
              {destinations.map((dest) => (
                <option key={dest} value={dest}>
                  {label(dest, lang)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="cinder-go"
              disabled={busy}
              onClick={() => void send(makeFortune(lang, card, to))}
            >
              {t('公开送签', 'Share wish')}
            </button>
          </div>
          <small>
            {t('只会匿名寄出上面的安慰签和一小段旋律。', 'Only this wish and a melody will be sent anonymously.')}
          </small>
        </>
      ) : (
        mood !== undefined && (
          <>
            <div className="cinder-row">
              <button type="button" disabled={busy} onClick={() => pop(mood)}>
                {t('在本机戳破', 'Pop privately')}
              </button>
              <button
                type="button"
                disabled={busy}
                className="cinder-go"
                onClick={() => void send(makeCinder(lang, mood))}
              >
                {t('匿名公开放飞', 'Release publicly')}
              </button>
              <button type="button" disabled={busy} onClick={() => roll(undefined)}>
                {t('让它散去', 'Let go')}
              </button>
            </div>
            <small>
              {t(
                '公开后，路人只能看到随机煤球，能为它送一张安慰签。',
                'Others will see only a random puff and can send it a wish.',
              )}
            </small>
          </>
        )
      )}
      {message && (
        <div className="cinder-receipt" role="status">
          {message}
          {sent && (
            <button type="button" onClick={() => view(sent)}>
              {t('查看作品', 'View')} ↗
            </button>
          )}
        </div>
      )}
      <b>
        {t('喷泉上空', 'Over the fountain')} · {ready.length}
      </b>
      <small>
        {t(
          '点一颗别人的煤球，先在本机拆签。每个浏览器身份每颗可公开留一张签，撤下后可重投。',
          'Tap another traveler’s puff for a private reveal. Each browser identity may leave one public wish per puff. Withdraw it to send another.',
        )}
      </small>
      {ready.length ? (
        <div className="cinder-cloud">
          {ready.slice(0, page).map((p, i) => (
            <button type="button" key={p.id} disabled={busy || !!card} onClick={() => pop(token(p.data.mood), p.id)}>
              <CinderPrint data={{ kind: 'cinder', mood: token(p.data.mood) }} />
              <span>
                {t('戳破', 'Pop')} {i + 1}
              </span>
            </button>
          ))}
          {ready.length > page && (
            <button type="button" onClick={() => more(page + 6)}>
              {t('更多', 'More')}
            </button>
          )}
        </div>
      ) : (
        <small>{t('风很轻，还没有别人的小煤球飘来。', 'No other puffs are floating by yet.')}</small>
      )}
      {mine.length > 0 && (
        <details>
          <summary>
            {t('我放飞的煤球', 'My puffs')} · {mine.length}
          </summary>
          <div className="cinder-row">
            {mine.map((p) => (
              <button key={p.id} type="button" onClick={() => view(p)}>
                {p.title} · {collection.filter((v) => v.kind === 'fortune' && !v.local && v.parentId === p.id).length}
                {t(' 张签', ' wishes')} ↗
              </button>
            ))}
          </div>
        </details>
      )}
    </section>
  )
}
