import type { ShopPlugin } from '../shared/street'

export const nightbreezeVinyl: ShopPlugin = {
  id: 'nightbreeze-vinyl',
  slot: 'west-2',
  name: { en: 'Nightbreeze Vinyl', zh: '晚风黑胶唱片行' },
  tagline: {
    en: 'Pick a street mood, spin real lo-fi chiptunes & collect 7" records.',
    zh: '选一种此刻心情，现场播放像素黑胶旋律，顺手带走一张七寸彩胶。',
  },
  story: {
    en: 'A tiny second-hand record nook inspired by Shimokitazawa basements. Tell Mina how your day feels and she drops the needle on a live synthesized groove.',
    zh: '灵感来自下北泽地下室的小小二手唱片行。告诉 Mina 你今天的心情，她就帮你落针放一段专属旋律。',
  },
  category: 'music',
  toy: 'vinyl_deck',
  facade: {
    theme: 'vinyl',
    signText: 'VINYL',
    accentHex: '#B68CE8',
    icon: '🎵',
  },
  shopkeeper: {
    id: 'keeper-vinyl',
    name: 'Mina',
    role: { en: 'Crate Digger · AI Host', zh: '黑胶主理人 · AI 店长' },
    avatar: 'founder_lilac',
    equippedHat: 'studio_headphones',
    equippedHandheld: 'vinyl_disc',
    greeting: {
      en: 'Step inside — the needle is warm. What kind of soundtrack does your walk need right now?',
      zh: '进来避避风吧，唱机刚预热好。你今天的散步需要什么节奏的 BGM？',
    },
    ambientBubbles: [
      { en: 'Spinning Sunset Bossa on Deck A 🎵', zh: 'A 盘正在放《落日波萨诺瓦》🎵' },
      { en: 'Drop your mood — I’ll pick a 7-inch groove 💿', zh: '告诉我今天的心情，帮你挑一张七寸黑胶 💿' },
      { en: 'Late-night lo-fi tastes better with harbor breeze 🌙', zh: '晚风配 Lo-Fi，最适合放空 🌙' },
    ],
    dialogueOptions: [
      {
        id: 'chill',
        label: { en: 'Need something cozy & slow', zh: '想听点松弛治愈的' },
        reply: {
          en: 'Try "Harbor Lo-Fi" on the turntable below — soft rhodes chords and gentle vinyl pulse. Take this 7" record for your Pocket!',
          zh: '试试下面唱机的「海湾晚风 Lo-Fi」，柔和电钢配轻拍。这张七寸彩胶送你装进口袋！',
        },
        grantItemId: 'vinyl_disc',
      },
      {
        id: 'upbeat',
        label: { en: 'Give me retro arcade energy', zh: '来点像素复古元气感' },
        reply: {
          en: 'Switching to "Pixel City Pop"! Put on these Amber DJ Headphones so the whole block knows you have taste.',
          zh: '切到「像素城市流行」！顺便戴上这副暖金唱片耳机，整条街都知道你很会听。',
        },
        grantItemId: 'studio_headphones',
      },
    ],
    llmPersonaPrompt: 'You are Mina, a chill indie record shop curator at Nightbreeze Vinyl in PopTown.',
  },
  drops: ['vinyl_disc', 'studio_headphones'],
}
