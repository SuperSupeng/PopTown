import type { ShopPlugin } from '../shared/street'
import { clayStudio } from './clay-studio'
import { nightbreezeVinyl } from './nightbreeze-vinyl'
import { odditiesGacha } from './oddities-gacha'
import { perlerStudio } from './perler-studio'
import { pixelArcade } from './pixel-arcade'
import { sakuraTea } from './sakura-tea'
import { snapboxPolaroid } from './snapbox-polaroid'
import { sunbeamCoffee } from './sunbeam-coffee'

/**
 * Active shops mounted on PopTown Main Street.
 *
 * Want to open your own shop or interactive studio with 1 PR?
 * Copy `shops/_template.ts`, claim an open lot (`east-4` or `east-5`),
 * and add your shop export to this array!
 */
export const MAIN_STREET_SHOPS: readonly ShopPlugin[] = [
  sunbeamCoffee,
  nightbreezeVinyl,
  perlerStudio,
  snapboxPolaroid,
  odditiesGacha,
  clayStudio,
  pixelArcade,
  sakuraTea,
]

export const SHOP_BY_ID = new Map<string, ShopPlugin>(MAIN_STREET_SHOPS.map((shop) => [shop.id, shop]))
export const SHOP_BY_SLOT = new Map<string, ShopPlugin>(MAIN_STREET_SHOPS.map((shop) => [shop.slot, shop]))
