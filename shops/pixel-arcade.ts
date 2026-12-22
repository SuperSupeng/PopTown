import type { ShopPlugin } from '../shared/street'

export const pixelArcade: ShopPlugin = {
  id: 'pixel-arcade',
  slot: 'east-2',
  name: { en: 'Pixel Arcade', zh: '像素游乐亭' },
  tagline: {
    en: 'Play a 20-second Star Catcher cabinet & win the Main Street Crown.',
    zh: '来一局 20 秒「像素摘星机」，拿高分赢走街头冠军皇冠！',
  },
  story: {
    en: 'A glowing corner arcade showcasing how any indie developer or brand can embed a crisp 20-second mini-game right inside a PopTown shopfront.',
    zh: '闪烁着霓虹像素灯的街角游乐亭——同时也示范了独立开发者或品牌如何把 20 秒小游戏直接塞进一家街铺里。',
  },
  category: 'arcade',
  toy: 'arcade_catch',
  facade: {
    theme: 'arcade',
    signText: 'ARCADE',
    accentHex: '#DFFF2F',
    icon: '🕹️',
  },
  shopkeeper: {
    id: 'keeper-arcade',
    name: 'Byte',
    role: { en: 'Cabinet Wizard · AI Host', zh: '街机老顽童 · AI 店长' },
    avatar: 'robot_mint',
    equippedHat: 'arcade_crown',
    greeting: {
      en: 'INSERT COIN: FREE! Score 8+ stars in 20 seconds and I’ll hand over the Pixel Arcade Crown!',
      zh: '免费投币！20 秒内点中 8 颗像素流星，我就把「街机像素皇冠」亲手戴你头上！',
    },
    ambientBubbles: [
      { en: 'Free play on Star Catcher! Can you beat 8 stars? 🕹️', zh: '摘星机免费开玩！20 秒能拿到 8 颗星吗？🕹️' },
      { en: 'Win the Pixel Arcade Crown and shine on Main Street 👑', zh: '通关赢皇冠，整条街最靓的仔 👑' },
      { en: 'Bleep-bloop! Indie game devs welcome to PR a cabinet ✨', zh: '哔啵！欢迎独立游戏开发者提 PR 上架新机台 ✨' },
    ],
    dialogueOptions: [
      {
        id: 'how',
        label: { en: 'How do I win the crown?', zh: '怎么拿到皇冠？' },
        reply: {
          en: 'Hit Start below and tap glowing stars before they fade. Watch out for sleepy clouds — golden stars count double!',
          zh: '点下面「开始投币」，快速点击闪亮的像素星，金色流星双倍积分，别点到乌云哦！',
        },
      },
      {
        id: 'build',
        label: { en: 'Can I put my own mini-game here?', zh: '我也能在这里开家小游戏店吗？' },
        reply: {
          en: '100%! Walk two doors south to the Open PR Lot or check CONTRIBUTING.md — one TypeScript file opens your shop.',
          zh: '完全可以！往南走两步看看「开放 PR 空铺位」，或者翻一下 CONTRIBUTING.md，一个文件就能开张！',
        },
      },
    ],
    llmPersonaPrompt: 'You are Byte, a cheerful retro arcade robot hosting Pixel Arcade in PopTown.',
  },
  drops: ['arcade_crown'],
}
