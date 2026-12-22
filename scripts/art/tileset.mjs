import { Canvas, P, alpha, bayer, hash2, hex, mix, tileableNoise } from './canvas.mjs'

export const TILE = 32
export const TILESET_COLS = 16
export const TILESET_ROWS = 10

// Sunlit Digital Town coastal & warm village surface palette (directly harmonized with town.png!)
const PT = {
  // Vibrant sunlit chartreuse-spring meadow grass (matches town.png sunny botanical park!)
  meadowHi: hex('#B8EE54'),
  meadowLit: hex('#99DE4B'),
  meadowBase: hex('#7FC942'),
  meadowSoft: hex('#68B33A'),
  meadowTuft: hex('#43872E'),
  meadowTip: hex('#E2FF70'),

  // Warm sunlit peach-cream cobblestone & limestone flagstones (#FFF7E6 sunlit town.png plazas!)
  flagHi: hex('#FFFBF0'),
  flagLight: hex('#FBEAD4'),
  flagMid: hex('#F2D9BB'),
  flagWarm: hex('#E5C4A0'),
  flagGrout: hex('#BF9C7D'),
  flagGroutDeep: hex('#9D7B60'),

  // Warm sunlit sandstone village promenade & terracotta trim
  roadHi: hex('#FFF8E6'),
  roadMid: hex('#F7E2C2'),
  roadWarm: hex('#E8C9A0'),
  roadEdge: hex('#C99A70'),
  roadTrimHi: hex('#FDE7C8'),
  roadTrimMid: hex('#D09768'),
  roadTrimDeep: hex('#9B6846'),
  // Ornamental Fountain Courtyard warm cream-peach travertine & vivid emerald-turquoise koi pond accents
  courtHi: hex('#FFF9E8'),
  courtLight: hex('#FAE7C6'),
  courtMid: hex('#F0D3A8'),
  courtWarm: hex('#E1BC8E'),
  courtGrout: hex('#BA936D'),
  courtGroutDeep: hex('#966E4C'),
  courtTeal: hex('#2AD8B8'),
  courtTealHi: hex('#82F5E0'),

  // Warm sunlit terracotta / apricot cobblestone market pavers
  cobbleSpec: hex('#FFBE98'),
  cobbleHi: hex('#F09468'),
  cobbleMid: hex('#DA764E'),
  cobbleWarm: hex('#C86342'),
  cobbleShade: hex('#AD4F34'),
  cobbleMortar: hex('#863E2C'),

  // Sunlit jade-mint botanical courtyard slate pavers
  jadeHi: hex('#F0FAEC'),
  jadeLight: hex('#DEF2D9'),
  jadeMid: hex('#CBE6CA'),
  jadeShade: hex('#B2D4BA'),
  jadeGrout: hex('#88AD95'),
  jadeLeaf: hex('#9FE046'),

  // Luminous sunlit emerald-turquoise koi pond & Shenzhen Bay water (matching town.png crystal canal!)
  seaSpec: hex('#F0FFFF'),
  seaCrest: hex('#7AF7E4'),
  seaLit: hex('#34D8C2'),
  seaMid: hex('#22B8B8'),
  seaShade: hex('#1894A6'),
  seaDeepLit: hex('#28B4C4'),
  seaDeepMid: hex('#1B96B4'),
  seaDeepShade: hex('#14789E'),
}

/**
 * Builds the 16x10 (512x320) unified 32px PopTown Tileset.
 */
