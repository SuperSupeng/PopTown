import { relayNotes } from './trailRelay'
import { crop, readArt, scenes } from './trailArtwork'
import { cupShape } from '../../../shared/cup-shape.mjs'
import type { CupShape } from '../keepsakes'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Lang } from '../../../shared/street'
import { bookPosition, books, deskKey, deskSong, focusDurations, readLocal, savePage, writeLocal } from './deskMemory'
import { interval, scoreFor, sound } from './trailScore'
import { useKeepsakes, CupPreview } from '../TownKeepsakes'
import './trailDesk.css'

type Data = Record<string, unknown>
type Props = {
  site: 'office' | 'library'
  input?: Data
  lang: Lang
  onChange: (value: { title: string; text: string; data: Data }) => void
}
const names = [
  ['留空', 'Clear'],
  ['台灯', 'Lamp'],
  ['电脑', 'Screen'],
  ['咖啡', 'Cup'],
  ['盆栽', 'Plant'],
  ['书本', 'Book'],
  ['唱片', 'Vinyl'],
]
const initial = [1, 2, 4, 5, 0, 3]
const inks = ['#683f43', '#dc6259', '#f4ad49', '#6cad80', '#4674a1', '#c789bc', '']
const isIndex = (n: unknown, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max

function furniture(value: unknown) {
  if (!Array.isArray(value) || value.length !== 6 || !value.every((n) => isIndex(n, 6))) return initial
  return value as number[]
}
function pixels(value: unknown): string[] {
  if (Array.isArray(value) && value.length === 144)
    return value.map((c) => (typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c) ? c : ''))
  return Array.from({ length: 144 }, (_, i) => {
    const x = i % 12,
      y = Math.floor(i / 12)
    if ((x === 5 && y > 5 && y < 11) || (x === 4 && y === 8) || (x === 6 && y === 7)) return inks[3]
    const d = (x - 5) ** 2 + (y - 4) ** 2
    return d < 2 ? inks[2] : d < 9 ? inks[1] : ''
  })
}
function PixelIcon({ item }: { item: number }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" shapeRendering="crispEdges">
      <path fill="#77433255" d="M2 16H18V19H2Z" />
      {item === 0 && <path fill="#f6d3a0" d="M9 5H11V9H15V11H11V15H9V11H5V9H9Z" />}
      {item === 1 && (
        <>
          <path fill="#71363c" d="M4 2H14V5H16V8H18V11H10V15H15V18H3V15H7V11H1V8H2V5H4Z" />
          <path fill="#ee7054" d="M6 4H12V6H14V8H15V9H4V7H5V6H6Z" />
          <path fill="#ffe49f" d="M6 4H8V8H6ZM6 11H11V13H6Z" />
        </>
      )}
      {item === 2 && (
        <>
          <path fill="#49323e" d="M1 2H19V15H12V17H16V19H4V17H8V15H1Z" />
          <path fill="#78b6b6" d="M3 4H17V13H3Z" />
          <path fill="#cce7cf" d="M4 5H13V6H4ZM4 7H9V8H4ZM4 9H7V10H4Z" />
        </>
      )}
      {item === 3 && (
        <>
          <path fill="#6a3735" d="M2 6H18V8H20V13H15V16H12V18H5V16H2Z" />
          <path fill="#fef2d0" d="M4 8H13V15H4ZM15 9H18V11H15ZM4 2H6V5H4ZM9 1H11V4H9Z" />
          <path fill="#ca574c" d="M7 10H8V11H9V10H10V13H7Z" />
        </>
      )}
      {item === 4 && (
        <>
          <path fill="#477149" d="M8 3H12V9H13V6H18V10H14V13H6V10H3V6H7V8H9V3Z" />
          <path fill="#95b94f" d="M6 1H11V5H6ZM13 3H16V7H13ZM2 5H7V7H2Z" />
          <path fill="#804236" d="M4 11H16V15H15V19H5V15H4Z" />
          <path fill="#df7850" d="M6 12H14V14H6ZM7 15H13V17H7Z" />
        </>
      )}
      {item === 5 && (
        <>
          <path fill="#974944" d="M1 6H8V7H12V6H19V17H12V18H8V17H1Z" />
          <path fill="#fff4d0" d="M2 4H9V15H2ZM11 4H18V15H11Z" />
          <path fill="#c8986d" d="M3 7H8V8H3ZM3 10H7V11H3ZM12 7H17V8H12Z" />
          <path fill="#dc6655" d="M13 3H15V10H13Z" />
        </>
      )}
      {item === 6 && (
        <>
          <path fill="#503043" d="M6 2H14V4H17V7H19V14H17V17H14V19H6V17H3V14H1V7H3V4H6Z" />
          <path fill="#f7a048" d="M7 7H13V14H7Z" />
          <path fill="#fff4d0" d="M9 9H11V11H9ZM5 5H7V7H5Z" />
        </>
      )}
    </svg>
  )
}

