import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPopTownRuntime } from '../server/town-runtime.mjs'
import { townGazette } from '../src/core/townGazette'
import type { Item } from '../src/game/trails/trailMap'
import { apiJoinTown, createTownSocket } from '../src/lib/townClient'

type Runtime = ReturnType<typeof createPopTownRuntime>
const host = 'localhost:5177'
const socket = { remoteAddress: '127.0.0.1' }

async function http(runtime: Runtime, url: string, body?: unknown, headers: Record<string, string> = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body)
  const req = Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), {
    headers: { host, origin: 'http://' + host, 'content-type': 'application/json', ...headers },
    url,
    socket,
    method: raw ? 'POST' : 'GET',
  })
  let status = 0,
    responseHeaders: Record<string, string> = {},
    value = ''
  const res = {
    writeHead(code: number, h: Record<string, string>) {
      status = code
      responseHeaders = h
    },
    end(data: string) {
      value = data
    },
  }
  await runtime.handleApi(req as unknown as IncomingMessage, res as unknown as ServerResponse)
  return { status, headers: responseHeaders, body: value.startsWith('{') ? JSON.parse(value) : value }
}

function tool(runtime: Runtime, name: string, args: Record<string, unknown> = {}) {
  const result = runtime.handleMcpCall({ method: 'tools/call', params: { name: 'poptown_' + name, arguments: args } })
  return JSON.parse(result.result?.content?.[0].text ?? '{}')
}

class Tab extends EventEmitter {
  readyState = 1
  bufferedAmount = 0
  send = vi.fn()
  close = vi.fn()
  terminate = vi.fn()
  ping = vi.fn()
  frame(message: unknown) {
    this.emit('message', Buffer.from(JSON.stringify(message)), false)
  }
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Main Street session boundaries', () => {
  it('ignores public ids, denies invalid credentials and keeps visitor and agent tokens separate', async () => {
    const rt = createPopTownRuntime()
    const a = await http(rt, '/api/join', { name: 'Traveler' })
    const b = await http(rt, '/api/join', { id: a.body.actor.id, name: 'Another' })
    expect(b.body.actor.id).not.toBe(a.body.actor.id)
    expect(a.body.snapshot.stats.onlineHumans).toBe(0)
    expect(rt.getSnapshot().actors.map((a) => a.id)).not.toContain(a.body.actor.id)
    const auth = { authorization: 'Bearer ' + a.body.token }
    expect((await http(rt, '/api/join', {}, { authorization: 'Bearer bad' })).status).toBe(401)
    const resumed = await http(rt, '/api/join', { id: b.body.actor.id, name: 'Traveler' }, auth)
    expect(resumed.body.actor.id).toBe(a.body.actor.id)
    expect(resumed.body.token).toBe(a.body.token)
    expect(JSON.stringify(resumed.body.snapshot)).not.toContain(a.body.token)
    const agent = tool(rt, 'join')
    expect(tool(rt, 'say', { agentToken: a.body.token, text: 'X' }).ok).toBe(false)
    expect(
      (await http(rt, '/api/profile', { name: 'x' }, { authorization: 'Bearer ' + agent.agentToken })).status,
    ).toBe(401)
    expect((await http(rt, '/api/agent/act', { action: 'say', text: 'X' }, auth)).status).toBe(401)
    expect((await http(rt, '/api/join', {}, { authorization: 'Bearer ' + agent.agentToken })).status).toBe(401)
    expect(tool(rt, 'walk', { agentToken: agent.agentToken, destination: 'constructor' }).ok).toBe(false)
  })

