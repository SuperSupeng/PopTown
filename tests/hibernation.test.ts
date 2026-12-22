import { describe, expect, it, vi, afterEach } from 'vitest'
import { createBayHub } from '../server/bay-live.mjs'
import { createMainWorld } from '../server/main-world.mjs'

type Listener = (data?: string, binary?: boolean) => void

function mockSocket() {
  const sent: Record<string, unknown>[] = []
  let meta: unknown = null
  let closed = false
  const listeners: Record<string, Listener> = {}

  const ws = {
    get readyState() {
      return closed ? 3 : 1
    },
    bufferedAmount: 0,
    send(raw: string) {
      if (!closed) sent.push(JSON.parse(raw))
    },
    close() {
      if (closed) return
      closed = true
      listeners.close?.()
    },
    terminate() {
      ws.close()
    },
    on(type: string, fn: Listener) {
      listeners[type] = fn
    },
    setMeta(next: unknown) {
      meta = structuredClone(next)
    },
    getMeta() {
      return structuredClone(meta)
    },
    emit(msg: object) {
      listeners.message?.(JSON.stringify(msg), false)
    },
    sent,
    get isClosed() {
      return closed
    },
  }
  return ws
}

describe('WebSocket Hibernation state recovery and alarms', () => {
  afterEach(() => { vi.restoreAllMocks() })
  it.each([10, 3590])('restores members and schedules the earliest alarm at second %i of the hour', (seconds) => {
    const hour = Date.UTC(2026, 10, 1, 12)
    vi.spyOn(Date, 'now').mockReturnValue(hour + seconds * 1000)
    let scheduled: number | null = null
    const hub1 = createBayHub(undefined, {
      timers: 'alarm',
      onAlarm: (at) => {
        scheduled = at
      },
    })

    const a = mockSocket()
    const b = mockSocket()
    hub1.accept('river', a)
    expect(scheduled).toBeTypeOf('number')

    a.emit({ type: 'hello', name: 'Alice', avatar: 'hacker_lime' })
    hub1.accept('river', b)
    b.emit({ type: 'hello', name: 'Bob', avatar: 'maker_amber' })
    a.emit({ type: 'move', area: 'commons', x: 500, y: 420, step: 1, facing: 'left' })
    b.emit({ type: 'move', area: 'commons', x: 520, y: 420, step: 2, facing: 'right' })

    // Both players moved out of bay and finished hello -> no active alarm needed.
    expect(scheduled).toBeNull()

    const metaA = a.getMeta()
    const metaB = b.getMeta()
    a.sent.length = 0
    b.sent.length = 0

    // Simulate Durable Object memory eviction & wake-up from edge socket attachments only.
    let scheduled2: number | null = null
    const hub2 = createBayHub(undefined, {
      timers: 'alarm',
      onAlarm: (at) => {
        scheduled2 = at
      },
    })
    hub2.restore('river', a, metaA)
    hub2.restore('river', b, metaB)

    // Restoring does not spam duplicate welcome frames.
    expect(a.sent).toEqual([])
    expect(b.sent).toEqual([])

    // Player A chats after wake-up -> Player B still receives the broadcast with both restored members.
    a.emit({ type: 'chat', body: 'Still here after hibernation!' })
    const roomUpdate = b.sent.find((m) => m.type === 'room') as
      | { people: Array<{ name: string; x: number }>; notes: Array<{ body: string }> }
      | undefined
    expect(roomUpdate).toBeDefined()
    expect(roomUpdate!.people).toHaveLength(2)
    expect(roomUpdate!.people.map((p) => p.name).sort()).toEqual(['Alice', 'Bob'])
    expect(roomUpdate!.notes.at(-1)?.body).toBe('Still here after hibernation!')

    // Move Alice to bay, start festival, advance time via alarm tick() instead of setTimeout.
    a.emit({ type: 'move', area: 'bay', x: 800, y: 600, step: 0, facing: 'down' })
    a.emit({ type: 'festival', action: 'start' })
    const started = b.sent.find((m) => m.type === 'festival') as {
      festival: { end: number; outcome: string }
    }
    expect(started.festival.outcome).toBe('playing')
    expect(scheduled2).toBe(Math.min(started.festival.end, hour + 3600000))
    if (seconds === 3590) {
      hub2.tick(hour + 3600001)
      expect(scheduled2).toBe(started.festival.end)
    }

    hub2.tick(started.festival.end + 1)
    const finished = b.sent.at(-1) as { festival: { outcome: string } }
    expect(finished.festival.outcome).toBe('asleep')
    expect(typeof scheduled2).toBe('number')

    hub2.tick(Number(scheduled2) + 1)
    expect(b.sent.at(-1)).toEqual({ type: 'festival', festival: null })

    // Disconnect un-hello'd ghost via alarm tick, then close everyone -> alarm deleted.
    const ghost = mockSocket()
    hub2.accept('river', ghost)
    const ghostDeadline = (ghost.getMeta() as { helloDeadline: number }).helloDeadline
    hub2.tick(ghostDeadline + 1)
    expect(ghost.isClosed).toBe(true)

    a.close()
    b.close()
    expect(scheduled2).toBeNull()
  })

  it('restores authenticated main-street sockets across hibernation eviction', async () => {
    const world1 = createMainWorld({ enableMcp: false })
    const req = {
      method: 'POST',
      url: '/api/join',
      headers: { host: '127.0.0.1', 'content-type': 'application/json' },
      socket: { encrypted: false, remoteAddress: '127.0.0.1' },
      async readObject() {
        return { name: 'MainWalker' }
      },
    }
    let joinBody = ''
    const res = {
      statusCode: 200,
      setHeader() {},
      writeHead() {},
      end(body = '') {
        joinBody = body
      },
    }
    await world1.handleApi(req, res)
    const joined = JSON.parse(joinBody) as { token: string; actor: { id: string } }

    const s1 = mockSocket()
    const watcher = mockSocket()
    world1.accept(s1)
    world1.accept(watcher)
    s1.emit({ type: 'auth', token: joined.token })
    s1.emit({ type: 'move', x: 22, y: 18, facing: 'left', district: 'shops' })

    const meta1 = s1.getMeta()
    const metaWatcher = watcher.getMeta()
    watcher.sent.length = 0

    // Evict and wake Main Street world from attachments only.
    const world2 = createMainWorld({ enableMcp: false })
    world2.restoreSocket(s1, meta1)
    world2.restoreSocket(watcher, metaWatcher)

    s1.emit({ type: 'move', x: 25, y: 19, facing: 'right', district: 'square' })
    expect(watcher.sent.at(-1)).toMatchObject({
      type: 'move',
      id: joined.actor.id,
      x: 25,
      y: 19,
      facing: 'right',
      district: 'square',
    })

    s1.close()
    const snap = watcher.sent.at(-1) as {
      type: string
      snapshot: { actors: Array<{ id: string; isOnline: boolean }> }
    }
    expect(snap.type).toBe('snapshot')
    expect(snap.snapshot.actors.find((a) => a.id === joined.actor.id)?.isOnline).toBe(false)
  })
})

it('preserves RSVPs on duplicated invitations and repeated attendance updates', () => {
  const hub = createBayHub(undefined, { timers: 'alarm' })
  const host = mockSocket(),
    guest = mockSocket()
  for (const socket of [host, guest]) {
    hub.accept('river', socket)
    socket.emit({ type: 'hello', name: 'Neighbor' })
  }
  const current = () =>
    (host.sent.filter((m) => m.type === 'room').at(-1) as { invites: { id: string; going: string[] }[] })
      .invites
  const invite = { type: 'invite', dest: 'clay', delay: 60000, replaces: null }
  host.emit(invite)
  const id = current()[0].id
  guest.emit({ type: 'rsvp', id, going: true })
  guest.emit({ type: 'rsvp', id, going: true })
  expect(current()[0].going).toHaveLength(2)
  host.emit(invite)
  expect(current()[0].id).toBe(id)
  expect(current()[0].going).toHaveLength(2)
  guest.emit({ type: 'rsvp', id, going: false })
  guest.emit({ type: 'rsvp', id, going: false })
  expect(current()[0].going).toHaveLength(1)
  host.close()
  guest.close()
})
