import { describe, expect, it, vi } from 'vitest'
import { createBayHub } from '../server/bay-live.mjs'
import { qrMatrix } from '../public/cup/qr.js'
import { dial, games, newCode, pairRequest, tiltAxes } from '../src/game/remote/remotePad'
import { pixelate, decodeGrid } from '../src/game/remote/remotePixels'
import { readArt } from '../src/game/trails/trailArtwork'
import { advance, initialRound } from '../src/game/motion/motionRound'

function socket() {
  const listeners: Record<string, (raw: string) => void> = {}
  const sent: Record<string, unknown>[] = []
  let meta: unknown
  return {
    readyState: 1,
    bufferedAmount: 0,
    sent,
    close() {
      if (this.readyState === 3) return
      this.readyState = 3
      listeners.close?.('')
    },
    terminate() {
      this.close()
    },
    send(raw: string) {
      sent.push(JSON.parse(raw))
    },
    on(type: string, fn: (raw: string) => void) {
      listeners[type] = fn
    },
    emit(msg: object) {
      listeners.message(JSON.stringify(msg))
    },
    setMeta(value: unknown) {
      meta = structuredClone(value)
    },
    getMeta() {
      return structuredClone(meta)
    },
  }
}

function session() {
  const shard = 'pad_v1_beef'
  const host = socket(),
    phone = socket()
  const hub = createBayHub(undefined, { timers: 'alarm' })
  const join = { type: 'pair', secret: '1234'.repeat(8) }
  hub.accept(shard, host)
  host.emit({ ...join, side: 'host' })
  hub.accept(shard, phone)
  phone.emit({ ...join, side: 'phone' })
  return { hub, shard, host, phone, join }
}

