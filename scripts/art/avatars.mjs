import { Canvas, P, alpha, hex, mix } from './canvas.mjs'

// Diverse, warm Stardew-style sunlit skin tone ramps [hi, mid, shade, cheek]
const SKIN = {
  peach: [hex('#FFEAD4'), hex('#F6C8A0'), hex('#CE936B'), hex('#F09582', 145)],
  ivory: [hex('#FFF0DF'), hex('#F8D6BA'), hex('#D4A383'), hex('#F29E94', 140)],
  honey: [hex('#F7D2A8'), hex('#DFAC7B'), hex('#B37D52'), hex('#DF826B', 135)],
  warmTan: [hex('#E6B78A'), hex('#C89062'), hex('#96633F'), hex('#C9705C', 130)],
  chestnut: [hex('#C98F68'), hex('#A46A47'), hex('#75452D'), hex('#B56352', 125)],
}

/**
 * 13 Expressive Stardew-Quality 32×48 Avatars (4-dir × 4-frame = 128×192)
 * - 12 Playable Characters (hacker_lime .. robot_mint)
 * - 1 Special Holo AI Agent (agent_holo)
 * Distinct hair silhouettes, layered outfits, cozy accessories, expressive front faces,
 * and cute natural 3/4 side-profile eyes.
 */
