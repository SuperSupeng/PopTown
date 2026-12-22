export type CupShape = {
  rim: number
  belly: number
  tall: number
  glaze: number
  stamp: number
  lean?: number
  dent?: number
  mark?: string
}
export function cupShape(input: unknown): CupShape | null
export function petGrid(input: unknown): string[] | null
