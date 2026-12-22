// Exercise only a disposable, in-process site. No provision for a remote target.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { createSite } from '../server/site.mjs'

const dir = mkdtempSync(join(tmpdir(), 'poptown-load-'))
const site = createSite({
  dbFile: ':memory:',
  craftFile: join(dir, 'crafts.json'),
  mail: null,
  realtimeLimit: 1024,
})
const active = new Set()
const rooms = 40,
  people = 25
const samples = []
const clients = []
let unexpected = 0
try {
  site.server.listen(0, '127.0.0.1')
  await once(site.server, 'listening')
  const origin = 'http://127.0.0.1:' + site.server.address().port
  const joinRoom = async (i) => {
    const start = performance.now()
    const ws = new WebSocket(origin.replace('http:', 'ws:') + '/bay-live?space=load' + (i % rooms), {
      origin,
      handshakeTimeout: 10000,
    })
    active.add(ws)
    ws.on('error', () => unexpected++)
    ws.on('close', () => active.delete(ws))
    const state = { ws, peers: 0, moved: false }
    ws.on('message', (raw) => {
      const packet = JSON.parse(String(raw))
      if (packet.type === 'room') state.peers = packet.people.length
      if (packet.type === 'move') state.moved = packet.person.x === 400 + (i % rooms)
    })
    await once(ws, 'open')
    ws.send(JSON.stringify({ type: 'hello', visitor: randomUUID(), name: 'Guest' + i }))
    await until(() => state.peers > 0)
    samples.push(performance.now() - start)
    return state
  }
  async function until(ok) {
    const stop = Date.now() + 12000
    while (!ok()) {
      if (Date.now() > stop) throw Error('Room state timed out, connected ' + active.size)
      await delay(20)
    }
  }
  // Stay within the same per-address token budget as a normal visitor.
  for (let offset = 0; offset < rooms * people; offset += 20) {
    if (offset) await delay(1000)
    clients.push(...(await Promise.all(Array.from({ length: 20 }, (_, j) => joinRoom(j + offset)))))
  }
  await until(() => clients.every((c) => c.peers === people))
  assert.equal(active.size, 1000)
  for (let i = 0; i < rooms; i++)
    clients[i].ws.send(
      JSON.stringify({ type: 'move', x: 400 + i, y: 480, step: 1, area: 'bay', facing: 'left' }),
    )
  await until(() => clients.slice(rooms).every((c) => c.moved))
  for (let i = 0; i < rooms; i++) clients[i].ws.close()
  await until(() => active.size === 960 && clients.slice(rooms).every((c) => c.peers === people - 1))
  await delay(2100)
  clients.splice(0, rooms, ...(await Promise.all(Array.from({ length: rooms }, (_, i) => joinRoom(i)))))
  await until(() => clients.every((c) => c.peers === people))
  assert.equal(active.size, 1000)
  assert.equal(unexpected, 0)
  samples.sort((a, b) => a - b)
  console.log(
    'PASS 1000 loopback sockets, 40 rooms x 25, 960 move deliveries and 40 replacements, p95 join ms',
    Math.ceil(samples[Math.floor(samples.length * 0.95)]),
  )
} finally {
  for (const ws of active) ws.terminate()
  await site.shutdown()
  rmSync(dir, { recursive: true, force: true })
}
