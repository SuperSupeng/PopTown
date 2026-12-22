import { imprint as relayImprint } from './trailRelay'
import { useContext, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { CLAY_COLORS, CLAY_PRESETS } from '../../core/clay'
import { BEAD_PALETTE, BEAD_TEMPLATES } from '../../core/perler'
import type { ClaySticker, Lang } from '../../../shared/street'
import { TrailArtSource } from './trailArtSource'
import { paintArt } from './trailArtPaint'
import {
  artGift,
  clamp,
  crop,
  importClay,
  prepareArt,
  readArt,
  scenes,
  stamps,
  type Artwork,
  type ArtSite,
} from './trailArtwork'
import { scoreFor } from './trailScore'
import './trailBenches.css'
import './trailArt.css'

type Props = {
  site: ArtSite
  input?: Record<string, unknown>
  lang: Lang
  onChange: (value: { title: string; text: string; data: Record<string, unknown> }) => void
}
type CanvasProps = {
  art: Artwork
  notes: number[]
  className?: string
  label: string
  touch?: (x: number, y: number, start: boolean) => void
}

function ArtworkCanvas({ art, notes, className, label, touch }: CanvasProps) {
  const photo = art.kind === 'photo'
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, fail] = useState(false)
  useEffect(() => {
    let valid = true
    fail(false)
    void paintArt(canvas.current!, art, notes, () => valid).catch(() => {
      if (valid) fail(true)
    })
    return () => {
      valid = false
    }
  }, [art, notes])
  function point(e: PointerEvent<HTMLCanvasElement>, start: boolean) {
    if (!touch || !e.isPrimary) return
    const el = e.currentTarget
    if (start) el.setPointerCapture(e.pointerId)
    if (!el.hasPointerCapture(e.pointerId)) return
    const r = el.getBoundingClientRect()
    touch(((e.clientX - r.left) * el.width) / r.width, ((e.clientY - r.top) * el.height) / r.height, start)
  }
  return (
    <>
      <canvas
        ref={canvas}
        className={className}
        width={photo ? 600 : 324}
        height={photo ? 386 : 324}
        aria-label={label}
        onPointerDown={touch ? (e) => point(e, true) : undefined}
        onPointerMove={touch ? (e) => point(e, false) : undefined}
      />
      {failed && <small role="status">画面暂不可用 · Preview unavailable</small>}
    </>
  )
}

export function ArtPreview({
  data,
  className = '',
  lang = 'zh',
}: {
  data?: Record<string, unknown>
  className?: string
  lang?: Lang
}) {
  const art = useMemo(() => readArt(data), [data])
  const notes = useMemo(() => scoreFor('vinyl', data).notes, [data])
  if (!art) return null
  return (
    <ArtworkCanvas
      art={art}
      notes={notes}
      className={'trail-art-preview ' + className}
      label={
        art.kind === 'photo'
          ? scenes[art.scene][lang]
          : art.kind === 'beads'
            ? lang === 'zh'
              ? '拼豆'
              : 'Beads'
            : lang === 'zh'
              ? '陶偶'
              : 'Clay'
      }
    />
  )
}

export default function TrailArt(props: Props) {
  return <Workshop key={props.site + JSON.stringify(props.input)} {...props} />
}

