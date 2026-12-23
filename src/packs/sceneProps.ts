import { rect } from './neighborhoods'
import { placeProp, type PropDefinition, type Zone } from './siteCompiler'
import type { Point } from './walk-map'

// Non-interactive props can be placed independently of buildings. Like sites,
// each has a local silhouette and a footprint separate from its visible size.
// prettier-ignore
const definitions = {
  cherry: {
    source: { area: 'bay', x: 267, y: 586 },
    model: { kind: 'cherry', x: -5, y: -38, w: 292, h: 231 },
    cutout: [
      -147,-126, -117,-144, -109,-161, -83,-165, -86,-179, -71,-193, -52,-188, -41,-207, -13,-194,
      11,-205, 38,-209, 41,-197, 79,-188, 70,-177, 106,-174, 105,-157, 123,-161, 127,-140,
      148,-125, 133,-105, 159,-90, 135,-71, 118,-65, 99,-49, 58,-59, 36,-48, 16,-36,
      19,-11, 37,-4, 11,-3, 3,10, -10,0, -41,5, -22,-13, -16,-42, -27,-58,
      -63,-81, -88,-66, -104,-83, -89,-99, -123,-105, -138,-104,
    ],
    footprints: [rect(-28,-87, 28,-2)],
  },
  westSeat: {
    source: { area: 'bay', x: 697, y: 549 },
    model: { kind: 'seat', x: -9, y: -15, w: 75, h: 34 },
    cutout: [
      -34,-41, 20,-53, 24,-34, 39,-29, 38,-11, 31,-10, 31,-22, -5,-11, -5,2,
      -12,2, -12,-10, -20,-13, -20,-4, -27,-4, -28,-25, -33,-27,
    ],
    footprints: [rect(-31,-28, 32,-3)],
  },
  eastSeat: {
    source: { area: 'bay', x: 977, y: 549 },
    model: { kind: 'seat', x: 0, y: -19, w: 71, h: 34 },
    cutout: [
      -33,-24, -20,-27, -18,-47, 33,-36, 28,-12, 26,2, 20,0, 20,-10, 17,-8,
      17,4, 9,3, 9,-9, -16,-15, -16,-7, -21,-8, -21,-15, -26,-18, -26,-4,
      -32,-5,
    ],
    footprints: [rect(-29,-27, 26,-4)],
  },
  plazaLamp: {
    source: { area: 'bay', x: 641, y: 536 },
    model: { kind: 'lamp', x: 4, y: -31, w: 48, h: 114 },
    cutout: [
      -22,-160, -6,-160, -6,-170, -2,-173, 4,-172, 4,-161, 25,-161, 25,-151, 21,-150,
      21,-137, 30,-130, 30,-105, 20,-98, 11,-105, 11,-130, 16,-135, 16,-151, 5,-139,
      7,0, -8,0, -6,-134, -17,-149, -22,-150,
    ],
    footprints: [rect(-12,-41, 9,0)],
    lights: [[19, -108, 66]],
  },
  westLamp: {
    source: { area: 'bay', x: 357, y: 389 },
    model: { kind: 'lamp', x: -7, y: -17, w: 43, h: 103 },
    cutout: [
      -22,-182, -6,-182, -6,-199, -2,-203, 5,-202, 5,-182, 23,-182, 23,-172, 13,-172,
      6,-159, 6,-2, -7,0, -6,-156, -11,-171, -21,-171,
    ],
    footprints: [rect(-6,-30, 8,0)],
  },
  eastLamp: {
    source: { area: 'bay', x: 1386, y: 415 },
    model: { kind: 'lamp', x: -2, y: -23, w: 43, h: 103 },
    cutout: [
      -27,-195, -6,-195, -6,-203, 0,-206, 4,-204, 4,-194, 20,-194, 20,-184, 14,-184,
      6,-171, 8,0, -8,1, -6,-169, -13,-183, -15,-174, -8,-164, -9,-144, -15,-138,
      -23,-140, -26,-164, -20,-173, -20,-183, -27,-184,
    ],
    footprints: [rect(-13,-31, 9,-3)],
    lights: [[-18, -157, 55]],
  },
  oak: {
    source: { area: 'commons', x: 982, y: 443 },
    model: { kind: 'oak', x: 5, y: -31, w: 322, h: 281 },
    cutout: [
      -182,-110, -156,-128, -174,-148, -164,-176, -132,-192, -143,-200, -112,-224, -92,-251, -69,-238,
      -58,-283, -20,-295, 8,-284, 28,-292, 51,-272, 45,-255, 82,-242, 91,-225, 125,-204,
      126,-180, 171,-175, 195,-161, 205,-129, 223,-89, 206,-66, 175,-74, 165,-50, 141,-68,
      112,-56, 86,-86, 65,-90, 28,-85, 16,-60, 20,-22, 32,-10, -10,2, -40,9,
      -31,-15, -24,-39, -31,-63, -46,-87, -79,-69, -105,-79, -141,-87, -169,-80,
    ],
    footprints: [rect(-47,-75, 60,27)],
  },
  oakSeat: {
    source: { area: 'commons', x: 896, y: 459 },
    model: { kind: 'seat', x: -4, y: -19, w: 86, h: 38 },
    cutout: [
      -42,-33, -28,-36, -24,-56, 40,-43, 35,-16, 34,1, 27,1, 27,-12, 22,-8,
      22,6, 14,6, 14,-9, -30,-22, -30,-9, -39,-10,
    ],
    footprints: [rect(-42,-36, 34,0)],
  },
  laundry: {
    source: { area: 'commons', x: 696, y: 272 },
    model: { kind: 'lamp', x: -28, y: -19, w: 45, h: 107 },
    cutout: [
      -63,-109, -53,-110, -51,-100, -22,-92, 4,-90, 35,-92, 55,-99, 56,-106, 67,-107,
      65,-98, 69,-96, 66,-91, 63,-3, 57,0, 55,-40, 51,-36, 48,-53, 44,-51,
      41,-84, 16,-81, 15,-47, -4,-47, -3,-82, -9,-82, -10,-59, -25,-59, -25,-85,
      -51,-93, -52,-2, -63,-3,
    ],
    footprints: [rect(-58,-46, 68,0)],
  },
  stoneLamp: {
    source: { area: 'valley', x: 854, y: 560 },
    model: { kind: 'lamp', x: 47, y: -4, w: 47, h: 92 },
    cutout: [
      -37,-80, -9,-92, -10,-104, 0,-112, 12,-107, 14,-94, 38,-82, 38,-72, 21,-64,
      20,-49, 28,-43, 27,-34, 20,-31, 24,1, -22,1, -17,-31, -26,-35, -26,-42,
      -19,-46, -20,-65, -37,-71,
    ],
    footprints: [[-189,32, -124,-19, -22,-48, 78,-35, 135,7, 51,53, -41,64, -126,52]],
    lights: [[0, -57, 68]],
  },
  mill: {
    source: { area: 'valley', x: 1460, y: 748 },
    model: { kind: 'mill', x: -31, y: -62, w: 200, h: 170 },
    cutout: [
      -87,-145, -28,-194, 116,-204, 168,-146, 167,-138, 151,-132, 152,-84, 91,-65, 48,-37,
      13,-22, -8,-3, -45,-3, -61,-24, -77,-50, -75,-82, -61,-108, -61,-139, -86,-139,
    ],
  },
} satisfies Record<string, PropDefinition>

type PropKey = keyof typeof definitions
export type SceneProp = ReturnType<typeof placeProp<PropKey, PropDefinition>>
export function compileProps(origins: Partial<Record<PropKey, Point>> = {}) {
  const props: Record<Zone, SceneProp[]> = { bay: [], commons: [], valley: [] }
  const propByKey = {} as Record<PropKey, SceneProp>
  for (const key of Object.keys(definitions) as PropKey[]) {
    const prop = placeProp(key, definitions[key], origins[key])
    propByKey[key] = prop
    props[prop.area].push(prop)
  }
  return { props, propByKey }
}

export const { props, propByKey } = compileProps()

export function propFootprints(area: Zone) {
  return props[area].flatMap((prop) => prop.footprints)
}
