import { compileSites, type Destination, type Light, type Site, type Zone } from './siteCompiler'
import { bayDefinitions, roomDefinitions } from './siteDefinitions'
import { props } from './sceneProps'

// Optional layout overrides are foot anchors. Only change the shared layout
// when room clients agree on the same collision map.
export const harbor = compileSites(bayDefinitions)
export const campus = compileSites(roomDefinitions)
export const sites = { ...harbor.sites, ...campus.sites } satisfies Record<Destination, Site>
export const allStops = { ...harbor.stops, ...campus.stops }

function list(area: Zone) {
  return Object.values(sites).filter((site) => site.area === area)
}

export const areaSites = { bay: list('bay'), commons: list('commons'), valley: list('valley') }

export function displayAnchor(key: Destination, kind: string, view: 'map' | 'eye' = 'map') {
  return sites[key].slots[view][kind === 'place' ? 'place' : 'artwork']
}

const pathLights: Record<Zone, Light[]> = {
  bay: [],
  commons: [[836, 97, 75]],
  valley: [[808, 783, 122]],
}

export function siteLights(area: Zone) {
  return [...areaSites[area], ...props[area]].flatMap((site) => site.lights).concat(pathLights[area])
}

export function siteWindows(area: Zone) {
  return areaSites[area].flatMap((site) => site.windows)
}
