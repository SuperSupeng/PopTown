import { describe, expect, it } from 'vitest'
import { TRAIL_PLACES } from '../shared/places.mjs'
import { scenery } from '../src/game/street/eye/layout'
import { districts } from '../src/game/street/streetMaps'
import {
  allStops,
  areaSites,
  crossings,
  displayAnchor,
  paths,
  props,
  siteLights,
  sites,
  siteWindows,
} from '../src/packs/districts'
import { inside, rect } from '../src/packs/neighborhoods'
import { compileProps, propByKey } from '../src/packs/sceneProps'
import { compileSites, placeSite } from '../src/packs/siteCompiler'
import { bayDefinitions } from '../src/packs/siteDefinitions'
import { makePaths } from '../src/packs/walk-map'

const areas = ['bay', 'commons', 'valley'] as const

describe('shared town layout', () => {
  it('keeps one stable instance and one door per public destination', () => {
    expect(Object.keys(sites).sort()).toEqual([...TRAIL_PLACES].sort())
    expect(new Set(Object.values(sites).map((site) => site.id)).size).toBe(TRAIL_PLACES.length)
    for (const site of Object.values(sites)) {
      expect(allStops[site.key]).toBe(site.stop)
      expect(districts[site.area].stops[site.key]).toBe(site.stop)
      expect(site.model.stop).toBe(site.key)
      expect(paths[site.area].canWalk(site.stop.x, site.stop.y), site.id).toBe(true)
    }
  })

  it.each(areas)('uses the same destinations and crossings in each view of %s', (area) => {
    const models = scenery(area).filter((m) => m.stop)
    const keys = models.map((m) => m.stop)
    expect(keys.sort()).toEqual(Object.keys(districts[area].stops).sort())
    for (const site of areaSites[area]) expect(models).toContain(site.model)
    for (const crossing of crossings[area]) {
      expect(models).toContain(crossing.model)
      expect(crossings[crossing.to].some((c) => c.to === area)).toBe(true)
      expect(districts[area].hit(crossing.sign)).toBe(crossing.key)
      expect(districts[area].hit(crossing.arrival)).not.toBe(crossing.key)
    }
  })

  it.each(areas)('keeps solid street walls clear of every navigable pixel in %s', (area) => {
    for (const { model: m } of areaSites[area]) {
      if (!m.thickness) continue
      // Include the near clip margin even at the sides and rear.
      for (let y = m.y - m.thickness - 5; y <= m.y + 5; y++)
        for (let x = Math.floor(m.x - m.w / 2) - 5; x <= m.x + m.w / 2 + 5; x++)
          if (paths[area].canWalk(x, y)) throw Error('Walkable inside ' + m.kind + ' wall at ' + x + ',' + y)
    }
  })

  it.each(areas)('separates shop signs and artwork across the whole map of %s', (area) => {
    const points = areaSites[area].flatMap(({ key }) => [
      displayAnchor(key, 'place'),
      displayAnchor(key, 'shelf'),
    ])
    for (const [i, a] of points.entries()) {
      for (const b of points.slice(i + 1))
        expect(Math.abs(a.x - b.x) > 58 || Math.abs(a.y - b.y) > 62).toBe(true)
    }
    for (const site of areaSites[area]) {
      const { model, key } = site
      const sign = displayAnchor(key, 'place', 'eye')
      const piece = displayAnchor(key, 'work', 'eye')
      expect(sign.x - piece.x).toBeGreaterThan(42)
      if (model.thickness) {
        expect(piece.y).toBeGreaterThan(model.y)
        expect(sign.y).toBeLessThan(site.stop.y)
      }
    }
  })

  it('moves a building, both views, both displays, collision and light together, leaving its source unchanged', () => {
    const from = sites.coffee
    const dx = 500,
      dy = 75
    const moved = compileSites(
      { coffee: bayDefinitions.coffee },
      {
        coffee: { x: from.stop.x + dx, y: from.stop.y + dy },
      },
    )
    const next = moved.sites.coffee
    expect(next.id).toBe(from.id)
    expect(next.source).toEqual({ x: 147, y: 398 })
    expect(moved.stops.coffee).toEqual({ x: 647, y: 473, shop: 'sunbeam-coffee' })
    expect(next.model.x).toBe(from.model.x + dx)
    expect(next.model.y).toBe(from.model.y + dy)
    expect(next.bounds.left).toBe(from.bounds.left + dx)
    expect(next.bounds.bottom).toBe(from.bounds.bottom + dy)
    expect(next.roof).toEqual(from.roof.map((v, i) => v + (i % 2 ? dy : dx)))
    expect(next.cutout).toEqual(from.cutout.map((v, i) => v + (i % 2 ? dy : dx)))
    expect(next.cutoutBounds.top).toBe(from.cutoutBounds.top + dy)
    expect(next.cutoutBounds.right).toBe(from.cutoutBounds.right + dx)
    const oldWall = { x: 178, y: 312 }
    const newWall = { x: oldWall.x + dx, y: oldWall.y + dy }
    expect(moved.hit(oldWall, 'bay')).toBeUndefined()
    expect(moved.hit(newWall, 'bay')).toBe('coffee')
    const floor = makePaths({ width: 950, height: 600 }, [rect(0, 0, 950, 600)], moved.footprints('bay'))
    expect(floor.canWalk(oldWall.x, oldWall.y)).toBe(true)
    expect(floor.canWalk(newWall.x, newWall.y)).toBe(false)
    expect(floor.canWalk(next.stop.x, next.stop.y)).toBe(true)
    for (const view of ['map', 'eye'] as const)
      for (const part of ['artwork', 'place'] as const) {
        expect(next.slots[view][part].x).toBeCloseTo(from.slots[view][part].x + dx)
        expect(next.slots[view][part].y).toBeCloseTo(from.slots[view][part].y + dy)
      }
    expect(next.windows).toEqual([[161 + dx, 301 + dy, 65, 26]])
    expect(next.lights).toEqual([[192 + dx, 307 + dy, 116, 86]])
    expect(siteWindows('bay')).toContainEqual([161, 301, 65, 26])
    expect(siteLights('bay')).toContainEqual([192, 307, 116, 86])
  })

  it.each(areas)('places local cutouts within the source painting of %s', (area) => {
    const models = scenery(area)
    const pieces = [...areaSites[area], ...props[area]]
    for (const [i, piece] of pieces.entries()) {
      const b = piece.cutoutBounds
      expect(b.left).toBeGreaterThanOrEqual(0)
      expect(b.top).toBeGreaterThanOrEqual(0)
      expect(b.right).toBeLessThan(districts[area].size.width)
      expect(b.bottom).toBeLessThan(districts[area].size.height)
      expect(b.left).toBeLessThan(b.right)
      expect(b.top).toBeLessThan(b.bottom)
      expect(models).toContain(piece.model)
      expect(piece.cutout).toEqual(
        piece.local.cutout.map((v, i) => v + (i % 2 ? piece.stop.y : piece.stop.x)),
      )
      // A pixel belonging to two cutouts would be copied twice after moving
      // them apart, e.g. foliage travelling with the neighbouring building.
      for (const other of pieces.slice(i + 1)) {
        const a = other.cutoutBounds
        if (a.left >= b.right || b.left >= a.right) continue
        for (let y = Math.max(a.top, b.top); y < Math.min(a.bottom, b.bottom); y++)
          for (let x = Math.max(a.left, b.left); x < Math.min(a.right, b.right); x++)
            if (inside({ x, y }, piece.cutout) && inside({ x, y }, other.cutout))
              throw Error('Shared cutout pixel at ' + x + ',' + y + ' for ' + piece.id + ' + ' + other.id)
      }
    }
  })

  it('distinguishes the open arch and walkable decks from raised scenery', () => {
    expect(inside({ x: 832, y: 750 }, sites.gate.cutout)).toBe(false)
    expect(inside({ x: 747, y: 750 }, sites.gate.cutout)).toBe(true)
    for (const key of ['picnic', 'pier', 'yoga'] as const) expect(sites[key].occludes).toBe(false)
    expect(propByKey.cherry.occludes).toBe(true)
    expect(inside({ x: 270, y: 449 }, propByKey.cherry.cutout)).toBe(true)
    expect(paths.bay.canWalk(270, 449)).toBe(true)
    expect(paths.bay.canWalk(270, 545)).toBe(false)
  })

  it('relocates standalone props with their silhouettes, collision masks and lighting', () => {
    const { props, propByKey: moved } = compileProps({
      cherry: { x: 300, y: 525 },
      plazaLamp: { x: 542, y: 500 },
    })
    expect(props.bay).toContain(moved.cherry)
    expect(moved.cherry.source).toEqual(propByKey.cherry.source)
    expect(moved.cherry.model).toMatchObject({ kind: 'cherry', x: 295, y: 487 })
    expect(moved.cherry.cutoutBounds.top).toBe(propByKey.cherry.cutoutBounds.top - 61)
    expect(moved.cherry.footprints).toEqual([rect(272, 438, 328, 523)])
    expect(moved.plazaLamp.lights).toEqual([[561, 392, 66]])
    expect(siteLights('bay')).toContainEqual([660, 428, 66])
  })

  it('clips off-map footprints to the current scanline and rejects malformed geometry', () => {
    const floor = makePaths(
      { width: 16, height: 8 },
      [rect(0, 0, 16, 8)],
      [rect(-3, 2, 2, 4), rect(14, 5, 20, 6)],
    )
    expect(floor.canWalk(0, 2)).toBe(false)
    expect(floor.canWalk(15, 1)).toBe(true)
    expect(floor.canWalk(15, 5)).toBe(false)
    expect(floor.canWalk(1, 6)).toBe(true)
    expect(() => placeSite('coffee', { ...bayDefinitions.coffee, roof: [1, 2, 3] })).toThrow('polygon')
    expect(() => placeSite('coffee', bayDefinitions.coffee, { x: NaN, y: 1 })).toThrow('model')
  })
})
