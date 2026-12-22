// Use a fresh, unlisted room for each run. Never post in the default room.
import { version } from '../shared/version.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { WebSocket } from 'ws'

const base = new URL(process.argv[2] || 'http://127.0.0.1:8788').origin
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname)
assert.ok(local || base.startsWith('https://'), 'Use HTTPS for a remote check')
const space = 'check-' + randomUUID()
const maker = randomUUID(),
  visitor = randomUUID()
const clients = new Set()
async function check(path, status = 200, init = {}) {
  const r = await fetch(base + path, { ...init, signal: AbortSignal.timeout(15000), redirect: 'manual' })
  assert.equal(r.status, status, path + ' returned ' + r.status + ' (expected ' + status + ')')
  return r
}
async function api(service, who = visitor, action, status = 200, room = space) {
  const r = await check('/' + service + '-api?space=' + room, status, {
    headers: { Origin: base, Authorization: 'Bearer ' + who, 'Content-Type': 'application/json' },
    method: action ? 'POST' : 'GET',
    body: action && JSON.stringify(action),
  })
  assert.match(r.headers.get('cache-control') || '', /no-store/)
  return r.json()
}
async function pages() {
  const assets = new Set()
  for (const path of [
    '/',
    '/town?lang=zh',
    '/west',
    '/main',
    '/screen',
    '/screen?space=' + space,
    '/window?space=' + space,
    '/remote',
    '/cup/index.html',
    '/controller/build.html',
  ]) {
    const r = await check(path)
    assert.match(r.headers.get('content-type'), /html/)
    assert.match(r.headers.get('content-security-policy') || '', /frame-ancestors 'self'/)
    const text = await r.text()
    for (const [, src] of text.matchAll(/(?:src|href)="([^"?#]+)"/g)) {
      const url = new URL(src, base + path)
      if (url.origin === base) assets.add(url.pathname)
    }
  }
  for (const model of [
    'hand_landmarker.task',
    'pose_landmarker_lite.task',
    'vision_wasm_internal.wasm',
    'vision_bundle.mjs',
  ])
    assets.add('/cup/hands/vendor/' + model)
  await Promise.all(
    [...assets].map(async (path) => {
      const r = await check(path, 200, { method: 'HEAD' })
      if (path.endsWith('.wasm')) assert.match(r.headers.get('content-type'), /application\/wasm/)
      if (path.endsWith('.mjs')) assert.match(r.headers.get('content-type'), /javascript/)
    }),
  )
  const health = await (await check('/readyz')).json()
  assert.equal(health.runtime, 'cloudflare')
  assert.equal(health.version, version)
  assert.equal((await (await check('/api/health')).json()).mcp, 'off')
  for (const path of ['/mcp', '/api/agent/checkin', '/server/main-world.mjs', '/missing-page'])
    await check(path, 404)
  await check('/cup-api?space=', 400)
  await check('/cup-api?space=a&space=b', 400)
  await check('/cup-api?space=' + space, 401)
  await check('/cup-api?space=' + space, 403, { headers: { Origin: 'https://elsewhere.invalid' } })
  await Promise.all(['cup', 'market', 'trail', 'meet', 'play', 'scout'].map((s) => api(s)))
  assert.ok(Array.isArray((await api('world')).places))
  assert.ok(Array.isArray((await (await check('/wall-api?space=' + space)).json()).latest))
  assert.ok(Array.isArray((await api('harbor', maker, undefined, 200, 'town')).mine))
  const scout = await check('/scout-mcp', 200, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  })
  assert.ok((await scout.json()).result.tools.some((tool) => tool.name === 'poptown_gazette'))
  console.log(
    'OK 10 pages, ' + assets.size + ' assets, health, living world, harbor, scout, origin & access checks',
  )
}
async function cups() {
  const cup = {
    action: 'create',
    name: '海风',
    shape: { rim: 25, belly: 30, tall: 46, glaze: 3, stamp: 1 },
    alias: '星星',
    story: '早安，陌生人。',
    mode: 2,
  }
  const cupId = (await api('cup', maker, cup)).mine[0].id
  try {
    const shelf = await api('cup')
    assert.deepEqual(shelf.shelf, [{ id: cupId, shape: cup.shape }])
    assert.ok(!JSON.stringify(shelf).includes(cup.story))
    assert.deepEqual((await api('cup', visitor, undefined, 200, space + '-b')).shelf, [])
    const order = { action: 'order', cupId, drink: '手冲', requestId: randomUUID() }
    const orderId = (await api('cup', visitor, order)).orders[0].id
    const again = await api('cup', visitor, order)
    assert.equal(again.orders.length, 1)
    assert.equal(again.orders[0].cup.story, cup.story)
    const letterId = (await api('cup', visitor, { action: 'invite', orderId, body: '你好' })).letters[0].id
    const message = { action: 'chat', letterId, body: '海风' }
    await api('cup', visitor, message, 403)
    await api('cup', maker, { action: 'accept', letterId })
    await api('cup', visitor, message)
    assert.equal((await api('cup', maker)).letters[0].messages[0].body, message.body)
  } finally {
    await api('cup', maker, { action: 'update', cupId, active: false, mode: 0 })
  }
  assert.deepEqual((await api('cup')).shelf, [])
  console.log('OK cup, story, duplicate order, mutual consent, withdrawal & room isolation')
}
async function relay() {
  const work = {
    action: 'post',
    title: '海风',
    text: '试听',
    author: '星星',
    kind: 'song',
    from: 'vinyl',
    to: 'stage',
    data: { notes: [1, 4, 3, 1] },
  }
  const id = (await api('trail', maker, work)).mine[0].id
  try {
    const read = await api('trail', visitor, { action: 'star', id })
    assert.equal(read.items[0].stars, 1)
    await api('trail', visitor, { action: 'remove', id }, 404)
    const { round } = await api('market')
    const bid = { action: 'bid', id, round, amount: 10 }
    await api('market', maker, bid, 403)
    assert.equal((await api('market', visitor, bid)).remaining, 90)
  } finally {
    await api('trail', maker, { action: 'remove', id })
  }
  assert.deepEqual((await api('market')).bids, [])
  const pixels = Array.from({ length: 8 }, (_, i) => (i ? '011110011110' : '222222222222'))
  const draw = await api('play', maker, { action: 'draw', game: 'relay', turn: 0, id: null, pixels })
  assert.equal(draw.relay.turn, 1)
  const view = await api('play')
  assert.equal(view.relay.seam, pixels.at(-1))
  assert.ok(!JSON.stringify(view).includes(pixels[0]))
  console.log('OK public work, stars, author rights, bidding & hidden drawing relay')
}
async function meet() {
  const card = {
    action: 'join',
    mode: 'buddy',
    alias: 'A',
    hours: 'late',
    pace: 'quiet',
    interests: ['coffee'],
  }
  const a = (await api('meet', maker, card)).profile.id
  let b
  try {
    const match = await api('meet', visitor, { ...card, alias: 'B' })
    b = match.profile.id
    assert.ok(!('alias' in match.matches[0]))
    const nod = { action: 'nod', self: a, id: b }
    await api('meet', maker, nod)
    await api('meet', maker, { ...nod, action: 'chat', body: '你好' }, 403)
    const mutual = await api('meet', visitor, { action: 'nod', self: b, id: a })
    assert.equal(mutual.matches[0].state, 'linked')
    await api('meet', maker, { ...nod, action: 'chat', site: 'coffee' })
  } finally {
    await api('meet', maker, { action: 'leave', id: a })
    if (b) await api('meet', visitor, { action: 'leave', id: b })
  }
  const start = { action: 'start', tone: 0 }
  assert.equal((await api('scout', visitor, start)).trip.done, false)
  try {
    await api('scout', visitor, start, 409)
  } finally {
    assert.equal((await api('scout', visitor, { action: 'cancel' })).trip, null)
  }
  console.log('OK opt-in matching, meeting consent, scouting & cancellation')
}
async function socket(path) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + path, { origin: base, handshakeTimeout: 12000 })
  clients.add(ws)
  const queue = []
  ws.on('message', (data) => queue.push(JSON.parse(String(data))))
  ws.on('close', () => clients.delete(ws))
  await once(ws, 'open')
  return {
    send: (msg) => ws.send(JSON.stringify(msg)),
    async next(type, accept = () => true) {
      const signal = AbortSignal.timeout(12000)
      for (;;) {
        const index = queue.findIndex((m) => m.type === type && accept(m))
        if (index !== -1) return queue.splice(index, 1)[0]
        assert.equal(ws.readyState, WebSocket.OPEN, 'socket closed waiting for ' + type)
        await once(ws, 'message', { signal })
      }
    },
    async close() {
      ws.close()
      await once(ws, 'close', { signal: AbortSignal.timeout(10000) })
    },
  }
}
async function live() {
  const main = await socket('/ws')
  await main.next('snapshot')
  if (local) {
    const joined = await (
      await check('/api/join', 200, {
        method: 'POST',
        headers: { Origin: base, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '访客' }),
      })
    ).json()
    main.send({ type: 'auth', token: joined.token })
    await main.next('snapshot', (m) => m.snapshot.actors.some((a) => a.id === joined.actor.id && a.isOnline))
  }
  await main.close()
  async function arrive(visitor, name) {
    const c = await socket('/bay-live?space=' + space)
    c.send({ type: 'hello', visitor, name })
    const { id } = await c.next('welcome')
    const room = await c.next('room')
    assert.ok(!JSON.stringify(room).includes(visitor))
    return { ...c, id, room }
  }
  const a = await arrive(maker, 'A')
  const b = await arrive(visitor, 'B')
  assert.equal(b.room.people.length, 2)
  a.send({ type: 'move', x: 400, y: 480, step: 1, area: 'bay', facing: 'left' })
  assert.equal((await b.next('move')).person.x, 400)
  a.send({ type: 'chat', body: '你好' })
  await b.next('room', (m) => m.notes.some((n) => n.body === '你好'))
  a.send({ type: 'invite', dest: 'picnic', delay: 300000 })
  const id = (await b.next('room', (m) => m.invites.length)).invites[0].id
  b.send({ type: 'rsvp', id })
  await a.next('room', (m) => m.invites[0]?.going.length === 2)
  await Promise.all([a.close(), b.close()])
  const back = await arrive(maker, 'A')
  assert.equal(back.room.invites[0].id, id)
  assert.equal(back.room.invites[0].going.length, 2)
  assert.equal(back.room.notes.length, 0)
  back.send({ type: 'rsvp', id })
  await back.next('room', (m) => !m.invites.length)
  await back.close()
  console.log('OK main street, two bay visitors, motion, chat, RSVP, reconnect & cancellation')
}
try {
  await pages()
  await live()
  await cups()
  await relay()
  await meet()
  console.log('Cloudflare checks passed for ' + base)
} finally {
  for (const ws of clients) ws.terminate()
}
