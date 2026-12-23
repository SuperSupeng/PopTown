import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createCupAPI } from '../server/cup-api.mjs'
import { sketch } from '../shared/blueprint.mjs'
import { randomUUID } from 'node:crypto'

function prepare(t) {
  const api = createCupAPI(':memory:')
  t.after(() => api.close())
  return async (url, token, msg, code = 200) => {
    const req = Object.assign(Readable.from(msg ? [Buffer.from(JSON.stringify(msg))] : []), {
      method: msg ? 'POST' : 'GET',
      url,
      headers: {
        host: 'localhost',
        origin: 'http://localhost',
        'content-type': 'application/json',
        ...(token ? { authorization: 'Bearer ' + token } : {}),
      },
    })
    let data
    const res = {
      statusCode: 200,
      setHeader() {},
      end(s) {
        data = JSON.parse(s)
      },
    }
    await api.middleware(req, res, () => {
      res.statusCode = 404
    })
    assert.equal(res.statusCode, code, JSON.stringify(data))
    return data
  }
}
test('agent port restricts visits to authorized rooms and can only leave a public link for owner confirmation', async (t) => {
  const run = prepare(t),
    a = randomUUID(),
    b = randomUUID()
  const world = '/world-api?space=river',
    agent = '/scout-mcp?space=river'
  const rpc = (name, args = {}) => ({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name, arguments: args },
  })
  const entry = (await run(world, b, { action: 'open', rule: sketch('在咖啡馆「试一下」交换一句话') })).detail
  await run(world, a, { action: 'put', id: entry.id, text: 'never for agents' })
  await run(agent, null, rpc('poptown_street'), 401)
  const { issued } = await run(world, a, { action: 'issue' })
  await run(world, issued, null, 401)
  const list = await run(agent, issued, rpc('poptown_street'))
  assert(JSON.stringify(list).includes('试一下'))
  assert(!JSON.stringify(list).includes('never for agents'))
  assert((await run(agent, issued, rpc('poptown_post'))).error)
  assert(!(await run(agent, issued, rpc('poptown_suggest', { id: entry.id }))).error)
  assert.equal((await run(world, a)).pass.picked, entry.id)
  await run('/scout-mcp', issued, rpc('poptown_street'), 401)
  await run(world, a, { action: 'revoke' })
  await run(agent, issued, rpc('poptown_street'), 401)
  const pub = await run('/scout-mcp', null, rpc('poptown_street'))
  assert(!JSON.stringify(pub).includes('试一下'))
})
test('rejects ambiguous rooms, handles harbor under the shared room and serves sanitized wall', async (t) => {
  const run = prepare(t),
    person = randomUUID()
  await run('/world-api?space=river&space=town', person, null, 400)
  await run('/world-api', person, { action: 'open', rule: sketch('开个「花坛」种花') })
  assert.equal((await run('/world-api', person)).places.length, 1)
  assert(await run('/harbor-api', person))
  await run('/harbor-api?space=river', person, null, 400)
  const wall = await run('/wall-api')
  assert.equal(wall.places[0].rule.title, '花坛')
  assert(!JSON.stringify(wall).includes('inbox'))
  assert(!JSON.stringify(wall).includes(person))
})
test('weekly planner honors China local Friday night, fork does not carry actor or history', () => {
  const r = sketch('每周五晚上八点在书店猜一句话是谁说的', Date.UTC(2026, 11, 21, 12))
  assert.equal(r.cycle, 'weekly')
  assert.equal(r.site, 'library')
  assert.equal(r.game, 'guess')
  assert.equal(r.at, Date.UTC(2026, 11, 25, 12))
})
test('event wall only shows opted-in cups, never the story, only until owner withdraws', async (t) => {
  const run = prepare(t),
    a = randomUUID(),
    b = randomUUID()
  const shape = { tall: 45, rim: 22, belly: 25, glaze: 2, stamp: 1 }
  const cup = (
    await run('/cup-api', a, {
      action: 'create',
      mode: 0,
      name: 'tea',
      alias: 'private',
      story: 'secret',
      bio: 'hidden',
      shape,
    })
  ).mine[0]
  assert.deepEqual((await run('/wall-api')).cups, [])
  const opt = { action: 'screen', cup: cup.id, on: true }
  await run('/world-api', b, opt, 403)
  await run('/world-api', a, opt)
  assert.deepEqual((await run('/wall-api')).cups, [{ id: cup.id, shape }])
  assert.equal((await run('/wall-api?signs=1')).cups, undefined)
  assert.deepEqual((await run('/wall-api?space=river')).cups, [])
  await run('/cup-api', a, { action: 'update', cupId: cup.id, active: false })
  await run('/cup-api', a, { action: 'update', cupId: cup.id, active: true })
  assert.deepEqual((await run('/wall-api')).cups, [])
})
test('personal agent may propose a validated blueprint but never opens a shop', async (t) => {
  const run = prepare(t),
    owner = randomUUID()
  const { issued } = await run('/world-api', owner, { action: 'issue' })
  const call = (args) =>
    run('/scout-mcp', issued, {
      id: 1,
      jsonrpc: '2.0',
      method: 'tools/call',
      params: { name: 'poptown_blueprint', arguments: args },
    })
  const rule = sketch('每周五晚上八点猜信')
  assert((await call({ ...rule, script: 'not allowed' })).error)
  assert(!(await call(rule)).error)
  assert.deepEqual((await run('/world-api', owner)).pass.draft, rule)
  assert.deepEqual((await run('/wall-api')).places, [])
  await run('/world-api', owner, { action: 'dismiss' })
  assert.equal((await run('/world-api', owner)).pass.draft, null)
})
test('portable harbor files cross two independent stores only by explicit export, preview and public save', async (t) => {
  const source = prepare(t),
    dest = prepare(t),
    owner = randomUUID(),
    visitor = randomUUID()
  const shape = { tall: 45, rim: 22, belly: 25, glaze: 2, stamp: 1 }
  const cup = (
    await source('/cup-api?space=station', owner, {
      action: 'create',
      mode: 0,
      name: 'sea',
      story: 'private',
      shape,
    })
  ).mine[0]
  const boat = await source('/harbor-api', owner, {
    action: 'ship',
    id: cup.id,
    space: 'station',
    current: 'craft',
    port: '',
    remix: true,
    shareText: false,
  })
  const request = { action: 'export', id: boat.id }
  await source('/harbor-api', visitor, request, 403)
  const packet = await source('/harbor-api', owner, request)
  for (const secret of [cup.id, owner, boat.id, 'private', 'station'])
    assert(!JSON.stringify(packet).includes(secret))
  const { draft } = await dest('/harbor-api', visitor, { action: 'preview', packet })
  assert.deepEqual(draft.data.cup, shape)
  assert.equal((await dest('/trail-api', visitor)).mine.length, 0)
  assert.equal((await dest('/trail-api', visitor, { ...draft, action: 'post' })).mine.length, 1)
  await dest(
    '/harbor-api',
    visitor,
    { action: 'preview', packet: { ...packet, work: { ...packet.work, kind: 'invite' } } },
    400,
  )
  await source('/harbor-api', owner, { action: 'withdraw', id: boat.id })
  await source('/harbor-api', owner, request, 403)
})
test('scouts find public trails, hide sensitive works and return real street counts', async (t) => {
  const run = prepare(t),
    a = randomUUID()
  const rpc = (name, args = {}) =>
    run('/scout-mcp', null, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    })
  const data = {
    action: 'post',
    from: 'library',
    to: 'pier',
    title: 'Spring',
    text: 'message',
    kind: 'idea',
    author: 'do not expose',
  }
  const work = (await run('/trail-api', a, data)).mine[0]
  await run('/trail-api', a, { ...data, title: 'Secret', kind: 'capsule' })
  const result = await rpc('poptown_find_trail', { keyword: 'Spring' })
  assert(JSON.stringify(result).includes(work.id))
  assert(!JSON.stringify(result).includes('do not expose'))
  assert(!JSON.stringify(await rpc('poptown_find_trail')).includes('Secret'))
  assert((await rpc('poptown_find_trail', { space: 'wrong' })).error)
  assert(JSON.stringify(await rpc('poptown_gazette')).includes('openPlaces'))
})
test('opt-in on a public work connects two matching cards with two independent nods and no identity leak', async (t) => {
  const run = prepare(t),
    a = randomUUID(),
    b = randomUUID()
  const world = (who, msg) => run('/world-api', who, msg)
  const { id } = (await world(a, { action: 'open', rule: sketch('小花园') })).detail
  const item = (await world(a, { action: 'put', id, text: 'spring' })).detail.items[0].id
  const nod = { action: 'nod', id, item }
  const profile = { action: 'join', mode: 'buddy', interests: ['coffee'], hours: 'flex', pace: 'mix' }
  await run('/meet-api', a, { ...profile, alias: 'private name' })
  await run('/meet-api', b, { ...profile, alias: 'other name' })
  await run('/world-api', b, nod, 403)
  await world(a, { action: 'spark', id, item, on: true })
  const response = await world(b, nod)
  assert.equal(response.detail.items[0].spark, 'sent')
  assert(!JSON.stringify(response).includes('private name'))
  const state = await run('/meet-api', a)
  assert.equal(state.matches[0].state, 'received')
  assert(!state.matches[0].alias)
  await run('/meet-api', a, { action: 'nod', id: state.matches[0].id, self: state.profile.id })
  assert.equal((await run('/meet-api', b)).matches[0].alias, 'private name')
  await run('/meet-api', a, { action: 'leave', id: state.profile.id })
  assert(!(await run('/world-api?place=' + id, b)).detail.items[0].spark)
})
test('a verified scout suggestion opens a public piece, disappears on withdrawal, never carries an arbitrary URL', async (t) => {
  const run = prepare(t),
    owner = randomUUID(),
    guest = randomUUID()
  const { issued } = await run('/world-api', owner, { action: 'issue' })
  const suggest = (id) =>
    run('/scout-mcp', issued, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'poptown_suggest', arguments: { id } },
    })
  const entry = (
    await run('/trail-api', guest, {
      action: 'post',
      from: 'pier',
      to: 'library',
      kind: 'idea',
      title: '星光',
    })
  ).mine[0]
  assert((await suggest('https://elsewhere.test')).error)
  assert(!(await suggest(entry.id)).error)
  assert.deepEqual((await run('/world-api', owner)).pass.finding, {
    kind: 'piece',
    id: entry.id,
    title: '星光',
  })
  await run('/trail-api', guest, { action: 'remove', id: entry.id })
  assert(!(await run('/world-api', owner)).pass.finding)
})
test('shop decor is projected to a second traveler on the same street only', async (t) => {
  const run = prepare(t),
    owner = randomUUID(),
    visitor = randomUUID()
  const api = '/world-api?space=lake'
  const {
    detail: { id },
  } = await run(api, owner, { action: 'open', rule: sketch('咖啡馆「雨天茶室」交换一句话') })
  const decor = { palette: 'sage', furniture: [{ slot: 1, kind: 'lamp' }] }
  const edit = { action: 'decorate', id, revision: 0, decor }
  await run(api, visitor, edit, 403)
  await run('/world-api', owner, edit, 404)
  const result = await run(api, owner, edit)
  assert.equal(result.detail.revision, 1)
  await run(api, owner, edit, 409)
  const { places } = await run(api + '&signs=1', visitor)
  assert.deepEqual(places[0].decor, decor)
  assert.equal(places[0].owner, undefined)
  assert.equal(places[0].mine, false)
  assert.equal((await run(api + '&signs=1', owner)).places[0].mine, true)
  assert.equal((await run('/wall-api?space=lake&signs=1')).places[0].mine, undefined)
  assert.equal((await run('/world-api?signs=1', visitor)).places.length, 0)
  assert.deepEqual((await run(api + '&place=' + id, visitor)).detail.decor, decor)
})
