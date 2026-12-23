import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { validDecor } from '../shared/decor.mjs'
import { architecture, type Panel } from '../src/packs/architecture'
import { sites, type Destination } from '../src/packs/districts'
import { compileProps, propByKey } from '../src/packs/sceneProps'
import { placeSite } from '../src/packs/siteCompiler'
import {
  counter,
  defaultDecor,
  floorplan,
  furnitureKinds,
  hasInterior,
  threshold,
  welcome,
  type Decor,
} from '../src/game/street/interior/layout'
import { Visit } from '../src/game/street/interior/visit'

const all = Object.keys(sites) as Destination[]
const rooms = all.filter(hasInterior)
function checkWebp(name: string) {
  const webp = readFileSync('public/assets/town/interior-' + name + '.webp')
  expect(webp.toString('ascii', 8, 12)).toBe('WEBP')
  expect(webp.byteLength).toBeLessThan(180 * 1024)
}
function verifyRoute(site: Destination, decor: Decor) {
  const room = floorplan(site, decor)
  expect(room.paths.clearPath(counter, threshold), site).toBe(true)
  for (const target of room.targets) {
    const path = room.paths.route(welcome, target.at)
    expect(path.at(-1), site).toEqual(target.at)
    let start = welcome
    for (const point of path) {
      expect(room.paths.clearPath(start, point)).toBe(true)
      start = point
    }
    expect(room.nearby(target.at)).toBe(target)
    if (target.key === 'fixture') {
      const f = target.item
      expect(room.select({ x: f.x, y: f.y - f.height / 2 })).toBe(target)
      expect(room.paths.canWalk(f.x, f.y - 12)).toBe(f.kind === 'rug')
    }
  }
}

describe('interior layout', () => {
  it('covers each building and has separate shared artwork for pop-up shops', () => {
    expect(rooms).toEqual(all.filter((key) => sites[key].model.thickness))
    expect(rooms).toHaveLength(15)
    expect(hasInterior('constructor')).toBe(false)
    for (const site of rooms) checkWebp(site)
    checkWebp('workshop')
    checkWebp('furniture')
  })
  it('offers a clear aisle and reachable destinations for each layout', () => {
    for (const site of all) {
      const style = defaultDecor(site)
      expect(validDecor(style)).toBe(true)
      verifyRoute(site, style)
    }
    for (const kind of furnitureKinds) {
      const furniture = Array.from({ length: 6 }, (_, slot) => ({ slot, kind }))
      verifyRoute('gacha', { palette: 'sage', furniture })
    }
    verifyRoute('hall', { palette: 'indigo', furniture: [] })
  })
  it('ignores duplicates, stray positions and unknown furniture at the display boundary', () => {
    const bad = {
      palette: 'honey',
      furniture: [
        { kind: 'chair', slot: 0 },
        { kind: 'shelf', slot: 0 },
        { kind: 'lamp', slot: -1 },
        { kind: 'rug', slot: 6 },
        { kind: 'chair', slot: 1.2 },
        { kind: 'unknown', slot: 4 },
      ],
    } as Decor
    expect(floorplan('coffee', bad).furniture.map((f) => f.kind)).toEqual(['chair'])
  })
})
function setup() {
  const controls = { onUse: vi.fn(), onExit: vi.fn() }
  const room = floorplan('coffee', {
    palette: 'rose',
    furniture: furnitureKinds.map((kind, slot) => ({ kind, slot })),
  })
  const v = new Visit(room, controls)
  function finish() {
    for (let i = 0; i < 360 && v.journey.active; i++) {
      v.advance(1 / 60, undefined, false)
      expect(room.paths.canWalk(v.player.x, v.player.y)).toBe(true)
    }
    expect(v.journey.active).toBe(false)
  }
  return { v, room, finish, ...controls }
}

