export type Board = { cards: (number | null)[]; turns: number; pairs: number; until: number }
export function newTable(): { flip(i: number, now?: number): boolean; snapshot(now?: number): Board }
