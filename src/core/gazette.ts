import { MAIN_STREET_SHOPS } from '../../shops'
import { GACHA_POOL_IDS, getPocketItem } from './pocket'
import type { AvatarId, Lang, OvernightEvent, OvernightGazette, TownActor } from '../../shared/street'

export type GazetteContext = {
  residentName: string
  residentAvatar: AvatarId
  equippedHat?: string
  equippedHandheld?: string
  neighbors: TownActor[]
  issueNumber: number
  seed?: number
}

/** Optional external LLM adapter for rich AI-written Overnight Gazettes */
export type GazetteWriterProvider = (ctx: GazetteContext) => Promise<OvernightGazette | null>

let externalGazetteWriter: GazetteWriterProvider | null = null

export function registerGazetteWriter(provider: GazetteWriterProvider | null) {
  externalGazetteWriter = provider
}

function seededRand(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return ((s >>> 0) % 10000) / 10000
  }
}

function formatTodayDate(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}.${m}.${day}`
}

/**
 * Generates an engaging, shareable "PopTown Overnight Gazette" (《昨夜小镇小报》)
 * describing what your AI Twin experienced while you were away — zero API key required!
 */
export async function generateOvernightGazette(ctx: GazetteContext): Promise<OvernightGazette> {
  if (externalGazetteWriter) {
    try {
      const custom = await externalGazetteWriter(ctx)
      if (custom) return custom
    } catch {
      // Fall back to deterministic generator
    }
  }

  const baseSeed =
    ctx.seed ??
    ctx.issueNumber * 7919 +
      ctx.residentName.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) +
      Math.floor(Date.now() / 60000)
  const rand = seededRand(baseSeed)

  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length) % arr.length]

  const neighborPool = ctx.neighbors.filter((a) => a.name !== ctx.residentName && a.kind !== 'shopkeeper')
  const buddy =
    neighborPool.length > 0
      ? pick(neighborPool)
      : ({
          name: pick(['Momo', 'Lina', 'Kai', 'Sora', 'Neko', 'Jun']),
          avatar: 'explorer_coral',
        } as Pick<TownActor, 'name' | 'avatar'>)

  const shop1 = MAIN_STREET_SHOPS[Math.floor(rand() * MAIN_STREET_SHOPS.length)]
  const shop2 = MAIN_STREET_SHOPS[(MAIN_STREET_SHOPS.indexOf(shop1) + 2) % MAIN_STREET_SHOPS.length]
  const souvenirId = pick(GACHA_POOL_IDS)
  const souvenir = getPocketItem(souvenirId)
  const hat = getPocketItem(ctx.equippedHat)

  const events: OvernightEvent[] = [
    {
      timeLabel: '21:18',
      icon: shop1.facade.icon,
      shopId: shop1.id,
      headline: {
        en: `Stopped by ${shop1.name.en}`,
        zh: `晃进了「${shop1.name.zh}」`,
      },
      detail: {
        en: hat
          ? `Your twin wandered in wearing the ${hat.name.en}. ${shop1.shopkeeper.name} immediately complimented the street style and shared a secret story.`
          : `Your twin chatted with ${shop1.shopkeeper.name} at the counter for 15 minutes about indie dreams and cozy pixel streets.`,
        zh: hat
          ? `你的分身戴着「${hat.name.zh}」大摇大摆进店，被店长 ${shop1.shopkeeper.name} 夸爆了街头穿搭，还顺手聊了一会儿天。`
          : `你的分身趴在柜台边和店长 ${shop1.shopkeeper.name} 聊了 15 分钟，顺便打听了不少街区趣闻。`,
      },
    },
    {
      timeLabel: '22:45',
      icon: '🌙',
      companionName: buddy.name,
      headline: {
        en: `Bumped into @${buddy.name} by the Harbor`,
        zh: `在海湾栈桥偶遇了 @${buddy.name}`,
      },
      detail: {
        en: `The two twins sat side by side on the pier watching pixel ripples, debating whether night coffee counts as inspiration fuel.`,
        zh: `两个分身并排坐在栈桥边看像素浪花，认真讨论了「半夜喝冰椰拿铁到底算不算灵感燃料」这个终极命题。`,
      },
    },
    {
      timeLabel: '00:12',
      icon: souvenir?.emoji ?? '🎁',
      shopId: shop2.id,
      itemId: souvenirId,
      headline: {
        en: `Lucky find near ${shop2.name.en}!`,
        zh: `路过「${shop2.name.zh}」顺手带回一件好物！`,
      },
      detail: {
        en: `Before heading home, your twin twisted a stray capsule and tucked a "${souvenir?.name.en ?? 'Pocket Toy'}" right into your Pocket.`,
        zh: `临睡前回程路过街角，分身随手帮你带回一件「${souvenir?.name.zh ?? '街头小物'}」，已经放进你的随身口袋啦。`,
      },
    },
  ]

  const quotes = [
    {
      en: '“The best ideas happen between a pour-over cup and a harbor breeze.”',
      zh: '「最好的灵感，往往诞生在一杯手冲与一阵海风之间。」',
    },
    {
      en: '“Even while you slept, Main Street saved a warm seat for you.”',
      zh: '「就算你睡着了，泡泡镇主街也替你留着一张暖黄灯光下的长椅。」',
    },
    {
      en: '“Slow down — the pixel koi are in no hurry either.”',
      zh: '「别急着赶路，小桥底下的像素锦鲤也没在赶时间。」',
    },
  ]

  return {
    id: `gazette-${ctx.issueNumber}-${baseSeed}`,
    issueNumber: ctx.issueNumber,
    dateLabel: formatTodayDate(),
    residentName: ctx.residentName,
    residentAvatar: ctx.residentAvatar,
    equippedHat: ctx.equippedHat,
    equippedHandheld: ctx.equippedHandheld,
    headline: {
      en: `${ctx.residentName}'s Twin Owned Main Street Last Night`,
      zh: `${ctx.residentName} 的分身昨夜在主街玩嗨了`,
    },
    moodSummary: {
      en: 'Breezy · Social · Slightly Caffeinated',
      zh: '松弛 · 偶遇满满 · 微微上头',
    },
    events,
    souvenirItemId: souvenirId,
    quoteOfTheNight: pick(quotes),
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []
  let current = ''
  const chars = Array.from(text)
  for (const ch of chars) {
    const test = current + ch
    if (ctx.measureText(test).width > maxW && current) {
      lines.push(current.trim())
      current = ch === ' ' ? '' : ch
    } else {
      current = test
    }
  }
  if (current.trim()) lines.push(current.trim())
  return lines
}

