import { space } from '../bayIdentity'

export const books = [
  {
    zh: [
      '没有地址的信',
      '早班船留下一封信，信封上只画着一扇亮灯的窗。小邮差沿着海湾走，第一盏灯是咖啡馆的。店主说，信里闻得见松木，去山上问问吧。',
      '山里的冥想堂没有窗，只有一整面敞开的山谷。守门人指了指溪水。倒影里，工坊的窗一扇接一扇亮起来。',
      '信被放在共享长桌的正中。第二天，信封上多了一行铅笔字。“致每一个曾为陌生人留灯的人。”',
    ],
    en: [
      'The Unaddressed Letter',
      'The ferry left a letter with only a lit window drawn on the envelope. The courier tried the café. “It smells of pine. Try uphill.”',
      'The meditation hall had no windows, just a view over the valley. The keeper pointed at the creek. Reflected in it, the windows of the studio lit up one by one.',
      'The letter went to the middle of the long desk. By morning someone had pencilled in the address. “To everyone who has left a light on for a stranger.”',
    ],
  },
  {
    zh: [
      '海湾拾音记',
      '七点的码头。渔线绷紧之前，先有一声很轻的木响。那是老渔夫把茶杯搁在钓凳上。',
      '中午的工坊。四把键盘彼此追赶。忽然同时停下来，是楼下的食堂揭开了汤锅。',
      '黄昏的舞台。我把录下来的声音放给乐手听。他说，前奏已经有了，现在只等海风来做和声。',
    ],
    en: [
      'A Field Recording',
      'Seven on the pier. A soft wooden sound before the line goes taut. The old angler has set his teacup down on the stool.',
      'Noon at the studio. Four keyboards chase each other, then stop all at once. Downstairs, the cook lifts the lid on the soup.',
      'Dusk on stage. I play my recordings for the guitarist. “That’s our intro. Now we wait for the sea breeze to sing harmony.”',
    ],
  },
  {
    zh: [
      '借来的春天',
      '去年我从图书馆借了本植物志，在樱花那一页发现一枚小小的种子。管理员说，种子也可以外借。',
      '整整一个冬天，花盆里什么也没有。直到今天晨跑回来，我看见两片嫩叶托着一滴水。',
      '我续借了春天。等这棵树结了果，我要把每一颗种子都还给图书馆。',
    ],
    en: [
      'Spring on Loan',
      'Last year I borrowed a field guide and found a seed on the page about cherry blossoms. The librarian told me seeds were available on loan too.',
      'All winter, nothing stirred in the pot. Until today, when I came back from a run to find two tiny leaves holding up a drop of water.',
      'I renewed my loan of spring. When the tree bears fruit, I’ll return every seed to the library.',
    ],
  },
]

export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* The bench stays usable in private mode. */
  }
}
export const deskKey = 'poptown.desk.' + space
const bookKey = 'poptown.reading.' + space
export function bookPosition(book: number = readLocal(bookKey, 0)) {
  const index = Number.isInteger(book) && books[book] ? book : 0
  const page = readLocal('bay.book.' + index, 1)
  return { book: index, page: Number.isInteger(page) && page > 0 && page < books[index].zh.length ? page : 1 }
}
export function savePage(book: number, page: number) {
  writeLocal(bookKey, book)
  writeLocal('bay.book.' + book, page)
  window.dispatchEvent(new CustomEvent('town:reading', { detail: { book, page } }))
}

// Only time intervals are needed to derive a rhythm. The goal text never
// enters the journal, and importing a session into a score is opt-in.
type Session = { start: number; end: number }
const timeline = deskKey + '.intervals'
export function focusStarted(end: number) {
  const start = Date.now()
  if (end <= start) return
  const entries = readLocal<Session[]>(timeline, [])
  writeLocal(timeline, [...entries.slice(-7), { start, end }])
}
export function focusEnded(end: number) {
  writeLocal(
    timeline,
    readLocal<Session[]>(timeline, []).map((s) => (s.end === end ? { ...s, end: Math.min(end, Date.now()) } : s)),
  )
}
export function focusDurations() {
  const now = Date.now()
  return readLocal<Session[]>(timeline, [])
    .map((s) => Math.max(0, Math.min(s.end, now) - s.start))
    .filter((ms) => ms > 0)
}
export function deskSong(objects: number[], sessions: number[] = []) {
  const tones = [1, 3, 5, 6, 8, 2, 5]
  const notes = Array.from({ length: 16 }, (_, i) => {
    const duration = sessions.length ? sessions[Math.floor(i / 4) % sessions.length] / 60000 : 0
    const pulse = duration ? Math.max(1, Math.round(duration)) : 3
    if (i % 4 === 3 && (pulse % 3 || !sessions.length)) return 0
    const item = objects[i % objects.length]
    if (!item && i % 4 !== 0) return 0
    return tones[(item + Math.floor(i / 4) + pulse) % tones.length]
  })
  return {
    notes,
    bpm: sessions.length
      ? Math.min(126, 72 + Math.round(sessions.reduce((a, b) => a + b) / sessions.length / 60000))
      : 96,
  }
}

// One active session per tab. Never publish a previous goal on another
// device, another room or after the original timer has ended.
export type Timer = { end: number; task: string; desk: number }
const activeKey = deskKey + '.timer'
export function storedTimer(value: unknown, now = Date.now()): Timer | undefined {
  if (!value || typeof value !== 'object') return
  const { end, task, desk } = value as Timer
  if (
    !Number.isSafeInteger(end) ||
    end <= 0 ||
    end > now + 3600000 ||
    end <= now - 86400000 ||
    !Number.isInteger(desk) ||
    desk < 0 ||
    desk > 3 ||
    typeof task !== 'string'
  )
    return
  return { end, desk, task: end > now ? task.slice(0, 56) : '' }
}
export function restoreTimer(): Timer | undefined {
  try {
    return storedTimer(JSON.parse(sessionStorage.getItem(activeKey) ?? 'null'))
  } catch {
    return
  }
}
export function persistTimer(timer?: Timer) {
  try {
    if (timer) sessionStorage.setItem(activeKey, JSON.stringify(timer))
    else sessionStorage.removeItem(activeKey)
  } catch {
    // Timers remain functional in memory when storage is disabled.
  }
}
