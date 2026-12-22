import { useEffect, useState, useRef } from 'react'
import type { Lang } from '../../../shared/street'
import type { Piece } from '../trails/trailMap'
import { fieldStops } from '../trails/fieldStops'
import { label } from '../trails/trailMap'
import type { Destination } from '../../packs/districts'
import { space } from '../bayIdentity'
import { scoreFor, sound as playNote } from '../trails/trailScore'
import './motionBook.css'

export type Theme = 'tide' | 'music' | 'nature'
type Card = { label: string; clue: string; answer: string; choices: string[]; why: string }
type Props = {
  lang: Lang
  theme: Theme
  found: number[]
  initialPage?: number
  visit?: (site: Destination) => void
  onReset?: () => void
  onSave: (p: Piece) => void
}

export const lessons: Record<Theme, Card[]> = {
  tide: [
    {
      label: '月亮',
      clue: '谁的引力对地球的海洋潮汐影响最大？',
      choices: ['太阳', '月亮', '火星'],
      answer: '月亮',
      why: '月亮离我们近。它对地球近侧和远侧的引力差，比太阳造成的更大。',
    },
    {
      label: '涨潮',
      clue: '码头木桩上的水线在几小时里渐渐升高，最像哪种变化？',
      choices: ['涨潮', '退潮', '月食'],
      answer: '涨潮',
      why: '涨潮时海面逐渐上升，水会淹过木桩上原本露出的刻度。',
    },
    {
      label: '潮池',
      clue: '退潮后，岩石凹坑里留下一小汪海水。它叫什么？',
      choices: ['泉眼', '露珠', '潮池'],
      answer: '潮池',
      why: '海水退去后，一部分被岩石围住。小螃蟹和海葵常住在这样的水池里。',
    },
    {
      label: '潮差',
      clue: '同一根标尺，高潮读数 5 米，低潮读数 2 米。这次潮差是多少？',
      choices: ['7 米', '3 米', '2 米'],
      answer: '3 米',
      why: '潮差就是相邻高潮和低潮的水位差。拿 5 减去 2，就得到 3 米。',
    },
  ],
  music: [
    {
      label: '节拍',
      clue: '节拍器从每分钟 60 拍调到 120 拍，两声之间的时间怎么变？',
      choices: ['变成一半', '保持不变', '变成两倍'],
      answer: '变成一半',
      why: '原来一秒一拍，现在一秒两拍。试着用手指轻敲两下。',
    },
    {
      label: '音高',
      clue: '同一根琴弦，振动的频率变高时，听到的音会怎样？',
      choices: ['更响', '更低', '更高'],
      answer: '更高',
      why: '音高和振动频率有关。每秒振动次数加倍，音高就升高一个八度。',
    },
    {
      label: '休止',
      clue: '合奏时，自己的谱子上出现一拍休止符，应该怎么做？',
      choices: ['多敲一下', '静默数一拍', '随意加速'],
      answer: '静默数一拍',
      why: '休止也占时间。在心里接着数拍，下一次出声才跟得上伙伴。',
    },
    {
      label: '音色',
      clue: '钢琴和笛子奏同一个音，响度也相近。靠什么还能分辨它们？',
      choices: ['音色', '曲名', '座位号'],
      answer: '音色',
      why: '不同乐器发声时，声音的起伏和泛音组合各有特点，这就是音色的线索。',
    },
  ],
  nature: [
    {
      label: '嫩芽',
      clue: '窗台上的小苗总往窗户那边弯。它最可能在追什么？',
      choices: ['风声', '玻璃', '阳光'],
      answer: '阳光',
      why: '许多幼苗的茎会朝光源弯曲，让叶片更容易接到阳光。',
    },
    {
      label: '传粉',
      clue: '蜜蜂从一朵花飞到另一朵花，身上的哪样东西能帮植物结果？',
      choices: ['露水', '花粉', '花瓣'],
      answer: '花粉',
      why: '花粉粘在蜜蜂的绒毛上。落到合适的花朵柱头上，就完成了传粉。',
    },
    {
      label: '种子',
      clue: '蒲公英的白色小伞主要借谁的力去远方？',
      choices: ['风', '阳光', '蚂蚁'],
      answer: '风',
      why: '小伞是蓬松的冠毛，让带着种子的果实落得慢，风能带它走得更远。',
    },
    {
      label: '落叶',
      clue: '林地上的落叶慢慢碎成土壤的一部分，谁是重要的分解者？',
      choices: ['石头', '云朵', '真菌和细菌'],
      answer: '真菌和细菌',
      why: '分解者把落叶里的有机物拆解开，释放的养分还能被植物利用。',
    },
  ],
}

