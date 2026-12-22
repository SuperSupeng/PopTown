import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { createCupAPI } from '../server/cup-api.mjs'
import { accountMail } from '../server/account-mail.mjs'
import { resolveIdentity, roomOwner } from '../server/identity.mjs'
import { roomHandler } from '../server/room-api.mjs'

const profile = { name: '木棉', avatar: 'artist_rose', headline: '旅行', mood: 'creating' }
const email = 'Painter@example.org'
const post = {
  action: 'post',
  from: 'coffee',
  to: 'clay',
  title: 'A small sign',
  kind: 'bookmark',
  text: 'hello',
}
const path = '/trail-api?space=river'
const guest = () => ({ id: randomUUID() })
function fixture(t, delivery, disabled = false) {
  const sent = []
  const mail = disabled
    ? null
    : accountMail(
        { POPTOWN_IDENTITY_KEY: randomBytes(32).toString('hex') },
        delivery || (async (m) => sent.push(m)),
      )
  const api = createCupAPI(':memory:', mail)
  t.after(() => api.close())
  const db = api.connect()
  async function call(
    user,
    body,
    status = 200,
    url = '/account-api',
    extra = {},
    middleware = api.middleware,
  ) {
    const req = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), {
      method: body ? 'POST' : 'GET',
      url,
      headers: {
        host: 'example.org',
        origin: 'https://example.org',
        'content-type': 'application/json',
        authorization: 'Bearer ' + user.id,
        cookie: user.cookie || '',
        'idempotency-key': randomUUID(),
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
      end(data) {
        value = JSON.parse(data)
      },
    }
    await middleware(req, res, () => assert.fail('missing handler'))
    assert.equal(res.statusCode, status, url + ' ' + JSON.stringify(value.error))
    if (headers['set-cookie']) {
      assert.match(
        headers['set-cookie'],
        /^__Host-pt_session=.*; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/,
      )
      return { ...value, cookie: headers['set-cookie'].split(';')[0] }
    }
    return value
  }
  const request = async (user, address = email) => {
    const { challenge } = await call(user, { action: 'send', email: address })
    return { action: 'verify', code: sent.at(-1).code, challenge }
  }
  async function enroll(user, address = email) {
    const data = await request(user, address)
    const grant = await call(user, data)
    return call(user, { action: 'finish', profile, ...grant, challenge: data.challenge })
  }
  return { api, db, call, enroll, sent, request }
}
test('guest upgrade keeps room data, blocks old credentials and removes every passport entry', async (t) => {
  const { db, call, enroll } = fixture(t)
  const g = guest()
  const before = await call(g, post, 200, path)
  const code = (await call(g, { action: 'backup' }, 200, '/harbor-api')).code
  const transfer = (await call(g, { action: 'issue' }, 200, '/harbor-api')).code
  const a = await enroll(g)
  assert.deepEqual(a.profile, profile)
  assert.equal(a.hint, 'p***@example.org')
  assert.equal(a.sameGuest, true)
  assert.ok(!JSON.stringify(a).includes(g.id))
  assert.equal((await call(a, null, 200, path)).mine[0].id, before.mine[0].id)
  assert.equal((await call(a, null, 200, '/trail-api')).mine.length, 0)
  await call(g, null, 401, path)
  await call(g, null, 401, '/cup-api')
  await call({ id: a.id }, null, 401, path)
  await call(a, { action: 'issue' }, 403, '/harbor-api')
  await call(guest(), { action: 'recover', code }, 404, '/harbor-api')
  await call(guest(), { action: 'redeem', code: transfer }, 404, '/harbor-api')
  for (const table of ['residents', 'resident_devices', 'command_receipts', 'login_codes', 'login_limits']) {
    const text = JSON.stringify(db.prepare('SELECT * FROM ' + table).all())
    for (const privateValue of [email.toLowerCase(), g.id, a.cookie.split('=')[1], code, transfer])
      assert.ok(!text.includes(privateValue))
  }
})
test('each device needs its own cookie, updates are versioned and revocation also covers remote rooms', async (t) => {
  const { db, call, enroll } = fixture(t)
  const a = await enroll(guest())
  db.exec('DELETE FROM login_limits')
  const other = guest()
  await call(other, post, 200, path)
  const b = await enroll(other, email.toLowerCase())
  assert.equal(b.sameGuest, false)
  assert.equal(b.devices.length, 2)
  await call({ ...b, cookie: a.cookie }, null, 401)
  assert.equal((await call(b, null, 200, path)).mine.length, 0)
  const profileUpdate = { action: 'profile', profile: { ...profile, name: '新昵称' }, revision: 1 }
  await call(a, { ...profileUpdate, profile: { ...profile, email } }, 400)
  await call(a, profileUpdate)
  await call(b, profileUpdate, 409)
  assert.equal((await call(b)).profile.name, '新昵称')
  const otherAccount = await enroll(guest(), 'other@example.net')
  await call(otherAccount, { action: 'revoke', device: b.id })
  const named = createCupAPI(':memory:', null)
  t.after(() => named.close())
  const remote = roomHandler(named.connect, (_db, _write, cb) => cb(), undefined, {
    remoteOwner: async (space, id, secret) => {
      const root = resolveIdentity(db, id, secret)
      return root ? roomOwner(space, root) : null
    },
  })
  await call(b, post, 200, path, {}, remote)
  assert.equal((await call(a, null, 200, path, {}, remote)).mine.length, 1)
  await call(a, { action: 'revoke', device: b.id })
  await call(b, null, 401, path, {}, remote)
  await call(b, null, 401)
  await call(b, post, 401, path)
  await call(a, { action: 'logout' })
  await call(a, null, 401)
})
test('verification is browser-bound, limited, expiring and single-use with explicit consent', async (t) => {
  const { call, db, sent, request } = fixture(t)
  const g = guest(),
    key = { 'idempotency-key': randomUUID() },
    send = { action: 'send', email }
  await call(g, send, 403, undefined, { origin: 'https://example.com' })
  await call(g, send, 400, '/account-api?space=river')
  await call(g, { ...send, email: 'x@wrong\\r\\n' }, 400)
  const start = await call(g, send, 200, undefined, key)
  assert.deepEqual(await call(g, send, 200, undefined, key), start)
  assert.equal(sent.length, 1)
  assert.deepEqual(Object.keys(start).sort(), ['challenge', 'expires'])
  await call(g, send, 429)
  const verify = { action: 'verify', challenge: start.challenge, code: sent[0].code }
  await call(guest(), verify, 400)
  for (let i = 0; i < 5; i++)
    await call(g, { ...verify, code: verify.code === '000000' ? '111111' : '000000' }, 400)
  await call(g, verify, 400)
  const expired = await request(g, 'expired@example.org')
  db.exec('UPDATE login_codes SET expires=0')
  await call(g, expired, 400)
  const next = await request(g, 'ok@example.org')
  const verified = await call(g, next)
  await call(g, next, 400)
  const finish = { action: 'finish', challenge: next.challenge, profile, ...verified }
  assert.equal(verified.intention, 'register')
  await call(guest(), finish, 400)
  await call(g, { ...finish, intention: 'login' }, 400)
  await call(g, finish)
  await call(g, finish, 400)
  assert.equal(db.prepare('SELECT COUNT(*) n FROM resident_devices').get().n, 1)
})
test('unconfigured or failed mail never creates a login or exposes a code', async (t) => {
  const g = guest()
  for (const disabled of [false, true]) {
    const { call, db } = fixture(
      t,
      async () => {
        throw Error('private')
      },
      disabled,
    )
    assert.equal((await call(g)).enabled, !disabled)
    const failure = await call(g, { action: 'send', email }, 503)
    assert.ok(!failure.error.includes('private'))
    assert.equal(db.prepare('SELECT COUNT(*) n FROM login_codes').get().n, 0)
    await call(g, post, 200, path)
  }
})

