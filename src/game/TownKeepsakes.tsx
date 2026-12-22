import { commandFetch } from '../lib/commandFetch'
import { traveler } from './traveler'
import { petGrid } from '../../shared/cup-shape.mjs'
import { TOWN_STOPS } from '../packs/harbor-town'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { Lang } from '../../shared/street'
import { space } from './bayIdentity'
import { type CupOverview, type CupShape, type Pet, getCupArt, loadCupPainter, receipts } from './keepsakes'
import './keepsakes.css'

type CupView = 'cafe' | 'box' | 'make' | { cup: string } | { receipt: string }
const petKey = 'poptown.pet.' + space
const readKey = 'poptown.receipts.' + space

function stored<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
function persist(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Keep the current session when storage is unavailable. */
  }
}
export function useTownKeepsakes(enabled: boolean) {
  const [view, choose] = useState<CupView | undefined>(() => {
    if (!enabled) return
    const params = new URLSearchParams(location.search)
    const cup = params.get('cup')
    if (cup) return { cup }
    const section = params.get('living')
    if (section === 'cafe' || section === 'make' || section === 'box') return section
  })
  const [featured, feature] = useState<string | null>(() =>
    enabled ? new URLSearchParams(location.search).get('work') : null,
  )
  const [overview, setOverview] = useState<CupOverview>()
  const [pet, setPet] = useState<Pet | null>(() => {
    const pet = enabled ? stored<Pet | null>(petKey, null) : null
    return pet && petGrid(pet.grid) && typeof pet.title === 'string' ? pet : null
  })
  const [seen, setSeen] = useState(() => stored<string[]>(readKey, []))
  const fetchId = useRef(0)
  const refresh = useCallback(async () => {
    if (!enabled || !space) return
    const id = ++fetchId.current
    try {
      const res = await commandFetch('/cup-api?space=' + space, {
        headers: { Authorization: 'Bearer ' + traveler() },
        cache: 'no-store',
      })
      if (!res.ok || id !== fetchId.current) return
      const data: CupOverview = await res.json()
      if (id !== fetchId.current) return
      const strip = ({ shape, id, name }: { shape: CupShape; id: string; name: string }) => ({ shape, id, name })
      setOverview({
        shelf: data.shelf?.slice(0, 1),
        mine: data.mine.map((c) => ({ ...strip(c), uses: c.uses, active: c.active })),
        orders: data.orders.map((order) => ({ cup: strip(order.cup) })),
        carried: data.carried,
        foam: (data.foam ?? []).map(({ id, cupId, createdAt }) => ({ id, cupId, createdAt })),
        events: data.events ?? [],
        gifts: (data.gifts ?? []).filter((g) => g.incoming || g.status === 'claimed').map(({ id }) => ({ id })),
        letters: data.letters.map(({ id, status, incoming, messages }) => ({
          id,
          status,
          incoming,
          messages: messages.map(({ id, mine }) => ({ id, mine })),
        })),
      })
      return data.events
    } catch {
      /* The single-player town works without the café service. */
    }
  }, [enabled])
  useEffect(() => {
    if (!enabled) return
    void loadCupPainter().catch(() => {})
    void refresh()
    const timer = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 15000)
    const changed = () => {
      if (!document.hidden) void refresh()
    }
    const read = (event: StorageEvent) => {
      if (event.key === readKey) setSeen(stored<string[]>(readKey, []))
    }
    const open = (event: Event) => {
      const v = (event as CustomEvent).detail
      if (v === 'make' || v === 'cafe' || v === 'box') choose(v)
      else if (typeof v?.cup === 'string' && v.cup) choose({ cup: v.cup })
      else if (typeof v?.receipt === 'string' && v.receipt) choose({ receipt: v.receipt })
    }
    window.addEventListener('town:cup', open)
    window.addEventListener('storage', read)
    document.addEventListener('visibilitychange', changed)
    return () => {
      clearInterval(timer)
      window.removeEventListener('town:cup', open)
      window.removeEventListener('storage', read)
      document.removeEventListener('visibilitychange', changed)
    }
  }, [enabled, refresh])
  const adopt = (p: Pet | null) => {
    if (p && !petGrid(p.grid)) return
    setPet(p)
    persist(petKey, p)
  }
  const known = new Set(Array.isArray(seen) ? seen : [])
  const unread = overview ? receipts(overview).filter((key) => !known.has(key)).length : 0
  return { enabled, view, overview, pet, unread, featured, feature, open: choose, adopt, refresh }
}

export const KeepsakeContext = createContext<ReturnType<typeof useTownKeepsakes> | null>(null)
export const useKeepsakes = () => useContext(KeepsakeContext)