  it('honors explicit leave and expires inactive agent tokens and abandoned check-ins', async () => {
    const rt = createPopTownRuntime()
    const visitor = await http(rt, '/api/join', { name: 'unused' })
    const first = tool(rt, 'join'),
      second = tool(rt, 'join')
    expect(rt.getSnapshot().stats.connectedAgents).toBe(2)
    expect(tool(rt, 'leave', { agentToken: first.agentToken }).ok).toBe(true)
    expect(tool(rt, 'say', { agentToken: first.agentToken, text: 'hey' }).ok).toBe(false)
    expect(rt.getSnapshot().stats.connectedAgents).toBe(1)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 301_000)
    expect(rt.getSnapshot().stats.connectedAgents).toBe(0)
    expect(tool(rt, 'say', { agentToken: second.agentToken, text: 'hey' }).ok).toBe(false)
    expect((await http(rt, '/api/join', {}, { authorization: 'Bearer ' + visitor.body.token })).status).toBe(401)
  })

  it('keeps the visitor online until the last authenticated tab closes, and restores a twin', async () => {
    const rt = createPopTownRuntime()
    const server = new EventEmitter()
    const wss = rt.attachWebSocket(server) as EventEmitter & { options: { noServer: boolean; maxPayload: number } }
    try {
      expect(wss.options.noServer).toBe(true)
      expect(wss.options.maxPayload).toBeLessThanOrEqual(16384)
      const {
        body: { token, actor },
      } = await http(rt, '/api/join', { name: 'May' })
      const first = new Tab(),
        second = new Tab(),
        spectator = new Tab()
      for (const ws of [first, second, spectator]) wss.emit('connection', ws)
      spectator.frame({ type: 'move', id: actor.id, x: 99, y: 99 })
      for (const ws of [first, second]) ws.frame({ type: 'auth', token })
      expect(rt.getSnapshot().stats.onlineHumans).toBe(1)
      expect(rt.getSnapshot().actors.find((a) => a.id === actor.id)?.x).toBe(actor.x)
      expect(JSON.stringify(spectator.send.mock.calls)).not.toContain(token)
      first.emit('close')
      expect(rt.getSnapshot().stats.onlineHumans).toBe(1)
      second.frame({ type: 'move', x: 14, y: 11, district: 'mystery', facing: {} })
      expect(rt.getSnapshot().actors.find((a) => a.id === actor.id)).toMatchObject({
        x: 14,
        y: 11,
        district: 'harbor',
        facing: 'up',
      })
      second.emit('close')
      expect(rt.getSnapshot().stats.onlineHumans).toBe(0)
      expect(rt.getSnapshot().actors.find((a) => a.id === actor.id)?.kind).toBe('twin')
      spectator.frame({ type: 'auth', token })
      expect(rt.getSnapshot().stats.onlineHumans).toBe(1)
      spectator.frame({ type: 'auth', token })
      expect(spectator.close).toHaveBeenCalledWith(1008, 'Invalid session')
      spectator.emit('close')
    } finally {
      server.emit('close')
    }
    expect(server.listenerCount('upgrade')).toBe(0)
  })

  it('checks upgrade origins, refuses URL credentials and does not consume unrelated upgrades', () => {
    const rt = createPopTownRuntime({ publicOrigin: 'https://town.example' })
    const server = new EventEmitter()
    const wss = rt.attachWebSocket(server) as { handleUpgrade: () => void }
    const handle = vi.spyOn(wss, 'handleUpgrade').mockImplementation(() => {})
    const out = { destroy: vi.fn() }
    const upgrade = (url: string, origin: string) =>
      server.emit('upgrade', { url, socket, headers: { host, origin } }, out, Buffer.alloc(0))
    try {
      upgrade('/bay-live', 'https://elsewhere.example')
      expect(out.destroy).not.toHaveBeenCalled()
      upgrade('/ws', 'https://elsewhere.example')
      upgrade('/ws?token=unused', 'https://town.example')
      expect(out.destroy).toHaveBeenCalledTimes(2)
      expect(handle).not.toHaveBeenCalled()
      upgrade('/ws', 'https://town.example')
      expect(handle).toHaveBeenCalledTimes(1)
    } finally {
      server.emit('close')
    }
  })
  it('gates JSON bodies, origins, and join bursts without wildcard CORS', async () => {
    const rt = createPopTownRuntime()
    const health = await http(rt, '/api/health')
    expect(health.body.mcp).toBe('local')
    expect(health.headers).not.toHaveProperty('Access-Control-Allow-Origin')
    expect((await http(rt, '/api/join', {}, { origin: 'https://elsewhere.example' })).status).toBe(403)
    expect((await http(rt, '/api/join', {}, { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    expect((await http(rt, '/api/join', {}, { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await http(rt, '/api/join', { name: 'x'.repeat(65536) })).status).toBe(413)
    expect((await http(rt, '/api/join', 'not json')).status).toBe(400)
    let status = 0
    for (let n = 0; n < 30; n++) status = (await http(rt, '/api/join', {})).status
    expect(status).toBe(429)
  })
  it('separates production MCP transport authorization from agentToken and disables direct REST', async () => {
    const publicOrigin = 'https://town.example'
    const headers = { origin: publicOrigin, authorization: 'Bearer protected-transport-test' }
    const rt = createPopTownRuntime({ publicOrigin })
    expect((await http(rt, '/api/health', undefined, headers)).body.mcp).toBe('protected')
    expect((await http(rt, '/api/agent/checkin', {}, headers)).status).toBe(404)
    expect((await http(rt, '/agent-skill.md', undefined, headers)).body).not.toContain('/api/agent/checkin')
    const agent = tool(rt, 'join')
    const result = await http(
      rt,
      '/mcp',
      {
        method: 'tools/call',
        params: { name: 'poptown_say', arguments: { agentToken: agent.agentToken, text: 'Hi' } },
      },
      headers,
    )
    expect(JSON.parse(result.body.result.content[0].text)).toEqual({ ok: true, said: 'Hi' })
    const preview = createPopTownRuntime({ protectedMcp: true })
    expect((await http(preview, '/api/health')).body.mcp).toBe('protected')
    expect((await http(preview, '/api/agent/checkin', {})).status).toBe(404)
    const off = createPopTownRuntime({ enableMcp: false })
    for (const path of ['/llms.txt', '/agent-skill.md']) {
      expect((await http(preview, path)).body).toContain('Direct REST access is disabled')
      expect((await http(off, path)).body).toContain('access are disabled')
      expect((await http(createPopTownRuntime(), path)).body).toContain('/api/agent/checkin')
    }
    expect((await http(off, '/api/health')).body.mcp).toBe('off')
    expect((await http(off, '/mcp', {})).status).toBe(404)
    expect((await http(off, '/api/agent/checkin', {})).status).toBe(404)
  })
  it('attributes signed craft posts to the visitor and counts one authenticated vote per work', async () => {
    const rt = createPopTownRuntime()
    const {
      body: { token },
    } = await http(rt, '/api/join', { name: 'May' })
    const auth = { authorization: 'Bearer ' + token }
    const {
      body: { piece },
    } = await http(rt, '/api/craft/clay/fire', { title: 'Berry', makers: ['Someone'], isCoop: true }, auth)
    expect(piece.makers).toEqual(['May'])
    const path = '/api/craft/clay/like'
    expect((await http(rt, path, { id: piece.id })).status).toBe(401)
    for (let i = 0; i < 2; i++)
      expect((await http(rt, path, { id: piece.id }, auth)).body.snapshot.clayShelf[0].likes).toBe(1)
  })
  it('includes only published works in the public gazette, with a working relay identifier and no payload', () => {
    const data = createPopTownRuntime().getSnapshot()
    data.notes.unshift({ ...data.notes[0], id: 'note-local-1' })
    data.wishes.unshift({ ...data.wishes[0], id: 'wish-local-1' })
    const item: Item = {
      id: 'piece',
      from: 'coffee',
      to: 'library',
      kind: 'notes',
      title: 'Open story',
      author: 'May',
      text: 'a greeting',
      data: { secret: 'unused' },
      mine: false,
      parentId: null,
      stars: 0,
      createdAt: 100,
    }
    const news = townGazette(data.actors[0], data, [], 2, [
      item,
      { ...item, local: true },
      { ...item, kind: 'capsule' },
    ])
    expect(news.events).toHaveLength(1)
    expect(news.events[0]).toMatchObject({ id: 'piece', shopId: 'town-trail' })
    expect(JSON.stringify(news)).not.toContain('unused')
  })
  it('resumes a stored session, retries only after 401 and authenticates the socket outside the URL', async () => {
    const key = 'poptown.street.session.v2.bay'
    const storage = new Map<string, string>([[key, crypto.randomUUID()]])
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k),
      setItem: (k: string, v: string) => storage.set(k, v),
    })
    const token = crypto.randomUUID()
    const response = { actor: { id: 'human-1' }, token, snapshot: { actors: [] } }
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValue(Response.json(response))
    vi.stubGlobal('fetch', send)
    const old = storage.get(key)
    const result = await apiJoinTown(
      { name: 'May', avatar: 'explorer_coral', mood: 'strolling', headline: 'Hello' },
      'bay',
    )
    expect(result?.token).toBe(token)
    expect(storage.get(key)).toBe(token)
    expect(send.mock.calls[0][1].headers.Authorization).toBe('Bearer ' + old)
    expect(send.mock.calls[1][1].headers.Authorization).toBeUndefined()
    class BrowserSocket extends EventTarget {
      send = vi.fn()
      constructor(public url: string) {
        super()
      }
    }
    vi.stubGlobal('window', { location: { protocol: 'https:', host: 'town.example' } })
    vi.stubGlobal('WebSocket', BrowserSocket)
    const ws = createTownSocket(token, () => {})!
    expect(ws.url).toBe('wss://town.example/ws')
    ws.dispatchEvent(new Event('open'))
    expect(ws.send).toHaveBeenCalledWith(JSON.stringify({ type: 'auth', token }))
  })
})
