import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { setupStore, session } from '../server/cup-store.mjs'
import * as world from '../server/living.mjs'

const rule = {
  title: '半夜书店',
  prompt: '拿一句话换一句话',
  site: 'library',
  theme: 'plum',
  game: 'swap',
  medium: 'text',
  cycle: 'always',
  at: 0,
  hours: 2,
}
const start = Date.UTC(2026, 11, 25, 12)
function init(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  setupStore(db)
  world.setupLiving(db)
  world.setupLiving(db)
  const call = (who, msg = null, id = '', time = start, space = 'test') =>
    world.living(db, space, who, msg, id, time)
  const open = (options = {}) => call('a', { action: 'open', rule: { ...rule, ...options } }).detail.id
  const post = (who, id, text, data = {}, time) =>
    call(who, { action: 'put', id, text, ...data }, id, time).detail
  return { db, call, open, post }
}
test('sealed deposits are delivered once to their two visitors only, withdrawal and room boundaries', (t) => {
  const { call, open, post } = init(t)
  const id = open()
  post('b', id, 'private moon')
  assert(!JSON.stringify(call('a', null, id)).includes('private moon'))
  assert.throws(() => post('b', id, 'twice'))
  const joined = post('c', id, 'evening')
  assert.equal(joined.items.length, 2)
  assert(!JSON.stringify(call('d', null, id)).includes('evening'))
  assert(!JSON.stringify(call('a', null, id)).includes('evening'))
  assert(!call('b', null, id, start, 'river').detail)
  assert.throws(() => call('d', { action: 'archive', id, archived: true }))
  assert.throws(() => call('a', { action: 'remove', id, item: joined.items[0].id }))
  call('b', { action: 'remove', id, item: joined.items.find((i) => !i.mine).id })
  assert(!JSON.stringify(call('c', null, id)).includes('private moon'))
  assert(!JSON.stringify(call('b', null, id)).includes('evening'))
})
test('time windows repeat from the original anchor and pause across archives', (t) => {
  const { call, open, post } = init(t)
  const id = open({ cycle: 'weekly', at: start + 60000, hours: 1, game: 'relay' })
  assert.throws(() => post('a', id, 'before'))
  post('a', id, 'first', {}, start + 60000)
  assert.throws(() => post('b', id, 'closed', {}, start + 3660000))
  post('b', id, 'next week', {}, start + 7 * 86400000 + 60000)
  call('a', { action: 'archive', id, archived: true })
  assert.throws(() => post('b', id, 'paused', {}, start + 60000))
  assert.equal(call('c', null, id).detail.items.length, 2)
  assert.throws(() => open({ site: 'script' }))
  assert.throws(() => open({ game: 'eval' }))
  assert.throws(() => open({ code: 'run' }))
})
test('a third player can continue, exhibit and return. Only owners withdraw and a stale reference disappears', (t) => {
  const { call, open, post } = init(t)
  const id = open({ game: 'relay', medium: 'pixel' })
  assert.throws(() => post('b', id, 'bad', { cells: [9] }))
  const first = post('b', id, '芽', { cells: Array(64).fill(2) }).items[0]
  assert.throws(() =>
    post('c', open({ game: 'relay', medium: 'pixel' }), 'bad', {
      cells: Array(64).fill(1),
      parent: first.id,
    }),
  )
  const second = post('c', id, '叶', { cells: Array(64).fill(3), parent: first.id }).items[0]
  assert(call('b').inbox.some((n) => n.item === second.id))
  const state = call('d', { action: 'home', title: '窗边', theme: 'tea', visible: true, pins: [second.id] })
  const visit = call('a').houses.find((h) => h.id === state.home.id)
  assert.equal(visit.pins[0].text, '叶')
  assert.throws(() => call('b', { action: 'remove', id, item: second.id }))
  call('c', { action: 'remove', id, item: second.id })
  assert.equal(call('d').home.pins.length, 0)
  assert(!JSON.stringify(call('b').inbox).includes('叶'))
})
test('garden growth is derived on read and watering is idempotent for one neighbor per day', (t) => {
  const { db, call, open, post } = init(t)
  const id = open({ game: 'garden' })
  const item = post('b', id, '水仙').items[0]
  const water = { action: 'water', id, item: item.id }
  assert.throws(() => call('b', water))
  call('a', water)
  assert.throws(() => call('a', water))
  const before = db.prepare('select total_changes() n').get().n
  assert.equal(call('a', null, id, start + 4 * 86400000).detail.items[0].stage, 3)
  assert.equal(db.prepare('select total_changes() n').get().n, before)
  assert(call('b').inbox.some((n) => n.type === 'water'))
})
test('public works can be placed by their creator only. Withdrawal removes the displayed reference', (t) => {
  const { db, call, open, post } = init(t)
  const id = open({ game: 'gallery', medium: 'piece' })
  const owner = session(db, 'test', 'a')
  owner.trailAction({
    action: 'post',
    kind: 'melody',
    title: '真实作品',
    from: 'vinyl',
    to: 'stage',
    data: { notes: [1, 2] },
  })
  const piece = owner.trailState('').mine[0].id
  assert.throws(() => post('b', id, '', { piece }))
  assert.equal(post('a', id, '', { piece }).items[0].text, '真实作品')
  owner.trailAction({ action: 'remove', id: piece })
  assert.equal(call('b', null, id).detail.items.length, 0)
})
test('three-player guess table hides the answer until all votes, rejects outsiders and repeated votes', (t) => {
  const { call, open, post } = init(t)
  const id = open({ game: 'guess' })
  post('b', id, '甲的句子', { alias: '小乙' })
  post('c', id, '乙的句子', { alias: '小丙' })
  assert(!JSON.stringify(call('a', null, id)).includes('甲的句子'))
  const round = post('d', id, '丙的句子', { alias: '小丁' }).round
  assert.equal(round.names.length, 3)
  assert.equal(round.answers, undefined)
  const vote = { action: 'vote', id, round: round.id, choices: round.names }
  assert.throws(() => call('a', vote))
  call('b', vote)
  assert.throws(() => call('b', vote))
  call('c', vote)
  assert.equal(call('d', vote).detail.round.answers.length, 3)
  assert(!JSON.stringify(call('a', null, id)).includes('甲的句子'))
})
test('blocked authors disappear from receipts, public shelves and the selected shop', (t) => {
  const { db, open, post, call } = init(t)
  const id = open({ game: 'relay' })
  const parent = post('b', id, 'start').items[0]
  const next = post('c', id, 'continuation', { parent: parent.id }).items[0]
  call('b', { action: 'home', title: 'Cabin', theme: 'tea', visible: true, pins: [next.id] })
  assert.equal(call('b').inbox.length, 1)
  db.prepare('INSERT INTO blocks VALUES(?,?)').run('c', 'b')
  const after = call('b', null, id)
  assert.equal(after.inbox.length, 0)
  assert.equal(after.home.pins.length, 0)
  assert(!JSON.stringify(after).includes('continuation'))
  db.prepare('INSERT INTO blocks VALUES(?,?)').run('b', 'a')
  assert.equal(call('b', null, id).detail, undefined)
  assert.deepEqual(call('b').collection, [])
})
test('street fetch remains a bounded number of statements with many shops and filled homes', (t) => {
  const { db, call, open, post } = init(t)
  const id = open({ game: 'gallery' })
  const pins = Array.from({ length: 6 }, (_, n) => post('b', id, 'work' + n).items[0].id)
  for (let i = 0; i < 75; i++) {
    const owner = 'maker' + i
    call(owner, { action: 'home', title: '小屋', theme: 'plum', visible: true, pins })
    call(owner, { action: 'open', rule })
  }
  let queries = 0
  const adapter = {
    prepare(q) {
      queries++
      return db.prepare(q)
    },
  }
  const street = world.living(adapter, 'test', 'a', null, '', start)
  assert.equal(street.houses.length, 15)
  assert.equal(street.houses[0].pins.length, 6)
  assert.equal(street.places.length, 76)
  assert(queries < 18, 'statement count ' + queries)
})
test('a return counts only when the original author opens a continuation, never in a background read', (t) => {
  const { call, open, post } = init(t)
  const id = open({ game: 'relay' })
  const parent = post('b', id, 'song').items[0]
  const child = post('c', id, 'encore', { parent: parent.id }).items[0]
  assert.equal(call('b').inbox[0].seen, null)
  assert.equal(call('a', null, id).detail.impact.returned, 0)
  assert(!call('c', null, id).detail.impact)
  assert.throws(() => call('c', { action: 'read', id, item: child.id }))
  call('b', { action: 'read', id, item: child.id })
  call('b', { action: 'read', id, item: child.id })
  assert.deepEqual(call('a', null, id).detail.impact, { visitors: 2, continued: 1, returned: 1 })
})
test('a late receipt can resolve its original and continuation outside the latest page, without other rooms', (t) => {
  const { db, call, open, post } = init(t)
  const id = open({ game: 'relay' })
  const first = post('b', id, 'first').items[0]
  const next = post('c', id, 'reply', { parent: first.id }).items[0]
  for (let i = 0; i < 124; i++) post('client' + i, id, 'later')
  const normal = call('d', null, id)
  assert(!normal.detail.items.some((a) => a.id === first.id))
  const focused = world.living(db, 'test', 'd', null, id, start, next.id)
  assert(focused.detail.items.some((a) => a.id === next.id))
  assert(focused.detail.items.some((a) => a.id === first.id))
  assert(!world.living(db, 'other', 'd', null, id, start, next.id).detail)
})

