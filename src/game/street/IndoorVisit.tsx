import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import ModalDialog from '../../components/ModalDialog'
import type { Lang, TownActor, TimeOfDay } from '../../../shared/street'
import type { Destination } from '../../packs/districts'
import { getWorld, getSigns, worldLaunch, type ShopSign } from '../living/worldClient'
import { DecorEditor } from '../living/DecorEditor'
import type { RoomDay } from './interior/session'
import { hasInterior } from './interior/layout'

const Interior = lazy(() => import('./interior/Interior'))
class RoomBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
type Props = {
  day: RoomDay
  site: Destination
  placeId?: string
  label: string
  me: TownActor
  lang: Lang
  phase: TimeOfDay
  paused: boolean
  onUse: () => void
  onExit: () => void
}
export default function IndoorVisit({
  day,
  site,
  placeId,
  label,
  me,
  lang,
  phase,
  paused,
  onUse,
  onExit,
}: Props) {
  const [shops, setShops] = useState<ShopSign[]>([])
  const [id, select] = useState(placeId)
  const [ready, setReady] = useState(false)
  const [offline, setOffline] = useState(false)
  const [panel, show] = useState<'shops' | 'edit'>()
  const [refresh, reload] = useState(0)
  const zh = lang === 'zh'
  useEffect(() => {
    if (paused || panel === 'edit') return
    const ctrl = new AbortController()
    let loading = false
    const load = async () => {
      if (loading || document.hidden) return
      loading = true
      try {
        const data = await getSigns(ctrl.signal, id)
        if (ctrl.signal.aborted) return
        setShops(data.filter((p) => p.rule.site === site && p.open && !p.archived))
        setOffline(false)
      } catch {
        if (!ctrl.signal.aborted) setOffline(true)
      } finally {
        if (!ctrl.signal.aborted) setReady(true)
        loading = false
      }
    }
    void load()
    const timer = setInterval(load, 30000)
    document.addEventListener('visibilitychange', load)
    return () => {
      clearInterval(timer)
      ctrl.abort()
      document.removeEventListener('visibilitychange', load)
    }
  }, [id, site, paused, panel, refresh])
  const shop = shops.find((p) => p.id === id)
  const enter = () => (shop ? worldLaunch('street', shop.id) : onUse())
  const leave = (
    <button className="indoor-back" onClick={onExit}>
      {zh ? '返回街道' : 'Back to street'}
    </button>
  )
  if (id && !shop)
    return (
      <div className="indoor-state" role="status">
        {!ready
          ? zh
            ? '正在开门…'
            : 'Opening…'
          : offline
            ? zh
              ? '暂时无法连接店铺'
              : 'Shop unavailable'
            : zh
              ? '这家店暂未营业'
              : 'This shop is closed'}
        {ready && <button onClick={() => reload((v) => v + 1)}>{zh ? '重试' : 'Retry'}</button>}
        {leave}
      </div>
    )
  return (
    <>
      <RoomBoundary
        fallback={
          <div className="indoor-state" hidden={paused}>
            <button onClick={enter}>
              {label} · {zh ? '进入活动' : 'Open activity'}
            </button>
            {leave}
          </div>
        }
      >
        <Suspense
          fallback={
            <div className="indoor-state">
              {label}…{leave}
            </div>
          }
        >
          <Interior
            key={shop?.id ?? site}
            day={day}
            site={site}
            {...{ me, lang, phase, label, onExit }}
            paused={paused || !!panel}
            name={shop?.rule.title}
            decor={shop?.decor}
            onUse={enter}
            onEdit={shop?.mine ? () => show('edit') : undefined}
            onShops={shops.length ? () => show('shops') : undefined}
          />
        </Suspense>
      </RoomBoundary>
      {panel && (
        <ModalDialog
          open
          onClose={() => show(undefined)}
          title={panel === 'edit' ? shop?.rule.title || label : label}
        >
          <div className="lv lv-stack">
            {panel === 'edit' && shop?.mine ? (
              <DecorEditor
                key={shop.id}
                p={shop}
                lang={lang}
                send={async (msg) => {
                  const updated = await getWorld(shop.id, msg)
                  setShops(updated.places.filter((p) => p.rule.site === site && p.open && !p.archived))
                  return updated
                }}
                onSaved={() => show(undefined)}
              />
            ) : (
              <>
                {hasInterior(site) && (
                  <button
                    aria-pressed={!id}
                    onClick={() => {
                      select(undefined)
                      show(undefined)
                    }}
                  >
                    {label}
                  </button>
                )}
                {shops.map((p) => (
                  <button
                    key={p.id}
                    aria-pressed={id === p.id}
                    onClick={() => {
                      select(p.id)
                      show(undefined)
                    }}
                  >
                    {p.rule.title}
                    {p.mine ? (zh ? ' · 我的店' : ' · Mine') : ''}
                  </button>
                ))}
              </>
            )}
          </div>
        </ModalDialog>
      )}
    </>
  )
}
