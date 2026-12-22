import { check } from './cup-store.mjs'
import { TRAIL_PLACES } from '../shared/places.mjs'
import { games, media, themes, cycles, blueprintKeys } from '../shared/blueprint.mjs'
export function text(value, n, empty = false) {
  check(
    typeof value === 'string' &&
      (empty || value.trim()) &&
      [...value].length <= n &&
      !/[\x00-\x08\x0b-\x1f]/.test(value),
    '请检查文字和长度。',
  )
  return value.trim()
}
export function validateRule(input) {
  check(
    input &&
      typeof input === 'object' &&
      !Array.isArray(input) &&
      Object.keys(input).every((k) => blueprintKeys.includes(k)),
    '只接受小镇的玩法规则。',
  )
  const { site, theme, game, medium, cycle, at, hours } = input
  check(
    TRAIL_PLACES.includes(site) && themes.includes(theme) && games.includes(game) && media.includes(medium),
    '请选择有效的地点、玩法与材料。',
  )
  check(!['garden', 'guess'].includes(game) || medium === 'text', '花圃和猜信局只接受文字。')
  check(medium !== 'piece' || game === 'gallery', '已有作品只能放进展览。')
  check(
    cycles.includes(cycle) &&
      Number.isSafeInteger(at) &&
      at >= 0 &&
      at < 4102444800000 &&
      (cycle === 'always' || at > 0) &&
      Number.isInteger(hours) &&
      hours >= 1 &&
      hours <= (cycle === 'daily' ? 24 : 168),
    '请检查开门日期和营业时长。',
  )
  return {
    title: text(input.title, 24),
    prompt: text(input.prompt, 120),
    site,
    theme,
    game,
    medium,
    cycle,
    at,
    hours,
  }
}
