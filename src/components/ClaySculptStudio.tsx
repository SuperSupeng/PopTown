import PetCard from '../game/PetCard'
import { clayPet } from '../game/keepsakes'
import { useKeepsakes } from '../game/TownKeepsakes'
import { useEffect, useRef, useState } from 'react'
import {
  CLAY_COLORS,
  CLAY_POINTS,
  CLAY_PRESETS,
  createDefaultClayRadii,
  drawClayPiece,
  renderClayPhotoPng,
} from '../core/clay'
import { t } from '../core/i18n'
import { soundEngine } from '../core/sound'
import type { ClaySculpture, ClaySticker, Lang, LiveClayTable } from '../../shared/street'

type Props = {
  lang: Lang
  makerName: string
  liveClay: LiveClayTable
  shelf: ClaySculpture[]
  onSyncCoopClay: (patch: { radii: number[]; colorHex: string; stickers: ClaySticker[]; glazeFired: boolean }) => void
  onFireClay: (payload: {
    title: string
    radii: number[]
    colorHex: string
    stickers: ClaySticker[]
    makers: string[]
    isCoop: boolean
  }) => Promise<void>
  onLikeClay: (id: string) => void
}

type ToolMode = 'pinch' | 'wheel' | ClaySticker['kind']

const STICKER_TOOLS: Array<{ id: ClaySticker['kind']; emoji: string; zh: string; en: string }> = [
  { id: 'eyes', emoji: '👀', zh: '萌眼', en: 'Eyes' },
  { id: 'blush', emoji: '😊', zh: '腮红', en: 'Blush' },
  { id: 'smile', emoji: '👄', zh: '微笑', en: 'Smile' },
  { id: 'flower', emoji: '🌸', zh: '小花', en: 'Flower' },
  { id: 'star', emoji: '⭐', zh: '星星', en: 'Star' },
  { id: 'crown', emoji: '👑', zh: '皇冠', en: 'Crown' },
]

function ShelfPreview({ piece }: { piece: ClaySculpture }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const cvs = ref.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, cvs.width, cvs.height)
    drawClayPiece(ctx, {
      cx: cvs.width / 2,
      cy: cvs.height / 2 + 4,
      baseRadius: 34,
      radii: piece.radii,
      colorHex: piece.colorHex,
      glazeFired: true,
      stickers: piece.stickers,
      showWheel: false,
    })
  }, [piece])
  return <canvas ref={ref} width={112} height={106} className="pt-clay-thumb" />
}