describe('a shop visit', () => {
  it('walks up before using a desk and cancels on manual input or pause', () => {
    const { v, onUse, finish } = setup()
    const bell = { x: 486, y: 196 }
    v.walk(bell)
    v.advance(0.6, undefined, false)
    expect(onUse).not.toHaveBeenCalled()
    v.advance(0.05, { x: 1, y: 0 }, false)
    finish()
    expect(onUse).not.toHaveBeenCalled()
    v.walk(bell)
    v.pause()
    finish()
    expect(onUse).not.toHaveBeenCalled()
    v.walk(bell)
    finish()
    expect(v.player).toMatchObject(counter)
    expect(onUse).toHaveBeenCalledTimes(1)
    v.interact()
    finish()
    expect(onUse).toHaveBeenCalledTimes(2)
  })
  it('uses all furniture by pointer, can stand via E and turns off one lamp at a time', () => {
    const { v, room, finish } = setup()
    for (const f of room.furniture) {
      v.walk({ x: f.x, y: f.y - 36 })
      finish()
      if (f.kind === 'chair' || f.kind === 'rug') {
        expect(v.action).toBe('rise')
        expect(v.seated).toBe(f)
        v.interact()
        expect(v.seated).toBeUndefined()
      } else if (f.kind === 'lamp') {
        expect([...v.unlit]).toEqual([f.slot])
        v.interact()
        finish()
        expect(v.unlit.size).toBe(0)
      } else {
        expect(v.active).toBe(f)
        v.advance(3, undefined, true)
        expect(v.active).toBeUndefined()
      }
    }
  })
  it('stops at the legs with keyboard walking and leaves by the threshold', () => {
    const { v, onExit, room } = setup()
    const shelf = room.furniture[4]
    v.advance(2, { x: -1, y: 0 }, false)
    expect(v.player.x).toBeGreaterThan(shelf.x + shelf.width / 2)
    expect(room.paths.canWalk(v.player.x - 1, v.player.y)).toBe(false)
    Object.assign(v.player, welcome)
    v.advance(0.42, { x: 0, y: 1 }, false)
    expect(onExit).toHaveBeenCalledTimes(1)
  })
  it('routes from the far edge around the desk to the exit', () => {
    const { v, onExit, finish } = setup()
    Object.assign(v.player, { x: 63, y: 238 })
    v.walk(threshold)
    expect(onExit).not.toHaveBeenCalled()
    finish()
    expect(onExit).toHaveBeenCalledTimes(1)
    expect(v.player).toMatchObject(threshold)
  })
})

function checkParts(item: Parameters<typeof architecture>[0], shifted: Parameters<typeof architecture>[0]) {
  const { left, right, top, bottom } = item.cutoutBounds
  const panels = architecture(item)
  const all = panels.flatMap((p) => p.boxes)
  const painted = all.reduce((sum, [, , w, h]) => sum + w * h, 0)
  expect(painted).toBe((right - left) * (bottom - top))
  for (let i = 0; i < all.length; i++) {
    const [x, y, w, h] = all[i]
    expect(x >= left && y >= top && x + w <= right && y + h <= bottom).toBe(true)
    for (const [ax, ay, aw, ah] of all.slice(i + 1)) {
      expect(ax >= x + w || ay >= y + h || ax + aw <= x || ay + ah <= y).toBe(true)
    }
  }
  const translated = panels.map<Panel>(({ kind, boxes }) => ({
    kind,
    boxes: boxes.map(([x, y, w, h]) => [x + 12, y - 31, w, h]),
  }))
  expect(architecture(shifted)).toEqual(translated)
  return panels.map((p) => p.kind)
}

it('partitions all facades and both trees once and keeps their original anchor on relocation', () => {
  for (const key of rooms) {
    const item = sites[key]
    const moved = placeSite(key, item.local, { x: item.stop.x + 12, y: item.stop.y - 31 })
    const parts = checkParts(item, moved)
    expect(parts).toEqual(expect.arrayContaining(['entrance', 'roof', 'facade']))
    if (key !== 'stage') expect(parts).toContain('window')
  }
  for (const key of ['cherry', 'oak'] as const) {
    const item = propByKey[key]
    const moved = compileProps({ [key]: { x: item.stop.x + 12, y: item.stop.y - 31 } }).propByKey[key]
    expect(checkParts(item, moved)).toEqual(['trunk', 'canopy'])
  }
})
