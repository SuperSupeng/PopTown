import { TrailLaunch } from '../game/TownKeepsakes'
import { useState } from 'react'
import { pickText, t } from '../core/i18n'
import { soundEngine } from '../core/sound'
import type { BulletinNote, Lang, TownSpotId } from '../../shared/street'
import { MAIN_STREET_SLOTS, TOWN_SPOTS } from '../packs/main-street'
import { SHOP_BY_SLOT } from '../../shops'
import ModalDialog from './ModalDialog'

type Props = {
  spotId: TownSpotId | null
  lang: Lang
  notes: BulletinNote[]
  onClose: () => void
  onTossCoin: () => void
  onCollectStamp: (stampId: string) => void
  onSayBubble: (text: string) => void
  onEmote: (emoji: string) => void
  onPostNote: (text: string, tag: BulletinNote['tag']) => Promise<void>
  onOpenAgentModal: () => void
  onTeleport: (tx: number, ty: number) => void
}

const FORTUNES = [
  {
    zh: '大吉：今天逛到的第二家店藏着意外灵感！✨',
    en: 'Lucky: The second shop you visit today holds an unexpected spark! ✨',
  },
  {
    zh: '中吉：一杯冰饮 + 一段好听的 Lo-Fi = 今天效率翻倍 ☕',
    en: 'Sunny: One cold brew + one lo-fi groove = double cozy energy ☕',
  },
  {
    zh: '小确幸：待会儿去海湾栈桥甩一杆，说不定钓到漂流瓶 🎣',
    en: 'Serendipity: Cast a line off the pier — a message bottle might bite 🎣',
  },
  {
    zh: '奇遇签：戴上最奇怪的像素头饰拍照，快乐值 +100 📸',
    en: 'Wildcard: Wear your weirdest pixel hat for a Polaroid — joy +100 📸',
  },
]

const FISH_CATCHES = [
  { emoji: '🐠', zh: '像素彩虹小丑鱼', en: 'Pixel Rainbow Clownfish', rarity: 'common' },
  { emoji: '🐡', zh: '圆滚滚河豚君', en: 'Puffy Bay Blowfish', rarity: 'common' },
  { emoji: '🍾', zh: '漂流瓶「祝你今天一切顺利！」', en: 'Bottle Note: “Hope your day sparkles!”', rarity: 'rare' },
  { emoji: '🐙', zh: '戴墨镜的章鱼哥', en: 'Sunglasses Harbor Octopus', rarity: 'rare' },
  { emoji: '👑', zh: '传说中的金色锦鲤', en: 'Legendary Golden Pixel Koi', rarity: 'secret' },
]

