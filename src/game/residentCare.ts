import { commandFetch } from '../lib/commandFetch'
import { traveler, existingTraveler } from './traveler'
import { space } from './bayIdentity'
import { AccountError, type Account } from './account'

export async function care<T>(action: object, room = space, operator?: string): Promise<T> {
  const result = await commandFetch('/care-api?space=' + encodeURIComponent(room), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + (operator ?? traveler()), 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  })
  const data = await result.json()
  if (!result.ok) throw new AccountError(data.error, result.status)
  return data
}

type Page = { data: Record<string, unknown[]>; next: { section: number; offset: number } | null }
export async function downloadAccount(user: Account) {
  const id = existingTraveler()
  const rooms = new Map<string, Record<string, unknown[]>>()
  for (const room of new Set(['town', space, ...(user.rooms ?? [])])) {
    let cursor: Page['next'] = null
    const items: Record<string, unknown[]> = {}
    do {
      if (existingTraveler() !== id) throw Error()
      const page: Page = await care({ action: 'export', cursor: cursor ?? {} }, room)
      for (const [name, rows] of Object.entries(page.data)) (items[name] ??= []).push(...rows)
      cursor = page.next
    } while (cursor)
    rooms.set(room, items)
  }
  if (existingTraveler() !== id) throw Error()
  const data = {
    exportedAt: new Date().toISOString(),
    profile: user.profile,
    mailbox: user.hint,
    devices: user.devices.map(({ label, created, expires }) => ({ label, created, expires })),
    rooms: Object.fromEntries(rooms),
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = 'PopTown-' + data.exportedAt.slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

// Sharing never waits for measurement. A server-side opt-in is required to count.
export function markShared() {
  if (existingTraveler()) void care({ action:'shared' }).catch(() => {})
}