export function CupPortal({ lang }: { lang: Lang }) {
  const keep = useKeepsakes()
  const frame = useRef<HTMLIFrameElement>(null)
  const modal = useRef<HTMLDialogElement>(null)
  const toOffice = useRef(false)
  const toPiece = useRef('')
  const view = keep?.view,
    select = keep?.open,
    refresh = keep?.refresh
  useEffect(() => {
    if (!view) return
    const dialog = modal.current!
    if (!dialog.open) dialog.showModal()
    let current: 'coffee' | 'clay' | null = null
    const presence = (detail: typeof current) => {
      if (current === detail) return
      current = detail
      window.dispatchEvent(new CustomEvent('town:cup-presence', { detail }))
    }
    presence(view === 'make' ? 'clay' : 'coffee')
    const receive = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      if (e.data?.type === 'cup:office') {
        toOffice.current = true
        dialog.close()
      } else if (e.data?.type === 'cup:piece' && typeof e.data.detail === 'string') {
        toPiece.current = e.data.detail
        dialog.close()
      } else if (e.data?.type === 'cup:exit') dialog.close()
      else if (e.data?.type === 'cup:changed') void refresh?.()
      else if (e.data?.type === 'cup:trail-changed') window.dispatchEvent(new CustomEvent('town:trail-changed'))
      else if (e.data?.type === 'cup:ordered')
        window.dispatchEvent(new CustomEvent('town:completed', { detail: 'coffee' }))
      else if (e.data?.type === 'cup:presence' && (e.data.detail === 'coffee' || e.data.detail === 'clay'))
        presence(e.data.detail)
    }
    window.addEventListener('message', receive)
    return () => {
      window.removeEventListener('message', receive)
      presence(null)
    }
  }, [view, refresh])
  if (!view) return null
  const params = new URLSearchParams({ space })
  if (typeof view === 'string') params.set('view', view)
  else if ('receipt' in view) {
    params.set('view', 'box')
    params.set('receipt', view.receipt)
  } else {
    params.set('cup', view.cup)
    params.set('view', 'order')
  }
  return (
    <dialog
      ref={modal}
      className="cup-portal"
      onClose={() => {
        select?.(undefined)
        void refresh?.()
        if (toOffice.current) {
          toOffice.current = false
          window.dispatchEvent(new CustomEvent('town:office'))
        }
        if (toPiece.current) {
          window.dispatchEvent(new CustomEvent('town:piece', { detail: toPiece.current }))
          toPiece.current = ''
        }
      }}
    >
      <iframe
        ref={frame}
        title={lang === 'zh' ? '杯底来信' : 'Cup letters'}
        src={'/cup/index.html?' + params}
        allow="camera 'self'"
      />
    </dialog>
  )
}

export function CupPreview({ shape, foam }: { shape: CupShape; foam?: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true
    void loadCupPainter()
      .then(() => {
        const canvas = ref.current
        if (!live || !canvas) return
        if (foam?.length !== 81) return window.Pottery?.paint(canvas, shape, true)
        const cup = getCupArt(shape)
        if (!cup) return
        canvas.width = 142
        canvas.height = 82
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(cup, 0, 0)
        ctx.fillStyle = '#542d37'
        ctx.fillRect(75, 8, 66, 66)
        ctx.fillStyle = '#fff2ce'
        ctx.fillRect(78, 11, 60, 60)
        foam.forEach((v, i) => {
          ctx.fillStyle = ['#884333', '#fff1bd', '#ffc082', '#a3ca84'][v] ?? '#884333'
          ctx.fillRect(81 + (i % 9) * 6, 14 + Math.floor(i / 9) * 6, 6, 6)
        })
      })
      .catch(() => {})
    return () => { live = false }
  }, [shape, foam])
  return <canvas ref={ref} className="cup-preview" aria-hidden="true" width={96} height={80}
    style={foam ? { width: 'min(100%, 218px)' } : undefined} />
}

export function CupLaunch({ make = false, lang, leave }: { make?: boolean; lang: Lang; leave: () => void }) {
  const keep = useKeepsakes()
  const zh = lang === 'zh'
  if (!keep?.enabled) return null
  const shape = keep.overview?.carried?.shape ?? {
    rim: 25,
    belly: 30,
    tall: 44,
    glaze: make ? 1 : 0,
    stamp: make ? 0 : 2,
  }
  return (
    <button
      type="button"
      className="cup-launch"
      onClick={() => {
        leave()
        keep.open(make ? 'make' : 'cafe')
      }}
    >
      <CupPreview shape={shape} />
      <span>
        <strong>{make ? (zh ? '亲手捏一只杯子' : 'Make a cup') : zh ? '杯底来信' : 'Cup letters'}</strong>
        <small>
          {make
            ? zh
              ? '拉坯、上釉，给下一位客人留句话'
              : 'Shape, glaze and leave a note'
            : zh
              ? '从杯架挑一只，等咖啡和故事一起上桌'
              : 'Choose a cup and discover its story'}
        </small>
      </span>
      <b>→</b>
    </button>
  )
}

export function TrailLaunch({ locationId, lang, leave }: { locationId: string; lang: Lang; leave: () => void }) {
  const keep = useKeepsakes()
  if (!keep?.enabled) return null
  const key = Object.entries(TOWN_STOPS).find(
    ([, s]) => ('shop' in s && s.shop === locationId) || ('spot' in s && s.spot === locationId),
  )?.[0]
  if (!key) return null
  return (
    <button
      type="button"
      className="pt-chip local-story"
      onClick={() => {
        leave()
        window.dispatchEvent(new CustomEvent('town:trail', { detail: key }))
      }}
    >
      {lang === 'zh' ? '这里的故事' : 'Local stories'} →
    </button>
  )
}
