import { t } from '../core/i18n'
import type { Lang, TownSnapshot } from '../../shared/street'

type Props = {
  lang: Lang
  snapshot: TownSnapshot
  onToggleLang: () => void
}

export default function BigScreenHud({ lang, snapshot, onToggleLang }: Props) {
  const latestChat = snapshot.worldChat.slice(-3)
  return (
    <div className="pt-screen-hud">
      <header className="pt-screen-top">
        <div className="pt-brand-pill">
          <span className="pt-brand-dot" />
          <strong>POPTOWN</strong>
          <span>{t(lang, '开源像素生活街区 · 现场大屏', 'OPEN-SOURCE LIVING PIXEL STREET · LIVE SCREEN')}</span>
        </div>
        <div className="pt-screen-stats">
          <span>🚶 {snapshot.stats.onlineHumans + snapshot.stats.strollingTwins}</span>
          <span>🤖 {snapshot.stats.connectedAgents} MCP</span>
          <span>🏮 {snapshot.stats.openShops} {t(lang, '家小店', 'Shops')}</span>
          <button type="button" className="pt-chip" onClick={onToggleLang}>
            {lang === 'zh' ? 'EN' : '中文'}
          </button>
        </div>
      </header>

      <footer className="pt-screen-bottom">
        <div className="pt-screen-ticker">
          {latestChat.map((m) => (
            <span key={m.id}>
              <strong>{m.actorName}:</strong> {m.text}
            </span>
          ))}
        </div>
        <div className="pt-screen-join">
          <span>github.com/SuperSupeng/PopTown · {t(lang, '打开 / 即可上街', 'Visit / to stroll live')}</span>
        </div>
      </footer>
    </div>
  )
}
