import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { createCupAPI } from '../server/cup-api.mjs'

let dir: string
let api: ReturnType<typeof createCupAPI>
let server: ReturnType<typeof createServer>
let origin: string
const maker = randomUUID(),
  guest = randomUUID(),
  other = randomUUID()
const shape = { rim: 25, belly: 30, tall: 46, glaze: 3, stamp: 1 }
const cup = {
  action: 'create',
  shape,
  name: '海风',
  bio: '住在海岸',
  alias: '星星',
  story: '早安，陌生人。',
  mode: 2,
}
const work = {
  action: 'post',
  from: 'vinyl',
  to: 'stage',
  title: '海风',
  text: '试听',
  kind: 'song',
  author: '星星',
  data: { notes: [1, 4, 3, 1] },
}
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'poptown-db-'))
  api = createCupAPI(join(dir, 'test.sqlite'))
  server = createServer((req, res) =>
    api.middleware(req, res, () => {
      res.statusCode = 404
      res.end()
    }),
  )
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
})
afterEach(async () => {
  server.close()
  await once(server, 'close')
  api.close()
  rmSync(dir, { recursive: true, force: true })
})

async function call(token: string, task?: object, expected = 200, path = 'cup-api', space = 'bay') {
  const response = await fetch(origin + '/' + path + '?space=' + space, {
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    method: task ? 'POST' : 'GET',
    body: task ? JSON.stringify(task) : undefined,
  })
  expect(response.status).toBe(expected)
  const result = await response.json()
  if (expected === 200) expect(result.error).toBeUndefined()
  else expect(typeof result.error).toBe('string')
  return result
}
async function serve(mode = 2) {
  const cupId = (await call(maker, { ...cup, mode })).mine[0].id
  const order = { action: 'order', drink: '手冲', cupId, requestId: randomUUID() }
  const orderId = (await call(guest, order)).orders[0].id
  return { cupId, order, orderId }
}

