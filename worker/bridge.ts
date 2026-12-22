// Both the classic Node server and the Cloudflare runtime use the same store,
// websocket state machines and business rules. Only transport and storage differ.
export class RoomDatabase {
  constructor(private readonly sql: SqlStorage) {}

  exec(schema: string) {
    // Only static schema statements reach this method. User values are bound below.
    this.sql.exec(schema).toArray()
  }

  prepare(query: string) {
    const execute = (...values: SqlStorageValue[]) => this.sql.exec(query, ...values)
    return {
      get: (...values: SqlStorageValue[]) => execute(...values).toArray()[0],
      all: (...values: SqlStorageValue[]) => execute(...values).toArray(),
      run: (...values: SqlStorageValue[]) => {
        const cursor = execute(...values)
        cursor.toArray()
        return { changes: cursor.rowsWritten }
      },
    }
  }

  gallery() {
    const sql = this.sql
    sql.exec('CREATE TABLE IF NOT EXISTS gallery (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)')
    return {
      load() {
        const saved = sql.exec<{ payload: string }>('SELECT payload FROM gallery WHERE id=1').toArray()[0]
        return saved ? JSON.parse(saved.payload) : undefined
      },
      save(data: object) {
        sql.exec('INSERT OR REPLACE INTO gallery VALUES(1,?)', JSON.stringify(data))
      },
    }
  }
}

export function requestAdapter(request: Request) {
  const url = new URL(request.url)
  const headers = Object.fromEntries(request.headers)
  headers.host = url.host
  return {
    headers,
    method: request.method,
    url: url.pathname + url.search,
    socket: { encrypted: url.protocol === 'https:', remoteAddress: headers['cf-connecting-ip'] || 'local' },
    async *[Symbol.asyncIterator]() {
      if (request.body) yield* request.body
    },
    async readObject(limit: number) {
      let length = 0
      let source = ''
      const decoder = new TextDecoder()
      for await (const chunk of this) {
        if ((length += chunk.byteLength) > limit)
          throw Object.assign(Error('Body too large'), { status: 413 })
        source += decoder.decode(chunk, { stream: true })
      }
      source += decoder.decode()
      try {
        const data = JSON.parse(source || '{}')
        if (data && typeof data === 'object' && !Array.isArray(data)) return data
      } catch {
        /* never echo an invalid request */
      }
      throw Error('Invalid JSON')
    },
  }
}

export class Reply {
  private headers = new Headers({ 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' })
  statusCode = 200
  result?: Response
  setHeader(name: string, value: string) {
    this.headers.set(name, value)
  }
  writeHead(status: number, extra: Record<string, string> = {}) {
    this.statusCode = status
    for (const [key, value] of Object.entries(extra)) this.setHeader(key, value)
  }
  end(body?: string) {
    this.result = new Response(body, { status: this.statusCode, headers: this.headers })
  }
}

export type BaySocketMeta = {
  kind: 'bay'
  space: string
  id: string
  key: string
  me: Record<string, unknown> | null
  helloDeadline: number
}

export type MainSocketMeta = {
  kind: 'ws'
  actorId: string | null
  sessionHash?: string | null
  actor?: Record<string, unknown> | null
}

export type SocketMeta = BaySocketMeta | MainSocketMeta

const encoder = new TextEncoder()

// Adapts a Cloudflare Hibernatable WebSocket to the event interface shared with
// the Node server while persisting per-socket session metadata on the edge socket.
export class HibernatingSocket {
  private onMessage?: (message: string, binary: boolean) => void
  private onClose?: () => void
  private onError?: () => void
  private closed = false

  constructor(
    readonly raw: WebSocket,
    private readonly limit: number,
  ) {}

  get readyState() {
    return this.closed ? 3 : this.raw.readyState
  }

  get bufferedAmount() {
    return this.raw.bufferedAmount ?? 0
  }

  send(message: string) {
    if (this.closed) return
    try {
      this.raw.send(message)
    } catch {
      this.dispatchClose()
    }
  }

  close(code?: number, reason?: string) {
    if (this.closed) return
    try {
      this.raw.close(code, reason)
    } catch {
      // ignore already-closing socket
    }
    this.dispatchClose()
  }

  terminate() {
    this.close(1008, 'Session ended')
  }

  on(type: 'message' | 'close' | 'error', handle: (message?: string, binary?: boolean) => void) {
    if (type === 'message') this.onMessage = handle as (message: string, binary: boolean) => void
    else if (type === 'close') this.onClose = handle as () => void
    else if (type === 'error') this.onError = handle as () => void
  }

  setMeta(meta: SocketMeta) {
    if (this.closed) return
    try {
      this.raw.serializeAttachment(meta)
    } catch {
      // ignore closed socket attachment updates
    }
  }

  getMeta(): SocketMeta | null {
    try {
      return (this.raw.deserializeAttachment() as SocketMeta | null) ?? null
    } catch {
      return null
    }
  }

  dispatchMessage(data: string | ArrayBuffer) {
    if (this.closed) return
    if (typeof data !== 'string') {
      this.close(1003, 'Text required')
      return
    }
    if (data.length > this.limit || encoder.encode(data).byteLength > this.limit) {
      this.close(1009, 'Message too large')
      return
    }
    try {
      this.onMessage?.(data, false)
    } catch {
      this.close(1011, 'Room unavailable')
    }
  }

  dispatchError() {
    if (this.closed) return
    this.onError?.()
  }

  dispatchClose() {
    if (this.closed) return
    this.closed = true
    this.onClose?.()
  }
}
