import type { ShopPlugin } from '../shared/street'

export const sunbeamCoffee: ShopPlugin = {
  id: 'sunbeam-coffee',
  slot: 'west-1',
  name: { en: 'Sunbeam Pour-Over', zh: '晴光手冲咖啡馆' },
  tagline: {
    en: 'Slow beans, sunny banter & steaming handheld cups for your stroll.',
    zh: '慢冲好豆、晴天闲聊，端一杯冒热气的特调上街溜达。',
  },
  story: {
    en: 'Opened on the sunniest corner of Main Street so nobody has to browse the internet with cold coffee. Pick your bean & base, and carry your cup live on the street.',
    zh: '开在主街阳光最好的一角——别干巴巴刷网页了，先手冲一杯特调端在手里，再逛这条街才对味。',
  },
  category: 'cafe',
  toy: 'coffee_bar',
  facade: {
    theme: 'coffee',
    signText: 'COFFEE',
    accentHex: '#F3B24B',
    icon: '☕',
  },
  shopkeeper: {
    id: 'keeper-sunbeam',
    name: 'Koji',
    role: { en: 'Head Barista · AI Host', zh: '主理人咖啡师 · AI 店长' },
    avatar: 'maker_amber',
    equippedHandheld: 'hot_pourover',
    greeting: {
      en: 'Morning sunshine! Want a custom pour-over to carry down Main Street, or a cup-sleeve conversation prompt?',
      zh: '早安呀！要不要调一杯专属手冲端在手里逛街？顺便抽一句今天的杯套破冰话～',
    },
    ambientBubbles: [
      { en: 'Fresh Ethiopia Yirgacheffe just bloomed! ☕', zh: '刚闷蒸好一壶耶加雪菲，香气飘半条街啦 ☕' },
      { en: 'Iced coconut latte hits different by the harbor 🥥', zh: '海风生椰拿铁配栈桥落日，绝配 🥥' },
      { en: 'First cup comes with a tiny pixel fortune on the sleeve ✨', zh: '每杯都送一张杯套灵感签 ✨' },
    ],
    dialogueOptions: [
      {
        id: 'recommend',
        label: { en: 'Surprise me with today’s bean', zh: '推荐一款今天最顺口的豆子' },
        reply: {
          en: 'Washed Yirgacheffe over chilled coconut milk — bright jasmine notes up front, zero afternoon slump!',
          zh: '今天必试水洗耶加配冰生椰！前调是清爽白花香，端着逛一圈完全不犯困。',
        },
        bubble: { en: 'Pouring today’s secret roast! ☕', zh: '正在冲今天的私藏豆子！☕' },
      },
      {
        id: 'treat',
        label: { en: 'Who else is grabbing coffee?', zh: '刚才谁来买过咖啡？' },
        reply: {
          en: 'Mina from Nightbreeze Vinyl just grabbed an oat flat white before flipping to her sunset playlist.',
          zh: '晚风唱片行的 Mina 刚打包走一杯燕麦澳白，说一会儿要去放黄昏歌单。',
        },
      },
    ],
    llmPersonaPrompt:
      'You are Koji, the warm indie barista at Sunbeam Pour-Over in PopTown. Speak concisely with cozy cafe banter.',
  },
  drops: ['iced_latte', 'hot_pourover'],
  o2oPerk: {
    label: { en: 'Main Street Barista Secret', zh: '晴光街角小暗号' },
    code: 'POP-POUROVER',
    hint: {
      en: 'Example O2O hook: real indie cafes joining PopTown can place an offline perk code right here!',
      zh: '示例 O2O 彩蛋：未来真实线下独立咖啡馆入驻，可直接在这里放门店暗号福利。',
    },
  },
}
