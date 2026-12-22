import {
  Canvas,
  P,
  alpha,
  drawAwning,
  drawBrickWall,
  drawCreepingIvy,
  drawFoliage,
  drawGlassInterior,
  drawPixelHeart,
  drawShingledRoof,
  drawSpeechBubble,
  hash2,
  mix,
} from './canvas.mjs'

/**
 * 1. Digital Town Social Café & Town Guide Brick Loft (384x256)
 * Directly styled after town.png & origin.png top-left landmark:
 * - Warm sunlit terracotta-brick 2-story loft with thick cascading sunlit lime-green ivy
 * - Wide golden-amber lit multi-pane café windows with hanging warm pendant lamps
 * - Iconic bright acid-lime & cream striped café awning + crisp TOWN GUIDE fascia
 * - Giant storybook warm-cream pixel speech bubble (`• • •`) with bold 2px espresso ink outline!
 */
export function buildC2Hub() {
  const c = new Canvas(384, 256)

  // Soft warm cast shadow
  c.roundRect(20, 206, 352, 42, 10, P.shadowMed)
  c.roundRect(26, 214, 344, 32, 8, P.shadowSoft)

  // Sunlit cream-limestone terrace podium & steps
  c.rect(16, 198, 352, 42, P.creamMid)
  c.rect(16, 198, 352, 4, P.creamHi)
  c.rect(16, 232, 352, 8, P.creamShade)
  c.rect(16, 238, 352, 2, P.inkDeep)
  for (let x = 32; x < 368; x += 24) {
    c.rect(x, 202, 1, 30, P.creamDeep)
  }

  // Grand sunlit limestone steps
  for (let s = 0; s < 5; s += 1) {
    const sy = 204 + s * 7
    const sw = 114 + s * 6
    const sx = Math.floor(192 - sw / 2)
    c.rect(sx, sy, sw, 5, s % 2 === 0 ? P.creamHi : P.cream)
    c.rect(sx, sy + 5, sw, 2, P.creamDeep)
  }
  for (const hx of [132, 250]) {
    c.rect(hx, 200, 3, 36, P.inkDeep)
    c.rect(hx + 1, 200, 1, 35, P.woodHi)
  }

  // Flanking terracotta flower planters bursting with pink, orange & yellow blooms!
  for (const px of [24, 300]) {
    c.rect(px, 206, 60, 22, P.brickMid)
    c.stroke(px, 206, 60, 22, P.inkDeep)
    c.rect(px + 1, 207, 58, 3, P.creamHi)
    c.rect(px + 1, 223, 58, 4, P.brickDeep)
    drawFoliage(
      c,
      [
        [px + 14, 203, 13, 9],
        [px + 30, 200, 15, 10],
        [px + 46, 203, 13, 9],
      ],
      [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
      px + 17,
    )
    for (const [fx, fy, col] of [
      [px + 12, 201, P.sakuraHi],
      [px + 24, 197, P.warmSpec],
      [px + 35, 199, P.coralHi],
      [px + 47, 202, P.limeSpec],
    ]) {
      c.rect(fx, fy, 3, 3, col)
    }
  }

  // --- ROOFTOP PARAPET, WARM TERRACOTTA GARDEN DECK & COZY AC VENTS (like town.png!) ---
  c.rect(24, 48, 336, 20, P.creamMid)
  c.stroke(24, 48, 336, 20, P.inkDeep)
  // Rooftop sunlit timber & gravel terrace deck
  c.rect(28, 52, 328, 12, P.creamShade)
  c.rect(28, 52, 328, 3, P.creamHi)
  // Cozy rooftop vents & skylights on left (just like town.png top-left roof!)
  c.rect(42, 40, 34, 18, P.creamMid)
  c.stroke(42, 40, 34, 18, P.inkDeep)
  c.rect(44, 42, 30, 4, P.creamHi)
  c.rect(48, 48, 22, 6, P.slateMid)
  c.rect(86, 44, 26, 14, P.creamMid)
  c.stroke(86, 44, 26, 14, P.inkDeep)
  c.rect(88, 46, 22, 3, P.creamHi)
  // Lush rooftop leafy trees & shrubs peeking over the brick parapet!
  drawFoliage(
    c,
    [
      [136, 48, 20, 14],
      [162, 44, 22, 15],
      [192, 46, 22, 14],
      [224, 44, 20, 14],
      [252, 48, 18, 13],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    717,
  )

  // --- MAIN 2-STORY SUNLIT TERRACOTTA BRICK LOFT BODY (x = 20..364, y = 64..204) ---
  // Heavy terracotta roof cornice
  c.rect(18, 62, 348, 10, P.brickShade)
  c.rect(18, 62, 348, 3, P.creamHi)
  c.rect(18, 70, 348, 2, P.inkDeep)
  c.stroke(18, 62, 348, 10, P.inkDeep)

  // Rich warm sunlit terracotta brick masonry across the full loft facade!
  drawBrickWall(c, 22, 72, 340, 130, 19, 4)
  c.stroke(21, 71, 342, 132, P.inkDeep)

  // Cream carved limestone corner quoins & central pilasters
  for (const pilX of [22, 104, 274, 356]) {
    c.rect(pilX, 72, 6, 130, P.brickShade)
    c.rect(pilX + 1, 72, 3, 130, P.brickHi)
    c.rect(pilX + 5, 72, 1, 130, P.inkDeep)
  }
  // Horizontal warm cream stone belt-course dividing 2nd & 1st floor
  c.rect(20, 130, 344, 6, P.creamMid)
  c.rect(20, 130, 344, 2, P.creamHi)
  c.rect(20, 135, 344, 2, P.inkDeep)

  // --- 2ND FLOOR LARGE WARM GOLDEN-LIT LOFT WINDOWS (4 wide sunlit bays!) ---
  const upperWindows = [
    [34, 80, 62, 44, 'studio'],
    [118, 78, 70, 48, 'lounge'],
    [196, 78, 70, 48, 'studio'],
    [288, 80, 62, 44, 'desk'],
  ]
  for (let i = 0; i < upperWindows.length; i += 1) {
    const [wx, wy, ww, wh, furn] = upperWindows[i]
    c.rect(wx - 2, wy - 2, ww + 4, wh + 4, P.inkDeep)
    c.rect(wx - 2, wy - 3, ww + 4, 2, P.creamHi)
    drawGlassInterior(c, wx, wy, ww, wh, {
      tint: P.warmHi,
      warmth: 0.96,
      pendants: true,
      furniture: furn,
      seed: 40 + i * 11,
    })
    // Crisp dark espresso window mullions (just like town.png café loft!)
    const cols = ww > 64 ? 3 : 2
    for (let k = 1; k < cols; k += 1) {
      c.rect(wx + Math.floor((ww * k) / cols), wy, 2, wh, P.inkDeep)
    }
    c.rect(wx, wy + Math.floor(wh * 0.48), ww, 2, P.inkDeep)
    // Cream windowsill
    c.rect(wx - 3, wy + wh + 1, ww + 6, 4, P.creamHi)
    c.rect(wx - 3, wy + wh + 4, ww + 6, 1, P.inkDeep)
  }

  // --- 1ST FLOOR FLANKING COZY CAFÉ WINDOWS & FLOWER BOXES ---
  for (const [wx, furn, seed] of [
    [34, 'lounge', 81],
    [288, 'plants', 93],
  ]) {
    c.rect(wx - 2, 146, 66, 44, P.inkDeep)
    drawGlassInterior(c, wx, 148, 62, 40, {
      tint: P.warmHi,
      warmth: 0.98,
      pendants: true,
      furniture: furn,
      seed,
    })
    c.rect(wx + 30, 148, 2, 40, P.inkDeep)
    c.rect(wx, 168, 62, 2, P.inkDeep)
    // Charming wooden window flower box with bright blooms
    c.rect(wx - 2, 188, 66, 7, P.woodMid)
    c.stroke(wx - 2, 188, 66, 7, P.inkDeep)
    for (let fx = wx + 3; fx < wx + 58; fx += 7) {
      c.rect(fx, 185, 5, 4, P.grassLit)
      c.rect(fx + 1, 184, 3, 2, fx % 2 === 0 ? P.sakuraHi : P.warmSpec)
    }
  }

  // --- CENTRAL SUNLIT CAFÉ COUNTER & OPEN TOWN GUIDE ENTRANCE ---
  c.rect(114, 142, 156, 62, P.inkDeep)
  // Warm golden sunlit open archway vestibule
  c.gradRect(118, 146, 148, 56, P.warmMid, P.warmSpec, true)
  // Left & right warm wood café bar counter & cozy espresso jars
  c.rect(120, 174, 36, 26, P.woodMid)
  c.rect(120, 174, 36, 4, P.woodSpec)
  c.stroke(120, 174, 36, 26, P.inkDeep)
  c.rect(126, 166, 9, 8, P.creamHi)
  c.stroke(126, 166, 9, 8, P.inkDeep)
  c.rect(139, 168, 10, 6, P.lime)
  c.stroke(139, 168, 10, 6, P.inkDeep)

  c.rect(228, 174, 36, 26, P.woodMid)
  c.rect(228, 174, 36, 4, P.woodSpec)
  c.stroke(228, 174, 36, 26, P.inkDeep)
  c.rect(236, 164, 16, 10, P.cream)
  c.stroke(236, 164, 10, 10, P.inkDeep)
  c.rect(239, 167, 10, 4, P.sakura)

  // Center warm espresso welcome reception desk with crisp HI! badge
  c.rect(166, 164, 52, 22, P.inkDeep)
  c.rect(168, 166, 48, 18, P.woodDeep)
  c.text('HI!', 182, 170, P.limeHi, 2, P.inkDeep)
  c.rect(164, 186, 56, 14, P.woodMid)
  c.rect(164, 186, 56, 3, P.woodSpec)
  c.stroke(164, 186, 56, 14, P.inkDeep)

  // --- SIGNATURE BRIGHT LIME & WHITE STRIPED CAFÉ AWNING + TOWN GUIDE SIGN (from town.png!) ---
  drawAwning(c, 108, 138, 168, 18, P.lime, P.creamHi, 14)
  c.stroke(108, 138, 168, 16, P.inkDeep)
  // Crisp warm cream & espresso TOWN GUIDE signboard resting right above the lime awning!
  c.rect(128, 118, 128, 22, P.inkDeep)
  c.rect(131, 121, 122, 16, P.cream)
  c.rect(131, 121, 122, 3, P.creamHi)
  c.rect(131, 135, 122, 2, P.lime)
  c.text('TOWN GUIDE', 152, 124, P.inkDeep, 2)

  // --- THICK CASCADING SUNLIT LIME-GREEN IVY VINES DRAPING BOTH LOFT CORNERS (like town.png!) ---
  drawCreepingIvy(c, 22, 68, 28, 72, 51)
  drawCreepingIvy(c, 332, 68, 30, 68, 79)
  drawFoliage(
    c,
    [
      [28, 72, 14, 10],
      [22, 86, 10, 10],
      [356, 72, 14, 10],
      [360, 86, 10, 10],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    99,
  )

  // --- ICONIC GIANT WARM-CREAM SPEECH BUBBLE (`• • •`) ON UPPER RIGHT (signature of town.png / origin.png!) ---
  drawSpeechBubble(c, 314, 34, 42, 25)

  c.outline(P.inkDeep, P.ink, 210)
  return c
}

/**
 * 2. Digital Town Sakura Romance Archway & Match Corner Pavilion (288x224)
 * Directly styled after town.png & heart.png top-right Matchmaking Corner:
 * - Warm sunlit carved cream-limestone classical garden archways
 * - Massive overflowing layered coral-pink & blush-cream sakura blossom canopy
 * - Glowing warm golden-amber hanging garden lanterns + cozy wooden romance bench inside
 * - Giant glossy coral-pink pixel heart with bold 2px espresso ink outline!
 */
export function buildSparkPavilion() {
  const c = new Canvas(288, 224)

  // Ground cast shadow
  c.roundRect(16, 178, 258, 38, 12, P.shadowMed)
  c.roundRect(22, 186, 246, 28, 10, P.shadowSoft)

  // Sunlit blush-cream carved limestone garden terrace podium & welcoming steps
  c.roundRect(14, 172, 260, 38, 6, P.creamMid)
  c.stroke(14, 172, 260, 38, P.inkDeep)
  c.rect(16, 173, 256, 4, P.creamHi)
  c.rect(16, 202, 256, 6, P.sakuraHi)
  for (let s = 0; s < 4; s += 1) {
    const sw = 80 + s * 6
    const sx = Math.floor(144 - sw / 2)
    c.rect(sx, 180 + s * 7, sw, 5, s % 2 === 0 ? P.creamHi : P.cream)
    c.rect(sx, 185 + s * 7, sw, 2, P.creamDeep)
  }

  // --- LUSH BACKDROP SAKURA ORCHARD TREES BEHIND THE STONE ARCHWAYS ---
  drawFoliage(
    c,
    [
      [44, 72, 34, 24],
      [88, 56, 36, 26],
      [144, 48, 42, 28],
      [200, 56, 36, 26],
      [244, 72, 34, 24],
      [34, 104, 24, 20],
      [254, 104, 24, 20],
    ],
    [P.sakuraSpec, P.sakuraHi, P.sakura, P.sakuraShade, P.sakuraDeep],
    288,
  )
  // Sunny lime-green garden leaves peeking around the sakura canopy (adds rich town.png color contrast!)
  drawFoliage(
    c,
    [
      [56, 94, 18, 12],
      [232, 94, 18, 12],
      [104, 78, 16, 10],
      [184, 78, 16, 10],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    311,
  )

  // --- WARM SUNLIT CREAM-STONE CLASSICAL TRIPLE GARDEN ARCHWAY (like heart.png!) ---
  // Left & Right side garden arches
  for (const ax of [30, 210]) {
    // Cream-stone side piers
    c.rect(ax, 108, 48, 66, P.creamMid)
    c.stroke(ax, 108, 48, 66, P.inkDeep)
    c.rect(ax + 2, 110, 44, 4, P.creamHi)
    // Open warm sunlit arched niche inside (true rounded arch!)
    c.roundRect(ax + 8, 118, 32, 54, 14, P.inkDeep)
    c.roundRect(ax + 10, 120, 28, 52, 12, P.warmHi)
    c.roundRect(ax + 12, 126, 24, 46, 10, P.warmSpec)
    // Lush little blooming flower bush framed inside side arch
    drawFoliage(
      c,
      [
        [ax + 24, 164, 13, 8],
        [ax + 24, 158, 9, 6],
      ],
      [P.sakuraSpec, P.sakuraHi, P.sakura, P.grassMid, P.grassDeep],
      ax + 19,
    )
    // Hanging warm amber lantern inside side arch
    c.rect(ax + 24, 119, 1, 8, P.inkDeep)
    c.ellipse(ax + 24, 130, 4.5, 5.5, P.warmHi)
    c.ellipse(ax + 24, 129, 2.5, 3, P.white)
  }

  // Grand Center Carved Limestone Romance Arch (x = 76..212, y = 78..176)
  // Outer carved stone ring & twin fluted columns
  c.roundRect(78, 78, 132, 98, 52, P.inkDeep)
  c.roundRect(81, 81, 126, 95, 49, P.creamMid)
  c.roundRect(84, 84, 120, 92, 46, P.creamHi)
  // Inner glowing warm sunlit garden archway opening (crisp rounded classical arch!)
  c.roundRect(96, 96, 96, 80, 38, P.inkDeep)
  c.roundRect(99, 99, 90, 77, 35, P.warmHi)
  c.roundRect(104, 108, 80, 68, 30, P.warmSpec)
  c.ellipse(144, 136, 36, 26, alpha(P.sakuraHi, 62))

  // Cozy Wooden Romance Park Bench nestled inside the sunlit stone archway (just like heart.png!)
  c.rect(114, 148, 60, 12, P.woodMid)
  c.rect(114, 148, 60, 3, P.woodSpec)
  c.rect(114, 154, 60, 2, P.woodDeep)
  c.stroke(114, 148, 60, 12, P.inkDeep)
  // Bench seat & legs
  c.rect(111, 160, 66, 6, P.woodHi)
  c.stroke(111, 160, 66, 6, P.inkDeep)
  for (const lx of [116, 168]) {
    c.rect(lx, 166, 4, 10, P.inkDeep)
  }

  // Twin Glowing Warm Amber Hanging Lanterns flanking the central arch!
  for (const lx of [96, 192]) {
    c.rect(lx, 112, 2, 16, P.inkDeep)
    c.ellipse(lx + 1, 134, 8, 9, alpha(P.amberHi, 110))
    c.rect(lx - 4, 128, 10, 12, P.inkDeep)
    c.rect(lx - 2, 130, 6, 8, P.amberHi)
    c.rect(lx - 1, 131, 4, 5, P.white)
    c.rect(lx - 5, 126, 12, 2, P.inkDeep)
    c.rect(lx - 4, 140, 10, 2, P.inkDeep)
  }

  // Foreground cascading coral-pink sakura blooms & colorful flowerbeds hugging the stone steps!
  drawFoliage(
    c,
    [
      [84, 92, 18, 13],
      [204, 92, 18, 13],
      [114, 82, 16, 11],
      [174, 82, 16, 11],
      [34, 174, 20, 11],
      [70, 176, 16, 10],
      [218, 176, 16, 10],
      [254, 174, 20, 11],
    ],
    [P.sakuraSpec, P.sakuraHi, P.sakura, P.sakuraShade, P.sakuraDeep],
    299,
  )
  // Tiny sunny yellow & coral wildflowers dotted on the lower flowerbeds
  for (const [fx, fy, col] of [
    [28, 173, P.warmSpec],
    [42, 176, P.limeSpec],
    [68, 175, P.warmHi],
    [220, 175, P.warmSpec],
    [244, 173, P.limeSpec],
    [260, 176, P.coralHi],
  ]) {
    c.rect(fx, fy, 3, 3, col)
  }

  // --- GIANT GLOSSY CORAL-PINK PIXEL HEART CROWN (signature icon of town.png / heart.png!) ---
  c.ellipse(144, 46, 36, 26, alpha(P.sakuraHi, 95))
  drawPixelHeart(c, 144, 46, 6, P.white, P.sakura, P.sakuraShade, P.inkDeep)

  c.outline(P.inkDeep, P.ink, 210)
  return c
}

/**
 * 3. Warm Terracotta-Brick & Honey-Cedar Builders Creator Loft (320x224)
 * Harmonized with town.png warm sunlit terracotta loft architecture:
 * - Warm terracotta-brick walls + cozy honey-cedar timber trim & sunlit glass greenhouse roof
 * - Large glowing golden-amber studio windows with whiteboards, hanging lamps & dev desks
 * - Bright striped acid-lime & cream entrance awning + cascading sunlit lime-green ivy
 * - 2nd-floor sunlit timber sky terrace with potted tree & laptop café table!
 */
export function buildTalentLoft() {
  const c = new Canvas(320, 224)

  // Ground cast shadow
  c.roundRect(18, 176, 292, 40, 10, P.shadowMed)

  // Sunlit cream limestone podium + emerald koi water trough + cedar planter + entrance stairs
  c.rect(14, 170, 292, 40, P.creamMid)
  c.stroke(14, 170, 292, 40, P.inkDeep)
  c.rect(16, 171, 288, 4, P.creamHi)
  c.rect(16, 202, 288, 6, P.creamShade)
  // Left emerald-turquoise Zen garden reflection pool
  c.rect(24, 182, 84, 16, P.inkDeep)
  c.rect(26, 184, 80, 12, P.teal)
  c.rect(28, 186, 48, 2, P.tealHi)
  c.rect(58, 191, 24, 2, P.white)
  // Center cedar flower planter
  c.rect(120, 180, 92, 18, P.woodMid)
  c.stroke(120, 180, 92, 18, P.inkDeep)
  c.rect(121, 181, 90, 3, P.woodHi)
  drawFoliage(
    c,
    [
      [138, 178, 14, 8],
      [166, 176, 17, 9],
      [194, 178, 14, 8],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    247,
  )
  // Symmetrical entrance steps underneath right entrance portal (center x = 263)
  for (let s = 0; s < 5; s += 1) {
    const sw = 68 + s * 4
    const sx = Math.floor(263 - sw / 2)
    c.rect(sx, 176 + s * 6, sw, 4, s % 2 === 0 ? P.creamHi : P.cream)
    c.rect(sx, 180 + s * 6, sw, 2, P.creamDeep)
  }
  for (const hx of [227, 297]) {
    c.rect(hx, 174, 3, 30, P.inkDeep)
    c.rect(hx + 1, 174, 1, 29, P.woodHi)
  }

  // --- GROUND FLOOR: WARM TERRACOTTA BRICK + HONEY-CEDAR STUDIO ---
  drawBrickWall(c, 20, 114, 280, 60, 31, 4)
  c.stroke(19, 113, 282, 62, P.inkDeep)
  // Warm vertical honey-cedar slat panel on left
  for (let x = 22; x < 64; x += 6) {
    c.rect(x, 116, 5, 56, P.woodMid)
    c.rect(x, 116, 2, 56, P.woodHi)
    c.rect(x + 5, 116, 1, 56, P.inkDeep)
  }
  // 3 Large warm golden-amber lit studio windows!
  for (let b = 0; b < 3; b += 1) {
    const gx = 68 + b * 54
    c.rect(gx - 2, 119, 52, 54, P.inkDeep)
    drawGlassInterior(c, gx, 121, 48, 50, {
      tint: P.warmHi,
      warmth: 0.94,
      pendants: true,
      furniture: b === 1 ? 'studio' : 'desk',
      seed: 201 + b,
    })
    c.rect(gx + 23, 121, 2, 50, P.inkDeep)
    c.rect(gx, 146, 48, 2, P.inkDeep)
  }
  // Right warm glowing studio entrance + striped sunlit lime awning!
  c.rect(232, 120, 62, 54, P.inkDeep)
  c.gradRect(236, 128, 54, 46, P.warmMid, P.warmSpec, true)
  drawAwning(c, 228, 114, 70, 14, P.lime, P.creamHi, 10)
  c.stroke(228, 114, 70, 13, P.inkDeep)

  // --- 2ND FLOOR WARM BRICK LOFT & SUNLIT TIMBER SKY TERRACE ---
  c.rect(12, 102, 296, 12, P.inkDeep)
  c.rect(14, 104, 292, 6, P.creamMid)
  c.rect(14, 104, 292, 2, P.creamHi)
  c.rect(14, 110, 292, 2, P.lime)

  // 2nd Floor Brick Studio Wing (left 2/3)
  drawBrickWall(c, 20, 52, 206, 50, 47, 3)
  c.stroke(19, 51, 208, 52, P.inkDeep)
  for (let b = 0; b < 4; b += 1) {
    const gx = 26 + b * 49
    c.rect(gx - 2, 56, 48, 44, P.inkDeep)
    drawGlassInterior(c, gx, 58, 44, 40, {
      tint: P.warmHi,
      warmth: 0.92,
      pendants: true,
      furniture: b % 2 === 0 ? 'studio' : 'desk',
      seed: 233 + b,
    })
    c.rect(gx + 21, 58, 2, 40, P.inkDeep)
  }

  // 2nd Floor Sunlit Outdoor Sky Terrace on Right (potted tree + laptop table + cedar rail!)
  c.rect(226, 78, 72, 24, P.woodMid)
  c.rect(226, 78, 72, 3, P.woodHi)
  drawFoliage(
    c,
    [
      [284, 68, 13, 11],
      [286, 58, 10, 9],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    277,
  )
  c.rect(278, 77, 12, 9, P.brickMid)
  c.stroke(278, 77, 12, 9, P.inkDeep)
  c.rect(234, 79, 8, 10, P.woodDeep)
  c.rect(246, 78, 20, 4, P.creamHi)
  c.stroke(246, 78, 20, 4, P.inkDeep)
  c.rect(250, 74, 8, 4, P.inkDeep)
  c.rect(251, 75, 6, 2, P.limeHi)
  c.rect(255, 82, 2, 12, P.inkDeep)
  // Warm timber & cream sky-terrace railing
  c.rect(226, 86, 74, 16, alpha(P.creamHi, 72))
  c.rect(226, 85, 74, 3, P.woodHi)
  c.stroke(226, 85, 74, 17, P.inkDeep)
  for (let rx = 244; rx < 298; rx += 18) c.rect(rx, 86, 2, 16, P.inkDeep)

  // Cascading sunlit lime-green ivy draping down the left brick corner & sky terrace!
  drawCreepingIvy(c, 20, 52, 22, 56, 251)
  drawCreepingIvy(c, 226, 98, 24, 24, 263)

  // --- ROOFTOP SUNLIT TERRACOTTA-SHINGLED GREENHOUSE & WARM PATIO ---
  c.rect(14, 42, 218, 11, P.inkDeep)
  c.rect(16, 44, 214, 5, P.creamMid)
  c.rect(16, 44, 214, 2, P.creamHi)
  c.rect(16, 49, 214, 2, P.lime)

  c.rect(22, 20, 202, 22, P.creamMid)
  c.stroke(22, 20, 202, 22, P.inkDeep)
  // Terracotta shingled rooftop conservatory
  c.rect(30, 8, 96, 32, P.inkDeep)
  drawShingledRoof(c, 32, 9, 92, 9, [P.brickHi, P.brickMid, P.brickShade, P.brickDeep], 291)
  drawGlassInterior(c, 33, 18, 90, 20, {
    tint: P.warmHi,
    warmth: 0.8,
    pendants: false,
    furniture: 'plants',
    seed: 299,
  })
  for (let mx = 56; mx < 120; mx += 22) c.rect(mx, 18, 2, 20, P.inkDeep)

  // Lush rooftop sunlit garden shrubs & bright skylights on right!
  drawFoliage(
    c,
    [
      [152, 24, 16, 11],
      [182, 22, 18, 12],
      [208, 25, 14, 10],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    307,
  )

  c.outline(P.inkDeep, P.ink, 210)
  return c
}

/**
 * 4. Waterfront Open Mic & Festival Stage (288x192)
 * Heavy Carbon-Black (#212121) + Acid-Lime (#DDF900) festival amphitheater stage:
 * - Raised teak & steel performance deck with front steps, LED strip & stage monitors
 * - Industrial steel lattice lighting truss overhead with 6 glowing multi-color PAR lamps
 * - Giant 4-color PopTown animated-look LED equalizer backdrop + flanking PA speaker towers
 * - Center mic stand + DJ/synth console deck!
 */
export function buildOpenMicStage() {
  const c = new Canvas(288, 192)

  // Ground cast shadow
  c.roundRect(14, 146, 264, 38, 10, P.shadowMed)

  // Raised teak & carbon performance deck
  c.rect(12, 116, 264, 52, P.woodMid)
  for (let y = 116; y < 160; y += 6) {
    c.rect(12, y, 264, 1, P.woodHi)
    c.rect(12, y + 5, 264, 1, P.woodShade)
  }
  // Stage front carbon apron + glowing Acid-Lime LED edge + PopTown pixel pips
  c.rect(12, 156, 264, 16, P.ink)
  c.rect(12, 158, 264, 4, P.lime)
  c.rect(12, 158, 264, 1, P.limeSpec)
  for (let px = 22; px < 104; px += 12) c.rect(px, 164, 6, 3, px % 24 === 22 ? P.lilac : P.cyan)
  for (let px = 186; px < 268; px += 12) c.rect(px, 164, 6, 3, px % 24 === 18 ? P.lilac : P.cyan)
  c.rect(12, 169, 264, 3, P.inkDeep)

  // Soft warm stage spotlight pools cast onto teak performance deck!
  c.ellipse(94, 134, 28, 12, alpha(P.cyanHi, 48))
  c.ellipse(144, 136, 32, 14, alpha(P.limeHi, 58))
  c.ellipse(196, 134, 28, 12, alpha(P.lilacHi, 48))

  // Center front access steps
  for (let s = 0; s < 3; s += 1) {
    c.rect(114, 160 + s * 6, 60, 4, P.slateHi)
    c.rect(114, 164 + s * 6, 60, 2, P.inkDeep)
  }

  // --- INDUSTRIAL STEEL LATTICE LIGHTING TRUSS ---
  // Left & Right vertical steel truss towers
  for (const tx of [18, 256]) {
    c.rect(tx, 16, 14, 114, P.ink)
    c.rect(tx + 2, 18, 2, 110, P.slateHi)
    c.rect(tx + 10, 18, 2, 110, P.slateHi)
    for (let y = 20; y < 126; y += 12) {
      c.line(tx + 3, y, tx + 10, y + 10, P.slateMid, 1)
      c.line(tx + 10, y, tx + 3, y + 10, P.slateMid, 1)
    }
  }
  // Horizontal overhead truss bridge
  c.rect(14, 12, 260, 16, P.ink)
  c.rect(16, 14, 256, 2, P.slateSpec)
  c.rect(16, 25, 256, 2, P.slateHi)
  for (let x = 22; x < 264; x += 14) {
    c.line(x, 16, x + 12, 24, P.slateMid, 1)
    c.line(x + 12, 16, x, 24, P.slateMid, 1)
  }
  // 6 Glowing Festival Stage PAR Spotlights mounted under truss!
  const parCols = [P.lime, P.lilac, P.cyan, P.warmHi, P.lilac, P.lime]
  for (let i = 0; i < 6; i += 1) {
    const px = 46 + i * 39
    c.rect(px - 4, 26, 9, 8, P.inkDeep)
    c.rect(px - 3, 31, 7, 4, parCols[i])
    c.rect(px - 2, 32, 5, 2, P.white)
    // Soft downward light halo
    c.ellipse(px, 38, 7, 4, alpha(parCols[i], 90))
  }

  // --- GIANT 4-COLOR POPTOWN LED EQUALIZER BACKDROP ---
  c.rect(40, 34, 208, 84, P.inkDeep)
  c.stroke(40, 34, 208, 84, P.lime)
  c.stroke(42, 36, 204, 80, P.slateMid)
  // Subtle LED matrix grid
  for (let y = 40; y < 114; y += 4) {
    c.rect(44, y, 200, 1, P.slateDeep)
  }
  // Top header ticker strip on LED wall (bold crisp scale-2 W03 LIVE)
  c.rect(46, 38, 196, 14, P.indigoDeep)
  c.rect(54, 42, 6, 6, P.coral) // live rec dot!
  c.rect(55, 43, 3, 3, P.white)
  c.text('LIVE STAGE', 104, 40, P.limeHi, 2, P.inkDeep)

  // 12 Crisp segmented pixel equalizer bars in PopTown palette!
  const barCols = [
    P.lime,
    P.limePcb,
    P.lilac,
    P.lilacHi,
    P.cyan,
    P.indigoHi,
    P.lime,
    P.lilac,
    P.cyan,
    P.indigoHi,
    P.limePcb,
    P.lilac,
  ]
  const barLevels = [6, 10, 8, 12, 9, 13, 11, 8, 12, 7, 10, 6]
  for (let i = 0; i < barCols.length; i += 1) {
    const bx = 50 + i * 16
    for (let seg = 0; seg < barLevels[i]; seg += 1) {
      const sy = 109 - seg * 4
      const isPeak = seg === barLevels[i] - 1
      c.rect(bx, sy, 12, 3, isPeak ? P.white : barCols[i])
      if (!isPeak) c.rect(bx, sy, 12, 1, mix(barCols[i], P.white, 0.35))
    }
  }

  // --- FLANKING DUAL-WOOFER PA SPEAKER TOWERS ---
  for (const sx of [20, 240]) {
    c.rect(sx, 78, 28, 60, P.slateDeep)
    c.stroke(sx, 78, 28, 60, P.ink)
    c.rect(sx + 2, 80, 24, 2, P.slateHi)
    // Upper tweeter & lower subwoofer
    c.ellipse(sx + 14, 94, 8, 8, P.inkDeep)
    c.ellipse(sx + 14, 94, 5, 5, P.slateMid)
    c.ellipse(sx + 14, 94, 2.5, 2.5, P.lime)
    c.ellipse(sx + 14, 118, 10, 10, P.inkDeep)
    c.ellipse(sx + 14, 118, 7, 7, P.slateMid)
    c.ellipse(sx + 14, 118, 3.5, 3.5, P.limeHi)
  }

  // --- DJ / SYNTH CONSOLE DECK (left-center) & OPEN MIC STAND (center) ---
  c.rect(72, 118, 44, 24, P.ink)
  c.rect(74, 120, 40, 6, P.slateHi)
  c.rect(76, 121, 14, 4, P.cyanHi) // glowing synth screen
  c.rect(94, 121, 5, 4, P.lime) // pads
  c.rect(101, 121, 5, 4, P.lilac)
  c.rect(108, 121, 4, 4, P.coral)
  c.rect(74, 128, 40, 12, P.indigo)
  c.text('DJ', 87, 129, P.limeHi, 2, P.inkDeep)

  // Center Mic Stand
  c.ellipse(144, 144, 7, 3, P.inkDeep)
  c.rect(143, 114, 2, 30, P.creamHi)
  c.ellipse(144, 112, 3.5, 4, P.slateHi)
  c.ellipse(144, 111, 2, 2, P.limeSpec)

  // Right-side Guitar Amp & Glowing W03 Live Totem (balances DJ deck!)
  c.rect(188, 120, 26, 20, P.inkDeep)
  c.stroke(188, 120, 26, 20, P.slateHi)
  c.rect(191, 123, 20, 4, P.slateMid)
  c.rect(193, 124, 3, 2, P.lime)
  c.rect(198, 124, 3, 2, P.coral)
  c.rect(191, 129, 20, 9, P.bronzeDeep)
  c.rect(193, 131, 16, 5, P.bronze)
  // Cute electric guitar leaning on stand
  c.rect(220, 114, 2, 18, P.woodHi)
  c.ellipse(221, 134, 5, 7, P.lilac)
  c.ellipse(221, 135, 3, 4, P.lilacHi)
  c.rect(220, 132, 2, 4, P.white)

  // Floor stage wedge monitors
  for (const mx of [96, 174]) {
    c.poly(
      [
        [mx, 148],
        [mx + 18, 148],
        [mx + 22, 155],
        [mx - 4, 155],
      ],
      P.slateDeep,
    )
    c.rect(mx + 2, 149, 14, 3, P.slateHi)
  }

  c.outline(P.inkDeep, P.inkSoft, 225)
  return c
}

/**
 * 5. Twenty Open-Air Digital Town Maker Courtyard Festival Canopy Tents (160x144 each)
 * Sunlit PopTown Street Booth & Market Pavilion (160x144):
 * - Four sunny coastal canopy themes (Chartreuse Lime, Apricot Gold, Sky Mint, Sakura Lilac)
 *   interleaved across the 20-booth Maker Courtyard so no two neighbors share a roof color!
 * - Airy open sides with slender tent poles & warm fairy bulbs
 * - Warm golden-wood demo table & 20 unmistakable bespoke maker hardware/product scenes!
 */
export function buildDemoBooth(variant) {
  const CANOPY_THEMES = {
    lime: {
      main: P.lime,
      hi: P.limeHi,
      rib: P.limeShade,
      skirt: P.limePcb,
      edge: P.limeSpec,
    },
    amber: {
      main: P.amber,
      hi: P.amberHi,
      rib: P.amberDeep,
      skirt: P.gold,
      edge: P.warmSpec,
    },
    cyan: {
      main: mix(P.cyan, P.mint, 0.42),
      hi: P.cyanHi,
      rib: P.teal,
      skirt: P.cyanShade,
      edge: P.cyanSpec,
    },
    lilac: {
      main: P.lilac,
      hi: P.lilacHi,
      rib: P.lilacShade,
      skirt: P.sakuraShade,
      edge: P.lilacSpec,
    },
  }
  const specs = {
    // Col 5 (East, #1..#6): Lime, Amber, Cyan, Lilac, Cyan, Lilac
    a: { num: '1', label: 'ROBOT', canopy: 'lime', acc: P.coral, accHi: P.amberHi },
    b: { num: '2', label: '3D LAB', canopy: 'amber', acc: P.coral, accHi: P.warmSpec },
    c: { num: '3', label: 'DRONE', canopy: 'cyan', acc: P.cyan, accHi: P.cyanHi },
    d: { num: '4', label: 'ROVER', canopy: 'lilac', acc: P.lime, accHi: P.limeSpec },
    e: { num: '5', label: 'AI RIG', canopy: 'cyan', acc: P.mint, accHi: P.mintHi },
    f: { num: '6', label: 'CRAFT', canopy: 'lilac', acc: P.sakura, accHi: P.sakuraHi },
    // Col 4 (Inner-East, #7..#10): Cyan, Amber, Lime, Amber
    g: { num: '7', label: 'VISION', canopy: 'cyan', acc: P.indigoHi, accHi: P.cyanHi },
    h: { num: '8', label: 'AUDIO', canopy: 'amber', acc: P.coral, accHi: P.warmHi },
    i: { num: '9', label: 'AGENT', canopy: 'lime', acc: P.cyan, accHi: P.limeHi },
    j: { num: '10', label: 'OPEN', canopy: 'amber', acc: P.amber, accHi: P.limeSpec },
    // Col 2 (Inner-West, #11..#14): Amber, Lime, Amber, Cyan
    k: { num: '11', label: 'ARCADE', canopy: 'amber', acc: P.indigoHi, accHi: P.amberHi },
    l: { num: '12', label: 'BIO AI', canopy: 'lime', acc: P.mint, accHi: P.grassHi },
    m: { num: '13', label: 'BREW', canopy: 'amber', acc: P.brickMid, accHi: P.warmSpec },
    n: { num: '14', label: 'MESH', canopy: 'cyan', acc: P.teal, accHi: P.cyanHi },
    // Col 1 (West, #15..#20): Lime, Cyan, Amber, Lilac, Lime, Lilac
    o: { num: '15', label: 'GAME', canopy: 'lime', acc: P.coral, accHi: P.limeHi },
    p: { num: '16', label: 'CHIP', canopy: 'cyan', acc: P.indigoHi, accHi: P.mintHi },
    q: { num: '17', label: 'CARGO', canopy: 'amber', acc: P.coral, accHi: P.amberHi },
    r: { num: '18', label: 'STUDIO', canopy: 'lilac', acc: P.sakura, accHi: P.coralHi },
    s: { num: '19', label: 'WEAR', canopy: 'lime', acc: P.cyan, accHi: P.mintHi },
    t: { num: '20', label: 'MUSIC', canopy: 'lilac', acc: P.amber, accHi: P.sakuraHi },
    // Col 3 (Center Promenade, #21..#24): Lilac, Cyan, Lilac, Lime
    u: { num: '21', label: 'MAPS', canopy: 'lilac', acc: P.cyan, accHi: P.lilacHi },
    v: { num: '22', label: 'CARE', canopy: 'cyan', acc: P.coral, accHi: P.mintHi },
    w: { num: '23', label: 'PET AI', canopy: 'lilac', acc: P.lime, accHi: P.sakuraHi },
    x: { num: '24', label: 'LAB', canopy: 'lime', acc: P.amber, accHi: P.limeSpec },
  }
  const s = specs[variant] || specs.a
  const canopy = CANOPY_THEMES[s.canopy] || CANOPY_THEMES.lime
  const c = new Canvas(160, 144)

  // Soft sunlit ground shadow beneath open canopy & table
  c.roundRect(14, 108, 134, 24, 10, P.shadowSoft)
  c.roundRect(24, 114, 114, 14, 6, P.shadowMed)

  // Back slender canopy support poles (gives true open-air 3D depth!)
  for (const px of [24, 134]) {
    c.rect(px, 50, 3, 62, P.inkDeep)
    c.rect(px + 1, 50, 1, 61, P.woodHi)
  }

  // Cute potted leafy plants framing the open tent legs (town.png park vibe!)
  for (const px of [12, 136]) {
    c.rect(px, 112, 12, 10, P.brickMid)
    c.stroke(px, 112, 12, 10, P.inkDeep)
    drawFoliage(
      c,
      [[px + 6, 108, 8, 6]],
      [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
      px + 9,
    )
  }

  // --- WARM GOLDEN-WOOD MAKER DEMONSTRATION TABLE (x = 24..136, y = 84..122) ---
  // Table legs
  for (const lx of [28, 128]) {
    c.rect(lx, 96, 5, 26, P.woodDeep)
    c.stroke(lx, 96, 5, 26, P.inkDeep)
  }
  // Crisp cream cloth banner draped on front of maker table with bold label
  c.rect(32, 96, 96, 20, P.cream)
  c.stroke(32, 96, 96, 20, P.inkDeep)
  c.rect(34, 98, 92, 4, s.acc)
  c.rect(34, 112, 92, 2, P.creamShade)
  const labelW = s.label.length * 8 - 2
  c.text(s.label, Math.round(80 - labelW / 2), 103, P.inkDeep, 2)
  // Thick warm sunlit tabletop plank
  c.rect(22, 86, 116, 11, P.woodHi)
  c.rect(22, 86, 116, 3, P.woodSpec)
  c.rect(22, 94, 116, 3, P.woodMid)
  c.stroke(22, 86, 116, 11, P.inkDeep)

  // --- BIG, UNMISTAKABLE MAKER HARDWARE PROPS ON THE TABLE (straight out of town.png!) ---
  if (variant === 'a') {
    // Bright Orange Articulated Robotic Arm + Open Silver Laptop!
    c.rect(38, 80, 22, 7, P.inkDeep)
    c.rect(40, 81, 18, 5, P.slateMid)
    // Lower arm segment (vivid orange!)
    c.line(49, 80, 62, 62, P.inkDeep, 8)
    c.line(49, 80, 62, 62, P.coral, 5)
    c.line(49, 79, 61, 62, P.amberHi, 2)
    // Joint + upper forearm + claw
    c.ellipse(62, 62, 5, 5, P.inkDeep)
    c.ellipse(62, 62, 3, 3, P.creamHi)
    c.line(62, 62, 80, 68, P.inkDeep, 7)
    c.line(62, 62, 80, 68, P.coral, 4)
    c.rect(79, 64, 5, 8, P.inkDeep)
    c.rect(80, 65, 3, 6, P.limeHi)
    // Open Laptop on right
    c.rect(96, 72, 22, 14, P.inkDeep)
    c.rect(98, 74, 18, 10, P.cyanHi)
    c.rect(100, 76, 10, 2, P.white)
    c.rect(92, 84, 28, 4, P.creamHi)
    c.stroke(92, 84, 28, 4, P.inkDeep)
  } else if (variant === 'b') {
    // Crisp Desktop 3D Printer Frame printing a glowing orange model (like town.png!)
    c.rect(36, 56, 38, 32, P.inkDeep)
    c.rect(39, 59, 32, 26, P.creamMid)
    c.rect(41, 61, 28, 22, P.slateDeep)
    // Gantry rail & nozzle
    c.rect(41, 66, 28, 3, P.creamHi)
    c.rect(52, 65, 6, 8, P.coral)
    // Glowing orange 3D printed sculpture on heated bed
    c.rect(44, 80, 22, 3, P.amberHi)
    c.roundRect(50, 73, 10, 7, 2, P.coralHi)
    c.rect(52, 74, 6, 3, P.warmSpec)
    // Colorful filament spools & tablet beside printer
    for (const [fx, col] of [
      [84, P.lime],
      [96, P.sakura],
      [108, P.cyan],
    ]) {
      c.ellipse(fx, 81, 5, 5, P.inkDeep)
      c.ellipse(fx, 81, 3.5, 3.5, col)
      c.set(fx, 81, P.inkDeep)
    }
    c.rect(116, 74, 12, 13, P.inkDeep)
    c.rect(118, 76, 8, 9, P.limeHi)
  } else if (variant === 'c') {
    // Sleek White & Lime Quadcopter Drone hovering over display pedestal (like town.png!)
    c.rect(74, 74, 12, 13, P.creamShade)
    c.stroke(74, 74, 12, 13, P.inkDeep)
    // Drone cross arms & central body
    c.line(48, 66, 112, 66, P.inkDeep, 5)
    c.line(48, 66, 112, 66, P.creamHi, 3)
    c.roundRect(66, 61, 28, 12, 4, P.creamHi)
    c.stroke(66, 61, 28, 12, P.inkDeep)
    c.rect(72, 64, 16, 5, P.cyan)
    c.rect(75, 65, 10, 2, P.white)
    // 4 spinning rotor discs
    for (const rx of [46, 60, 100, 114]) {
      c.ellipse(rx, 61, 9, 3, P.inkDeep)
      c.ellipse(rx, 61, 7, 2, P.limeHi)
    }
    // Controller & coffee mug on table
    c.roundRect(36, 78, 18, 9, 3, P.inkDeep)
    c.rect(39, 80, 12, 5, P.lime)
    c.rect(114, 77, 8, 10, P.creamHi)
    c.stroke(114, 77, 8, 10, P.inkDeep)
  } else if (variant === 'd') {
    // Cute Wheeled AI Rover Bot with camera mast & glowing screen (like town.png bottom-right!)
    // Chunky black rubber wheels
    for (const wx of [54, 72, 92]) {
      c.ellipse(wx, 84, 6, 6, P.inkDeep)
      c.ellipse(wx, 84, 3, 3, P.creamShade)
    }
    // Cream rover chassis + lime stripe
    c.roundRect(48, 69, 52, 14, 4, P.cream)
    c.stroke(48, 69, 52, 14, P.inkDeep)
    c.rect(52, 73, 44, 4, P.lime)
    // Cute twin-eye stereo camera head on mast
    c.rect(71, 58, 4, 12, P.inkDeep)
    c.roundRect(62, 52, 22, 11, 3, P.creamHi)
    c.stroke(62, 52, 22, 11, P.inkDeep)
    c.rect(66, 55, 5, 5, P.cyan)
    c.rect(75, 55, 5, 5, P.cyan)
    c.set(67, 56, P.white)
    c.set(76, 56, P.white)
    // Telemetry screen on right
    c.rect(108, 72, 18, 15, P.inkDeep)
    c.rect(110, 74, 14, 11, P.limeHi)
  } else if (variant === 'e') {
    // Glowing Mini Edge-AI Cluster Stack + Hologram Display
    c.rect(38, 62, 28, 25, P.creamMid)
    c.stroke(38, 62, 28, 25, P.inkDeep)
    for (let r = 0; r < 3; r += 1) {
      c.rect(41, 65 + r * 7, 22, 5, P.slateDeep)
      c.rect(43, 66 + r * 7, 5, 3, r % 2 === 0 ? P.lime : P.mintHi)
      c.rect(50, 66 + r * 7, 10, 3, P.cyan)
    }
    // Floating translucent cyan hologram monitor
    c.rect(76, 60, 44, 24, P.inkDeep)
    c.rect(78, 62, 40, 20, P.tealDeep)
    c.line(84, 76, 96, 66, P.mintHi, 2)
    c.line(96, 66, 112, 74, P.limeHi, 2)
    c.ellipse(96, 66, 4, 4, P.white)
    c.rect(94, 84, 8, 3, P.inkDeep)
  } else if (variant === 'f') {
    // Creator Hardware Synth, Colorful Zine Stack & Espresso!
    c.rect(36, 75, 40, 12, P.inkDeep)
    c.rect(38, 77, 36, 8, P.creamHi)
    for (let k = 0; k < 6; k += 1) {
      c.rect(40 + k * 6, 78, 4, 6, k % 2 === 0 ? P.sakura : P.lime)
    }
    // Colorful indie zines upright on stand
    const zCols = [P.lime, P.sakura, P.cyan, P.amberHi]
    for (let z = 0; z < 4; z += 1) {
      c.rect(84 + z * 11, 69, 9, 18, zCols[z])
      c.stroke(84 + z * 11, 69, 9, 18, P.inkDeep)
      c.rect(86 + z * 11, 72, 5, 3, P.inkDeep)
    }
  } else if (variant === 'g') {
    // Spatial Vision XR Headset on stand + Stereo Depth Camera!
    c.rect(48, 76, 10, 11, P.creamShade)
    c.stroke(48, 76, 10, 11, P.inkDeep)
    c.roundRect(35, 62, 36, 17, 5, P.creamHi)
    c.stroke(35, 62, 36, 17, P.inkDeep)
    c.roundRect(39, 65, 28, 10, 3, P.inkDeep)
    c.rect(42, 67, 10, 6, P.cyanHi)
    c.rect(54, 67, 10, 6, P.indigoHi)
    c.rect(44, 68, 4, 2, P.white)
    // Gimbal Camera on tripod on right
    c.rect(96, 72, 4, 15, P.inkDeep)
    c.roundRect(86, 60, 24, 15, 4, P.slateMid)
    c.stroke(86, 60, 24, 15, P.inkDeep)
    c.ellipse(98, 67, 5, 5, P.inkDeep)
    c.ellipse(98, 67, 3, 3, P.cyan)
    c.set(97, 66, P.white)
  } else if (variant === 'h') {
    // Broadcast Podcast Mic + Modular Audio Waveform Display!
    c.rect(44, 78, 16, 9, P.inkDeep)
    c.rect(50, 64, 4, 16, P.creamHi)
    c.stroke(50, 64, 4, 16, P.inkDeep)
    c.roundRect(45, 55, 14, 14, 5, P.coral)
    c.stroke(45, 55, 14, 14, P.inkDeep)
    c.rect(48, 58, 8, 2, P.warmSpec)
    c.rect(48, 62, 8, 2, P.warmSpec)
    // Live audio spectrum screen on right
    c.rect(74, 60, 48, 26, P.inkDeep)
    c.rect(76, 62, 44, 22, P.slateDeep)
    const bars = [6, 12, 17, 10, 18, 14, 8]
    for (let i = 0; i < bars.length; i += 1) {
      c.rect(80 + i * 5, 82 - bars[i], 3, bars[i], i % 2 === 0 ? P.lime : P.coralHi)
    }
  } else if (variant === 'i') {
    // Multi-Agent Orchestration Graph Monitor + Cute Desk Mini-Bot!
    c.rect(36, 58, 48, 28, P.inkDeep)
    c.rect(38, 60, 44, 24, P.indigoDeep)
    c.line(46, 67, 60, 76, P.cyanHi, 2)
    c.line(60, 76, 74, 66, P.limeHi, 2)
    c.line(46, 67, 74, 66, P.sakuraHi, 1)
    c.rect(43, 64, 6, 6, P.cyan)
    c.rect(57, 73, 6, 6, P.lime)
    c.rect(71, 63, 6, 6, P.sakura)
    // Tiny smiling desktop companion bot on right
    c.roundRect(96, 65, 22, 18, 4, P.creamHi)
    c.stroke(96, 65, 22, 18, P.inkDeep)
    c.rect(100, 69, 14, 9, P.inkDeep)
    c.rect(103, 72, 2, 2, P.limeHi)
    c.rect(109, 72, 2, 2, P.limeHi)
    c.rect(105, 75, 4, 1, P.lime)
    c.rect(106, 59, 2, 6, P.inkDeep)
    c.ellipse(107, 58, 3, 3, P.lime)
  } else if (variant === 'j') {
    // Open-Source Hardware Dev Board + Glowing Circuit Blueprint + Toolbox!
    c.rect(36, 68, 40, 19, P.limeDeep)
    c.stroke(36, 68, 40, 19, P.inkDeep)
    c.rect(40, 72, 12, 10, P.inkDeep)
    c.rect(42, 74, 8, 6, P.amberHi)
    c.line(52, 76, 70, 76, P.limeHi, 2)
    c.line(58, 76, 66, 82, P.lime, 1)
    c.rect(66, 72, 6, 6, P.cyanHi)
    // Open maker manual & glowing warm desk lamp on right
    c.rect(86, 74, 24, 13, P.creamHi)
    c.stroke(86, 74, 24, 13, P.inkDeep)
    c.rect(97, 74, 2, 13, P.inkDeep)
    c.rect(89, 78, 6, 2, P.coral)
    c.rect(101, 78, 6, 2, P.indigo)
    c.rect(116, 72, 10, 15, P.amber)
    c.stroke(116, 72, 10, 15, P.inkDeep)
    c.rect(118, 75, 6, 4, P.warmSpec)
  } else if (variant === 'k') {
    // Tabletop Retro Pixel Arcade Cabinet + Glowing Joystick!
    c.roundRect(40, 54, 34, 33, 3, P.indigo)
    c.stroke(40, 54, 34, 33, P.inkDeep)
    c.rect(44, 57, 26, 5, P.lilacHi)
    c.rect(45, 64, 24, 14, P.inkDeep)
    c.rect(47, 66, 20, 10, P.cyanHi)
    c.rect(50, 69, 4, 4, P.lime)
    c.rect(59, 68, 5, 5, P.coral)
    c.rect(44, 80, 26, 5, P.creamHi)
    c.rect(48, 79, 2, 4, P.coral)
    c.rect(60, 81, 3, 2, P.lime)
    c.rect(65, 81, 3, 2, P.sakura)
    // Gamepad & CRT mini display on right
    c.roundRect(86, 66, 34, 20, 4, P.creamMid)
    c.stroke(86, 66, 34, 20, P.inkDeep)
    c.rect(90, 70, 22, 12, P.inkDeep)
    c.rect(92, 72, 18, 8, P.limeHi)
  } else if (variant === 'l') {
    // Smart AI Plant Terrarium Dome + Soil Sensor Readout!
    c.roundRect(40, 58, 34, 29, 8, P.glassHi)
    c.stroke(40, 58, 34, 29, P.inkDeep)
    c.rect(42, 79, 30, 6, P.woodMid)
    c.rect(55, 67, 4, 12, P.grassDeep)
    c.ellipse(51, 69, 6, 4, P.grassLit)
    c.ellipse(63, 68, 6, 4, P.grassHi)
    c.ellipse(57, 63, 5, 4, P.lime)
    // Sensor tablet & mist bottle on right
    c.rect(86, 66, 26, 20, P.inkDeep)
    c.rect(88, 68, 22, 16, P.tealDeep)
    c.rect(91, 72, 14, 3, P.mintHi)
    c.rect(91, 77, 10, 3, P.limeHi)
    c.rect(116, 70, 10, 17, P.mint)
    c.stroke(116, 70, 10, 17, P.inkDeep)
  } else if (variant === 'm') {
    // Precision Robotic Pour-Over Espresso Machine & Cups!
    c.roundRect(40, 57, 36, 30, 3, P.creamMid)
    c.stroke(40, 57, 36, 30, P.inkDeep)
    c.rect(43, 60, 30, 8, P.brickMid)
    c.rect(47, 62, 6, 4, P.warmSpec)
    c.rect(56, 68, 4, 9, P.inkDeep)
    c.rect(51, 77, 14, 9, P.creamHi)
    c.stroke(51, 77, 14, 9, P.inkDeep)
    // Tasting cups & roasted bean bags on right
    for (const [cx, col] of [
      [88, P.amber],
      [102, P.coral],
      [116, P.lime],
    ]) {
      c.rect(cx, 73, 10, 14, col)
      c.stroke(cx, 73, 10, 14, P.inkDeep)
      c.rect(cx + 2, 76, 6, 4, P.creamHi)
    }
  } else if (variant === 'n') {
    // Portable Satellite / LoRa Mesh Dish + Spectrum Laptop!
    c.rect(52, 74, 6, 13, P.inkDeep)
    c.ellipse(55, 66, 16, 12, P.inkDeep)
    c.ellipse(55, 66, 14, 10, P.creamHi)
    c.ellipse(55, 66, 9, 6, P.cyanHi)
    c.ellipse(55, 66, 3, 3, P.teal)
    // Mesh node beacon & rugged laptop
    c.rect(82, 68, 36, 18, P.inkDeep)
    c.rect(84, 70, 32, 14, P.cyanDark)
    c.line(88, 79, 98, 73, P.cyanHi, 2)
    c.line(98, 73, 110, 77, P.limeHi, 2)
    c.ellipse(98, 73, 3, 3, P.white)
    c.rect(121, 64, 3, 23, P.inkDeep)
    c.ellipse(122, 62, 3, 3, P.lime)
  } else if (variant === 'o') {
    // Pocket Indie Game Handhelds + Pixel Cartridge Display!
    c.roundRect(38, 66, 44, 21, 5, P.amberHi)
    c.stroke(38, 66, 44, 21, P.inkDeep)
    c.rect(49, 69, 22, 14, P.inkDeep)
    c.rect(51, 71, 18, 10, P.limeHi)
    c.rect(42, 74, 5, 2, P.inkDeep)
    c.rect(44, 72, 2, 6, P.inkDeep)
    c.ellipse(76, 74, 2, 2, P.coral)
    c.ellipse(74, 78, 2, 2, P.indigo)
    // Cartridge rack on right
    const carts = [P.coral, P.cyan, P.lime, P.lilac]
    for (let i = 0; i < 4; i += 1) {
      c.rect(88 + i * 10, 71, 8, 16, carts[i])
      c.stroke(88 + i * 10, 71, 8, 16, P.inkDeep)
      c.rect(90 + i * 10, 74, 4, 6, P.creamHi)
    }
  } else if (variant === 'p') {
    // Silicon AI Wafer Disc + Oscilloscope Bench!
    c.ellipse(54, 72, 15, 15, P.inkDeep)
    c.ellipse(54, 72, 13, 13, P.cyanHi)
    c.ellipse(54, 72, 9, 9, P.indigoHi)
    for (let gx = 45; gx <= 63; gx += 4) c.rect(gx, 63, 1, 18, P.cyanSpec)
    for (let gy = 63; gy <= 81; gy += 4) c.rect(45, gy, 18, 1, P.cyanSpec)
    // Bench oscilloscope
    c.rect(78, 61, 44, 26, P.creamMid)
    c.stroke(78, 61, 44, 26, P.inkDeep)
    c.rect(82, 65, 26, 18, P.inkDeep)
    c.line(84, 74, 90, 68, P.limeHi, 2)
    c.line(90, 68, 98, 79, P.limeHi, 2)
    c.line(98, 79, 106, 71, P.limeHi, 2)
    c.ellipse(115, 69, 3, 3, P.coral)
    c.ellipse(115, 78, 3, 3, P.cyan)
  } else if (variant === 'q') {
    // Autonomous 6-Wheel Campus Delivery Bot + Flag!
    for (const wx of [48, 64, 80]) {
      c.ellipse(wx, 84, 5, 5, P.inkDeep)
      c.ellipse(wx, 84, 2.5, 2.5, P.creamHi)
    }
    c.roundRect(42, 64, 46, 19, 4, P.creamHi)
    c.stroke(42, 64, 46, 19, P.inkDeep)
    c.rect(45, 67, 40, 5, P.lime)
    c.rect(52, 74, 24, 5, P.cyan)
    // Tall orange safety pennant flag
    c.rect(82, 52, 2, 13, P.inkDeep)
    c.poly(
      [
        [84, 52],
        [96, 56],
        [84, 60],
      ],
      P.coral,
    )
    // Charging dock pad on right
    c.rect(100, 74, 22, 13, P.slateMid)
    c.stroke(100, 74, 22, 13, P.inkDeep)
    c.rect(105, 78, 12, 5, P.limeHi)
  } else if (variant === 'r') {
    // Creative AI Art Easel + Color Palette & Stylus Tablet!
    c.line(54, 54, 42, 87, P.woodDeep, 3)
    c.line(54, 54, 66, 87, P.woodDeep, 3)
    c.rect(41, 56, 28, 22, P.creamHi)
    c.stroke(41, 56, 28, 22, P.inkDeep)
    c.rect(44, 59, 22, 10, P.cyanHi)
    c.ellipse(50, 64, 4, 4, P.amberHi)
    c.rect(44, 69, 22, 6, P.sakura)
    // Drawing pen display on right
    c.rect(82, 67, 38, 20, P.inkDeep)
    c.rect(85, 70, 32, 14, P.lilacHi)
    c.line(90, 80, 102, 72, P.indigo, 2)
    c.line(102, 72, 112, 78, P.coral, 2)
  } else if (variant === 's') {
    // Smart AI Glasses + Smartwatch Pedestal Stand!
    c.rect(40, 76, 40, 11, P.creamMid)
    c.stroke(40, 76, 40, 11, P.inkDeep)
    // Sleek AR glasses frame
    c.roundRect(42, 63, 15, 11, 3, P.inkDeep)
    c.roundRect(63, 63, 15, 11, 3, P.inkDeep)
    c.rect(57, 67, 6, 3, P.inkDeep)
    c.rect(45, 66, 9, 5, P.cyanHi)
    c.rect(66, 66, 9, 5, P.limeHi)
    // Glowing wearable watch on right stand
    c.rect(96, 66, 18, 21, P.creamMid)
    c.stroke(96, 66, 18, 21, P.inkDeep)
    c.roundRect(99, 69, 12, 14, 3, P.inkDeep)
    c.rect(101, 71, 8, 10, P.mintHi)
  } else if (variant === 't') {
    // Vinyl & AI Beatmaker Turntable + Mini Studio Monitors!
    c.rect(38, 69, 44, 18, P.woodMid)
    c.stroke(38, 69, 44, 18, P.inkDeep)
    c.ellipse(56, 78, 11, 7, P.inkDeep)
    c.ellipse(56, 78, 4, 3, P.sakura)
    c.line(74, 71, 66, 78, P.creamHi, 2)
    // Twin studio monitor speakers on right
    for (const sx of [90, 110]) {
      c.rect(sx, 63, 16, 24, P.slateDeep)
      c.stroke(sx, 63, 16, 24, P.inkDeep)
      c.ellipse(sx + 8, 70, 3, 3, P.amberHi)
      c.ellipse(sx + 8, 80, 5, 5, P.lilacHi)
    }
  } else if (variant === 'u') {
    // Interactive Pixel Map Table + Glowing Compass Pin!
    c.rect(36, 62, 52, 25, P.creamHi)
    c.stroke(36, 62, 52, 25, P.inkDeep)
    c.rect(39, 65, 46, 19, P.grassLit)
    c.rect(48, 65, 10, 19, P.cyanHi)
    c.line(39, 75, 85, 75, P.amberHi, 2)
    c.ellipse(68, 71, 4, 4, P.coral)
    c.set(68, 71, P.white)
    // Brass compass & notebook on right
    c.ellipse(108, 76, 11, 11, P.inkDeep)
    c.ellipse(108, 76, 9, 9, P.goldHi)
    c.ellipse(108, 76, 6, 6, P.creamHi)
    c.line(108, 71, 108, 81, P.coral, 2)
  } else if (variant === 'v') {
    // Smart Care Biometric Monitor + Warm Wellness Pod!
    c.rect(38, 60, 44, 27, P.creamHi)
    c.stroke(38, 60, 44, 27, P.inkDeep)
    c.rect(42, 64, 36, 16, P.tealDeep)
    c.line(45, 74, 53, 74, P.mintHi, 2)
    c.line(53, 74, 58, 67, P.coralHi, 2)
    c.line(58, 67, 63, 77, P.coralHi, 2)
    c.line(63, 77, 74, 74, P.mintHi, 2)
    // Friendly wellness pod & heart badge
    c.roundRect(92, 66, 30, 21, 5, P.creamHi)
    c.stroke(92, 66, 30, 21, P.inkDeep)
    c.rect(104, 71, 6, 11, P.coral)
    c.rect(101, 74, 12, 5, P.coral)
  } else if (variant === 'w') {
    // Pocket Digital Pet / Opengotchi Egg Console + Charging Cradle!
    c.ellipse(58, 71, 16, 17, P.inkDeep)
    c.ellipse(58, 71, 14, 15, P.lilacHi)
    c.rect(48, 63, 20, 14, P.inkDeep)
    c.rect(50, 65, 16, 10, P.limeHi)
    // Tiny smiling pixel pet inside screen
    c.rect(55, 68, 6, 5, P.inkDeep)
    c.rect(56, 69, 1, 1, P.white)
    c.rect(59, 69, 1, 1, P.white)
    c.ellipse(53, 81, 2, 2, P.amber)
    c.ellipse(58, 82, 2, 2, P.coral)
    c.ellipse(63, 81, 2, 2, P.cyan)
    // Companion sensor puck on right
    c.roundRect(88, 68, 34, 19, 4, P.creamHi)
    c.stroke(88, 68, 34, 19, P.inkDeep)
    c.rect(92, 72, 26, 10, P.indigoDeep)
    c.rect(96, 75, 5, 4, P.limeHi)
    c.rect(108, 75, 5, 4, P.limeHi)
  } else {
    // Open Maker Lab Breadboard + Glowing Mini Globe!
    c.rect(36, 72, 42, 15, P.creamHi)
    c.stroke(36, 72, 42, 15, P.inkDeep)
    c.rect(40, 75, 34, 3, P.coral)
    c.rect(40, 81, 34, 3, P.cyan)
    c.line(48, 75, 58, 82, P.lime, 2)
    c.line(60, 75, 68, 82, P.amber, 2)
    // Mini illuminated desk globe on right
    c.rect(103, 79, 8, 8, P.woodDeep)
    c.ellipse(107, 68, 13, 13, P.inkDeep)
    c.ellipse(107, 68, 11, 11, P.cyanHi)
    c.ellipse(103, 66, 5, 4, P.grassLit)
    c.ellipse(111, 71, 4, 4, P.lime)
  }

  // Front slender canopy poles (drawn over table edges for crisp 3D depth)
  for (const px of [16, 140]) {
    c.rect(px, 46, 4, 78, P.inkDeep)
    c.rect(px + 1, 46, 2, 77, P.woodSpec)
  }

  // --- SUNLIT COLOR-THEMED PITCHED FESTIVAL CANOPY TENT ROOF (4 harmonious festival palettes!) ---
  // Outer thick espresso silhouette + pitched canopy slopes
  c.poly(
    [
      [26, 14],
      [134, 14],
      [152, 44],
      [8, 44],
    ],
    P.inkDeep,
  )
  // Bright sunny main slope
  c.poly(
    [
      [28, 16],
      [132, 16],
      [148, 42],
      [12, 42],
    ],
    canopy.main,
  )
  // Sunny top ridge highlight
  c.poly(
    [
      [28, 16],
      [132, 16],
      [136, 24],
      [24, 24],
    ],
    canopy.hi,
  )
  // Crisp structural canopy rib seams (like town.png pitched tents!)
  c.line(54, 16, 46, 42, canopy.rib, 2)
  c.line(80, 16, 80, 42, canopy.rib, 2)
  c.line(106, 16, 114, 42, canopy.rib, 2)
  // Front canopy valence skirt + warm hanging fairy bulbs
  c.rect(8, 42, 144, 10, canopy.skirt)
  c.rect(8, 42, 144, 2, canopy.edge)
  c.stroke(8, 42, 144, 10, P.inkDeep)
  for (let gx = 20; gx <= 140; gx += 20) {
    c.ellipse(gx, 52, 3, 3, P.warmSpec)
    c.set(gx, 52, P.white)
  }

  // Crisp sunlit cream signboard centered cleanly on top of canopy (`BOOTH 1..20`)
  c.rect(32, 6, 96, 17, P.inkDeep)
  c.rect(34, 8, 92, 13, P.creamHi)
  c.rect(34, 19, 92, 2, s.acc)
  const signText = `BOOTH ${s.num}`
  const signW = signText.length * 8 - 2
  c.text(signText, Math.round(80 - signW / 2), 10, P.inkDeep, 2)

  c.outline(P.inkDeep, P.ink, 210)
  return c
}
