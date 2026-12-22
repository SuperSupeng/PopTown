import type { DistrictId, Lang, LocalizedText, StatusMood } from '../../shared/street'

export function pickText(lang: Lang, text: LocalizedText): string {
  return lang === 'zh' ? text.zh : text.en
}

export function t(lang: Lang, zh: string, en: string): string {
  return lang === 'zh' ? zh : en
}

export const MOOD_META: Record<StatusMood, { emoji: string; label: LocalizedText }> = {
  strolling: { emoji: '🚶', label: { zh: '随处溜达', en: 'Strolling' } },
  coffee_break: { emoji: '☕', label: { zh: '喝杯咖啡', en: 'Coffee Break' } },
  vibing: { emoji: '🎵', label: { zh: '听歌放空', en: 'Vibing' } },
  open_to_chat: { emoji: '💬', label: { zh: '欢迎搭话', en: 'Open to Chat' } },
  creating: { emoji: '✨', label: { zh: '找点灵感', en: 'Creating' } },
}

export const DISTRICT_META: Record<DistrictId, { emoji: string; name: LocalizedText }> = {
  square: { emoji: '⛲', name: { zh: '中心喷泉广场', en: 'Fountain Square' } },
  shops: { emoji: '🏮', name: { zh: '灵感一条街', en: 'Main Street Shops' } },
  sakura: { emoji: '🌸', name: { zh: '樱花茶林', en: 'Sakura Glade' } },
  harbor: { emoji: '⛵', name: { zh: '海湾栈桥', en: 'Harbor Boardwalk' } },
  stage: { emoji: '🔥', name: { zh: '海边营火舞台', en: 'Campfire Stage' } },
}

export const QUICK_EMOTES = ['👋', '☕', '🎵', '📸', '✨', '❤️', '🔥', '🎣'] as const
