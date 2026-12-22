import { version } from '../shared/version.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { get } from 'node:http'
import { WebSocket } from 'ws'
import { createSite } from '../server/site.mjs'

const token = randomUUID()
const headers = (who = token) => ({ authorization: 'Bearer ' + who, 'content-type': 'application/json' })
const json = async (url, data, who) => {
  const response = await fetch(url, {
    headers: headers(who),
    method: data ? 'POST' : 'GET',
    body: data && JSON.stringify(data),
  })
  assert.equal(response.status, 200, url)
  return response.json()
}
async function start(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'poptown-release-'))
  let running
  async function boot() {
    running = createSite({
      craftFile: join(dir, 'crafts.json'),
      dbFile: join(dir, 'town.sqlite'),
      ...options,
    })
    running.server.listen(0, '127.0.0.1')
    await once(running.server, 'listening')
    return 'http://127.0.0.1:' + running.server.address().port
  }
  t.after(async () => {
    await running.shutdown()
    rmSync(dir, { recursive: true, force: true })
  })
  return {
    origin: await boot(),
    async restart() {
      await running.shutdown()
      return boot()
    },
  }
}
async function socket(base, path) {
  const ws = new WebSocket(base.replace('http:', 'ws:') + path, { origin: base })
  const queue = []
  ws.on('message', (frame) => queue.push(JSON.parse(frame.toString())))
  await once(ws, 'open')
  return {
    async next(type, accept = () => true) {
      const signal = AbortSignal.timeout(3000)
      for (;;) {
        const i = queue.findIndex((m) => m.type === type && accept(m))
        if (i >= 0) return queue.splice(i, 1)[0]
        await once(ws, 'message', { signal })
      }
    },
    send: (msg) => ws.send(JSON.stringify(msg)),
    async close() {
      ws.close()
      await once(ws, 'close')
    },
  }
}
test('production entry points, assets, headers, cache and error routing', async (t) => {
  const { origin } = await start(t)
  for (const route of [
    '/',
    '/town?lang=zh',
    '/main',
    '/west',
    '/screen',
    '/screen?space=bay',
    '/window?space=bay',
    '/remote',
    '/cup/index.html',
    '/controller/build.html',
  ]) {
    const r = await fetch(origin + route)
    assert.equal(r.status, 200, route)
    assert.match(r.headers.get('content-type'), /html/)
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'self'/)
    const html = await r.text()
    for (const [, url] of html.matchAll(/(?:src|href)="([^"?#]+)"/g)) {
      if (/^(https?:|data:)/.test(url)) continue
      const target = new URL(url, origin + route)
      assert.equal((await fetch(target, { method: 'HEAD' })).status, 200, url)
    }
  }
  for (const folder of ['assets/town', 'assets/west', 'cup/art', 'cup/hands/vendor', 'controller']) {
    for (const name of readdirSync('dist/' + folder)) {
      const url = origin + '/' + folder + '/' + name
      const head = await fetch(url, { method: 'HEAD' })
      assert.equal(head.status, 200, url)
      if (name.endsWith('.wasm')) assert.equal(head.headers.get('content-type'), 'application/wasm')
      if (name.endsWith('.webp')) assert.equal(head.headers.get('content-type'), 'image/webp')
    }
  }
  const route = '/assets/town/empty-bay.webp'
  const r = await fetch(origin + route)
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), readFileSync('dist' + route))
  assert.equal(
    (await fetch(origin + route, { headers: { 'If-None-Match': r.headers.get('etag') } })).status,
    304,
  )
  assert.equal((await fetch(origin + '/api/health')).headers.get('access-control-allow-origin'), null)
  for (const path of [
    '/missing.js',
    '/api/unavailable',
    '/server/site.mjs',
    '/.private/notes.md',
    '/shared/routes.mjs',
    '/.art-sources/public/assets/town/harbor.png',
    '/.wrangler/state/poptown/crafts.json',
    '/mcp',
  ]) {
    assert.equal((await fetch(origin + path)).status, 404, path)
  }
  assert.equal((await json(origin + '/api/health')).mcp, 'off')
  const ready = await json(origin + '/readyz')
  assert.equal(ready.store, 'ready')
  assert.equal(ready.version, version)
})
test('all room services reject invalid or ambiguous rooms and disallow foreign origins', async (t) => {
  const { origin } = await start(t)
  for (const path of ['cup', 'meet', 'trail', 'play', 'market', 'scout']) {
    const url = origin + '/' + path + '-api'
    for (const query of ['?space=', '?space=town&space=other', '?space=bad%20room']) {
      assert.equal((await fetch(url + query, { headers: headers() })).status, 400, path + query)
    }
    assert.equal(
      (await fetch(url, { headers: { ...headers(), origin: 'https://elsewhere.test' } })).status,
      403,
    )
    assert.equal((await fetch(url)).status, 401)
    await json(url + '?space=bay')
  }
})
test('the HTTPS proxy preserves the public host and origin for HTTP and both upgrades', async (t) => {
  const host = 'town.example.test'
  const publicOrigin = 'https://' + host
  const { origin } = await start(t, { publicOrigin })
  const request = async (path, site = host, from = publicOrigin) => {
    const req = get(origin + path, { headers: { ...headers(), host: site, origin: from } })
    const [res] = await once(req, 'response')
    res.resume()
    return res.statusCode
  }
  for (const path of ['/', '/readyz', '/api/health', '/trail-api?space=river']) {
    assert.equal(await request(path), 200)
    assert.equal(await request(path, '127.0.0.1'), 403)
    assert.equal(await request(path, host, 'http://' + host), 403)
  }
  for (const path of ['/bay-live?space=river', '/ws']) {
    const ws = new WebSocket(origin.replace('http:', 'ws:') + path, {
      origin: publicOrigin,
      headers: { host },
    })
    await once(ws, 'open')
    ws.close()
    await once(ws, 'close')
  }
})
test('configuration errors cannot mix writable data with shipped files', () => {
  const options = { dbFile: 'state/town.sqlite', craftFile: 'state/crafts.json' }
  for (const dbFile of ['public/inner/town.sqlite', 'dist/inner/town.sqlite', options.craftFile])
    assert.throws(() => createSite({ ...options, dbFile }), /outside|different/)
  assert.throws(() => createSite({ ...options, publicOrigin: 'http://town.invalid' }), /HTTPS/)
  assert.throws(() => createSite({ ...options, mcpKey: 'bad' }), /MCP/)
})
test('invitations survive the last departure and restart, without exposing a player key or anonymous chat', async (t) => {
  const { origin, restart } = await start(t)
  const route = '/bay-live?space=meet'
  const owner = randomUUID(),
    guest = randomUUID()
  async function arrive(url, visitor, name) {
    const client = await socket(url, route)
    client.send({ type: 'hello', name, visitor })
    const { id } = await client.next('welcome')
    const room = await client.next('room')
    assert.equal(JSON.stringify(room).includes(visitor), false)
    return { ...client, room, id }
  }
  const a = await arrive(origin, owner, 'Ada')
  a.send({ type: 'chat', body: 'Today only' })
  a.send({ type: 'invite', dest: 'picnic', delay: 300000 })
  const meeting = (await a.next('room', (m) => m.invites.length)).invites[0]
  assert.equal(meeting.owner, a.id)
  const b = await arrive(origin, guest, 'Ben')
  b.send({ type: 'rsvp', id: meeting.id })
  const result = (await b.next('room', (m) => m.invites[0].going.length === 2)).invites[0]
  assert.ok(result.going.includes(b.id))
  await a.close()
  await b.close()
  const next = await restart()
  const c = await arrive(next, owner, 'Ada')
  assert.equal(c.room.invites[0].owner, c.id)
  assert.equal(c.room.invites[0].id, meeting.id)
  assert.equal(c.room.invites[0].going.length, 2)
  assert.equal(c.room.notes.length, 0)
  c.send({ type: 'rsvp', id: meeting.id })
  await c.next('room', (m) => !m.invites.length)
  await c.close()
  const d = await arrive(next, guest, 'Ben')
  assert.deepEqual(d.room.invites, [])
  await d.close()
})
test('one port serves both sockets, durable crafts and authenticated public MCP discovery', async (t) => {
  const mcpKey = randomUUID()
  const { origin, restart } = await start(t, { mcpKey })
  const response = await fetch(origin + '/api/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Bay visitor' }),
  })
  assert.equal(response.status, 200)
  const joined = await response.json()
  const main = await socket(origin, '/ws')
  const bay = await socket(origin, '/bay-live?space=town')
  await main.next('snapshot')
  main.send({ type: 'auth', token: joined.token })
  await main.next('snapshot')
  bay.send({ type: 'hello', name: 'Bay' })
  await bay.next('welcome')
  assert.equal((await bay.next('room')).people.length, 1)
  const art = {
    action: 'post',
    title: 'A tide chart',
    text: 'At the pier',
    kind: 'story',
    author: 'Ada',
    from: 'pier',
    to: 'library',
    data: {},
  }
  const posted = await json(origin + '/trail-api', art)
  const id = posted.mine[0].id
  await main.close()
  await bay.close()
  const next = await restart()
  assert.equal((await json(next + '/trail-api')).mine[0].id, id)
  assert.deepEqual((await json(next + '/trail-api?space=other')).items, [])
  const request = {
    method: 'tools/call',
    jsonrpc: '2.0',
    id: 1,
    params: { name: 'poptown_find_trail', arguments: { keyword: 'tide' } },
  }
  assert.equal(
    (await fetch(next + '/mcp', { method: 'POST', headers: headers(), body: JSON.stringify(request) }))
      .status,
    401,
  )
  const result = await json(next + '/mcp', request, mcpKey)
  assert.equal(JSON.parse(result.result.content[0].text).finding.id, id)
})
test('late tavern links cannot join a replacement round', async (t) => {
  const { origin } = await start(t)
  const url = origin + '/play-api?space=lantern'
  const task = { game: 'tavern', action: 'join' }
  const first = (await json(url, task)).tavern
  await json(url, {
    game: 'tavern',
    id: first.id,
    action: 'vote',
    mask: first.seats.find((s) => s.mask !== first.me).mask,
  })
  const other = await json(url, { ...task, id: first.id, restart: true })
  assert.notEqual(other.tavern.id, first.id)
  assert.equal(
    (
      await fetch(url, {
        method: 'POST',
        headers: headers(randomUUID()),
        body: JSON.stringify({ ...task, id: first.id }),
      })
    ).status,
    409,
  )
})