it('persists a unique cup and protects the story and reader credentials before purchase', async () => {
  const { cupId, order, orderId } = await serve()
  const visitor = await call(other)
  expect(visitor.shelf).toEqual([{ id: cupId, shape }])
  expect(JSON.stringify(visitor)).not.toContain(cup.story)
  expect(JSON.stringify(visitor)).not.toContain(cup.alias)
  const again = await call(guest, order)
  expect(again.orders).toHaveLength(1)
  expect(again.orders[0].cup.story).toBe(cup.story)
  await call(guest, { action: 'save', saved: true, orderId })
  await call(guest, { action: 'carry', cupId })
  const own = await call(maker, { ...order, requestId: randomUUID() })
  expect(own.mine[0].uses).toBe(1)
  expect(own.orders[0].own).toBe(true)
  expect(JSON.stringify(own)).not.toContain(orderId)
  expect(JSON.stringify(own)).not.toContain(guest)
  expect((await call(guest, undefined, 200, 'cup-api', 'other')).shelf).toEqual([])
  api.close()
  expect(readFileSync(join(dir, 'test.sqlite')).includes(guest)).toBe(false)
  api = createCupAPI(join(dir, 'test.sqlite'))
  const restored = await call(guest)
  expect(restored.carried).toEqual({ id: cupId, shape })
  expect(restored.orders[0].saved).toBe(true)
  await call(other, { action: 'save', saved: true, orderId }, 404)
  await call(other, { action: 'carry', cupId }, 404)
  await call(other, { action: 'update', cupId, active: false }, 404)
  await call(maker, { action: 'update', cupId, active: false })
  const hidden = await call(guest)
  expect(hidden.shelf).toEqual([])
  expect(hidden.carried).toBe(null)
  expect(hidden.orders[0].cup.story).toBe('')
  expect(hidden.events).toEqual([])
})
it('enforces the three consent levels and prevents duplicate or forged responses', async () => {
  const { orderId, cupId } = await serve(0)
  const echo = { action: 'echo', orderId, body: '回信' }
  await call(guest, echo, 403)
  await call(guest, { ...echo, action: 'invite' }, 403)
  expect((await call(maker)).letters).toEqual([])
  await call(maker, { action: 'update', cupId, mode: 1 })
  await call(guest, { ...echo, action: 'invite' }, 403)
  await call(other, echo, 404)
  await call(guest, echo)
  await call(guest, echo, 409)
  const response = await call(maker)
  const letterId = response.letters[0].id
  expect(response.letters[0]).toMatchObject({ kind: 'echo', status: 'sent', body: echo.body, incoming: true })
  expect(response.letters[0]).not.toHaveProperty('guest')
  await call(maker, { action: 'chat', letterId, body: '? ' }, 403)
  await call(maker, { action: 'accept', letterId }, 403)
})
it('allows private conversation only with mutual consent and closes the thread after withdrawal', async () => {
  const { orderId, cupId } = await serve()
  const letterId = (await call(guest, { action: 'invite', orderId, body: '喝茶吗？' })).letters[0].id
  const msg = { action: 'chat', letterId, body: '你好' }
  await call(maker, msg, 403)
  await call(guest, msg, 403)
  await call(guest, { action: 'accept', letterId }, 403)
  await call(maker, { action: 'accept', letterId })
  await call(guest, msg)
  await call(other, msg, 404)
  expect((await call(maker)).letters[0].messages[0]).toMatchObject({ body: '你好', mine: false })
  expect((await call(other)).letters).toEqual([])
  await call(maker, { action: 'update', cupId, mode: 0 })
  await call(guest, msg, 403)
  expect((await call(guest)).letters[0].status).toBe('closed')
})
it('respects declined or blocked contact across all cups in the room', async () => {
  const { orderId } = await serve()
  const letterId = (await call(guest, { action: 'invite', orderId })).letters[0].id
  await call(maker, { action: 'decline', letterId })
  await call(maker, { action: 'accept', letterId }, 403)
  await call(maker, { action: 'block', letterId })
  await call(maker, cup)
  expect((await call(guest)).shelf).toEqual([])
  expect((await call(other)).shelf).toHaveLength(2)
})
it('redeems a gift only once without exposing the story or gifting person', async () => {
  const { cupId } = await serve()
  const { code, id } = (await call(maker, { action: 'gift', cupId })).gifts[0]
  expect((await call(other)).gifts).toEqual([])
  await call(maker, { action: 'claim', code }, 409)
  await call(maker, { action: 'cancelGift', giftId: id })
  await call(guest, { action: 'claim', code }, 404)
  const fresh = (await call(maker, { action: 'gift', cupId })).gifts[0].code
  const claimed = await call(other, { action: 'claim', code: fresh })
  expect(claimed.carried).toEqual({ id: cupId, shape })
  expect(claimed.gifts[0]).toMatchObject({ code: null, cupId, incoming: true, status: 'claimed' })
  expect(JSON.stringify(claimed)).not.toContain(cup.story)
  await call(guest, { action: 'claim', code: fresh }, 404)
})
it('validates caller, room name, public shape and meeting details', async () => {
  await call('bad-token', undefined, 401)
  await call(guest, undefined, 400, 'cup-api', 'bad%21')
  await call(maker, { ...cup, shape: { ...shape, rim: 55 } }, 400)
  await call(maker, { ...cup, mode: 8 }, 400)
  await call(maker, { ...cup, story: 'long'.repeat(102) }, 400)
  const result = await call(maker, { ...cup, shape: { ...shape, story: 'nope' } })
  expect(result.shelf[0].shape).toEqual(shape)
  const response = await fetch(origin + '/cup-api', {
    headers: { Origin: 'https://example.test', Authorization: 'Bearer ' + maker },
  })
  expect(response.status).toBe(403)
})
it('links public works, isolates spaces and limits withdrawal to the creator', async () => {
  const trail = (token: string, msg?: object, status = 200, space = 'bay') =>
    call(token, msg, status, 'trail-api', space)
  const { id } = (await trail(maker, work)).items[0]
  const liked = await trail(guest, { action: 'star', id })
  expect(liked.stars).toEqual([id])
  expect(liked.items[0]).toMatchObject({ stars: 1, mine: false, data: work.data })
  expect(liked.mine).toEqual([])
  expect((await trail(guest, { action: 'star', id })).stars).toEqual([])
  const reply = await trail(guest, { ...work, parentId: id, from: 'stage', to: 'office' })
  expect(reply.items[0].parentId).toBe(id)
  await trail(guest, { action: 'remove', id }, 404)
  await trail(maker, { ...work, parentId: id }, 404, 'bamboo')
  await trail(guest, { ...work, to: 'unknown' }, 400)
  await trail(guest, { ...work, data: { bad: 'x'.repeat(16384) } }, 400)
  await trail(maker, { action: 'remove', id })
  expect((await trail(guest)).items).toHaveLength(1)
})

