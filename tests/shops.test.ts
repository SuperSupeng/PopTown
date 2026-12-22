import { describe, expect, it } from 'vitest'
import { MAIN_STREET_SHOPS } from '../shops'
import { templateShop } from '../shops/_template'
import {
  generateShopkeeperReply,
  registerShopkeeperBrain,
  vacantLots,
  validateShopPlugins,
} from '../src/core/shop-plugin'
import { MAIN_STREET_SLOTS } from '../src/packs/main-street'

describe('PopTown Shop Plugins (PR CI Gate)', () => {
  const allowedSlots = MAIN_STREET_SLOTS.map((s) => s.id)

  it('validates all registered Main Street shops with zero errors', () => {
    const errors = validateShopPlugins(MAIN_STREET_SHOPS, allowedSlots)
    expect(errors).toEqual([])
    expect(MAIN_STREET_SHOPS.length).toBeGreaterThanOrEqual(6)
  })

  it('lets a contributor claim each remaining lot without losing other vacancies', () => {
    expect(allowedSlots.length).toBeGreaterThanOrEqual(10)
    expect(new Set(allowedSlots).size).toBe(allowedSlots.length)
    const shops = [...MAIN_STREET_SHOPS]
    const empty = vacantLots(MAIN_STREET_SLOTS, shops)
    expect(empty).toHaveLength(allowedSlots.length - shops.length)
    for (const { id } of empty) {
      const shop = {
        ...templateShop,
        slot: id,
        id: 'example-' + id,
        shopkeeper: { ...templateShop.shopkeeper, id: 'keeper-example-' + id },
      }
      shops.push(shop)
      expect(validateShopPlugins(shops, allowedSlots)).toEqual([])
      expect(vacantLots(MAIN_STREET_SLOTS, shops).some((lot) => lot.id === id)).toBe(false)
    }
    expect(vacantLots(MAIN_STREET_SLOTS, shops)).toEqual([])
  })

  it('validates the template and rejects double booking', () => {
    expect(validateShopPlugins([templateShop], allowedSlots)).toEqual([])
    const shop = { ...templateShop, slot: MAIN_STREET_SHOPS[0].slot }
    expect(validateShopPlugins([...MAIN_STREET_SHOPS, shop], allowedSlots)).toContainEqual(
      expect.objectContaining({ field: 'slot' }),
    )
  })

  it('runs zero-API-key shopkeeper brain and supports optional LLM provider plug-in', async () => {
    const coffee = MAIN_STREET_SHOPS[0]
    const zeroKeyReply = await generateShopkeeperReply({
      shop: coffee,
      lang: 'en',
      visitorName: 'Alex',
      visitorMessage: 'Tell me the story of this shop',
    })
    expect(zeroKeyReply.length).toBeGreaterThan(10)

    registerShopkeeperBrain(async ({ visitorName }) => `Custom LLM says hi to ${visitorName}!`)
    try {
      const llmReply = await generateShopkeeperReply({
        shop: coffee,
        lang: 'en',
        visitorName: 'Alex',
        visitorMessage: 'hello',
      })
      expect(llmReply).toBe('Custom LLM says hi to Alex!')
    } finally {
      registerShopkeeperBrain(null)
    }
  })
})
