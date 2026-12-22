import { isDiscoverable } from '../../shared/places.mjs'
import { commandFetch } from '../lib/commandFetch'
import { existingTraveler, traveler } from './traveler'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { TownSnapshot } from '../../shared/street'
import { publicFindings, type Finding } from '../core/townGazette'
import { space } from './bayIdentity'
import { readLocal, writeLocal } from './trails/deskMemory'
import { isSite, label, loadShelf, type Item } from './trails/trailMap'
import type { CupNews } from './keepsakes'

const key = 'poptown.scout.' + space
type Trip = { tone: number; keyword: string; until: number; start: number }
type Report = { story: Finding | null; unread: boolean; time: number }
export const personalities = [
  { zh: '海边拾荒者', en: 'Beachcomber', places: ['pier', 'lighthouse', 'camp', 'gate', 'library'] },
  { zh: '手作收藏家', en: 'Collector', places: ['clay', 'beads', 'coffee', 'photo', 'gacha'] },
  { zh: '街头乐手', en: 'Busker', places: ['vinyl', 'stage', 'camp', 'arcade', 'games'] },
  { zh: '慢生活家', en: 'Slow traveler', places: ['library', 'zen', 'picnic', 'tea', 'yoga'] },
]

type PublicStory = Pick<Item, 'id' | 'createdAt' | 'from' | 'to' | 'kind' | 'title' | 'author' | 'text'>

function asFinding(item: PublicStory): Finding {
  const bottle = item.from === 'pier' || item.kind === 'bottle'
  const line = [item.title, item.author, item.text.slice(0, 100)].filter(Boolean).join(' · ')
  return {
    id: item.id,
    createdAt: item.createdAt,
    place: item.from,
    trailTo: item.to,
    timeLabel: new Date(item.createdAt).toLocaleDateString(),
    icon: bottle ? '💌' : '✦',
    headline: {
      zh: bottle ? '码头的漂流瓶' : label(item.from, 'zh'),
      en: bottle ? 'A message in a bottle' : label(item.from, 'en'),
    },
    detail: { zh: line, en: line },
  }
}
export function trailFindings(items: Item[]): Finding[] {
  return items
    .filter((item) => !item.mine && !item.local && isDiscoverable(item.kind) && isSite(item.from) && isSite(item.to))
    .map(asFinding)
}

type HostedTrip = {
  tone: number
  start: number
  until: number
  done: boolean
  story: PublicStory | null
}
type ReturnedTrip = Omit<HostedTrip, 'story'> & { story: Finding | null; deadline: number }