const english: Record<Theme, Card[]> = {
  tide: [
    {
      label: 'Moon',
      clue: 'Which body has the strongest tidal effect on Earth’s oceans?',
      choices: ['Sun', 'Moon', 'Mars'],
      answer: 'Moon',
      why: 'Our nearby Moon creates a bigger difference in gravitational pull across Earth than the Sun does.',
    },
    {
      label: 'Rise',
      clue: 'The waterline on a pier post climbs steadily for hours. What does that look like?',
      choices: ['Rising tide', 'Falling tide', 'Eclipse'],
      answer: 'Rising tide',
      why: 'As the tide comes in, the sea covers marks on the post that used to be dry.',
    },
    {
      label: 'Pools',
      clue: 'A pocket of seawater stays in a hollow in the rocks at low tide. What is it?',
      choices: ['Spring', 'Dew', 'Tide pool'],
      answer: 'Tide pool',
      why: 'Rocks hold seawater as the tide recedes. Small crabs and sea anemones often live there.',
    },
    {
      label: 'Range',
      clue: 'High tide reads 5 m on a gauge. Low tide reads 2 m. What is the tidal range?',
      choices: ['7 m', '3 m', '2 m'],
      answer: '3 m',
      why: 'Subtract the low water level from the adjacent high water level. Five minus two gives three metres.',
    },
  ],
  music: [
    {
      label: 'Beat',
      clue: 'The metronome goes from 60 to 120 beats per minute. What happens to the time between clicks?',
      choices: ['Halves', 'Same', 'Doubles'],
      answer: 'Halves',
      why: 'One click per second becomes two. Try tapping twice in the same amount of time.',
    },
    {
      label: 'Pitch',
      clue: 'If a string vibrates at a higher frequency, what happens to its pitch?',
      choices: ['Louder', 'Lower', 'Higher'],
      answer: 'Higher',
      why: 'Faster vibration means a higher pitch. Doubling the frequency raises the note by an octave.',
    },
    {
      label: 'Rest',
      clue: 'Your part in the band has a one-beat rest. What do you do?',
      choices: ['Add a beat', 'Count silently', 'Speed up'],
      answer: 'Count silently',
      why: 'Silence takes time too. Count the beat so your next note lines up with the band.',
    },
    {
      label: 'Tone',
      clue: 'A piano and a flute play the same pitch at similar volume. What helps you tell them apart?',
      choices: ['Timbre', 'Song title', 'Seat number'],
      answer: 'Timbre',
      why: 'Each instrument has its own mix of overtones and a distinctive way of starting and shaping notes.',
    },
  ],
  nature: [
    {
      label: 'Sprout',
      clue: 'A young stem bends towards the window. What is it likely reaching for?',
      choices: ['Sound', 'Glass', 'Light'],
      answer: 'Light',
      why: 'Many young stems grow towards a light source, letting their leaves catch more sunlight.',
    },
    {
      label: 'Bee',
      clue: 'What can a bee carry from one flower to the next to help fruit form?',
      choices: ['Dew', 'Pollen', 'Petals'],
      answer: 'Pollen',
      why: 'Pollen catches on the bee’s hairs. When it lands on a receptive stigma, pollination occurs.',
    },
    {
      label: 'Seed',
      clue: 'What helps a dandelion’s tiny parachutes travel far?',
      choices: ['Wind', 'Sunlight', 'Ants'],
      answer: 'Wind',
      why: 'Each tuft slows the fall of a fruit carrying a seed. This lets the wind carry it farther.',
    },
    {
      label: 'Leaves',
      clue: 'Which decomposers help turn the fallen leaves on a forest floor into part of the soil?',
      choices: ['Stones', 'Clouds', 'Fungi & bacteria'],
      answer: 'Fungi & bacteria',
      why: 'Decomposers break down leaf matter. The nutrients released can feed new plants.',
    },
  ],
}