export default function ClaySculptStudio({
  lang,
  makerName,
  liveClay,
  shelf,
  onSyncCoopClay,
  onFireClay,
  onLikeClay,
}: Props) {
  const keep = useKeepsakes()
  const [mode, setMode] = useState<'coop' | 'solo'>('coop')
  const [tab, setTab] = useState<'bench' | 'shelf'>(() => (keep?.featured?.startsWith('clay-') ? 'shelf' : 'bench'))
  const [tool, setTool] = useState<ToolMode>('pinch')
  const [title, setTitle] = useState('')
  const [firing, setFiring] = useState(false)
  const [pngUrl, setPngUrl] = useState<string | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (pngUrl) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [pngUrl])

  // Solo state (used when mode === 'solo')
  const [soloRadii, setSoloRadii] = useState<number[]>(createDefaultClayRadii)
  const [soloColor, setSoloColor] = useState<string>(CLAY_COLORS[2].hex)
  const [soloStickers, setSoloStickers] = useState<ClaySticker[]>([
    { id: 'init-e', kind: 'eyes', x: 0, y: -0.08 },
    { id: 'init-s', kind: 'smile', x: 0, y: 0.14 },
  ])
  const [soloFired, setSoloFired] = useState(false)

  // Local mirror for crisp 60fps sculpting in co-op mode
  const [coopRadii, setCoopRadii] = useState<number[]>(() => [...liveClay.radii])
  const [coopColor, setCoopColor] = useState<string>(liveClay.colorHex)
  const [coopStickers, setCoopStickers] = useState<ClaySticker[]>(() => [...liveClay.stickers])
  const [coopFired, setCoopFired] = useState<boolean>(liveClay.glazeFired)

  const draggingRef = useRef(false)
  const lastSyncAtRef = useRef(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  // Pull incoming co-op updates from other players on the shared clay table!
  useEffect(() => {
    if (!draggingRef.current) {
      setCoopRadii([...liveClay.radii])
      setCoopColor(liveClay.colorHex)
      setCoopStickers([...liveClay.stickers])
      setCoopFired(liveClay.glazeFired)
    }
  }, [liveClay])

  const radii = mode === 'coop' ? coopRadii : soloRadii
  const colorHex = mode === 'coop' ? coopColor : soloColor
  const stickers = mode === 'coop' ? coopStickers : soloStickers
  const glazeFired = mode === 'coop' ? coopFired : soloFired

  const commitState = (
    next: { radii: number[]; colorHex: string; stickers: ClaySticker[]; glazeFired: boolean },
    forceSync = false,
  ) => {
    if (mode === 'coop') {
      setCoopRadii(next.radii)
      setCoopColor(next.colorHex)
      setCoopStickers(next.stickers)
      setCoopFired(next.glazeFired)
      const now = Date.now()
      if (forceSync || now - lastSyncAtRef.current > 85) {
        lastSyncAtRef.current = now
        onSyncCoopClay(next)
      }
    } else {
      setSoloRadii(next.radii)
      setSoloColor(next.colorHex)
      setSoloStickers(next.stickers)
      setSoloFired(next.glazeFired)
    }
  }

  // Redraw interactive 3D-shaded clay canvas
  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, cvs.width, cvs.height)

    // Warm sunlit pottery backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, cvs.height)
    bg.addColorStop(0, firing ? '#FF9852' : '#FFF8EB')
    bg.addColorStop(1, firing ? '#FFE299' : '#EFE0C6')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, cvs.width, cvs.height)

    drawClayPiece(ctx, {
      cx: cvs.width / 2,
      cy: cvs.height / 2 - 4,
      baseRadius: 92,
      radii,
      colorHex,
      glazeFired,
      stickers,
      showWheel: true,
    })
  }, [radii, colorHex, glazeFired, stickers, firing])

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cvs = canvasRef.current!
    const rect = cvs.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * cvs.width
    const y = ((e.clientY - rect.top) / rect.height) * cvs.height
    const cx = cvs.width / 2
    const cy = cvs.height / 2 - 4
    return { dx: x - cx, dy: y - cy, baseR: 92 }
  }

  const sculptAt = (dx: number, dy: number, baseR: number) => {
    const distNorm = Math.max(0.48, Math.min(1.38, Math.hypot(dx, dy) / baseR))
    const angle = Math.atan2(dy, dx)
    const applyDeform = (arr: number[], targetAngle: number) => {
      let norm = targetAngle / (Math.PI * 2)
      if (norm < 0) norm += 1
      const centerIdx = norm * CLAY_POINTS
      return arr.map((r, i) => {
        let diff = Math.abs(i - centerIdx)
        diff = Math.min(diff, CLAY_POINTS - diff)
        if (diff > 3.2) return r
        const falloff = Math.cos((diff / 3.2) * (Math.PI / 2))
        const blended = r + (distNorm - r) * falloff * 0.42
        return Number(Math.max(0.48, Math.min(1.38, blended)).toFixed(3))
      })
    }

    let nextRadii = applyDeform(radii, angle)
    if (tool === 'wheel') {
      // Mirror horizontally across the Y-axis for effortless symmetrical pottery throwing!
      const mirroredAngle = Math.atan2(dy, -dx)
      nextRadii = applyDeform(nextRadii, mirroredAngle)
    }

    commitState({ radii: nextRadii, colorHex, stickers, glazeFired: false })
    setPngUrl(null)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const { dx, dy, baseR } = getPointerCoords(e)
    if (tool === 'pinch' || tool === 'wheel') {
      draggingRef.current = true
      sculptAt(dx, dy, baseR)
    } else {
      // Stamp cute clay sticker onto surface!
      const nx = Math.max(-0.85, Math.min(0.85, dx / baseR))
      const ny = Math.max(-0.85, Math.min(0.85, dy / baseR))
      const nextStickers: ClaySticker[] = [
        ...stickers.slice(-11),
        { id: `st-${Date.now()}`, kind: tool, x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) },
      ]
      soundEngine.playPopSfx(760)
      commitState({ radii, colorHex, stickers: nextStickers, glazeFired: false }, true)
      setPngUrl(null)
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return
    if (tool !== 'pinch' && tool !== 'wheel') return
    const { dx, dy, baseR } = getPointerCoords(e)
    sculptAt(dx, dy, baseR)
  }

  const handlePointerUp = () => {
    if (!draggingRef.current) return
    draggingRef.current = false
    if (mode === 'coop') {
      onSyncCoopClay({ radii, colorHex, stickers, glazeFired })
    }
  }

  const handleApplyPreset = (presetKey: keyof typeof CLAY_PRESETS) => {
    const p = CLAY_PRESETS[presetKey]
    soundEngine.playPopSfx(580)
    commitState({ radii: [...p.radii], colorHex, stickers: [], glazeFired: false }, true)
    setPngUrl(null)
  }

  const handleKilnFire = async () => {
    if (firing) return
    setFiring(true)
    soundEngine.playPopSfx(520)
    window.setTimeout(async () => {
      setFiring(false)
      soundEngine.playPopSfx(900)
      commitState({ radii, colorHex, stickers, glazeFired: true }, true)
      const makers =
        mode === 'coop' ? Array.from(new Set([...liveClay.collaborators, makerName])).slice(0, 4) : [makerName]
      const cleanTitle = title.trim() || t(lang, `${makers[0]}的陶土小怪`, `${makers[0]}'s Clay Buddy`)
      const dataUrl = renderClayPhotoPng({ title: cleanTitle, makers, radii, colorHex, stickers, lang })
      setPngUrl(dataUrl)
      await onFireClay({
        title: cleanTitle,
        radii,
        colorHex,
        stickers,
        makers,
        isCoop: mode === 'coop',
      })
    }, 760)
  }

  return (
    <div className="pt-craft-studio">
      <div className="pt-craft-tabs">
        <button
          type="button"
          className={`pt-chip ${tab === 'bench' ? 'is-active' : ''}`}
          onClick={() => setTab('bench')}
        >
          🏺 {t(lang, '泥塑工作台', 'Sculpting Bench')}
        </button>
        <button
          type="button"
          className={`pt-chip ${tab === 'shelf' ? 'is-active' : ''}`}
          onClick={() => setTab('shelf')}
        >
          🪵 {t(lang, `出窑作品架 (${shelf.length})`, `Kiln Shelf (${shelf.length})`)}
        </button>
        {tab === 'bench' ? (
          <div className="pt-mode-pill">
            <button
              type="button"
              className={`pt-chip ${mode === 'coop' ? 'is-active' : ''}`}
              onClick={() => setMode('coop')}
            >
              🤝 {t(lang, '同桌合捏', 'Co-op Table')}
            </button>
            <button
              type="button"
              className={`pt-chip ${mode === 'solo' ? 'is-active' : ''}`}
              onClick={() => setMode('solo')}
            >
              🧘 {t(lang, '独享泥块', 'Solo Clay')}
            </button>
          </div>
        ) : null}
      </div>

      {tab === 'bench' ? (
        <>
          {mode === 'coop' ? (
            <div className="pt-coop-banner">
              <span>
                🤝{' '}
                {t(
                  lang,
                  '多人实时同步泥台：任意打开此店的邻居都在一起捏这块泥！',
                  'Live Co-op Table: everyone in the studio sculpts this clay together in real time!',
                )}
              </span>
              {liveClay.updatedBy ? (
                <small>{t(lang, `最近动手：${liveClay.updatedBy}`, `Last pinched by ${liveClay.updatedBy}`)}</small>
              ) : null}
            </div>
          ) : null}

          <div className="pt-clay-workspace">
            <div className={`pt-clay-stage ${firing ? 'is-firing' : ''}`}>
              <canvas
                ref={canvasRef}
                width={320}
                height={270}
                className="pt-clay-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
              <div className="pt-clay-hint">
                {tool === 'pinch'
                  ? t(
                      lang,
                      '👆 按住泥块边缘拖拉，捏出任意怪可爱形状',
                      '👆 Drag the clay edge to pinch & pull into any shape',
                    )
                  : tool === 'wheel'
                    ? t(
                        lang,
                        '🎡 陶轮对称拉坯中：拉一边，另一边自动对称',
                        '🎡 Symmetry wheel active: sculpts both sides smoothly',
                      )
                    : t(lang, '✨ 点击泥块表面贴上装饰贴件', '✨ Tap on the clay surface to stamp this decoration')}
              </div>
            </div>

            <div className="pt-clay-tools">
              <div className="pt-toy-label">{t(lang, '1. 塑形方式', '1. Sculpt Mode')}</div>
              <div className="pt-chip-row">
                <button
                  type="button"
                  className={`pt-chip ${tool === 'pinch' ? 'is-active' : ''}`}
                  onClick={() => setTool('pinch')}
                >
                  🤏 {t(lang, '自由捏泥', 'Free Pinch')}
                </button>
                <button
                  type="button"
                  className={`pt-chip ${tool === 'wheel' ? 'is-active' : ''}`}
                  onClick={() => setTool('wheel')}
                >
                  🎡 {t(lang, '陶轮拉坯', 'Wheel')}
                </button>
              </div>

              <div className="pt-toy-label">{t(lang, '2. 贴萌眼与装饰', '2. Stamp Face & Decor')}</div>
              <div className="pt-chip-row">
                {STICKER_TOOLS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`pt-chip ${tool === st.id ? 'is-active' : ''}`}
                    onClick={() => setTool(st.id)}
                  >
                    {st.emoji} {lang === 'zh' ? st.zh : st.en}
                  </button>
                ))}
              </div>

              <div className="pt-toy-label">{t(lang, '3. 选陶土 / 釉色', '3. Clay Glaze')}</div>
              <div className="pt-palette-grid">
                {CLAY_COLORS.map((col) => (
                  <button
                    key={col.hex}
                    type="button"
                    className={`pt-swatch ${colorHex === col.hex ? 'is-active' : ''}`}
                    style={{ background: col.hex }}
                    title={lang === 'zh' ? col.nameZh : col.nameEn}
                    onClick={() => commitState({ radii, colorHex: col.hex, stickers, glazeFired: false }, true)}
                  />
                ))}
              </div>

              <div className="pt-toy-label">{t(lang, '重塑起步胚体', 'Reset Clay Shape')}</div>
              <div className="pt-chip-row">
                {(Object.keys(CLAY_PRESETS) as Array<keyof typeof CLAY_PRESETS>).map((key) => (
                  <button key={key} type="button" className="pt-chip" onClick={() => handleApplyPreset(key)}>
                    {CLAY_PRESETS[key].emoji} {lang === 'zh' ? CLAY_PRESETS[key].name.zh : CLAY_PRESETS[key].name.en}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-craft-footer">
            <input
              type="text"
              className="pt-input"
              maxLength={24}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, '给这件泥塑起个灵魂名字...', 'Give your ceramic piece a name...')}
            />
            <button type="button" className="pt-btn-primary" disabled={firing} onClick={() => void handleKilnFire()}>
              🔥{' '}
              {firing
                ? t(lang, '入窑 1200°C 上釉烧制中...', 'Firing in kiln...')
                : t(lang, '入窑烧制 · 摆上作品架 & 拿走小陶偶！', 'Fire in Kiln · Display & Equip!')}
            </button>
          </div>

          {pngUrl ? (
            <div ref={resultRef} className="pt-result-card">
              <div className="pt-win-row">
                <img src={pngUrl} alt="Fired Clay Sculpture" className="pt-keychain-mini" />
                <div>
                  <strong>
                    🎉{' '}
                    {t(
                      lang,
                      '出窑啦！高光釉面亮晶晶，已摆上全街陶艺架',
                      'Out of the kiln! Glossy glaze applied & displayed on the shelf!',
                    )}
                  </strong>
                  <p>
                    {t(
                      lang,
                      '同时送你一枚「手捏陶瓷小怪兽」手持物，可以直接带回街上显摆～',
                      'Unlocked "Kiln-Fired Clay Buddy" in your hand on Main Street!',
                    )}
                  </p>
                  {keep?.enabled && (
                    <button className="pt-chip" onClick={() => setTab('shelf')}>
                      {t(lang, '去展示架唤醒跟宠', 'Find a pet on the shelf')} →
                    </button>
                  )}
                  <a
                    className="pt-btn-secondary"
                    href={pngUrl}
                    download={`poptown-clay-${(title || 'sculpture').toLowerCase().replace(/\s+/gu, '-')}.png`}
                  >
                    ⬇️ {t(lang, '保存陶瓷写真 PNG', 'Download Ceramic Photo PNG')}
                  </a>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className="pt-bead-gallery">
          {keep?.featured?.startsWith('clay-') && !shelf.some((v) => v.id === keep.featured) && (
            <small>{t(lang, '作品已不在展示架上。', 'This work is no longer on display.')}</small>
          )}
          {[...shelf]
            .sort((a, b) => Number(b.id === keep?.featured) - Number(a.id === keep?.featured))
            .map((piece) => (
              <div key={piece.id} className="pt-gallery-card">
                <ShelfPreview piece={piece} />
                {keep?.featured === piece.id && <small>✦ {t(lang, '你在找的作品', 'Featured work')}</small>}
                <strong>{piece.title}</strong>
                {keep?.enabled && (
                  <button
                    type="button"
                    className="pt-chip"
                    onClick={() =>
                      keep.adopt(
                        keep.pet?.id === piece.id
                          ? null
                          : { ...clayPet(piece), id: piece.id, maker: piece.makers.join(' & ') },
                      )
                    }
                  >
                    {keep.pet?.id === piece.id
                      ? t(lang, '让它休息', 'Rest pet')
                      : t(lang, '赋予生命 · 跟我走', 'Bring to life')}
                  </button>
                )}
                {keep?.pet?.id === piece.id && <PetCard pet={keep.pet} lang={lang} />}
                <div className="pt-gallery-meta">
                  <small>by {piece.makers.join(' & ')}</small>
                  <button type="button" className="pt-like-btn" onClick={() => onLikeClay(piece.id)}>
                    ❤️ {piece.likes}
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
