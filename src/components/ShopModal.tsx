import { CupLaunch, TrailLaunch } from '../game/TownKeepsakes'
import { useEffect, useMemo, useRef, useState } from 'react'
import { pickText, t } from '../core/i18n'
import { GACHA_POOL_IDS, getPocketItem } from '../core/pocket'
import { renderPolaroidPng, type PolaroidBackdrop } from '../core/polaroid'
import { generateShopkeeperReply } from '../core/shop-plugin'
import { soundEngine, VINYL_TRACKS, type VinylTrackId } from '../core/sound'
import type {
  BeadArtwork,
  ClaySculpture,
  ClaySticker,
  Lang,
  LiveClayTable,
  ShopPlugin,
  TownActor,
  WishLantern,
} from '../../shared/street'
import ClaySculptStudio from './ClaySculptStudio'
import ModalDialog from './ModalDialog'
import PerlerBeadStudio from './PerlerBeadStudio'

type Props = {
  shop: ShopPlugin | null
  street?: 'main' | 'west' | 'town'
  lang: Lang
  me: TownActor
  actors: TownActor[]
  wishes: WishLantern[]
  beadGallery: BeadArtwork[]
  clayShelf: ClaySculpture[]
  liveClay: LiveClayTable
  collectedIds: Set<string>
  onClose: () => void
  onCollectItem: (itemId: string, equipImmediately?: boolean) => void
  onSayBubble: (text: string) => void
  onEmote: (emoji: string) => void
  onHangWish: (text: string, color: WishLantern['color']) => Promise<void>
  onPublishBead: (title: string, grid: string[], equipLive: boolean) => Promise<void>
  onLikeBead: (id: string) => void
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

type ChatLine = { from: 'keeper' | 'you'; text: string }

const COFFEE_ROASTS = [
  { id: 'ethiopia', zh: '水洗耶加雪菲', en: 'Washed Yirgacheffe' },
  { id: 'colombia', zh: '蜜处理粉红波旁', en: 'Pink Bourbon Honey' },
  { id: 'yunnan', zh: '云南日晒小粒', en: 'Yunnan Sun-Dried' },
]

const COFFEE_BASES = [
  { id: 'coconut', itemId: 'iced_latte', zh: '海风冰生椰 🥥', en: 'Iced Coconut 🥥' },
  { id: 'pourover', itemId: 'hot_pourover', zh: '手冲热萃 ☕', en: 'Hot Pour-Over ☕' },
]

const SLEEVE_PROMPTS = [
  {
    zh: '「如果明天可以瞬移到一座城市喝咖啡，你会去哪？」',
    en: '“If you could teleport to any city for tomorrow’s coffee, where?”',
  },
  {
    zh: '「最近让你嘴角上扬的一件超小事是什么？」',
    en: '“What tiny thing made you smile this week?”',
  },
  {
    zh: '「如果你在 PopTown 开一家店，你会卖什么怪东西？」',
    en: '“If you opened a shop on Main Street, what oddity would you sell?”',
  },
]

export default function ShopModal({
  shop,
  street = 'main',
  lang,
  me,
  actors,
  wishes,
  beadGallery,
  clayShelf,
  liveClay,
  collectedIds,
  onClose,
  onCollectItem,
  onSayBubble,
  onEmote,
  onHangWish,
  onPublishBead,
  onLikeBead,
  onSyncCoopClay,
  onFireClay,
  onLikeClay,
}: Props) {
  const [chat, setChat] = useState<ChatLine[]>([])
  const [inputText, setInputText] = useState('')
  const [replying, setReplying] = useState(false)

  // Coffee bar state
  const [roast, setRoast] = useState(COFFEE_ROASTS[0].id)
  const [base, setBase] = useState(COFFEE_BASES[0].id)
  const [brewedSleeve, setBrewedSleeve] = useState<string | null>(null)

  // Vinyl state
  const [playingTrack, setPlayingTrack] = useState<VinylTrackId | null>(() => soundEngine.getPlayingTrack())

  // Polaroid state
  const [backdrop, setBackdrop] = useState<PolaroidBackdrop>('main_street')
  const [buddyId, setBuddyId] = useState<string>('')
  const [caption, setCaption] = useState('')
  const [polaroidUrl, setPolaroidUrl] = useState<string | null>(null)
  const [snapping, setSnapping] = useState(false)

  // Gacha state
  const [spinning, setSpinning] = useState(false)
  const [gachaWinId, setGachaWinId] = useState<string | null>(null)

  // Pixel Arcade Star Catcher mini-game state
  const [arcadeRunning, setArcadeRunning] = useState(false)
  const [arcadeTime, setArcadeTime] = useState(20)
  const [arcadeScore, setArcadeScore] = useState(0)
  const [arcadeBest, setArcadeBest] = useState(0)
  const [arcadeTargets, setArcadeTargets] = useState<
    Array<{ id: number; x: number; y: number; kind: 'star' | 'gold' | 'cloud' }>
  >([])
  const nextTargetId = useRef(1)

  // Sakura Tea Wish Wall state
  const [wishText, setWishText] = useState('')
  const [wishColor, setWishColor] = useState<WishLantern['color']>('sakura')
  const [wishSaving, setWishSaving] = useState(false)

  useEffect(() => {
    if (!shop) return
    setChat([{ from: 'keeper', text: pickText(lang, shop.shopkeeper.greeting) }])
    setInputText('')
    setBrewedSleeve(null)
    setPolaroidUrl(null)
    setGachaWinId(null)
    setArcadeRunning(false)
    setArcadeTargets([])
    setPlayingTrack(soundEngine.getPlayingTrack())
  }, [shop, lang])

  // Arcade timer loop
  useEffect(() => {
    if (!arcadeRunning) return
    const timer = window.setInterval(() => {
      setArcadeTime((prev) => {
        if (prev <= 1) {
          setArcadeRunning(false)
          setArcadeTargets([])
          return 0
        }
        return prev - 1
      })
    }, 1000)

    const spawner = window.setInterval(() => {
      setArcadeTargets((prev) => {
        const next = prev.slice(-4)
        const r = Math.random()
        const kind = r > 0.8 ? 'gold' : r < 0.2 ? 'cloud' : 'star'
        next.push({
          id: nextTargetId.current++,
          x: 12 + Math.random() * 76,
          y: 16 + Math.random() * 68,
          kind,
        })
        return next
      })
    }, 620)

    return () => {
      window.clearInterval(timer)
      window.clearInterval(spawner)
    }
  }, [arcadeRunning])

  useEffect(() => {
    if (!arcadeRunning && arcadeScore > 0) {
      setArcadeBest((b) => Math.max(b, arcadeScore))
      if (arcadeScore >= 8) {
        onCollectItem('arcade_crown', true)
        onEmote('👑')
        onSayBubble(
          t(
            lang,
            `我在像素游乐亭拿到 ${arcadeScore} 分，赢走街头皇冠啦！👑`,
            `Scored ${arcadeScore} at Pixel Arcade & won the Crown! 👑`,
          ),
        )
      }
    }
  }, [arcadeRunning, arcadeScore, lang, onCollectItem, onEmote, onSayBubble])

  const buddyCandidates = useMemo(() => actors.filter((a) => a.id !== me.id).slice(0, 8), [actors, me.id])

  if (!shop) {
    return (
      <ModalDialog open={false} onClose={onClose} title="">
        <div />
      </ModalDialog>
    )
  }

  const handleSendChat = async (textToSend: string) => {
    const clean = textToSend.trim()
    if (!clean || replying) return
    setChat((prev) => [...prev, { from: 'you', text: clean }])
    setInputText('')
    setReplying(true)
    const reply = await generateShopkeeperReply({
      shop,
      lang,
      visitorName: me.name,
      visitorMessage: clean,
      equippedHat: me.equippedHat,
      equippedHandheld: me.equippedHandheld,
    })
    setChat((prev) => [...prev, { from: 'keeper', text: reply }])
    setReplying(false)
  }

  const handleQuickOption = (optId: string) => {
    const opt = shop.shopkeeper.dialogueOptions.find((o) => o.id === optId)
    if (!opt) return
    setChat((prev) => [
      ...prev,
      { from: 'you', text: pickText(lang, opt.label) },
      { from: 'keeper', text: pickText(lang, opt.reply) },
    ])
    if (opt.grantItemId) {
      onCollectItem(opt.grantItemId, true)
      soundEngine.playPopSfx(740)
    }
    if (opt.bubble) {
      onSayBubble(pickText(lang, opt.bubble))
    }
  }

  const handleBrewCoffee = () => {
    const chosenBase = COFFEE_BASES.find((b) => b.id === base) || COFFEE_BASES[0]
    const chosenRoast = COFFEE_ROASTS.find((r) => r.id === roast) || COFFEE_ROASTS[0]
    const sleeve = SLEEVE_PROMPTS[Math.floor(Math.random() * SLEEVE_PROMPTS.length)]
    setBrewedSleeve(lang === 'zh' ? sleeve.zh : sleeve.en)
    onCollectItem(chosenBase.itemId, true)
    window.dispatchEvent(new CustomEvent('town:completed', { detail: 'coffee' }))
    soundEngine.playPopSfx(680)
    onEmote('☕')
    onSayBubble(
      lang === 'zh'
        ? `端着${chosenRoast.zh}${chosenBase.zh}逛${street !== 'main' ? '西街' : '主街'}！`
        : `Strolling with ${chosenRoast.en} · ${chosenBase.en}!`,
    )
  }

  const handleToggleVinyl = (trackId: VinylTrackId) => {
    if (playingTrack === trackId) {
      soundEngine.stopTrack()
      setPlayingTrack(null)
    } else {
      soundEngine.playTrack(trackId)
      setPlayingTrack(trackId)
      onCollectItem('vinyl_disc', false)
      onEmote('🎵')
      const meta = VINYL_TRACKS.find((tr) => tr.id === trackId)
      if (meta) {
        onSayBubble(
          lang === 'zh'
            ? `正在晚风唱片行听《${meta.title.zh}》🎵`
            : `Spinning "${meta.title.en}" at Nightbreeze Vinyl 🎵`,
        )
      }
    }
  }

  const handleSnapPolaroid = async () => {
    setSnapping(true)
    soundEngine.playPopSfx(880)
    const buddy = buddyCandidates.find((a) => a.id === buddyId)
    const url = await renderPolaroidPng({
      residentName: me.name,
      residentAvatar: me.avatar,
      equippedHat: me.equippedHat,
      equippedHandheld: me.equippedHandheld,
      buddyName: buddy?.name,
      buddyAvatar: buddy?.avatar,
      buddyHat: buddy?.equippedHat,
      backdrop,
      caption,
      lang,
    })
    setPolaroidUrl(url)
    setSnapping(false)
    onCollectItem('stamp_polaroid', false)
    onEmote('📸')
    onSayBubble(t(lang, '在 SnapBox 洗出了一张像素拍立得！📸', 'Just developed a retro Polaroid at SnapBox! 📸'))
  }

  const handleTwistGacha = () => {
    if (spinning) return
    setSpinning(true)
    setGachaWinId(null)
    soundEngine.playPopSfx(520)
    window.setTimeout(() => {
      // Favor uncollected items so players feel rewarded quickly!
      const uncollected = GACHA_POOL_IDS.filter((id) => !collectedIds.has(id))
      const pool = uncollected.length > 0 ? uncollected : GACHA_POOL_IDS
      const picked = pool[Math.floor(Math.random() * pool.length)]
      setGachaWinId(picked)
      setSpinning(false)
      onCollectItem(picked, true)
      soundEngine.playPopSfx(840)
      const item = getPocketItem(picked)
      if (item) {
        onEmote(item.emoji)
        onSayBubble(
          lang === 'zh'
            ? `扭蛋机出货！「${item.name.zh}」直接戴上逛街 ${item.emoji}`
            : `Pulled "${item.name.en}" from Oddities Gacha! ${item.emoji}`,
        )
      }
    }, 680)
  }

  const handleStartArcade = () => {
    setArcadeScore(0)
    setArcadeTime(20)
    setArcadeTargets([])
    setArcadeRunning(true)
    soundEngine.playPopSfx(620)
  }

  const handleHitTarget = (id: number, kind: 'star' | 'gold' | 'cloud') => {
    setArcadeTargets((prev) => prev.filter((item) => item.id !== id))
    if (kind === 'cloud') {
      setArcadeScore((s) => Math.max(0, s - 1))
      soundEngine.playPopSfx(240)
    } else if (kind === 'gold') {
      setArcadeScore((s) => s + 2)
      soundEngine.playPopSfx(940)
    } else {
      setArcadeScore((s) => s + 1)
      soundEngine.playPopSfx(740)
    }
  }

  const handleSubmitWish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!wishText.trim() || wishSaving) return
    setWishSaving(true)
    await onHangWish(wishText.trim(), wishColor)
    setWishText('')
    setWishSaving(false)
    onCollectItem('sakura_pin', true)
    window.dispatchEvent(new CustomEvent('town:completed', { detail: 'tea' }))
    soundEngine.playPopSfx(780)
    onEmote('🏮')
    onSayBubble(t(lang, '在樱花茶室挂上了一盏发光心愿灯 🏮', 'Hung a glowing wish lantern at Sakura Tea 🏮'))
  }

  const gachaWonItem = getPocketItem(gachaWinId)
  const portrait =
    street !== 'main' &&
    (shop.id === 'sunbeam-coffee' ? '69 839 152 152' : shop.id === 'nightbreeze-vinyl' ? '62 1116 156 156' : null)

  return (
    <ModalDialog
      open={Boolean(shop)}
      onClose={onClose}
      title={pickText(lang, shop.name)}
      kicker={
        street === 'town'
          ? t(lang, 'POPTOWN 樱花海湾', 'POPTOWN CHERRY BAY')
          : street === 'west'
            ? t(lang, 'POPTOWN 西街小店', 'POPTOWN WEST STREET')
            : t(lang, 'POPTOWN 主街小店', 'POPTOWN MAIN STREET SHOP')
      }
      icon={shop.facade.icon}
      accentHex={shop.facade.accentHex}
      wide
    >
      {(shop.toy === 'coffee_bar' || shop.toy === 'clay_studio') && (
        <CupLaunch make={shop.toy === 'clay_studio'} lang={lang} leave={onClose} />
      )}
      <TrailLaunch locationId={shop.id} lang={lang} leave={onClose} />
      <div className="pt-shop-grid">
        {/* LEFT COLUMN: PLAYABLE SHOP TOY */}
        <section className="pt-shop-toy-card">
          <p className="pt-shop-tagline">{pickText(lang, shop.tagline)}</p>

          {/* 1. SUNBEAM POUR-OVER */}
          {shop.toy === 'coffee_bar' ? (
            <div className="pt-toy-box">
              <div className="pt-toy-label">{t(lang, '1. 选一款今日咖啡豆', '1. Pick Today’s Roast')}</div>
              <div className="pt-chip-row">
                {COFFEE_ROASTS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`pt-chip ${roast === r.id ? 'is-active' : ''}`}
                    onClick={() => setRoast(r.id)}
                  >
                    {lang === 'zh' ? r.zh : r.en}
                  </button>
                ))}
              </div>
              <div className="pt-toy-label">
                {t(lang, '2. 选冲煮方式（将直接端在手里逛街）', '2. Choose Style (Equipped Live on Map!)')}
              </div>
              <div className="pt-chip-row">
                {COFFEE_BASES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`pt-chip ${base === b.id ? 'is-active' : ''}`}
                    onClick={() => setBase(b.id)}
                  >
                    {lang === 'zh' ? b.zh : b.en}
                  </button>
                ))}
              </div>
              <button type="button" className="pt-btn-primary" onClick={handleBrewCoffee}>
                ☕{' '}
                {t(
                  lang,
                  '现冲一杯并端在手里',
                  street !== 'main' ? 'Brew & Carry on West Street' : 'Brew & Carry on Main Street',
                )}
              </button>
              {brewedSleeve ? (
                <div className="pt-result-card">
                  <strong>{t(lang, '✨ 你的杯套灵感签', '✨ Your Cup-Sleeve Icebreaker')}</strong>
                  <p>{brewedSleeve}</p>
                  <small>
                    {t(
                      lang,
                      '已自动装备到右手！关掉窗口就能看见小人端着咖啡逛街。',
                      'Equipped in your hand! Close to see your avatar holding it.',
                    )}
                  </small>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 2. NIGHTBREEZE VINYL */}
          {shop.toy === 'vinyl_deck' ? (
            <div className="pt-toy-box">
              <div className="pt-vinyl-stage">
                <div className={`pt-vinyl-record ${playingTrack ? 'is-spinning' : ''}`}>
                  <div className="pt-vinyl-label" />
                </div>
                <div className="pt-vinyl-meta">
                  <strong>
                    {playingTrack
                      ? pickText(lang, VINYL_TRACKS.find((tr) => tr.id === playingTrack)!.title)
                      : t(lang, '唱针待命中 · 点一首歌吧', 'Needle Ready · Pick a Groove')}
                  </strong>
                  <p>
                    {t(
                      lang,
                      '纯 Web Audio 实时合成复古旋律，随时开关',
                      'Live synthesized Web Audio chiptune & lo-fi — opt-in anytime',
                    )}
                  </p>
                </div>
              </div>
              <div className="pt-track-list">
                {VINYL_TRACKS.map((track) => {
                  const active = playingTrack === track.id
                  return (
                    <button
                      key={track.id}
                      type="button"
                      className={`pt-track-btn ${active ? 'is-playing' : ''}`}
                      onClick={() => handleToggleVinyl(track.id)}
                    >
                      <span>{active ? '⏹' : '▶'}</span>
                      <div>
                        <strong>{pickText(lang, track.title)}</strong>
                        <small>{pickText(lang, track.vibe)}</small>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {/* 3. SNAPBOX POLAROID */}
          {shop.toy === 'polaroid_booth' ? (
            <div className="pt-toy-box">
              <div className="pt-toy-label">{t(lang, '选街景背景', 'Choose Backdrop')}</div>
              <div className="pt-chip-row">
                {(
                  [
                    ['main_street', '☀️ 主街晴空', '☀️ Sunny Street'],
                    ['sunset_harbor', '🌇 海湾落日', '🌇 Harbor Sunset'],
                    ['sakura_night', '🌸 樱花夜色', '🌸 Sakura Night'],
                  ] as const
                ).map(([key, zh, en]) => (
                  <button
                    key={key}
                    type="button"
                    className={`pt-chip ${backdrop === key ? 'is-active' : ''}`}
                    onClick={() => setBackdrop(key)}
                  >
                    {t(lang, zh, en)}
                  </button>
                ))}
              </div>

              <div className="pt-toy-label">
                {t(lang, '拉一位邻居同框（可选）', 'Invite a Neighbor into Frame (Optional)')}
              </div>
              <div className="pt-chip-row">
                <button
                  type="button"
                  className={`pt-chip ${buddyId === '' ? 'is-active' : ''}`}
                  onClick={() => setBuddyId('')}
                >
                  {t(lang, '单人出片', 'Solo Shot')}
                </button>
                {buddyCandidates.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`pt-chip ${buddyId === b.id ? 'is-active' : ''}`}
                    onClick={() => setBuddyId(b.id)}
                  >
                    {b.name}
                  </button>
                ))}
              </div>

              <input
                type="text"
                className="pt-input"
                maxLength={32}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={t(lang, '写一句相纸手写配文（可选）...', 'Write a retro caption (optional)...')}
              />

              <button type="button" className="pt-btn-primary" disabled={snapping} onClick={handleSnapPolaroid}>
                📸{' '}
                {snapping
                  ? t(lang, '冲洗中...', 'Developing...')
                  : t(lang, '咔嚓！冲洗复古像素拍立得', 'Snap Retro Pixel Polaroid!')}
              </button>

              {polaroidUrl ? (
                <div className="pt-polaroid-preview">
                  <img src={polaroidUrl} alt="PopTown Polaroid" />
                  <a
                    className="pt-btn-secondary"
                    href={polaroidUrl}
                    download={`poptown-polaroid-${me.name.toLowerCase().replace(/\s+/gu, '-')}.png`}
                  >
                    ⬇️ {t(lang, '保存高清 PNG 拍立得', 'Download Polaroid PNG')}
                  </a>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 4. ODDITIES GACHA */}
          {shop.toy === 'gacha_box' ? (
            <div className="pt-toy-box pt-gacha-box">
              <div className={`pt-gacha-globe ${spinning ? 'is-spinning' : ''}`}>
                <span>📺</span>
                <span>🐱</span>
                <span>🕶️</span>
                <span>🐸</span>
                <span>🎇</span>
                <span>🦆</span>
              </div>
              <button type="button" className="pt-btn-primary" disabled={spinning} onClick={handleTwistGacha}>
                🎰{' '}
                {spinning
                  ? t(lang, '咔哒咔哒掉落中...', 'Twisting crank...')
                  : t(lang, '免费拧一发怪东西扭蛋！', 'Twist Gacha Crank (Free!)')}
              </button>
              {gachaWonItem ? (
                <div className="pt-result-card pt-gacha-win">
                  <div className="pt-win-row">
                    {gachaWonItem.spriteKey ? (
                      <img
                        src={`/assets/poptown/${gachaWonItem.spriteKey}.png`}
                        alt={pickText(lang, gachaWonItem.name)}
                        className="pt-pixel-thumb"
                      />
                    ) : null}
                    <div>
                      <span className={`pt-rarity is-${gachaWonItem.rarity}`}>
                        {gachaWonItem.rarity.toUpperCase()}
                      </span>
                      <strong>{pickText(lang, gachaWonItem.name)}</strong>
                      <p>{pickText(lang, gachaWonItem.description)}</p>
                    </div>
                  </div>
                  <small>
                    {t(
                      lang,
                      '已直接穿戴在你身上了！快去 SnapBox 拍一张吧～',
                      'Auto-equipped on your avatar! Go show it off on Main Street!',
                    )}
                  </small>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 5. PIXEL ARCADE STAR CATCHER */}
          {shop.toy === 'arcade_catch' ? (
            <div className="pt-toy-box">
              <div className="pt-arcade-hud">
                <span>⏱ {arcadeTime}s</span>
                <span>⭐ {arcadeScore}</span>
                <span>
                  🏆 {t(lang, '最高', 'Best')}: {arcadeBest}
                </span>
              </div>
              <div className="pt-arcade-screen">
                {arcadeRunning ? (
                  arcadeTargets.map((tg) => (
                    <button
                      key={tg.id}
                      type="button"
                      className={`pt-arcade-target is-${tg.kind}`}
                      style={{ left: `${tg.x}%`, top: `${tg.y}%` }}
                      onClick={() => handleHitTarget(tg.id, tg.kind)}
                    >
                      {tg.kind === 'gold' ? '🌟' : tg.kind === 'cloud' ? '☁️' : '⭐'}
                    </button>
                  ))
                ) : (
                  <div className="pt-arcade-idle">
                    <p>
                      {arcadeScore >= 8
                        ? t(
                            lang,
                            `🎉 太强了！${arcadeScore} 分通关，「街机像素皇冠」已戴上！`,
                            `🎉 Champion! ${arcadeScore} pts — Pixel Arcade Crown unlocked!`,
                          )
                        : t(
                            lang,
                            '20 秒内点中 8 颗星（🌟=2分，躲开 ☁️）赢走街头皇冠！',
                            'Tap 8+ stars in 20s (🌟 = +2, avoid ☁️) to win the Crown!',
                          )}
                    </p>
                    <button type="button" className="pt-btn-primary" onClick={handleStartArcade}>
                      🕹️ {t(lang, '免费投币开始！', 'Insert Free Coin & Play')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* 6. SAKURA TEA & WISHES */}
          {shop.toy === 'tea_lantern' ? (
            <div className="pt-toy-box">
              <form className="pt-wish-form" onSubmit={handleSubmitWish}>
                <input
                  type="text"
                  className="pt-input"
                  maxLength={96}
                  value={wishText}
                  onChange={(e) => setWishText(e.target.value)}
                  placeholder={t(
                    lang,
                    '写下今天的一个小心愿挂上樱花墙...',
                    'Write a tiny wish for the glowing lantern wall...',
                  )}
                />
                <div className="pt-wish-controls">
                  <div className="pt-chip-row">
                    {(['sakura', 'amber', 'lime', 'cyan'] as const).map((col) => (
                      <button
                        key={col}
                        type="button"
                        className={`pt-color-dot is-${col} ${wishColor === col ? 'is-active' : ''}`}
                        onClick={() => setWishColor(col)}
                        aria-label={col}
                      />
                    ))}
                  </div>
                  <button type="submit" className="pt-btn-primary" disabled={wishSaving || !wishText.trim()}>
                    🏮 {t(lang, '挂上心愿灯', 'Hang Lantern')}
                  </button>
                </div>
              </form>
              <div className="pt-wish-wall">
                {wishes.slice(0, 8).map((w) => (
                  <div key={w.id} className={`pt-wish-card is-${w.color}`}>
                    <p>“{w.text}”</p>
                    <small>— {w.authorName}</small>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* 7. PIXEL BEAD LAB (ONLINE PERLER BEADS!) */}
          {shop.toy === 'perler_beads' ? (
            <div className="pt-toy-box">
              <PerlerBeadStudio
                lang={lang}
                authorName={me.name}
                gallery={beadGallery}
                initialGrid={me.customBeadGrid}
                onPublishBead={onPublishBead}
                onLikeBead={onLikeBead}
              />
            </div>
          ) : null}

          {/* 8. COZY CLAY STUDIO (CO-OP & SOLO SCULPTING!) */}
          {shop.toy === 'clay_studio' ? (
            <div className="pt-toy-box">
              <ClaySculptStudio
                lang={lang}
                makerName={me.name}
                liveClay={liveClay}
                shelf={clayShelf}
                onSyncCoopClay={onSyncCoopClay}
                onFireClay={onFireClay}
                onLikeClay={onLikeClay}
              />
            </div>
          ) : null}

          {/* 9. COMMUNITY PR SHOWCASE RENDERER */}
          {shop.toy === 'showcase' ? (
            <div className="pt-toy-box">
              <p>{pickText(lang, shop.story)}</p>
              {shop.drops.length > 0 ? (
                <button
                  type="button"
                  className="pt-btn-primary"
                  onClick={() => {
                    onCollectItem(shop.drops[0], true)
                    soundEngine.playPopSfx(760)
                  }}
                >
                  🎁 {t(lang, '领取本店纪念小物', 'Claim Shop Pocket Souvenir')}
                </button>
              ) : null}
              {shop.showcaseUrl ? (
                <a className="pt-btn-secondary" href={shop.showcaseUrl} target="_blank" rel="noreferrer">
                  🔗 {t(lang, '访问主理人作品 / 官网', 'Visit Creator Link')}
                </a>
              ) : null}
            </div>
          ) : null}

          {/* Optional O2O perk code */}
          {shop.o2oPerk ? (
            <div className="pt-o2o-strip">
              <strong>
                🎟️ {pickText(lang, shop.o2oPerk.label)}: <code>{shop.o2oPerk.code}</code>
              </strong>
              <small>{pickText(lang, shop.o2oPerk.hint)}</small>
            </div>
          ) : null}
        </section>

        {/* RIGHT COLUMN: 24/7 AI SHOPKEEPER CHAT */}
        <aside className="pt-keeper-panel">
          <div className="pt-keeper-head">
            {portrait ? (
              <svg viewBox={portrait} className="pt-keeper-portrait" role="img" aria-label={shop.shopkeeper.name}>
                <image href="/assets/west/cast.webp" width="1122" height="1402" />
              </svg>
            ) : (
              <img
                src={`/assets/poptown/portraits/avatar_${shop.shopkeeper.avatar}.png`}
                alt={shop.shopkeeper.name}
                className="pt-keeper-portrait"
              />
            )}
            <div>
              <strong>{shop.shopkeeper.name}</strong>
              <small>{pickText(lang, shop.shopkeeper.role)}</small>
            </div>
          </div>

          <div className="pt-keeper-chat">
            {chat.map((line, i) => (
              <div key={i} className={`pt-chat-msg is-${line.from}`}>
                {line.text}
              </div>
            ))}
          </div>

          <div className="pt-keeper-options">
            {shop.shopkeeper.dialogueOptions.map((opt) => (
              <button key={opt.id} type="button" className="pt-chip" onClick={() => handleQuickOption(opt.id)}>
                {pickText(lang, opt.label)}
              </button>
            ))}
          </div>

          <form
            className="pt-keeper-input-row"
            onSubmit={(e) => {
              e.preventDefault()
              void handleSendChat(inputText)
            }}
          >
            <input
              type="text"
              className="pt-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t(
                lang,
                `和店长 ${shop.shopkeeper.name} 聊两句...`,
                `Chat with ${shop.shopkeeper.name}...`,
              )}
            />
            <button type="submit" className="pt-btn-secondary" disabled={replying}>
              {t(lang, '发送', 'Send')}
            </button>
          </form>
        </aside>
      </div>
    </ModalDialog>
  )
}
