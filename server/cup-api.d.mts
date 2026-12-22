import type { IncomingMessage, ServerResponse } from 'node:http'
import type { PreviewServer, ViteDevServer } from 'vite'
export function createCupAPI(filename?: string): {
  middleware(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void>
  connect(): import('node:sqlite').DatabaseSync
  close(): void
}
export function attachCupAPI(server: ViteDevServer | PreviewServer): ReturnType<typeof createCupAPI>
