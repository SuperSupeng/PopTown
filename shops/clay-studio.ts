import type { ShopPlugin } from '../shared/street'

export const clayStudio: ShopPlugin = {
  id: 'clay-studio',
  slot: 'east-1',
  name: { en: 'Cozy Clay Studio', zh: '一起捏泥塑工坊' },
  tagline: {
    en: 'Pinch, spin the pottery wheel, add cute eyes — sculpt solo or co-op live with neighbors!',
    zh: '自由捏泥或开启陶轮拉坯、贴上萌眼腮红，还能和街上的人同桌实时一起捏！',
  },
  story: {
    en: 'The warmest corner of Main Street. Push and pull soft clay on our shared co-op table with friends, stamp goofy faces, fire it into glossy ceramic in the kiln, and put it on the live Pottery Shelf.',
    zh: '主街最治愈的手作泥塑馆！一个人静静拉坯，或者在「同桌合捏」模式里和陌生人一人捏左边、一人贴眼睛，共同捏出一只抽象又可爱的釉面陶土小怪兽！',
  },
  category: 'craft',
  toy: 'clay_studio',
  facade: {
    theme: 'clay',
    signText: 'CLAY',
    accentHex: '#D86842',
    icon: '🏺',
  },
  shopkeeper: {
    id: 'keeper-clay',
    name: 'Taro',
    role: { en: 'Pottery Host · AI Host', zh: '陶艺主理人 · AI 店长' },
    avatar: 'musician_gold',
    equippedHandheld: 'clay_friend',
    greeting: {
      en: 'Hands ready to get delightfully messy? Drag the clay to squish & shape it — or hop onto the live Co-op Table to sculpt together!',
      zh: '准备好把手弄脏一点点了吗？直接拖拉泥块就能捏出耳朵和胖脸蛋，切到「同桌合捏」还能和在线邻居一起捏同一块泥！',
    },
    ambientBubbles: [
      { en: 'Co-op clay table is live — come squish something goofy! 🏺', zh: '同桌合捏工作台开桌啦，快来一起捏只小怪兽！🏺' },
      { en: 'Wobbly pottery has the most soul ✨', zh: '捏歪了也没关系，歪歪扭扭的泥塑最有灵魂 ✨' },
      { en: 'Kiln is warm! Fire your clay to add glossy glaze 🔥', zh: '柴窑正暖，捏完记得入窑烧出亮晶晶的釉面哦 🔥' },
    ],
    dialogueOptions: [
      {
        id: 'coop',
        label: { en: 'How does Co-op sculpting work?', zh: '多人一起捏怎么玩？' },
        reply: {
          en: 'Stay on the Co-op Table tab! Every pinch, glaze tint, and sticker syncs live over WebSocket so two visitors can sculpt one creature side-by-side.',
          zh: '保持在「🤝 同桌合捏」模式就行！你每次推拉塑形、换釉色或贴小眼睛都会实时同步，两个人同时打开就能一人捏一边！',
        },
      },
      {
        id: 'wheel',
        label: { en: 'Tips for making a cute mug or monster?', zh: '怎么捏出超可爱的陶瓷小怪兽？' },
        reply: {
          en: 'Turn on Symmetry Wheel to pull two cute ears on top, pick Sakura Pink or Matcha glaze, stamp Eyes + Blush, then Fire in the Kiln!',
          zh: '先开「陶轮对称」往斜上方拉出两只小耳朵，选樱花粉或抹茶釉，贴一对萌眼和腮红，再点入窑烧制，萌翻一条街！',
        },
      },
    ],
    llmPersonaPrompt: 'You are Taro, a relaxed, warm pottery artist hosting Cozy Clay Studio in PopTown.',
  },
  drops: ['clay_friend', 'stamp_clay_potter'],
}