function Desktop({
  items,
  lang = 'zh',
  put,
  cup,
  latte,
}: {
  items: number[]
  lang?: Lang
  put?: (n: number) => void
  cup?: CupShape | null
  latte?: unknown
}) {
  const foam = Array.isArray(latte) && latte.length === 81 ? latte : undefined
  return (
    <div className="td-scenery">
      <div className="td-window" aria-hidden>
        <i />
        <b />
      </div>
      <div className="td-table">
        {items.map((item, i) => {
          const icon =
            item === 3 ? (
              cup ? (
                <CupPreview shape={cup} foam={foam} />
              ) : foam ? (
                <svg viewBox="0 0 13 13" shapeRendering="crispEdges" aria-hidden>
                  <path d="M0 1H11V4H13V10H11V12H0Z" fill="#fff2ce" />
                  {foam.map((c, n) => (
                    <rect
                      key={n}
                      x={1 + (n % 9)}
                      y={2 + Math.floor(n / 9)}
                      width={1}
                      height={1}
                      fill={['#884333', '#fff1bd', '#ffc082', '#a3ca84'][isIndex(c, 3) ? c : 0]}
                    />
                  ))}
                </svg>
              ) : (
                <PixelIcon item={3} />
              )
            ) : (
              <PixelIcon item={item} />
            )
          return put ? (
            <button
              type="button"
              key={i}
              onClick={() => put(i)}
              aria-label={(lang === 'zh' ? '格子 ' : 'Slot ') + (i + 1) + ' · ' + names[item][lang === 'zh' ? 0 : 1]}
            >
              {icon}
            </button>
          ) : (
            <span key={i}>{icon}</span>
          )
        })}
      </div>
    </div>
  )
}

function Bookmark({ grid, draw, lang = 'zh' }: { grid: string[]; draw?: (i: number) => void; lang?: Lang }) {
  const active = useRef(-1)
  function mark(e: PointerEvent<HTMLDivElement>) {
    if (!draw || active.current !== e.pointerId) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * 12)
    const y = Math.floor(((e.clientY - r.top) / r.height) * 12)
    if (isIndex(x, 11) && isIndex(y, 11)) draw(12 * y + x)
  }
  return (
    <div className="td-ribbon">
      <div
        className="td-grid"
        onPointerDown={(e) => {
          if (!draw || e.button !== 0) return
          active.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          mark(e)
        }}
        onPointerMove={mark}
        onLostPointerCapture={() => {
          active.current = -1
        }}
      >
        {grid.map((color, i) =>
          draw ? (
            <button
              type="button"
              key={i}
              aria-label={(lang === 'zh' ? '书签格 ' : 'Pixel ') + ((i % 12) + 1) + ',' + (Math.floor(i / 12) + 1)}
              style={{ backgroundColor: color || 'transparent' }}
              onClick={(e) => {
                if (e.detail === 0) draw(i)
              }}
            />
          ) : (
            <span key={i} style={{ backgroundColor: color }} />
          ),
        )}
      </div>
    </div>
  )
}
export function DeskPreview({ data }: { data: Data }) {
  if (data.kind === 'bookmark') {
    const book = books[isIndex(data.book, books.length - 1) ? data.book : 0][data.lang === 'en' ? 'en' : 'zh']
    const page = isIndex(data.page, book.length - 1) && data.page ? data.page : 1
    return (
      <div className="td-preview td-pages">
        <Bookmark grid={pixels(data.grid)} />
        <article>
          <b>
            {book[0]} · {page}/{book.length - 1}
          </b>
          <p>{book[page]}</p>
        </article>
      </div>
    )
  }
  return (
    <div className="td-preview">
      <Desktop items={furniture(data.items)} cup={cupShape(data.cup)} latte={data.cells} />
    </div>
  )
}