// Deliberately separate from the local trip object: the browser's notes,
// private keyword, saved works and reading history never enter this request.
export async function requestHostedTrip(action?: number | 'cancel'): Promise<ReturnedTrip | null> {
  if (!space) throw new Error('Invalid space')
  const token = typeof action === 'number' ? traveler() : existingTraveler()
  if (!token) return null
  const body =
    typeof action === 'number'
      ? { action: 'start', tone: action }
      : action === 'cancel'
        ? { action: 'cancel' }
        : undefined
  const res = await commandFetch('/scout-api?' + new URLSearchParams({ space }), {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    cache: 'no-store',
    redirect: 'error',
    keepalive: !!body,
    signal: AbortSignal.timeout(10_000),
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error('Scout unavailable')
  const { trip, now } = (await res.json()) as { trip: HostedTrip | null; now: number }
  if (!trip) return null
  const item = trip.story
  return {
    ...trip,
    deadline: Date.now() + trip.until - now,
    story: item && isSite(item.from) && isSite(item.to) && isDiscoverable(item.kind) ? asFinding(item) : null,
  }
}
function useHostedScout(enabled: boolean, open: boolean) {
  const [run, store] = useState<ReturnedTrip | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, fail] = useState(false)
  const [seconds, remaining] = useState(0)
  const [read, mark] = useState(() => readLocal<number>(key + '.hostedRead', 0))
  const active = useRef(false)
  const request = useCallback(
    async (action?: number | 'cancel') => {
      if (!enabled || active.current) return
      active.current = true
      setBusy(true)
      if (typeof action === 'number') writeLocal(key + '.hosted', true)
      try {
        const trip = await requestHostedTrip(action)
        store(trip)
        remaining(trip ? Math.max(0, Math.ceil((trip.deadline - Date.now()) / 1000)) : 0)
        writeLocal(key + '.hosted', !!trip)
        fail(false)
      } catch {
        fail(true)
      } finally {
        active.current = false
        setBusy(false)
      }
    },
    [enabled],
  )
  useEffect(() => {
    if (!enabled) return
    if (open || readLocal(key + '.hosted', false)) void request()
  }, [enabled, open, request])
  useEffect(() => {
    if (!run || run.done || failed) return
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((run.deadline - Date.now()) / 1000))
      remaining(left)
      if (!left) void request()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [run, failed, request])
  useEffect(() => {
    if (run?.done && open) {
      mark(run.until)
      writeLocal(key + '.hostedRead', run.until)
    }
  }, [run, open])
  const returned: Report | undefined =
    run?.done && !failed ? { story: run.story, time: run.until, unread: run.until !== read } : undefined
  return { run, returned, seconds, busy, failed, request }
}

export function findStory(all: Finding[], tone: number, keyword: string, seen: string[]) {
  const places = personalities[tone]?.places ?? []
  const words = keyword
    .trim()
    .toLowerCase()
    .split(/[ ,，、]+/)
    .filter(Boolean)
  const filtered = all.filter(
    (f) =>
      !seen.includes(f.id) &&
      !f.id.includes('-local-') &&
      (!words.length ||
        words.some((w) =>
          [f.headline.zh, f.headline.en, f.detail.zh, f.detail.en, f.place].join(' ').toLowerCase().includes(w),
        )),
  )
  const weight = (s: Finding) =>
    (places.includes(s.place) ? 4 : 0) + (s.trailTo ? 1 : 0) + (s.place === places[0] ? 1 : 0)
  return filtered.sort((a, b) => weight(b) - weight(a) || b.createdAt - a.createdAt)[0] ?? null
}

export function useTownScout(enabled: boolean, snapshot: TownSnapshot, cups: CupNews[] | undefined, open: boolean) {
  const hosted = useHostedScout(enabled, open)
  const [trip, pack] = useState<Trip>()
  const [report, deliver] = useState<Report | undefined>(() =>
    enabled ? readLocal(key + '.report', undefined) : undefined,
  )
  const [saved, save] = useState<Finding[]>(() => (enabled ? readLocal(key + '.saved', []) : []))
  const [waiting, wait] = useState(false)
  const [now, tick] = useState(Date.now)
  const [error, notify] = useState(false)
  const current = useRef({ snapshot, cups })
  current.current = { snapshot, cups }
  const latest = useRef(0)
  const trail = useRef<Finding[]>([])
  const [readIds] = useState<string[]>(() => (enabled ? readLocal(key + '.seen', []) : []))
  const seen = useRef(readIds)
  const updateReport = (value?: Report) => {
    deliver(value)
    writeLocal(key + '.report', value ?? null)
  }
  useEffect(() => {
    if (report?.unread && open) updateReport({ ...report, unread: false })
  }, [open, report])
  useEffect(() => {
    if (!trip) return
    const { until, tone, keyword } = trip
    const serial = ++latest.current
    let loading = false
    let checked = 0
    function choose() {
      const { snapshot, cups } = current.current
      const choices = [...publicFindings(snapshot, cups), ...trail.current]
      const story = findStory(choices, tone, keyword, seen.current)
      updateReport({ story, time: Date.now(), unread: true })
      if (story) {
        seen.current = [story.id, ...seen.current].slice(0, 100)
        writeLocal(key + '.seen', seen.current)
      }
      pack(undefined)
      wait(false)
    }
    async function poll() {
      const n = Date.now()
      tick(n)
      if (loading) return
      if (n >= until && checked && n - checked < 3000) return choose()
      if (n - checked < 12000 && n < until) return
      checked = n
      loading = true
      try {
        const shelf = await loadShelf()
        if (latest.current !== serial) return
        trail.current = trailFindings(shelf.items)
        notify(false)
      } catch {
        if (latest.current !== serial) return
        trail.current = []
        notify(true)
      } finally {
        loading = false
      }
      if (latest.current === serial && Date.now() >= until) choose()
    }
    void poll()
    const timer = window.setInterval(poll, 1000)
    return () => {
      window.clearInterval(timer)
      latest.current++
    }
  }, [trip])
  function begin(tone: number, keyword: string, seconds: number) {
    const n = Date.now()
    updateReport()
    tick(n)
    pack({ tone, keyword, start: n, until: n + seconds * 1000 })
    wait(!seconds)
  }
  function cancel() {
    latest.current++
    pack(undefined)
    wait(false)
  }
  function bookmark(list: Finding[]) {
    save(list)
    writeLocal(key + '.saved', list)
  }
  return {
    trip,
    hosted,
    localReport: report,
    report: hosted.returned?.unread ? hosted.returned : report,
    saved,
    now,
    error,
    waiting,
    bookmark,
    begin,
    cancel,
    dismiss: () => updateReport(),
    returnNow: () => {
      if (trip) pack({ ...trip, until: Date.now() })
    },
  }
}

export const ScoutContext = createContext<ReturnType<typeof useTownScout> | null>(null)
export const useScout = () => useContext(ScoutContext)