const themes: Theme[] = ['tide', 'music', 'nature']
const titles = {
  tide: { zh: '海湾观潮', en: 'Bay tides' },
  music: { zh: '音乐寻踪', en: 'Music' },
  nature: { zh: '小镇自然课', en: 'Nature' },
}
const summaries: Record<Theme, string[]> = {
  tide: [
    'The Moon has the strongest tidal effect.',
    'A rising tide covers the pier marks.',
    'Low tides leave pools in the rocks.',
    'Range is high water minus low water.',
  ],
  music: [
    'Twice the tempo halves the time between beats.',
    'Doubling frequency raises pitch by an octave.',
    'Rests take time too.',
    'Timbre helps us tell instruments apart.',
  ],
  nature: [
    'Young stems often bend towards light.',
    'Bees carry pollen between flowers.',
    'A dandelion tuft slows the falling fruit.',
    'Fungi and bacteria recycle leaf nutrients.',
  ],
}
const tunes: Record<Theme, number[]> = {
  tide: [1, 2, 3, 5, 6, 5, 3, 2, 1, 3, 5, 8, 6, 5, 3, 1],
  music: [1, 0, 1, 0, 1, 3, 5, 8, 5, 0, 3, 0, 5, 3, 2, 1],
  nature: [3, 5, 6, 0, 5, 3, 1, 0, 2, 3, 5, 2, 3, 2, 1, 0],
}
type Shelf = Record<Theme, number[]>
const key = (theme: Theme) => 'poptown.lessons.' + space + '.' + theme
export const cardsFor = (theme: Theme, lang: Lang) => (lang === 'zh' ? lessons[theme] : english[theme])
export function mergePages(...lists: unknown[]) {
  const values = lists.flatMap((value) => (Array.isArray(value) ? value : []))
  return [0, 1, 2, 3].filter((n) => values.includes(n))
}
function read(theme: Theme) {
  try {
    return mergePages(JSON.parse(localStorage.getItem(key(theme)) ?? '[]'))
  } catch {
    return []
  }
}
function shelf(theme: Theme, found: number[]): Shelf {
  const list = { tide: read('tide'), music: read('music'), nature: read('nature') }
  list[theme] = mergePages(list[theme], found)
  return list
}
export function almanac(theme: Theme, lang: Lang, found: number[]): Piece | undefined {
  const completed = mergePages(found)
  if (completed.length !== 4) return
  const entries = cardsFor(theme, lang)
  return {
    title: titles[theme][lang] + (lang === 'zh' ? ' · 口袋图鉴' : ' · Pocket guide'),
    text: entries
      .map((c, i) => (lang === 'zh' ? c.label + '｜' + c.why : c.label + ' · ' + summaries[theme][i]))
      .join('\n'),
    data: { kind: 'almanac', theme, found: completed, notes: [...tunes[theme]] },
  }
}

