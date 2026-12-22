import { useState } from 'react'
import { pickText, t } from '../core/i18n'
import { renderGazettePng } from '../core/gazette'
import { getPocketItem } from '../core/pocket'
import type { Lang, OvernightGazette } from '../../shared/street'
import ModalDialog from './ModalDialog'

type Props = {
  open: boolean
  gazette: OvernightGazette | null
  lang: Lang
  collectedIds: Set<string>
  onClose: () => void
  onRefreshEdition: () => void
  onClaimSouvenir: (itemId: string) => void
  onVisitShop: (shopId: string, event?: OvernightGazette['events'][number]) => void
}

export default function GazetteModal({
  open,
  gazette,
  lang,
  collectedIds,
  onClose,
  onRefreshEdition,
  onClaimSouvenir,
  onVisitShop,
}: Props) {
  const [pngUrl, setPngUrl] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  if (!gazette) {
    return (
      <ModalDialog open={false} onClose={onClose} title="">
        <div />
      </ModalDialog>
    )
  }

  const souvenir = getPocketItem(gazette.souvenirItemId)
  const alreadyClaimed = souvenir ? collectedIds.has(souvenir.id) : false

  const handleExportPng = async () => {
    setExporting(true)
    const dataUrl = await renderGazettePng(gazette, lang)
    setPngUrl(dataUrl)
    setExporting(false)
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `poptown-gazette-issue-${gazette.issueNumber}.png`
    a.click()
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={
        gazette.real
          ? t(lang, '《海湾小报》', 'The Bay Gazette')
          : t(lang, '《昨夜小镇小报》', 'The PopTown Overnight Gazette')
      }
      kicker={t(
        lang,
        `第 ${gazette.issueNumber} 期 · ${gazette.dateLabel}`,
        `ISSUE #${gazette.issueNumber} · ${gazette.dateLabel}`,
      )}
      icon="📰"
      accentHex="#FFB830"
      wide
    >
      {gazette.real && (
        <button
          type="button"
          className="pt-chip local-story"
          onClick={() => {
            onClose()
            window.dispatchEvent(new CustomEvent('town:trail', { detail: 'hall' }))
          }}
        >
          {t(lang, '这里的故事', 'Local stories')} →
        </button>
      )}
      <div className="pt-gazette-paper">
        <div className="pt-gazette-banner">
          <span>THE POPTOWN GAZETTE</span>
          <small>{pickText(lang, gazette.moodSummary)}</small>
        </div>

        <div className="pt-gazette-hero">
          <img
            src={`/assets/poptown/portraits/avatar_${gazette.residentAvatar}.png`}
            alt={gazette.residentName}
            className="pt-keeper-portrait"
          />
          <div>
            <h2>{pickText(lang, gazette.headline)}</h2>
            <p className="pt-gazette-quote">{pickText(lang, gazette.quoteOfTheNight)}</p>
          </div>
        </div>

        <div className="pt-gazette-events">
          {gazette.events.map((ev, idx) => (
            <article key={idx} className="pt-gazette-event">
              <div className="pt-gazette-time">{ev.timeLabel}</div>
              <div>
                <strong>
                  {ev.icon} {pickText(lang, ev.headline)}
                </strong>
                <p>{pickText(lang, ev.detail)}</p>
                {ev.shopId ? (
                  <button
                    type="button"
                    className="pt-link-btn"
                    onClick={() => {
                      onClose()
                      onVisitShop(ev.shopId!, ev)
                    }}
                  >
                    → {t(lang, '去这家店看看', 'Walk to this shop')}
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>

        {souvenir ? (
          <div className="pt-gazette-souvenir">
            <div className="pt-win-row">
              {souvenir.spriteKey ? (
                <img src={`/assets/poptown/${souvenir.spriteKey}.png`} alt="" className="pt-pixel-thumb" />
              ) : null}
              <div className="pt-souvenir-copy">
                <strong>
                  {t(lang, '分身顺手带回的纪念小物：', 'Twin souvenir: ')}
                  {pickText(lang, souvenir.name)}
                </strong>
                <small>{pickText(lang, souvenir.description)}</small>
              </div>
            </div>
            <button type="button" className="pt-btn-primary" onClick={() => onClaimSouvenir(souvenir.id)}>
              {alreadyClaimed
                ? t(lang, '✨ 立刻穿戴', '✨ Wear Now')
                : t(lang, '🎁 收进口袋并穿戴', '🎁 Claim & Wear')}
            </button>
          </div>
        ) : null}
      </div>

      <div className="pt-modal-actions">
        <button type="button" className="pt-btn-primary" disabled={exporting} onClick={handleExportPng}>
          🖼️{' '}
          {exporting
            ? t(lang, '排版生成中...', 'Rendering...')
            : t(lang, '导出复古小报 PNG 分享图', 'Download Retro Gazette PNG')}
        </button>
        <button
          type="button"
          className="pt-btn-secondary"
          onClick={() => {
            setPngUrl(null)
            onRefreshEdition()
          }}
        >
          {gazette.real
            ? t(lang, '更新消息', 'Refresh news')
            : t(lang, '再模拟一晚分身漫游', 'Simulate Another Night')}
        </button>
      </div>

      {pngUrl ? (
        <div className="pt-gazette-preview">
          <img src={pngUrl} alt="PopTown Gazette Postcard" />
        </div>
      ) : null}
    </ModalDialog>
  )
}
