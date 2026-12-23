import { areaSites, crossings, props, type Zone } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'

// Atlas regions are renderer data. Dimensions and placement come from the site layout.
// prettier-ignore
export const frames={
 falls:['river',6,8,612,606],mill:['river',632,21,616,563],pier:['river',637,719,587,464],
 hall:['square',900,8,874,861], coffee:['bay',428,19,393,386],vinyl:['bay',848,106,395,297],
 clay:['bay',8,435,397,371],tea:['bay',410,446,417,360],photo:['bay',850,439,383,368],
 beads:['bay',0,864,410,365],arcade:['bay',416,889,412,342],rear:['bay',834,855,410,375],
 arch:['square',8,41,872,800],oak:['garden',412,0,424,404],cherry:['garden',837,9,417,398],
 fountain:['garden',7,472,396,335],seat:['garden',430,544,390,245],board:['garden',854,446,390,362],
 gacha:['garden',104,850,205,382],lamp:['garden',540,836,165,410],flowers:['garden',827,896,427,323],
 office:['hills',14,27,396,357],library:['hills',426,25,398,360],diner:['hills',838,10,410,375],
 games:['hills',9,445,397,337],zen:['hills',411,422,427,368],gym:['hills',840,428,410,360],
 lighthouse:['hills',26,817,354,424],boat:['hills',421,830,401,394],stage:['hills',827,866,427,349],
} as const
export type Frame = keyof typeof frames
export type Model = Point & {
  kind: Frame | 'fire' | 'mat' | 'sign' | 'pier' | 'mill' | 'falls'
  w: number
  h: number
  stop?: string
  thickness?: number
}

export function scenery(area: Zone) {
  const list: Model[] = [...areaSites[area], ...props[area]].map((site) => site.model)
  function add(kind: Model['kind'], x: number, y: number, w: number, h: number) {
    list.push({ kind, x, y, w, h })
  }
  if (area === 'bay') {
    add('lamp', 1077, 804, 41, 104)
    add('pier', 630, 775, 75, 59)
    add('pier', 946, 798, 48, 37)
    add('boat', 1323, 967, 142, 147)
    add('boat', 517, 1188, 182, 174)
    add('boat', 1495, 1105, 136, 141)
    for (const [x, y] of [
      [353, 810],
      [426, 750],
      [603, 748],
      [946, 759],
      [1098, 735],
      [1252, 784],
      [1414, 782],
      [730, 311],
      [920, 304],
      [315, 583],
      [195, 536],
      [1133, 574],
      [1500, 683],
      [616, 542],
      [1053, 482],
    ])
      add('flowers', x, y, 63, 37)
  } else if (area === 'commons') {
    add('lamp', 1045, 771, 44, 105)
    for (const [x, y] of [
      [980, 436],
      [1032, 411],
      [650, 235],
      [762, 135],
      [180, 390],
      [321, 602],
      [583, 558],
      [1556, 418],
      [1221, 548],
    ])
      add('flowers', x, y, 74, 43)
  } else {
    add('falls', 592, 102, 240, 249)
    add('falls', 1088, 175, 198, 213)
    add('seat', 720, 575, 74, 36)
    for (const [x, y] of [
      [813, 578],
      [896, 564],
      [1364, 694],
      [407, 397],
      [384, 481],
      [209, 610],
      [1024, 758],
      [959, 296],
      [736, 311],
    ])
      add('flowers', x, y, 88, 48)
  }
  // A staggered treeline leaves the harbor open on the south side.
  for (let i = 0; i < 25; i++) {
    const x = i * 83 - 115,
      y = -12 - Math.cos(i * 1.4) * 33
    const h = 148 + Math.sin(i * 1.6) * 59
    add(area === 'bay' && i % 8 === 1 ? 'cherry' : 'oak', x, y, h * 1.35, h)
    if (i % 2 === 0) add('flowers', x, y + 33, 136, 68)
    if (area !== 'bay') add('oak', x, 1050 + Math.cos(i * 2) * 54, h * 1.18, h)
  }
  for (let i = 0; i < 9; i++) {
    for (const x of [-71, 1724]) {
      const y = 29 + 93 * i
      if (area === 'bay' && y > 710) continue
      add('oak', x, y, 219, 160 + Math.sin(x + i) * 44)
      add('flowers', x < 0 ? 0 : 1667, y, 89, 60)
    }
  }
  for (const crossing of crossings[area]) list.push(crossing.model)
  return list
}
