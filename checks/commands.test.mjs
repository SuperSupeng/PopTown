import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
import { createCupAPI } from '../server/cup-api.mjs'
import { sketch } from '../shared/blueprint.mjs'
import { findTrail } from '../server/trail-discovery.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'pt-cmd-'))
  const path = join(dir, 'town.sqlite')
  let api = createCupAPI(path)
  t.after(() => {
    api.close()
    rmSync(dir, { recursive: true, force: true })
  })
  async function call(url, token, msg, key, status = 200, extra = {}) {
    const req = Object.assign(Readable.from(msg ? [Buffer.from(JSON.stringify(msg))] : []), {
      url,
      method: msg ? 'POST' : 'GET',
      headers: {
        host: 'localhost',
        origin: 'http://localhost',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token,
        ...(key !== undefined ? { 'idempotency-key': key } : {}),
        ...extra,
      },
    })
    const headers = {}
    let value
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v
      },
      end(s) {
        value = JSON.parse(s)
      },
    }
    await api.middleware(req, res, () => assert.fail('missing service'))
    assert.equal(res.statusCode, status, url + ' ' + (value?.error || ''))
    return { headers, value }
  }
  return {
    call,
    path,
    db: () => api.connect(),
    reopen() {
      api.close()
      api = createCupAPI(path)
    },
  }
}

const world = '/world-api?space=river'
const open = { action: 'open', rule: sketch('在咖啡馆开「猫」接力画画') }
const post = {
  action: 'post',
  from: 'coffee',
  to: 'clay',
  title: 'A small sign',
  kind: 'bookmark',
  text: '字里有引号、<符号> & 空格',
}

test('one shop for simultaneous sends, stable through restart, with independent room and visitor scope', async (t) => {
  const { call, reopen, db } = fixture(t)
  const actor = randomUUID(),
    key = randomUUID()
  const batch = await Promise.all(Array.from({ length: 12 }, () => call(world, actor, open, key)))
  assert.equal(new Set(batch.map((r) => r.value.detail.id)).size, 1)
  assert.equal(batch.filter((r) => r.headers['idempotency-replayed'] === 'true').length, 11)
  reopen()
  const retry = await call(world, actor, { rule: open.rule, action: 'open' }, key)
  assert.equal(retry.value.detail.id, batch[0].value.detail.id)
  await call(world, actor, { ...open, rule: { ...open.rule, title: 'Another' } }, key, 409)
  await call('/trail-api?space=river', actor, post, key, 409)
  await call(world, randomUUID(), open, key)
  await call('/world-api?space=south', actor, open, key)
  assert.equal(db().prepare('SELECT count(*) n FROM places').get().n, 3)
})

test('retries do not resurrect removed works, invert a star or return frozen private state', async (t) => {
  const { call, db } = fixture(t)
  const a = randomUUID(),
    b = randomUUID(),
    k = randomUUID(),
    sk = randomUUID()
  const id = (await call('/trail-api', a, post, k)).value.mine[0].id
  for (let i = 0; i < 3; i++) await call('/trail-api', b, { action: 'star', id }, sk)
  assert.equal(db().prepare('SELECT count(*) n FROM stars').get().n, 1)
  await call('/trail-api', a, { action: 'remove', id }, randomUUID())
  assert.equal((await call('/trail-api', a, post, k)).value.mine.length, 0)
  const rows = JSON.stringify(db().prepare('SELECT * FROM command_receipts').all())
  for (const v of [a, b, k, sk, post.title, post.text]) assert.ok(!rows.includes(v))
})

test('a failed transaction leaves neither an orphan effect nor a consumed key', async (t) => {
  const { call, db } = fixture(t)
  const token = randomUUID(),
    k = randomUUID()
  db().exec(
    "CREATE TRIGGER fail_receipt BEFORE INSERT ON command_receipts BEGIN SELECT RAISE(ABORT, 'fixture'); END",
  )
  const { value } = await call('/trail-api', token, post, k, 500)
  assert.ok(!value.error.includes('fixture'))
  assert.equal(db().prepare('SELECT count(*) n FROM trails').get().n, 0)
  db().exec('DROP TRIGGER fail_receipt')
  await call('/trail-api', token, post, k)
  assert.equal(db().prepare('SELECT count(*) n FROM trails').get().n, 1)
})

test('one-time credentials are never cached or minted again under the same key', async (t) => {
  const { call, db } = fixture(t)
  const a = randomUUID(),
    key = randomUUID(),
    p = randomUUID()
  const { issued } = (await call(world, a, { action: 'issue' }, key)).value
  await call(world, a, { action: 'issue' }, key, 409)
  const { code } = (await call('/harbor-api', a, { action: 'issue' }, p)).value
  await call('/harbor-api', a, { action: 'issue' }, p, 409)
  const b = randomUUID(),
    claim = randomUUID()
  assert.equal((await call('/harbor-api', b, { action: 'redeem', code }, claim)).value.token, a)
  await call('/harbor-api', b, { action: 'redeem', code }, claim, 409)
  const rows = JSON.stringify(db().prepare('SELECT * FROM command_receipts').all())
  for (const v of [a, b, issued, code]) assert.ok(v && !rows.includes(v))
})