export default function SpotModal({
  spotId,
  lang,
  notes,
  onClose,
  onTossCoin,
  onCollectStamp,
  onSayBubble,
  onEmote,
  onPostNote,
  onOpenAgentModal,
  onTeleport,
}: Props) {
  const [fortune, setFortune] = useState<string | null>(null)
  const [fishing, setFishing] = useState(false)
  const [catchResult, setCatchResult] = useState<(typeof FISH_CATCHES)[number] | null>(null)
  const [roastDone, setRoastDone] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteTag, setNoteTag] = useState<BulletinNote['tag']>('hello')
  const [stageShout, setStageShout] = useState('')

  if (!spotId) {
    return (
      <ModalDialog open={false} onClose={onClose} title="">
        <div />
      </ModalDialog>
    )
  }

  const spot = TOWN_SPOTS[spotId]

  const handleCoin = () => {
    onTossCoin()
    onCollectStamp('stamp_fountain')
    soundEngine.playPopSfx(820)
    const pick = FORTUNES[Math.floor(Math.random() * FORTUNES.length)]
    const msg = lang === 'zh' ? pick.zh : pick.en
    setFortune(msg)
    onEmote('✨')
    onSayBubble(t(lang, '在喷泉抛了一枚幸运硬币！🪙', 'Tossed a lucky coin in the fountain! 🪙'))
  }

  const handleCastLine = () => {
    if (fishing) return
    setFishing(true)
    setCatchResult(null)
    soundEngine.playPopSfx(480)
    window.setTimeout(() => {
      const caught = FISH_CATCHES[Math.floor(Math.random() * FISH_CATCHES.length)]
      setCatchResult(caught)
      setFishing(false)
      onCollectStamp('stamp_harbor_fish')
      soundEngine.playPopSfx(880)
      onEmote(caught.emoji)
      onSayBubble(
        lang === 'zh'
          ? `在海湾栈桥钓起了「${caught.zh}」！${caught.emoji}`
          : `Reeled in "${caught.en}" at Harbor Pier! ${caught.emoji}`,
      )
    }, 900)
  }

  const handleRoast = () => {
    setRoastDone(true)
    onCollectStamp('stamp_campfire')
    window.dispatchEvent(new CustomEvent('town:completed', { detail: 'camp' }))
    soundEngine.playPopSfx(620)
    onEmote('🔥')
    onSayBubble(t(lang, '在海边营火旁烤了一颗焦香棉花糖 🍡🔥', 'Roasting a golden marshmallow by the campfire 🍡🔥'))
  }

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteText.trim()) return
    await onPostNote(noteText.trim(), noteTag)
    setNoteText('')
    soundEngine.playPopSfx(720)
  }

  const handleStageMic = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = stageShout.trim() || t(lang, '大家好！今晚主街见！🎤', 'Hello PopTown Main Street!! 🎤')
    onSayBubble(`🎤 ${clean}`)
    onEmote('🎉')
    soundEngine.playPopSfx(920)
    setStageShout('')
    onClose()
  }

  return (
    <ModalDialog
      open={Boolean(spotId)}
      onClose={onClose}
      title={pickText(lang, spot.title)}
      kicker={pickText(lang, spot.kicker)}
      icon={spot.emoji}
    >
      <p className="pt-lead">{pickText(lang, spot.desc)}</p>

      <TrailLaunch locationId={spotId} lang={lang} leave={onClose} />
      {spotId === 'wishing_fountain' ? (
        <div className="pt-toy-box">
          <button type="button" className="pt-btn-primary" onClick={handleCoin}>
            🪙 {t(lang, '抛一枚幸运硬币', 'Toss a Lucky Pixel Coin')}
          </button>
          {fortune ? (
            <div className="pt-result-card">
              <strong>{t(lang, '今日喷泉运势', 'Fountain Fortune')}</strong>
              <p>{fortune}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {spotId === 'harbor_pier' ? (
        <div className="pt-toy-box">
          <button type="button" className="pt-btn-primary" disabled={fishing} onClick={handleCastLine}>
            🎣{' '}
            {fishing
              ? t(lang, '浮漂动了！收杆中...', 'Bobber twitching... reeling in!')
              : t(lang, '向海湾甩一杆', 'Cast Line Into Harbor Bay')}
          </button>
          {catchResult ? (
            <div className="pt-result-card">
              <span className={`pt-rarity is-${catchResult.rarity}`}>{catchResult.rarity.toUpperCase()}</span>
              <strong>
                {catchResult.emoji} {lang === 'zh' ? catchResult.zh : catchResult.en}
              </strong>
            </div>
          ) : null}
        </div>
      ) : null}

      {spotId === 'campfire' ? (
        <div className="pt-toy-box">
          <button type="button" className="pt-btn-primary" onClick={handleRoast}>
            🍡 {t(lang, '烤一颗像素棉花糖', 'Roast a Golden Marshmallow')}
          </button>
          {roastDone ? (
            <div className="pt-result-card">
              <p>
                {t(
                  lang,
                  '外脆里软！已盖上「海边营火印章」，顺便试试切换到夜晚模式看看萤火虫吧 🔥',
                  'Toasty perfection! Campfire stamp unlocked — try switching to Night Mode for fireflies 🔥',
                )}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {spotId === 'bulletin_board' ? (
        <div className="pt-toy-box">
          <form className="pt-wish-form" onSubmit={handleSubmitNote}>
            <input
              type="text"
              className="pt-input"
              maxLength={140}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={t(
                lang,
                '贴一张街角便签（推首歌、约咖啡、打招呼）...',
                'Pin a sticky note to the square...',
              )}
            />
            <div className="pt-wish-controls">
              <div className="pt-chip-row">
                {(['hello', 'coffee', 'music', 'shop'] as const).map((tg) => (
                  <button
                    key={tg}
                    type="button"
                    className={`pt-chip ${noteTag === tg ? 'is-active' : ''}`}
                    onClick={() => setNoteTag(tg)}
                  >
                    #{tg}
                  </button>
                ))}
              </div>
              <button type="submit" className="pt-btn-primary" disabled={!noteText.trim()}>
                📌 {t(lang, '贴上木板', 'Pin Note')}
              </button>
            </div>
          </form>
          <div className="pt-notes-list">
            {notes.slice(0, 8).map((n) => (
              <div key={n.id} className="pt-note-card">
                <span className="pt-note-tag">#{n.tag}</span>
                <p>{n.text}</p>
                <small>— {n.authorName}</small>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {spotId === 'agent_pad' ? (
        <div className="pt-toy-box">
          <button
            type="button"
            className="pt-btn-primary"
            onClick={() => {
              onClose()
              onOpenAgentModal()
            }}
          >
            🤖 {t(lang, '查看 MCP / REST 接入命令', 'Open MCP & Agent Connect Guide')}
          </button>
        </div>
      ) : null}

      {spotId === 'street_stage' ? (
        <form className="pt-toy-box" onSubmit={handleStageMic}>
          <input
            type="text"
            className="pt-input"
            maxLength={64}
            value={stageShout}
            onChange={(e) => setStageShout(e.target.value)}
            placeholder={t(lang, '拿着麦克风对整条街喊一句话...', 'Shout something out from the stage mic...')}
          />
          <button type="submit" className="pt-btn-primary">
            🎤 {t(lang, '开麦广播 + 放礼花！', 'Broadcast on Stage Mic!')}
          </button>
        </form>
      ) : null}

      {spotId === 'picnic_glade' ? (
        <div className="pt-toy-box">
          <button
            type="button"
            className="pt-btn-primary"
            onClick={() => {
              onEmote('🌸')
              onSayBubble(t(lang, '在樱花野餐垫上躺平发呆五分钟 🌸', 'Lounging under the sakura blossoms 🌸'))
              onClose()
            }}
          >
            🌸 {t(lang, '坐下吹风赏樱花', 'Sit & Enjoy Sakura Breeze')}
          </button>
        </div>
      ) : null}

      {spotId === 'signpost' ? (
        <div className="pt-signpost-grid">
          {MAIN_STREET_SLOTS.map((slot) => {
            const shop = SHOP_BY_SLOT.get(slot.id)
            return (
              <button
                key={slot.id}
                type="button"
                className="pt-chip"
                onClick={() => {
                  onTeleport(slot.doorX, slot.doorY)
                  onClose()
                }}
              >
                {shop ? `${shop.facade.icon} ${pickText(lang, shop.name)}` : `🏗️ ${pickText(lang, slot.lotLabel)}`}
              </button>
            )
          })}
          {(['wishing_fountain', 'harbor_pier', 'campfire', 'picnic_glade', 'street_stage'] as const).map((sid) => {
            const sp = TOWN_SPOTS[sid]
            return (
              <button
                key={sid}
                type="button"
                className="pt-chip"
                onClick={() => {
                  onTeleport(sp.walkX, sp.walkY)
                  onClose()
                }}
              >
                {sp.emoji} {pickText(lang, sp.title)}
              </button>
            )
          })}
        </div>
      ) : null}
    </ModalDialog>
  )
}