it('retains older starred works, continuations, links and their ancestors in the same space', async () => {
  const trail = (token: string, msg?: object, status = 200, room = 'bay') =>
    call(token, msg, status, 'trail-api', room)
  const root = (await trail(other, work)).items[0].id
  const own = (await trail(maker, { ...work, parentId: root })).items[0].id
  const reply = (await trail(guest, { ...work, parentId: own })).items[0].id
  const remix = (await trail(other, { ...work, parentId: reply })).items[0].id
  const liked = (await trail(guest, work)).items[0].id
  await trail(maker, { action: 'star', id: liked })
  const piece = (await trail(other, work)).items[0].id
  await trail(other, { ...work, data: null }, 400)
  await trail(other, { ...work, data: 5 }, 400)
  await trail(other, { ...work, data: [] }, 400)
  for (let i = 0; i < 150; i++) await trail(other, work)
  const older = await trail(maker)
  expect(older.items).toHaveLength(150)
  expect(older.mine[0].id).toBe(own)
  expect(older.extra.map((x: { id: string }) => x.id)).toEqual([liked, remix, reply, root])
  const deep = await trail(maker, undefined, 200, 'bay&piece=' + piece)
  expect(deep.extra[0].id).toBe(piece)
  const wrong = await trail(maker, undefined, 200, 'bay2&piece=' + piece)
  expect(wrong.extra).toEqual([])
  await trail(guest, { action: 'remove', id: reply })
  expect((await trail(maker)).extra.map((x: { id: string }) => x.id)).toEqual([liked, root])
})

const play = (token: string, msg?: object, status = 200) => call(token, msg, status, 'play-api')
const head = Array.from({ length: 8 }, (_, i) => (i === 0 ? '222222222222' : '011110011110'))
const draw = { game: 'relay', action: 'draw', pixels: head, turn: 0, id: null }
it('shows only the seam to the next relay player and protects completed pictures before explicit sharing', async () => {
  const first = (await play(maker, draw)).relay
  expect(first.contributed).toBe(true)
  expect(first.turn).toBe(1)
  expect(first.seam).toBe(head.at(-1))
  expect(JSON.stringify(await play(guest))).not.toContain(head[0])
  await play(guest, draw, 409)
  await play(guest, { ...draw, id: first.id, turn: 1, pixels: ['not pixels'] }, 400)
  await play(maker, { ...draw, id: first.id, turn: 1 }, 409)
  await play(guest, { game: 'relay', action: 'help', id: first.id, turn: 1 }, 403)
  await play(guest, { ...draw, id: first.id, turn: 1 })
  api.close()
  api = createCupAPI(join(dir, 'test.sqlite'))
  const final = (await play(other, { ...draw, id: first.id, turn: 2 })).relay
  expect(final.last.pixels).toEqual([...head, ...head, ...head])
  expect((await play(maker)).relay.last).toEqual(final.last)
  expect((await play(randomUUID())).relay.last).toBeNull()
  expect((await call(maker, undefined, 200, 'trail-api')).items).toEqual([])
  const show = { game: 'relay', action: 'show', id: first.id, site: 'clay' }
  await play(randomUUID(), show, 409)
  await play(guest, show)
  await play(other, show, 409)
  const works = await call(maker, undefined, 200, 'trail-api')
  expect(works.items[0]).toMatchObject({
    from: 'clay',
    to: 'stage',
    kind: 'monster',
    mine: false,
    data: { pixels: final.last.pixels },
  })
  await play(guest, { ...draw, id: final.id })
  const help = { game: 'relay', action: 'help', id: final.id }
  await play(guest, { ...help, turn: 1 })
  const solo = await play(guest, { ...help, turn: 2 })
  expect(solo.relay.last).toMatchObject({ bots: 2, published: false })
  expect((await play(maker)).relay.last).toMatchObject({ id: first.id, published: true })
})

it('keeps masked roles secret until each player votes and publishes no chat or personal data', async () => {
  const join = { game: 'tavern', action: 'join' }
  const first = (await play(maker, join)).tavern
  const { id } = first
  const msg = { game: 'tavern', id }
  const second = (await play(guest, join)).tavern
  const agent = (await play(other, { ...join, role: 'agent' })).tavern
  expect(second.id).toBe(id)
  expect(second.me).not.toBe(first.me)
  expect(agent.seats).toHaveLength(6)
  expect(agent.seats[0]).not.toHaveProperty('role')
  const text = '海边的椅子在哪里？'
  await play(maker, { ...msg, action: 'talk', text })
  expect((await play(guest)).tavern.messages).toContainEqual({ mask: first.me, body: text })
  expect((await play(randomUUID())).tavern.messages).toEqual([])
  await play(randomUUID(), { ...msg, action: 'talk', text }, 403)
  await play(maker, { ...msg, action: 'vote', mask: first.me }, 400)
  const vote = { ...msg, action: 'vote', mask: agent.me }
  const revealed = (await play(maker, vote)).tavern
  expect(revealed.seats).toContainEqual({ mask: agent.me, role: 'agent' })
  expect(revealed.seats).toContainEqual({ mask: second.me, role: 'visitor' })
  expect((await play(guest)).tavern.seats[0]).not.toHaveProperty('role')
  await play(maker, vote, 409)
  await play(maker, { ...msg, action: 'talk', text }, 409)
  await play(maker, { ...msg, action: 'share' })
  await play(maker, { ...msg, action: 'share' }, 409)
  const notice = (await call(guest, undefined, 200, 'trail-api')).items[0]
  expect(notice).toMatchObject({ kind: 'tavern', data: { found: true } })
  expect(JSON.stringify(notice)).not.toContain(text)
  await play(guest, vote)
  await play(other, { ...vote, mask: first.me })
  const next = (await play(maker, { ...join, id, restart: true })).tavern
  expect(next.id).not.toBe(id)
  await play(maker, vote, 409)
})

