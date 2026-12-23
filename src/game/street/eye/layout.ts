import { allStops, exits, type Destination, type Zone } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'

// Foreground items have their own footings. The action always uses the
// existing street stop, including when the door is above a flight of stairs.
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
  const list: Model[] = []
  function add(
    kind: Model['kind'],
    x: number,
    y: number,
    w: number,
    h: number,
    stop?: string,
    thickness?: number,
  ) {
    list.push({ kind, x, y, w, h, stop, thickness })
  }
  function house(key: Frame & Destination, w: number, h: number, depth: number, offset = 82) {
    const door = allStops[key]
    add(key, door.x, door.y - offset, w, h, key, depth)
  }
  if (area === 'bay') {
    house('hall', 239, 222, 65, 92)
    house('coffee', 218, 148, 105)
    house('vinyl', 175, 121, 97)
    house('photo', 126, 121, 58)
    house('beads', 202, 126, 65)
    house('arcade', 168, 130, 61)
    house('clay', 222, 151, 97)
    house('tea', 171, 127, 85)
    house('stage', 177, 122, 43, 58)
    add('lighthouse', 1556, 764, 111, 230, 'lighthouse')
    add('arch', 830, 679, 177, 137, 'gate')
    add('gacha', 441, 583, 39, 74, 'gacha')
    add('fountain', 837, 495, 111, 68, 'fountain')
    add('seat', 688, 534, 75, 34)
    add('seat', 977, 530, 71, 34)
    add('board', 1010, 450, 81, 79, 'board')
    add('lamp', 645, 505, 48, 114)
    add('lamp', 1077, 804, 41, 104)
    add('lamp', 350, 372, 43, 103)
    add('cherry', 262, 548, 292, 231)
    add('fire', 181, 821, 63, 60, 'camp')
    add('mat', 269, 113, 116, 23, 'picnic')
    add('pier', 1148, 861, 73, 55, 'pier')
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
    house('office', 315, 183, 144)
    house('library', 243, 176, 78)
    house('diner', 309, 160, 143)
    house('games', 348, 182, 141)
    add('oak', 987, 412, 322, 281)
    add('seat', 892, 440, 86, 38)
    add('lamp', 668, 253, 45, 107)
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
    house('zen', 305, 192, 125, 74)
    house('gym', 253, 158, 105, 81)
    add('mat', 250, 404, 118, 22, 'yoga')
    add('falls', 592, 102, 240, 249)
    add('falls', 1088, 175, 198, 213)
    add('mill', 1429, 686, 200, 170)
    add('lamp', 901, 556, 47, 92)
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
  for (const [key, p] of Object.entries(exits[area])) add('sign', p.x, p.y, 85, 71, 'to_' + key)
  return list
}
