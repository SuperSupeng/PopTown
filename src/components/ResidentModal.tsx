import { MOOD_META, pickText, t } from '../core/i18n'
import { getPocketItem } from '../core/pocket'
import type { Lang, TownActor } from '../../shared/street'
import ModalDialog from './ModalDialog'

type Props = {
  actor: TownActor | null
  lang: Lang
  onClose: () => void
  onWave: (target: TownActor) => void
  onTreatCoffee: (target: TownActor) => void
}

export default function ResidentModal({ actor, lang, onClose, onWave, onTreatCoffee }: Props) {
  if (!actor) {
    return (
      <ModalDialog open={false} onClose={onClose} title="">
        <div />
      </ModalDialog>
    )
  }

  const hat = getPocketItem(actor.equippedHat)
  const hand = getPocketItem(actor.equippedHandheld)
  const mood = MOOD_META[actor.mood] || MOOD_META.strolling

  const roleBadge =
    actor.kind === 'twin'
      ? t(lang, '离线漫游分身', 'OFFLINE AI TWIN')
      : actor.kind === 'agent'
        ? t(lang, 'MCP 自主 AGENT', 'AUTONOMOUS MCP AGENT')
        : actor.kind === 'shopkeeper'
          ? t(lang, 'AI 店长', 'AI SHOPKEEPER')
          : t(lang, '在线镇民', 'LIVE STROLLER')

  return (
    <ModalDialog open={Boolean(actor)} onClose={onClose} title={actor.name} kicker={roleBadge} icon={mood.emoji}>
      <div className="pt-resident-card">
        <img
          src={`/assets/poptown/portraits/avatar_${actor.avatar}.png`}
          alt={actor.name}
          className="pt-keeper-portrait"
        />
        <div>
          <p className="pt-resident-headline">{actor.headline}</p>
          <div className="pt-chip-row">
            <span className="pt-chip">{mood.emoji} {pickText(lang, mood.label)}</span>
            {hat ? <span className="pt-chip">{hat.emoji} {pickText(lang, hat.name)}</span> : null}
            {hand ? <span className="pt-chip">{hand.emoji} {pickText(lang, hand.name)}</span> : null}
          </div>
        </div>
      </div>

      <div className="pt-modal-actions">
        <button
          type="button"
          className="pt-btn-primary"
          onClick={() => {
            onWave(actor)
            onClose()
          }}
        >
          👋 {t(lang, `向 ${actor.name} 打招呼`, `Wave to ${actor.name}`)}
        </button>
        <button
          type="button"
          className="pt-btn-secondary"
          onClick={() => {
            onTreatCoffee(actor)
            onClose()
          }}
        >
          ☕ {t(lang, '请 TA 喝杯像素咖啡', 'Send a Pixel Coffee')}
        </button>
      </div>
    </ModalDialog>
  )
}