describe('phone controller', () => {
  it('keeps the capability out of the socket address and rejects invalid codes', () => {
    const code = newCode()
    expect(code).toHaveLength(36)
    const { url, hello } = pairRequest(code, 'https://tiny.example', 'host')!
    expect(url.protocol).toBe('wss:')
    expect(url.searchParams.get('space')).toBe('pad_v1_' + code.slice(0, 4))
    expect(url.href).not.toContain(hello.secret)
    expect(hello.secret).toEqual(code.slice(4))
    expect(pairRequest(code + 'a', 'http://localhost', 'host')).toBeUndefined()
    expect(pairRequest(code.slice(0, 6), 'http://localhost', 'phone')).toBeUndefined()
  })
  it('isolates commands from public visitors, chat, other rooms and other pairs', () => {
    const { hub, shard, host, phone, join } = session()
    expect(host.sent).toEqual([{ type: 'waiting' }, { type: 'paired' }])
    expect(phone.sent).toEqual([{ type: 'paired' }])
    const publicUser = socket(),
      other = socket()
    hub.accept(shard, publicUser)
    publicUser.emit({ type: 'hello', name: 'Guest' })
    publicUser.emit({ type: 'chat', body: 'Visibility test' })
    publicUser.emit({ ...join, side: 'phone' })
    hub.accept(shard, other)
    other.emit({ ...join, secret: 'a'.repeat(32), side: 'host' })
    for (const [space, secret] of [
      [shard, join.secret],
      ['elsewhere', join.secret],
      [shard, 'b'.repeat(32)],
    ]) {
      const intruder = socket()
      hub.accept(space, intruder)
      intruder.emit({ type: 'pair', side: 'phone', secret })
      expect(intruder.readyState).toBe(3)
    }
    const profile = publicUser.sent.at(-1)
    expect(profile?.people).toHaveLength(1)
    const move = { type: 'input', mode: 'flight', x: 37, y: 81, pressed: true }
    publicUser.emit(move)
    host.emit(move)
    phone.emit({ type: 'hello', name: 'Phone' })
    phone.emit({ type: 'chat', body: 'private' })
    phone.emit({ ...move, x: -1 })
    phone.emit({ ...move, y: 9.2 })
    phone.emit({ ...move, mode: 'move' })
    phone.emit({ type: 'beads', cells: 'x'.repeat(144) })
    expect(host.sent).toHaveLength(2)
    expect(phone.sent).toHaveLength(1)
    phone.emit({ ...move, beta: 33.4548493, camera: 'data:etc', name: 'private' })
    expect(host.sent.at(-1)).toEqual(move)
    expect(JSON.stringify(phone.getMeta())).not.toContain('33.454')
    expect(publicUser.sent.at(-1)).toEqual(profile)
    expect(other.sent).toEqual([{ type: 'waiting' }])
    for (const mode of Object.keys(games)) {
      host.emit({ type: 'mode', mode, extra: 'x' })
      expect(phone.sent.at(-1)).toEqual({ type: 'mode', mode })
    }
    host.emit({ type: 'cue', cue: 'bite', milliseconds: 55000 })
    expect(phone.sent.at(-1)).toEqual({ type: 'cue', cue: 'bite' })
    phone.emit({ type: 'beads', cells: 'e'.repeat(144), image: 'raw' })
    expect(host.sent.at(-1)).toEqual({ type: 'beads', cells: 'e'.repeat(144) })
  })
  it('expires Node sessions and rejects a pairing attempt in the public town', () => {
    vi.useFakeTimers()
    try {
      const hub = createBayHub()
      const host = socket(),
        phone = socket(),
        publicRoom = socket()
      const join = { type: 'pair', secret: 'fedc'.repeat(8) }
      hub.accept('town', publicRoom)
      publicRoom.emit({ ...join, side: 'host' })
      expect(publicRoom.readyState).toBe(3)
      hub.accept('pad_v1_a001', host)
      host.emit({ ...join, side: 'host' })
      hub.accept('pad_v1_a001', phone)
      phone.emit({ ...join, side: 'phone' })
      vi.advanceTimersByTime(29 * 60000)
      expect(host.readyState).toBe(1)
      vi.advanceTimersByTime(60001)
      expect(host.readyState).toBe(3)
      expect(phone.readyState).toBe(3)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
  it('restores in either order after hibernation and expires both sockets', () => {
    const { shard, host, phone } = session()
    let scheduled: number | null = null
    const fresh = createBayHub(undefined, {
      timers: 'alarm',
      onAlarm: (v) => {
        scheduled = v
      },
    })
    fresh.restore(shard, phone, phone.getMeta())
    fresh.restore(shard, host, host.getMeta())
    phone.emit({ type: 'rest' })
    expect(host.sent.at(-1)).toEqual({ type: 'rest' })
    expect(Number(scheduled)).toBeGreaterThan(Date.now() + 29 * 60000)
    fresh.tick(Number(scheduled) + 1)
    expect(host.readyState).toBe(3)
    expect(phone.readyState).toBe(3)
    expect(scheduled).toBeNull()
  })
  it('allows one phone to reconnect and closes it when the host leaves', () => {
    const { hub, shard, host, phone, join } = session()
    phone.close()
    expect(host.sent.at(-1)).toEqual({ type: 'waiting' })
    const replacement = socket()
    hub.accept(shard, replacement)
    replacement.emit({ ...join, side: 'phone' })
    expect(host.sent.at(-1)).toEqual({ type: 'paired' })
    host.close()
    expect(replacement.readyState).toBe(3)
  })
  it('uses a neutral dead zone, portrait and landscape axes, and plays both real stamp courses', () => {
    expect(tiltAxes(20, 10, 90)).toEqual({ x: 20, y: -10 })
    expect(tiltAxes(20, 10, -90)).toEqual({ x: -20, y: 10 })
    expect(tiltAxes(20, 10, 0)).toEqual({ x: 10, y: 20 })
    expect([-90, -2, 0, 2, 90].map(dial)).toEqual([0, 50, 50, 50, 100])
    for (const mode of ['pushup', 'squat'] as const) {
      const round = initialRound(mode, 'tide', ['a', 'b', 'c', 'd'])
      round.frame.paused = false
      for (let i = 0; i < 4; i++) {
        for (const d of [28, -28, 28]) for (let n = 0; n < 30; n++) advance(round, dial(d) / 100, 1 / 30)
      }
      expect(round.frame.score).toBe(4)
    }
  })
  it('encodes 106 bytes and falls back for longer links', () => {
    const matrix = qrMatrix('z'.repeat(106))!
    expect(matrix).toHaveLength(37)
    expect(matrix.flat().every((v) => v === 0 || v === 1)).toBe(true)
    expect(qrMatrix('z'.repeat(107))).toBeUndefined()
  })
  it('cuts out border-connected paper without removing enclosed white pixels', () => {
    const photo = new Uint8ClampedArray(144 * 4).fill(255)
    for (const i of [43, 54, 56, 67]) photo.set([40, 19, 21, 255], i * 4)
    const cells = pixelate(photo, 32)
    const grid = decodeGrid(cells)!
    expect(grid.filter(Boolean)).toHaveLength(5)
    expect(grid[55]).toBe('#FFFDF6')
    expect(grid[0]).toBe('')
    expect(readArt({ kind: 'beads', grid })).toEqual({ kind: 'beads', grid })
    expect(decodeGrid('0'.repeat(144))).toBeUndefined()
    expect(decodeGrid('g'.repeat(144))).toBeUndefined()
    expect(decodeGrid(pixelate(photo, 0))!.filter(Boolean)).toHaveLength(144)
  })
})

it('keeps raw phone credentials out of hibernation metadata', () => {
  const { host, phone, join } = session()
  for (const socket of [host, phone]) expect(JSON.stringify(socket.getMeta())).not.toContain(join.secret)
  host.close()
})