it('uses a shared Friday–Saturday market, charges deltas and settles only the final winner', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-18T00:00:00+08:00'))
  try {
    const market = (person: string, action?: object, status = 200) => call(person, action, status, 'market-api')
    const listing = (await call(maker, work, 200, 'trail-api')).items[0]
    const listing2 = (await call(maker, work, 200, 'trail-api')).items[0]
    const { round, flash, end } = await market(guest)
    expect(round).toBe('2026-12-18')
    expect(flash).toBe(true)
    expect(end - Date.now()).toBe(48 * 3600000)
    const bid = { action: 'bid', round, id: listing.id, amount: 30 }
    await market(maker, bid, 403)
    await market(guest, { ...bid, amount: 0 }, 400)
    await market(guest, { ...bid, amount: 2.5 }, 400)
    await call(guest, bid, 404, 'market-api', 'elsewhere')
    expect((await market(guest, bid)).remaining).toBe(70)
    await market(other, bid, 409)
    const raised = await market(other, { ...bid, amount: 40 })
    expect(raised.bids[0]).toMatchObject({ id: listing.id, mine: 40, highest: 40, winning: true, count: 2 })
    now.mockReturnValue(end - 1)
    expect((await market(guest, { ...bid, amount: 55 })).remaining).toBe(45)
    await market(guest, { ...bid, id: listing2.id, amount: 46 }, 409)
    now.mockReturnValue(end)
    await market(other, bid, 409)
    const settled = await market(guest)
    expect(settled).toMatchObject({ round: '2026-12-20', flash: false, remaining: 100, bids: [] })
    expect(settled.wins).toEqual([{ id: listing.id, title: listing.title, amount: 55, round }])
    const loser = await market(other)
    expect(loser.wins).toEqual([])
    expect(loser.featured).toEqual(settled.wins)
  } finally {
    now.mockRestore()
  }
})

it('matches only opted-in visitors, requires mutual consent, removes access on disconnect and enforces cross-feature blocking', async () => {
  const connect = (id: string, msg?: object, status = 200) => call(id, msg, status, 'meet-api')
  const card = {
    action: 'join',
    alias: '甜橘',
    hours: 'late',
    pace: 'quiet',
    interests: ['coffee', 'games'],
    mode: 'buddy',
  }
  const initial = await connect(maker, card)
  const a = initial.profile.id
  expect(initial.matches).toEqual([])
  expect((await connect(other, { ...card, mode: 'work' })).matches).toEqual([])
  await connect(guest, { ...card, interests: ['other'] }, 400)
  const viewer = await connect(guest, { ...card, alias: '拐角的树', hours: 'flex', interests: ['coffee'] })
  const b = viewer.profile.id
  expect(viewer.matches[0]).toMatchObject({ id: a, state: 'new', common: ['coffee'], overlap: true })
  expect(viewer.matches[0]).not.toHaveProperty('alias')
  const nod = { action: 'nod', self: a, id: b }
  const talk = { ...nod, action: 'chat', body: '一起读书吗？' }
  await connect(other, nod, 404)
  const sent = await connect(maker, nod)
  expect(sent.matches[0].state).toBe('sent')
  expect((await connect(maker, nod)).matches[0].state).toBe('sent')
  await connect(maker, talk, 403)
  expect((await connect(guest)).matches[0].state).toBe('received')
  const linked = await connect(guest, { action: 'nod', self: b, id: a })
  expect(linked.matches[0]).toMatchObject({ alias: card.alias, state: 'linked' })
  await connect(maker, talk)
  await connect(maker, { ...talk, site: 'invalid' }, 400)
  await connect(maker, { ...talk, site: 'camp' })
  const messages = (await connect(guest)).matches[0].messages
  expect(messages[0]).toMatchObject({ mine: false, body: talk.body })
  expect(messages[1].site).toBe('camp')
  expect(JSON.stringify(await connect(other))).not.toContain(talk.body)
  await connect(maker, { ...nod, action: 'close' })
  expect((await connect(guest)).matches).toEqual([])
  await connect(maker, talk, 404)
  await connect(maker, { action: 'leave', id: a })
  const again = (await connect(maker, card)).profile.id
  await connect(maker, nod, 404)
  await call(maker, cup)
  await connect(guest, { action: 'block', self: b, id: again })
  expect((await connect(maker)).matches).toEqual([])
  expect((await call(guest)).shelf).toEqual([])
  await connect(guest, { action: 'leave', id: b })
  expect((await connect(guest, card)).matches).toEqual([])
})

