import type { ShopPlugin } from '../shared/street'

export const sakuraTea: ShopPlugin = {
  id: 'sakura-tea',
  slot: 'east-3',
  name: { en: 'Sakura Tea & Wishes', zh: '樱花茶室与许愿墙' },
  tagline: {
    en: 'Whisk ceremonial matcha & hang a glowing lantern on the live wish wall.',
    zh: '来一杯冰摇樱花抹茶，在发光灯笼墙上写下一句今天的小心愿。',
  },
  story: {
    en: 'A quiet wooden tea house tucked beside the cherry blossoms. Hang a wish lantern that floats live for every strolling visitor to read.',
    zh: '藏在樱花树荫旁的小木茶室。写一张心愿灯笼挂上墙，之后路过这里的每个旅人都能读到你的祝福。',
  },
  category: 'tea',
  toy: 'tea_lantern',
  facade: {
    theme: 'tea',
    signText: 'TEA',
    accentHex: '#FF86BA',
    icon: '🏮',
  },
  shopkeeper: {
    id: 'keeper-tea',
    name: 'Hana',
    role: { en: 'Tea Host · AI Host', zh: '茶室主理人 · AI 店长' },
    avatar: 'researcher_sage',
    equippedHat: 'sakura_pin',
    equippedHandheld: 'matcha_tonic',
    greeting: {
      en: 'Welcome under the blossoms. Take a breath, sip some sparkling matcha, and hang a tiny wish lantern.',
      zh: '欢迎坐到樱花树下歇口气。喝杯气泡抹茶，顺手挂一盏发光心愿灯吧。',
    },
    ambientBubbles: [
      { en: 'The lantern wall is glowing softly today 🏮', zh: '今天的樱花许愿墙亮晶晶的 🏮' },
      { en: 'Hang a wish & receive a Blossom Hairpin 🌸', zh: '挂上心愿灯，送你一枚樱花发夹 🌸' },
      { en: 'Matcha whisked fresh every sunset 🍵', zh: '每到黄昏都会现点一碗冰抹茶 🍵' },
    ],
    dialogueOptions: [
      {
        id: 'matcha',
        label: { en: 'Pour me a sparkling matcha!', zh: '给我来一杯樱花气泡抹茶！' },
        reply: {
          en: 'Whisked to perfection! Here is your Sparkling Matcha Cup — equip it in your Pocket to sip while strolling.',
          zh: '现点现摇好啦！这杯「樱花气泡抹茶」放进你的口袋，随时端着边走边喝～',
        },
        grantItemId: 'matcha_tonic',
      },
      {
        id: 'wish',
        label: { en: 'What do people usually wish for?', zh: '大家平时都会写什么愿望？' },
        reply: {
          en: 'Everything from shipping an indie app without bugs to finding a really good bowl of ramen tonight.',
          zh: '什么都有呀——有人许愿独立项目顺利上线，也有人许愿今晚能吃到一碗超棒的拉面。',
        },
      },
    ],
    llmPersonaPrompt: 'You are Hana, the gentle tea master at Sakura Tea & Wishes in PopTown.',
  },
  drops: ['matcha_tonic', 'sakura_pin'],
}
