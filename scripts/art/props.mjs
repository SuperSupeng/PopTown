import {
  Canvas,
  P,
  alpha,
  drawAwning,
  drawBrickWall,
  drawFoliage,
  drawPixelHeart,
  drawShingledRoof,
  hash2,
  hex,
  mix,
} from './canvas.mjs'

/**
 * Grand Sunlit Digital Town Welcome Garden Archway (224x128)
 * Warm cream-limestone & terracotta-brick entrance pillars draped in climbing lime ivy + warm lanterns!
 */
function buildWelcomeGate() {
  const c = new Canvas(224, 128)

  // Soft warm shadows beneath both stone gate towers
  c.ellipse(30, 120, 22, 6, P.shadowMed)
  c.ellipse(194, 120, 22, 6, P.shadowMed)

  // Twin Warm Cream-Limestone & Terracotta-Brick Gate Pillars (x = 16..44 and x = 180..208)
  for (const [idx, px] of [16, 180].entries()) {
    // Stepped sunlit limestone base plinth
    c.rect(px - 2, 108, 32, 12, P.creamShade)
    c.stroke(px - 2, 108, 32, 12, P.inkDeep)
    c.rect(px - 1, 106, 30, 10, P.creamMid)
    c.rect(px - 1, 106, 30, 3, P.creamHi)
    // Warm terracotta brick pillar core with carved cream limestone trim
    drawBrickWall(c, px + 2, 46, 24, 62, 11 + idx * 17, 3)
    c.stroke(px + 2, 46, 24, 62, P.inkDeep)
    const ribX = idx === 0 ? px + 3 : px + 20
    c.rect(ribX, 48, 5, 58, P.creamMid)
    c.rect(ribX, 48, 2, 58, P.creamHi)
    // Carved cream limestone cap & collar bands
    c.rect(px, 46, 28, 5, P.creamHi)
    c.stroke(px, 46, 28, 5, P.inkDeep)
    c.rect(px + 1, 96, 26, 4, P.creamMid)
    // Climbing sunlit lime-green garden vines & blossoms hugging outer pillars!
    drawFoliage(
      c,
      [
        [idx === 0 ? px + 3 : px + 25, 62, 7, 9],
        [idx === 0 ? px + 5 : px + 23, 76, 6, 8],
        [idx === 0 ? px - 4 : px + 32, 106, 9, 7],
      ],
      [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
      30 + idx * 29,
    )
    // Terracotta flower pot at foot of each tower with coral-pink blooms
    const potX = idx === 0 ? px - 10 : px + 28
    c.rect(potX, 110, 11, 9, P.brickMid)
    c.stroke(potX, 110, 11, 9, P.inkDeep)
    c.rect(potX + 3, 103, 3, 3, idx === 0 ? P.sakuraHi : P.warmSpec)
  }

  // Overhead Warm Espresso & Sunlit Cream Archway Marquee (x = 10..214, y = 12..49)
  c.rect(12, 48, 200, 4, P.shadowMed)
  // Upper warm terracotta roof ridge cap
  c.rect(10, 11, 204, 6, P.brickMid)
  c.rect(10, 11, 204, 2, P.creamHi)
  c.stroke(10, 11, 204, 6, P.inkDeep)
  // Main espresso-ink marquee sign board framed in bright Acid-Lime!
  c.rect(12, 16, 200, 32, P.inkDeep)
  c.rect(14, 18, 196, 28, P.ink)
  c.rect(12, 16, 200, 2, P.lime)
  c.rect(12, 46, 200, 2, P.lime)
  c.rect(14, 18, 196, 1, P.limeSpec)

  // Left & Right PopTown 4-Tile Color Mosaic Emblems
  const drawMosaic = (mx, my) => {
    c.rect(mx, my, 8, 8, P.lime)
    c.rect(mx + 9, my, 8, 8, P.sakura)
    c.rect(mx, my + 9, 8, 8, P.cyan)
    c.rect(mx + 9, my + 9, 8, 8, P.amberHi)
    c.rect(mx + 1, my + 1, 3, 2, P.limeSpec)
    c.rect(mx + 10, my + 1, 3, 2, P.sakuraSpec)
    c.rect(mx + 1, my + 10, 3, 2, P.cyanSpec)
  }
  drawMosaic(19, 23)
  drawMosaic(188, 23)

  // Crisp Acid-Lime POP badge + bold scale-2 POPTOWN wordmark
  c.roundRect(47, 24, 28, 16, 3, P.lime)
  c.rect(49, 24, 24, 2, P.limeSpec)
  c.text('HI', 53, 27, P.inkDeep, 2)
  c.text('POPTOWN', 85, 26, P.white, 2, P.inkDeep)
  c.rect(85, 39, 56, 2, P.lime)

  // Festive Warm Golden Paper Lanterns strung gracefully under the archway opening (x = 46..178)
  for (let x = 46; x <= 178; x += 1) {
    const u = (x - 46) / 132
    const sag = Math.round(Math.sin(u * Math.PI) * 7)
    c.set(x, 49 + sag, P.inkDeep)
  }
  const lanterns = [
    [64, P.warmHi, P.white],
    [88, P.sakuraHi, P.white],
    [112, P.amberHi, P.white],
    [136, P.limeHi, P.white],
    [160, P.warmHi, P.white],
  ]
  for (const [lx, col, hi] of lanterns) {
    const u = (lx - 46) / 132
    const ly = 50 + Math.round(Math.sin(u * Math.PI) * 7)
    c.ellipse(lx, ly + 4, 6, 6, alpha(col, 80))
    c.rect(lx - 3, ly + 1, 7, 7, P.inkDeep)
    c.rect(lx - 2, ly + 2, 5, 5, col)
    c.rect(lx - 1, ly + 3, 3, 3, hi)
  }

  c.outline(P.inkDeep, P.ink, 210)
  return c
}

/**
 * Sunlit Circular Piazza Stone Mosaic Ring beneath the Central Wishing Fountain (224x160, groundFlat)
 * Warm Pelican-Town radial travertine & terracotta fan pavers with coastal turquoise inlay + 4 cardinal compass tips.
 */
function buildFountainMosaic() {
  const c = new Canvas(224, 160)
  const cx = 112
  const cy = 80
  const rx = 92
  const ry = 56

  const rimDeep = hex('#8F6C4C')
  const rimMid = hex('#C2966B')
  const rimHi = hex('#F3DEC0')
  const fanLight = hex('#FAF0DB')
  const fanMid = hex('#EEDAB6')
  const fanWarm = hex('#DEC093')
  const grout = hex('#AF8E6B')
  const tealTile = hex('#5DAEB4')
  const tealHi = hex('#8DD0D2')

  for (let y = 0; y < 160; y += 1) {
    for (let x = 0; x < 224; x += 1) {
      const dx = (x - cx) / rx
      const dy = (y - cy) / ry
      const r = Math.hypot(dx, dy)
      if (r > 1.03) continue

      const angle = Math.atan2(dy, dx)
      const normAngle = (angle + Math.PI * 2) % (Math.PI * 2)
      const wedgeCount = 16
      const wedgePos = (normAngle / (Math.PI * 2)) * wedgeCount
      const wedgeIdx = Math.floor(wedgePos)
      const wedgeFrac = wedgePos - wedgeIdx

      let col
      if (r > 0.995) {
        // Soft ground bevel outside rim
        col = alpha(rimDeep, 170)
      } else if (r > 0.915) {
        // Outer carved terracotta-ochre stone ring with radial mortar joints
        const isJoint = wedgeFrac < 0.06
        if (isJoint) col = rimDeep
        else if (r > 0.965) col = dy < 0 ? rimHi : rimDeep
        else col = rimMid
      } else if (r > 0.875) {
        // Crisp recessed grout line + sunlit inner bevel
        col = r > 0.895 ? rimDeep : fanLight
      } else if (r > 0.785) {
        // Delicate coastal-turquoise & cream inlaid compass mosaic ring!
        const tilePos = (normAngle / (Math.PI * 2)) * 32
        const tileIdx = Math.floor(tilePos)
        const tileFrac = tilePos - tileIdx
        if (tileFrac < 0.1 || r > 0.86 || r < 0.8) {
          col = grout
        } else {
          col = tileIdx % 2 === 0 ? tealTile : fanLight
          if (tileIdx % 2 === 0 && dy < 0 && r > 0.83) col = tealHi
        }
      } else if (r > 0.52) {
        // Sunlit radial travertine & honey-sandstone fan pavers radiating from fountain basin!
        const ringSeam = Math.abs(r - 0.65) < 0.018
        const radialSeam = wedgeFrac < 0.055
        if (ringSeam || radialSeam) {
          col = grout
        } else {
          const outerHalf = r > 0.65 ? 1 : 0
          const tone = (wedgeIdx + outerHalf) % 3
          col = tone === 0 ? fanLight : tone === 1 ? fanMid : fanWarm
          if (wedgeFrac < 0.12 && !ringSeam) col = mix(col, fanLight, 0.45)
        }
      } else {
        // Inner warm stone plinth apron directly under the fountain basin
        const isInnerRing = Math.abs(r - 0.5) < 0.022
        col = isInnerRing ? rimDeep : mix(fanWarm, rimMid, 0.25)
      }

      if (col) c.set(x, y, col)
    }
  }

  // 4 subtle carved cardinal stone compass tips pointing N (Town Hall), S (Welcome Gate), W (Demo), E (Stage)
  const tips = [
    // North
    [
      [cx, cy - ry - 9],
      [cx + 10, cy - ry + 1],
      [cx - 10, cy - ry + 1],
    ],
    // South
    [
      [cx, cy + ry + 9],
      [cx + 10, cy + ry - 1],
      [cx - 10, cy + ry - 1],
    ],
    // West
    [
      [cx - rx - 11, cy],
      [cx - rx + 1, cy - 9],
      [cx - rx + 1, cy + 9],
    ],
    // East
    [
      [cx + rx + 11, cy],
      [cx + rx - 1, cy - 9],
      [cx + rx - 1, cy + 9],
    ],
  ]
  for (const pts of tips) {
    c.poly(pts, rimDeep)
    const inner = pts.map(([px, py]) => [Math.round(px + (cx - px) * 0.04), Math.round(py + (cy - py) * 0.04)])
    c.poly(inner, rimHi)
  }
  // Tiny turquoise diamond jewel at each cardinal rim point
  for (const [jx, jy] of [
    [cx, cy - ry + 2],
    [cx, cy + ry - 2],
    [cx - rx + 3, cy],
    [cx + rx - 3, cy],
  ]) {
    c.rect(jx - 2, jy - 2, 5, 5, rimDeep)
    c.rect(jx - 1, jy - 1, 3, 3, tealHi)
    c.set(jx, jy, fanLight)
  }

  return c
}

/**
 * Animated 4-frame Sunlit Limestone & Turquoise Sculptural Fountain (512x128 = 4x 128x128)
 * Clean, bright, serene architectural centerpiece — zero dark visual clutter!
 */
function buildMonumentFrames() {
  const sheet = new Canvas(512, 128)
  let firstFrame = null

  for (let f = 0; f < 4; f += 1) {
    const c = new Canvas(128, 128)
    // Soft ground shadow
    c.ellipse(66, 98, 48, 22, P.shadowMed)

    // Stepped warm cream-limestone circular basin
    c.ellipse(64, 94, 46, 20, P.creamDeep)
    c.ellipse(64, 90, 46, 19, P.creamShade)
    c.ellipse(64, 88, 44, 17, P.creamHi)
    c.ellipse(64, 88, 38, 14, P.cyanDark)

    // Crystal turquoise fountain pool with expanding sunlit ripples
    c.ellipse(64, 89, 36, 13, P.cyanShade)
    c.ellipse(64, 89, 32, 11, P.cyan)
    const rOuter = 14 + ((f * 5) % 18)
    const rInner = 8 + (((f + 2) * 5) % 18)
    c.ring(64, 89, rOuter, rOuter * 0.34, 0.85, alpha(P.white, 215))
    c.ring(64, 89, rInner, rInner * 0.34, 0.84, alpha(P.cyanSpec, 195))

    // Sculptural tiered limestone & brushed-brass centerpiece
    c.ellipse(64, 86, 15, 6, P.creamShade)
    c.ellipse(64, 84, 13, 5, P.creamHi)
    c.rect(58, 62, 12, 22, P.creamMid)
    c.rect(59, 62, 4, 22, P.creamHi)
    c.rect(67, 62, 3, 22, P.creamDeep)
    // Upper water bowl with soft acid-lime accent rim
    c.ellipse(64, 62, 15, 6, P.creamShade)
    c.ellipse(64, 60, 14, 5, P.creamHi)
    c.ellipse(64, 60, 11, 3.8, P.cyan)
    c.ring(64, 60, 13, 4.5, 0.85, P.lime)

    // Sparkling animated water jet + 2 graceful water arcs splashing into pool!
    const jetH = 14 + (f % 2) * 3
    c.rect(62, 58 - jetH, 4, jetH, P.cyanSpec)
    c.rect(63, 57 - jetH, 2, jetH, P.white)
    c.ellipse(64, 57 - jetH, 4 + (f % 2), 2.5, P.white)

    for (const dir of [-1, 1]) {
      for (let t = 0; t <= 12; t += 1) {
        const u = t / 12
        const ax = Math.round(64 + dir * u * 23)
        const ay = Math.round(52 + u * u * 37 - Math.sin(u * Math.PI) * 9 + ((t + f) % 2))
        c.set(ax, ay, (t + f) % 2 === 0 ? P.white : P.cyanSpec)
        c.set(ax, ay + 1, P.cyanHi)
      }
      c.ellipse(64 + dir * 23, 88, 3.5 + (f % 2), 2, P.white)
    }

    // Subtle floating luminous prism diamond high above water spray
    const bob = [0, -2, -3, -1][f]
    const cy = 28 + bob
    c.ellipse(64, cy, 11, 8, alpha(P.limeHi, 65))
    c.poly(
      [
        [64, cy - 8],
        [72, cy],
        [64, cy + 8],
        [56, cy],
      ],
      P.lime,
    )
    c.poly(
      [
        [64, cy - 5],
        [69, cy],
        [64, cy + 5],
        [59, cy],
      ],
      P.limeSpec,
    )
    c.rect(63, cy - 1, 2, 2, P.white)

    c.outline(P.inkSoft, P.creamDeep, 225)
    if (f === 0) firstFrame = c
    sheet.blit(c, f * 128, 0)
  }
  return { sheet, firstFrame }
}

/**
 * Curved Sunlit Cream-Stone Sakura Romance Archway (128x112) — straight from heart.png!
 */
function buildSakuraArch() {
  const c = new Canvas(128, 112)
  c.ellipse(22, 104, 14, 5, P.shadowMed)
  c.ellipse(106, 104, 14, 5, P.shadowMed)

  // Curved carved limestone archway span (true classical arc!)
  for (let a = 0; a <= 180; a += 2) {
    const rad = (a * Math.PI) / 180
    const cx = 64 - Math.cos(rad) * 44
    const cy = 54 - Math.sin(rad) * 32
    c.ellipse(cx, cy, 8, 7, P.inkDeep)
    c.ellipse(cx, cy, 6.5, 5.5, P.creamMid)
    c.ellipse(cx - 1, cy - 1, 4.5, 3.5, P.creamHi)
  }

  // Warm cream-stone classical pillars supporting arch
  for (const px of [14, 98]) {
    c.rect(px, 94, 16, 12, P.creamShade)
    c.stroke(px, 94, 16, 12, P.inkDeep)
    c.rect(px + 1, 95, 14, 3, P.creamHi)
    c.rect(px + 2, 48, 12, 48, P.creamMid)
    c.rect(px + 3, 48, 5, 47, P.creamHi)
    c.stroke(px + 2, 48, 12, 48, P.inkDeep)
    c.rect(px + 1, 52, 14, 4, P.creamHi)
    c.stroke(px + 1, 52, 14, 4, P.inkDeep)
  }

  // Twin glowing warm golden lanterns hanging inside the stone arch!
  for (const lx of [34, 94]) {
    c.rect(lx, 42, 2, 14, P.inkDeep)
    c.ellipse(lx + 1, 61, 7, 8, alpha(P.amberHi, 110))
    c.rect(lx - 4, 55, 10, 12, P.inkDeep)
    c.rect(lx - 2, 57, 6, 8, P.amberHi)
    c.rect(lx - 1, 58, 4, 5, P.white)
  }

  // Overflowing coral-pink & blush-cream sakura blossoms + sunlit lime leaves draping across the arch!
  drawFoliage(
    c,
    [
      [20, 32, 18, 13],
      [44, 22, 20, 13],
      [64, 18, 22, 13],
      [84, 22, 20, 13],
      [108, 32, 18, 13],
      [14, 48, 11, 10],
      [114, 48, 11, 10],
    ],
    [P.sakuraSpec, P.sakuraHi, P.sakura, P.sakuraShade, P.sakuraDeep],
    515,
  )
  drawFoliage(
    c,
    [
      [28, 36, 9, 6],
      [100, 36, 9, 6],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    523,
  )

  // Bold Glossy Coral-Pink Pixel Heart Crest centered at crown!
  c.ellipse(64, 21, 18, 13, alpha(P.sakuraHi, 105))
  drawPixelHeart(c, 64, 21, 3, P.white, P.sakura, P.sakuraShade, P.inkDeep)

  c.outline(P.inkDeep, P.ink, 210)
  return c
}

/**
 * Sunken Cyber-Lilac Social Lounge Pit (160x96)
 */
function buildLoungePit() {
  const c = new Canvas(160, 96)
  // Soft outer border shadow
  c.roundRect(6, 10, 148, 80, 16, P.shadowSoft)
  // Outer raised cream-terrazzo rim
  c.roundRect(8, 8, 144, 78, 14, P.creamHi)
  c.roundRect(10, 10, 140, 74, 12, P.creamMid)
  // Glowing Cyber-Lilac perimeter LED strip recessed inside step
  c.roundRect(15, 15, 130, 64, 10, P.lilac)
  c.roundRect(17, 17, 126, 60, 9, P.slateMid)
  // Cozy sunken warm cedar deck floor
  c.roundRect(20, 20, 120, 54, 8, P.woodMid)
  for (let y = 24; y < 72; y += 6) {
    c.rect(22, y, 116, 1, P.woodShade)
  }
  // Recessed inner top drop-shadow (creates true sunken depth!)
  c.rect(22, 20, 116, 5, alpha(P.inkDeep, 105))

  // 4 Plump colorful festival beanbags arranged around low table
  const drawBag = (bx, by, hi, mid, shade) => {
    c.ellipse(bx + 1, by + 4, 13, 8, P.shadowMed)
    c.ellipse(bx, by, 13, 9, shade)
    c.ellipse(bx, by - 1, 11, 7.5, mid)
    c.ellipse(bx - 2, by - 3, 6, 3.5, hi)
  }
  drawBag(40, 34, P.lilacSpec, P.lilac, P.lilacDeep)
  drawBag(120, 34, P.limeHi, P.lime, P.limeDeep)
  drawBag(42, 62, P.cyanHi, P.cyan, P.cyanDeep)
  drawBag(118, 62, P.coralHi, P.coral, P.coralDeep)

  // Center low teak coffee table + warm glowing globe lamp + drink cups
  c.roundRect(60, 37, 42, 24, 6, P.shadowMed)
  c.roundRect(58, 34, 44, 24, 6, P.woodDeep)
  c.roundRect(59, 34, 42, 20, 5, P.woodHi)
  // Glowing warm tabletop lantern
  c.ellipse(80, 43, 8, 6, alpha(P.warmHi, 105))
  c.ellipse(80, 42, 4.5, 4.5, P.warmHi)
  c.ellipse(80, 41, 2.5, 2.5, P.warmSpec)
  // Tiny iced latte & lime soda cups
  c.rect(65, 40, 4, 5, P.creamHi)
  c.rect(66, 38, 1, 3, P.lilac)
  c.rect(91, 44, 4, 5, P.lime)
  c.rect(92, 42, 1, 3, P.white)

  c.outline(P.inkDeep, P.creamDeep, 225)
  return c
}

/**
 * Iconic Specialty Espresso Camper Truck (160x112)
 */
function buildCoffeeTruck() {
  const c = new Canvas(160, 112)

  // Ground cast shadow
  c.roundRect(12, 88, 140, 20, 8, P.shadowMed)

  // Retro camper truck body (warm cream top + mint/bronze lower body!)
  c.roundRect(16, 24, 126, 68, 10, P.cream)
  c.roundRect(18, 26, 122, 22, 8, P.creamHi)
  // Lower mint-teal & bronze trim band
  c.rect(16, 62, 126, 28, P.mint)
  c.rect(16, 60, 126, 3, P.lime) // acid-lime racing pinstripe!
  c.rect(16, 84, 126, 8, P.mintDeep)

  // Front cab windshield & headlight (right side)
  c.roundRect(114, 32, 24, 26, 5, P.inkDeep)
  c.roundRect(116, 34, 20, 22, 4, P.glassMid)
  c.rect(118, 36, 14, 6, P.glassHi)
  c.line(118, 52, 132, 38, alpha(P.white, 150), 2)
  // Chrome bumper & glowing headlights
  c.rect(136, 68, 8, 9, P.warmHi)
  c.rect(138, 70, 5, 5, P.warmSpec)
  c.rect(134, 80, 14, 7, P.slateSpec)
  c.rect(134, 85, 14, 2, P.slateMid)
  // Rear bumper
  c.rect(10, 80, 8, 6, P.slateSpec)

  // Open Serving Window Counter with Warm Glowing Espresso Machine & Craft Beer Taps!
  c.rect(28, 34, 78, 30, P.inkDeep)
  c.gradRect(30, 36, 74, 26, P.warmDeep, P.warmHi, true)
  // Interior hanging Edison bulbs
  for (const bx of [42, 66, 90]) {
    c.rect(bx, 36, 1, 4, P.ink)
    c.ellipse(bx, 41, 2, 2, P.warmSpec)
  }
  // Chrome Espresso Machine on left
  c.rect(34, 46, 22, 15, P.slateSpec)
  c.rect(36, 48, 18, 6, P.slateMid)
  c.rect(38, 55, 4, 4, P.creamHi) // mug
  c.rect(46, 55, 4, 4, P.creamHi)
  // Craft Beer Brass Taps on right
  c.rect(76, 48, 18, 13, P.bronze)
  for (const tx of [80, 85, 90]) {
    c.rect(tx, 43, 2, 7, P.amberHi)
    c.set(tx, 42, P.lime)
  }
  // Warm teak serving counter shelf
  c.rect(24, 62, 86, 6, P.woodHi)
  c.rect(24, 67, 86, 2, P.woodDeep)

  // Striped Lime & Cream Pop-up Canopy Awning over serving hatch!
  drawAwning(c, 22, 24, 90, 14, P.lime, P.creamHi, 10)
  // Rooftop retro luggage rack + bold crisp CAFE sign + coffee cup emblem!
  c.rect(32, 8, 68, 17, P.inkDeep)
  c.stroke(32, 8, 68, 17, P.lime)
  c.text('CAFE', 40, 12, P.warmHi, 2, P.inkDeep)
  // Crisp miniature glowing espresso cup icon on right
  c.rect(78, 14, 9, 7, P.creamHi)
  c.rect(87, 15, 2, 4, P.creamShade)
  c.rect(79, 15, 7, 2, P.bronze)
  c.rect(80, 11, 2, 2, P.limeHi)
  c.rect(84, 11, 2, 2, P.limeHi)

  // Chunky retro tires with cream hubcaps
  for (const wx of [38, 118]) {
    c.ellipse(wx, 92, 12, 12, P.inkDeep)
    c.ellipse(wx, 92, 9, 9, P.slateMid)
    c.ellipse(wx, 92, 6, 6, P.creamHi)
    c.ellipse(wx, 92, 3, 3, P.mintDeep)
  }

  // Sidewalk menu chalkboard beside truck
  c.rect(4, 76, 16, 24, P.woodDeep)
  c.rect(6, 78, 12, 16, P.inkDeep)
  c.rect(8, 81, 8, 2, P.lime)
  c.rect(8, 85, 6, 1, P.cream)
  c.rect(8, 88, 8, 1, P.lilacHi)

  c.outline(P.inkDeep, P.inkSoft, 225)
  return c
}

/**
 * Iconic Digital Town AI Robot Mascot in a Sunlit Circular Daisy Flower Garden Ring (128x96)
 * Directly inspired by the beloved centerpiece of town.png — zero harsh dark hazard stripes!
 */
function buildRoboticsPad() {
  const c = new Canvas(128, 96)

  // Soft warm cast shadow beneath circular garden pedestal
  c.ellipse(65, 76, 56, 20, P.shadowSoft)

  // Sunlit Circular Carved Cream-Stone Garden Planter Ring!
  c.ellipse(64, 70, 56, 22, P.inkDeep)
  c.ellipse(64, 69, 54, 20, P.creamShade)
  c.ellipse(64, 66, 54, 18, P.creamHi)
  c.ellipse(64, 66, 47, 14, P.inkDeep)
  // Lush bright green garden moss & daisy flower bed inside the circular stone rim!
  c.ellipse(64, 66, 45, 13, P.grassLit)
  drawFoliage(
    c,
    [
      [28, 66, 13, 8],
      [44, 71, 14, 7],
      [64, 73, 16, 7],
      [84, 71, 14, 7],
      [100, 66, 13, 8],
      [34, 59, 12, 7],
      [94, 59, 12, 7],
    ],
    [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep],
    811,
  )
  // Cheerful yellow, cream-white & coral daisies around the mascot's garden ring!
  for (const [fx, fy, col] of [
    [26, 65, P.white],
    [35, 71, P.warmSpec],
    [47, 74, P.limeSpec],
    [60, 76, P.white],
    [74, 75, P.warmSpec],
    [88, 72, P.coralHi],
    [98, 67, P.white],
    [102, 62, P.warmSpec],
    [31, 58, P.limeSpec],
    [93, 58, P.sakuraHi],
  ]) {
    c.rect(fx, fy, 3, 3, col)
    c.set(fx + 1, fy + 1, P.amber)
  }

  // --- BIG ADORABLE SEATED WAVING CREAM-WHITE AI ROBOT MASCOT (centerpiece of town.png!) ---
  c.ellipse(64, 69, 25, 8, P.shadowMed)

  // Chunky seated cream-white robot legs sticking happily forward
  for (const lx of [42, 68]) {
    c.roundRect(lx - 1, 55, 18, 15, 5, P.inkDeep)
    c.roundRect(lx + 1, 57, 14, 11, 4, P.creamMid)
    c.rect(lx + 2, 57, 12, 4, P.creamHi)
  }

  // Plump rounded cream robot torso with glowing Acid-Lime square heart badge
  c.roundRect(47, 39, 34, 23, 6, P.inkDeep)
  c.roundRect(49, 41, 30, 19, 5, P.cream)
  c.rect(51, 42, 26, 5, P.creamHi)
  c.rect(59, 48, 10, 9, P.inkDeep)
  c.rect(61, 50, 6, 5, P.lime)
  c.rect(61, 50, 6, 2, P.limeHi)

  // Cheerfully Raised Waving Left Arm (clearly extended left of ear-cup, waving hi!) + Resting Right Arm
  c.roundRect(22, 27, 17, 17, 6, P.inkDeep)
  c.roundRect(24, 29, 13, 13, 5, P.creamHi)
  c.rect(26, 31, 4, 3, P.creamShade)
  c.rect(36, 39, 13, 9, P.inkDeep)
  c.rect(37, 41, 12, 5, P.cream)
  c.roundRect(80, 44, 14, 14, 5, P.inkDeep)
  c.roundRect(82, 46, 10, 10, 4, P.creamMid)

  // Big Iconic Rounded Cream CRT Head + Glowing Acid-Lime Ear Headphones
  c.roundRect(37, 13, 54, 32, 9, P.inkDeep)
  c.roundRect(39, 15, 50, 28, 7, P.cream)
  c.rect(43, 16, 42, 6, P.creamHi)
  // Chunky Acid-Lime side ear-discs
  c.roundRect(33, 22, 6, 15, 3, P.inkDeep)
  c.rect(35, 24, 3, 11, P.lime)
  c.roundRect(89, 22, 6, 15, 3, P.inkDeep)
  c.rect(90, 24, 3, 11, P.lime)

  // Deep Espresso Face Screen + Glowing Chartreuse-Lime Happy `^ ◡ ^` Expression!
  c.roundRect(45, 20, 38, 19, 5, P.inkDeep)
  // Left happy arc eye `^`
  c.rect(51, 27, 3, 2, P.lime)
  c.rect(54, 24, 3, 3, P.limeHi)
  c.rect(57, 27, 3, 2, P.lime)
  // Right happy arc eye `^`
  c.rect(68, 27, 3, 2, P.lime)
  c.rect(71, 24, 3, 3, P.limeHi)
  c.rect(74, 27, 3, 2, P.lime)
  // Big joyful smile `◡`
  c.rect(60, 33, 8, 2, P.lime)
  c.rect(58, 31, 2, 2, P.limeHi)
  c.rect(68, 31, 2, 2, P.limeHi)

  // Cute Glowing Acid-Lime Bobble Antenna on top of head!
  c.rect(62, 7, 4, 8, P.inkDeep)
  c.ellipse(64, 6, 5.5, 5.5, P.inkDeep)
  c.ellipse(64, 6, 4, 4, P.lime)
  c.ellipse(63, 5, 2, 2, P.limeSpec)

  c.outline(P.inkDeep, P.ink, 210)
  return c
}

/**
 * Overhead Festive Warm & Golden-Lime String Lights Garland (176x48)
 * Anchored cleanly across a 5-tile street/patio span between twin streetlamps or lanterns!
 */
function buildStringLights() {
  const W = 176
  const c = new Canvas(W, 48)
  const sagY = (x) => {
    const t = (x - W / 2) / (W / 2)
    return Math.round(6 + (1 - t * t) * 16)
  }
  // Twin iron anchor brackets at left & right wire endpoints
  c.rect(0, 4, 4, 5, P.inkDeep)
  c.rect(W - 4, 4, 4, 5, P.inkDeep)
  // Graceful catenary dark cord
  for (let x = 2; x < W - 2; x += 1) {
    const y = sagY(x)
    c.rect(x, y, 1, 2, P.ink)
  }
  // Warm Stardew festival triangular pennants + alternating glowing warm & golden bulbs
  const flagCols = [P.lilac, P.warmHi, P.coralHi, P.sageHi, P.cyanHi]
  for (let i = 0; i < 10; i += 1) {
    const fx = 12 + i * 17
    const fy = sagY(fx)
    if (i < 9) {
      const px = fx + 8
      const py = sagY(px) + 2
      c.poly(
        [
          [px - 4, py],
          [px + 4, py],
          [px, py + 7],
        ],
        flagCols[i % flagCols.length],
      )
    }
    const isGold = i % 3 === 1
    const glowCol = isGold ? P.amberHi : P.warmHi
    const coreCol = P.warmSpec
    c.ellipse(fx, fy + 6, 6.5, 6.5, alpha(glowCol, 55))
    c.ellipse(fx, fy + 6, 4, 4, alpha(glowCol, 115))
    c.rect(fx - 1, fy + 1, 3, 2, P.ink)
    c.ellipse(fx, fy + 6, 2.5, 3, glowCol)
    c.rect(fx - 1, fy + 5, 2, 2, coreCol)
  }
  return c
}

/**
 * Standing PopTown Street Wayfinding Totem (128x96)
 */
function buildBillboard() {
  const c = new Canvas(128, 96)
  c.ellipse(66, 86, 44, 9, P.shadowMed)
  // Concrete plinth base
  c.roundRect(24, 76, 80, 12, 4, P.creamShade)
  c.rect(26, 76, 76, 3, P.creamHi)
  // Twin steel legs
  c.rect(34, 62, 8, 16, P.slateDeep)
  c.rect(86, 62, 8, 16, P.slateDeep)
  // Sleek wide digital kiosk frame
  c.roundRect(14, 11, 100, 57, 5, P.inkDeep)
  c.stroke(15, 12, 98, 55, P.lime)
  c.rect(18, 15, 92, 49, P.slateDeep)
  // Bold Acid-Lime Top Header Strip with crisp scale-2 MAP + 4-district color pills
  c.rect(18, 15, 92, 14, P.lime)
  c.rect(18, 15, 92, 2, P.limeSpec)
  c.text('MAP', 23, 17, P.inkDeep, 2)
  const zoneSwatches = [P.lilac, P.cyan, P.indigo, P.coral]
  for (let i = 0; i < zoneSwatches.length; i += 1) {
    const sx = 64 + i * 11
    c.rect(sx, 19, 8, 7, P.inkDeep)
    c.rect(sx + 1, 20, 6, 5, zoneSwatches[i])
  }
  // Clean 4-District Geometric Map Diagram on Left
  c.rect(22, 33, 42, 27, P.ink)
  c.rect(25, 36, 15, 9, P.lilac) // Spark
  c.rect(45, 36, 16, 9, P.cyan) // Talent
  c.rect(25, 48, 15, 9, P.limePcb) // Demo
  c.rect(45, 48, 16, 9, P.indigoHi) // Stage
  c.rect(39, 43, 7, 7, P.inkDeep)
  c.rect(40, 44, 5, 5, P.limeSpec) // You Are Here beacon!
  // Right Bold Geometric Wayfinding Chevrons & District Bars
  const rows = [
    [35, P.lilac, 26],
    [43, P.cyan, 30],
    [51, P.lime, 24],
  ]
  for (const [ry, col, bw] of rows) {
    // Crisp directional chevron icon
    c.rect(68, ry, 4, 5, col)
    c.rect(72, ry + 1, 2, 3, col)
    c.rect(74, ry + 2, 1, 1, col)
    // Clean high-contrast indicator bar
    c.rect(78, ry + 1, bw, 3, P.creamHi)
  }
  // Top twin status beacons
  c.rect(22, 8, 6, 4, P.lime)
  c.rect(100, 8, 6, 4, P.lilac)
  c.outline(P.inkDeep, P.inkSoft, 225)
  return c
}

/**
 * Sparkling Lilac Heart Wishing Pool (96x96)
 */
function buildFountainHeart() {
  const c = new Canvas(96, 96)
  c.ellipse(50, 74, 38, 18, P.shadowMed)
  // Heart-shaped sculpted stone fountain rim!
  const drawHeartPool = (cx, cy, sx, sy, col) => {
    for (let y = Math.floor(cy - 30 * sy); y <= Math.ceil(cy + 32 * sy); y += 1) {
      for (let x = Math.floor(cx - 34 * sx); x <= Math.ceil(cx + 34 * sx); x += 1) {
        const nx = (x - cx) / (26 * sx)
        const ny = -(y - cy) / (24 * sy)
        const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny
        if (eq <= 0) c.set(x, y, col)
      }
    }
  }
  drawHeartPool(48, 58, 1.32, 0.96, P.lilacShade)
  drawHeartPool(48, 54, 1.32, 0.96, P.creamHi)
  drawHeartPool(48, 54, 1.12, 0.78, P.cyanShade)
  drawHeartPool(48, 54, 0.96, 0.65, P.cyanHi)
  // Floating glowing sakura petals in water
  c.rect(30, 50, 3, 2, P.lilacSpec)
  c.rect(62, 54, 3, 2, P.lilacHi)
  c.rect(40, 64, 3, 2, P.lilacSpec)
  // Center crystal fountain pedestal & sparkling spray
  c.ellipse(48, 52, 9, 5, P.creamMid)
  c.rect(45, 34, 6, 18, P.creamHi)
  c.ellipse(48, 34, 8, 4, P.lilacHi)
  // Sparkling fountain jets arching outward!
  for (const dir of [-1, 1]) {
    for (let t = 0; t <= 12; t += 1) {
      const fx = 48 + dir * t * 1.4
      const fy = 32 - Math.sin((t / 12) * Math.PI) * 14 + t * 1.2
      c.rect(fx, fy, 2, 2, t % 2 === 0 ? P.white : P.cyanSpec)
    }
  }
  c.ellipse(48, 22, 3, 4, P.white)
  c.outline(P.inkDeep, P.lilacDeep, 220)
  return c
}

/**
 * Lush Shenzhen Subtropical Palm Tree in an Integrated Cedar & Stone Boardwalk Planter (96x128)
 */
function buildPalmTree() {
  const c = new Canvas(96, 128)
  // Cast ground shadow
  c.ellipse(52, 117, 30, 10, P.shadowMed)

  // Integrated warm cedar-and-stone octagonal boardwalk tree planter bed (so palms NEVER sprout raw out of wood planks!)
  c.roundRect(28, 105, 40, 16, 6, P.stoneDeep)
  c.roundRect(29, 103, 38, 15, 5, P.stoneMid)
  c.roundRect(30, 102, 36, 11, 4, P.stoneHi)
  c.rect(32, 102, 32, 2, P.stoneSpec)
  c.ellipse(48, 108, 14, 4.5, P.bronzeDeep) // rich garden soil
  c.ellipse(48, 107, 12, 3.5, P.bronzeShade)
  // Cute coastal fern & grass tufts around planter rim
  c.ellipse(36, 106, 4, 2.5, P.grassMid)
  c.ellipse(36, 105, 2.5, 1.5, P.grassHi)
  c.ellipse(59, 107, 4, 2.5, P.grassShade)
  c.ellipse(59, 106, 2.5, 1.5, P.grassLit)

  // Gently curved ringed warm palm trunk rising out of garden soil
  for (let t = 0; t < 64; t += 1) {
    const y = 108 - t
    const curve = Math.sin((t / 64) * Math.PI * 0.75) * 9
    const w = Math.max(6, Math.round(12 - t * 0.08))
    const x = Math.round(48 + curve - w / 2)
    const isRing = t % 6 === 0
    c.rect(x, y, w, 1, isRing ? P.woodDeep : P.woodMid)
    c.rect(x + 1, y, Math.max(2, Math.floor(w * 0.45)), 1, isRing ? P.woodShade : P.woodHi)
  }
  // Coconuts nestled at crown
  const cx = 56
  const cy = 44
  c.ellipse(cx - 4, cy + 4, 4, 4, P.bronzeDeep)
  c.ellipse(cx + 3, cy + 5, 4, 4, P.bronze)
  c.ellipse(cx, cy + 7, 3.5, 3.5, P.bronzeHi)

  // 9 Graceful lush arching subtropical palm fronds with feathered leaflets!
  const fronds = [
    [-36, -16, -18, -26],
    [-40, 2, -22, -12],
    [-34, 18, -18, 2],
    [-22, 28, -12, 12],
    [34, -18, 16, -26],
    [40, 2, 22, -10],
    [34, 18, 18, 4],
    [22, 28, 12, 12],
    [-2, -34, 0, -24],
  ]
  for (const [ex, ey, ctrlX, ctrlY] of fronds) {
    for (let s = 0; s <= 24; s += 1) {
      const t = s / 24
      const u = 1 - t
      const px = cx + 2 * u * t * ctrlX + t * t * ex
      const py = cy + 2 * u * t * ctrlY + t * t * ey
      const leafLen = Math.sin(t * Math.PI) * 9 + 2
      const isLit = ey < 0 || t < 0.55
      // Central frond rib
      c.rect(px - 1, py - 1, 2, 2, isLit ? P.grassSpec : P.grassLit)
      // Drooping feathered leaflets hanging downward
      for (let d = 1; d <= leafLen; d += 1) {
        const lx = px + (ex >= 0 ? d * 0.25 : -d * 0.25)
        const ly = py + d * 0.85
        const col = d < 3 ? (isLit ? P.grassHi : P.grassLit) : d < 6 ? P.grassMid : P.grassShade
        c.rect(lx, ly, 2, 1, col)
      }
    }
  }
  c.outline(P.grassDeep, P.grassShade, 200)
  return c
}

/**
 * Lush Storybook Digital Town Sunlit Banyan/Oak & Coral-Pink Sakura Trees (96x112)
 */
function buildTree(kind) {
  const c = new Canvas(96, 112)
  // Soft warm translucent shadow (never harsh opaque gray oval!)
  c.ellipse(50, 99, 30, 10, P.shadowSoft)

  // Gnarled branching trunk with textured warm chocolate bark & visible upper fork
  c.poly(
    [
      [41, 60],
      [55, 60],
      [58, 96],
      [65, 100],
      [52, 99],
      [48, 94],
      [44, 99],
      [32, 100],
      [38, 95],
    ],
    P.woodDeep,
  )
  c.line(45, 68, 33, 52, P.woodDeep, 5)
  c.line(51, 68, 63, 52, P.woodDeep, 5)
  c.rect(43, 62, 6, 33, P.woodMid)
  c.rect(44, 64, 3, 29, P.woodHi)
  c.rect(52, 66, 2, 28, P.inkDeep)

  const ramp =
    kind === 'sakura'
      ? [P.sakuraSpec, P.sakuraHi, P.sakura, P.sakuraShade, P.sakuraDeep]
      : [P.grassSpec, P.grassHi, P.grassLit, P.grassMid, P.grassDeep]
  // Multi-tiered crisp storybook leaf/blossom clusters (matching town.png sunny treetops!)
  drawFoliage(
    c,
    [
      [26, 60, 18, 14],
      [70, 60, 18, 14],
      [48, 63, 22, 14],
      [23, 44, 18, 15],
      [73, 44, 18, 15],
      [48, 43, 25, 18],
      [34, 27, 19, 15],
      [62, 27, 18, 15],
      [48, 18, 18, 13],
    ],
    ramp,
    kind === 'sakura' ? 501 : 601,
  )
  // Bright sunlit blossom/leaf sparkle clusters on crown
  for (let i = 0; i < 18; i += 1) {
    const fx = 20 + Math.floor(hash2(i, 1, kind === 'sakura' ? 77 : 88) * 56)
    const fy = 14 + Math.floor(hash2(i, 2, kind === 'sakura' ? 77 : 88) * 42)
    if (c.get(fx, fy)[3] > 200) {
      c.rect(fx, fy, 2, 2, kind === 'sakura' ? P.white : P.grassSpec)
    }
  }
  c.outline(P.inkDeep, P.ink, 200)
  return c
}

/**
 * Arched Warm Limestone Stone Bridge over the Koi Stream (160x96, groundFlat)
 */
function buildStoneBridge() {
  const c = new Canvas(160, 96)

  // Soft shadows cast into stream water on left & right of stone parapets
  c.roundRect(6, 16, 148, 66, 8, P.shadowSoft)

  // Main arched sunlit limestone cobble deck (walkable center x = 22..138, y = 4..92)
  for (let y = 4; y < 92; y += 1) {
    const archT = Math.sin(((y - 4) / 88) * Math.PI) // 0 at ramps, 1 at crest
    const row = Math.floor(y / 8)
    const shift = (row % 2) * 8
    for (let x = 22; x < 138; x += 1) {
      const bx = (x + shift) % 16
      const cellX = Math.floor((x + shift) / 16)
      const hv = hash2(cellX, row, 1409)
      let col = hv > 0.65 ? P.stoneSpec : hv < 0.25 ? P.stoneMid : P.stoneHi
      if (archT > 0.65) col = mix(col, P.creamHi, 0.28)
      else if (archT < 0.2) col = mix(col, P.stoneShade, 0.26)
      if (y % 8 === 7 || bx === 15) col = P.stoneShade
      else if (y % 8 === 0) col = mix(col, P.creamHi, 0.35)
      c.set(x, y, col)
    }
  }
  // Soft transition stone edging at north & south bridge ramps
  c.rect(22, 4, 116, 3, P.stoneShade)
  c.rect(22, 5, 116, 1, P.stoneSpec)
  c.rect(22, 89, 116, 3, P.stoneShade)
  c.rect(22, 91, 116, 1, P.shadowMed)

  // Left & Right Curved Mossy Limestone Parapet Walls (x = 8..23 and x = 137..152)
  for (const [isLeft, wx] of [
    [true, 9],
    [false, 137],
  ]) {
    // Inner walkway shadow cast by parapet
    c.rect(isLeft ? 23 : 134, 8, 3, 80, P.shadowSoft)
    // Parapet masonry wall
    for (let y = 8; y < 88; y += 1) {
      const archCurve = Math.round(Math.sin(((y - 8) / 80) * Math.PI) * 3)
      const px = isLeft ? wx - archCurve : wx + archCurve
      c.rect(px, y, 14, 1, P.stoneMid)
      c.rect(px + 2, y, 10, 1, P.stoneHi)
      c.rect(px + 2, y, 4, 1, P.stoneSpec)
      if (y % 10 === 0) c.rect(px + 1, y, 12, 1, P.stoneShade)
    }
    // Creeping moss accents along parapet stonework
    c.ellipse(isLeft ? 10 : 148, 32, 4, 3, P.grassShade)
    c.ellipse(isLeft ? 10 : 148, 31, 3, 2, P.grassLit)
    c.ellipse(isLeft ? 11 : 147, 64, 4, 3, P.grassShade)
    c.ellipse(isLeft ? 11 : 147, 63, 2.5, 2, P.grassHi)
  }

  // 4 Corner Carved Stone Finial Piers with Warm Glowing Village Lanterns!
  for (const [px, py] of [
    [16, 12],
    [144, 12],
    [16, 84],
    [144, 84],
  ]) {
    c.rect(px - 8, py - 6, 16, 12, P.stoneShade)
    c.rect(px - 7, py - 5, 14, 10, P.stoneHi)
    c.rect(px - 7, py - 5, 14, 3, P.creamHi)
    // Warm wrought-iron lantern sitting on pier
    c.ellipse(px, py - 2, 7, 5, alpha(P.warmHi, 95))
    c.rect(px - 3, py - 5, 6, 6, P.inkDeep)
    c.rect(px - 2, py - 4, 4, 4, P.warmHi)
    c.rect(px - 1, py - 3, 2, 2, P.warmSpec)
  }

  c.outline(P.stoneDeep, P.stoneShade, 220)
  return c
}

/**
 * Cozy Coastal Shenzhen Bay Harbor Lighthouse on an Organic Rocky Seafoam Island (128x160)
 */
function buildLighthouse() {
  const c = new Canvas(128, 160)
  const cx = 64

  // Lapping coastal turquoise shallows & whitewater seafoam halo around rocky island!
  c.ellipse(cx, 138, 52, 18, alpha(P.cyanHi, 115))
  c.ellipse(cx, 137, 46, 15, alpha(P.white, 175))
  c.ellipse(cx + 2, 136, 41, 13, alpha(P.cyanSpec, 195))

  // Organic clustered coastal harbor granite rocks forming the lighthouse island
  const rocks = [
    [34, 135, 16, 10],
    [94, 135, 16, 10],
    [46, 141, 18, 10],
    [82, 141, 18, 10],
    [64, 143, 22, 10],
    [64, 132, 34, 12],
  ]
  for (const [rx, ry, rw, rh] of rocks) {
    c.ellipse(rx, ry + 1.5, rw, rh, P.stoneDeep)
    c.ellipse(rx, ry, rw - 1, rh - 1, P.stoneMid)
    c.ellipse(rx - 2, ry - 2, rw * 0.62, rh * 0.55, P.stoneHi)
    c.ellipse(rx - 3, ry - 3, rw * 0.25, rh * 0.22, P.stoneSpec)
  }
  // Tiny coastal moss & grass tufts on rocks
  c.ellipse(36, 130, 5, 3, P.grassShade)
  c.ellipse(35, 129, 3, 2, P.grassLit)
  c.ellipse(90, 131, 5, 3, P.grassShade)
  c.ellipse(89, 130, 3, 2, P.grassHi)

  // Ground cast shadow onto rock island
  c.ellipse(cx + 4, 131, 31, 10, P.shadowMed)

  // Octagonal weathered granite foundation base
  c.roundRect(cx - 30, 107, 60, 25, 8, P.stoneShade)
  c.roundRect(cx - 28, 105, 56, 21, 6, P.stoneMid)
  c.rect(cx - 26, 105, 52, 4, P.stoneHi)
  for (let x = cx - 24; x < cx + 24; x += 12) c.rect(x, 109, 1, 17, P.stoneDeep)
  // Cozy cedar keeper's arched door + warm lantern beside door
  c.roundRect(cx - 7, 111, 14, 19, 5, P.woodDeep)
  c.roundRect(cx - 5, 113, 10, 17, 4, P.woodMid)
  c.rect(cx - 4, 114, 4, 15, P.woodHi)
  c.set(cx + 2, 122, P.goldHi)
  c.ellipse(cx - 12, 116, 3, 3, P.warmHi)
  c.set(cx - 12, 116, P.white)

  // Gently tapered classic cream-and-coral coastal lighthouse tower (y = 41..109)
  for (let y = 41; y < 109; y += 1) {
    const t = (y - 41) / 68
    const halfW = Math.round(14 + t * 11)
    const band = Math.floor((y - 41) / 14) % 2
    const isCoral = band === 0
    for (let x = cx - halfW; x <= cx + halfW; x += 1) {
      const dx = (x - cx) / Math.max(1, halfW)
      let col = isCoral ? P.coral : P.cream
      if (dx < -0.25) col = isCoral ? P.coralHi : P.creamHi
      else if (dx > 0.35) col = isCoral ? P.coralDeep : P.creamShade
      else if (dx > 0.65) col = mix(col, P.inkDeep, 0.25)
      c.set(x, y, col)
    }
  }
  for (const py of [63, 87]) {
    c.ellipse(cx, py, 5.5, 5.5, P.inkDeep)
    c.ellipse(cx, py, 4, 4, P.warmHi)
    c.ellipse(cx - 1, py - 1, 2, 2, P.warmSpec)
  }

  // Iron catwalk gallery deck & safety railing
  c.rect(cx - 22, 38, 44, 5, P.slateDeep)
  c.rect(cx - 22, 38, 44, 2, P.slateSpec)
  c.rect(cx - 20, 31, 40, 2, P.inkDeep)
  for (let rx = cx - 20; rx <= cx + 20; rx += 8) c.rect(rx, 31, 2, 8, P.ink)

  // Glowing Coastal Beacon Lantern Glasshouse
  c.ellipse(cx, 27, 22, 16, alpha(P.warmHi, 68))
  c.rect(cx - 14, 19, 28, 19, P.inkDeep)
  c.gradRect(cx - 12, 21, 24, 15, P.warmSpec, P.amberHi, true)
  c.ellipse(cx, 28, 7, 6, P.white)
  c.ellipse(cx, 28, 4, 3.5, P.warmSpec)
  c.rect(cx - 6, 19, 2, 19, P.ink)
  c.rect(cx + 4, 19, 2, 19, P.ink)

  // Curved Coastal Teal-Slate Cupola Dome & Copper Weathervane Finial
  for (let y = 8; y <= 19; y += 1) {
    const dy = (19 - y) / 11
    const hw = Math.round(17 * Math.sqrt(Math.max(0, 1 - dy * dy * 0.85)))
    for (let x = cx - hw; x <= cx + hw; x += 1) {
      const dx = (x - cx) / Math.max(1, hw)
      let col = P.teal
      if (dx < -0.25) col = P.tealHi
      else if (dx > 0.35) col = P.tealDeep
      c.set(x, y, col)
    }
  }
  c.rect(cx - 1, 3, 2, 6, P.goldHi)
  c.ellipse(cx, 3, 2.5, 2.5, P.warmHi)

  c.outline(P.inkDeep, P.slateDeep, 225)
  return c
}

/**
 * Lush Subtropical Shenzhen Bamboo Grove Cluster (64x112)
 */
function buildBambooCluster() {
  const c = new Canvas(64, 112)
  // Dappled ground shadow
  c.ellipse(34, 102, 22, 8, P.shadowMed)

  // 5 Gracefully curving segmented bamboo culm stalks
  const stalks = [
    [20, 100, 16, 26, 4, -2],
    [28, 102, 25, 16, 5, -1],
    [35, 101, 37, 20, 5, 1],
    [43, 100, 47, 30, 4, 2],
    [31, 103, 32, 36, 4, 0],
  ]
  for (const [bx, by, tx, ty, w, bend] of stalks) {
    const steps = by - ty
    for (let s = 0; s <= steps; s += 1) {
      const t = s / Math.max(1, steps)
      const px = Math.round(bx + (tx - bx) * t + Math.sin(t * Math.PI) * bend)
      const py = by - s
      const isNode = s > 4 && s % 12 === 0
      c.rect(px, py, w, 1, isNode ? P.bambooDeep : P.bambooMid)
      c.rect(px + 1, py, Math.max(1, w - 3), 1, isNode ? P.bambooSpec : P.bambooHi)
      if (isNode) c.rect(px - 1, py - 1, w + 2, 1, P.bambooSpec)
    }
  }

  // Feathery layered Stardew bamboo leaf tufts catching golden-hour light!
  drawFoliage(
    c,
    [
      [20, 26, 14, 10],
      [34, 18, 16, 11],
      [46, 30, 14, 10],
      [26, 42, 13, 9],
      [42, 46, 13, 9],
      [32, 32, 15, 10],
    ],
    [P.bambooSpec, P.bambooHi, P.bambooMid, P.bambooShade, P.bambooDeep],
    719,
  )
  // Delicate pointed bamboo leaf blades peeking outward
  const tips = [
    [10, 24],
    [52, 26],
    [14, 40],
    [54, 44],
    [26, 10],
    [42, 14],
  ]
  for (const [lx, ly] of tips) {
    c.rect(lx, ly, 4, 2, P.bambooHi)
    c.set(lx + 1, ly, P.bambooSpec)
  }

  c.outline(P.bambooDeep, P.bambooShade, 200)
  return c
}

/**
 * Quiet Cedar & Shingled-Roof Meeting Gazebo (128x128)
 */
function buildGazebo() {
  const c = new Canvas(128, 128)

  // Soft cast shadow
  c.roundRect(14, 96, 104, 24, 10, P.shadowMed)

  // Raised warm cedar platform deck + front step
  c.roundRect(14, 88, 100, 26, 6, P.woodDeep)
  c.roundRect(16, 86, 96, 22, 5, P.woodMid)
  c.rect(18, 86, 92, 3, P.woodHi)
  for (let y = 90; y < 108; y += 5) c.rect(18, y, 92, 1, P.woodShade)
  // Front entry step
  c.rect(48, 108, 32, 7, P.woodHi)
  c.rect(48, 113, 32, 2, P.woodDeep)

  // Cozy indoor low tea table & twin soft cushions inside gazebo!
  c.ellipse(42, 92, 9, 5, P.lilac)
  c.ellipse(41, 91, 6, 3, P.lilacHi)
  c.ellipse(86, 92, 9, 5, P.cyan)
  c.ellipse(85, 91, 6, 3, P.cyanHi)
  c.roundRect(52, 85, 24, 13, 4, P.woodDeep)
  c.roundRect(53, 84, 22, 10, 3, P.creamHi)
  // Tiny teapot & cups
  c.rect(61, 86, 5, 4, P.teal)
  c.set(57, 88, P.warmHi)
  c.set(69, 88, P.warmHi)

  // Low timber balustrade railings on left, right & back
  c.rect(20, 74, 88, 3, P.woodHi)
  c.rect(20, 82, 88, 3, P.woodShade)
  for (let rx = 24; rx <= 104; rx += 10) {
    if (rx < 48 || rx > 80) c.rect(rx, 76, 2, 14, P.woodMid)
  }

  // 4 Sturdy Cedar Corner Pillars
  for (const px of [18, 104]) {
    c.rect(px, 44, 6, 58, P.woodDeep)
    c.rect(px + 1, 44, 3, 57, P.woodMid)
    c.rect(px + 1, 44, 1, 56, P.woodHi)
  }
  // Hanging warm paper lantern under eaves
  c.rect(63, 48, 2, 10, P.ink)
  c.ellipse(64, 62, 7, 7, alpha(P.warmHi, 95))
  c.ellipse(64, 62, 4.5, 5.5, P.warmHi)
  c.ellipse(64, 61, 2.5, 3, P.warmSpec)

  // Sweeping Stardew Cedar-Terracotta Shingled Pitched Roof!
  c.rect(10, 44, 108, 6, P.woodDeep)
  c.rect(10, 44, 108, 2, P.woodSpec)
  for (let row = 0; row < 34; row += 1) {
    const y = 44 - row
    const inset = Math.round(row * 1.45)
    const rw = Math.max(12, 114 - inset * 2)
    const rx = Math.floor(64 - rw / 2)
    drawShingledRoof(c, rx, y, rw, 1, [P.shingleHi, P.shingleMid, P.shingleShade, P.shingleDeep], 811 + Math.floor(row / 6))
    // Crisp shingle course lines every 6px
    if (row % 6 === 0) c.rect(rx, y, rw, 1, P.shingleDeep)
    if (row % 6 === 5) c.rect(rx + 1, y, rw - 2, 1, P.shingleHi)
  }
  // Roof ridge peak finial with subtle cyan-lime accent
  c.rect(58, 7, 12, 4, P.woodDeep)
  c.rect(61, 4, 6, 4, P.woodHi)
  c.ellipse(64, 4, 3, 2.5, P.lime)

  c.outline(P.inkDeep, P.woodDeep, 225)
  return c
}

/**
 * Animated 4-Frame Cozy Coastal Stone-Ring Campfire Pit with Sandy Ash Hearth Bed (256x64 = 4x 64x64)
 */
function buildCampfireFrames() {
  const sheet = new Canvas(256, 64)
  let firstFrame = null

  for (let f = 0; f < 4; f += 1) {
    const c = new Canvas(64, 64)
    // Soft ground shadow & wide insulated sandy-gravel hearth pad beneath the stone fire ring (never fire on bare wood!)
    c.ellipse(32, 46, 26, 13, P.shadowMed)
    c.ellipse(32, 43, 24, 12, P.stoneDeep)
    c.ellipse(32, 43, 22, 10.5, P.creamShade) // warm sandy hearth bed
    c.ellipse(32, 43, 17, 8, P.stoneShade) // grey-brown ash bed
    c.ellipse(32, 43, 12, 5.5, P.inkSoft)

    // Back half of continuous mossy river-stone ring (behind flames!)
    const backStones = [
      [15, 38],
      [21, 34],
      [28, 32],
      [36, 32],
      [43, 34],
      [49, 38],
    ]
    for (const [sx, sy] of backStones) {
      c.ellipse(sx, sy + 1, 5, 3.5, P.stoneDeep)
      c.ellipse(sx, sy, 4.4, 3, P.stoneMid)
      c.ellipse(sx - 1, sy - 0.8, 2.2, 1.5, P.stoneHi)
    }
    // Tiny moss patches on outer river stones
    c.rect(14, 36, 3, 2, P.grassShade)
    c.rect(47, 36, 3, 2, P.grassLit)

    // Crossed charred timber logs nestled on the ash bed
    c.line(21, 45, 43, 37, P.woodDeep, 4)
    c.line(21, 37, 43, 45, P.woodShade, 4)
    c.line(23, 44, 41, 38, P.woodMid, 2)
    c.ellipse(32, 41, 7.5, 4, P.fireDeep)
    c.ellipse(32, 41, 4.5, 2.5, P.fireMid)

    // Lively 4-frame crackling pixel flame silhouette
    const sway = [0, 2, 0, -2][f]
    const tall = [0, -3, -1, -4][f]
    c.poly(
      [
        [24, 41],
        [28 + sway, 23 + tall],
        [32, 28],
        [36 - sway, 18 + tall],
        [41, 41],
      ],
      P.fireDeep,
    )
    c.poly(
      [
        [26, 41],
        [30 + sway, 24 + tall],
        [34 - sway, 21 + tall],
        [39, 41],
      ],
      P.fireMid,
    )
    c.ellipse(32 + sway * 0.5, 35 + tall * 0.3, 5.5, 7, P.fireHi)
    c.ellipse(32, 37, 3, 4, P.fireSpec)

    // Front half of continuous mossy river-stone ring (enclosing the hearth in front!)
    const frontStones = [
      [14, 44],
      [19, 49],
      [27, 52],
      [37, 52],
      [45, 49],
      [50, 44],
    ]
    for (const [sx, sy] of frontStones) {
      c.ellipse(sx, sy + 1.2, 5.2, 3.6, P.stoneDeep)
      c.ellipse(sx, sy, 4.6, 3.1, P.stoneMid)
      c.ellipse(sx - 1, sy - 0.8, 2.3, 1.5, P.stoneHi)
    }
    c.rect(25, 50, 3, 2, P.grassShade)
    c.rect(44, 48, 2, 2, P.grassLit)

    // Rising sparkling ember motes
    const e1y = 14 - ((f * 3) % 10)
    const e2y = 19 - (((f + 2) * 3) % 10)
    c.rect(28 + sway, e1y, 2, 2, P.fireHi)
    c.rect(36 - sway, e2y, 2, 2, P.fireSpec)

    c.outline(P.inkDeep, P.stoneDeep, 210)
    if (f === 0) firstFrame = c
    sheet.blit(c, f * 64, 0)
  }
  return { sheet, firstFrame }
}

/**
 * Carved Warm Stone & Moss Tree Planter Pit for Shade Oaks on Paved Brick/Plaza/Deck (64x36, groundFlat)
 */
function buildTreeBed() {
  const c = new Canvas(64, 36)
  c.ellipse(32, 21, 27, 13, P.shadowSoft)
  // Rounded carved sunlit limestone planter curb
  c.ellipse(32, 20, 26, 12, P.stoneDeep)
  c.ellipse(32, 18.5, 25, 11.5, P.stoneMid)
  c.ellipse(32, 17.5, 23.5, 10.5, P.stoneHi)
  // Rich dark garden soil interior
  c.ellipse(32, 18.5, 18, 7.5, P.bronzeDeep)
  c.ellipse(32, 18, 15.5, 6.2, P.bronzeShade)
  // Stone masonry notch ticks around curb rim
  for (const [nx, ny] of [
    [13, 17],
    [22, 9],
    [42, 9],
    [51, 17],
    [22, 27],
    [42, 27],
  ]) {
    c.rect(nx, ny, 2, 2, P.stoneShade)
  }
  // Tiny mossy grass & clover flecks tucked inside the planter curb
  c.ellipse(19, 17, 3.5, 2, P.grassMid)
  c.set(18, 16, P.grassHi)
  c.ellipse(45, 19, 3.5, 2, P.grassShade)
  c.set(44, 18, P.grassLit)
  c.set(27, 23, P.warmHi)
  c.outline(P.stoneDeep, P.stoneShade, 210)
  return c
}

/**
 * Glowing AI Agent Docking Pad on C2 West Terrace (128x96, groundFlat)
 */
function buildAgentDock() {
  const c = new Canvas(128, 96)
  // Soft shadow
  c.roundRect(8, 12, 112, 76, 16, P.shadowSoft)
  // Sunlit cream-limestone outer beveled plinth
  c.roundRect(10, 10, 108, 74, 14, P.creamHi)
  c.roundRect(12, 12, 104, 70, 12, P.creamMid)
  // Brushed dark-slate docking bay plate
  c.roundRect(18, 18, 92, 58, 10, P.slateDeep)
  c.roundRect(20, 20, 88, 54, 8, P.slateMid)
  // Glowing Electric Cyan & Acid-Lime concentric docking rings
  c.ring(64, 47, 34, 21, 0.88, P.cyan)
  c.ring(64, 47, 32, 19.5, 0.9, P.cyanHi)
  c.ring(64, 47, 20, 12.5, 0.85, P.lime)
  c.ellipse(64, 47, 14, 8.5, alpha(P.cyanHi, 65))
  // Crisp center "AI" micro emblem
  c.text('AI', 57, 43, P.limeSpec, 2, P.inkDeep)
  // 4 Corner Docking Beacon Nodes
  for (const [nx, ny] of [
    [24, 24],
    [104, 24],
    [24, 70],
    [104, 70],
  ]) {
    c.ellipse(nx, ny, 5, 4, P.inkDeep)
    c.ellipse(nx, ny, 3, 2.5, P.lime)
    c.set(nx - 1, ny - 1, P.white)
  }
  c.outline(P.inkSoft, P.creamDeep, 220)
  return c
}

/**
 * Charming Stardew Valley Wooden Village Signpost (48x64)
 */
function buildSignpost() {
  const c = new Canvas(48, 64)
  c.ellipse(25, 56, 12, 4.5, P.shadowMed)
  // Sturdy cedar vertical post
  c.rect(21, 12, 6, 44, P.woodDeep)
  c.rect(22, 12, 3, 43, P.woodMid)
  c.rect(22, 12, 1, 42, P.woodHi)
  // Top arrow sign pointing RIGHT
  c.poly(
    [
      [11, 16],
      [35, 16],
      [41, 21],
      [35, 26],
      [11, 26],
    ],
    P.woodMid,
  )
  c.rect(12, 17, 23, 2, P.woodSpec)
  c.rect(12, 24, 23, 2, P.woodShade)
  c.rect(15, 20, 16, 2, P.creamHi) // tiny painted lettering line
  // Lower arrow sign pointing LEFT
  c.poly(
    [
      [37, 30],
      [13, 30],
      [7, 35],
      [13, 40],
      [37, 40],
    ],
    P.woodMid,
  )
  c.rect(13, 31, 23, 2, P.woodHi)
  c.rect(13, 38, 23, 2, P.woodShade)
  c.rect(16, 34, 15, 2, P.limeHi)
  // Tiny grass & daisy tuft at base of post
  c.rect(17, 53, 5, 3, P.grassMid)
  c.rect(26, 54, 5, 2, P.grassLit)
  c.set(18, 52, P.warmHi)
  c.set(28, 53, P.creamHi)

  c.outline(P.inkDeep, P.woodDeep, 220)
  return c
}

/**
 * Blooming Stardew Timber Garden Flowerbox (64x36)
 */
function buildFlowerbed() {
  const c = new Canvas(64, 36)
  c.roundRect(6, 25, 54, 8, 3, P.shadowMed)
  // Warm cedar timber planter trough
  c.rect(6, 16, 52, 14, P.woodMid)
  c.rect(6, 16, 52, 3, P.woodSpec)
  c.rect(6, 27, 52, 3, P.woodDeep)
  for (const bx of [10, 31, 52]) c.rect(bx, 17, 2, 12, P.woodDeep)
  // Dark rich garden soil rim
  c.rect(8, 13, 48, 5, P.bronzeDeep)
  // Lush foliage mounds
  drawFoliage(
    c,
    [
      [16, 13, 10, 6],
      [32, 11, 13, 7],
      [48, 13, 10, 6],
    ],
    [P.grassHi, P.grassLit, P.grassMid, P.grassShade, P.grassDeep],
    977,
  )
  // Vibrant blooming flowers (daisies, marigolds, cyber-lilac & acid-lime buds!)
  const blooms = [
    [13, 10, P.warmHi, P.amber],
    [21, 12, P.creamHi, P.amber],
    [29, 8, P.lilacHi, P.lilacSpec],
    [37, 11, P.limeHi, P.lime],
    [45, 9, P.coralHi, P.warmHi],
    [52, 12, P.creamHi, P.amber],
  ]
  for (const [fx, fy, petal, center] of blooms) {
    c.set(fx, fy - 1, petal)
    c.set(fx - 1, fy, petal)
    c.set(fx + 1, fy, petal)
    c.set(fx, fy + 1, petal)
    c.set(fx, fy, center)
  }
  c.outline(P.inkDeep, P.woodDeep, 220)
  return c
}

/**
 * Rustic Stardew Cedar Garden Fence Horizontal (64x32)
 */
function buildWoodenFenceH() {
  const c = new Canvas(64, 32)
  c.roundRect(4, 24, 56, 5, 2, P.shadowSoft)
  // Upper & lower horizontal cedar rails
  c.rect(4, 11, 56, 4, P.woodMid)
  c.rect(4, 11, 56, 1, P.woodSpec)
  c.rect(4, 14, 56, 1, P.woodDeep)
  c.rect(4, 19, 56, 4, P.woodMid)
  c.rect(4, 19, 56, 1, P.woodHi)
  c.rect(4, 22, 56, 1, P.woodDeep)
  // 3 Sturdy fence posts with sunlit bevel caps
  for (const px of [5, 29, 53]) {
    c.rect(px, 6, 6, 21, P.woodDeep)
    c.rect(px + 1, 7, 4, 19, P.woodMid)
    c.rect(px + 1, 7, 2, 18, P.woodHi)
    c.rect(px + 1, 6, 4, 2, P.woodSpec)
    // Iron nail dots
    c.set(px + 2, 12, P.ink)
    c.set(px + 2, 20, P.ink)
  }
  // Tiny grass blades at post bases
  c.rect(4, 25, 4, 2, P.grassLit)
  c.rect(31, 25, 4, 2, P.grassHi)
  c.outline(P.inkDeep, P.woodDeep, 215)
  return c
}

/**
 * Builds all festival props, trees, and lighting FX sprites!
 */
export function buildAllPropsAndFx() {
  const out = {}

  const monument = buildMonumentFrames()
  out.prop_monument_frames = monument.sheet
  out.prop_monument = monument.firstFrame
  out.prop_fountain_mosaic = buildFountainMosaic()
  out.prop_welcome_gate = buildWelcomeGate()

  const campfire = buildCampfireFrames()
  out.prop_campfire_frames = campfire.sheet
  out.prop_campfire = campfire.firstFrame

  out.prop_stone_bridge = buildStoneBridge()
  out.prop_lighthouse = buildLighthouse()
  out.prop_bamboo = buildBambooCluster()
  out.prop_gazebo = buildGazebo()
  out.prop_agent_dock = buildAgentDock()
  out.prop_signpost = buildSignpost()
  out.prop_flowerbed = buildFlowerbed()
  out.prop_wooden_fence_h = buildWoodenFenceH()
  out.prop_tree_bed = buildTreeBed()

  out.prop_sakura_arch = buildSakuraArch()
  out.prop_lounge_pit = buildLoungePit()
  out.prop_coffee_truck = buildCoffeeTruck()
  out.prop_robotics_pad = buildRoboticsPad()
  out.prop_string_lights_h = buildStringLights()
  out.prop_billboard = buildBillboard()
  out.prop_fountain_heart = buildFountainHeart()
  out.prop_palm = buildPalmTree()
  out.tree_oak = buildTree('oak')
  out.tree_sakura = buildTree('sakura')

  // Architectural Acid-Lime Campus Street Lamp (32x80)
  {
    const c = new Canvas(32, 80)
    c.ellipse(18, 74, 9, 4, P.shadowMed)
    // Fluted base plinth
    c.rect(11, 66, 10, 8, P.ink)
    c.rect(12, 67, 4, 6, P.slateHi)
    // Sleek post
    c.rect(14, 22, 4, 46, P.ink)
    c.rect(15, 22, 1, 45, P.slateSpec)
    // Glowing luminaire lantern head + subtle built-in warm lime halo
    c.ellipse(16, 15, 13, 13, alpha(P.lime, 55))
    c.rect(8, 8, 16, 15, P.ink)
    c.rect(10, 10, 12, 11, P.lime)
    c.rect(12, 11, 8, 8, P.limeHi)
    c.rect(13, 12, 4, 5, P.white)
    // Cap finial
    c.rect(6, 6, 20, 3, P.inkDeep)
    c.rect(13, 3, 6, 3, P.slateHi)
    out.prop_lamp = c
  }

  // Festival Hanging Lantern Post (32x80)
  {
    const c = new Canvas(32, 80)
    c.ellipse(15, 74, 9, 4, P.shadowMed)
    c.rect(9, 14, 5, 60, P.woodDeep)
    c.rect(10, 14, 2, 59, P.woodMid)
    c.rect(7, 68, 9, 6, P.ink)
    // Curved bracket arm extending right
    c.rect(9, 12, 18, 4, P.ink)
    c.rect(24, 15, 2, 6, P.ink)
    // Glowing cyber-lilac & warm paper lantern
    c.ellipse(24, 28, 7, 8, alpha(P.lilac, 90))
    c.ellipse(24, 28, 5, 6.5, P.lilac)
    c.ellipse(24, 27, 3, 4, P.warmSpec)
    c.rect(21, 21, 6, 2, P.ink)
    c.rect(21, 34, 6, 2, P.ink)
    c.rect(24, 36, 1, 4, P.lime) // lime tassel
    out.prop_lantern_post = c
  }

  // Detailed Slatted Teak Park Bench (64x36)
  {
    const c = new Canvas(64, 36)
    c.roundRect(6, 25, 54, 8, 3, P.shadowMed)
    // Backrest slats
    c.rect(6, 5, 52, 5, P.woodHi)
    c.rect(6, 5, 52, 1, P.woodSpec)
    c.rect(6, 11, 52, 5, P.woodMid)
    // Seat slats
    c.rect(4, 18, 56, 6, P.woodHi)
    c.rect(4, 23, 56, 2, P.woodShade)
    // Cast-iron legs & curved armrests
    for (const lx of [8, 52]) {
      c.rect(lx, 5, 4, 25, P.ink)
      c.rect(lx + 1, 6, 1, 23, P.slateHi)
      c.rect(lx - 2, 15, 8, 3, P.ink)
    }
    c.outline(P.inkDeep, P.woodDeep, 220)
    out.prop_bench = c
  }

  // Helper: Crisp Stardew Sunlit Café / Sakura Garden Umbrella Table with Neat Wooden Bistro Chairs (64x64)
  const buildParasolTable = (variant) => {
    const isSpark = variant === 'spark'
    const c = new Canvas(64, 64)
    // Soft round cast shadow on plaza
    c.ellipse(34, 53, 24, 9.5, P.shadowMed)

    // Neat wooden bistro chairs tucked cleanly left & right of table (distinct backrest, cushion & slender legs!)
    // Left bistro chair (facing right)
    c.rect(11, 38, 2, 16, P.woodDeep) // tall back leg / backrest upright
    c.rect(12, 39, 2, 7, P.woodMid) // curved slatted wooden backrest
    c.rect(12, 46, 8, 3, isSpark ? P.roseHi : P.creamHi) // seat cushion
    c.rect(12, 48, 8, 2, P.woodMid) // seat frame
    c.rect(18, 50, 2, 5, P.woodDeep) // front leg
    // Right bistro chair (facing left)
    c.rect(51, 38, 2, 16, P.woodDeep)
    c.rect(50, 39, 2, 7, P.woodMid)
    c.rect(44, 46, 8, 3, isSpark ? P.roseHi : P.creamHi)
    c.rect(44, 48, 8, 2, P.woodMid)
    c.rect(44, 50, 2, 5, P.woodDeep)

    // Round sunlit cedar café pedestal table & center pole
    c.ellipse(32, 54, 7, 3.5, P.woodDeep)
    c.rect(30, 37, 4, 17, P.woodShade)
    c.rect(31, 37, 1, 16, P.woodHi)
    c.ellipse(32, 43, 14, 6.5, P.woodDeep)
    c.ellipse(32, 41, 13.5, 6, P.woodMid)
    c.ellipse(32, 40.5, 12, 5, P.woodHi)
    // Tabletop props
    if (isSpark) {
      c.rect(24, 38, 3, 4, P.creamHi) // rose tea cup
      c.set(25, 38, P.rose)
      c.rect(37, 38, 3, 4, P.creamHi)
      c.set(38, 38, P.lilac)
      c.rect(31, 36, 2, 4, P.glassHi) // tiny sakura bud vase
      c.set(31, 35, P.lilacHi)
    } else {
      c.rect(24, 38, 4, 4, P.creamHi) // iced coffee
      c.rect(25, 39, 2, 2, P.bronze)
      c.rect(34, 37, 6, 4, P.slateMid) // laptop
      c.rect(35, 38, 4, 2, P.cyanHi)
    }

    // 6-Panel Hexagonal Sunlit Garden Parasol Canopy (warm cream & sage-olive for cafe, soft sakura-pink & cream for Spark!)
    const colA = P.creamHi
    const colAShade = P.creamShade
    const colB = isSpark ? P.roseHi : P.sageHi
    const colBShade = isSpark ? P.rose : P.sage
    const cx = 32
    const cy = 22
    const rx = 25
    const ry = 17
    for (let y = cy - ry; y <= cy + ry; y += 1) {
      for (let x = cx - rx; x <= cx + rx; x += 1) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        const r = Math.hypot(dx, dy)
        if (r > 1) continue
        const ang = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)
        const segFloat = (ang / (Math.PI * 2)) * 6
        const seg = Math.floor(segFloat) % 6
        const isCream = seg % 2 === 0
        let col = isCream ? colA : colB
        const sun = -(dx * 0.5 + dy * 0.7)
        if (sun < -0.15) col = isCream ? colAShade : colBShade
        if (r > 0.88) col = mix(col, P.woodDeep, 0.28)
        const segEdge = segFloat - Math.floor(segFloat)
        if (r > 0.14 && (segEdge < 0.045 || segEdge > 0.955)) col = mix(col, P.woodDeep, 0.36)
        c.set(x, y, col)
      }
    }
    // Parasol wooden finial cap
    c.ellipse(cx, cy - 1, 3.5, 2.5, P.woodDeep)
    c.set(cx - 1, cy - 2, P.woodHi)
    c.outline(P.inkDeep, P.woodDeep, 220)
    return c
  }
  out.prop_table = buildParasolTable('cafe')
  out.prop_spark_table = buildParasolTable('spark')

  // Architectural Red-Brick Raised Planter Box (64x44)
  {
    const c = new Canvas(64, 44)
    c.roundRect(6, 33, 54, 8, 3, P.shadowMed)
    drawBrickWall(c, 6, 20, 52, 18, 91, 2)
    c.rect(4, 17, 56, 4, P.creamHi)
    c.rect(4, 20, 56, 1, P.creamDeep)
    drawFoliage(
      c,
      [
        [16, 15, 11, 8],
        [32, 13, 14, 9],
        [48, 15, 11, 8],
      ],
      [P.grassHi, P.grassLit, P.grassMid, P.grassShade, P.grassDeep],
      944,
    )
    c.rect(15, 12, 2, 2, P.lilacHi)
    c.rect(31, 10, 2, 2, P.warmHi)
    c.rect(45, 13, 2, 2, P.creamHi)
    c.outline(P.inkDeep, P.brickDeep, 220)
    out.prop_planter = c
  }

  // Soft Matte Woven-Fabric Stardew Lounge Cushion Pouf (48x36 — zero glossy jelly-rock highlight!)
  {
    const c = new Canvas(48, 36)
    c.ellipse(25, 28, 18, 6, P.shadowMed)
    const fabDeep = P.lilacDeep
    const fabShade = P.lilacShade
    const fabMid = mix(P.lilac, P.rose, 0.25)
    const fabSoft = mix(P.lilac, P.creamMid, 0.25)
    // Soft slumped woven linen beanbag silhouette
    c.ellipse(24, 22, 16.5, 9.5, fabDeep)
    c.ellipse(24, 20.5, 15.5, 8.2, fabShade)
    c.ellipse(22, 17, 13, 7, fabMid)
    c.ellipse(20, 14.5, 8.5, 4.8, fabSoft)
    // Subtle matte woven linen texture dither (NO glossy specular blob!)
    for (let y = 11; y <= 27; y += 2) {
      for (let x = 11; x <= 37; x += 3) {
        const px = c.get(x, y)
        if (px[3] > 200) c.set(x, y, mix(px, fabShade, 0.22))
      }
    }
    // Cozy cream stitched piping seam & tufted button center
    c.line(13, 21, 35, 22, P.creamShade, 1)
    c.rect(23, 16, 2, 2, P.woodShade)
    c.outline(P.inkDeep, fabDeep, 220)
    out.prop_beanbag = c
  }

  // Charming Shenzhen Bay Harbor Sailboat (96x80)
  {
    const c = new Canvas(96, 80)
    // Shimmering water wake & reflection beneath hull
    c.ellipse(48, 67, 36, 7, alpha(P.cyanDark, 145))
    c.rect(20, 68, 56, 2, alpha(P.white, 175))
    c.rect(26, 71, 44, 1, alpha(P.cyanSpec, 145))
    // Sleek Cream & Opening Indigo Sailboat Hull
    c.poly(
      [
        [14, 54],
        [82, 54],
        [72, 66],
        [24, 66],
      ],
      P.creamHi,
    )
    c.poly(
      [
        [18, 60],
        [78, 60],
        [72, 66],
        [24, 66],
      ],
      P.indigo,
    )
    c.rect(18, 59, 60, 2, P.lime) // acid-lime waterline stripe!
    // Teak deck rim & small cabin
    c.rect(18, 52, 60, 3, P.woodMid)
    c.roundRect(30, 45, 24, 8, 3, P.cream)
    c.rect(35, 47, 6, 4, P.cyanHi)
    c.rect(44, 47, 6, 4, P.cyanHi)
    // Tall aluminum mast
    c.rect(47, 8, 3, 46, P.slateHi)
    c.rect(48, 8, 1, 46, P.white)
    // Billowing sunlit Cream Mainsail (left) + Acid-Lime Jib Sail (right)!
    c.poly(
      [
        [46, 12],
        [46, 48],
        [18, 48],
      ],
      P.creamHi,
    )
    c.poly(
      [
        [46, 12],
        [34, 30],
        [18, 48],
        [28, 48],
      ],
      P.creamShade,
    )
    c.rect(28, 36, 18, 4, P.lilac) // playful lilac sail stripe!
    c.poly(
      [
        [51, 16],
        [76, 49],
        [51, 49],
      ],
      P.limeHi,
    )
    c.poly(
      [
        [51, 34],
        [76, 49],
        [51, 49],
      ],
      P.lime,
    )
    // Tiny top wind pennant
    c.poly(
      [
        [48, 8],
        [38, 11],
        [48, 13],
      ],
      P.coral,
    )
    c.outline(P.inkDeep, P.indigoDeep, 220)
    out.prop_sailboat = c
  }

  // --- PERIMETER FOREST & POCKET PARK STORYTELLING PROPS (Stardew Pelican Town Perimeter) ---

  // 1. Lush Layered Coastal Pine Tree (80x112) — frames north/west/east woodlands alongside Oaks & Sakuras
  {
    const c = new Canvas(80, 112)
    c.ellipse(42, 100, 26, 9, P.shadowMed)
    // Warm sturdy conifer trunk with flared base
    c.rect(35, 76, 10, 23, P.woodDeep)
    c.rect(36, 76, 6, 22, P.woodShade)
    c.rect(37, 76, 3, 21, P.woodMid)
    // 4 staggered layered conifer bough tiers (rich cool emerald-teal shadow -> sunlit golden-pine tips!)
    const pineDeep = mix(P.grassDeep, P.cyanDark, 0.28)
    const pineShade = mix(P.grassShade, P.grassDeep, 0.35)
    const pineMid = mix(P.grassMid, P.grassShade, 0.25)
    const pineHi = mix(P.grassLit, P.grassMid, 0.15)
    const pineTip = P.grassHi
    const tiers = [
      { cy: 76, w: 32, h: 24 },
      { cy: 58, w: 27, h: 23 },
      { cy: 40, w: 21, h: 22 },
      { cy: 23, w: 14, h: 19 },
    ]
    for (const [ti, tier] of tiers.entries()) {
      const topY = tier.cy - tier.h
      const botY = tier.cy + 4
      // Deep shadow scalloped skirt
      c.poly(
        [
          [40, topY],
          [40 - tier.w, botY],
          [40 + tier.w, botY],
        ],
        pineDeep,
      )
      // Mid conifer body with jagged bough scallops
      for (let y = topY + 2; y <= botY; y += 1) {
        const prog = (y - topY) / Math.max(1, botY - topY)
        const half = Math.round(tier.w * prog)
        for (let x = 40 - half; x <= 40 + half; x += 1) {
          const scallop = Math.sin((x - 40) * 0.55 + ti * 1.4) * 2.2
          if (y > botY - 2 && scallop < -0.5) continue
          const nx = (x - 40) / Math.max(1, half)
          const h = hash2(x, y, 2210 + ti * 31)
          let col = pineMid
          if (nx < -0.15 && prog < 0.72) col = h > 0.45 ? pineHi : pineMid
          else if (nx > 0.35 || prog > 0.82) col = pineShade
          if (nx < -0.35 && prog < 0.48 && h > 0.55) col = pineTip
          if (y >= botY - 1) col = pineDeep
          c.set(x, y, col)
        }
      }
      // Subtle needle tuft highlights along sunlit left boughs
      for (let i = 0; i < 6; i += 1) {
        const hx = 40 - Math.round((i + 1) * (tier.w / 7))
        const hy = topY + Math.round(((i + 1.5) / 7) * (botY - topY))
        if (c.get(hx, hy)[3] > 200) c.rect(hx, hy, 2, 2, pineTip)
      }
    }
    c.outline(P.grassDeep, pineDeep, 200)
    out.tree_pine = c
  }

  // 2. Mossy Dry-Stone Village Boundary Wall (64x36) — anchors northern skyline & west art pocket park
  {
    const c = new Canvas(64, 36)
    c.roundRect(1, 26, 62, 8, 3, P.shadowMed)
    // Lower stone masonry body
    c.roundRect(2, 10, 60, 21, 3, P.stoneDeep)
    for (let y = 11; y < 30; y += 1) {
      const row = Math.floor((y - 11) / 6)
      const shift = (row % 2) * 7
      for (let x = 3; x < 61; x += 1) {
        const bx = (x + shift) % 14
        const cell = Math.floor((x + shift) / 14)
        const hv = hash2(cell, row, 3104)
        let col = hv > 0.65 ? P.stoneHi : hv < 0.25 ? P.stoneShade : P.stoneMid
        if ((y - 11) % 6 === 5 || bx === 13) col = P.stoneDeep
        else if ((y - 11) % 6 === 0) col = mix(col, P.stoneSpec, 0.35)
        c.set(x, y, col)
      }
    }
    // Sunlit warm capstone coping slabs along top
    for (let sx = 2; sx < 60; sx += 15) {
      c.roundRect(sx, 7, 14, 6, 2, P.stoneHi)
      c.rect(sx + 1, 7, 12, 2, P.stoneSpec)
      c.rect(sx + 1, 12, 12, 1, P.stoneShade)
    }
    // Creeping emerald moss drapes & tiny meadow flowers hugging the stones
    c.ellipse(14, 13, 6, 3, P.grassShade)
    c.ellipse(13, 12, 4.5, 2, P.grassLit)
    c.ellipse(46, 12, 7, 3, P.grassShade)
    c.ellipse(45, 11, 5, 2, P.grassHi)
    c.ellipse(29, 28, 5, 2.5, P.grassMid)
    c.rect(28, 26, 2, 2, P.warmHi)
    c.rect(52, 27, 2, 2, P.lilacHi)
    c.outline(P.inkWarm, P.stoneDeep, 215)
    out.prop_stone_wall_h = c
  }

  // 3. Flowering Stardew Garden Hedgerow (64x36) — lush sculpted shrub border with coral/cream blossoms
  {
    const c = new Canvas(64, 36)
    c.ellipse(32, 29, 29, 6, P.shadowMed)
    drawFoliage(
      c,
      [
        [13, 21, 11, 9],
        [25, 18, 12, 10],
        [39, 18, 12, 10],
        [51, 21, 11, 9],
        [32, 23, 22, 8],
      ],
      [P.grassHi, P.grassLit, P.grassMid, P.grassShade, P.grassDeep],
      4107,
    )
    // Delicate garden blossoms dotted across the sunlit top of the hedge
    const blooms = [
      [11, 16, P.creamHi],
      [21, 13, P.coralHi],
      [28, 17, P.warmHi],
      [37, 12, P.lilacSpec],
      [44, 16, P.creamHi],
      [53, 18, P.coralHi],
    ]
    for (const [bx, by, col] of blooms) {
      c.rect(bx, by, 3, 2, col)
      c.set(bx + 1, by - 1, P.white)
    }
    c.outline(P.grassDeep, P.grassShade, 200)
    out.prop_hedge_h = c
  }

  // 4. NW Sakura Picnic Glade Woven Blanket (96x64, groundFlat) — gingham mat + tea flask + snacks + cushion!
  {
    const c = new Canvas(96, 64)
    c.roundRect(6, 10, 86, 48, 6, P.shadowSoft)
    // Fringed cream woven border
    c.roundRect(5, 8, 86, 48, 5, P.creamShade)
    c.roundRect(7, 10, 82, 44, 4, P.creamHi)
    // Warm terracotta & coral gingham check pattern
    for (let y = 12; y < 52; y += 1) {
      for (let x = 9; x < 87; x += 1) {
        const gx = Math.floor((x - 9) / 8) % 2
        const gy = Math.floor((y - 12) / 8) % 2
        const col =
          gx === 0 && gy === 0
            ? P.creamHi
            : gx === 1 && gy === 1
              ? P.coral
              : mix(P.coralHi, P.creamHi, 0.35)
        c.set(x, y, col)
      }
    }
    // Woven corner tassels along left & right edges
    for (let ty = 13; ty <= 49; ty += 6) {
      c.rect(3, ty, 3, 2, P.creamMid)
      c.rect(90, ty, 3, 2, P.creamMid)
    }
    // Cozy lilac floor cushion on left
    c.ellipse(24, 34, 11, 8, P.lilacShade)
    c.ellipse(23, 32, 9.5, 6.5, P.lilac)
    c.ellipse(21, 30, 5.5, 3.5, P.lilacHi)
    // Wooden bento & pour-over tray in center
    c.roundRect(42, 24, 24, 16, 3, P.woodDeep)
    c.roundRect(43, 25, 22, 14, 2, P.woodHi)
    // Ceramic matcha/coffee mug + croissant + mint thermos
    c.roundRect(46, 27, 6, 7, 2, P.creamHi)
    c.rect(47, 28, 4, 2, P.woodMid)
    c.ellipse(57, 32, 4.5, 3, P.warmMid)
    c.ellipse(57, 31, 3, 1.8, P.warmHi)
    c.roundRect(69, 20, 7, 14, 2, P.cyanShade)
    c.rect(70, 21, 3, 11, P.cyanHi)
    c.rect(70, 18, 5, 3, P.creamHi)
    // Open pixel sketchbook / laptop corner on lower right
    c.roundRect(62, 39, 16, 10, 2, P.slateDeep)
    c.rect(64, 40, 12, 8, P.creamHi)
    c.rect(65, 42, 6, 2, P.lime)
    c.rect(65, 45, 9, 1, P.indigoHi)
    c.outline(P.inkWarm, P.brickShade, 200)
    out.prop_picnic_blanket = c
  }

  // 5. Mossy Carved Stone Zen Garden Toro Lantern (32x52) — illuminates East Bamboo Trail & Koi Creek!
  {
    const c = new Canvas(32, 52)
    c.ellipse(16, 46, 10, 4, P.shadowMed)
    // Wide mossy granite plinth & pillar
    c.roundRect(8, 39, 16, 7, 2, P.stoneDeep)
    c.roundRect(9, 38, 14, 6, 2, P.stoneMid)
    c.rect(10, 38, 12, 2, P.stoneHi)
    c.rect(12, 26, 8, 13, P.stoneMid)
    c.rect(13, 26, 3, 13, P.stoneHi)
    c.rect(18, 26, 2, 13, P.stoneShade)
    // Glowing lantern fire-box chamber
    c.roundRect(8, 15, 16, 12, 2, P.stoneDeep)
    c.rect(10, 17, 12, 8, P.warmMid)
    c.rect(11, 18, 10, 6, P.warmHi)
    c.rect(13, 19, 6, 4, P.warmSpec)
    // Carved stone lattice bars
    c.rect(15, 17, 2, 8, P.stoneDeep)
    c.rect(10, 20, 12, 1, P.stoneDeep)
    // Curved pagoda stone cap roof + lotus finial + moss tuft
    c.poly(
      [
        [16, 6],
        [4, 16],
        [28, 16],
      ],
      P.stoneMid,
    )
    c.poly(
      [
        [16, 7],
        [6, 15],
        [18, 15],
      ],
      P.stoneHi,
    )
    c.rect(5, 15, 22, 2, P.stoneDeep)
    c.ellipse(16, 6, 3, 2.5, P.stoneSpec)
    c.ellipse(11, 13, 3.5, 2, P.grassLit)
    c.ellipse(21, 39, 3, 2, P.grassMid)
    c.outline(P.inkWarm, P.stoneDeep, 220)
    out.prop_zen_lantern = c
  }

  // 6. Cozy Harbor Timber Barrels, Coffee Crates & Herb Pot (56x44) — SW & SE Boardwalk storytelling
  {
    const c = new Canvas(56, 44)
    c.ellipse(28, 37, 24, 6, P.shadowMed)
    // Back wooden coffee-bean crate
    c.roundRect(6, 13, 22, 22, 2, P.woodDeep)
    c.rect(8, 15, 18, 18, P.woodMid)
    c.rect(8, 15, 18, 4, P.woodHi)
    c.rect(8, 22, 18, 2, P.woodDeep)
    c.rect(8, 29, 18, 2, P.woodDeep)
    c.line(9, 16, 24, 31, P.woodShade, 2)
    // Oak harbor barrel with dark iron hoops
    c.roundRect(24, 15, 18, 22, 5, P.woodDeep)
    c.roundRect(25, 16, 16, 20, 4, P.woodMid)
    c.rect(27, 17, 5, 18, P.woodHi)
    c.rect(25, 20, 16, 2, P.slateDeep)
    c.rect(25, 30, 16, 2, P.slateDeep)
    c.ellipse(33, 17, 7, 2.5, P.woodSpec)
    // Terracotta potted rosemary/flowers perched beside barrel
    c.poly(
      [
        [41, 26],
        [51, 26],
        [49, 36],
        [43, 36],
      ],
      P.brickMid,
    )
    c.rect(40, 24, 12, 3, P.brickHi)
    c.ellipse(46, 21, 6, 4.5, P.grassShade)
    c.ellipse(45, 19, 5, 3.5, P.grassLit)
    c.rect(44, 17, 2, 2, P.warmHi)
    c.rect(48, 19, 2, 2, P.coralHi)
    // Coiled coastal hemp rope resting in front
    c.ellipse(18, 34, 7, 3.5, P.creamShade)
    c.ellipse(18, 33, 5, 2.2, P.creamHi)
    c.ellipse(18, 33, 2, 1, P.woodDeep)
    c.outline(P.inkWarm, P.woodDeep, 215)
    out.prop_barrel_crates = c
  }

  // --- LIGHTING & VOLUMETRIC FX ---
  const glows = [
    ['fx_glow_lime', [221, 249, 0]],
    ['fx_glow_lilac', [230, 160, 230]],
    ['fx_glow_cyan', [0, 179, 250]],
    ['fx_glow_warm', [255, 224, 148]],
  ]
  for (const [name, [r, g, b]] of glows) {
    const c = new Canvas(128, 128)
    for (let y = 0; y < 128; y += 1) {
      for (let x = 0; x < 128; x += 1) {
        const d = Math.hypot(x - 64, y - 64) / 64
        if (d < 1) {
          const falloff = Math.pow(1 - d, 2.1)
          c.replace(x, y, [r, g, b, Math.round(falloff * 195)])
        }
      }
    }
    out[name] = c
  }

  // Soft Angled Volumetric Stage Spotlight Cone (96x160)
  {
    const c = new Canvas(96, 160)
    for (let y = 0; y < 160; y += 1) {
      const v = y / 159 // 0 at fixture top -> 1 at floor
      const halfW = 6 + v * 40
      const centerX = 48
      const verticalFade = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.85) * (1 - v * 0.65)
      for (let x = 0; x < 96; x += 1) {
        const dx = Math.abs(x - centerX) / halfW
        if (dx < 1) {
          const edge = Math.pow(1 - dx * dx, 1.7)
          const shimmer = 0.88 + 0.12 * Math.sin(y * 0.25 + x * 0.15)
          const a = Math.round(edge * verticalFade * shimmer * 135)
          // Blend warm white core -> soft acid-lime outer halo
          const r = Math.round(230 + (1 - dx) * 25)
          const g = Math.round(249 + (1 - dx) * 6)
          const b = Math.round(60 + (1 - dx) * 165)
          c.replace(x, y, [r, g, b, Math.min(255, a)])
        }
      }
    }
    out.fx_spotlight_beam = c
  }

  // 6-Frame Ambient Particles Spritesheet (96x16 = 6 frames of 16x16)
  // Frame 0: Lilac sakura petal | Frame 1: Acid-lime spark diamond | Frame 2: Warm cream dust puff
  // Frame 3: Tiny glowing heart | Frame 4: Golden daylight butterfly | Frame 5: Warm evening firefly
  {
    const c = new Canvas(96, 16)
    // Frame 0 (0..15): Lilac sakura petal
    c.ellipse(8, 8, 3.5, 2, P.lilac)
    c.rect(6, 7, 3, 2, P.lilacSpec)
    c.set(11, 8, P.lilacShade)
    // Frame 1 (16..31): Acid-lime diamond spark
    c.rect(23, 4, 2, 8, P.lime)
    c.rect(20, 7, 8, 2, P.lime)
    c.rect(22, 6, 4, 4, P.limeHi)
    c.rect(23, 7, 2, 2, P.white)
    // Frame 2 (32..47): Soft warm cream dust puff
    c.ellipse(40, 8, 4.5, 3.5, alpha(P.creamHi, 150))
    c.ellipse(39, 7, 2.5, 2, alpha(P.white, 210))
    // Frame 3 (48..63): Tiny floating pixel heart!
    drawPixelHeart(c, 56, 8, 1, P.lilacSpec, P.lilac, P.lilacShade)
    // Frame 4 (64..79): Golden Stardew daylight butterfly!
    c.ellipse(69, 6, 3, 2.5, P.amberHi)
    c.ellipse(75, 6, 3, 2.5, P.amberHi)
    c.ellipse(69, 10, 2.2, 2, P.gold)
    c.ellipse(75, 10, 2.2, 2, P.gold)
    c.set(68, 5, P.warmSpec)
    c.set(76, 5, P.warmSpec)
    c.rect(71, 5, 2, 6, P.inkDeep)
    // Frame 5 (80..95): Warm glowing evening firefly!
    c.ellipse(88, 8, 6, 6, alpha(P.lime, 65))
    c.ellipse(88, 8, 3.5, 3.5, alpha(P.warmHi, 150))
    c.rect(87, 7, 2, 2, P.white)
    out.fx_particles = c
  }

  return out
}
