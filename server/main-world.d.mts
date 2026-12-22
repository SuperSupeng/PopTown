export type MainWorldOptions = {
  craftStore?: { load: () => object | undefined; save: (data: object) => void }
  dbFile?: string
  publicOrigin?: string
  protectedMcp?: boolean
  enableMcp?: boolean
}

export function createMainWorld(options?: MainWorldOptions): {
  handleApi: (req: unknown, res: unknown) => Promise<boolean>
  getSnapshot: () => unknown
  handleMcpCall: (body: unknown) => unknown
  sockets: Map<unknown, string | null>
  refresh: () => void
  allowsSocket: (req: unknown) => boolean
  accept: (ws: unknown) => void
  restoreSocket: (ws: unknown, meta: unknown) => void
}
