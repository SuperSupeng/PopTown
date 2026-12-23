import type { Zone } from '../../../packs/districts'
import { liteDistrict } from '../streetDetail'
import { picture } from '../streetActors'

// A facade's high-detail art is optional. Never make a camera transition
// wait for it. Only the current district references the decoded close-ups.
const facades: Record<Zone, readonly string[]> = {
  bay: ['coffee', 'vinyl', 'clay', 'tea', 'photo', 'beads', 'arcade', 'stage'],
  commons: ['office', 'library', 'diner', 'games'],
  valley: ['zen', 'gym'],
}
export function nearShops(area: Zone) {
  const lite = liteDistrict(area)
  const art = new Map<string, HTMLImageElement>()
  return (kind: string) => {
    if (lite || !facades[area].includes(kind)) return
    let img = art.get(kind)
    if (!img) {
      img = picture('/assets/town/near-' + kind + '.webp')
      img.decoding = 'async'
      art.set(kind, img)
    }
    return img.complete && img.naturalWidth > 0 ? img : undefined
  }
}
