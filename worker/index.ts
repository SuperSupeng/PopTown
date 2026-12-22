import { drillName, restoreSample, verifyRestore } from './recovery'
import { version } from '../shared/version.mjs'
import { isCloudRequest, isRoomRequest, isSocket } from '../shared/routes.mjs'
import { DurableObject } from 'cloudflare:workers'
import { harborSource } from '../server/harbor.mjs'
import { readSpace } from '../shared/room.mjs'
import { rememberRoom, retireRoom } from '../server/resident-data.mjs'
import { accountMail } from '../server/account-mail.mjs'
import { resolveIdentity, roomOwner } from '../server/identity.mjs'
import { setupRoom, roomHandler } from '../server/room-api.mjs'
import { createMainWorld } from '../server/main-world.mjs'
import { createBayHub } from '../server/bay-live.mjs'
import {
  RoomDatabase,
  Reply,
  requestAdapter,
  HibernatingSocket,
  type BaySocketMeta,
  type MainSocketMeta,
} from './bridge'

const fail = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
const missing = () => fail(404, 'Not found')

// A SQLite-backed object owns one named room. The public street shares the
// default room only. Hibernatable WebSockets let idle rooms sleep without
// accruing active compute duration.
export class PopTownRoomDO extends DurableObject<Env> {
  private recovery: 'disabled' | 'pending' | 'verified' | 'failed' = 'disabled'
  private readonly db: RoomDatabase
  private readonly api: ReturnType<typeof roomHandler>
  private readonly bay: ReturnType<typeof createBayHub>
  private street?: ReturnType<typeof createMainWorld>
  private readonly sockets = new Map<WebSocket, HibernatingSocket>()
  private scheduledAlarm: number | null = null
  private roomDue: number | null = null
  private retireDue: number | null = null
  private visitors = new Map<string, { start: number; weight: number }>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    const enabled = (env as Env & { POPTOWN_RECOVERY_DRILL?: string }).POPTOWN_RECOVERY_DRILL === 'enabled'
    if (enabled && ctx.id.equals(env.TOWN_ROOM.idFromName('room:town'))) {
      this.recovery = 'pending'
      ctx.waitUntil(this.runRecoveryCheck())
    }
    this.db = new RoomDatabase(ctx.storage.sql)
    ctx.storage.transactionSync(() => setupRoom(this.db))
    const connect = () => this.db
    this.api = roomHandler(
      connect,
      (_db: RoomDatabase, _write: boolean, run: () => unknown) => ctx.storage.transactionSync(run),
      async (space: string, owner: string, id: string, shareText = false) =>
        space === 'town'
          ? harborSource(this.db, space, owner, id, shareText)
          : JSON.parse(
              await env.TOWN_ROOM.getByName('room:' + space).readHarborWork(space, owner, id, shareText),
            ),
      {
        mail: accountMail(env),
        operator: (token, secret) => env.TOWN_ROOM.getByName('room:town').isOperator(token, secret),
        remoteOwner: (space: string, token: string, secret: string, remember = false) =>
          env.TOWN_ROOM.getByName('room:town').resolveResident(space, token, secret, remember),
      },
    )
    this.bay = createBayHub(connect, {
      timers: 'alarm',
      onAlarm: (at) => this.syncAlarm(at),
    })
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    this.restoreSockets()
    this.scheduleCleanup()
  }

  private async runRecoveryCheck() {
    const storage = this.ctx.storage
    const key = 'maintenance:release:' + version
    try {
      const bookmark = await storage.getCurrentBookmark()
      const last = await storage.get<{ bookmark: string; status: string; at: number }>(key)
      if (last?.status === 'verified') {
        this.recovery = 'verified'
        return
      }
      if (last && Date.now() - last.at < 300000) {
        this.recovery = 'failed'
        return
      }
      const point = { bookmark: last?.bookmark ?? bookmark, at: Date.now() }
      await storage.put(key, { ...point, status: 'pending' })
      const ok = await verifyRestore(() => this.env.TOWN_ROOM.getByName(drillName))
      this.recovery = ok ? 'verified' : 'failed'
      await storage.put(key, { ...point, status: this.recovery })
    } catch {
      this.recovery = 'failed'
    }
    if (this.recovery === 'failed') console.error({ event: 'recovery_drill_failed' })
  }

  private isCanary() {
    return this.ctx.id.equals(this.env.TOWN_ROOM.idFromName(drillName))
  }

  async stageSample(nonce: string) {
    return restoreSample(this.isCanary(), this.ctx.storage, nonce)
  }

  async restartSample() {
    if (!this.isCanary()) throw Error('Recovery canary only')
    this.ctx.abort('Recovery drill restart')
  }

  async readSample() {
    if (!this.isCanary()) throw Error('Recovery canary only')
    return this.ctx.storage.get<string>('sample')
  }

  isOperator(token: string, secret: string): boolean {
    const root = resolveIdentity(this.db, token, secret)
    return !!root && !!accountMail(this.env)?.isOperator(this.db, roomOwner('town', root))
  }

  resolveResident(space: string, token: string, secret: string, remember = false): string | null {
    const root = resolveIdentity(this.db, token, secret)
    if (root && remember) rememberRoom(this.db, root, space)
    return root ? roomOwner(space, root) : null
  }

  // Service-binding RPC only. A receipt also stops a stale in-flight owner lookup.
  retireResident(person: string) {
    this.ctx.storage.transactionSync(() => {
      if (this.db.prepare('SELECT 1 FROM retired_visitors WHERE person=?').get(person)) return
      retireRoom(this.db, person)
      this.db.prepare('INSERT INTO retired_visitors VALUES(?)').run(person)
    })
  }

  private scheduleCleanup(delay = 1000) {
    this.retireDue = this.db.prepare('SELECT 1 FROM retire_queue LIMIT 1').get() ? Date.now() + delay : null
    this.syncAlarm(this.roomDue)
  }

  private async drainRetirements() {
    const batch = this.db.prepare('SELECT person,space FROM retire_queue ORDER BY rowid LIMIT 8').all()
    let failed = false
    for (const entry of batch) {
      try {
        await this.env.TOWN_ROOM.getByName('room:' + entry.space).retireResident(String(entry.person))
        this.db.prepare('DELETE FROM retire_queue WHERE person=?').run(entry.person)
      } catch {
        failed = true
        this.ctx.storage.transactionSync(() => {
          this.db.prepare('DELETE FROM retire_queue WHERE person=?').run(entry.person)
          this.db
            .prepare('INSERT OR IGNORE INTO retire_queue(person,space) VALUES(?,?)')
            .run(entry.person, entry.space)
        })
        console.error({ event: 'room_cleanup_pending' })
      }
    }
    this.scheduleCleanup(failed ? 60000 : 1000)
  }

  readHarborWork(space: string, owner: string, id: string, shareText = false): string {
    return JSON.stringify(harborSource(this.db, space, owner, id, shareText))
  }

  private mainWorld() {
    return (this.street ??= createMainWorld({
      craftStore: this.db.gallery(),
      enableMcp: false,
      protectedMcp: true,
    }))
  }

  private restoreSockets() {
    for (const raw of this.ctx.getWebSockets('bay')) {
      const wrapped = new HibernatingSocket(raw, 4096)
      const meta = wrapped.getMeta() as BaySocketMeta | null
      if (!meta || meta.kind !== 'bay' || typeof meta.space !== 'string') {
        wrapped.close(1011, 'Session reset')
        continue
      }
      this.sockets.set(raw, wrapped)
      this.bay.restore(meta.space, wrapped, meta)
      if (wrapped.readyState !== 1) this.sockets.delete(raw)
    }
    const streetSockets = this.ctx.getWebSockets('ws')
    if (streetSockets.length) {
      const main = this.mainWorld()
      for (const raw of streetSockets) {
        const wrapped = new HibernatingSocket(raw, 12288)
        const meta = wrapped.getMeta() as MainSocketMeta | null
        this.sockets.set(raw, wrapped)
        main.restoreSocket(wrapped, meta)
        if (wrapped.readyState !== 1) this.sockets.delete(raw)
      }
    }
  }

  private syncAlarm(at: number | null) {
    this.roomDue = at
    if (this.retireDue !== null) at = Math.min(at ?? Infinity, this.retireDue)
    if (at === null) {
      if (this.scheduledAlarm !== null) {
        this.scheduledAlarm = null
        void this.ctx.storage.deleteAlarm()
      }
      return
    }
    if (this.scheduledAlarm !== null && Math.abs(this.scheduledAlarm - at) < 250) return
    this.scheduledAlarm = at
    void this.ctx.storage.setAlarm(at)
  }

  private allowed(ip: string, weight: number) {
    const now = Date.now()
    let bucket = this.visitors.get(ip)
    if (!bucket || now - bucket.start >= 10000) {
      if (this.visitors.size >= 4096) {
        for (const [id, row] of this.visitors) if (now - row.start >= 10000) this.visitors.delete(id)
        if (this.visitors.size >= 4096) return false
      }
      bucket = { start: now, weight: 0 }
      this.visitors.set(ip, bucket)
    }
    bucket.weight += weight
    return bucket.weight <= 600
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname
    const req = requestAdapter(request)
    const res = new Reply()
    if (
      !this.allowed(
        req.socket.remoteAddress,
        request.method === 'POST' ? 8 : request.headers.has('upgrade') ? 5 : 1,
      )
    )
      return fail(429, 'Please slow down')
    if (path === '/readyz') {
      this.db.prepare('SELECT 1 FROM cups LIMIT 1').get()
      return Response.json(
        {
          ok: true,
          store: 'ready',
          runtime: 'cloudflare',
          hibernation: true,
          version,
          recovery: this.recovery,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    }
    if (isRoomRequest(path)) {
      if (path === '/bay-live') {
        const space = readSpace(url.searchParams)
        if (!space) return fail(400, '房间名无效。')
        const pair = new WebSocketPair()
        const server = pair[1]
        this.ctx.acceptWebSocket(server, ['bay'])
        const wrapped = new HibernatingSocket(server, 4096)
        this.sockets.set(server, wrapped)
        this.bay.accept(space, wrapped)
        if (wrapped.readyState !== 1) this.sockets.delete(server)
        return new Response(null, { status: 101, webSocket: pair[0] })
      }
      await this.api(req, res, missing)
      if (path === '/account-api' && request.method === 'POST') this.scheduleCleanup()
      return res.result ?? missing()
    }
    const main = this.mainWorld()
    if (path === '/ws') {
      if (!main.allowsSocket(req)) return fail(403, 'Connection unavailable')
      const pair = new WebSocketPair()
      const server = pair[1]
      this.ctx.acceptWebSocket(server, ['ws'])
      const wrapped = new HibernatingSocket(server, 12288)
      this.sockets.set(server, wrapped)
      main.accept(wrapped)
      if (wrapped.readyState !== 1) this.sockets.delete(server)
      return new Response(null, { status: 101, webSocket: pair[0] })
    }
    await main.handleApi(req, res)
    return res.result ?? missing()
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const wrapped = this.sockets.get(ws)
    if (!wrapped) {
      try {
        ws.close(1011, 'Session reset')
      } catch {
        // ignore closed socket
      }
      return
    }
    wrapped.dispatchMessage(message)
    if (wrapped.readyState !== 1) this.sockets.delete(ws)
  }

  webSocketClose(ws: WebSocket, code: number, reason: string) {
    const wrapped = this.sockets.get(ws)
    this.sockets.delete(ws)
    wrapped?.dispatchClose()
    try {
      if (code === 1000 || (code >= 3000 && code <= 4999)) ws.close(code, reason)
      else ws.close(1000)
    } catch {
      // ignore if already closed or auto-replied
    }
  }

  webSocketError(ws: WebSocket) {
    const wrapped = this.sockets.get(ws)
    this.sockets.delete(ws)
    wrapped?.dispatchError()
    wrapped?.dispatchClose()
  }

  async alarm() {
    this.scheduledAlarm = null
    const now = Date.now()
    const cleanup = this.retireDue !== null
    this.bay.tick(now)
    if (cleanup) await this.drainRetirements()
    else this.syncAlarm(this.roomDue)
  }
}

// This worker has no public route. The Pages origin uses its service binding.
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const path = url.pathname
    const origin = request.headers.get('origin')
    if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site')
      return fail(403, 'Invalid site origin')
    if (!isCloudRequest(path)) return missing()
    const space = isRoomRequest(path) ? readSpace(url.searchParams) : 'town'
    if (!space) return fail(400, '房间名无效。')
    const socket = isSocket(path)
    if (socket !== (request.headers.get('upgrade')?.toLowerCase() === 'websocket'))
      return fail(400, 'Invalid upgrade')
    if (request.method !== 'GET' && (request.method !== 'POST' || socket || path === '/readyz'))
      return fail(405, 'Method not allowed')
    if (Number(request.headers.get('content-length')) > (isRoomRequest(path) ? 24576 : 65536))
      return fail(413, 'Body too large')
    try {
      return await env.TOWN_ROOM.getByName('room:' + space).fetch(request)
    } catch (error) {
      console.error({
        event: 'room_error',
        path: isRoomRequest(path) ? path : 'street',
        reason: error instanceof Error ? error.name : 'error',
      })
      return fail(503, '小镇暂时无法连接，请稍后再试。')
    }
  },
} satisfies ExportedHandler<Env>