function Workshop({ site, input, lang, onChange }: Props) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const { clayShelf, beadGallery } = useContext(TrailArtSource)
  const [seed] = useState(() => {
    const design = prepareArt(site, input)
    const motif = relayImprint(input)
    if (motif && design.kind === 'photo') return { ...design, motif }
    if (motif && design.kind === 'beads') return { ...design, grid: motif }
    return design
  })
  const [art, set] = useState(seed)
  const [undo, save] = useState<Artwork>()
  const [ink, color] = useState<string>(BEAD_PALETTE[0].hex)
  const [mirror, flip] = useState(false)
  const [tool, press] = useState<ClaySticker['kind'] | 'shape'>('shape')
  const anchor = useRef({ x: 0, y: 0, cx: 0, cy: 0 })
  const [source] = useState(input)
  const data = useMemo(() => artGift(art, source), [art, source])
  const title =
    art.kind === 'photo'
      ? scenes[art.scene][lang] + t('明信片', ' postcard')
      : art.kind === 'beads'
        ? t('海湾拼豆', 'Bay beads')
        : t('有表情的泥团', 'A little clay face')
  const text =
    art.kind === 'photo'
      ? t('把这里的一刻，寄给路过的你。', 'A moment from town, for a passerby.')
      : art.kind === 'beads'
        ? t(
            '用 ' + art.grid.filter(Boolean).length + ' 颗豆子拼成。',
            art.grid.filter(Boolean).length + ' little beads.',
          )
        : t(
            '带着 ' + art.stickers.length + ' 枚印记出窑。',
            'Fresh from the kiln with ' + art.stickers.length + ' marks.',
          )
  const publish = useRef(onChange)
  publish.current = onChange
  const imprint = art.kind === 'photo' && art.motif?.some(Boolean)
  const shelf = art.kind === 'clay' ? clayShelf : beadGallery
  useEffect(() => {
    publish.current({ title, text, data })
  }, [title, text, data])
  function commit(next: Artwork) {
    save(art)
    set(next)
  }
  function draw(x: number, y: number, start: boolean) {
    if (start) save(art)
    if (art.kind === 'photo') {
      const rect = crop(art)
      if (start) {
        anchor.current = { x, y, cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2 }
        return
      }
      const a = anchor.current
      set({
        ...art,
        x: Math.round(clamp(a.cx - ((x - a.x) * rect.w) / 560, rect.w / 2, 1670 - rect.w / 2)),
        y: Math.round(clamp(a.cy - ((y - a.y) * rect.h) / 300, rect.h / 2, 941 - rect.h / 2)),
      })
    } else if (art.kind === 'beads') {
      if (x < 0 || y < 0 || x >= 324 || y >= 324) return
      const j = Math.floor(y / 27) * 12,
        i = Math.floor(x / 27)
      set((old) => {
        if (old.kind !== 'beads') return old
        const grid = old.grid.slice()
        grid[j + i] = ink
        if (mirror) grid[j + 11 - i] = ink
        return { ...old, grid }
      })
    } else {
      const dx = (x - 162) / 102,
        dy = (y - 162) / 102
      const dist = Math.hypot(dx, dy)
      const index = (Math.round((Math.atan2(dy, dx) * 12) / Math.PI) + 24) % 24
      if (tool !== 'shape') {
        if (!start || dist > art.radii[index]) return
        const sticker = { kind: tool, id: 's' + art.stickers.length, x: clamp(dx, -1, 1), y: clamp(dy, -1, 1) }
        set({ ...art, stickers: [...art.stickers.slice(-15), sticker] })
      } else {
        const value = Math.round(clamp(dist, 0.45, 1.42) * 100) / 100
        set((old) => {
          if (old.kind !== 'clay') return old
          const radii = old.radii.map((n, i) => {
            const delta = Math.abs(i - index)
            if (!delta) return value
            return delta === 1 || delta === 23 ? Math.round((n + value) * 50) / 100 : n
          })
          return { ...old, radii }
        })
      }
    }
  }

  const hint =
    art.kind === 'photo'
      ? t('拖动照片取景，换一枚邮票再寄出。', 'Drag to frame your shot, then choose a stamp.')
      : art.kind === 'beads'
        ? t(
            '点选颜色，按住拖动拼豆。开镜像可以同时画两侧。',
            'Choose a color and drag to paint. Mirror draws on both sides.',
          )
        : t('拖动边缘捏造型，或挑一枚印章点在陶泥上。', 'Drag the rim to sculpt, or tap the clay with a stamp.')
  const stampNames = {
    eyes: t('眼睛', 'Eyes'),
    smile: t('微笑', 'Smile'),
    blush: t('腮红', 'Blush'),
    flower: t('花', 'Flower'),
    star: t('星', 'Star'),
    crown: t('王冠', 'Crown'),
  }
  return (
    <section className={'trail-art ta-' + art.kind} aria-label={title}>
      <div className="ta-board">
        <ArtworkCanvas className="ta-live" art={art} notes={data.notes} label={title} touch={draw} />
      </div>
      <small>{hint}</small>
      {art.kind === 'photo' ? (
        <>
          <div className="ta-grid">
            {scenes.map((s, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={art.scene === i}
                onClick={() => commit({ ...art, scene: i, x: s.x, y: s.y })}
              >
                {s[lang]}
              </button>
            ))}
          </div>
          <div className="ta-row">
            <button
              type="button"
              aria-label={t('缩小', 'Zoom out')}
              disabled={art.zoom === 0}
              onClick={() => commit({ ...art, zoom: art.zoom - 1 })}
            >
              −
            </button>
            <button
              type="button"
              aria-label={t('放大', 'Zoom in')}
              disabled={art.zoom === 4}
              onClick={() => commit({ ...art, zoom: art.zoom + 1 })}
            >
              ＋
            </button>
            <button type="button" onClick={() => commit({ ...art, filter: (art.filter + 1) % 3 })}>
              {[t('原色', 'Day'), t('暖阳', 'Sunset'), t('蓝调', 'Dusk')][art.filter]}
            </button>
            <button type="button" onClick={() => commit({ ...art, stamp: (art.stamp + 1) % 4, motif: undefined })}>
              {imprint ? t('图案邮票', 'Pattern') : ['♥', '▲', '☾', '★'][art.stamp] + ' ' + t('换邮票', 'Stamp')}
            </button>
            <button type="button" onClick={() => commit({ ...art, left: !art.left })}>
              {t('挪位置', 'Move')}
            </button>
          </div>
        </>
      ) : art.kind === 'beads' ? (
        <>
          <div className="ta-palette">
            {BEAD_PALETTE.map((c) => (
              <button
                type="button"
                key={c.hex}
                title={t(c.nameZh, c.nameEn)}
                aria-label={t(c.nameZh, c.nameEn)}
                aria-pressed={ink === c.hex}
                onClick={() => color(c.hex)}
              >
                <i style={{ background: c.hex }} />
              </button>
            ))}
          </div>
          <div className="ta-row">
            <button type="button" aria-pressed={mirror} onClick={() => flip(!mirror)}>
              {t('镜像', 'Mirror')}
            </button>
            <button type="button" aria-pressed={!ink} onClick={() => color('')}>
              {t('橡皮', 'Eraser')}
            </button>
            {BEAD_TEMPLATES.slice(0, 2).map((p) => (
              <button type="button" key={p.id} onClick={() => commit({ ...art, grid: p.grid.slice() })}>
                {p.name[lang]}
              </button>
            ))}
            <button type="button" onClick={() => commit({ ...art, grid: Array(144).fill('') })}>
              {t('清空', 'Clear')}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="ta-palette">
            {CLAY_COLORS.map((c) => (
              <button
                type="button"
                key={c.hex}
                title={t(c.nameZh, c.nameEn)}
                aria-label={t(c.nameZh, c.nameEn)}
                aria-pressed={art.colorHex === c.hex}
                onClick={() => commit({ ...art, colorHex: c.hex })}
              >
                <i style={{ background: c.hex }} />
              </button>
            ))}
          </div>
          <div className="ta-row">
            <button type="button" aria-pressed={tool === 'shape'} onClick={() => press('shape')}>
              {t('捏', 'Shape')}
            </button>
            {stamps.map((k) => (
              <button type="button" key={k} aria-pressed={tool === k} onClick={() => press(k)}>
                {stampNames[k]}
              </button>
            ))}
          </div>
          <div className="ta-row">
            {Object.values(CLAY_PRESETS).map((p) => (
              <button
                type="button"
                key={p.name.en}
                onClick={() => {
                  commit({ ...art, radii: p.radii.slice() })
                  press('shape')
                }}
              >
                {p.name[lang]}
              </button>
            ))}
            <button type="button" onClick={() => commit({ ...art, stickers: [] })}>
              {t('清印', 'Clear marks')}
            </button>
          </div>
        </>
      )}
      <div className="ta-row">
        <button
          type="button"
          disabled={!undo}
          onClick={() => {
            if (undo) set(undo)
            save(undefined)
          }}
        >
          {t('撤销', 'Undo')}
        </button>
        <button type="button" onClick={() => commit(seed)}>
          {input ? t('恢复来稿', 'Original') : t('重来', 'Reset')}
        </button>
        {art.kind !== 'photo' && (
          <label>
            <select
              aria-label={t('从展架选图案', 'Choose from shelf')}
              disabled={!shelf.length}
              value=""
              onChange={(e) => {
                if (!e.target.value) return
                const item = shelf[Number(e.target.value)]
                if (!item) return
                const picked = 'grid' in item ? readArt({ kind: 'beads', grid: item.grid }) : importClay(item)
                if (picked?.kind === art.kind) commit(picked)
              }}
            >
              <option value="">
                {shelf.length ? t('从展架选图案…', 'Choose from shelf…') : t('展架暂无作品', 'Shelf empty')}
              </option>
              {shelf.map((p, i) => (
                <option value={i} key={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {art.kind !== 'photo' && shelf.length > 0 && (
        <small>
          {t('选中后只复制图案。确认寄出时才会分享。', 'Only the design is copied. Sharing happens when you send.')}
        </small>
      )}
    </section>
  )
}
