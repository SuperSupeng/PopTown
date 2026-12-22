import type { ShopPlugin } from '../shared/street'

export const perlerStudio: ShopPlugin = {
  id: 'perler-studio',
  slot: 'west-3',
  name: { en: 'Pixel Bead Lab', zh: '像素拼豆手作屋' },
  tagline: {
    en: 'Place candy-colored beads on a 12×12 pegboard, iron-fuse & wear your custom charm live!',
    zh: '在 12×12 钉板一颗颗放彩色拼豆，熨斗烫豆定型后直接挂在身上逛主街！',
  },
  story: {
    en: 'Inspired by cozy weekend craft bars where you lose track of time placing tiny pixel beads. Iron your pattern into a keychain, hang it on the live street wall, and carry your exact 12×12 design across PopTown!',
    zh: '灵感来自线下最解压的像素拼豆手作馆：挑颜色、点钉板、拿熨斗「滋——」地烫平定型，然后把这件独一无二的作品挂上街区展示墙、甚至直接拎在手里逛街！',
  },
  category: 'craft',
  toy: 'perler_beads',
  facade: {
    theme: 'beads',
    signText: 'BEADS',
    accentHex: '#00B3FA',
    icon: '🧩',
  },
  shopkeeper: {
    id: 'keeper-beads',
    name: 'Nori',
    role: { en: 'Bead Crafter · AI Host', zh: '拼豆主理人 · AI 店长' },
    avatar: 'builder_cyan',
    equippedHandheld: 'bead_charm',
    greeting: {
      en: 'Grab some tweezers! Pick a starter template or freehand your own 12×12 pixel charm, then hit Iron & Fuse!',
      zh: '镊子给你准备好啦！可以直接选可爱模板改色，或者自由点一个 12×12 像素图案，烫完就能挂身上逛街！',
    },
    ambientBubbles: [
      { en: 'The ironing press is warm — come make a pixel charm! 🧩', zh: '熨斗预热好啦，进来免费拼一颗像素挂件！🧩' },
      { en: 'Your fused 12×12 bead art renders live in your hand! ✨', zh: '你亲手烫的拼豆会直接渲染在你的小人手里哦 ✨' },
      { en: 'Check the Bead Wall to see what neighbors crafted today 🎨', zh: '快来看看展示墙上邻居们今天拼的怪可爱挂件 🎨' },
    ],
    dialogueOptions: [
      {
        id: 'idea',
        label: { en: 'What should I bead first?', zh: '新手推荐拼什么最出片？' },
        reply: {
          en: 'Try the Pixel Cat or Mini TV template and swap the colors to match your avatar — takes 20 seconds and looks awesome on Main Street!',
          zh: '推荐先点一下「像素小猫」或「迷你小电视」模板，再换两颗荧光绿/樱花粉豆子，20 秒就能烫出超萌挂件！',
        },
      },
      {
        id: 'iron',
        label: { en: 'Does it really show up on the street?', zh: '烫完真的能带回街上显摆吗？' },
        reply: {
          en: '100%! Once you iron & equip it, your pixel character actually carries your exact 12×12 bead pattern while walking!',
          zh: '必须的！点「烫豆并挂身上逛街」后，引擎会把你的 12×12 图案实时变成像素道具，全街都能看见！',
        },
      },
    ],
    llmPersonaPrompt: 'You are Nori, an upbeat indie craft host at Pixel Bead Lab in PopTown.',
  },
  drops: ['bead_charm', 'stamp_bead_artist'],
}
