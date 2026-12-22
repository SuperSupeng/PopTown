import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createMainWorld } from '../server/main-world.mjs'

async function send(world, url, body, token, key) {
  const req = {
    method: 'POST',
    url,
    socket: { remoteAddress: '127.0.0.1' },
    headers: {
      host: 'localhost',
      'content-type': 'application/json',
      ...(token ? { authorization: 'Bearer ' + token } : {}),
      ...(key ? { 'idempotency-key': key } : {}),
    },
    async readObject() {
      return body
    },
  }
  let status, value
  await world.handleApi(req, {
    writeHead(n) {
      status = n
    },
    end(s) {
      value = JSON.parse(s)
    },
  })
  return { status, value }
}

test('uncommitted gallery writes never show up in snapshots, equipment or votes', async () => {
  let offline = true
  const world = createMainWorld({
    craftStore: {
      load() {},
      save() {
        if (offline) throw Error('private storage detail')
      },
    },
  })
  const { token } = (await send(world, '/api/join', { name: 'Oak' })).value
  const key = randomUUID()
  const count = world.getSnapshot().clayShelf.length
  const publish = () => send(world, '/api/craft/clay/fire', { title: 'Berry', isCoop: true }, token, key)
  const fail = await publish()
  assert.equal(world.getSnapshot().clayShelf.length, count)
  assert.equal(fail.status, 503)
  assert.ok(!JSON.stringify(fail).includes('private storage detail'))
  offline = false
  const { piece } = (await publish()).value
  assert.equal((await publish()).value.piece.id, piece.id)
  assert.equal(world.getSnapshot().clayShelf.length, count + 1)
  const like = () => send(world, '/api/craft/clay/like', { id: piece.id }, token)
  offline = true
  assert.equal((await like()).status, 503)
  assert.equal(world.getSnapshot().clayShelf[0].likes, 0)
  offline = false
  await like()
  await like()
  assert.equal(world.getSnapshot().clayShelf[0].likes, 1)
})

test('main street suppresses duplicate posts and detects conflicting reuse', async () => {
  const world = createMainWorld()
  const { token } = (await send(world, '/api/join', { name: 'Oak' })).value
  const k = randomUUID()
  const responses = await Promise.all(
    Array.from({ length: 5 }, () => send(world, '/api/note', { text: 'hello' }, token, k)),
  )
  assert.equal(new Set(responses.map((r) => r.value.note.id)).size, 1)
  assert.equal(world.getSnapshot().notes.filter((n) => n.text === 'hello').length, 1)
  assert.equal((await send(world, '/api/wish', { text: 'hello' }, token, k)).status, 409)
  assert.equal((await send(world, '/api/note', { text: 'changed' }, token, k)).status, 409)
  assert.equal((await send(world, '/api/note', { text: 'hello' }, randomUUID(), k)).status, 401)
})

test('socket hibernation restores the HTTP session without storing the bearer in the attachment', async () => {
  const before = createMainWorld(),
    after = createMainWorld()
  const { token, actor } = (await send(before, '/api/join', { name: 'Oak' })).value
  let meta
  const listeners = {}
  const ws = {
    readyState: 1,
    bufferedAmount: 0,
    on(k, f) {
      listeners[k] = f
    },
    setMeta(v) {
      meta = v
    },
    send() {},
  }
  before.accept(ws)
  listeners.message(JSON.stringify({ type: 'auth', token }))
  listeners.message(JSON.stringify({ type: 'move', x: 9, y: 8 }))
  assert.ok(!JSON.stringify(meta).includes(token))
  after.restoreSocket(ws, meta)
  const message = await send(after, '/api/say', { text: 'Here' }, token, randomUUID())
  assert.equal(message.status, 200)
  assert.equal(message.value.chat.actorId, actor.id)
  assert.ok(!JSON.stringify(after.getSnapshot()).includes(meta.sessionHash))
  listeners.close()
  assert.equal((await send(after, '/api/join', { name: 'Oak' }, token)).value.actor.id, actor.id)
})
