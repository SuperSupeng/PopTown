import type { ShopPlugin } from '../shared/street'

/**
 * PopTown Community Shop Template — Open a Shop on Main Street With 1 PR!
 *
 * 1. Copy this file: `cp shops/_template.ts shops/your-shop-id.ts`
 * 2. Pick an open slot (`east-4` or `east-5` on default Main Street)
 * 3. Export your shop and add it to `shops/index.ts`
 * 4. Run `pnpm test` and `pnpm dev` to visit your shop live!
 */
export const templateShop: ShopPlugin = {
  id: 'my-indie-shop',
  slot: 'east-4',
  name: { en: 'My Indie Shop', zh: '我的灵感小店' },
  tagline: {
    en: 'One cheerful line about what visitors can play or discover here.',
    zh: '用一句话告诉路过的人：进你这家店有什么好玩的？',
  },
  story: {
    en: 'Tell the story behind your indie project, studio, coffee brand, or quirky corner.',
    zh: '聊聊你做这家店、这个产品或品牌背后的小故事。',
  },
  category: 'indie',
  toy: 'showcase',
  facade: {
    theme: 'coral', // 'coffee' | 'vinyl' | 'photo' | 'gacha' | 'arcade' | 'tea' | 'lime' | 'coral' | 'cyan' | 'lilac'
    signText: 'MY SHOP', // 2-10 ASCII characters
    accentHex: '#FF7B54',
    icon: '✨',
  },
  shopkeeper: {
    id: 'keeper-my-indie-shop',
    name: 'Momo',
    role: { en: 'Founder · AI Host', zh: '主理人 · AI 店长' },
    avatar: 'explorer_coral',
    equippedHat: 'pixel_shades',
    greeting: {
      en: 'Welcome! Thanks for stopping by our little corner of PopTown.',
      zh: '欢迎推门进来！很高兴在 PopTown 主街偶遇你。',
    },
    ambientBubbles: [
      { en: 'Come say hi & grab a pocket souvenir! ✨', zh: '来打个招呼，顺手带走纪念小物！✨' },
    ],
    dialogueOptions: [
      {
        id: 'about',
        label: { en: 'What are you building?', zh: '你最近在做什么好玩的东西？' },
        reply: {
          en: 'Something playful built with love — check the showcase card below!',
          zh: '一个超有趣的小作品，点下面卡片就能试玩！',
        },
        grantItemId: 'rubber_duck',
      },
    ],
  },
  drops: ['rubber_duck'],
  showcaseUrl: 'https://github.com/SuperSupeng/PopTown',
  author: {
    name: 'Your Name',
    github: 'your-github-handle',
  },
}
