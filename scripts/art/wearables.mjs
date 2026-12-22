import { Canvas, P, alpha } from './canvas.mjs'

/**
 * Generates crisp 32x32 procedural pixel sprites for wearable HATS and HANDHELD items!
 * These are rendered live on top of walking avatars in Phaser AND shown in Pocket & Polaroid cards.
 */
export function buildAllWearables() {
  const out = {}

  // --- HATS (anchored neatly on avatar head) ---

  // 1. Glowing Mini-TV Helmet (Signature Oddities Gacha secret drop!)
  {
    const c = new Canvas(32, 32)
    // Cute twin V-antennas
    c.line(12, 8, 8, 3, P.inkDeep, 2)
    c.line(20, 8, 24, 3, P.inkDeep, 2)
    c.ellipse(8, 3, 2, 2, P.lime)
    c.ellipse(24, 3, 2, 2, P.sakura)
    // Retro cream CRT casing
    c.roundRect(6, 7, 20, 17, 3, P.creamMid)
    c.rect(7, 8, 18, 3, P.creamHi)
    c.stroke(6, 7, 20, 17, P.inkDeep)
    // Glowing acid-lime screen with smiling face!
    c.rect(9, 10, 14, 11, P.inkDeep)
    c.rect(10, 11, 12, 9, P.limeHi)
    c.rect(10, 11, 12, 2, P.limeSpec)
    // Happy pixel eyes & smile
    c.rect(12, 13, 2, 2, P.inkDeep)
    c.rect(18, 13, 2, 2, P.inkDeep)
    c.rect(14, 17, 4, 1, P.inkDeep)
    c.set(13, 16, P.inkDeep)
    c.set(18, 16, P.inkDeep)
    c.outline(P.inkDeep, P.ink, 210)
    out.hat_tv_helmet = c
  }

  // 2. Sakura Cat Ears Headband
  {
    const c = new Canvas(32, 32)
    // Headband arc
    c.rect(9, 18, 14, 3, P.sakuraShade)
    c.stroke(9, 18, 14, 3, P.inkDeep)
    // Left ear
    c.poly(
      [
        [7, 19],
        [9, 9],
        [15, 17],
      ],
      P.sakura,
    )
    c.poly(
      [
        [9, 17],
        [10, 12],
        [13, 17],
      ],
      P.sakuraSpec,
    )
    // Right ear
    c.poly(
      [
        [25, 19],
        [23, 9],
        [17, 17],
      ],
      P.sakura,
    )
    c.poly(
      [
        [23, 17],
        [22, 12],
        [19, 17],
      ],
      P.sakuraSpec,
    )
    c.outline(P.inkDeep, P.ink, 210)
    out.hat_cat_ears = c
  }

  // 3. Neon Pixel Shades (8-bit sunglasses)
  {
    const c = new Canvas(32, 32)
    c.rect(6, 15, 20, 2, P.inkDeep)
    c.rect(7, 16, 7, 5, P.inkDeep)
    c.rect(18, 16, 7, 5, P.inkDeep)
    c.rect(14, 16, 4, 2, P.inkDeep)
    // Crisp lime pixel lens glare
    c.rect(8, 17, 2, 2, P.lime)
    c.set(10, 19, P.limeSpec)
    c.rect(19, 17, 2, 2, P.lime)
    c.set(21, 19, P.limeSpec)
    out.hat_pixel_shades = c
  }

  // 4. Lucky Pond Frog Knit Cap
  {
    const c = new Canvas(32, 32)
    // Two big frog eye bumps on top!
    c.ellipse(11, 12, 4, 4, P.grassLit)
    c.ellipse(21, 12, 4, 4, P.grassLit)
    c.ellipse(11, 11, 2.5, 2.5, P.white)
    c.ellipse(21, 11, 2.5, 2.5, P.white)
    c.rect(11, 11, 2, 2, P.inkDeep)
    c.rect(20, 11, 2, 2, P.inkDeep)
    // Cozy dome beanie
    c.roundRect(7, 13, 18, 9, 4, P.grassMid)
    c.rect(8, 14, 16, 3, P.grassHi)
    c.rect(7, 20, 18, 3, P.grassDeep)
    c.outline(P.inkDeep, P.ink, 210)
    out.hat_frog_cap = c
  }

  // 5. Pixel Arcade Crown
  {
    const c = new Canvas(32, 32)
    c.poly(
      [
        [7, 21],
        [7, 11],
        [12, 16],
        [16, 9],
        [20, 16],
        [25, 11],
        [25, 21],
      ],
      P.gold,
    )
    c.rect(8, 18, 16, 3, P.amberDeep)
    c.rect(9, 18, 14, 1, P.warmSpec)
    // Crown jewels
    c.rect(15, 14, 2, 2, P.sakura)
    c.rect(10, 18, 2, 2, P.cyanHi)
    c.rect(20, 18, 2, 2, P.lime)
    c.outline(P.inkDeep, P.ink, 210)
    out.hat_arcade_crown = c
  }

  // 6. Sakura Blossom Hairpin
  {
    const c = new Canvas(32, 32)
    c.ellipse(19, 15, 4, 3, P.sakura)
    c.ellipse(23, 13, 3.5, 3, P.sakuraHi)
    c.ellipse(23, 17, 3.5, 3, P.sakura)
    c.ellipse(19, 12, 3.5, 3, P.sakuraHi)
    c.ellipse(21, 15, 2, 2, P.warmSpec)
    c.outline(P.inkDeep, P.ink, 210)
    out.hat_sakura_pin = c
  }

  // 7. Amber DJ Headphones
  {
    const c = new Canvas(32, 32)
    // Over-head band
    c.rect(8, 11, 16, 3, P.indigo)
    c.rect(9, 11, 14, 1, P.indigoHi)
    c.rect(6, 13, 3, 7, P.indigo)
    c.rect(23, 13, 3, 7, P.indigo)
    // Plush amber earcups
    c.roundRect(4, 17, 5, 8, 2, P.amberHi)
    c.roundRect(23, 17, 5, 8, 2, P.amberHi)
    c.rect(5, 19, 2, 4, P.warmSpec)
    c.rect(25, 19, 2, 4, P.warmSpec)
    c.outline(P.inkDeep, P.ink, 210)
    out.hat_headphones = c
  }

  // --- HANDHELD ITEMS (rendered beside avatar hand while strolling!) ---

  // 8. Steaming Coffee Cup / Iced Latte
  {
    const c = new Canvas(32, 32)
    // Rising steam wisps
    c.rect(14, 5, 2, 4, alpha(P.white, 215))
    c.rect(18, 4, 2, 5, alpha(P.white, 195))
    // Cup lid
    c.rect(10, 11, 12, 3, P.creamHi)
    // Cup body with warm terracotta sleeve
    c.rect(11, 14, 10, 13, P.cream)
    c.rect(11, 17, 10, 6, P.amber)
    c.rect(14, 19, 4, 2, P.lime)
    c.outline(P.inkDeep, P.ink, 210)
    out.item_coffee_cup = c
  }

  // 9. Sparkling Matcha Cup
  {
    const c = new Canvas(32, 32)
    // Straw
    c.line(18, 12, 21, 5, P.sakura, 2)
    // Clear cup + vivid matcha gradient
    c.rect(10, 12, 12, 3, P.creamHi)
    c.rect(11, 15, 10, 12, P.grassHi)
    c.rect(11, 20, 10, 7, P.grassMid)
    c.rect(12, 16, 3, 3, P.white)
    c.outline(P.inkDeep, P.ink, 210)
    out.item_matcha_cup = c
  }

  // 10. 7-inch Lo-Fi Vinyl Disc
  {
    const c = new Canvas(32, 32)
    c.ellipse(16, 17, 9, 9, P.ink)
    c.ring(16, 17, 7, 7, 0.82, P.slateHi)
    c.ellipse(16, 17, 3.5, 3.5, P.lilac)
    c.set(16, 17, P.creamHi)
    c.rect(11, 11, 2, 2, P.cyanHi)
    c.outline(P.inkDeep, P.ink, 210)
    out.item_vinyl_disc = c
  }

  // 11. SnapBox Instant Pixel Camera
  {
    const c = new Canvas(32, 32)
    c.roundRect(7, 11, 18, 13, 3, P.creamHi)
    c.rect(8, 15, 16, 3, P.coral)
    c.ellipse(16, 17, 4.5, 4.5, P.inkDeep)
    c.ellipse(16, 17, 3, 3, P.cyanHi)
    c.set(15, 16, P.white)
    c.rect(20, 12, 3, 2, P.amberHi)
    c.outline(P.inkDeep, P.ink, 210)
    out.item_pixel_camera = c
  }

  // 12. PopTown Sparkler Wand
  {
    const c = new Canvas(32, 32)
    c.line(16, 28, 16, 14, P.woodHi, 2)
    // Radiant pixel star spark!
    c.ellipse(16, 12, 7, 7, alpha(P.lime, 110))
    c.rect(15, 5, 2, 14, P.limeHi)
    c.rect(9, 11, 14, 2, P.limeHi)
    c.line(11, 7, 21, 17, P.warmSpec, 2)
    c.line(21, 7, 11, 17, P.sakuraHi, 2)
    c.rect(15, 11, 2, 2, P.white)
    out.item_sparkler = c
  }

  // 13. Debugging Rubber Duck
  {
    const c = new Canvas(32, 32)
    // Body
    c.ellipse(16, 21, 7, 5, P.gold)
    c.ellipse(15, 19, 4, 2.5, P.warmSpec)
    // Head
    c.ellipse(19, 13, 5, 4.5, P.goldHi)
    // Orange beak & cute eye
    c.rect(23, 13, 4, 3, P.coral)
    c.rect(20, 12, 2, 2, P.inkDeep)
    c.outline(P.inkDeep, P.ink, 210)
    out.item_rubber_duck = c
  }

  // 14. Handmade Perler Bead Keychain Charm (default sprite when custom bead isn't set)
  {
    const c = new Canvas(32, 32)
    // Silver keychain ring
    c.ring(16, 8, 3.5, 3.5, 0.55, P.creamMid)
    // Pixel bead heart charm
    const rows = [
      [11, 13, P.sakura],
      [13, 13, P.sakura],
      [17, 13, P.sakura],
      [19, 13, P.sakura],
      [9, 15, P.sakura],
      [11, 15, P.lime],
      [13, 15, P.cyanHi],
      [15, 15, P.sakuraHi],
      [17, 15, P.amberHi],
      [19, 15, P.lime],
      [21, 15, P.sakura],
      [11, 17, P.sakura],
      [13, 17, P.sakuraHi],
      [15, 17, P.cyanHi],
      [17, 17, P.sakuraHi],
      [19, 17, P.sakura],
      [13, 19, P.sakura],
      [15, 19, P.lime],
      [17, 19, P.sakura],
      [15, 21, P.sakura],
    ]
    for (const [bx, by, col] of rows) {
      c.rect(bx, by, 2, 2, col)
    }
    c.outline(P.inkDeep, P.ink, 210)
    out.item_bead_charm = c
  }

  // 15. Handmade Glazed Ceramic Clay Friend
  {
    const c = new Canvas(32, 32)
    // Cute plump glazed pottery cat-mug
    c.ellipse(16, 19, 8, 7, P.brickHi)
    c.ellipse(12, 12, 2.5, 3.5, P.brickHi)
    c.ellipse(20, 12, 2.5, 3.5, P.brickHi)
    // Glossy ceramic specular shine
    c.rect(11, 16, 2, 4, P.creamHi)
    // Cute smiling face
    c.rect(13, 18, 2, 2, P.inkDeep)
    c.rect(18, 18, 2, 2, P.inkDeep)
    c.rect(15, 21, 3, 1, P.inkDeep)
    c.rect(11, 20, 2, 1, P.sakura)
    c.rect(20, 20, 2, 1, P.sakura)
    c.outline(P.inkDeep, P.ink, 210)
    out.item_clay_friend = c
  }

  return out
}