test('two confirmations for one guest preserve the first binding, even across a database restart', async (t) => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const dir = mkdtempSync(join(tmpdir(), 'pt-account-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { call } = fixture(t)
  const dbFile = join(dir, 'town.sqlite')
  const sent = []
  const mail = accountMail({ POPTOWN_IDENTITY_KEY: randomBytes(32).toString('hex') }, async (m) =>
    sent.push(m),
  )
  const db = createCupAPI(dbFile, mail)
  t.after(() => db.close())
  const g = guest()
  const invoke = (client, actor, msg, status = 200) =>
    call(actor, msg, status, undefined, {}, client.middleware)
  const consent = async (address) => {
    const { challenge } = await invoke(db, g, { action: 'send', email: address })
    const proof = await invoke(db, g, { action: 'verify', code: sent.at(-1).code, challenge })
    return { action: 'finish', challenge, profile, ...proof }
  }
  const first = await consent('resident@example.net')
  const second = await consent('second@example.net')
  const a = await invoke(db, g, first)
  await invoke(db, g, second, 409)
  db.close()
  const wrong = createCupAPI(
    dbFile,
    accountMail({ POPTOWN_IDENTITY_KEY: randomBytes(32).toString('hex') }, async () => assert.fail()),
  )
  t.after(() => wrong.close())
  await invoke(wrong, guest(), { action: 'send', email }, 503)
  wrong.close()
  const restored = createCupAPI(dbFile, mail)
  t.after(() => restored.close())
  assert.deepEqual((await invoke(restored, a)).profile, profile)
  restored.connect().exec('UPDATE resident_devices SET expires=0')
  await invoke(restored, a, null, 401)
  assert.equal(restored.connect().prepare('SELECT count(*) AS n FROM residents').get().n, 1)
})

test('the transactional email adapter uses only the provider endpoint and keeps the secret out of the subject', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 200 }))
  const transport = accountMail({
    POPTOWN_IDENTITY_KEY: randomBytes(32).toString('hex'),
    RESEND_API_KEY: 'test-transport',
    POPTOWN_MAIL_FROM: 'test@example.org',
  })
  const code = '026090'
  await transport.send({ email, code, challenge: randomUUID(), lang: 'zh' })
  const [endpoint, init] = mock.mock.calls[0].arguments
  const message = JSON.parse(init.body)
  assert.equal(endpoint, 'https://api.resend.com/emails')
  assert.equal(init.redirect, 'manual')
  assert.equal(init.method, 'POST')
  assert.ok(init.headers['Idempotency-Key'])
  assert.ok(!message.subject.includes(code))
  assert.ok(message.text.includes(code))
  assert.deepEqual(message.to, [email])
  assert.ok(!init.body.includes('test-transport'))
})