export const AVATARS = [
  // --- 6 CORE PLAYABLE AVATARS ---
  {
    id: 'hacker_lime',
    outfit: 'hoodie',
    hairStyle: 'spiky',
    accessory: 'headphones',
    skin: SKIN.peach,
    eyeColor: hex('#2E4226'),
    hair: [hex('#474D61'), hex('#2A2F3D'), hex('#181B26')],
    hairStreak: P.lime,
    top: [P.limeHi, P.lime, P.limeShade],
    pants: [P.slateMid, P.ink],
    shoes: [P.creamHi, P.lime],
    accent: P.ink,
  },
  {
    id: 'founder_lilac',
    outfit: 'trench',
    hairStyle: 'bob',
    accessory: 'pin',
    skin: SKIN.ivory,
    eyeColor: hex('#4F2B57'),
    hair: [hex('#7E506A'), hex('#543147'), hex('#321C2B')],
    top: [P.lilacHi, P.lilac, P.lilacShade],
    pants: [P.slateMid, P.ink],
    shoes: [P.ink, P.lilacShade],
    accent: P.creamHi,
  },
  {
    id: 'builder_cyan',
    outfit: 'jacket',
    hairStyle: 'cap',
    accessory: 'backpack',
    skin: SKIN.honey,
    eyeColor: hex('#1C4B66'),
    hair: [hex('#875D3F'), hex('#5E3C26'), hex('#3A2315')],
    cap: [P.cyanHi, P.cyan, P.cyanDeep],
    top: [P.cyanHi, P.cyan, P.cyanDeep],
    pants: [P.slateMid, P.slateDeep],
    shoes: [P.creamHi, P.cyan],
    accent: P.creamHi,
  },
  {
    id: 'designer_indigo',
    outfit: 'blazer',
    hairStyle: 'parted',
    accessory: 'glasses',
    skin: SKIN.peach,
    eyeColor: hex('#2C2F66'),
    hair: [hex('#424B6B'), hex('#262C42'), hex('#151928')],
    top: [P.indigoHi, P.indigo, P.indigoDeep],
    pants: [P.cream, P.creamShade],
    shoes: [P.bronze, P.bronzeDeep],
    accent: P.lilacHi,
  },
  {
    id: 'maker_amber',
    outfit: 'vest',
    hairStyle: 'wavy',
    accessory: 'goggles',
    skin: SKIN.warmTan,
    eyeColor: hex('#593418'),
    hair: [hex('#875036'), hex('#5B3220'), hex('#361C11')],
    top: [P.amberHi, P.amber, P.amberDeep],
    pants: [P.slateMid, P.ink],
    shoes: [P.bronzeHi, P.bronzeDeep],
    accent: P.cyanHi,
  },
  {
    id: 'explorer_coral',
    outfit: 'windbreaker',
    hairStyle: 'ponytail',
    accessory: 'sling',
    skin: SKIN.honey,
    eyeColor: hex('#5E2B24'),
    hair: [hex('#8F593E'), hex('#613726'), hex('#3B1F14')],
    top: [P.coralHi, P.coral, P.coralDeep],
    pants: [P.inkSoft, P.ink],
    shoes: [P.creamHi, P.coral],
    accent: P.lime,
  },

  // --- 6 CHARMING NEW PLAYABLE AVATARS ---
  {
    id: 'researcher_sage',
    outfit: 'cardigan',
    hairStyle: 'bun',
    accessory: 'glasses',
    skin: SKIN.ivory,
    eyeColor: hex('#2C4F38'),
    hair: [hex('#594138'), hex('#382620'), hex('#1F1412')],
    top: [P.sageHi, P.sage, P.sageDeep],
    pants: [P.bronze, P.bronzeDeep],
    shoes: [P.woodMid, P.woodDeep],
    accent: P.creamHi,
  },
  {
    id: 'artist_rose',
    outfit: 'smock',
    hairStyle: 'beret',
    accessory: 'scarf_paint',
    skin: SKIN.peach,
    eyeColor: hex('#612842'),
    hair: [hex('#9E6254'), hex('#703F36'), hex('#45241F')],
    hat: [P.roseHi, P.rose, P.roseDeep],
    top: [P.creamHi, P.cream, P.creamShade],
    pants: [P.rose, P.roseDeep],
    shoes: [P.bronze, P.inkDeep],
    accent: P.rose,
  },
  {
    id: 'nomad_teal',
    outfit: 'parka',
    hairStyle: 'swept',
    accessory: 'camera',
    skin: SKIN.warmTan,
    eyeColor: hex('#1B4F54'),
    hair: [hex('#D9B273'), hex('#AD8347'), hex('#755329')],
    top: [P.tealHi, P.teal, P.tealDeep],
    pants: [P.creamMid, P.bronze],
    shoes: [P.woodMid, P.woodDeep],
    accent: P.goldHi,
  },
  {
    id: 'investor_noir',
    outfit: 'overcoat',
    hairStyle: 'sleek',
    accessory: 'pin',
    skin: SKIN.peach,
    eyeColor: hex('#292C36'),
    hair: [hex('#3E3B3E'), hex('#242226'), hex('#131217')],
    top: [P.woodHi, P.woodMid, P.woodShade],
    pants: [P.inkSoft, P.inkDeep],
    shoes: [P.ink, P.inkDeep],
    accent: P.goldHi,
  },
  {
    id: 'musician_gold',
    outfit: 'varsity',
    hairStyle: 'curls',
    accessory: 'guitar_strap',
    skin: SKIN.chestnut,
    eyeColor: hex('#3D2716'),
    hair: [hex('#4A362D'), hex('#2D1E19'), hex('#19100E')],
    top: [P.goldHi, P.gold, P.goldDeep],
    pants: [P.indigoShade, P.indigoDeep],
    shoes: [P.creamHi, P.gold],
    accent: P.creamHi,
  },
  {
    id: 'robot_mint',
    outfit: 'robot',
    hairStyle: 'antenna',
    accessory: 'visor',
    skin: [P.mintHi, P.mint, P.mintDeep, alpha(P.cyanHi, 140)],
    eyeColor: P.cyanHi,
    hair: [P.creamHi, P.creamMid, P.mintDeep],
    top: [P.mintHi, P.mint, P.mintDeep],
    pants: [P.slateHi, P.slateDeep],
    shoes: [P.cream, P.mintDeep],
    accent: P.lime,
    robot: true,
  },

  // --- SPECIAL HOLO AI AGENT AVATAR ---
  {
    id: 'agent_holo',
    outfit: 'holo',
    hairStyle: 'holo',
    accessory: 'halo',
    skin: [alpha(P.limeSpec, 232), alpha(P.limeHi, 218), alpha(P.cyanHi, 200), alpha(P.cyan, 155)],
    eyeColor: P.cyanDeep,
    hair: [P.limeSpec, P.lime, P.cyan],
    top: [P.limeHi, P.lime, P.cyan],
    pants: [P.cyanHi, P.cyanDeep],
    shoes: [P.white, P.lime],
    accent: P.white,
    holo: true,
  },
]

