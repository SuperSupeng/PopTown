import { POCKET_ITEM_MAP } from './pocket'
import { PLAYABLE_AVATAR_IDS, type Lang, type ShopPlugin } from '../../shared/street'

export type ShopkeeperReplyContext = {
  shop: ShopPlugin
  lang: Lang
  visitorName: string
  visitorMessage: string
  equippedHat?: string
  equippedHandheld?: string
}

/**
 * Optional LLM hook: plug in Gemini / OpenAI / Anthropic / Ollama
 * without modifying any ShopPlugin definition.
 */
export type ShopkeeperBrainProvider = (ctx: ShopkeeperReplyContext) => Promise<string>

let externalBrainProvider: ShopkeeperBrainProvider | null = null

export function registerShopkeeperBrain(provider: ShopkeeperBrainProvider | null) {
  externalBrainProvider = provider
}

/**
 * Zero-API-key default AI shopkeeper brain.
 * Uses the shop's persona, dialogue options, and visitor context to give witty, grounded replies,
 * while seamlessly delegating to an optional LLM provider if configured.
 */
export async function generateShopkeeperReply(ctx: ShopkeeperReplyContext): Promise<string> {
  if (externalBrainProvider) {
    try {
      const llmReply = await externalBrainProvider(ctx)
      if (llmReply.trim()) return llmReply.trim()
    } catch {
      // Gracefully fall back to zero-key scripted brain
    }
  }

  const msg = ctx.visitorMessage.trim().toLowerCase()
  const { shop, lang, visitorName } = ctx

  // Check if visitor message resonates with any shop dialogue option keywords
  for (const opt of shop.shopkeeper.dialogueOptions) {
    const labelHaystack = `${opt.label.en} ${opt.label.zh}`.toLowerCase()
    const tokens = msg.split(/[\s,!?，。！？]+/u).filter((t) => t.length >= 2)
    if (tokens.some((tok) => labelHaystack.includes(tok))) {
      return lang === 'zh' ? opt.reply.zh : opt.reply.en
    }
  }

  // React to equipped pixel gear for delightful world reactivity!
  if (ctx.equippedHat && POCKET_ITEM_MAP.has(ctx.equippedHat)) {
    const hat = POCKET_ITEM_MAP.get(ctx.equippedHat)!
    if (msg.includes('hat') || msg.includes('cool') || msg.includes('帽') || msg.includes('好看') || msg.includes('头')) {
      return lang === 'zh'
        ? `哇 ${visitorName}，你戴着「${hat.name.zh}」逛街也太拉风了！今天在 ${shop.name.zh} 一定会有好运。`
        : `Whoa ${visitorName}, rocking the ${hat.name.en} on Main Street! Good vibes guaranteed at ${shop.name.en} today.`
    }
  }

  if (msg.includes('story') || msg.includes('who') || msg.includes('介绍') || msg.includes('故事') || msg.includes('什么店')) {
    return lang === 'zh' ? shop.story.zh : shop.story.en
  }

  if (msg.includes('secret') || msg.includes('code') || msg.includes('perk') || msg.includes('暗号') || msg.includes('福利')) {
    if (shop.o2oPerk) {
      return lang === 'zh'
        ? `嘘～给你一个小暗号「${shop.o2oPerk.code}」：${shop.o2oPerk.hint.zh}`
        : `Psst — here's our little secret code "${shop.o2oPerk.code}": ${shop.o2oPerk.hint.en}`
    }
  }

  // Deterministic witty rotation based on message hash
  const pool = shop.shopkeeper.ambientBubbles
  let hash = 0
  for (let i = 0; i < msg.length; i += 1) hash = (hash * 31 + msg.charCodeAt(i)) | 0
  const pick = pool[Math.abs(hash) % pool.length]
  const baseLine = lang === 'zh' ? pick.zh : pick.en

  return lang === 'zh'
    ? `${visitorName}，${baseLine} 要不要直接试试店里的小玩法？`
    : `Hey ${visitorName} — ${baseLine} Want to try the toy on the counter?`
}

export type ShopValidationError = {
  shopId: string
  field: string
  message: string
}

const VALID_AVATARS = new Set<string>([...PLAYABLE_AVATAR_IDS, 'agent_holo'])

/**
 * Validates every ShopPlugin registered in `shops/index.ts`.
 * Run in CI via `pnpm test` so community PR shops never break Main Street!
 */
export function validateShopPlugins(shops: readonly ShopPlugin[], allowedSlots: readonly string[]): ShopValidationError[] {
  const errors: ShopValidationError[] = []
  const seenIds = new Set<string>()
  const seenSlots = new Set<string>()
  const slotSet = new Set(allowedSlots)

  for (const shop of shops) {
    if (!/^[a-z0-9][a-z0-9-]{1,31}$/u.test(shop.id)) {
      errors.push({ shopId: shop.id, field: 'id', message: 'Shop id must be 2-32 lowercase kebab-case characters.' })
    }
    if (seenIds.has(shop.id)) {
      errors.push({ shopId: shop.id, field: 'id', message: `Duplicate shop id "${shop.id}".` })
    }
    seenIds.add(shop.id)

    if (!slotSet.has(shop.slot)) {
      errors.push({ shopId: shop.id, field: 'slot', message: `Unknown storefront slot "${shop.slot}".` })
    }
    if (seenSlots.has(shop.slot)) {
      errors.push({ shopId: shop.id, field: 'slot', message: `Slot "${shop.slot}" is already occupied by another shop.` })
    }
    seenSlots.add(shop.slot)

    if (!shop.name.en.trim() || !shop.name.zh.trim()) {
      errors.push({ shopId: shop.id, field: 'name', message: 'Both en and zh shop names are required.' })
    }
    if (shop.facade.signText.length < 2 || shop.facade.signText.length > 10) {
      errors.push({ shopId: shop.id, field: 'facade.signText', message: 'signText must be 2-10 ASCII chars to fit pixel fascia.' })
    }
    if (!VALID_AVATARS.has(shop.shopkeeper.avatar)) {
      errors.push({ shopId: shop.id, field: 'shopkeeper.avatar', message: `Invalid avatar "${shop.shopkeeper.avatar}".` })
    }
    if (shop.shopkeeper.ambientBubbles.length === 0) {
      errors.push({ shopId: shop.id, field: 'shopkeeper.ambientBubbles', message: 'At least 1 ambient bubble is required.' })
    }
    if (shop.showcaseUrl && !/^https?:\/\//iu.test(shop.showcaseUrl)) {
      errors.push({ shopId: shop.id, field: 'showcaseUrl', message: 'showcaseUrl must start with http:// or https://.' })
    }
    for (const dropId of shop.drops) {
      if (!POCKET_ITEM_MAP.has(dropId)) {
        errors.push({ shopId: shop.id, field: 'drops', message: `Unknown Pocket item drop "${dropId}".` })
      }
    }
  }

  return errors
}

/** Derive vacancies from the active map and registry, including on forks. */
export function vacantLots<T extends { id: string }>(
  slots: readonly T[],
  shops: readonly Pick<ShopPlugin, 'slot'>[],
) {
  const occupied = new Set(shops.map((shop) => shop.slot))
  return slots.filter(({ id }) => !occupied.has(id))
}
