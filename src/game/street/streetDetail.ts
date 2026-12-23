import type { Zone } from '../../packs/districts'

// Keep a district usable on a low-memory device without changing its layout,
// hit targets or room. Multiple districts can be selected with repeated keys.
export function liteDistrict(area: Zone, search = globalThis.location?.search) {
  const list = new URLSearchParams(search).getAll('lite')
  return list.includes('all') || list.includes(area)
}

// District presentation releases share one collision map, resident identity
// and store. A rollback never changes coordinates or rewrites a save.
export type Edition = 'classic' | 'current'
export const releases: Record<Zone, Edition> = { bay: 'current', commons: 'current', valley: 'current' }

export function districtEdition(area: Zone, space: string, search = globalThis.location?.search): Edition {
  const params = new URLSearchParams(search)
  for (const mode of ['classic', 'current'] as const) {
    const requested = params.getAll(mode)
    if (requested.includes('all') || requested.includes(area)) return mode
  }
  try {
    const stored = localStorage.getItem('town.edition.' + space + '.' + area)
    if (stored === 'classic' || stored === 'current') return stored
  } catch {
    /* Private browsing still supports URL overrides. */
  }
  return releases[area]
}

export function saveEdition(area: Zone, space: string, edition: Edition) {
  try {
    const key = 'town.edition.' + space + '.' + area
    if (edition === releases[area]) localStorage.removeItem(key)
    else localStorage.setItem(key, edition)
  } catch {
    /* The in-memory choice still applies until reload. */
  }
}
