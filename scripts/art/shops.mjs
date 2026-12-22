import { Canvas, P, alpha, drawAwning, drawBrickWall, drawFoliage, mix } from './canvas.mjs'

const STOREFRONT_THEMES = {
  coffee: {
    sign: 'COFFEE',
    awningA: P.amber,
    awningB: P.creamHi,
    wall: P.cream,
    trim: P.woodMid,
    accent: P.amberHi,
  },
  vinyl: {
    sign: 'VINYL',
    awningA: P.indigo,
    awningB: P.lilacHi,
    wall: P.creamMid,
    trim: P.indigoDeep,
    accent: P.lilac,
  },
  photo: {
    sign: 'PHOTO',
    awningA: P.cyan,
    awningB: P.creamHi,
    wall: P.creamHi,
    trim: P.cyanDeep,
    accent: P.sakura,
  },
  gacha: {
    sign: 'GACHA',
    awningA: P.sakura,
    awningB: P.limeHi,
    wall: P.cream,
    trim: P.sakuraDeep,
    accent: P.lime,
  },
  arcade: {
    sign: 'ARCADE',
    awningA: P.lime,
    awningB: P.ink,
    wall: P.slateHi,
    trim: P.inkDeep,
    accent: P.cyanHi,
  },
  tea: {
    sign: 'TEA',
    awningA: P.sage,
    awningB: P.sakuraHi,
    wall: P.cream,
    trim: P.woodMid,
    accent: P.sakura,
  },
  beads: {
    sign: 'BEADS',
    awningA: P.cyanHi,
    awningB: P.sakuraHi,
    wall: P.creamHi,
    trim: P.indigo,
    accent: P.lime,
  },
  clay: {
    sign: 'CLAY',
    awningA: P.brickMid,
    awningB: P.creamHi,
    wall: P.cream,
    trim: P.woodDeep,
    accent: P.amberHi,
  },
  lime: {
    sign: 'SHOP',
    awningA: P.lime,
    awningB: P.creamHi,
    wall: P.cream,
    trim: P.limeDeep,
    accent: P.lime,
  },
  coral: {
    sign: 'POPUP',
    awningA: P.coral,
    awningB: P.creamHi,
    wall: P.cream,
    trim: P.brickDeep,
    accent: P.amberHi,
  },
  cyan: {
    sign: 'STUDIO',
    awningA: P.cyan,
    awningB: P.creamHi,
    wall: P.cream,
    trim: P.cyanDeep,
    accent: P.cyanHi,
  },
  lilac: {
    sign: 'INDIE',
    awningA: P.lilac,
    awningB: P.creamHi,
    wall: P.cream,
    trim: P.lilacDeep,
    accent: P.lilacHi,
  },
  open_lot: {
    sign: 'YOUR PR',
    awningA: P.creamMid,
    awningB: P.limeHi,
    wall: P.creamHi,
    trim: P.woodMid,
    accent: P.lime,
  },
}

/**
 * Boutique Main Street Pixel Storefront (160x144) — cozy Shimokitazawa / Anfu-Road independent shop facade!
 * Each theme has bespoke window displays, roof cornice, striped awning, warm fairy lights & sign fascia.
 */
