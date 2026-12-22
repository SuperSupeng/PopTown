import PetCard from '../game/PetCard'
import { useKeepsakes } from '../game/TownKeepsakes'
import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../core/i18n'
import {
  BEAD_GRID_SIZE,
  BEAD_PALETTE,
  BEAD_TEMPLATES,
  createEmptyBeadGrid,
  renderPerlerKeychainPng,
} from '../core/perler'
import { soundEngine } from '../core/sound'
import type { BeadArtwork, Lang } from '../../shared/street'

type Props = {
  lang: Lang
  authorName: string
  gallery: BeadArtwork[]
  initialGrid?: string[]
  onPublishBead: (title: string, grid: string[], equipLive: boolean) => Promise<void>
  onLikeBead: (id: string) => void
}

export default function PerlerBeadStudio({
  lang,
  authorName,
  gallery,
  initialGrid,
  onPublishBead,
  onLikeBead,
}: Props) {
  const keep = useKeepsakes()
  const [grid, setGrid] = useState<string[]>(() =>
    initialGrid && initialGrid.length === BEAD_GRID_SIZE * BEAD_GRID_SIZE
      ? [...initialGrid]
      : [...BEAD_TEMPLATES[0].grid],
  )
  const [history, setHistory] = useState<string[][]>([])
  const [activeColor, setActiveColor] = useState<string>(BEAD_PALETTE[0].hex)
  const [tool, setTool] = useState<'draw' | 'erase'>('draw')
  const [painting, setPainting] = useState(false)
  const [ironing, setIroning] = useState(false)
  const [fused, setFused] = useState(false)
  const [title, setTitle] = useState('')
  const [pngUrl, setPngUrl] = useState<string | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (pngUrl) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [pngUrl])
  const [tab, setTab] = useState<'craft' | 'gallery'>(() =>
    keep?.featured?.startsWith('bead-') ? 'gallery' : 'craft',
  )
  const [saving, setSaving] = useState(false)

  const placedCount = useMemo(() => grid.filter(Boolean).length, [grid])

  const paintCell = (idx: number, pushHistory = false) => {
    const nextColor = tool === 'erase' ? '' : activeColor
    setGrid((prev) => {
      if (prev[idx] === nextColor) return prev
      if (pushHistory) {
        setHistory((h) => [...h.slice(-14), prev])
      }
      const copy = [...prev]
      copy[idx] = nextColor
      return copy
    })
    setFused(false)
    setPngUrl(null)
  }

  const handleLoadTemplate = (tplGrid: string[], tplName: string) => {
    setHistory((h) => [...h.slice(-14), grid])
    setGrid([...tplGrid])
    setTitle(tplName)
    setFused(false)
    setPngUrl(null)
    soundEngine.playPopSfx(680)
  }

  const handleUndo = () => {
    if (history.length === 0) return
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setGrid(prev)
    setFused(false)
  }

  const handleClear = () => {
    setHistory((h) => [...h.slice(-14), grid])
    setGrid(createEmptyBeadGrid())
    setFused(false)
    setPngUrl(null)
  }

  const handleIronAndWear = async () => {
    if (placedCount === 0 || ironing || saving) return
    setIroning(true)
    soundEngine.playPopSfx(540)
    window.setTimeout(async () => {
      setIroning(false)
      setFused(true)
      soundEngine.playPopSfx(880)
      const cleanTitle = title.trim() || t(lang, `${authorName}的拼豆挂件`, `${authorName}'s Bead Charm`)
      const dataUrl = renderPerlerKeychainPng({ grid, title: cleanTitle, authorName, lang })
      setPngUrl(dataUrl)
      setSaving(true)
      await onPublishBead(cleanTitle, grid, true)
      setSaving(false)
    }, 680)
  }

  return (
    <div className="pt-craft-studio">
      <div className="pt-craft-tabs">
        <button
          type="button"
          className={`pt-chip ${tab === 'craft' ? 'is-active' : ''}`}
          onClick={() => setTab('craft')}
        >
          🧩 {t(lang, '拼豆工作台', 'Pegboard Bench')}
        </button>
        <button
          type="button"
          className={`pt-chip ${tab === 'gallery' ? 'is-active' : ''}`}
          onClick={() => setTab('gallery')}
        >
          🖼️ {t(lang, `街区拼豆墙 (${gallery.length})`, `Street Bead Wall (${gallery.length})`)}
        </button>
      </div>

      {tab === 'craft' ? (
        <>
          {/* 1-click pixel templates */}
          <div className="pt-chip-row">
            {BEAD_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="pt-chip"
                onClick={() => handleLoadTemplate(tpl.grid, lang === 'zh' ? tpl.name.zh : tpl.name.en)}
              >
                {tpl.emoji} {lang === 'zh' ? tpl.name.zh : tpl.name.en}
              </button>
            ))}
          </div>

          {/* Pegboard + Palette side-by-side */}
          <div className="pt-bead-workspace">
            <div
              className={`pt-pegboard ${fused ? 'is-fused' : ''} ${ironing ? 'is-ironing' : ''}`}
              onPointerUp={() => setPainting(false)}
              onPointerLeave={() => setPainting(false)}
            >
              {ironing ? (
                <div className="pt-iron-sweep" aria-hidden="true">
                  🔥
                </div>
              ) : null}
              {grid.map((col, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`pt-peg ${col ? 'has-bead' : ''}`}
                  style={col ? ({ '--bead-col': col } as React.CSSProperties) : undefined}
                  aria-label={`Peg ${idx + 1}`}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    setPainting(true)
                    paintCell(idx, true)
                    soundEngine.playPopSfx(tool === 'erase' ? 320 : 640)
                  }}
                  onPointerEnter={() => {
                    if (painting) paintCell(idx, false)
                  }}
                />
              ))}
            </div>

            <div className="pt-bead-tools">
              <div className="pt-toy-label">{t(lang, '挑豆子颜色', 'Pick Bead Color')}</div>
              <div className="pt-palette-grid">
                {BEAD_PALETTE.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    className={`pt-swatch ${tool === 'draw' && activeColor === swatch.hex ? 'is-active' : ''}`}
                    style={{ background: swatch.hex }}
                    title={lang === 'zh' ? swatch.nameZh : swatch.nameEn}
                    onClick={() => {
                      setTool('draw')
                      setActiveColor(swatch.hex)
                    }}
                  />
                ))}
              </div>
              <div className="pt-chip-row">
                <button
                  type="button"
                  className={`pt-chip ${tool === 'erase' ? 'is-active' : ''}`}
                  onClick={() => setTool((cur) => (cur === 'erase' ? 'draw' : 'erase'))}
                >
                  🧽 {t(lang, '橡皮', 'Eraser')}
                </button>
                <button type="button" className="pt-chip" onClick={handleUndo} disabled={history.length === 0}>
                  ↩ {t(lang, '撤销', 'Undo')}
                </button>
                <button type="button" className="pt-chip" onClick={handleClear}>
                  🗑️ {t(lang, '清空', 'Clear')}
                </button>
              </div>
              <small className="pt-bead-count">
                {t(
                  lang,
                  `已放 ${placedCount} 颗拼豆 · 按住鼠标可连涂`,
                  `${placedCount} beads placed · drag to paint`,
                )}
              </small>
            </div>
          </div>

          <div className="pt-craft-footer">
            <input
              type="text"
              className="pt-input"
              maxLength={24}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, '给你的拼豆挂件起个名字...', 'Name your pixel bead charm...')}
            />
            <button
              type="button"
              className="pt-btn-primary"
              disabled={placedCount === 0 || ironing || saving}
              onClick={() => void handleIronAndWear()}
            >
              🔥{' '}
              {ironing
                ? t(lang, '熨斗滋滋烫豆定型中...', 'Ironing & fusing beads...')
                : t(lang, '熨斗烫豆 · 挂上展示墙并拎上街！', 'Iron & Fuse · Hang & Carry on Street!')}
            </button>
          </div>

          {pngUrl ? (
            <div ref={resultRef} className="pt-result-card">
              <div className="pt-win-row">
                <img src={pngUrl} alt="Fused Bead Keychain" className="pt-keychain-mini" />
                <div>
                  <strong>
                    🎉{' '}
                    {t(lang, '烫豆定型成功！已拎在你的像素小人手里啦', 'Fused! Equipped live in your avatar’s hand!')}
                  </strong>
                  <p>
                    {t(
                      lang,
                      '关掉窗口就能看见你的角色端着你亲手拼的 12×12 图案逛街！',
                      'Close the shop to see your exact 12×12 pixel art live on Main Street!',
                    )}
                  </p>
                  {keep?.enabled && (
                    <button className="pt-chip" onClick={() => setTab('gallery')}>
                      {t(lang, '去展示架唤醒跟宠', 'Find a pet on the shelf')} →
                    </button>
                  )}
                  <a
                    className="pt-btn-secondary"
                    href={pngUrl}
                    download={`poptown-bead-${(title || 'charm').toLowerCase().replace(/\s+/gu, '-')}.png`}
                  >
                    ⬇️ {t(lang, '保存拼豆钥匙扣 PNG', 'Download Keychain PNG')}
                  </a>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className="pt-bead-gallery">
          {keep?.featured?.startsWith('bead-') && !gallery.some((v) => v.id === keep.featured) && (
            <small>{t(lang, '作品已不在展示架上。', 'This work is no longer on display.')}</small>
          )}
          {[...gallery]
            .sort((a, b) => Number(b.id === keep?.featured) - Number(a.id === keep?.featured))
            .map((art) => (
              <div key={art.id} className="pt-gallery-card">
                <div className="pt-mini-bead-grid">
                  {art.grid.map((c, i) => (
                    <span key={i} style={c ? { background: c } : undefined} />
                  ))}
                </div>
                {keep?.featured === art.id && <small>✦ {t(lang, '你在找的作品', 'Featured work')}</small>}
                <strong>{art.title}</strong>
                {keep?.enabled && (
                  <button
                    type="button"
                    className="pt-chip"
                    onClick={() =>
                      keep.adopt(
                        keep.pet?.id === art.id
                          ? null
                          : { title: art.title, grid: art.grid, id: art.id, maker: art.authorName },
                      )
                    }
                  >
                    {keep.pet?.id === art.id
                      ? t(lang, '让它休息', 'Rest pet')
                      : t(lang, '赋予生命 · 跟我走', 'Bring to life')}
                  </button>
                )}
                {keep?.pet?.id === art.id && <PetCard pet={keep.pet} lang={lang} />}
                <div className="pt-gallery-meta">
                  <small>by {art.authorName}</small>
                  <button type="button" className="pt-like-btn" onClick={() => onLikeBead(art.id)}>
                    ❤️ {art.likes}
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
