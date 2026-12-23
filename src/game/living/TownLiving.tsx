import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lang } from '../../../shared/street'
import type { Zone } from '../../packs/districts'
import type { TownLife } from '../townLife'
import { signs, getSigns, decodeBlueprint, type Tab, type ShopSign } from './worldClient'
import { Awning } from './WorldArt'
import './living.css'
const Desk = lazy(() => import('./LivingDesk'))
const tabs: Tab[] = ['street', 'home', 'studio', 'harbor', 'post', 'remote']
function entry() {
  const q = new URLSearchParams(location.search),
    tab = q.get('living') as Tab
  if (
    q.has('cup') ||
    q.has('piece') ||
    q.has('trail') ||
    q.has('play') ||
    ['make', 'box', 'cafe'].includes(tab)
  )
    return
  if (q.has('harbor')) return { tab: 'harbor' as Tab }
  if (q.has('place')) return { tab: 'street' as Tab, id: q.get('place') || '' }
  if (location.hash.startsWith('#blueprint='))
    return { tab: 'studio' as Tab, rule: decodeBlueprint(location.hash.slice(11)) }
  if (tabs.includes(tab)) return { tab }
}
export default function TownLiving({
  life,
  area,
  classic,
  lang,
  hidden,
  onOpenChange,
}: {
  life: TownLife
  area: Zone
  classic?: boolean
  lang: Lang
  hidden: boolean
  onOpenChange: (b: boolean) => void
}) {
  const [start, set] = useState(entry)
  const [places, update] = useState<ShopSign[]>([])
  const [refresh, tick] = useState(0)
  const open = !!start
  useEffect(() => onOpenChange(open), [open, onOpenChange])
  useEffect(() => {
    const go = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (tabs.includes(detail?.tab)) set(detail)
    }
    window.addEventListener('town:living', go)
    return () => window.removeEventListener('town:living', go)
  }, [])
  useEffect(() => {
    const ctrl = new AbortController()
    let loading = false
    const reload = () => tick((n) => n + 1)
    window.addEventListener('town:decor', reload)
    const load = async () => {
      if (document.hidden || open || loading) return
      loading = true
      try {
        const data = await getSigns(ctrl.signal)
        if (!ctrl.signal.aborted) update(data)
      } catch {
        /* Keep walking when the town service is offline. */
      } finally {
        loading = false
      }
    }
    void load()
    const timer = setInterval(load, 60000)
    document.addEventListener('visibilitychange', load)
    return () => {
      ctrl.abort()
      window.removeEventListener('town:decor', reload)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
    }
  }, [open, refresh])
  useEffect(() => {
    life.places = signs(places, area, classic)
    return () => {
      life.places = []
    }
  }, [life, area, places, classic])
  return (
    <>
      {!hidden && !open && (
        <button className="tr-launch lv-launch" onClick={() => set({ tab: 'street' })}>
          <Awning theme="plum" />
          {lang === 'zh' ? '镇民街' : 'Shops'}
        </button>
      )}
      {start && (
        <Suspense
          fallback={
            <button className="tr-launch lv-launch" onClick={() => set(undefined)}>
              … ×
            </button>
          }
        >
          <Desk
            start={start}
            lang={lang}
            close={() => {
              set(undefined)
              tick((n) => n + 1)
            }}
          />
        </Suspense>
      )}
    </>
  )
}