export function buildPopShop(themeKey = 'coffee') {
  const th = STOREFRONT_THEMES[themeKey] || STOREFRONT_THEMES.coffee
  const isOpenLot = themeKey === 'open_lot'
  const c = new Canvas(160, 144)

  // Soft sunlit sidewalk cast shadow
  c.roundRect(10, 114, 140, 22, 8, P.shadowMed)
  c.roundRect(16, 120, 128, 14, 6, P.shadowSoft)

  if (isOpenLot) {
    // Cozy sunny open lot with wooden picket deck, painter's easel & "OPEN LOT · YOUR PR" banner!
    c.rect(18, 86, 124, 38, P.woodHi)
    c.rect(18, 86, 124, 4, P.woodSpec)
    c.rect(18, 120, 124, 4, P.woodDeep)
    c.stroke(18, 86, 124, 38, P.inkDeep)
    for (let x = 28; x < 138; x += 14) {
      c.rect(x, 88, 1, 34, P.woodMid)
    }

    // Timber pergola posts
    for (const px of [20, 134]) {
      c.rect(px, 34, 6, 88, P.woodMid)
      c.rect(px + 1, 34, 2, 87, P.woodSpec)
      c.stroke(px, 34, 6, 88, P.inkDeep)
    }
    // Overhead wooden pergola beam + cute hanging bunting flags
    c.rect(16, 30, 128, 10, P.woodMid)
    c.rect(16, 30, 128, 3, P.woodSpec)
    c.stroke(16, 30, 128, 10, P.inkDeep)
    const flagCols = [P.lime, P.sakura, P.cyan, P.amberHi, P.lilac, P.lime]
    for (let i = 0; i < 6; i += 1) {
      const fx = 28 + i * 18
      c.poly(
        [
          [fx, 40],
          [fx + 14, 40],
          [fx + 7, 52],
        ],
        flagCols[i],
      )
      c.line(fx, 40, fx + 7, 52, P.inkDeep, 1)
      c.line(fx + 14, 40, fx + 7, 52, P.inkDeep, 1)
    }

    // Chalkboard A-frame easel inviting community PRs
    c.line(66, 62, 56, 114, P.woodDeep, 3)
    c.line(94, 62, 104, 114, P.woodDeep, 3)
    c.rect(52, 62, 56, 38, P.inkDeep)
    c.rect(55, 65, 50, 32, P.slateDeep)
    c.text('OPEN', 65, 70, P.limeHi, 2)
    c.text('+1 PR', 61, 84, P.sakuraHi, 2)

    // Potted saplings on either side
    for (const px of [28, 118]) {
      c.rect(px, 104, 14, 12, P.brickMid)
      c.stroke(px, 104, 14, 12, P.inkDeep)
      drawFoliage(
        c,
        [[px + 7, 98, 9, 7]],
        [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
        px + 13,
      )
    }

    // Top cream signboard
    c.rect(34, 10, 92, 20, P.inkDeep)
    c.rect(37, 13, 86, 14, P.creamHi)
    c.rect(37, 25, 86, 2, P.lime)
    const sw = th.sign.length * 8 - 2
    c.text(th.sign, Math.round(80 - sw / 2), 15, P.inkDeep, 2)

    c.outline(P.inkDeep, P.ink, 210)
    return c
  }

  // --- BOUTIQUE BUILDING BODY (x = 16..144, y = 26..126) ---
  // Sloped tile roof / timber parapet
  c.rect(14, 24, 132, 16, th.trim)
  c.rect(14, 24, 132, 4, mix(th.trim, P.creamHi, 0.45))
  c.stroke(14, 24, 132, 16, P.inkDeep)

  // Warm stucco or brick boutique wall
  if (themeKey === 'coffee' || themeKey === 'coral' || themeKey === 'clay') {
    drawBrickWall(c, 18, 40, 124, 84, 31, 4)
  } else {
    c.rect(18, 40, 124, 84, th.wall)
    for (let y = 46; y < 120; y += 12) {
      c.rect(20, y, 120, 1, alpha(P.creamShade, 90))
    }
  }
  c.stroke(18, 40, 124, 84, P.inkDeep)

  // Warm limestone base plinth
  c.rect(16, 114, 128, 12, P.creamMid)
  c.rect(16, 114, 128, 3, P.creamHi)
  c.stroke(16, 114, 128, 12, P.inkDeep)

  // Corner wooden pilasters
  for (const px of [18, 136]) {
    c.rect(px, 40, 6, 76, th.trim)
    c.rect(px + 1, 40, 2, 75, mix(th.trim, P.creamHi, 0.35))
    c.stroke(px, 40, 6, 76, P.inkDeep)
  }

  // --- SHOP DOOR (left side) & BIG DISPLAY WINDOW (right side) ---
  // Cozy wooden storefront door with brass knob & glass pane
  c.rect(28, 72, 28, 46, P.inkDeep)
  c.rect(30, 74, 24, 42, P.woodMid)
  c.rect(33, 78, 18, 18, P.warmHi)
  c.rect(35, 80, 14, 14, P.warmSpec)
  c.rect(49, 98, 3, 3, P.goldHi)
  // Cute tiny "OPEN" card inside door glass
  c.rect(37, 86, 10, 5, P.lime)

  // Big sunny shop display window (x = 62..130, y = 72..108)
  c.rect(60, 70, 72, 40, P.inkDeep)
  const winBg = themeKey === 'arcade' ? P.indigoDeep : themeKey === 'vinyl' ? P.slateDeep : P.warmHi
  c.rect(62, 72, 68, 36, winBg)
  if (themeKey !== 'arcade' && themeKey !== 'vinyl') {
    c.gradRect(62, 72, 68, 36, P.warmSpec, P.warmMid, true)
  }
  // Diagonal glass reflection
  c.line(66, 74, 78, 86, alpha(P.white, 135), 2)
  c.line(74, 74, 82, 82, alpha(P.white, 100), 1)

  // --- BESPOKE WINDOW DISPLAY PROPS PER SHOP THEME ---
  if (themeKey === 'coffee') {
    // Espresso machine + steaming pour-over kettle & ceramic mug!
    c.rect(70, 86, 22, 18, P.slateMid)
    c.rect(72, 88, 18, 5, P.creamHi)
    c.rect(76, 95, 10, 6, P.inkDeep)
    c.rect(79, 97, 4, 4, P.creamHi)
    // Steaming mug on right
    c.rect(102, 92, 14, 12, P.creamHi)
    c.stroke(102, 92, 14, 12, P.inkDeep)
    c.rect(104, 94, 10, 4, P.amber)
    c.rect(116, 95, 3, 6, P.inkDeep)
    c.rect(106, 84, 2, 5, alpha(P.white, 200))
    c.rect(111, 82, 2, 6, alpha(P.white, 200))
  } else if (themeKey === 'vinyl') {
    // Spinning black vinyl turntable + colorful album sleeves on wall!
    c.rect(68, 76, 12, 12, P.sakura)
    c.rect(84, 76, 12, 12, P.cyanHi)
    c.rect(100, 76, 12, 12, P.lime)
    c.rect(116, 76, 10, 12, P.amberHi)
    // Turntable deck
    c.rect(72, 92, 48, 14, P.woodHi)
    c.stroke(72, 92, 48, 14, P.inkDeep)
    c.ellipse(89, 99, 9, 6, P.inkDeep)
    c.ellipse(89, 99, 3, 2, P.lilacHi)
    c.line(106, 94, 94, 99, P.creamHi, 2)
  } else if (themeKey === 'photo') {
    // Retro instant Polaroid camera & hanging snapshot prints!
    c.rect(68, 76, 13, 14, P.creamHi)
    c.rect(70, 78, 9, 8, P.cyanHi)
    c.rect(85, 75, 13, 14, P.creamHi)
    c.rect(87, 77, 9, 8, P.sakura)
    c.rect(104, 76, 13, 14, P.creamHi)
    c.rect(106, 78, 9, 8, P.lime)
    // Vintage camera on counter
    c.roundRect(78, 91, 34, 15, 3, P.creamHi)
    c.stroke(78, 91, 34, 15, P.inkDeep)
    c.rect(80, 95, 30, 3, P.coral)
    c.ellipse(95, 98, 6, 6, P.inkDeep)
    c.ellipse(95, 98, 4, 4, P.cyanHi)
    c.set(93, 96, P.white)
  } else if (themeKey === 'gacha') {
    // Double capsule gacha glass globes brimming with colorful balls!
    for (const gx of [78, 108]) {
      c.rect(gx - 11, 93, 22, 14, P.sakura)
      c.stroke(gx - 11, 93, 22, 14, P.inkDeep)
      c.ellipse(gx, 99, 3, 3, P.creamHi)
      c.roundRect(gx - 11, 74, 22, 20, 4, P.creamHi)
      c.stroke(gx - 11, 74, 22, 20, P.inkDeep)
      c.ellipse(gx - 5, 86, 4, 4, P.lime)
      c.ellipse(gx + 4, 87, 4, 4, P.cyanHi)
      c.ellipse(gx, 81, 4, 4, P.amberHi)
      c.ellipse(gx - 4, 79, 3, 3, P.sakuraHi)
    }
  } else if (themeKey === 'arcade') {
    // Glowing pixel arcade cabinet + neon star!
    c.rect(70, 76, 22, 30, P.indigo)
    c.stroke(70, 76, 22, 30, P.inkDeep)
    c.rect(73, 79, 16, 12, P.limeHi)
    c.rect(77, 83, 8, 4, P.inkDeep)
    c.rect(74, 94, 4, 4, P.coral)
    c.rect(82, 95, 3, 3, P.cyanHi)
    // Second cabinet on right
    c.rect(100, 76, 22, 30, P.sakuraShade)
    c.stroke(100, 76, 22, 30, P.inkDeep)
    c.rect(103, 79, 16, 12, P.cyanHi)
    c.rect(108, 82, 6, 6, P.warmSpec)
    c.rect(105, 95, 4, 3, P.lime)
  } else if (themeKey === 'tea') {
    // Glowing hanging sakura lantern + steaming green matcha bowl!
    c.ellipse(78, 84, 8, 9, P.sakuraHi)
    c.stroke(72, 76, 12, 16, P.inkDeep)
    c.rect(75, 81, 6, 6, P.warmSpec)
    // Matcha tea bowl & bamboo whisk
    c.roundRect(96, 93, 22, 12, 4, P.sage)
    c.stroke(96, 93, 22, 12, P.inkDeep)
    c.rect(99, 95, 16, 3, P.limeHi)
    c.rect(103, 86, 2, 5, alpha(P.white, 200))
    c.rect(109, 84, 2, 6, alpha(P.white, 200))
  } else if (themeKey === 'beads') {
    // Colorful pixel pegboard heart + rainbow bead jars in window!
    c.rect(68, 76, 26, 26, P.creamHi)
    c.stroke(68, 76, 26, 26, P.inkDeep)
    const beadDots = [
      [74, 82, P.sakura],
      [78, 82, P.sakura],
      [84, 82, P.sakura],
      [88, 82, P.sakura],
      [72, 86, P.sakura],
      [76, 86, P.lime],
      [80, 86, P.cyanHi],
      [84, 86, P.amberHi],
      [88, 86, P.sakura],
      [76, 90, P.sakura],
      [80, 90, P.sakuraHi],
      [84, 90, P.sakura],
      [80, 94, P.sakura],
    ]
    for (const [bx, by, bcol] of beadDots) {
      c.rect(bx, by, 3, 3, bcol)
    }
    // Stacked colorful bead jars on shelf
    for (const [jx, jcol] of [
      [100, P.lime],
      [110, P.cyanHi],
      [120, P.sakura],
    ]) {
      c.rect(jx, 84, 8, 18, jcol)
      c.stroke(jx, 84, 8, 18, P.inkDeep)
      c.rect(jx + 1, 82, 6, 3, P.woodHi)
    }
  } else if (themeKey === 'clay') {
    // Cozy spinning pottery wheel + handmade terracotta vase & smiling clay blob!
    c.ellipse(84, 102, 16, 4, P.slateMid)
    c.ellipse(84, 100, 14, 3, P.creamMid)
    // Terracotta vase being thrown
    c.ellipse(84, 91, 9, 9, P.brickMid)
    c.rect(80, 79, 8, 6, P.brickHi)
    c.rect(78, 77, 12, 3, P.creamHi)
    c.stroke(78, 77, 12, 3, P.inkDeep)
    // Cute smiling pastel clay creature on right shelf
    c.ellipse(112, 95, 10, 9, P.sakuraHi)
    c.ellipse(107, 86, 3, 4, P.sakuraHi)
    c.ellipse(117, 86, 3, 4, P.sakuraHi)
    c.rect(108, 93, 2, 2, P.inkDeep)
    c.rect(114, 93, 2, 2, P.inkDeep)
    c.rect(110, 97, 4, 1, P.inkDeep)
  } else {
    // Generic indie showcase window: sparkling parcel & lamp
    c.roundRect(76, 86, 24, 18, 3, th.accent)
    c.stroke(76, 86, 24, 18, P.inkDeep)
    c.rect(86, 86, 4, 18, P.creamHi)
    c.ellipse(112, 86, 7, 7, P.warmSpec)
  }

  // Wooden window flower box / sill
  c.rect(58, 108, 76, 6, P.woodMid)
  c.stroke(58, 108, 76, 6, P.inkDeep)

  // --- STRIPED BOUTIQUE AWNING + WARM HANGING FAIRY BULBS ---
  drawAwning(c, 14, 54, 132, 16, th.awningA, th.awningB, 11)
  c.stroke(14, 54, 132, 15, P.inkDeep)
  for (let gx = 24; gx <= 136; gx += 18) {
    c.ellipse(gx, 70, 2.5, 2.5, P.warmSpec)
    c.set(gx, 70, P.white)
  }

  // --- CRISP ROOFTOP SIGNBOARD ---
  c.rect(28, 30, 104, 22, P.inkDeep)
  c.rect(31, 33, 98, 16, P.creamHi)
  c.rect(31, 47, 98, 2, th.accent)
  const sw = th.sign.length * 8 - 2
  c.text(th.sign, Math.round(80 - sw / 2), 36, P.inkDeep, 2)

  // Charming potted plants flanking entrance
  for (const px of [10, 138]) {
    c.rect(px, 114, 12, 10, P.brickMid)
    c.stroke(px, 114, 12, 10, P.inkDeep)
    drawFoliage(
      c,
      [[px + 6, 109, 8, 6]],
      [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
      px + 11,
    )
  }

  c.outline(P.inkDeep, P.ink, 210)
  return c
}