function Library({ input, lang, onChange }: Props) {
  const zh = lang === 'zh'
  const [place, setPlace] = useState(() => {
    if (
      input?.kind === 'bookmark' &&
      isIndex(input.book, books.length - 1) &&
      isIndex(input.page, books[input.book].zh.length - 1) &&
      input.page
    )
      return { book: input.book, page: input.page }
    return bookPosition()
  })
  const { book, page } = place
  const volume = books[book][lang]
  const [color, pick] = useState(inks[1])
  const [grid, setGrid] = useState(() => pixels(input?.grid ?? input?.motif ?? readLocal(deskKey + '.grid', null)))
  const [transferred, transfer] = useState(false)
  const edited = useRef(false)
  const imported = useRef(input)
  useEffect(() => {
    const photo = readArt(imported.current)
    if (photo?.kind !== 'photo') return
    if (photo.motif?.some(Boolean)) {
      transfer(true)
      return
    }
    // Reproduce the actual framing using only bundled town art, never a
    // user URL. The bookmark keeps the colors, not the originating photo.
    const { x, y, w, h } = crop(photo)
    const image = new Image()
    image.onload = () => {
      if (edited.current) return
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 12
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(image, x, y, w, h, 0, 0, 12, 12)
      const rgba = ctx.getImageData(0, 0, 12, 12).data
      setGrid(
        Array.from(
          { length: 144 },
          (_, i) => '#' + Array.from(rgba.slice(i * 4, i * 4 + 3), (n) => n.toString(16).padStart(2, '0')).join(''),
        ),
      )
      transfer(true)
    }
    image.src = '/assets/town/' + scenes[photo.scene].map + '.webp'
    return () => {
      image.onload = null
    }
  }, [])
  const [annotation, annotate] = useState('')
  const output = useRef(onChange)
  output.current = onChange
  useEffect(() => {
    output.current({
      title: (zh ? '书签 · ' : 'Bookmark · ') + volume[0],
      text: [(zh ? '第 ' + page + ' 页' : 'Page ' + page) + ' · ' + volume[page], annotation.trim()]
        .filter(Boolean)
        .join(' / ')
        .slice(0, 260),
      data: { kind: 'bookmark', lang, book, page, grid },
    })
  }, [lang, book, page, volume, grid, annotation, zh])
  function move(book: number, page: number) {
    setPlace({ book, page })
    savePage(book, page)
    if (page === books[book][lang].length - 1)
      window.dispatchEvent(new CustomEvent('town:completed', { detail: 'library' }))
  }
  function draw(i: number) {
    edited.current = true
    setGrid((prev) => (prev[i] === color ? prev : prev.map((c, n) => (n === i ? color : c))))
  }
  const [kept, keep] = useState(false)
  return (
    <div className="td-editor">
      <div className="td-tools">
        {books.map((b, i) => (
          <button type="button" key={i} aria-pressed={book === i} onClick={() => move(i, bookPosition(i).page)}>
            {b[lang][0]}
          </button>
        ))}
      </div>
      {transferred && <small>{zh ? '已把明信片的图案压印到书签上。' : 'Your postcard is now a bookmark.'}</small>}
      <div className="td-pages">
        <Bookmark
          grid={grid}
          draw={(i) => {
            draw(i)
            keep(false)
          }}
          lang={lang}
        />
        <article>
          <b>
            {volume[0]} · {page}/{volume.length - 1}
          </b>
          <p>{volume[page]}</p>
          <div className="td-tools">
            <button type="button" disabled={page === 1} onClick={() => move(book, page - 1)}>
              ← {zh ? '上一页' : 'Back'}
            </button>
            <button type="button" disabled={page === volume.length - 1} onClick={() => move(book, page + 1)}>
              {zh ? '下一页' : 'Next'} →
            </button>
          </div>
        </article>
      </div>
      <small>
        {zh ? '在书签上涂色。传阅时，对方会直接读到这一页。' : 'Paint the bookmark. It opens the book at this page.'}
      </small>
      <div className="td-tools">
        {inks.map((ink, i) => (
          <button
            type="button"
            key={i}
            aria-label={ink ? (zh ? '画笔 ' : 'Ink ') + (i + 1) : undefined}
            aria-pressed={ink === color}
            onClick={() => pick(ink)}
          >
            {ink ? <i style={{ background: ink }} /> : zh ? '橡皮' : 'Eraser'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            edited.current = true
            setGrid(Array(144).fill(''))
            keep(false)
          }}
        >
          {zh ? '清空' : 'Clear'}
        </button>
        <button
          type="button"
          onClick={() => {
            writeLocal(deskKey + '.grid', grid)
            savePage(book, page)
            keep(true)
          }}
        >
          {kept ? (zh ? '已夹好' : 'Saved') : zh ? '夹进我的书' : 'Save locally'}
        </button>
      </div>
      <input
        value={annotation}
        maxLength={55}
        onChange={(e) => annotate(e.target.value)}
        placeholder={zh ? '随这一页传给下一位读者的话（可选）' : 'Optional note for the next reader'}
      />
    </div>
  )
}

function Office({ input, lang, onChange }: Props) {
  const zh = lang === 'zh'
  const overview = useKeepsakes()?.overview
  const carried = overview?.carried
  const borrowed = carried && overview.orders.some((order) => order.cup.id === carried.id)
    && !overview.mine.some((cup) => cup.id === carried.id)
  // A linked cup is a live preview only. Carry the guest's foam forward,
  // never bake a revocable original into an independently published desk.
  const linked = typeof input?.cupId === 'string' ? cupShape(input.cup) : null
  const [print, stamp] = useState(() => linked ? null : cupShape(input?.cup))
  const [latte] = useState(() => {
    const cells = input?.cells
    return Array.isArray(cells) && cells.length === 81 ? cells.map((v) => (isIndex(v, 3) ? v : 0)) : undefined
  })
  const [items, arrange] = useState(() => {
    const layout = furniture(input?.items ?? readLocal(deskKey + '.items', null))
    if (input?.kind === 'latte' && !layout.includes(3)) return [...layout.slice(0, 5), 3]
    return layout
  })
  const [item, choose] = useState(4)
  const [score, setScore] = useState(() => {
    if (Array.isArray(input?.notes) && input.notes.length === 16 && input.notes.every((n) => isIndex(n, 8)))
      return { notes: input.notes as number[], bpm: isIndex(input?.bpm, 136) && input.bpm >= 64 ? input.bpm : 96 }
    const notes = relayNotes(input)
    return notes ? { notes, bpm: 96 } : deskSong(items)
  })
  const [cursor, seek] = useState(-1)
  const [notice, notify] = useState('')
  const [sessions] = useState(focusDurations)
  const audio = useRef<AudioContext | null>(null)
  const timer = useRef(0)
  const output = useRef(onChange)
  output.current = onChange
  const placed = items.filter(Boolean).length
  useEffect(() => {
    output.current({
      title: zh ? '溪边工位的旋律' : 'Creekside desk tune',
      text:
        (zh ? '桌上 ' + placed + ' 件物品 · 16 拍' : 'Desk with ' + placed + ' objects · 16 steps') +
        ' · ' +
        score.bpm +
        ' BPM',
      data: {
        kind: 'desk',
        items,
        ...score,
        ...(items.includes(3) && print ? { cup: print } : {}),
        ...(items.includes(3) && latte ? { cells: latte } : {}),
      },
    })
  }, [score, items, placed, zh, print, latte])
  function silence() {
    window.clearInterval(timer.current)
    void audio.current?.close().catch(() => {})
    audio.current = null
  }
  useEffect(() => silence, [])
  function stop() {
    silence()
    seek(-1)
  }
  function listen() {
    if (audio.current) return stop()
    try {
      const ctx = new AudioContext()
      audio.current = ctx
      void ctx.resume().catch(() => {
        if (audio.current === ctx) stop()
      })
      const song = scoreFor('vinyl', { ...score, kind: 'melody' })
      const step = interval(score.bpm) / 1000
      const start = ctx.currentTime + 0.04
      score.notes.forEach((n, i) => sound(ctx, song, 'notes', n, start + i * step))
      seek(0)
      timer.current = window.setInterval(() => {
        const at = Math.floor((ctx.currentTime - start) / step)
        if (at >= 16) stop()
        else seek(Math.max(0, at))
      }, 40)
    } catch {
      stop()
      notify(zh ? '无法播放声音，可以继续编曲。' : 'Audio unavailable. Editing still works.')
    }
  }
  function place(i: number) {
    stop()
    const next = items.map((old, n) => (n === i ? item : old))
    arrange(next)
    writeLocal(deskKey + '.items', next)
    setScore(deskSong(next))
    notify(zh ? '已保存桌面，并按摆放位置重新编曲。' : 'Layout saved. Placement changed the tune.')
  }
  return (
    <div className="td-editor">
      {(input?.kind === 'ticket' || input?.kind === 'invite') && (
        <small>
          {zh ? '已把到访路线或见面时间编成 16 拍。' : 'Your route or meeting time became sixteen beats.'}
        </small>
      )}
      <Desktop
        items={items}
        lang={lang}
        put={place}
        cup={print ?? linked ?? (!latte ? carried?.shape : undefined)}
        latte={latte}
      />
      {items.includes(3) && (carried || print || linked) && (
        <div className="td-tools">
          {carried && !borrowed && (
            <button type="button" onClick={() => stamp(carried.shape)}>
              {zh ? '附上随身杯印' : 'Add my cup imprint'}
            </button>
          )}
          {print && (
            <button type="button" onClick={() => stamp(null)}>
              {zh ? '移除杯印' : 'Remove cup imprint'}
            </button>
          )}
          <small>
            {print
              ? zh
                ? '作品只带杯型，不含纸条或身份。'
                : 'Only cup shape is included.'
              : linked
                ? zh ? '原杯仅供预览。工位会保留这幅拉花和它的旋律。' : 'Only the foam art and melody carry over.'
                : zh ? '作品中使用普通杯型。' : 'The published desk uses a plain cup.'}
          </small>
        </div>
      )}
      <small>
        {zh
          ? '先选物品，再点桌面摆放。桌上的物件会改变旋律。'
          : 'Choose an object and tap a slot. The layout changes the tune.'}
      </small>
      <div className="td-tools td-inventory">
        {names.map((n, i) => (
          <button type="button" key={i} aria-pressed={i === item} onClick={() => choose(i)}>
            <PixelIcon item={i} />
            {n[zh ? 0 : 1]}
          </button>
        ))}
      </div>
      <div className="td-notes">
        {score.notes.map((note, i) => (
          <button
            key={i}
            type="button"
            className={cursor === i ? 'playing' : ''}
            onClick={() => {
              stop()
              setScore({ ...score, notes: score.notes.map((n, j) => (j === i ? (n + 1) % 9 : n)) })
            }}
            aria-label={(zh ? '第 ' + (i + 1) + ' 拍' : 'Step ' + (i + 1)) + ' · ' + note}
          >
            <span style={{ height: note * 9 + 4 + '%' }} />
            {note || '·'}
          </button>
        ))}
      </div>
      <div className="td-tools">
        <button type="button" onClick={listen}>
          {cursor >= 0 ? (zh ? '■ 停止' : '■ Stop') : zh ? '▶ 听一遍' : '▶ Play'} · {score.bpm} BPM
        </button>
        <button
          type="button"
          disabled={!sessions.length}
          onClick={() => {
            stop()
            setScore(deskSong(items, sessions))
            notify(
              zh
                ? '根据最近的专注时长编曲，作品只包含音符和摆设。'
                : 'Based on session length. Only the score and layout leave your device.',
            )
          }}
        >
          {zh ? '用专注节奏编曲' : 'Use focus rhythm'} · {sessions.length}
        </button>
      </div>
      <small role="status">
        {notice ||
          (sessions.length
            ? zh
              ? '点一拍换音，圆点代表休止。'
              : 'Tap a step to change notes. Dots are rests.'
            : zh
              ? '在共享办公室开始一轮专注，就能用它的节奏编曲。'
              : 'Start a focus session to use your own rhythm.')}
      </small>
    </div>
  )
}

export default function TrailDesk(props: Props) {
  const Editor = props.site === 'library' ? Library : Office
  return <Editor key={JSON.stringify(props.input)} {...props} />
}