it('creates privately, gives the shape alone, and never retroactively publishes private transfers', async () => {
  const create = { ...cup, active: false }
  await call(maker, { ...cup, active: 'false' }, 400)
  const own = await call(maker, create)
  const cupId = own.mine[0].id
  expect(own.mine[0].active).toBe(false)
  expect((await call(guest)).shelf).toEqual([])
  expect((await call(other)).events).toEqual([])
  await call(guest, { action: 'order', cupId, drink: '冰咖啡' }, 404)
  const code = (await call(maker, { action: 'gift', cupId })).gifts[0].code
  await call(maker, { action: 'update', cupId, mode: 1 })
  const claimed = await call(guest, { action: 'claim', code })
  expect(claimed.carried).toEqual({ id: cupId, shape })
  expect(claimed.gifts[0]).toMatchObject({ cupId, status: 'claimed', shape })
  expect(claimed.events).toEqual([])
  for (const value of [cup.alias, cup.story, cup.bio, cup.name, maker])
    expect(JSON.stringify(claimed)).not.toContain(value)
  await call(guest, { action: 'order', cupId, drink: '拿铁' }, 404)
  await call(maker, { action: 'update', cupId, active: true })
  const events = (await call(other)).events
  expect(events).toHaveLength(1)
  expect(events[0].kind).toBe('created')
  const later = (await call(maker, { action: 'gift', cupId })).gifts[0].code
  await call(maker, { action: 'update', cupId, active: false })
  await call(other, { action: 'claim', code: later }, 404)
  expect((await call(guest)).carried).toEqual({ id: cupId, shape })
})

it('exposes only intentional text and anonymous receipt fields for unsigned stories and echoes', async () => {
  const cupId = (await call(maker, { ...cup, mode: 1, alias: '', bio: '' })).mine[0].id
  const order = (await call(guest, { action: 'order', cupId, drink: '茶' })).orders[0]
  expect(order.cup).toEqual({
    id: cupId,
    active: true,
    shape,
    name: cup.name,
    alias: '',
    bio: '',
    story: cup.story,
    mode: 1,
  })
  await call(guest, { action: 'echo', orderId: order.id, body: '一杯好茶', alias: '不该出现的署名' })
  const note = (await call(maker)).letters[0]
  expect(note).toEqual({
    id: expect.any(String),
    cupId,
    kind: 'echo',
    status: 'sent',
    incoming: true,
    body: '一杯好茶',
    messages: [],
    createdAt: expect.any(Number),
  })
  expect(note.createdAt % 86400000).toBe(0)
  expect(note.id).not.toBe(order.id)
  expect(JSON.stringify(note)).not.toContain(guest)
  await call(other, { action: 'block', letterId: note.id }, 404)
  expect((await call(other)).letters).toEqual([])
})

it('limits retries for the same puff, even between overlapping tabs', async () => {
  const puff = (await call(maker, { ...work, kind: 'cinder', from: 'fountain', to: 'fountain' }, 200, 'trail-api'))
    .mine[0]
  const send = { ...work, kind: 'fortune', parentId: puff.id }
  const requests = Array.from({ length: 2 }, () =>
    fetch(origin + '/trail-api?space=bay', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + guest, 'Content-Type': 'application/json' },
      body: JSON.stringify(send),
    }),
  )
  const replies = await Promise.all(requests)
  expect(replies.map((r) => r.status).sort()).toEqual([200, 409])
  const reply = (await call(guest, undefined, 200, 'trail-api')).mine[0]
  await call(guest, { action: 'remove', id: reply.id }, 200, 'trail-api')
  await call(guest, send, 200, 'trail-api')
})
