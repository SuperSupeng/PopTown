import { describe, expect, it } from 'vitest'
import {
  MAP_COLS,
  MAP_ROWS,
  MAIN_STREET_SLOTS,
  SPAWN_POINT,
  TOWN_SPOTS,
  buildMainStreetWorld,
  isPointWalkable,
} from '../src/packs/main-street'

describe('PopTown 64x38 Main Street World Pack', () => {
  const world = buildMainStreetWorld()

  it('builds exact 64x38 tile dimensions', () => {
    expect(world.rows).toBe(MAP_ROWS)
    expect(world.cols).toBe(MAP_COLS)
    expect(world.ground).toHaveLength(MAP_ROWS)
    expect(world.ground[0]).toHaveLength(MAP_COLS)
  })

  it('keeps spawn point strictly walkable (water-safe)', () => {
    expect(isPointWalkable(SPAWN_POINT.x, SPAWN_POINT.y, world.colliders)).toBe(true)
  })

  it('keeps every storefront door and town spot interaction tile walkable', () => {
    for (const slot of MAIN_STREET_SLOTS) {
      expect(isPointWalkable(slot.doorX, slot.doorY, world.colliders), `Door for ${slot.id}`).toBe(true)
    }
    for (const spot of Object.values(TOWN_SPOTS)) {
      expect(isPointWalkable(spot.walkX, spot.walkY, world.colliders), `Walk target for ${spot.id}`).toBe(true)
    }
  })

  it('keeps every patrol waypoint walkable and non-overlapping shop lots', () => {
    for (const pt of world.patrolPoints) {
      expect(isPointWalkable(pt.x, pt.y, world.colliders), `Patrol (${pt.x},${pt.y})`).toBe(true)
    }
    for (let i = 0; i < MAIN_STREET_SLOTS.length; i += 1) {
      for (let j = i + 1; j < MAIN_STREET_SLOTS.length; j += 1) {
        const a = MAIN_STREET_SLOTS[i]
        const b = MAIN_STREET_SLOTS[j]
        const dist = Math.hypot(a.x - b.x, a.y - b.y)
        expect(dist, `Overlap between ${a.id} and ${b.id}`).toBeGreaterThanOrEqual(6)
      }
    }
  })
})
