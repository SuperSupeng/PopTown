import { resolve } from 'node:path'
import { Canvas, P } from './art/canvas.mjs'
import { buildTileset } from './art/tileset.mjs'
import { buildC2Hub, buildOpenMicStage, buildSparkPavilion } from './art/buildings.mjs'
import { buildPopShop } from './art/shops.mjs'
import { buildAllPropsAndFx } from './art/props.mjs'
import { AVATARS, buildAvatarSheet } from './art/avatars.mjs'
import { buildAllWearables } from './art/wearables.mjs'

const OUT_DIR = resolve(import.meta.dirname, '..', 'public', 'assets', 'poptown')

async function main() {
  const entries = {
    poptown_tiles: buildTileset(),
    building_town_hall: buildC2Hub(),
    building_sakura_pavilion: buildSparkPavilion(),
    building_stage: buildOpenMicStage(),
    shop_coffee: buildPopShop('coffee'),
    shop_vinyl: buildPopShop('vinyl'),
    shop_photo: buildPopShop('photo'),
    shop_gacha: buildPopShop('gacha'),
    shop_arcade: buildPopShop('arcade'),
    shop_tea: buildPopShop('tea'),
    shop_beads: buildPopShop('beads'),
    shop_clay: buildPopShop('clay'),
    shop_lime: buildPopShop('lime'),
    shop_coral: buildPopShop('coral'),
    shop_cyan: buildPopShop('cyan'),
    shop_lilac: buildPopShop('lilac'),
    shop_open_lot: buildPopShop('open_lot'),
    ...buildAllPropsAndFx(),
    ...buildAllWearables(),
  }

  for (const av of AVATARS) {
    entries[`avatar_${av.id}`] = buildAvatarSheet(av)
  }

  for (const [name, img] of Object.entries(entries)) {
    await img.save(resolve(OUT_DIR, `${name}.png`))
  }

  // Generate crisp 192x192 front-facing pixel portraits for Polaroid, Gazette & profile cards
  const PORTRAIT_DIR = resolve(OUT_DIR, 'portraits')
  for (const av of AVATARS) {
    const sheet = entries[`avatar_${av.id}`]
    const portrait = new Canvas(192, 192)
    portrait.rect(0, 0, 192, 192, P.cream)
    portrait.ellipse(96, 96, 86, 86, P.creamHi)
    portrait.ring(96, 96, 86, 86, 0.94, P.slateDeep)
    portrait.ellipse(96, 156, 42, 12, P.shadowSoft)
    const scale = 3
    const ox = Math.floor((192 - 32 * scale) / 2)
    const oy = Math.floor((192 - 48 * scale) / 2) + 2
    for (let y = 0; y < 48; y += 1) {
      for (let x = 0; x < 32; x += 1) {
        const px = sheet.get(x, y)
        if (px[3] > 0) {
          portrait.rect(ox + x * scale, oy + y * scale, scale, scale, px)
        }
      }
    }
    await portrait.save(resolve(PORTRAIT_DIR, `avatar_${av.id}.png`))
  }

  console.log(`Generated ${Object.keys(entries).length} PopTown procedural 32px pixel assets into ${OUT_DIR}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