export function buildAvatarSheet(spec) {
  const sheet = new Canvas(32 * 4, 48 * 4)
  const dirs = ['down', 'left', 'right', 'up']
  const [skinHi, skinMid, skinShade, cheek] = spec.skin
  const eyeInk = spec.holo ? P.inkDeep : hex('#2A1E24')
  const eyeIris = spec.eyeColor || P.inkSoft
  const smileCol = spec.holo ? alpha(P.cyanDeep, 160) : mix(skinShade, hex('#8C4A3E'), 0.45)

  for (let r = 0; r < 4; r += 1) {
    const dir = dirs[r]
    for (let col = 0; col < 4; col += 1) {
      const c = new Canvas(32, 48)
      const isWalk = col === 1 || col === 3
      const bob = isWalk ? -1 : 0
      const stride = col === 1 ? 1 : col === 3 ? -1 : 0
      const y0 = 6 + bob

      // Warm Stardew ground contact shadow
      c.ellipse(16, 44, 8.5, 3.2, spec.holo ? alpha(P.lime, 125) : P.shadowMed)

      // Side backpack tucked neatly behind torso
      if (spec.accessory === 'backpack' && (dir === 'left' || dir === 'right')) {
        const bx = dir === 'right' ? 8 : 20
        c.roundRect(bx, y0 + 17, 5, 11, 2, P.bronze)
        c.rect(bx + 1, y0 + 18, 3, 3, P.bronzeHi)
        c.rect(bx + 1, y0 + 23, 3, 2, P.lime)
      }

      // --- LEGS & SNEAKERS / BOOTS ---
      if (dir === 'down' || dir === 'up') {
        const ly = stride === 1 ? -2 : stride === -1 ? 1 : 0
        const ry = stride === -1 ? -2 : stride === 1 ? 1 : 0
        c.rect(11, 33 + bob + ly, 4, 8, spec.pants[0])
        c.rect(14, 33 + bob + ly, 1, 8, spec.pants[1])
        c.rect(10, 40 + bob + ly, 5, 3, spec.shoes[0])
        c.rect(10, 42 + bob + ly, 5, 1, spec.shoes[1])

        c.rect(17, 33 + bob + ry, 4, 8, spec.pants[0])
        c.rect(20, 33 + bob + ry, 1, 8, spec.pants[1])
        c.rect(17, 40 + bob + ry, 5, 3, spec.shoes[0])
        c.rect(17, 42 + bob + ry, 5, 1, spec.shoes[1])
      } else {
        const s = stride * (dir === 'right' ? 3 : -3)
        // Back leg
        c.rect(14 - s, 33 + bob, 4, 8, spec.pants[1])
        c.rect(13 - s, 40 + bob, 5, 3, mix(spec.shoes[0], P.ink, 0.25))
        // Front leg
        c.rect(14 + s, 33 + bob, 4, 8, spec.pants[0])
        c.rect(13 + s, 40 + bob, 6, 3, spec.shoes[0])
        c.rect(13 + s, 42 + bob, 6, 1, spec.shoes[1])
      }

      // --- DISTINCT LAYERED OUTFIT TORSO ---
      const isSide = dir === 'left' || dir === 'right'
      const tw = isSide ? 10 : 14
      const tx = Math.floor((32 - tw) / 2)
      const coatLen = spec.outfit === 'trench' || spec.outfit === 'overcoat' ? 16 : 13

      c.roundRect(tx, y0 + 16, tw, coatLen, 2, spec.top[1])
      c.rect(tx + 1, y0 + 16, tw - 2, 3, spec.top[0])
      c.rect(tx, y0 + 16 + coatLen - 3, tw, 3, spec.top[2])

      // Outfit-specific front & side/back Stardew tailoring details
      if (dir === 'down') {
        if (spec.outfit === 'hoodie') {
          c.rect(13, y0 + 16, 6, 3, P.ink)
          c.rect(14, y0 + 19, 1, 5, P.creamHi)
          c.rect(17, y0 + 19, 1, 5, P.creamHi)
          c.rect(11, y0 + 24, 10, 4, spec.top[2])
        } else if (spec.outfit === 'trench') {
          c.rect(14, y0 + 16, 4, 6, P.creamHi)
          c.rect(tx, y0 + 24, tw, 2, P.ink)
          c.rect(15, y0 + 24, 2, 2, P.lime)
          c.set(18, y0 + 19, P.lime)
        } else if (spec.outfit === 'jacket') {
          c.rect(14, y0 + 16, 4, 12, P.creamHi)
          c.rect(11, y0 + 20, 2, 2, P.lime)
        } else if (spec.outfit === 'blazer') {
          c.rect(13, y0 + 16, 6, 4, P.lilacHi)
          c.rect(15, y0 + 20, 2, 6, P.lilac)
          c.rect(11, y0 + 17, 2, 11, spec.top[0])
        } else if (spec.outfit === 'vest') {
          c.rect(10, y0 + 16, 12, 12, P.bronze)
          c.rect(14, y0 + 16, 4, 12, spec.top[1])
          c.rect(10, y0 + 22, 3, 4, P.bronzeHi)
          c.rect(19, y0 + 22, 3, 4, P.bronzeHi)
        } else if (spec.outfit === 'windbreaker') {
          c.rect(12, y0 + 16, 8, 2, P.lime)
          c.line(10, y0 + 17, 21, y0 + 27, P.ink, 2)
          c.rect(19, y0 + 25, 4, 4, P.lime)
        } else if (spec.outfit === 'cardigan') {
          // Sage knit cardigan open over crisp cream collared shirt + leaf brooch
          c.rect(14, y0 + 16, 4, 12, P.creamHi)
          c.rect(13, y0 + 16, 2, 2, P.creamMid)
          c.rect(17, y0 + 16, 2, 2, P.creamMid)
          c.set(15, y0 + 20, P.woodMid)
          c.set(15, y0 + 24, P.woodMid)
          c.rect(19, y0 + 19, 2, 2, P.limeHi) // botanical pin
        } else if (spec.outfit === 'smock') {
          // Cream artist smock/apron over rose top + colorful paint smudges + berry scarf
          c.rect(11, y0 + 16, 10, 3, P.rose)
          c.rect(15, y0 + 19, 3, 4, P.roseHi) // scarf tail
          c.rect(11, y0 + 24, 10, 4, P.creamMid) // smock pocket
          c.set(12, y0 + 25, P.cyan)
          c.set(14, y0 + 26, P.lime)
          c.set(19, y0 + 25, P.rose)
        } else if (spec.outfit === 'parka') {
          // Deep coastal teal parka + golden scarf + vintage camera on strap
          c.rect(11, y0 + 16, 10, 3, P.goldHi)
          c.rect(12, y0 + 19, 3, 4, P.gold)
          c.line(12, y0 + 18, 16, y0 + 23, P.ink, 1)
          c.line(20, y0 + 18, 16, y0 + 23, P.ink, 1)
          c.rect(14, y0 + 22, 5, 4, P.inkDeep) // camera body
          c.rect(15, y0 + 23, 3, 2, P.cyanHi) // lens glint
        } else if (spec.outfit === 'overcoat') {
          // Tailored camel overcoat open over sharp charcoal-noir turtleneck + gold pin
          c.rect(13, y0 + 16, 6, 13, P.ink)
          c.rect(14, y0 + 16, 4, 2, P.slateMid)
          c.rect(11, y0 + 17, 2, 12, P.woodSpec) // crisp lapel
          c.rect(19, y0 + 17, 2, 12, P.woodSpec)
          c.rect(19, y0 + 21, 2, 1, P.goldHi) // pocket square
        } else if (spec.outfit === 'varsity') {
          // Golden-ochre varsity jacket with cream trim + diagonal guitar strap
          c.rect(15, y0 + 16, 2, 12, P.creamHi)
          c.rect(10, y0 + 26, 12, 2, P.creamHi)
          c.line(11, y0 + 16, 21, y0 + 27, P.inkDeep, 2)
          c.set(14, y0 + 19, P.lime)
          c.set(18, y0 + 23, P.coralHi)
        } else if (spec.outfit === 'robot') {
          // Cozy mint retro-bot torso panel with glowing heart/lime core!
          c.rect(11, y0 + 18, 10, 8, P.creamHi)
          c.stroke(11, y0 + 18, 10, 8, P.mintDeep)
          c.rect(14, y0 + 20, 4, 4, P.inkDeep)
          c.rect(15, y0 + 21, 2, 2, P.lime)
          c.set(12, y0 + 24, P.cyan)
          c.set(19, y0 + 24, P.coral)
        } else if (spec.outfit === 'holo') {
          c.rect(13, y0 + 19, 6, 5, P.white)
          c.rect(14, y0 + 20, 4, 3, P.cyan)
        }
      } else if (dir === 'up' && spec.accessory === 'backpack') {
        c.roundRect(11, y0 + 17, 10, 10, 2, P.bronze)
        c.rect(12, y0 + 18, 8, 3, P.bronzeHi)
        c.rect(14, y0 + 22, 4, 3, P.lime)
      } else if (dir === 'up' && spec.outfit === 'robot') {
        c.rect(12, y0 + 18, 8, 8, P.slateHi)
        c.rect(14, y0 + 20, 4, 4, P.lime)
      } else if (isSide && spec.outfit === 'parka') {
        c.rect(tx + 1, y0 + 16, tw - 2, 3, P.goldHi)
      } else if (isSide && spec.outfit === 'smock') {
        c.rect(tx + 1, y0 + 16, tw - 2, 3, P.rose)
      } else if (isSide && spec.outfit === 'overcoat') {
        c.rect(dir === 'left' ? tx : tx + tw - 3, y0 + 16, 3, 6, P.ink)
      }

      // --- ARMS ---
      const armColL = spec.outfit === 'varsity' ? P.creamHi : spec.top[0]
      const armColR = spec.outfit === 'varsity' ? P.creamMid : spec.top[2]
      const handColL = spec.robot ? P.slateHi : skinMid
      const handColR = spec.robot ? P.slateMid : skinShade
      if (dir === 'down' || dir === 'up') {
        c.rect(tx - 3, y0 + 17 + stride, 3, 9, armColL)
        c.rect(tx - 3, y0 + 25 + stride, 3, 3, handColL)
        c.rect(tx + tw, y0 + 17 - stride, 3, 9, armColR)
        c.rect(tx + tw, y0 + 25 - stride, 3, 3, handColR)
        if (spec.id === 'maker_amber') c.rect(tx - 3, y0 + 24 + stride, 3, 1, P.cyanHi)
      } else {
        const armX = 14 - stride * 2
        c.rect(armX, y0 + 18, 4, 8, armColL)
        c.rect(armX, y0 + 25, 4, 3, handColL)
      }

      // --- HEAD & FACE ---
      const [hHi, hMid, hDeep] = spec.hair
      if (spec.robot) {
        // Adorable Cozy Mint Retro-Bot Head (16×14 rounded cream+mint TV casing with glowing cyan eyes!)
        const rx = isSide ? 9 : 8
        const rw = isSide ? 14 : 16
        c.roundRect(rx, y0 + 1, rw, 15, 4, P.mint)
        c.rect(rx + 2, y0 + 2, rw - 4, 3, P.mintHi)
        c.rect(rx + 1, y0 + 13, rw - 2, 3, P.mintDeep)
        // Little round side ear bolts
        if (!isSide) {
          c.rect(6, y0 + 7, 2, 4, P.creamMid)
          c.rect(24, y0 + 7, 2, 4, P.creamMid)
        } else {
          c.rect(15, y0 + 7, 3, 4, P.creamMid)
        }
        // Bobbing glowing lime antenna on top!
        const antBob = isWalk ? -1 : 0
        c.rect(15, y0 - 4 + antBob, 2, 5, P.slateHi)
        c.ellipse(16, y0 - 5 + antBob, 2.5, 2.5, P.lime)
        c.set(15, y0 - 6 + antBob, P.white)
        // Glass visor screen face
        if (dir === 'down') {
          c.roundRect(10, y0 + 5, 12, 8, 2, P.inkDeep)
          // Happy glowing cyan pixel eyes + tiny smile dot
          c.rect(12, y0 + 7, 2, 3, P.cyanHi)
          c.set(12, y0 + 7, P.white)
          c.rect(18, y0 + 7, 2, 3, P.cyanHi)
          c.set(18, y0 + 7, P.white)
          c.rect(15, y0 + 11, 2, 1, P.limeHi)
        } else if (dir === 'left') {
          c.roundRect(9, y0 + 5, 6, 8, 2, P.inkDeep)
          c.rect(10, y0 + 7, 2, 3, P.cyanHi)
          c.set(11, y0 + 7, P.white)
        } else if (dir === 'right') {
          c.roundRect(17, y0 + 5, 6, 8, 2, P.inkDeep)
          c.rect(20, y0 + 7, 2, 3, P.cyanHi)
          c.set(20, y0 + 7, P.white)
        } else {
          // Back panel vent on up view
          c.rect(11, y0 + 6, 10, 6, P.mintDeep)
          c.rect(13, y0 + 8, 6, 1, P.creamHi)
          c.rect(13, y0 + 10, 6, 1, P.creamHi)
        }
      } else if (isSide) {
        // --- NATURAL, CUTE STARDEW SIDE-PROFILE HEAD (NEVER bulging/creepy!) ---
        c.roundRect(10, y0 + 2, 12, 14, 4, skinMid)
        c.rect(dir === 'left' ? 11 : 13, y0 + 3, 7, 4, skinHi)
        c.rect(11, y0 + 13, 10, 3, skinShade)

        if (dir === 'left') {
          // Lush back-of-head hair mass + neat sideburn framing tiny ear
          c.roundRect(15, y0 + 1, 8, 13, 3, hMid)
          c.rect(16, y0 + 8, 7, 6, hDeep)
          c.rect(14, y0 + 5, 2, 4, hDeep)
          c.rect(15, y0 + 9, 2, 3, skinMid)
          // Natural, cute side-profile eye tucked gently inward (x=12..13, NOT pressed on outer x=10!)
          c.rect(12, y0 + 8, 2, 1, mix(skinShade, hDeep, 0.45)) // delicate brow/lash line
          c.rect(12, y0 + 9, 2, 3, eyeInk)
          c.set(13, y0 + 9, P.white) // inner-top soft catchlight (never outward bug-eye!)
          c.set(12, y0 + 11, eyeIris)
          c.rect(11, y0 + 12, 2, 1, cheek) // soft rosy blush
          if (spec.accessory === 'glasses') {
            const gCol = spec.id === 'researcher_sage' ? P.bronzeDeep : P.slateMid
            c.rect(10, y0 + 8, 5, 4, alpha(P.glassHi, 70))
            c.stroke(10, y0 + 8, 5, 4, gCol)
            c.rect(12, y0 + 9, 2, 2, eyeInk)
            c.set(13, y0 + 9, P.white)
          }
        } else {
          c.roundRect(9, y0 + 1, 8, 13, 3, hMid)
          c.rect(9, y0 + 8, 7, 6, hDeep)
          c.rect(16, y0 + 5, 2, 4, hDeep)
          c.rect(15, y0 + 9, 2, 3, skinMid)
          // Natural, cute side-profile eye tucked gently inward (x=18..19)
          c.rect(18, y0 + 8, 2, 1, mix(skinShade, hDeep, 0.45))
          c.rect(18, y0 + 9, 2, 3, eyeInk)
          c.set(18, y0 + 9, P.white) // inner-top soft catchlight!
          c.set(19, y0 + 11, eyeIris)
          c.rect(19, y0 + 12, 2, 1, cheek)
          if (spec.accessory === 'glasses') {
            const gCol = spec.id === 'researcher_sage' ? P.bronzeDeep : P.slateMid
            c.rect(17, y0 + 8, 5, 4, alpha(P.glassHi, 70))
            c.stroke(17, y0 + 8, 5, 4, gCol)
            c.rect(18, y0 + 9, 2, 2, eyeInk)
            c.set(18, y0 + 9, P.white)
          }
        }
      } else {
        // --- EXPRESSIVE STARDEW FRONT & BACK HEAD ---
        c.roundRect(9, y0 + 2, 14, 14, 4, skinMid)
        c.rect(11, y0 + 3, 10, 4, skinHi)
        c.rect(10, y0 + 13, 12, 3, skinShade)

        if (dir === 'down') {
          // Expressive warm 2×3 Stardew eyes with subtle iris tint & top-left sparkle
          c.rect(12, y0 + 8, 2, 3, eyeInk)
          c.set(12, y0 + 8, P.white)
          c.set(13, y0 + 10, eyeIris)

          c.rect(18, y0 + 8, 2, 3, eyeInk)
          c.set(18, y0 + 8, P.white)
          c.set(19, y0 + 10, eyeIris)

          // Warm rosy cheeks & gentle happy micro-smile
          c.rect(10, y0 + 11, 2, 1, cheek)
          c.rect(20, y0 + 11, 2, 1, cheek)
          c.rect(15, y0 + 13, 2, 1, smileCol)

          if (spec.accessory === 'glasses') {
            const gCol = spec.id === 'researcher_sage' ? P.bronzeDeep : P.slateMid
            c.rect(11, y0 + 8, 4, 3, alpha(P.glassHi, 65))
            c.rect(17, y0 + 8, 4, 3, alpha(P.glassHi, 65))
            c.stroke(10, y0 + 7, 5, 5, gCol)
            c.stroke(17, y0 + 7, 5, 5, gCol)
            c.rect(15, y0 + 9, 2, 1, gCol)
            // Keep bright expressive eyes crisp inside the lenses!
            c.rect(12, y0 + 8, 2, 3, eyeInk)
            c.set(12, y0 + 8, P.white)
            c.rect(18, y0 + 8, 2, 3, eyeInk)
            c.set(18, y0 + 8, P.white)
          }
        }
      }

      // --- VOLUMINOUS HAIR STYLES & HEADGEAR (skipped for robot_mint) ---
      if (!spec.robot) {
        if (spec.hairStyle === 'cap') {
          c.roundRect(9, y0 + 3, 14, 5, 2, hMid)
          if (dir === 'up') c.rect(9, y0 + 7, 14, 7, hDeep)
          c.roundRect(8, y0 - 2, 16, 6, 3, spec.cap[1])
          c.rect(10, y0 - 1, 10, 2, spec.cap[0])
          if (dir === 'down') c.rect(7, y0 + 3, 18, 2, spec.cap[2])
          else if (dir === 'left') c.rect(5, y0 + 3, 13, 2, spec.cap[2])
          else if (dir === 'right') c.rect(14, y0 + 3, 13, 2, spec.cap[2])
          else c.rect(11, y0 + 4, 10, 2, spec.cap[2])
        } else if (spec.hairStyle === 'beret') {
          // Soft wavy hair underneath + jaunty tilted French artist beret!
          if (dir === 'up') {
            c.roundRect(7, y0 + 2, 18, 13, 4, hMid)
            c.rect(8, y0 + 10, 16, 5, hDeep)
          } else if (isSide) {
            c.roundRect(9, y0 + 2, 14, 6, 3, hMid)
            c.rect(dir === 'left' ? 16 : 8, y0 + 6, 8, 9, hDeep)
          } else {
            c.roundRect(7, y0 + 2, 18, 7, 3, hMid)
            c.rect(7, y0 + 6, 3, 9, hDeep)
            c.rect(22, y0 + 6, 3, 9, hDeep)
          }
          // Tilted rose-berry artist beret + cute top stem
          c.ellipse(dir === 'left' ? 17 : 15, y0, 9.5, 4, spec.hat[1])
          c.ellipse(dir === 'left' ? 16 : 14, y0 - 1, 6, 2, spec.hat[0])
          c.rect(9, y0 + 2, 14, 2, spec.hat[2])
          c.rect(15, y0 - 5, 2, 2, spec.hat[2])
        } else if (dir === 'up') {
          c.roundRect(7, y0 - 1, 18, 15, 5, hMid)
          c.rect(9, y0, 12, 4, hHi)
          c.rect(8, y0 + 10, 16, 4, hDeep)
          if (spec.hairStyle === 'ponytail') {
            c.roundRect(13, y0 + 6, 6, 11, 2, hHi)
            c.rect(14, y0 + 5, 4, 2, P.lime)
          } else if (spec.hairStyle === 'bun') {
            c.ellipse(16, y0 - 3, 5, 4, hMid)
            c.ellipse(15, y0 - 4, 3, 2, hHi)
            c.rect(13, y0, 6, 1, P.sageHi)
          } else if (spec.hairStyle === 'curls') {
            c.ellipse(10, y0 + 2, 5, 5, hMid)
            c.ellipse(22, y0 + 2, 5, 5, hMid)
            c.ellipse(16, y0 - 1, 7, 4, hHi)
          }
        } else if (isSide) {
          c.roundRect(9, y0 - 1, 14, 7, 3, hMid)
          c.rect(11, y0, 9, 3, hHi)
          if (dir === 'left') {
            c.rect(9, y0 + 4, 5, 3, hMid)
            if (spec.hairStyle === 'bob') c.rect(15, y0 + 6, 8, 10, hDeep)
          } else {
            c.rect(18, y0 + 4, 5, 3, hMid)
            if (spec.hairStyle === 'bob') c.rect(9, y0 + 6, 8, 10, hDeep)
          }
          if (spec.hairStyle === 'spiky') {
            c.rect(11, y0 - 3, 3, 3, hHi)
            c.rect(15, y0 - 3, 3, 3, spec.hairStreak || hHi)
          } else if (spec.hairStyle === 'ponytail') {
            const px = dir === 'left' ? 21 : 6
            c.roundRect(px, y0 + 2, 5, 9, 2, hMid)
            c.rect(px + 1, y0 + 3, 2, 3, hHi)
          } else if (spec.hairStyle === 'bun') {
            const bx = dir === 'left' ? 20 : 12
            c.ellipse(bx, y0 - 3, 4.5, 3.8, hMid)
            c.ellipse(bx, y0 - 4, 2.5, 2, hHi)
          } else if (spec.hairStyle === 'curls') {
            c.ellipse(16, y0 - 2, 8, 4.5, hMid)
            c.ellipse(15, y0 - 3, 5, 2.5, hHi)
          } else if (spec.hairStyle === 'swept') {
            c.rect(dir === 'left' ? 8 : 21, y0 + 1, 3, 4, hHi)
          }
        } else {
          // Front crown + expressive bangs
          c.roundRect(7, y0 - 1, 18, 9, 4, hMid)
          c.rect(10, y0, 11, 3, hHi)
          c.rect(7, y0 + 5, 3, spec.hairStyle === 'bob' ? 10 : 7, hDeep)
          c.rect(22, y0 + 5, 3, spec.hairStyle === 'bob' ? 10 : 7, hDeep)
          if (spec.hairStyle === 'spiky') {
            c.rect(9, y0 - 3, 3, 3, hHi)
            c.rect(15, y0 - 3, 3, 3, spec.hairStreak || hHi)
            c.rect(20, y0 - 2, 3, 2, hMid)
          } else if (spec.hairStyle === 'ponytail') {
            c.roundRect(22, y0 + 1, 4, 8, 2, hMid)
          } else if (spec.hairStyle === 'parted' || spec.hairStyle === 'sleek') {
            c.rect(13, y0 + 6, 2, 2, hDeep)
            c.rect(17, y0 + 6, 2, 2, hDeep)
            if (spec.hairStyle === 'sleek') c.rect(11, y0 - 2, 9, 2, hHi)
          } else if (spec.hairStyle === 'bun') {
            c.ellipse(16, y0 - 3, 5, 3.8, hMid)
            c.ellipse(15, y0 - 4, 3, 2, hHi)
            c.rect(13, y0, 6, 1, P.sageHi)
          } else if (spec.hairStyle === 'curls') {
            c.ellipse(9, y0 + 2, 4.5, 4.5, hMid)
            c.ellipse(23, y0 + 2, 4.5, 4.5, hMid)
            c.ellipse(16, y0 - 2, 7.5, 4, hHi)
            c.rect(9, y0 + 3, 14, 2, P.goldHi) // cozy musician headband!
          } else if (spec.hairStyle === 'swept') {
            c.rect(8, y0 + 4, 6, 3, hHi)
            c.rect(18, y0 + 5, 5, 2, hMid)
          }
        }
      }

      // --- HEAD ACCESSORIES (side-aware so headphones/goggles sit naturally!) ---
      if (spec.accessory === 'headphones') {
        if (isSide) {
          const hx = dir === 'left' ? 15 : 14
          c.rect(14, y0 - 2, 4, 8, P.ink)
          c.roundRect(hx - 1, y0 + 6, 5, 6, 2, P.ink)
          c.rect(hx, y0 + 7, 3, 4, P.lime)
        } else {
          c.rect(7, y0 + 6, 3, 6, P.ink)
          c.rect(7, y0 + 7, 2, 4, P.lime)
          c.rect(22, y0 + 6, 3, 6, P.ink)
          c.rect(23, y0 + 7, 2, 4, P.lime)
          c.rect(9, y0 - 2, 14, 2, P.ink)
        }
      } else if (spec.accessory === 'goggles') {
        if (dir === 'left') {
          c.rect(9, y0 + 2, 11, 4, P.bronzeDeep)
          c.rect(10, y0 + 3, 4, 3, P.cyanHi)
          c.set(11, y0 + 3, P.white)
        } else if (dir === 'right') {
          c.rect(12, y0 + 2, 11, 4, P.bronzeDeep)
          c.rect(18, y0 + 3, 4, 3, P.cyanHi)
          c.set(19, y0 + 3, P.white)
        } else {
          c.rect(9, y0 + 2, 14, 4, P.bronzeDeep)
          c.rect(10, y0 + 3, 5, 3, P.cyanHi)
          c.rect(17, y0 + 3, 5, 3, P.cyanHi)
          c.set(11, y0 + 3, P.white)
          c.set(18, y0 + 3, P.white)
        }
      } else if (spec.accessory === 'halo') {
        const hBob = col % 2 === 0 ? 0 : -1
        c.ring(16, y0 - 3 + hBob, 7, 2.2, 0.55, P.limeSpec)
        c.set(10, y0 - 3 + hBob, P.cyanHi)
        c.set(22, y0 - 3 + hBob, P.cyanHi)
      }

      // Holographic AI scanline shimmer & luminous selective outline
      if (spec.holo) {
        for (let y = 0; y < 48; y += 2) {
          for (let x = 0; x < 32; x += 1) {
            const px = c.get(x, y)
            if (px[3] > 100 && y % 4 === 0) c.replace(x, y, mix(px, P.white, 0.34))
          }
        }
        c.outline(alpha(P.cyanDeep, 230), alpha(P.limeHi, 240), 130)
      } else {
        c.outline(P.inkDeep, P.inkSoft, 200)
      }

      sheet.blit(c, col * 32, r * 48)
    }
  }
  return sheet
}
