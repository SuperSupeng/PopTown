import { describe, expect, it } from 'vitest'
import { createPopTownRuntime } from '../server/town-runtime.mjs'
import { CLAY_POINTS, CLAY_PRESETS } from '../src/core/clay'
import { BEAD_CELL_COUNT, BEAD_TEMPLATES } from '../src/core/perler'

describe('Tactile Craft Studios (Perler Beads & Co-op Clay)', () => {
  it('ships valid 12x12 Perler Bead templates and 24-point Clay presets', () => {
    expect(BEAD_TEMPLATES.length).toBeGreaterThanOrEqual(6)
    for (const tpl of BEAD_TEMPLATES) {
      expect(tpl.grid).toHaveLength(BEAD_CELL_COUNT)
      expect(tpl.grid.some(Boolean)).toBe(true)
    }
    for (const preset of Object.values(CLAY_PRESETS)) {
      expect(preset.radii).toHaveLength(CLAY_POINTS)
    }
  })

  it('seeds Bead Gallery, Kiln Shelf, and Live Co-op Clay table in runtime snapshot', () => {
    const runtime = createPopTownRuntime()
    const snap = runtime.getSnapshot()
    expect(snap.beadGallery.length).toBeGreaterThanOrEqual(2)
    expect(snap.clayShelf.length).toBeGreaterThanOrEqual(2)
    expect(snap.liveClay.radii).toHaveLength(CLAY_POINTS)
    expect(snap.stats.openShops).toBe(8)
  })
})
