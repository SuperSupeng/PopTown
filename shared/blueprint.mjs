// All clients, including model-generated drafts, must use this finite grammar.
// Schedules are elapsed time from an explicit UTC instant. No timer per store.
export const day = 86400000
export const games = ['gallery', 'relay', 'garden', 'swap', 'guess']
export const media = ['text', 'tune', 'pixel', 'piece']
export const themes = ['plum', 'sea', 'tea', 'sun']
export const cycles = ['always', 'once', 'daily', 'weekly']
export function hoursAt(rule, now) {
  if (rule.cycle === 'always') return { open: true }
  if (now < rule.at) return { open: false, next: rule.at }
  const period = rule.cycle === 'daily' ? day : rule.cycle === 'weekly' ? 7 * day : 0
  const start = period ? rule.at + Math.floor((now - rule.at) / period) * period : rule.at
  const end = start + rule.hours * 3600000
  if (now < end) return { open: true, end }
  return period ? { open: false, next: start + period } : { open: false }
}

export const blueprintKeys = ['title', 'prompt', 'site', 'theme', 'game', 'medium', 'cycle', 'at', 'hours']
// Parse common requests locally, no chat or profile leaves the device.
export function sketch(text, now = Date.now()) {
  const match = (pattern) => pattern.test(text)
  const game = match(/猜|guess/i)
    ? 'guess'
    : match(/种花|种植|花园|树苗|花圃|花店|garden|plant/i)
      ? 'garden'
      : match(/交换|换走|换取|当铺|换一|swap|exchange/i)
        ? 'swap'
        : match(/接力|续写|合奏|接龙|接着|补一|relay|remix/i)
          ? 'relay'
          : 'gallery'
  const medium = ['guess', 'garden'].includes(game)
    ? 'text'
    : match(/旋律|音[乐符]|哼|唱|声音|节拍|music|melody/i)
      ? 'tune'
      : match(/画|像素|涂鸦|拼豆|draw|pixel/i)
        ? 'pixel'
        : match(/展品|作品|策展|展览|展厅|exhibit/i) && game === 'gallery'
          ? 'piece'
          : 'text'
  const site = match(/书|阅读|图书馆|library/i)
    ? 'library'
    : match(/咖啡|coffee/i)
      ? 'coffee'
      : match(/海边|码头|海港|pier|seaside/i)
        ? 'pier'
        : match(/工位|工作|office/i)
          ? 'office'
          : match(/舞台|演出|合奏|stage/i)
            ? 'stage'
            : medium === 'tune'
              ? 'vinyl'
              : medium === 'pixel'
                ? 'beads'
                : game === 'garden'
                  ? 'picnic'
                  : game === 'guess'
                    ? 'games'
                    : game === 'swap'
                      ? 'coffee'
                      : 'hall'
  const title =
    text.match(/[「《“"]([^」》”"]{1,24})[」》”"]/)?.[1] ||
    { garden: '窗边花圃', swap: '交换小铺', relay: '一起完成', guess: '三人猜信局', gallery: '街角小展' }[
      game
    ]
  const weekly = text.match(/每(?:个)?(?:周|星期)([日一二三四五六天末])/)
  const weekend = match(/周末|weekend/i)
  const cycle =
    weekly || weekend
      ? 'weekly'
      : match(/每天|每日|daily/i)
        ? 'daily'
        : match(/限时|快闪|pop.up/i)
          ? 'once'
          : 'always'
  const time = text.match(
    /(下午|晚[上间]?|早上|上午)?\s*(\d{1,2}|[一二三四五六七八九十])(?:[点时]|[:：](\d{2}))/,
  )
  let hour = time ? (/^\d+$/.test(time[2]) ? Number(time[2]) : '零一二三四五六七八九十'.indexOf(time[2])) : 0
  if (time && /下午|晚/.test(time[1] || '') && hour < 12) hour += 12
  const date = new Date(now + 8 * 3600000)
  if (weekly || weekend) {
    const target = weekend ? 6 : Math.max(0, '日一二三四五六'.indexOf(weekly[1]))
    date.setUTCDate(date.getUTCDate() + target - date.getUTCDay())
  }
  date.setUTCHours(Math.max(0, Math.min(23, hour)), Math.min(59, Number(time?.[3]) || 0), 0, 0)
  const hours = weekend && !time ? 48 : cycle === 'once' ? 24 : 2
  let at = cycle === 'once' && !time ? now : date.getTime() - 8 * 3600000
  if (cycle !== 'always' && at + hours * 3600000 <= now) at += cycle === 'weekly' ? 7 * day : day
  const theme = match(/蓝|海|夜|blue/i)
    ? 'sea'
    : game === 'garden'
      ? 'tea'
      : match(/黄|日|阳光|橘/)
        ? 'sun'
        : 'plum'
  return {
    title,
    prompt: [...text.trim()].slice(0, 120).join(''),
    game,
    medium,
    site,
    theme,
    cycle,
    hours,
    at: cycle === 'always' ? 0 : at,
  }
}