function Cover({ theme, page }: { theme: Theme; page: number }) {
  const star = (x: number, y: number) => (
    <path transform={'translate(' + x + ' ' + y + ')'} fill="#ffecb4" d="M0 -3H1V0H4V1H1V4H0V1H-3V0H0Z" />
  )
  return (
    <svg aria-hidden className="mb-ill" viewBox="0 0 96 64" shapeRendering="crispEdges">
      {theme === 'tide' ? (
        <>
          <rect width="96" height="64" fill="#475181" />
          <path d="M0 25H96V35H0ZM0 20H20V23H0ZM62 16H81V19H62Z" fill="#a77997" />
          <path d="M0 29H96V36H0Z" fill="#ffb776" />
          <path d="M0 35H96V64H0Z" fill="#387990" />
          <path d="M25 5H32V7H36V10H38V17H36V20H32V22H25V20H21V17H19V10H21V7H25Z" fill="#fff0ac" />
          <path d="M15 37H40V39H15ZM21 43H33V45H21ZM29 49H38V51H29ZM20 54H28V56H20ZM8 46H14V47H8Z" fill="#efbd8c" />
          <g transform={'translate(0 ' + [0, -3, 1, -1][page] + ')'}>
            <path d="M43 43H78V46H74V50H48V47H43Z M57 17H59V44H57Z" fill="#482945" />
            <path d="M60 21H63V25H67V29H70V33H73V37H76V40H60Z" fill="#ffebba" />
            <path d="M55 27H52V31H48V35H44V39H55Z M58 16H67V19H58Z" fill="#ed6f55" />
            <path d="M39 50H51V52H39ZM65 50H84V52H65Z" fill="#b0eaec" />
          </g>
          <path d="M0 59H4V54H13V57H16V61H40V64H0ZM67 64V59H74V56H81V52H88V47H96V64Z" fill="#452e4b" />
          {star(9, 9)}
          {star(79, 10)}
        </>
      ) : theme === 'music' ? (
        <>
          <rect width="96" height="64" fill="#472942" />
          {[0, 1, 2, 3, 4].map((n) => (
            <rect x="0" y={12 + 8 * n} width="96" height="1" fill="#a45b70" key={n} />
          ))}
          <path
            fill="#1c1f35"
            d="M36 9H57V12H63V17H68V24H72V42H68V48H63V53H57V56H36V53H30V48H25V42H21V24H25V17H30V12H36Z"
          />
          <path
            fill="#60506a"
            d="M25 27H28V22H31V18H36V15H43V18H37V21H34V25H30V31H25ZM65 39H68V34H64V38H61V42H57V45H52V48H59V45H64V42H65Z"
          />
          <circle cx="47" cy="33" r="11" fill="#fb9870" />
          <rect x="44" y="30" width="6" height="6" fill="#ffdb8c" />
          <path fill="#8ad4b0" d="M7 31H13V14H22V20H16V35H13V38H5V33H7ZM79 38H84V21H94V27H87V42H84V45H76V40H79Z" />
          {star(67, 9)}
          {star(11, 47)}
          {tunes.music.map((n, i) => (
            <rect
              key={i}
              x={8 + i * 5}
              width="3"
              height={2 + n}
              y={62 - n - 2}
              fill={Math.floor(i / 4) === page ? '#ffce71' : '#9f6573'}
            />
          ))}
        </>
      ) : (
        <>
          <rect width="96" height="64" fill="#9ed2c9" />
          <path d="M0 18H9V13H15V9H25V14H31V17H36V20H0ZM72 16H78V12H87V16H96V20H72Z" fill="#fff0c1" />
          <path fill="#438470" d="M0 32H15V28H32V33H44V39H60V35H69V31H85V25H96V64H0Z" />
          <path fill="#a9bf66" d="M0 47H22V44H42V46H63V43H77V46H96V64H0Z" />
          <path fill="#335d47" d="M41 29H45V55H41ZM30 38H37V41H41V48H36V45H30ZM45 47H49V43H57V47H53V51H45Z" />
          <path
            fill={['#ffdb80', '#f77b71', '#fff2cb', '#ce7044'][page]}
            d="M38 12H48V18H54V27H48V33H38V27H32V18H38Z"
          />
          <rect x="39" y="19" width="8" height="7" fill="#894542" />
          <path fill="#f8efc9" d="M64 13H70V17H73V22H64Z M75 15H80V22H74Z" />
          <path fill="#603443" d="M62 22H77V25H80V30H76V32H63V30H59V25H62Z" />
          <path fill="#ffbd4c" d="M63 24H68V30H63ZM71 24H74V30H71Z" />
          <path fill="#39684d" d="M0 60H6V55H9V59H13V52H17V59H21V64H0ZM72 64V57H78V53H81V58H86V50H90V57H96V64Z" />
          {star(24, 32)}
          {star(64, 44)}
        </>
      )}
    </svg>
  )
}

