import type { TRAIL_PLACES } from './places.mjs'
type Destination = (typeof TRAIL_PLACES)[number]
export type Game = 'gallery' | 'relay' | 'garden' | 'swap' | 'guess'
export type Medium = 'text' | 'tune' | 'pixel' | 'piece'
export type Theme = 'plum' | 'sea' | 'tea' | 'sun'
export type Cycle = 'always' | 'once' | 'daily' | 'weekly'
export type Rule = {
  title: string
  prompt: string
  site: Destination
  game: Game
  medium: Medium
  theme: Theme
  cycle: Cycle
  at: number
  hours: number
}
export const games: Game[],
  media: Medium[],
  themes: Theme[],
  cycles: Cycle[],
  day: number,
  blueprintKeys: string[]
export function sketch(text: string, now?: number): Rule
export function hoursAt(rule: Rule, now: number): { open: boolean; next?: number; end?: number }