export function buildTileset() {
  const c = new Canvas(TILESET_COLS * TILE, TILESET_ROWS * TILE)
  const at = (id) => [(id % TILESET_COLS) * TILE, Math.floor(id / TILESET_COLS) * TILE]

  // Helper: velvety Pelican-Town sunlit meadow grass (tight tonal range -> zero vertical stripes or tile grid!)
  const drawGrassBase = (ox, oy, seed) => {
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const n1 = tileableNoise(x, y, TILE, 16, seed)
        const n2 = tileableNoise(x, y, TILE, 8, seed + 37)
        const v = n1 * 0.65 + n2 * 0.35
        const d = bayer(x, y)
        let col = PT.meadowBase
        if (v > 0.62 + (d - 0.5) * 0.14) col = PT.meadowLit
        else if (v < 0.34 + (d - 0.5) * 0.14) col = PT.meadowSoft
        if (v > 0.78 && d > 0.55) col = PT.meadowHi
        c.set(ox + x, oy + y, col)
      }
    }
    // Delicate organic Stardew grass blade tufts (clean, soft, never busy!)
    const tufts = 4 + (seed % 2)
    for (let k = 0; k < tufts; k += 1) {
      const tx = 4 + Math.floor(hash2(k, seed, 19) * 24)
      const ty = 5 + Math.floor(hash2(k, seed, 43) * 22)
      c.rect(ox + tx - 1, oy + ty, 3, 1, PT.meadowTuft)
      c.set(ox + tx - 1, oy + ty - 1, PT.meadowSoft)
      c.set(ox + tx, oy + ty - 1, PT.meadowHi)
      c.set(ox + tx + 1, oy + ty - 1, PT.meadowLit)
      if (k % 2 === 0) c.set(ox + tx, oy + ty - 2, PT.meadowTip)
    }
  }

  // Helper: warm creamy terracotta-limestone town-square flagstones (zero sterile graph paper!)
  const drawFlagstoneBase = (ox, oy, variant) => {
    // Two staggered ashlar stone courses per tile (0..15, 16..31) with gentle varied slab widths
    const cutsRow0 = [0, 14, 32]
    const cutsRow1 = [0, 6, 22, 32]
    for (let y = 0; y < TILE; y += 1) {
      const course = y < 16 ? 0 : 1
      const ly = y % 16
      const cuts = course === 0 ? cutsRow0 : cutsRow1
      for (let x = 0; x < TILE; x += 1) {
        const sx = (x + variant * 5) % TILE
        let stoneIdx = 0
        let distLeft = sx
        let distRight = TILE - 1 - sx
        for (let k = 0; k < cuts.length - 1; k += 1) {
          if (sx >= cuts[k] && sx < cuts[k + 1]) {
            stoneIdx = k
            distLeft = sx - cuts[k]
            distRight = cuts[k + 1] - 1 - sx
            break
          }
        }
        const hv = hash2(stoneIdx + variant * 5, course + variant * 3, 211)
        let col = hv > 0.68 ? PT.flagLight : hv < 0.28 ? PT.flagWarm : PT.flagMid
        // Subtle warm travertine stone grain
        const grain = hash2(x + variant * 7, y + variant * 11, 277)
        if (grain > 0.94) col = mix(col, PT.flagWarm, 0.45)
        else if (grain < 0.05) col = mix(col, PT.flagHi, 0.5)
        // Soft sunlit top/left bevel & warm taupe grout
        if (ly === 15 || distRight === 0) {
          col = ly === 15 && distRight === 0 ? PT.flagGroutDeep : PT.flagGrout
        } else if (ly === 0 || distLeft === 0) {
          col = mix(col, PT.flagHi, 0.58)
        }
        c.set(ox + x, oy + y, col)
      }
    }
  }

  // Helper: warm horizontal terracotta & sienna cobblestone market pavers (zero harsh wall-brick!)
  const drawTerracottaCobble = (ox, oy, variant) => {
    for (let y = 0; y < TILE; y += 1) {
      const row = Math.floor(y / 8)
      const ly = y % 8
      const shift = (row % 2) * 8 + (row === 2 ? 3 : 0)
      for (let x = 0; x < TILE; x += 1) {
        const bx = (x + shift) % 16
        const cellX = Math.floor((x + shift) / 16)
        const hv = hash2(cellX + variant * 7, row + variant * 5, 487)
        let col = hv > 0.72 ? PT.cobbleHi : hv > 0.4 ? PT.cobbleMid : hv > 0.16 ? PT.cobbleWarm : PT.cobbleShade
        if (hv > 0.88) col = mix(col, PT.roadMid, 0.22)
        // Soft rounded cobblestone seams & warm sunlit top-left chamfer
        const isCorner = (ly === 0 || ly === 6) && (bx === 0 || bx === 14)
        if (ly === 7 || bx === 15 || isCorner) {
          col = PT.cobbleMortar
        } else if (ly === 0) {
          col = mix(col, PT.cobbleSpec, 0.36)
        } else if (bx === 0) {
          col = mix(col, PT.cobbleSpec, 0.2)
        } else if (ly === 6) {
          col = mix(col, PT.cobbleMortar, 0.32)
        }
        if (hash2(x, y, 509 + variant) > 0.96) col = mix(col, PT.flagWarm, 0.25)
        c.set(ox + x, oy + y, col)
      }
    }
  }

  // Helper: warm cedar boardwalk planks
  const drawCedarDeck = (ox, oy, variant) => {
    for (let y = 0; y < TILE; y += 1) {
      const plankRow = Math.floor(y / 8)
      const py = y % 8
      const jointX = (plankRow * 13 + variant * 9 + 7) % TILE
      for (let x = 0; x < TILE; x += 1) {
        const hv = hash2(plankRow + (x >= jointX ? 1 : 0), variant, 541)
        let col = hv > 0.6 ? mix(P.woodMid, P.woodHi, 0.45) : hv < 0.28 ? P.woodShade : P.woodMid
        if ((py === 2 || py === 5) && hash2(Math.floor(x / 4), y, 557 + variant) > 0.55) {
          col = mix(col, P.woodDeep, 0.22)
        }
        if (py === 0) col = P.woodHi
        if (py === 1 && hash2(x, y, 563) > 0.72) col = P.woodSpec
        if (py === 7) col = P.woodDeep
        if (x === jointX) col = P.woodDeep
        if ((x === (jointX + 2) % TILE || x === (jointX + TILE - 2) % TILE) && (py === 2 || py === 5)) {
          col = P.woodDeep
        }
        c.set(ox + x, oy + y, col)
      }
    }
  }

  // Helper: smooth golden-hour Shenzhen Bay sunlit ocean water (shallow & deep share exact wave rhythm!)
  const drawWaterFrame = (ox, oy, f, deep = false) => {
    const phase = (f / 4) * Math.PI * 2
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const wx = (x / TILE) * Math.PI * 2
        const wy = (y / TILE) * Math.PI * 2
        const swell = Math.sin(wy * 2 + phase + Math.sin(wx + phase) * 0.5)
        const d = bayer(x, y)
        let col
        if (deep) {
          if (swell > 0.34 + (d - 0.5) * 0.18) col = PT.seaDeepLit
          else if (swell > -0.3 + (d - 0.5) * 0.18) col = PT.seaDeepMid
          else col = PT.seaDeepShade
        } else {
          if (swell > 0.34 + (d - 0.5) * 0.18) col = PT.seaLit
          else if (swell > -0.3 + (d - 0.5) * 0.18) col = PT.seaMid
          else col = PT.seaShade
        }

        // Gentle sparkling coastal wave crests
        if ((y + f * 2) % 8 === 2 && Math.sin(wx + phase + y * 0.25) > 0.52) {
          col = deep ? mix(PT.seaCrest, PT.seaLit, 0.45) : PT.seaCrest
        }
        // Soft sunlit golden-hour sparkles dancing on water
        if ((y + f * 3) % 16 === 6 && Math.cos(wx * 2 - phase) > 0.78) {
          col = (x + f) % 3 === 0 ? P.warmSpec : PT.seaSpec
        }
        c.set(ox + x, oy + y, col)
      }
    }
  }

  // --- ROW 0 (0..9): Pelican Town Meadow Grass, Wildflowers, Sakura Petals & Clover ---
  for (let i = 0; i < 10; i += 1) {
    const [ox, oy] = at(i)
    drawGrassBase(ox, oy, 100 + i * 19)
    if (i === 4 || i === 5) {
      for (let f = 0; f < 5; f += 1) {
        const fx = 4 + Math.floor(hash2(f, i, 83) * 23)
        const fy = 4 + Math.floor(hash2(f, i, 97) * 23)
        c.rect(ox + fx - 1, oy + fy + 1, 3, 2, PT.meadowTuft)
        const petal =
          i === 4
            ? f % 3 === 0
              ? P.creamHi
              : f % 3 === 1
                ? P.warmHi
                : P.coralHi
            : f % 2 === 0
              ? P.warmHi
              : P.lilacHi
        c.set(ox + fx, oy + fy - 1, petal)
        c.set(ox + fx - 1, oy + fy, petal)
        c.set(ox + fx + 1, oy + fy, petal)
        c.set(ox + fx, oy + fy + 1, petal)
        c.set(ox + fx, oy + fy, P.amber)
      }
    }
    if (i === 6 || i === 7) {
      for (let f = 0; f < 8; f += 1) {
        const fx = 3 + Math.floor(hash2(f, i, 127) * 25)
        const fy = 3 + Math.floor(hash2(f, i, 139) * 25)
        c.set(ox + fx, oy + fy + 1, PT.meadowTuft)
        c.rect(ox + fx, oy + fy, 2, 1, f % 3 === 0 ? P.lilacSpec : f % 2 === 0 ? P.lilacHi : P.lilac)
        if (f % 3 === 0) c.set(ox + fx + 1, oy + fy - 1, P.lilacHi)
      }
    }
    if (i === 8 || i === 9) {
      for (let f = 0; f < 5; f += 1) {
        const fx = 4 + Math.floor(hash2(f, i, 193) * 24)
        const fy = 4 + Math.floor(hash2(f, i, 211) * 24)
        c.rect(ox + fx - 1, oy + fy, 3, 2, PT.meadowTuft)
        c.set(ox + fx - 1, oy + fy - 1, PT.meadowHi)
        c.set(ox + fx + 1, oy + fy - 1, PT.meadowTip)
        c.set(ox + fx, oy + fy, PT.meadowLit)
        if (i === 9 && f % 2 === 0) c.set(ox + fx, oy + fy - 1, P.warmHi)
      }
    }
  }

  // --- ROW 1 (16..23): Warm Terracotta-Limestone Flagstones (16..19), Sandstone Village Road (20..21), Weathered Crosswalks (22..23) ---
  for (let i = 0; i < 4; i += 1) {
    const [ox, oy] = at(16 + i)
    drawFlagstoneBase(ox, oy, i)
  }

  // Helper: warm sunlit honey-sandstone grand promenade flagstones (seamless base for 3-tile boulevards & thresholds)
  const drawPromenadeBase = (ox, oy, variant = 0) => {
    const cutsRow0 = [0, 16, 32]
    const cutsRow1 = [0, 8, 24, 32]
    for (let y = 0; y < TILE; y += 1) {
      const course = y < 16 ? 0 : 1
      const ly = y % 16
      const cuts = course === 0 ? cutsRow0 : cutsRow1
      for (let x = 0; x < TILE; x += 1) {
        const sx = (x + variant * 4) % TILE
        let stoneIdx = 0
        let distLeft = sx
        let distRight = TILE - 1 - sx
        for (let k = 0; k < cuts.length - 1; k += 1) {
          if (sx >= cuts[k] && sx < cuts[k + 1]) {
            stoneIdx = k
            distLeft = sx - cuts[k]
            distRight = cuts[k + 1] - 1 - sx
            break
          }
        }
        const hv = hash2(stoneIdx + variant * 5, course + variant * 3, 733)
        let col = hv > 0.66 ? PT.roadHi : hv < 0.28 ? PT.roadWarm : PT.roadMid
        const grain = hash2(x + variant * 7, y + variant * 11, 757)
        if (grain > 0.94) col = mix(col, PT.roadWarm, 0.35)
        else if (grain < 0.05) col = mix(col, PT.flagHi, 0.45)
        if (ly === 15 || distRight === 0) {
          col = ly === 15 && distRight === 0 ? PT.roadEdge : mix(PT.roadEdge, PT.roadWarm, 0.35)
        } else if (ly === 0 || distLeft === 0) {
          col = mix(col, PT.flagHi, 0.52)
        }
        c.set(ox + x, oy + y, col)
      }
    }
  }

  // Helper: warm honey-travertine Fountain Courtyard stone pavers (clearly elevated & framed vs outer plaza)
  const drawCourtyardBase = (ox, oy, variant = 0) => {
    for (let y = 0; y < TILE; y += 1) {
      const row = y < 16 ? 0 : 1
      const ly = y % 16
      const shift = row * 8
      for (let x = 0; x < TILE; x += 1) {
        const lx = (x + shift) % 16
        const cellX = Math.floor((x + shift) / 16)
        const hv = hash2(cellX + variant * 5, row + variant * 7, 331)
        let col = hv > 0.65 ? PT.courtLight : hv < 0.28 ? PT.courtWarm : PT.courtMid
        const grain = hash2(x + variant * 3, y + variant * 11, 347)
        if (grain > 0.95) col = mix(col, PT.courtHi, 0.55)
        else if (grain < 0.04) col = mix(col, PT.courtGrout, 0.3)
        if (ly === 15 || lx === 15) {
          col = ly === 15 && lx === 15 ? PT.courtGroutDeep : PT.courtGrout
        } else if (ly === 0 || lx === 0) {
          col = mix(col, PT.courtHi, 0.58)
        }
        c.set(ox + x, oy + y, col)
      }
    }
    // Delicate carved cream-and-terracotta diamond rosette at tile center on alternating tiles
    if (variant === 0 || variant === 2) {
      c.rect(ox + 15, oy + 13, 2, 6, PT.courtGrout)
      c.rect(ox + 13, oy + 15, 6, 2, PT.courtGrout)
      c.rect(ox + 15, oy + 14, 2, 4, PT.roadTrimMid)
      c.rect(ox + 14, oy + 15, 4, 2, PT.roadTrimMid)
      c.rect(ox + 15, oy + 15, 2, 2, PT.courtHi)
    }
  }

  // Helper: draw 5px carved warm terracotta-sandstone promenade / courtyard border trim along a specified edge
  const drawTrimEdge = (ox, oy, side) => {
    if (side === 'N') {
      c.rect(ox, oy, TILE, 1, PT.roadTrimDeep)
      c.rect(ox, oy + 1, TILE, 1, PT.roadTrimHi)
      c.rect(ox, oy + 2, TILE, 2, PT.roadTrimMid)
      c.rect(ox, oy + 4, TILE, 1, PT.roadTrimDeep)
      for (let x = 7; x < TILE; x += 8) c.rect(ox + x, oy + 1, 1, 3, PT.roadTrimDeep)
    } else if (side === 'S') {
      c.rect(ox, oy + TILE - 5, TILE, 1, PT.roadTrimDeep)
      c.rect(ox, oy + TILE - 4, TILE, 1, PT.roadTrimHi)
      c.rect(ox, oy + TILE - 3, TILE, 2, PT.roadTrimMid)
      c.rect(ox, oy + TILE - 1, TILE, 1, PT.roadTrimDeep)
      for (let x = 7; x < TILE; x += 8) c.rect(ox + x, oy + TILE - 4, 1, 3, PT.roadTrimDeep)
    } else if (side === 'W') {
      c.rect(ox, oy, 1, TILE, PT.roadTrimDeep)
      c.rect(ox + 1, oy, 1, TILE, PT.roadTrimHi)
      c.rect(ox + 2, oy, 2, TILE, PT.roadTrimMid)
      c.rect(ox + 4, oy, 1, TILE, PT.roadTrimDeep)
      for (let y = 7; y < TILE; y += 8) c.rect(ox + 1, oy + y, 3, 1, PT.roadTrimDeep)
    } else if (side === 'E') {
      c.rect(ox + TILE - 5, oy, 1, TILE, PT.roadTrimDeep)
      c.rect(ox + TILE - 4, oy, 1, TILE, PT.roadTrimHi)
      c.rect(ox + TILE - 3, oy, 2, TILE, PT.roadTrimMid)
      c.rect(ox + TILE - 1, oy, 1, TILE, PT.roadTrimDeep)
      for (let y = 7; y < TILE; y += 8) c.rect(ox + TILE - 4, oy + y, 3, 1, PT.roadTrimDeep)
    }
  }

  // Helper: draw 5x5 carved stone corner rosette post in one corner (for seamless 90-degree joints & courtyard caps)
  const drawTrimCornerPost = (ox, oy, corner, ornate = false) => {
    const cx = corner === 'NE' || corner === 'SE' ? TILE - 5 : 0
    const cy = corner === 'SW' || corner === 'SE' ? TILE - 5 : 0
    c.rect(ox + cx, oy + cy, 5, 5, PT.roadTrimDeep)
    c.rect(ox + cx + 1, oy + cy + 1, 3, 3, ornate ? PT.courtHi : PT.roadTrimMid)
    c.set(ox + cx + 1, oy + cy + 1, PT.roadTrimHi)
    if (ornate) c.set(ox + cx + 2, oy + cy + 2, PT.courtTeal)
  }

  // 20 (GUIDE_H): Seamless Sunlit Sandstone Center Runner H (middle lane of 3-tile grand boulevard)
  {
    const [ox, oy] = at(20)
    drawPromenadeBase(ox, oy, 0)
    // Subtle inlaid sunlit runner band down y=11..20 with alternating carved travertine diamonds
    c.rect(ox, oy + 10, TILE, 1, PT.roadEdge)
    c.rect(ox, oy + 11, TILE, 1, PT.flagHi)
    c.rect(ox, oy + 12, TILE, 8, PT.roadHi)
    c.rect(ox, oy + 20, TILE, 1, PT.roadEdge)
    for (const dx of [7, 23]) {
      c.rect(ox + dx, oy + 13, 2, 6, PT.roadTrimMid)
      c.rect(ox + dx - 1, oy + 14, 4, 4, PT.roadTrimMid)
      c.rect(ox + dx - 2, oy + 15, 6, 2, PT.roadTrimMid)
      c.rect(ox + dx, oy + 15, 2, 2, PT.courtHi)
    }
  }

  // 21 (GUIDE_V): Seamless Sunlit Sandstone Center Runner V (middle lane of 3-tile grand promenade)
  {
    const [ox, oy] = at(21)
    drawPromenadeBase(ox, oy, 1)
    // Subtle inlaid sunlit runner band down x=11..20 with alternating carved travertine diamonds
    c.rect(ox + 10, oy, 1, TILE, PT.roadEdge)
    c.rect(ox + 11, oy, 1, TILE, PT.flagHi)
    c.rect(ox + 12, oy, 8, TILE, PT.roadHi)
    c.rect(ox + 20, oy, 1, TILE, PT.roadEdge)
    for (const dy of [7, 23]) {
      c.rect(ox + 13, oy + dy, 6, 2, PT.roadTrimMid)
      c.rect(ox + 14, oy + dy - 1, 4, 4, PT.roadTrimMid)
      c.rect(ox + 15, oy + dy - 2, 2, 6, PT.roadTrimMid)
      c.rect(ox + 15, oy + dy, 2, 2, PT.courtHi)
    }
  }

  // 22 (CROSSWALK_H): Warm Weathered Limestone Paver Strips inset in warm cobble (zero black-white zebra!)
  {
    const [ox, oy] = at(22)
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const hv = hash2(Math.floor(x / 6), Math.floor(y / 4), 299)
        let col = hv > 0.6 ? PT.flagGrout : hv < 0.25 ? PT.flagGroutDeep : mix(PT.flagGrout, PT.roadEdge, 0.4)
        if (x % 6 === 5 || y % 4 === 3) col = PT.flagGroutDeep
        c.set(ox + x, oy + y, col)
      }
    }
    for (let sy = 2; sy < TILE; sy += 8) {
      c.roundRect(ox + 3, oy + sy, TILE - 6, 5, 1, PT.flagLight)
      c.rect(ox + 4, oy + sy, TILE - 8, 1, PT.flagHi)
      c.rect(ox + 4, oy + sy + 4, TILE - 8, 1, PT.roadEdge)
      // Subtle weathered joint mid-slab
      c.rect(ox + 15, oy + sy + 1, 1, 3, PT.flagGrout)
    }
    // Soft mossy stone edge studs
    c.rect(ox + 1, oy + 3, 2, 3, PT.roadTrimMid)
    c.rect(ox + TILE - 3, oy + 3, 2, 3, PT.roadTrimMid)
    c.rect(ox + 1, oy + 19, 2, 3, PT.roadTrimMid)
    c.rect(ox + TILE - 3, oy + 19, 2, 3, PT.roadTrimMid)
  }

  // 23 (CROSSWALK_V): Warm Weathered Limestone Paver Strips inset in warm cobble
  {
    const [ox, oy] = at(23)
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const hv = hash2(Math.floor(x / 4), Math.floor(y / 6), 307)
        let col = hv > 0.6 ? PT.flagGrout : hv < 0.25 ? PT.flagGroutDeep : mix(PT.flagGrout, PT.roadEdge, 0.4)
        if (x % 4 === 3 || y % 6 === 5) col = PT.flagGroutDeep
        c.set(ox + x, oy + y, col)
      }
    }
    for (let sx = 2; sx < TILE; sx += 8) {
      c.roundRect(ox + sx, oy + 3, 5, TILE - 6, 1, PT.flagLight)
      c.rect(ox + sx, oy + 4, 1, TILE - 8, PT.flagHi)
      c.rect(ox + sx + 4, oy + 4, 1, TILE - 8, PT.roadEdge)
      c.rect(ox + sx + 1, oy + 15, 3, 1, PT.flagGrout)
    }
    c.rect(ox + 3, oy + 1, 3, 2, PT.roadTrimMid)
    c.rect(ox + 3, oy + TILE - 3, 3, 2, PT.roadTrimMid)
    c.rect(ox + 19, oy + 1, 3, 2, PT.roadTrimMid)
    c.rect(ox + 19, oy + TILE - 3, 3, 2, PT.roadTrimMid)
  }

  // --- ROW 2 (32..39): Warm Sunlit Town-Square Fountain Courtyard Mosaic (32..35) & Cyber-Lilac Spark Plaza (36..39) ---
  for (let i = 0; i < 4; i += 1) {
    const [ox, oy] = at(32 + i)
    drawCourtyardBase(ox, oy, i)
  }

  // Cyber-Lilac Spark Conservatory Garden Stone (36..39)
  for (let i = 0; i < 4; i += 1) {
    const [ox, oy] = at(36 + i)
    for (let y = 0; y < TILE; y += 1) {
      const row = y < 16 ? 0 : 1
      const ly = y % 16
      const shift = row * 8
      for (let x = 0; x < TILE; x += 1) {
        const lx = (x + shift) % 16
        const cellX = Math.floor((x + shift) / 16)
        const qTone = hash2(cellX + i * 3, row + i * 7, 361)
        let col = qTone > 0.55 ? mix(PT.flagLight, P.lilacHi, 0.36) : mix(PT.flagMid, P.lilac, 0.2)
        if (hash2(x, y, 379 + i) > 0.965) col = P.lilacHi
        if (lx === 0 || ly === 0) col = P.creamHi
        if (lx === 15 || ly === 15) col = mix(col, P.lilacShade, 0.36)
        c.set(ox + x, oy + y, col)
      }
    }
    if (i === 2) {
      for (let d = -3; d <= 3; d += 1) {
        const span = 3 - Math.abs(d)
        c.rect(ox + 16 - span, oy + 16 + d, span * 2 + 1, 1, Math.abs(d) === 3 ? P.lilacShade : P.lilacHi)
      }
      c.set(ox + 16, oy + 16, P.warmSpec)
    }
    if (i === 3) {
      c.roundRect(ox + 6, oy + 6, 20, 20, 4, P.lilacDeep)
      c.stroke(ox + 7, oy + 7, 18, 18, P.lilacHi)
      c.rect(ox + 10, oy + 11, 4, 3, P.lilacHi)
      c.rect(ox + 18, oy + 11, 4, 3, P.lilacHi)
      c.set(ox + 11, oy + 11, P.lilacSpec)
      c.set(ox + 19, oy + 11, P.lilacSpec)
      c.rect(ox + 9, oy + 13, 14, 4, P.lilac)
      c.rect(ox + 11, oy + 17, 10, 2, P.lilac)
      c.rect(ox + 13, oy + 19, 6, 2, P.lilacShade)
      c.rect(ox + 15, oy + 21, 2, 1, P.lilacShade)
      c.set(ox + 8, oy + 8, P.warmHi)
      c.set(ox + 23, oy + 8, P.warmHi)
      c.set(ox + 8, oy + 23, P.warmHi)
      c.set(ox + 23, oy + 23, P.warmHi)
    }
  }

  // --- ROW 3 (48..56): Warm Terracotta Cobblestone Pavers (48..51), Cedar Boardwalk (52..55), Mossy Terracotta Pavers (56) ---
  for (let i = 0; i < 4; i += 1) {
    const [ox, oy] = at(48 + i)
    drawTerracottaCobble(ox, oy, i)
    if (i === 3) {
      c.rect(ox + 20, oy + 23, 2, 1, P.lilacHi)
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const [ox, oy] = at(52 + i)
    drawCedarDeck(ox, oy, i)
  }
  // 56 (BRICK_SHEEN): Warm sunlit terracotta cobblestone pavers with tiny 2px emerald moss & clover flecks (zero dark smudges!)
  {
    const [ox, oy] = at(56)
    drawTerracottaCobble(ox, oy, 2)
    const mossSpots = [
      [6, 7],
      [21, 15],
      [11, 23],
      [26, 7],
      [17, 30],
    ]
    for (let m = 0; m < mossSpots.length; m += 1) {
      const [mx, my] = mossSpots[m]
      c.rect(ox + mx, oy + my, 2, 1, PT.meadowTuft)
      c.set(ox + mx + (m % 2), oy + my - 1, m % 2 === 0 ? PT.meadowHi : PT.meadowLit)
      if (m === 1) c.set(ox + mx + 2, oy + my, PT.meadowTip)
    }
  }

  // --- ROW 4 (64..71): Warm Zen Pale-Jade Garden Slate Pavers (64..67) & 4-Frame Sunlit Shenzhen Bay Water (68..71) ---
  for (let i = 0; i < 4; i += 1) {
    const [ox, oy] = at(64 + i)
    // Staggered Zen pale-jade garden slate slabs (NO icy bathroom grid, NO horizontal seam!)
    const cuts0 = [0, 18, 32]
    const cuts1 = [0, 10, 26, 32]
    for (let y = 0; y < TILE; y += 1) {
      const row = y < 16 ? 0 : 1
      const ly = y % 16
      const cuts = row === 0 ? cuts0 : cuts1
      for (let x = 0; x < TILE; x += 1) {
        const sx = (x + i * 7) % TILE
        let sIdx = 0
        let dL = sx
        let dR = TILE - 1 - sx
        for (let k = 0; k < cuts.length - 1; k += 1) {
          if (sx >= cuts[k] && sx < cuts[k + 1]) {
            sIdx = k
            dL = sx - cuts[k]
            dR = cuts[k + 1] - 1 - sx
            break
          }
        }
        const hv = hash2(sIdx + i * 3, row + i * 5, 643)
        let col = hv > 0.65 ? PT.jadeLight : hv < 0.25 ? PT.jadeShade : PT.jadeMid
        const grain = hash2(x + i * 5, y + i * 3, 661)
        if (grain > 0.95) col = PT.jadeHi
        else if (grain < 0.04) col = mix(col, PT.jadeGrout, 0.35)
        if (ly === 15 || dR === 0) col = PT.jadeGrout
        else if (ly === 0 || dL === 0) col = mix(col, PT.jadeHi, 0.65)
        c.set(ox + x, oy + y, col)
      }
    }
    // Delicate fallen subtropical bamboo leaf flecks on variants 2 & 3!
    if (i === 2 || i === 3) {
      const leaves =
        i === 2
          ? [
              [8, 10],
              [22, 24],
            ]
          : [
              [14, 7],
              [24, 19],
              [7, 26],
            ]
      for (const [lx, ly] of leaves) {
        c.rect(ox + lx, oy + ly, 3, 1, PT.jadeLeaf)
        c.set(ox + lx + 2, oy + ly - 1, P.bambooHi)
      }
    }
  }

  for (let f = 0; f < 4; f += 1) {
    const [ox, oy] = at(68 + f)
    drawWaterFrame(ox, oy, f, false)
  }

  // --- ROW 5 (80..87): Warm Dark-Cedar Harbor Railing, Pier Pilings, Stone Curbs N/S/W/E, Puddle ---
  // Helper: draw warm dark-cedar wooden harbor railing matching boardwalk planks!
  const drawWoodRailing = (ox, oy, mode = 'mid') => {
    drawCedarDeck(ox, oy, mode === 'mid' ? 1 : mode === 'endW' ? 2 : 3)
    // Weathered dark-cedar boardwalk fascia edge at bottom
    c.rect(ox, oy + 26, TILE, 6, P.woodDeep)
    c.rect(ox, oy + 26, TILE, 2, P.woodShade)

    const railX0 = mode === 'endE' ? 8 : 0
    const railX1 = mode === 'endW' ? 24 : TILE
    const railW = railX1 - railX0

    // Soft railing shadow cast onto deck planks
    c.rect(ox + railX0, oy + 24, railW, 2, P.shadowMed)

    // Lower & mid horizontal warm-cedar timber rails
    c.rect(ox + railX0, oy + 19, railW, 4, P.woodDeep)
    c.rect(ox + railX0, oy + 19, railW, 2, P.woodShade)
    c.rect(ox + railX0, oy + 19, railW, 1, P.woodMid)

    c.rect(ox + railX0, oy + 13, railW, 4, P.woodDeep)
    c.rect(ox + railX0, oy + 13, railW, 2, P.woodMid)
    c.rect(ox + railX0, oy + 13, railW, 1, P.woodHi)

    // Vertical dark-cedar balusters / posts
    const posts = mode === 'mid' ? [2, 18] : mode === 'endW' ? [4] : [23]
    for (const px of posts) {
      c.rect(ox + px, oy + 8, 5, 18, P.woodDeep)
      c.rect(ox + px + 1, oy + 9, 3, 16, P.woodShade)
      c.rect(ox + px + 1, oy + 9, 1, 15, P.woodMid)
    }

    // Sunlit warm-cedar top handrail cap
    c.rect(ox + railX0, oy + 6, railW, 5, P.woodDeep)
    c.rect(ox + railX0, oy + 6, railW, 4, P.woodMid)
    c.rect(ox + railX0, oy + 6, railW, 2, P.woodSpec)
    c.rect(ox + railX0, oy + 8, railW, 1, P.woodHi)

    // Sturdy carved wooden harbor entrance end-post flanking the Fishing Pier!
    if (mode === 'endW' || mode === 'endE') {
      const bx = mode === 'endW' ? 21 : 3
      c.rect(ox + bx - 1, oy + 23, 10, 3, P.shadowMed)
      c.rect(ox + bx, oy + 3, 8, 23, P.woodDeep)
      c.rect(ox + bx + 1, oy + 4, 5, 21, P.woodShade)
      c.rect(ox + bx + 2, oy + 4, 2, 20, P.woodMid)
      // Carved sunlit cap + warm brass harbor ring
      c.rect(ox + bx - 1, oy + 3, 10, 3, P.woodMid)
      c.rect(ox + bx, oy + 3, 8, 2, P.woodSpec)
      c.rect(ox + bx, oy + 11, 8, 2, P.bronze)
      c.rect(ox + bx + 1, oy + 11, 3, 1, P.goldHi)
    }
  }

  // 80: Warm Dark-Cedar Harbor Railing S
  {
    const [ox, oy] = at(80)
    drawWoodRailing(ox, oy, 'mid')
  }

  // 81..82: Sturdy Weathered Cedar Pier Pilings in Sunlit Water (2 frames)
  for (let f = 0; f < 2; f += 1) {
    const [ox, oy] = at(81 + f)
    drawWaterFrame(ox, oy, f * 2, false)
    c.rect(ox, oy, TILE, 5, alpha(P.inkDeep, 105))
    for (const px of [4, 20]) {
      c.rect(ox + px + 1, oy + 22, 6, 8, alpha(PT.seaDeepShade, 130))
      c.rect(ox + px, oy, 8, 22, P.woodDeep)
      c.rect(ox + px + 1, oy, 3, 21, P.woodShade)
      c.rect(ox + px + 2, oy, 1, 20, P.woodMid)
      c.rect(ox + px, oy + 8, 8, 2, P.bronzeDeep)
      c.rect(ox + px + 1, oy + 8, 2, 1, P.bronzeHi)
      c.rect(ox + px, oy + 19, 8, 3, P.grassDeep)
      const fw = f === 0 ? 10 : 12
      const fx = ox + px - Math.floor((fw - 8) / 2)
      c.rect(fx, oy + 21, fw, 2, PT.seaCrest)
      c.rect(fx + 2, oy + 21, fw - 4, 1, P.white)
    }
  }

  // 83..86: Warm Bevelled Stone Curbs N/S/W/E (blended seamlessly with Pelican meadow & warm limestone!)
  {
    const [ox, oy] = at(83)
    drawGrassBase(ox, oy, 830)
    for (let y = 14; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) c.set(ox + x, oy + y, y % 16 === 15 ? PT.flagGrout : PT.flagMid)
    }
    c.rect(ox, oy + 7, TILE, 1, PT.meadowTuft)
    c.rect(ox, oy + 8, TILE, 6, PT.flagWarm)
    c.rect(ox, oy + 8, TILE, 2, PT.flagHi)
    c.rect(ox, oy + 13, TILE, 1, PT.flagGrout)
    for (let x = 15; x < TILE; x += 16) c.rect(ox + x, oy + 8, 1, 6, PT.flagGrout)
  }
  {
    const [ox, oy] = at(84)
    drawGrassBase(ox, oy, 840)
    for (let y = 0; y < 18; y += 1) {
      for (let x = 0; x < TILE; x += 1) c.set(ox + x, oy + y, x % 16 === 15 ? PT.flagGrout : PT.flagMid)
    }
    c.rect(ox, oy + 18, TILE, 6, PT.flagWarm)
    c.rect(ox, oy + 18, TILE, 2, PT.flagHi)
    c.rect(ox, oy + 23, TILE, 2, PT.flagGroutDeep)
    c.rect(ox, oy + 25, TILE, 2, P.shadowSoft)
    for (let x = 15; x < TILE; x += 16) c.rect(ox + x, oy + 18, 1, 6, PT.flagGrout)
  }
  {
    const [ox, oy] = at(85)
    drawGrassBase(ox, oy, 850)
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 14; x < TILE; x += 1) c.set(ox + x, oy + y, y % 16 === 15 ? PT.flagGrout : PT.flagMid)
    }
    c.rect(ox + 7, oy, 1, TILE, PT.meadowTuft)
    c.rect(ox + 8, oy, 6, TILE, PT.flagWarm)
    c.rect(ox + 8, oy, 2, TILE, PT.flagHi)
    c.rect(ox + 13, oy, 1, TILE, PT.flagGrout)
    for (let y = 15; y < TILE; y += 16) c.rect(ox + 8, oy + y, 6, 1, PT.flagGrout)
  }
  {
    const [ox, oy] = at(86)
    drawGrassBase(ox, oy, 860)
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < 18; x += 1) c.set(ox + x, oy + y, y % 16 === 15 ? PT.flagGrout : PT.flagMid)
    }
    c.rect(ox + 18, oy, 6, TILE, PT.flagWarm)
    c.rect(ox + 18, oy, 2, TILE, PT.flagHi)
    c.rect(ox + 23, oy, 1, TILE, PT.flagGroutDeep)
    c.rect(ox + 24, oy, 2, TILE, P.shadowSoft)
    for (let y = 15; y < TILE; y += 16) c.rect(ox + 18, oy + y, 6, 1, PT.flagGrout)
  }
  // 87: Clean warm flagstone fallback (unused on C2 Plaza)
  {
    const [ox, oy] = at(87)
    drawFlagstoneBase(ox, oy, 3)
  }

  // --- ROW 6 (96..111) & ROW 7 (112): KOI STREAM, LILY PADS, BRIDGE, GARDEN PATH, DEEP OCEAN, HARBOR ROCKS & PIER RAILS ---
  const drawStreamFrame = (ox, oy, f) => {
    const phase = (f / 4) * Math.PI * 2
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const wx = (x / TILE) * Math.PI * 2
        const wy = (y / TILE) * Math.PI * 2
        const flow = Math.sin(wy * 2 + Math.sin(wx - phase) * 0.65)
        const shimmer = Math.cos(wx - phase + wy * 0.5)
        let col = mix(P.teal, P.cyan, 0.32)
        if (flow > 0.42) col = mix(P.tealHi, P.cyanHi, 0.36)
        else if (flow < -0.5) col = P.tealDeep
        const peb = hash2(Math.floor(x / 5), Math.floor(y / 4), 961)
        if (peb > 0.89 && x % 5 >= 1 && x % 5 <= 3 && y % 4 >= 1 && y % 4 <= 2) {
          col = mix(col, P.stoneHi, 0.16)
        }
        if ((y + 2) % 8 === 0 && shimmer > 0.55) col = mix(col, P.cyanSpec, 0.72)
        if ((y + 6) % 16 === 0 && Math.sin(wx * 2 - phase + y * 0.3) > 0.78) col = P.white
        c.set(ox + x, oy + y, col)
      }
    }
  }

  for (let f = 0; f < 4; f += 1) {
    const [ox, oy] = at(96 + f)
    drawStreamFrame(ox, oy, f)
  }

  for (let f = 0; f < 2; f += 1) {
    const [ox, oy] = at(100 + f)
    drawStreamFrame(ox, oy, f * 2)
    const bob = f === 0 ? 0 : 1
    c.ellipse(ox + 12, oy + 19 + bob, 8.5, 6.2, alpha(P.tealDeep, 145))
    c.ellipse(ox + 11, oy + 17 + bob, 8, 5.8, P.grassShade)
    c.ellipse(ox + 11, oy + 16 + bob, 7, 4.8, P.grassMid)
    c.ellipse(ox + 9, oy + 15 + bob, 4, 2.5, P.grassHi)
    c.rect(ox + 15, oy + 15 + bob, 5, 2, mix(P.teal, P.cyan, 0.32))
    c.ellipse(ox + 23, oy + 11 - bob, 6, 4.5, alpha(P.tealDeep, 145))
    c.ellipse(ox + 23, oy + 10 - bob, 5.5, 4, P.grassMid)
    c.ellipse(ox + 22, oy + 9 - bob, 3.5, 2.2, P.grassLit)
    c.ellipse(ox + 23, oy + 9 - bob, 3, 2.5, P.rose)
    c.ellipse(ox + 23, oy + 8 - bob, 2.2, 1.8, P.lilacHi)
    c.set(ox + 23, oy + 8 - bob, P.warmSpec)
  }

  {
    const [ox, oy] = at(102)
    drawStreamFrame(ox, oy, 1)
    c.ellipse(ox + 11, oy + 13, 5, 2.2, alpha(P.tealDeep, 130))
    c.ellipse(ox + 11, oy + 12, 4.8, 2, P.fireMid)
    c.rect(ox + 10, oy + 11, 3, 2, P.warmSpec)
    c.rect(ox + 5, oy + 11, 2, 3, P.coral)
    c.set(ox + 14, oy + 11, P.inkDeep)
    c.ellipse(ox + 22, oy + 23, 4.5, 2, alpha(P.tealDeep, 130))
    c.ellipse(ox + 22, oy + 22, 4.2, 1.8, P.creamHi)
    c.rect(ox + 20, oy + 21, 2, 2, P.coral)
    c.rect(ox + 26, oy + 21, 2, 2, P.creamMid)
    c.rect(ox + 9, oy + 9, 5, 1, alpha(P.white, 175))
  }

  // 103: Warm Carved Stone Bridge Cobbles
  {
    const [ox, oy] = at(103)
    drawFlagstoneBase(ox, oy, 2)
  }

  // 104..105: Stardew Garden Flagstone Stepping Path nestled in Pelican meadow grass!
  for (let i = 0; i < 2; i += 1) {
    const [ox, oy] = at(104 + i)
    drawGrassBase(ox, oy, 1040 + i * 29)
    const stones =
      i === 0
        ? [
            [8, 9, 6.5, 5],
            [22, 10, 6, 4.5],
            [14, 22, 7.5, 5.5],
            [26, 24, 4.5, 4],
          ]
        : [
            [10, 12, 7, 5],
            [24, 9, 5.5, 4.5],
            [7, 25, 5, 4],
            [21, 23, 7, 5],
          ]
    for (const [sx, sy, rx, ry] of stones) {
      c.ellipse(ox + sx, oy + sy + 1.5, rx + 0.5, ry + 0.5, PT.meadowTuft)
      c.ellipse(ox + sx, oy + sy, rx, ry, PT.flagWarm)
      c.ellipse(ox + sx - 0.5, oy + sy - 0.8, rx - 1.2, ry - 1.2, PT.flagLight)
      c.ellipse(ox + sx - 1.5, oy + sy - 1.5, rx * 0.45, ry * 0.45, PT.flagHi)
    }
  }

  // 106..107: Seamlessly Blended Deep Bay Sunlit Coastal Azure (matching wave rhythm -> zero seam!)
  for (let f = 0; f < 2; f += 1) {
    const [ox, oy] = at(106 + f)
    drawWaterFrame(ox, oy, f * 2, true)
  }

  // 108: Rounded Coastal Harbor Rocks with Whitewater Foam Shimmer (soft organic Lighthouse island!)
  {
    const [ox, oy] = at(108)
    drawWaterFrame(ox, oy, 1, false)
    // Turquoise shallows & soft whitewater foam collar around coastal rocks
    c.ellipse(ox + 16, oy + 17, 15, 13, alpha(PT.seaCrest, 155))
    c.ellipse(ox + 16, oy + 16, 13.5, 11.5, alpha(P.white, 170))
    // Clustered rounded weathered granite coastal boulders
    const boulders = [
      [12, 14, 9, 7.5],
      [21, 15, 8.5, 7],
      [16, 20, 9.5, 7],
    ]
    for (const [rx, ry, rw, rh] of boulders) {
      c.ellipse(ox + rx, oy + ry + 1.5, rw, rh, P.stoneDeep)
      c.ellipse(ox + rx, oy + ry, rw - 1, rh - 1, P.stoneMid)
      c.ellipse(ox + rx - 1.5, oy + ry - 1.5, rw * 0.6, rh * 0.55, P.stoneHi)
      c.ellipse(ox + rx - 2.5, oy + ry - 2.5, rw * 0.28, rh * 0.25, P.stoneSpec)
    }
    // Tiny coastal moss patch
    c.ellipse(ox + 14, oy + 12, 3, 2, P.grassShade)
    c.ellipse(ox + 13, oy + 11, 2, 1.2, P.grassLit)
  }

  // 109: Pier Side Rail West & 110: Pier Side Rail East
  {
    const [ox, oy] = at(109)
    drawCedarDeck(ox, oy, 2)
    c.rect(ox, oy, 6, TILE, P.woodDeep)
    c.rect(ox + 1, oy, 3, TILE, P.woodMid)
    c.rect(ox + 1, oy, 1, TILE, P.woodSpec)
    c.rect(ox + 6, oy, 2, TILE, P.shadowMed)
    c.rect(ox + 1, oy + 6, 4, 5, P.bronzeDeep)
    c.rect(ox + 2, oy + 7, 2, 2, P.goldHi)
  }
  {
    const [ox, oy] = at(110)
    drawCedarDeck(ox, oy, 3)
    c.rect(ox + TILE - 6, oy, 6, TILE, P.woodDeep)
    c.rect(ox + TILE - 4, oy, 3, TILE, P.woodMid)
    c.rect(ox + TILE - 4, oy, 1, TILE, P.woodSpec)
    c.rect(ox + TILE - 8, oy, 2, TILE, P.shadowMed)
    c.rect(ox + TILE - 5, oy + 18, 4, 5, P.bronzeDeep)
    c.rect(ox + TILE - 4, oy + 19, 2, 2, P.goldHi)
  }

  // 111 (RAILING_END_W) & 112 (RAILING_END_E): Warm Cedar Harbor Railing End-Posts flanking the Pier!
  {
    const [ox, oy] = at(111)
    drawWoodRailing(ox, oy, 'endW')
  }
  {
    const [ox, oy] = at(112)
    drawWoodRailing(ox, oy, 'endE')
  }

  // --- ROW 7 (113..127) & ROW 8 (128..133): SEAMLESS 3-TILE PROMENADE & ORNAMENTAL FOUNTAIN COURTYARD TRIM ---
  // 113..116: PROM_N, PROM_S, PROM_W, PROM_E (sunlit honey-sandstone boulevard flanks with 5px carved terracotta trim)
  {
    const [ox, oy] = at(113)
    drawPromenadeBase(ox, oy, 0)
    drawTrimEdge(ox, oy, 'N')
  }
  {
    const [ox, oy] = at(114)
    drawPromenadeBase(ox, oy, 1)
    drawTrimEdge(ox, oy, 'S')
  }
  {
    const [ox, oy] = at(115)
    drawPromenadeBase(ox, oy, 2)
    drawTrimEdge(ox, oy, 'W')
  }
  {
    const [ox, oy] = at(116)
    drawPromenadeBase(ox, oy, 3)
    drawTrimEdge(ox, oy, 'E')
  }
  // 117: PROM_MID (open sunlit honey-sandstone promenade square for intersections & courtyard entry thresholds)
  {
    const [ox, oy] = at(117)
    drawPromenadeBase(ox, oy, 2)
  }
  // 118..121: PROM_CORNER_NW, NE, SW, SE (capped 90-degree boulevard end corners)
  {
    const [ox, oy] = at(118)
    drawPromenadeBase(ox, oy, 0)
    drawTrimEdge(ox, oy, 'N')
    drawTrimEdge(ox, oy, 'W')
    drawTrimCornerPost(ox, oy, 'NW', false)
  }
  {
    const [ox, oy] = at(119)
    drawPromenadeBase(ox, oy, 1)
    drawTrimEdge(ox, oy, 'N')
    drawTrimEdge(ox, oy, 'E')
    drawTrimCornerPost(ox, oy, 'NE', false)
  }
  {
    const [ox, oy] = at(120)
    drawPromenadeBase(ox, oy, 2)
    drawTrimEdge(ox, oy, 'S')
    drawTrimEdge(ox, oy, 'W')
    drawTrimCornerPost(ox, oy, 'SW', false)
  }
  {
    const [ox, oy] = at(121)
    drawPromenadeBase(ox, oy, 3)
    drawTrimEdge(ox, oy, 'S')
    drawTrimEdge(ox, oy, 'E')
    drawTrimCornerPost(ox, oy, 'SE', false)
  }
  // 122..125: COURT_EDGE_N, S, W, E (Fountain Courtyard carved terracotta-ochre border + sunlit inner cream lip)
  {
    const [ox, oy] = at(122)
    drawCourtyardBase(ox, oy, 0)
    drawTrimEdge(ox, oy, 'N')
    c.rect(ox, oy + 5, TILE, 1, PT.courtHi)
  }
  {
    const [ox, oy] = at(123)
    drawCourtyardBase(ox, oy, 1)
    drawTrimEdge(ox, oy, 'S')
    c.rect(ox, oy + TILE - 6, TILE, 1, PT.courtHi)
  }
  {
    const [ox, oy] = at(124)
    drawCourtyardBase(ox, oy, 2)
    drawTrimEdge(ox, oy, 'W')
    c.rect(ox + 5, oy, 1, TILE, PT.courtHi)
  }
  {
    const [ox, oy] = at(125)
    drawCourtyardBase(ox, oy, 3)
    drawTrimEdge(ox, oy, 'E')
    c.rect(ox + TILE - 6, oy, 1, TILE, PT.courtHi)
  }
  // 126..129: COURT_CORNER_NW, NE, SW, SE (ornate courtyard corner caps with turquoise-and-cream corner medallions!)
  {
    const [ox, oy] = at(126)
    drawCourtyardBase(ox, oy, 0)
    drawTrimEdge(ox, oy, 'N')
    drawTrimEdge(ox, oy, 'W')
    c.rect(ox + 5, oy + 5, TILE - 5, 1, PT.courtHi)
    c.rect(ox + 5, oy + 5, 1, TILE - 5, PT.courtHi)
    drawTrimCornerPost(ox, oy, 'NW', true)
  }
  {
    const [ox, oy] = at(127)
    drawCourtyardBase(ox, oy, 1)
    drawTrimEdge(ox, oy, 'N')
    drawTrimEdge(ox, oy, 'E')
    c.rect(ox, oy + 5, TILE - 5, 1, PT.courtHi)
    c.rect(ox + TILE - 6, oy + 5, 1, TILE - 5, PT.courtHi)
    drawTrimCornerPost(ox, oy, 'NE', true)
  }
  {
    const [ox, oy] = at(128)
    drawCourtyardBase(ox, oy, 2)
    drawTrimEdge(ox, oy, 'S')
    drawTrimEdge(ox, oy, 'W')
    c.rect(ox + 5, oy + TILE - 6, TILE - 5, 1, PT.courtHi)
    c.rect(ox + 5, oy, 1, TILE - 5, PT.courtHi)
    drawTrimCornerPost(ox, oy, 'SW', true)
  }
  {
    const [ox, oy] = at(129)
    drawCourtyardBase(ox, oy, 3)
    drawTrimEdge(ox, oy, 'S')
    drawTrimEdge(ox, oy, 'E')
    c.rect(ox, oy + TILE - 6, TILE - 5, 1, PT.courtHi)
    c.rect(ox + TILE - 6, oy, 1, TILE - 5, PT.courtHi)
    drawTrimCornerPost(ox, oy, 'SE', true)
  }
  // 130..133: PROM_JOIN_NW, NE, SW, SE (outer 90-degree elbow posts for seamless Courtyard <-> Boulevard & T-junction turns!)
  {
    const [ox, oy] = at(130)
    drawPromenadeBase(ox, oy, 0)
    drawTrimCornerPost(ox, oy, 'NW', true)
  }
  {
    const [ox, oy] = at(131)
    drawPromenadeBase(ox, oy, 1)
    drawTrimCornerPost(ox, oy, 'NE', true)
  }
  {
    const [ox, oy] = at(132)
    drawPromenadeBase(ox, oy, 2)
    drawTrimCornerPost(ox, oy, 'SW', true)
  }
  {
    const [ox, oy] = at(133)
    drawPromenadeBase(ox, oy, 3)
    drawTrimCornerPost(ox, oy, 'SE', true)
  }

  return c
}