function Listen({ theme, lang }: { theme: Theme; lang: Lang }) {
  const sound = useRef<AudioContext | null>(null)
  const [playing, set] = useState(false)
  const [failed, fail] = useState(false)
  useEffect(
    () => () => {
      void sound.current?.close()
      sound.current = null
    },
    [],
  )
  function listen() {
    if (sound.current) {
      void sound.current.close()
      sound.current = null
      set(false)
      return
    }
    try {
      const ctx = new AudioContext()
      sound.current = ctx
      set(true)
      const notes = tunes[theme]
      const score = scoreFor('vinyl', { notes })
      const start = ctx.currentTime + 0.03
      notes.forEach((n, i) => playNote(ctx, score, 'notes', n, start + i * 0.22))
      const timer = window.setTimeout(() => {
        if (sound.current !== ctx) return
        void ctx.close()
        sound.current = null
        set(false)
      }, 4000)
      ctx.onstatechange = () => {
        if (ctx.state === 'closed') window.clearTimeout(timer)
      }
    } catch {
      void sound.current?.close()
      sound.current = null
      fail(true)
    }
  }
  if (failed) return <small>{lang === 'zh' ? '这台设备暂时无法试听。' : 'Audio unavailable.'}</small>
  return (
    <button onClick={listen}>
      {playing ? (lang === 'zh' ? '■ 停止' : '■ Stop') : lang === 'zh' ? '♪ 试听书中旋律' : '♪ Play tune'}
    </button>
  )
}

