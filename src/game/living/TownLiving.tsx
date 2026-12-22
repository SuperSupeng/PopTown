import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lang } from '../../../shared/street'
import type { Zone } from '../../packs/districts'
import type { TownLife } from '../townLife'
import { space } from '../bayIdentity'
import { signs, decodeBlueprint, type Tab, type Place } from './worldClient'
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
  lang,
  hidden,
  onOpenChange,
}: {
  life: TownLife
  area: Zone
  lang: Lang
  hidden: boolean
  onOpenChange: (b: boolean) => void
}) {
  const [start, set] = useState(entry)
  const [places, update] = useState<Place[]>([])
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
    const load = async () => {
      if (document.hidden || open) return
      try {
        const response = await fetch('/wall-api?space=' + space + '&signs=1', {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (response.ok) {
          const data = await response.json()
          if (!ctrl.signal.aborted) update(data.places)
        }
      } catch {
        /* Keep walking when the town service is offline. */
      }
    }
    void load()
    const timer = setInterval(load, 60000)
    document.addEventListener('visibilitychange', load)
    return () => {
      ctrl.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
    }
  }, [open, refresh])
  useEffect(() => {
    life.places = signs(places, area)
    return () => {
      life.places = []
    }
  }, [life, area, places])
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
