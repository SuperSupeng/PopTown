export type BayHubOptions = {
  timers?: 'timeout' | 'alarm'
  onAlarm?: (at: number | null) => void
}

export function createBayHub(
  connect?: () => unknown,
  options?: BayHubOptions,
): {
  accept: (space: string, ws: unknown) => void
  restore: (space: string, ws: unknown, meta: unknown) => void
  tick: (now?: number) => void
  prune: () => void
}
