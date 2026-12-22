import { type Item, isSite } from './trails/trailMap'
import type { Destination } from '../packs/districts'

export type BoardPlan = { id: string; title: string; at: number; dest: Destination; host: boolean }
export const planGrace = 10 * 60000

// Parse a wall-clock selection in the host's time zone exactly once.
// Reject skipped hours at a daylight-saving transition.
export function localMeeting(day: unknown, clock: unknown): number | undefined {
  if (
    typeof day !== 'string' ||
    typeof clock !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)
  )
    return
  const date = new Date(day + 'T' + clock)
  if (!Number.isFinite(+date)) return
  const local = new Date(+date - date.getTimezoneOffset() * 60000).toISOString()
  return local.slice(0, 16) === day + 'T' + clock ? +date : undefined
}
export function meetingTime(data: Record<string, unknown>): number | undefined {
  const n = data.startsAt
  if (n === undefined) return localMeeting(data.day, data.at)
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000 ? n : undefined
}

// Resolve against the current server response, not a second calendar cache.
// Removing either the source post or one's RSVP therefore cancels a reminder.
export function boardPlans(collection: Item[]): BoardPlan[] {
  const registrations = new Set(
    collection.filter((i) => i.mine && !i.local && i.kind === 'rsvp' && i.from === 'board').map((i) => i.parentId),
  )
  return collection
    .flatMap((item): BoardPlan[] => {
      if (
        item.local ||
        item.kind !== 'invite' ||
        item.from !== 'board' ||
        !isSite(item.to) ||
        !(item.mine || registrations.has(item.id))
      )
        return []
      const at = meetingTime(item.data)
      return at ? [{ id: item.id, title: item.title, at, dest: item.to, host: item.mine }] : []
    })
    .sort((a, b) => a.at - b.at)
}