test('decor persists independently from a blueprint, is owner-only and rejects stale or invalid layouts', async (t) => {
  const { call, db, open } = init(t)
  const { townWall } = await import('../server/visiting.mjs')
  const id = open()
  const decor = { palette: 'rose', furniture: [{ kind: 'plant', slot: 5 }] }
  const write = { action: 'decorate', id, revision: 0, decor }
  assert.throws(() => call('guest', write), /店主/)
  assert.throws(() => call('a', write, id, start, 'elsewhere'))
  for (const invalid of [
    null,
    { ...decor, palette: 'orange' },
    { ...decor, url: 'custom' },
    { ...decor, furniture: {} },
    ...[
      [...decor.furniture, ...decor.furniture],
      [null],
      [{ kind: 'basket', slot: 1 }],
      [{ kind: 'lamp', slot: -1 }],
      [{ kind: 'lamp', slot: 6 }],
      [{ kind: 'lamp', slot: 1.3 }],
      [{ kind: 'lamp', slot: 1, note: 'private' }],
    ].map((furniture) => ({ ...decor, furniture })),
  ])
    assert.throws(() => call('a', { ...write, decor: invalid }), /家具/)
  assert.equal(call('a', write).detail.revision, 1)
  assert.throws(() => call('a', write), /更新/)
  world.setupLiving(db)
  const visit = call('guest', null, id).detail
  assert.deepEqual(visit.decor, decor)
  assert.deepEqual(visit.rule, rule)
  assert.deepEqual(townWall(db, 'test', start, true).places[0].decor, decor)
  assert.equal(townWall(db, 'test', start, true).places[0].owner, undefined)
  assert.equal(townWall(db, 'elsewhere', start, true).places.length, 0)
  call('a', { action: 'archive', id, archived: true })
  assert.throws(() => call('a', { ...write, revision: 1 }), /招牌/)
  assert.equal(townWall(db, 'test', start, true).places.length, 0)
  call('a', { action: 'archive', id, archived: false })
  assert.equal(call('a', { ...write, revision: 1, decor: { ...decor, furniture: [] } }).detail.revision, 2)
})