test('room writes reject ambiguous requests and keep input text as data', async (t) => {
  const { call } = fixture(t)
  const a = randomUUID()
  await call(world, a, open, 'not a key', 400)
  await call(world, a, open, randomUUID(), 403, { 'sec-fetch-site': 'cross-site' })
  await call(world + '&place=one&place=two', a, open, randomUUID(), 400)
  await call('/trail-api', a, { ...post, data: { constructor: 'reserved' } }, randomUUID(), 400)
  let nested = {}
  for (let i = 0; i < 60; i++) nested = { nested }
  await call('/trail-api', a, { ...post, data: nested }, randomUUID(), 400)
  assert.equal((await call('/trail-api', a, post, randomUUID())).value.mine[0].text, post.text)
})

test('legacy discovery and hosted scouts exclude restricted categories', async (t) => {
  const { call, path } = fixture(t)
  const a = randomUUID()
  for (const kind of ['invite', 'capsule', 'cinder', 'rsvp']) {
    await call('/trail-api', a, { ...post, kind }, randomUUID())
    assert.equal(findTrail({ keyword: post.title }, path).finding, null)
  }
})

test('explicit star state tolerates new request keys from two open tabs', async (t) => {
  const { call } = fixture(t)
  const a = randomUUID(),
    b = randomUUID()
  const id = (await call('/trail-api', a, post)).value.mine[0].id
  for (const on of [true, true, false, false]) {
    const { value } = await call('/trail-api', b, { action: 'star', id, on }, randomUUID())
    assert.equal(value.stars.includes(id), on)
  }
})

test('expired receipts can be reused after the replay window closes', async (t) => {
  const { call, db } = fixture(t)
  const a = randomUUID(),
    key = randomUUID()
  await call('/trail-api', a, post, key)
  db().exec('UPDATE command_receipts SET expires=0')
  await call('/trail-api', a, { ...post, title: 'Later' }, key)
  assert.equal(db().prepare('SELECT count(*) n FROM command_receipts').get().n, 1)
  assert.equal(db().prepare('SELECT count(*) n FROM trails').get().n, 2)
})

test('two independent tabs importing the same boat keep one copy until withdrawal', async (t) => {
  const { call } = fixture(t)
  const token = randomUUID()
  const draft = { ...post, data: { harborId: randomUUID(), colors: [2, 1] } }
  const results = await Promise.all(
    [draft, { ...draft, data: { colors: [2, 1], harborId: draft.data.harborId } }].map((msg) =>
      call('/trail-api', token, msg, randomUUID()),
    ),
  )
  for (const { value } of results) assert.equal(value.mine.length, 1)
  const id = results[0].value.mine[0].id
  const edited = await call('/trail-api', token, { ...draft, title: 'changed' }, randomUUID())
  assert.equal(edited.value.mine.length, 2)
  await call('/trail-api', token, { action: 'remove', id }, randomUUID())
  const restored = (await call('/trail-api', token, draft, randomUUID())).value.mine
  assert.equal(restored.length, 2)
  assert.ok(restored.some((r) => r.id !== id && r.title === draft.title))
})

test('a block applies in both directions to saved works, direct links, replies and auction history', async (t) => {
  const { call, db } = fixture(t)
  const a = randomUUID(),
    b = randomUUID()
  const id = (await call('/trail-api', a, post)).value.mine[0].id
  const second = (await call('/trail-api', b, { ...post, title: 'Other' })).value.mine[0].id
  await call('/trail-api', b, { action: 'star', id, on: true })
  const { round } = (await call('/market-api', b)).value
  await call('/market-api', b, { action: 'bid', id, round, amount: 1 })
  db().prepare("INSERT INTO bids SELECT space,'2000-01-01',id,person,amount FROM bids WHERE id=?").run(id)
  db()
    .prepare('INSERT INTO blocks SELECT x.owner,y.owner FROM trails x,trails y WHERE x.id=? AND y.id=?')
    .run(id, second)
  for (const [viewer, work] of [
    [a, second],
    [b, id],
  ]) {
    const state = (await call('/trail-api?piece=' + work, viewer)).value
    assert.ok(!JSON.stringify(state).includes(work))
    await call('/trail-api', viewer, { action: 'star', id: work, on: true }, randomUUID(), 404)
    await call('/trail-api', viewer, { ...post, parentId: work }, randomUUID(), 404)
    await call('/market-api', viewer, { action: 'bid', id: work, round, amount: 2 }, randomUUID(), 404)
  }
  const market = (await call('/market-api', b)).value
  assert.equal(market.remaining, 99)
  assert.ok(!JSON.stringify(market).includes(id))
})

