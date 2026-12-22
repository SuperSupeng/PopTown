import type { EventEmitter } from 'node:events'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { TownSnapshot } from '../shared/street'

export type McpResult = {
  protocolVersion?: string
  tools?: Array<{ name: string; description: string }>
  content?: Array<{ type: string; text: string }>
}

export type McpResponse = {
  jsonrpc: '2.0'
  id: string | number | null
  result?: McpResult
  error?: { code: number; message: string }
}

export function createPopTownRuntime(options?: {
  craftFile?: string
  dbFile?: string
  publicOrigin?: string
  enableMcp?: boolean
  protectedMcp?: boolean
}): {
  handleApi: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>
  attachWebSocket: (server: EventEmitter) => unknown
  getSnapshot: () => TownSnapshot
  handleMcpCall: (body: Record<string, unknown>) => McpResponse
}
