import type { ShopPlugin } from '../shared/street'

export const snapboxPolaroid: ShopPlugin = {
  id: 'snapbox-polaroid',
  slot: 'west-4',
  name: { en: 'SnapBox Polaroid', zh: 'SnapBox 像素拍立得' },
  tagline: {
    en: 'Pose in your pixel gear & develop a real downloadable retro Polaroid PNG.',
    zh: '穿着你的像素装备进亭合拍，一键冲洗可保存分享的复古拍立得 PNG。',
  },
  story: {
    en: 'No filters, just crisp 16-bit sunlight and genuine instant film borders. Grab a solo portrait or invite a strolling neighbor into the frame.',
    zh: '没有繁琐滤镜，只有清透的像素阳光和复古相纸边框。单人打卡、或者拉路过的邻居入镜都超好看。',
  },
  category: 'photo',
  toy: 'polaroid_booth',
  facade: {
    theme: 'photo',
    signText: 'PHOTO',
    accentHex: '#48C9F5',
    icon: '📸',
  },
  shopkeeper: {
    id: 'keeper-photo',
    name: 'Sora',
    role: { en: 'Instant Photographer · AI Host', zh: '街头摄影师 · AI 店长' },
    avatar: 'nomad_teal',
    equippedHandheld: 'pixel_camera',
    greeting: {
      en: 'Say pixel-cheese! Your current hat & handheld item show up right in the Polaroid. Ready to snap?',
      zh: '准备好笑一个了吗？你现在戴的头饰和手里端的东西都会洗进相纸里，随时开拍！',
    },
    ambientBubbles: [
      { en: 'Free Polaroid film all day — strike a pose! 📸', zh: '今日像素相纸免费，快进亭拍一张！📸' },
      { en: 'Bring a friend or your favorite hat into the booth ✨', zh: '戴上刚抽到的怪头饰来拍立得超上镜 ✨' },
      { en: 'Click! Developing memories at 32×32 resolution 🖼️', zh: '咔嚓！正在把此刻冲洗成像素回忆 🖼️' },
    ],
    dialogueOptions: [
      {
        id: 'tips',
        label: { en: 'How do I make the best shot?', zh: '怎么拍最出片？' },
        reply: {
          en: 'Grab a steaming coffee at Sunbeam or a Mini-TV Helmet at Oddities Gacha first, then pick Sunset Harbor backdrop!',
          zh: '先去晴光咖啡端杯拿铁，或者去扭蛋机抽个发光小电视头盔，再选「海湾落日」背景，发朋友圈必被问链接！',
        },
      },
      {
        id: 'cam',
        label: { en: 'Can I carry a camera too?', zh: '我也想挂一台像素相机！' },
        reply: {
          en: 'Absolutely — here’s a spare SnapBox Instant Cam for your Pocket. Wear it on your stroll!',
          zh: '没问题！这台备用 SnapBox 像素相机送你放进口袋，挂着逛街超有范。',
        },
        grantItemId: 'pixel_camera',
      },
    ],
    llmPersonaPrompt: 'You are Sora, an enthusiastic street instant-film photographer at SnapBox Polaroid.',
  },
  drops: ['pixel_camera', 'stamp_polaroid'],
}