test('a backup is personal, revocable, independent of transfers and survives a restart', async (t) => {
  const { call, db, reopen } = fixture(t)
  const source = randomUUID(),
    target = randomUUID(),
    other = randomUUID()
  const profile = { name: 'Plover', avatar: 'maker_amber', mood: 'creating', headline: 'Painting' }
  const url = '/harbor-api'
  const status = async (user) => (await call(url, user, { action: 'passport' })).value
  const saved = (await call('/trail-api?space=river', source, post)).value.mine[0]
  const backup = { action: 'backup', profile }
  await call(
    url,
    source,
    { action: 'backup', profile: { ...profile, email: 'do not store' } },
    randomUUID(),
    400,
  )
  const issueKey = randomUUID()
  const a = (await call(url, source, backup, issueKey)).value.code
  assert.match(a, /^PT-R-/)
  await call(url, source, backup, issueKey, 409)
  assert.equal((await status(source)).hasRecovery, true)
  assert.equal((await status(target)).hasRecovery, false)
  const b = (await call(url, source, backup, randomUUID())).value.code
  await call(url, target, { action: 'recover', code: a }, randomUUID(), 404)
  await call(url, source, { action: 'forgetBackup' }, randomUUID())
  await call(url, target, { action: 'recover', code: b }, randomUUID(), 404)
  const code = (await call(url, source, backup, randomUUID())).value.code
  const transfer = (await call(url, source, { action: 'issue', profile }, randomUUID())).value.code
  await call(url, target, { action: 'redeem', code }, randomUUID(), 400)
  await call(url, source, { action: 'recover', code }, randomUUID(), 404)
  const dump = JSON.stringify(
    ['harbor_recovery', 'harbor_passports', 'command_receipts'].map((name) =>
      db()
        .prepare('SELECT * FROM ' + name)
        .all(),
    ),
  )
  for (const s of [code, transfer, source, profile.name, profile.headline]) assert.ok(!dump.includes(s))
  assert.ok(!JSON.stringify(await status(source)).includes(code))
  reopen()
  const recover = { action: 'recover', code }
  const intent = randomUUID()
  const restored = (await call(url, target, recover, intent)).value
  assert.deepEqual(restored, { token: source, profile })
  await call(url, source, { action: 'received' }, randomUUID())
  await call(url, target, recover, intent, 409)
  await call(url, other, recover, randomUUID(), 404)
  assert.equal((await status(source)).hasRecovery, false)
  assert.equal((await call('/trail-api?space=river', restored.token)).value.mine[0].id, saved.id)
  assert.equal((await call('/trail-api?space=dune', restored.token)).value.mine.length, 0)
  // Recovery cancels any unredeemed transfer code on the lost device.
  await call(url, other, { action: 'redeem', code: transfer }, randomUUID(), 404)
})

test('a live transfer can carry the chosen profile and never spends the saved backup', async (t) => {
  const { call } = fixture(t)
  const source = randomUUID(),
    target = randomUUID()
  const profile = { name: '记号', avatar: 'artist_rose', mood: 'strolling', headline: '海风' }
  const api = '/harbor-api'
  await call(api, source, { action: 'backup' })
  const { code } = (await call(api, source, { action: 'issue', profile })).value
  const claim = await call(api, target, { action: 'redeem', code })
  assert.deepEqual(claim.value, { profile, token: source })
  assert.equal((await call(api, source, { action: 'passport' })).value.hasRecovery, true)
})

test('a dropped recovery response can only be delivered to the original attempt until local confirmation', async (t) => {
  const { call, db, reopen } = fixture(t)
  const original = randomUUID(),
    receiver = randomUUID(),
    key = randomUUID()
  const url = '/harbor-api'
  const code = (await call(url, original, { action: 'backup' }, randomUUID())).value.code
  const msg = { action: 'recover', code }
  await call(url, receiver, msg, key)
  reopen()
  await call(url, randomUUID(), msg, key, 404)
  await call(url, receiver, msg, randomUUID(), 404)
  const retry = await call(url, receiver, msg, key)
  assert.equal(retry.headers['idempotency-replayed'], 'true')
  assert.equal(retry.value.token, original)
  const delivery = JSON.stringify(db().prepare('SELECT * FROM passport_delivery').all())
  for (const secret of [original, key, code, receiver]) assert.ok(!delivery.includes(secret))
  await call(url, original, { action: 'received' }, randomUUID())
  await call(url, receiver, msg, key, 409)
  const other = (await call(url, original, { action: 'backup' }, randomUUID())).value.code
  const another = { action: 'recover', code: other }
  const newKey = randomUUID()
  await call(url, receiver, another, newKey)
  db().prepare('UPDATE passport_delivery SET expires=0').run()
  await call(url, receiver, another, newKey, 409)
})