export default function MotionBook({ lang, theme, found, initialPage, visit, onReset, onSave }: Props) {
  const t = (z: string, e: string) => (lang === 'zh' ? z : e)
  const [selected, choose] = useState(theme)
  const [pages, update] = useState(() => shelf(theme, found))
  const [page, turn] = useState(() => initialPage ?? pages[theme][0] ?? 0)
  const [mistake, mark] = useState('')
  const [learned, stamp] = useState(false)
  const [bound, bind] = useState(false)
  const [offline, unavailable] = useState(false)
  const incoming = mergePages(found).join(',')
  function saveProgress(k: Theme, entries: number[]) {
    const next = mergePages(entries, read(k))
    try {
      localStorage.setItem(key(k), JSON.stringify(next))
    } catch {
      unavailable(true)
    }
    update((prev) => ({ ...prev, [k]: mergePages(prev[k], next) }))
  }
  useEffect(() => {
    saveProgress(theme, incoming ? incoming.split(',').map(Number) : [])
  }, [theme, incoming])
  useEffect(() => {
    choose(theme)
    turn(initialPage ?? pages[theme][0] ?? 0)
    mark('')
    stamp(false)
    bind(false)
  }, [theme, initialPage])
  useEffect(() => {
    const refresh = () => {
      const newer = shelf(theme, [])
      update((old) => ({
        tide: mergePages(old.tide, newer.tide),
        music: mergePages(old.music, newer.music),
        nature: mergePages(old.nature, newer.nature),
      }))
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [theme])
  function browse(k: Theme, i: number) {
    if (k !== selected) {
      bind(false)
      onReset?.()
    }
    choose(k)
    turn(i)
    mark('')
    stamp(false)
  }
  const cards = cardsFor(selected, lang)
  const card = cards[page]
  const [stop, zh, en] = fieldStops[selected][page]
  const earned = pages[selected]
  const known = earned.includes(page)
  const book = almanac(selected, lang, earned)
  const next = cards.findIndex((_, i) => !earned.includes(i))
  const answer = (value: string) => {
    if (known) return
    if (value !== card.answer) {
      mark(value)
      return
    }
    mark('')
    stamp(true)
    saveProgress(selected, [...earned, page])
  }
  return (
    <section className={'motion-book mb-' + selected} aria-label={t('图书馆知识册', 'Pocket field guides')}>
      <div className="mb-tabs">
        {themes.map((k) => (
          <button key={k} aria-pressed={k === selected} onClick={() => browse(k, pages[k][0] ?? 0)}>
            {titles[k][lang]} <small>{pages[k].length}/4</small>
          </button>
        ))}
      </div>
      <div className="mb-open">
        <div className="mb-cover">
          <b>{titles[selected][lang]}</b>
          <Cover theme={selected} page={page} />
          <div className="mb-pages">
            {cards.map((c, i) => (
              <button
                key={i}
                aria-current={i === page ? 'page' : undefined}
                onClick={() => browse(selected, i)}
                aria-label={t('第 ' + (i + 1) + ' 页', 'Page ' + (i + 1))}
              >
                {pages[selected].includes(i) ? '✓' : i + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="mb-leaf">
          <small>
            0{page + 1} / 04　·　{known ? card.label : t('答对收下这张卡', 'Solve to collect')}
          </small>
          <b>{card.clue}</b>
          {known ? (
            <div className="mb-fact" role="status">
              <strong>
                {learned ? t('收下啦！', 'Collected! ') : '✓ '}
                {card.answer}
              </strong>
              <p>{card.why}</p>
            </div>
          ) : (
            <>
              <div className="mb-choices">
                {card.choices.map((c) => (
                  <button key={c} onClick={() => answer(c)} className={mistake === c ? 'mb-wrong' : ''}>
                    {c}
                  </button>
                ))}
              </div>
              <small role="status">
                {mistake
                  ? t('差一点。换个答案试试。', 'Try another answer.')
                  : t('不需要摄像头也可以收集。', 'You can collect here without a camera.')}
              </small>
            </>
          )}
          <div className="mb-turn">
            <button onClick={() => browse(selected, (page + 3) % 4)}>{t('← 上一页', '← Back')}</button>
            <button onClick={() => browse(selected, known && next >= 0 ? next : (page + 1) % 4)}>
              {known && next >= 0 ? t('去答下一题 →', 'Next quiz →') : t('下一页 →', 'Next →')}
            </button>
          </div>
        </div>
      </div>
      {visit && (
        <div className="mb-foot">
          <small>
            {t('在镇上试试看', 'Try it in town')} · {t(zh, en)}
          </small>
          <button onClick={() => visit(stop)}>{label(stop, lang)} →</button>
        </div>
      )}
      <div className="mb-foot">
        <small>
          {offline
            ? t('浏览器不允许保存，进度仅留在本页面。', 'Storage unavailable. Progress stays on this page.')
            : book
              ? t('四张集齐了，给下一位读者留本小册子吧。', 'Complete! Make a booklet for the next reader.')
              : t(
                  '已收集 ' + earned.length + ' / 4 张。进度保存在这台设备上。',
                  earned.length + ' / 4 collected on this device.',
                )}
        </small>
        {book && (
          <>
            <Listen theme={selected} key={selected} lang={lang} />
            <button
              className="mb-bind"
              onClick={() => {
                onSave(book)
                bind(true)
              }}
            >
              {bound ? t('已装订 ✓', 'Bound ✓') : t('装订传阅册', 'Make booklet')}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
