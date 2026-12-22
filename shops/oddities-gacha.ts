import type { ShopPlugin } from '../shared/street'

export const odditiesGacha: ShopPlugin = {
  id: 'oddities-gacha',
  slot: 'west-5',
  name: { en: 'Oddities Gacha', zh: '怪东西盲盒杂货铺' },
  tagline: {
    en: 'Twist the crank for quirky pixel hats, glowing TV helmets & pocket toys.',
    zh: '免费拧一发怪东西扭蛋机，掉落发光小电视头盔、猫耳、仙女棒与奇葩好物。',
  },
  story: {
    en: 'Packed floor-to-ceiling with shiny capsules collected from across the internet. Everything you pull can be equipped right on your pixel character.',
    zh: '堆满奇奇怪怪彩色扭蛋的小铺子。拧出来的头饰和手持玩具全都能立刻戴在身上炫耀！',
  },
  category: 'gacha',
  toy: 'gacha_box',
  facade: {
    theme: 'gacha',
    signText: 'GACHA',
    accentHex: '#FF78AE',
    icon: '🎰',
  },
  shopkeeper: {
    id: 'keeper-gacha',
    name: 'Pip',
    role: { en: 'Toy Tinkerer · AI Host', zh: '怪玩具收藏家 · AI 店长' },
    avatar: 'artist_rose',
    equippedHat: 'cat_ears',
    equippedHandheld: 'sparkler_wand',
    greeting: {
      en: 'Hehe, feeling lucky? Twist the silver crank and see what bizarre wearable pops out!',
      zh: '嘿嘿，今天手气怎么样？快拧一下银色旋钮，看看会掉出什么奇怪又好玩的装备！',
    },
    ambientBubbles: [
      { en: 'Someone just pulled the Glowing Mini-TV Helmet!! 📺', zh: '刚有人拧出了隐藏款发光小电视头盔！！📺' },
      { en: 'Clunk-clunk! Fresh capsules restocked 🎰', zh: '咔哒咔哒！新一批怪东西扭蛋补货啦 🎰' },
      { en: 'Cat ears + rubber duck = elite street combo 🐱🦆', zh: '樱粉猫耳 + 灵感小黄鸭 = 街区顶配穿搭 🐱🦆' },
    ],
    dialogueOptions: [
      {
        id: 'secret',
        label: { en: 'What is the rarest drop?', zh: '最稀有的隐藏款是什么？' },
        reply: {
          en: 'The Glowing Mini-TV Helmet and the PopTown Sparkler! Try twisting a couple times — capsules are on the house in V0.1.',
          zh: '是「发光小电视头盔」和「街角仙女棒」！V0.1 扭蛋全免费，多拧几次把图鉴集齐吧～',
        },
      },
      {
        id: 'duck',
        label: { en: 'Why is there a rubber duck?', zh: '扭蛋里怎么还有一只小黄鸭？' },
        reply: {
          en: 'Every builder needs a Debugging Rubber Duck on a walk. Tell it your bug and it solves itself by the fountain.',
          zh: '每个创造者散步都需要一只灵感小黄鸭！对着它念叨 30 秒，走完喷泉那圈灵感就来了。',
        },
      },
    ],
    llmPersonaPrompt: 'You are Pip, a playful eccentric capsule toy tinkerer at Oddities Gacha.',
  },
  drops: ['tv_helmet', 'cat_ears', 'pixel_shades', 'frog_cap', 'sparkler_wand', 'rubber_duck'],
}
