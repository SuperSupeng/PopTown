import { useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { label, loadShelf, type Item } from './trailMap'
import './trailIdeas.css'

type Props = { lang: Lang; collection: Item[]; view: (item: Item) => void }
const destinations = ['office', 'board', 'games', 'vinyl', 'coffee', 'library', 'clay'] as const
type Stop = (typeof destinations)[number]

// A deliberately local, playful appraisal. No balance or payment is involved.
const tags: [RegExp, number, Stop, string, string][] = [
  [
    /猫|狗|小鸟|青蛙|兔|宠物|\b(cat|dog|frog|pet|rabbit)s?\b/i,
    7,
    'games',
    '这位合伙人有爪子，合同得盖个肉垫印。',
    'Get your cofounder’s paw print on the contract.',
  ],
  [
    /梦|失眠|睡|凌晨|枕头|半夜|dream|sleep|midnight/i,
    11,
    'library',
    '醒来前记得留一页空白，给梦写续集。',
    'Leave a blank page for the dream’s sequel.',
  ],
  [
    /雨|月亮|海风|云朵|星星|彩虹|rain|moon|breeze|cloud/i,
    9,
    'vinyl',
    '先录一小段天气，明天听听它有没有跑调。',
    'Record a little weather. Check its pitch tomorrow.',
  ],
  [
    /音乐|唱片|耳机|歌|琴|节奏|声音|music|song|piano|rhythm/i,
    8,
    'vinyl',
    '先借我四拍，我去找人补上后四拍。',
    'Lend me four beats and I’ll find the next four.',
  ],
  [
    /陶|黏土|杯子|花瓶|clay|pottery|mug/i,
    6,
    'clay',
    '先烧个迷你版，看看它会不会从窑里跑出来。',
    'Fire a miniature. See if it runs out of the kiln.',
  ],
  [
    /咖啡|拿铁|奶茶|甜点|蛋糕|coffee|latte|cake/i,
    5,
    'coffee',
    '第一份留给早班店员，听听试吃感想。',
    'Save the first sample for the morning shift.',
  ],
  [
    /游戏|骰子|闯关|迷宫|拼图|game|dice|puzzle/i,
    8,
    'games',
    '先请一个从没玩过的人试试第一关。',
    'Find a first-time player to test level one.',
  ],
  [
    /朋友|陌生人|组队|招募|交换|搭子|friend|stranger|team/i,
    10,
    'board',
    '贴一张只写时间地点的小广告，看看谁先来。',
    'Try a notice with just a time and place.',
  ],
  [
    /键盘|机器人|程序|办公|代码|闹钟|工具|robot|code|clock|office/i,
    6,
    'office',
    '只留一个按钮。你希望它按下去发生什么？',
    'Keep one button. What happens when you push it?',
  ],
]
function estimate(text: string, zh: boolean) {
  const words = tags
    .flatMap(([re, price, to, cn, en]) => {
      const match = text.match(re)
      return match ? [{ word: match[0], price, to, hint: zh ? cn : en }] : []
    })
    .slice(0, 3)
  const worth = 3 + Math.min(6, Math.floor(Array.from(text).length / 10)) + words.reduce((sum, w) => sum + w.price, 0)
  return {
    words,
    worth,
    suggested: words[0]?.to ?? 'office',
    hint: words[0]?.hint ?? (zh ? '找张纸，把最奇怪的那一步画出来。' : 'Sketch the strangest step first.'),
  }
}

export default function TrailIdeas({ lang, collection, view }: Props) {
  const zh = lang === 'zh'
  const t = (zhText: string, en: string) => (zh ? zhText : en)
  const [draft, write] = useState('')
  const [alias, sign] = useState('')
  const [parentId, attach] = useState<string>()
  const [destination, route] = useState<Stop>()
  const [busy, setBusy] = useState(false)
  const [last, printed] = useState<Item>()
  const [error, tell] = useState('')
  const [limit, more] = useState(6)
  const input = useRef<HTMLTextAreaElement>(null)
  const publicIdeas = collection.filter(
    (i) => !i.local && i.from === 'gacha' && (i.kind === 'idea' || i.kind === 'plan'),
  )
  const parent = publicIdeas.find((i) => i.id === parentId)
  const text = draft.trim()
  const { words, worth, suggested, hint } = estimate(text, zh)
  const to = destination ?? suggested
  const blocked = busy || !text || (!!parentId && !parent)
  const value = (price: number) => (zh ? price + ' 粒星砂' : price + ' stardust')
  function pick(item?: Item) {
    attach(item?.id)
    route(undefined)
    printed(undefined)
    tell('')
    input.current?.focus()
    input.current?.scrollIntoView({ block: 'center' })
  }
  async function submit() {
    if (blocked) return
    setBusy(true)
    tell('')
    const kind = parent ? 'plan' : 'idea'
    const title =
      (parent ? t('下一步 · ', 'Next · ') : t('脑洞 · ', 'Idea · ')) + Array.from(text).slice(0, 14).join('')
    try {
      const shelf = await loadShelf({
        action: 'post',
        from: 'gacha',
        to,
        kind,
        title,
        text,
        author: alias.trim(),
        parentId: parent?.id ?? null,
        data: { kind, worth, keywords: words.map((w) => w.word) },
      })
      const result = shelf.mine.find((i) => i.kind === kind && i.from === 'gacha' && i.title === title)
      printed(result)
      attach(undefined)
      route(undefined)
      write('')
      window.dispatchEvent(new Event('town:trail-changed'))
    } catch (e) {
      tell(e instanceof Error ? e.message : t('暂时没寄出，请稍后重试。', 'Could not post. Try again later.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="idea-shop">
      <div className="idea-counter">
        <svg viewBox="0 0 48 42" shapeRendering="crispEdges" aria-hidden>
          <path fill="#8ee2bc" d="M4 4h4v4h4v3H8v4H5v-4H1V8h3zM38 1h3v3h3v3h-3v3h-3V7h-3V4h3z" />
          <path fill="#4d2c37" d="M13 8h6v5h10V8h6v5h4v9h-3v6h-3v6H15v-6h-3v-6H9v-9h4z" />
          <path fill="#e89955" d="M14 12h3v4h14v-4h3v4h2v9h-3v5H15v-5h-3v-9h2z" />
          <path fill="#fff1c2" d="M13 18h8v7h-8zM27 18h8v7h-8zM20 27h8v5h-8z" />
          <path fill="#4d2c37" d="M16 20h3v4h-3zM29 20h3v4h-3zM22 24h4v2h-4z" />
          <path fill="#ad5942" d="M1 32h46v10H1z" />
          <path fill="#ffc97a" d="M0 31h48v4H0zM18 37h12v3H18z" />
        </svg>
        <div>
          <strong>{t('半夜脑洞当铺', 'Midnight Idea Shop')}</strong>
          <p>
            {t('没想完正好。留下一半，等下一位客人补一招。', 'Leave half an idea. Let the next visitor add a step.')}
          </p>
        </div>
      </div>
      {parentId && (
        <div className="idea-parent">
          <strong>
            {t('正在接手', 'Continuing')} · {parent?.title ?? t('原作已不在柜台', 'Original is no longer available')}
          </strong>
          <p>{parent?.text}</p>
          <button type="button" className="tr-btn" disabled={busy} onClick={() => pick()}>
            {t('取消接棒', 'Detach')}
          </button>
        </div>
      )}
      <label>
        {parentId ? t('你想先做哪一步？', 'What comes next?') : t('写一个没做完的点子', 'Write an unfinished idea')}
        <textarea
          ref={input}
          className="tr-field"
          rows={3}
          maxLength={220}
          disabled={busy}
          value={draft}
          placeholder={t(
            '比如，让猫把昨夜的梦印在第一杯拿铁上……',
            'What if a cat printed dreams on the first latte of the day?',
          )}
          onChange={(e) => {
            write(e.target.value)
            printed(undefined)
          }}
        />
      </label>
      <div className="idea-ticket" aria-live="polite">
        <b>
          {text
            ? t('掌柜估价', 'Appraisal') + ' · ' + value(worth)
            : t('写几句，听掌柜估价', 'Write something for an appraisal')}
        </b>
        {text && (
          <>
            <p>{words.map((w) => '「' + w.word + '」+' + w.price).join('　')}</p>
            <p>{hint}</p>
          </>
        )}
        <small>
          {t('星砂只是趣味估价，不扣款，也不入账。', 'Stardust is a playful rating. No money changes hands.')}
        </small>
      </div>
      <div className="tr-row">
        <input
          className="tr-field grow"
          maxLength={20}
          placeholder={t('署名可选，留空匿名', 'Optional public alias')}
          aria-label={t('署名', 'Alias')}
          disabled={busy}
          value={alias}
          onChange={(e) => sign(e.target.value)}
        />
        <select
          className="tr-field"
          aria-label={t('下一站', 'Destination')}
          disabled={busy}
          value={destination ?? ''}
          onChange={(e) => route((e.target.value as Stop) || undefined)}
        >
          <option value="">
            {t('掌柜推荐', 'Suggested')} · {label(suggested, lang)}
          </option>
          {destinations.map((d) => (
            <option key={d} value={d}>
              {label(d, lang)}
            </option>
          ))}
        </select>
        <button type="button" className="tr-btn go" disabled={blocked} onClick={() => void submit()}>
          {busy ? t('寄送中…', 'Sending…') : t('公开送往', 'Post publicly to') + ' ' + label(to, lang)} →
        </button>
      </div>
      <small>
        {t(
          '估价在本机完成。送出后，镇民能看到你的文字、署名和接棒关系。',
          'Appraisal happens on this device. Posting shares your text, signature and connection to the original.',
        )}
      </small>
      {error && <p role="alert">{error}</p>}
      {last && (
        <button type="button" className="tr-btn gold" onClick={() => view(last)}>
          {t('已寄出，查看当票', 'Posted. View ticket')} →
        </button>
      )}
      <strong>
        {t('柜台上等着接手的点子', 'Ideas on the counter')} · {publicIdeas.length}
      </strong>
      {!publicIdeas.length && (
        <p>{t('柜台还空着。今晚第一个点子会是什么？', 'An empty counter. What is tonight’s first idea?')}</p>
      )}
      {publicIdeas.slice(0, limit).map((i) => (
        <article key={i.id}>
          <small>
            {i.author || t('匿名旅人', 'Anonymous')} ·{' '}
            {i.kind === 'plan' ? t('接棒', 'Follow-up') : t('点子', 'Idea')} → {label(i.to, lang)} ·{' '}
            {value(estimate(i.text, zh).worth)}
          </small>
          <p>{i.text}</p>
          <div className="tr-row">
            <button type="button" className="tr-btn" onClick={() => view(i)}>
              {t('查看来历', 'View trail')}
            </button>
            <button type="button" className="tr-btn gold" disabled={busy} onClick={() => pick(i)}>
              {t('我来接下一步', 'Add a step')} →
            </button>
          </div>
        </article>
      ))}
      {publicIdeas.length > limit && (
        <button type="button" className="tr-btn" onClick={() => more(limit + 6)}>
          {t('再翻几张', 'Load more')}
        </button>
      )}
    </section>
  )
}
