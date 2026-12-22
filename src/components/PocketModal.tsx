import { pickText, t } from '../core/i18n'
import { POCKET_CATALOG } from '../core/pocket'
import type { Lang, TownActor } from '../../shared/street'
import ModalDialog from './ModalDialog'

type Props = {
  open: boolean
  lang: Lang
  me: TownActor
  collectedIds: Set<string>
  onClose: () => void
  onEquip: (slot: 'hat' | 'handheld', itemId: string | undefined) => void
}

export default function PocketModal({ open, lang, me, collectedIds, onClose, onEquip }: Props) {
  const hats = POCKET_CATALOG.filter((i) => i.slot === 'hat')
  const handhelds = POCKET_CATALOG.filter((i) => i.slot === 'handheld')
  const stamps = POCKET_CATALOG.filter((i) => i.slot === 'stamp')

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={t(lang, '随身口袋与足迹', 'Pocket & souvenirs')}
      kicker={t(lang, '所逛即所得 · 装备后主街实时可见', 'WEAR WHAT YOU DISCOVER · LIVE ON MAIN STREET')}
      icon="🎒"
      accentHex="#DFFF2F"
      wide
    >
      <div className="pt-pocket-hero">
        <div className="pt-pocket-avatar-stage">
          <img
            src={`/assets/poptown/portraits/avatar_${me.avatar}.png`}
            alt={me.name}
            className="pt-pocket-portrait"
          />
          {me.equippedHat ? (
            <img
              src={`/assets/poptown/${POCKET_CATALOG.find((i) => i.id === me.equippedHat)?.spriteKey}.png`}
              alt=""
              className="pt-pocket-overlay-hat"
            />
          ) : null}
          {me.equippedHandheld ? (
            <img
              src={`/assets/poptown/${POCKET_CATALOG.find((i) => i.id === me.equippedHandheld)?.spriteKey}.png`}
              alt=""
              className="pt-pocket-overlay-hand"
            />
          ) : null}
        </div>
        <div>
          <h3>{me.name}</h3>
          <p>
            {t(
              lang,
              `已收集 ${collectedIds.size} / ${POCKET_CATALOG.length} 件像素好物与印章。点选已解锁的头饰或手持物，立刻在主街穿戴展示！`,
              `Collected ${collectedIds.size} / ${POCKET_CATALOG.length} items & stamps. Equip any unlocked hat or handheld toy to show it live on Main Street!`,
            )}
          </p>
        </div>
      </div>

      <h2 className="pt-section-title">🧢 {t(lang, '像素头饰（戴在头上）', 'Wearable Hats')}</h2>
      <div className="pt-item-grid">
        {hats.map((item) => {
          const unlocked = collectedIds.has(item.id)
          const equipped = me.equippedHat === item.id
          return (
            <button
              key={item.id}
              type="button"
              disabled={!unlocked}
              className={`pt-item-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${equipped ? 'is-equipped' : ''}`}
              onClick={() => onEquip('hat', equipped ? undefined : item.id)}
            >
              <div className="pt-item-icon">
                {item.spriteKey ? (
                  <img src={`/assets/poptown/${item.spriteKey}.png`} alt="" className="pt-pixel-thumb" />
                ) : (
                  <span>{item.emoji}</span>
                )}
              </div>
              <strong>{unlocked ? pickText(lang, item.name) : '???'}</strong>
              <small>{equipped ? t(lang, '✓ 穿戴中', '✓ Wearing') : unlocked ? t(lang, '点击戴上', 'Tap to wear') : t(lang, '逛店解锁', 'Find in shops')}</small>
            </button>
          )
        })}
      </div>

      <h2 className="pt-section-title">☕ {t(lang, '手持好物（端在手里逛街）', 'Handheld Props')}</h2>
      <div className="pt-item-grid">
        {handhelds.map((item) => {
          const unlocked = collectedIds.has(item.id)
          const equipped = me.equippedHandheld === item.id
          return (
            <button
              key={item.id}
              type="button"
              disabled={!unlocked}
              className={`pt-item-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${equipped ? 'is-equipped' : ''}`}
              onClick={() => onEquip('handheld', equipped ? undefined : item.id)}
            >
              <div className="pt-item-icon">
                {item.spriteKey ? (
                  <img src={`/assets/poptown/${item.spriteKey}.png`} alt="" className="pt-pixel-thumb" />
                ) : (
                  <span>{item.emoji}</span>
                )}
              </div>
              <strong>{unlocked ? pickText(lang, item.name) : '???'}</strong>
              <small>{equipped ? t(lang, '✓ 手持中', '✓ Holding') : unlocked ? t(lang, '点击端起', 'Tap to hold') : t(lang, '逛店解锁', 'Find in shops')}</small>
            </button>
          )
        })}
      </div>

      <h2 className="pt-section-title">🛂 {t(lang, '小镇纪念章', 'Town stamps')}</h2>
      <div className="pt-stamp-row">
        {stamps.map((st) => {
          const unlocked = collectedIds.has(st.id)
          return (
            <div key={st.id} className={`pt-stamp-pill ${unlocked ? 'is-unlocked' : 'is-locked'}`}>
              <span>{st.emoji}</span>
              <span>{pickText(lang, st.name)}</span>
            </div>
          )
        })}
      </div>
    </ModalDialog>
  )
}