/**
 * Renders a crisp retro newspaper postcard PNG (`720×960`) ready to save & share!
 */
export async function renderGazettePng(gazette: OvernightGazette, lang: Lang): Promise<string> {
  const W = 720
  const H = 960
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  // Warm vintage newsprint background
  ctx.fillStyle = '#F7EFE0'
  ctx.fillRect(0, 0, W, H)

  // Subtle paper grain dots
  ctx.fillStyle = 'rgba(37, 26, 19, 0.035)'
  for (let y = 16; y < H; y += 18) {
    for (let x = 16; x < W; x += 22) {
      if ((x + y) % 3 === 0) ctx.fillRect(x, y, 2, 2)
    }
  }

  // Crisp double espresso newsprint frame
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 6
  ctx.strokeRect(20, 20, W - 40, H - 40)
  ctx.lineWidth = 2
  ctx.strokeRect(30, 30, W - 60, H - 60)

  // Masthead banner
  ctx.fillStyle = '#251A13'
  ctx.fillRect(42, 44, W - 84, 72)
  ctx.fillStyle = '#DFFF2F'
  ctx.fillRect(42, 110, W - 84, 6)

  ctx.fillStyle = '#FFFDF6'
  ctx.font = 'bold 34px "Chakra Petch", monospace'
  ctx.textAlign = 'center'
  ctx.fillText('THE POPTOWN GAZETTE', W / 2, 88)

  ctx.fillStyle = '#251A13'
  ctx.font = '600 15px "IBM Plex Sans", "Noto Sans SC", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(
    gazette.real
      ? lang === 'zh'
        ? '海湾小报 · 公开见闻'
        : 'BAY EDITION · PUBLIC EVENTS'
      : lang === 'zh'
        ? `第 ${gazette.issueNumber} 期 · 昨夜分身见闻`
        : `ISSUE #${gazette.issueNumber} · OVERNIGHT TWIN EDITION`,
    46,
    144,
  )
  ctx.textAlign = 'right'
  ctx.fillText(gazette.dateLabel, W - 46, 144)

  ctx.fillStyle = '#251A13'
  ctx.fillRect(42, 154, W - 84, 2)

  // Headline + Resident pixel portrait card
  ctx.fillStyle = '#FFF9EB'
  ctx.fillRect(42, 170, W - 84, 150)
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 3
  ctx.strokeRect(42, 170, W - 84, 150)

  // Portrait square
  const portrait = await loadImage(`/assets/poptown/portraits/avatar_${gazette.residentAvatar}.png`)
  ctx.fillStyle = '#FFECC8'
  ctx.fillRect(58, 186, 116, 116)
  ctx.strokeRect(58, 186, 116, 116)
  if (portrait) {
    ctx.drawImage(portrait, 60, 188, 112, 112)
  }

  // Overlay equipped hat/item badge if present
  const hatItem = getPocketItem(gazette.equippedHat)
  if (hatItem?.spriteKey) {
    const hatImg = await loadImage(`/assets/poptown/${hatItem.spriteKey}.png`)
    if (hatImg) ctx.drawImage(hatImg, 84, 178, 64, 64)
  }

  ctx.textAlign = 'left'
  ctx.fillStyle = '#D86842'
  ctx.font = 'bold 14px "Chakra Petch", "Noto Sans SC", sans-serif'
  ctx.fillText(lang === 'zh' ? gazette.moodSummary.zh : gazette.moodSummary.en, 192, 206)

  ctx.fillStyle = '#251A13'
  ctx.font = 'bold 24px "IBM Plex Sans", "Noto Sans SC", sans-serif'
  const hlLines = wrapText(ctx, lang === 'zh' ? gazette.headline.zh : gazette.headline.en, 460)
  hlLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, 192, 240 + idx * 32)
  })

  // Events timeline
  let curY = 352
  for (const ev of gazette.events) {
    ctx.fillStyle = '#FFFDF6'
    ctx.fillRect(42, curY, W - 84, 146)
    ctx.strokeStyle = '#251A13'
    ctx.lineWidth = 2.5
    ctx.strokeRect(42, curY, W - 84, 146)

    // Time badge
    ctx.fillStyle = '#251A13'
    ctx.fillRect(56, curY + 16, gazette.real ? 136 : 74, 28)
    ctx.fillStyle = '#DFFF2F'
    ctx.font = 'bold 16px "Chakra Petch", monospace'
    ctx.fillText(ev.timeLabel, 68, curY + 36)

    ctx.fillStyle = '#251A13'
    ctx.font = 'bold 20px "IBM Plex Sans", "Noto Sans SC", sans-serif'
    ctx.fillText(`${ev.icon} ${lang === 'zh' ? ev.headline.zh : ev.headline.en}`, gazette.real ? 205 : 144, curY + 37)

    ctx.fillStyle = '#4A372B'
    ctx.font = '500 16px "IBM Plex Sans", "Noto Sans SC", sans-serif'
    const lines = wrapText(ctx, lang === 'zh' ? ev.detail.zh : ev.detail.en, W - 124)
    lines.slice(0, 3).forEach((line, idx) => {
      ctx.fillText(line, 58, curY + 74 + idx * 24)
    })

    curY += 162
  }

  // Footer quote + PopTown mark
  ctx.fillStyle = '#251A13'
  ctx.fillRect(42, H - 112, W - 84, 68)
  ctx.fillStyle = '#FFF9EB'
  ctx.font = 'italic 16px "IBM Plex Sans", "Noto Sans SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(lang === 'zh' ? gazette.quoteOfTheNight.zh : gazette.quoteOfTheNight.en, W / 2, H - 78)
  ctx.fillStyle = '#DFFF2F'
  ctx.font = 'bold 13px "Chakra Petch", monospace'
  ctx.fillText('POPTOWN · OPEN-SOURCE LIVING PIXEL STREET · github.com/SuperSupeng/PopTown', W / 2, H - 54)

  return canvas.toDataURL('image/png')
}