test('a full room keeps the first 32 players, separates chat senders and frees a place on exit', async (t) => {
  const { origin } = await start(t)
  const route = '/bay-live?space=hall'
  const seats = []
  for (let i = 0; i < 32; i++) {
    const user = await socket(origin, route)
    user.send({ type: 'hello', name: 'Guest', visitor: randomUUID() })
    const { id } = await user.next('welcome')
    seats.push({ user, id })
  }
  const first = seats[0].user
  await first.next('room', (m) => m.people.length === 32)
  const extra = new WebSocket(origin.replace('http:', 'ws:') + route, { origin })
  const [code] = await once(extra, 'close', { signal: AbortSignal.timeout(3000) })
  assert.equal(code, 1013)
  seats[1].user.send({ type: 'chat', body: 'hello' })
  const received = await first.next('room', (m) => m.notes.length > 0)
  assert.equal(received.notes[0].sender, seats[1].id)
  await seats[1].user.close()
  await first.next('room', (m) => m.people.length === 31)
  const last = await socket(origin, route)
  last.send({ type: 'hello', name: 'Guest' })
  await last.next('welcome')
  assert.equal((await last.next('room')).people.length, 32)
})

test('the runtime applies the release allowlist even if unrelated files are copied into dist', async (t) => {
  const dist = mkdtempSync(join(tmpdir(), 'pt-web-'))
  t.after(() => rmSync(dist, { recursive: true, force: true }))
  for (const dir of ['cup', 'assets/town', 'controller']) mkdirSync(join(dist, dir), { recursive: true })
  for (const path of [
    'index.html',
    'cup/index.html',
    'controller/build.html',
    'assets/town/empty-bay.webp',
    'operator.md',
    'assets/draft.md',
    'cup/notes.txt',
    'controller/private.py',
  ])
    writeFileSync(join(dist, path), 'test')
  const { origin } = await start(t, { dist })
  assert.equal((await fetch(origin + '/cup/')).status, 200)
  for (const path of ['operator.md', 'assets/draft.md', 'cup/notes.txt', 'controller/private.py']) {
    assert.equal((await fetch(origin + '/' + path)).status, 404, path)
  }
})