test('sign-in mail uses one copyable six-digit code in each language and body format', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('{}'))
  const mail = accountMail({
    POPTOWN_IDENTITY_KEY: randomBytes(32).toString('hex'),
    RESEND_API_KEY: 'test-transport',
    POPTOWN_MAIL_FROM: 'test@example.org',
  })
  for (const lang of ['zh', 'en']) {
    const code = '003721'
    const challenge = randomUUID()
    await mail.send({ email, code, challenge, lang })
    const init = fetchMock.mock.calls.at(-1).arguments[1]
    const message = JSON.parse(init.body)
    assert.equal(init.headers['Idempotency-Key'], 'pt-login-' + challenge)
    assert.equal(message.subject.includes(code), false)
    assert.match(message.html, lang === 'en' ? /lang="en"/ : /lang="zh-CN"/)
    assert.match(message.html, />003721<\//)
    assert.doesNotMatch(message.html, /<img|<script|<a\s|https?:|url\(/i)
    for (const body of [message.text, message.html]) {
      assert.equal(body.split(code).length, 2)
      assert.match(body, lang === 'en' ? /10 minutes/ : /10 分钟/)
      assert.ok(!body.includes(challenge) && !body.includes(email))
    }
  }
  for (const code of ['12<em>', '0000000', 123456, null]) {
    await assert.rejects(mail.send({ email, code, challenge: randomUUID(), lang: 'zh' }))
  }
  assert.equal(fetchMock.mock.callCount(), 2)
})
