import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { check, RequestError } from './request-error.mjs'
import { commandKey, receipt, record } from './commands.mjs'
import { retireRoom, setupDirectory, closeRooms } from './resident-data.mjs'
import { validProfile, seal, open } from './passport.mjs'
import {
  setupIdentity,
  local,
  digest,
  ownerOf,
  isDevice,
  requireIdentity,
  createDevice,
  accountView,
  sessionCookie,
  deviceSecret,
} from './identity.mjs'

const minute = 60000
const invalid = '验证码错误、已过期或已使用，请检查后重试。'
const unavailable = '这里还没有开通邮箱登录。'
const limit = '操作太频繁，请稍后再试。'
const purposes = new Set(['close', 'current', 'replacement'])
const phase = (stage, purpose) => purpose ? stage + ':' + purpose : stage
const random = () => randomBytes(24).toString('hex')

export function setupAccounts(db) {
  setupIdentity(db)
  setupDirectory(db)
  db.exec(
    'CREATE TABLE IF NOT EXISTS identity_config(slot INTEGER PRIMARY KEY, fingerprint TEXT NOT NULL);' +
      'CREATE TABLE IF NOT EXISTS login_codes(address TEXT PRIMARY KEY, challenge TEXT UNIQUE, actor TEXT NOT NULL,' +
      ' hint TEXT NOT NULL, proof TEXT NOT NULL, phase TEXT NOT NULL, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);' +
      'CREATE INDEX IF NOT EXISTS login_expiry ON login_codes(expires);' +
      'CREATE TABLE IF NOT EXISTS login_limits(bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);' +
      'CREATE INDEX IF NOT EXISTS limit_expiry ON login_limits(expires);',
  )
}

function normalize(input) {
  const email = typeof input === 'string' ? input.trim().toLowerCase() : ''
  const [name, domain, extra] = email.split('@')
  check(
    email.length <= 254 &&
      name.length <= 64 &&
      extra === undefined &&
      domain?.includes('.') &&
      !name.startsWith('.') &&
      !name.endsWith('.') &&
      !email.includes('..') &&
      /^[a-z0-9._+'-]+$/.test(name) &&
      domain
        .split('.')
        .every(
          (label) =>
            label.length <= 63 &&
            /^[a-z0-9-]+$/.test(label) &&
            !label.startsWith('-') &&
            !label.endsWith('-'),
        ),
    '请填写有效的邮箱。',
  )
  return email
}

function quota(db, bucket, max, period, now) {
  const entry = db.prepare('SELECT hits,expires FROM login_limits WHERE bucket=?').get(bucket)
  const active = entry && entry.expires > now
  check(!active || entry.hits < max, limit, 429)
  db.prepare('INSERT OR REPLACE INTO login_limits VALUES(?,?,?)').run(
    bucket,
    active ? entry.hits + 1 : 1,
    active ? entry.expires : now + period,
  )
}

function keyReady(db, mail) {
  if (!mail) return false
  const saved = db.prepare('SELECT fingerprint FROM identity_config WHERE slot=1').get()
  return !saved || saved.fingerprint === mail.mac('version', 'v1')
}

function checkedProfile(profile) {
  check(validProfile(profile), '请检查昵称、签名和头像。')
  return JSON.stringify({ ...profile, name: profile.name.trim() })
}

// Issue, proof and consent are separate. Before mailbox control is proven
// neither the response nor the email reveals whether an account exists.
async function sendCode({ db, write, req, mail, actor, msg, command, token }) {
  const purpose = msg.purpose
  if (purpose !== undefined) check(purposes.has(purpose), invalid)
  const email = normalize(msg.email)
  const address = mail.mac('address', email)
  const hint = email[0] + '***@' + email.split('@')[1]
  const challenge = random()
  const code = String(randomInt(1000000)).padStart(6, '0')
  const now = Date.now()
  const expires = now + 10 * minute
  const proof = mail.mac('code', challenge + ':' + code)
  const retry = write(() => {
    if (purpose) {
      const { resident } = authenticated(db, token, req)
      if (purpose === 'replacement') {
        proofFor(db, actor, msg.current, 'current', resident.address)
        check(address !== resident.address, '请填写不同的新邮箱。', 409)
      } else check(address === resident.address, '请填写当前账号的邮箱。', 400)
    }
    const prior = receipt(db, actor, command)
    if (prior) {
      const row = db
        .prepare(
          "SELECT challenge,expires FROM login_codes WHERE address=? AND challenge=? AND actor=? AND phase=? AND expires>?",
        )
        .get(address, prior.reference, actor, phase('code', purpose), now)
      check(row, '请重新获取验证码。', 409)
      return row
    }
    db.prepare('DELETE FROM login_codes WHERE expires<=?').run(now)
    db.prepare('DELETE FROM login_limits WHERE expires<=?').run(now)
    quota(db, 'cool:' + address, 1, minute, now)
    quota(db, 'mail:' + address, 6, 60 * minute, now)
    quota(db, 'browser:' + actor, 8, 10 * minute, now)
    quota(db, 'source:' + mail.mac('ip', req.socket?.remoteAddress || 'unknown'), 60, 10 * minute, now)
    quota(db, 'total', 300, 10 * minute, now)
    db.prepare("INSERT OR REPLACE INTO login_codes VALUES(?,?,?,?,?,'pending',0,?)").run(
      address,
      challenge,
      actor,
      hint,
      proof,
      expires,
    )
  })
  if (retry) return retry
  try {
    await mail.send({ email, code, challenge, lang: msg.lang, purpose })
  } catch {
    write(() => db.prepare("DELETE FROM login_codes WHERE challenge=? AND phase='pending'").run(challenge))
    throw new RequestError('验证码未能送出，请稍后再试。', 503)
  }
  return write(() => {
    const changed = db
      .prepare("UPDATE login_codes SET phase=? WHERE challenge=? AND phase='pending'")
      .run(phase('code', purpose), challenge)
    check(changed.changes === 1 && !receipt(db, actor, command), invalid, 409)
    record(db, actor, command, challenge)
    return { challenge, expires }
  })
}

function lookup(db, actor, msg, phase) {
  check(typeof msg.challenge === 'string' && /^[a-f0-9]{48}$/.test(msg.challenge), invalid)
  const row = db
    .prepare('SELECT * FROM login_codes WHERE challenge=? AND actor=? AND phase=? AND expires>?')
    .get(msg.challenge, actor, phase, Date.now())
  check(row, invalid, 400)
  return row
}

function authenticated(db, token, req) {
  check(isDevice(token), '请先登录。', 401)
  const root = requireIdentity(db, token, deviceSecret(req))
  const owner = ownerOf(root)
  const resident = db.prepare('SELECT address FROM residents WHERE owner=?').get(owner)
  check(resident, invalid, 401)
  return { root, owner, resident }
}

function proofFor(db, actor, proof, purpose, address) {
  check(proof && typeof proof.grant === 'string' && /^[a-f0-9]{48}$/.test(proof.grant), invalid)
  const row = lookup(db, actor, proof, 'approved:' + purpose)
  check(row.proof === digest(proof.grant) && (!address || row.address === address), invalid)
  return row
}

function verify({ db, write, actor, mail, msg, token, req }) {
  check(typeof msg.code === 'string' && /^\d{6}$/.test(msg.code), invalid)
  const result = write(() => {
    if (msg.purpose !== undefined) {
      check(purposes.has(msg.purpose), invalid)
      authenticated(db, token, req)
    }
    const row = lookup(db, actor, msg, phase('code', msg.purpose))
    const proof = mail.mac('code', row.challenge + ':' + msg.code)
    if (!timingSafeEqual(Buffer.from(row.proof), Buffer.from(proof))) {
      if (row.attempts >= 4) db.prepare('DELETE FROM login_codes WHERE address=?').run(row.address)
      else db.prepare('UPDATE login_codes SET attempts=attempts+1 WHERE address=?').run(row.address)
      return null // Commit the failed attempt before returning a generic error.
    }
    if (msg.purpose) {
      const grant = random()
      db.prepare('UPDATE login_codes SET phase=?, proof=?,expires=? WHERE challenge=?')
        .run('approved:' + msg.purpose, digest(grant), Date.now() + 10 * minute, row.challenge)
      return { grant, challenge: row.challenge }
    }
    const prior = db.prepare('SELECT owner FROM residents WHERE address=?').get(row.address)
    const intention = prior ? 'login' : 'register'
    if (
      prior &&
      !isDevice(token) &&
      db.prepare('SELECT 1 FROM residents WHERE owner=?').get(ownerOf(token))
    ) {
      check(prior.owner === ownerOf(token), '请使用原来的邮箱登录。', 409)
    }
    if (!prior) {
      check(
        !isDevice(token) && !db.prepare('SELECT 1 FROM residents WHERE owner=?').get(ownerOf(token)),
        '请使用原来的邮箱登录。',
        409,
      )
    }
    const grant = random()
    db.prepare('UPDATE login_codes SET phase=?, proof=?,expires=? WHERE address=?').run(
      intention,
      digest(grant),
      Date.now() + 2 * minute,
      row.address,
    )
    // The private tag identifies this browser's draft set after re-authentication.
    // It is not a credential and is never accepted for authorization.
    return { intention, grant, localTag: mail.mac('local-drafts', row.address) }
  })
  check(result, invalid, 400)
  return result
}

function finish({ db, mail, actor, msg, token, req }) {
  check(
    ['login', 'register'].includes(msg.intention) &&
      typeof msg.grant === 'string' &&
      /^[a-f0-9]{48}$/.test(msg.grant),
    invalid,
  )
  const row = lookup(db, actor, msg, msg.intention)
  check(row.proof === digest(msg.grant), invalid)
  const key = mail.keyFor(row.address)
  let root
  if (msg.intention === 'register') {
    check(
      !isDevice(token) &&
        !db.prepare('SELECT 1 FROM residents WHERE owner=? OR address=?').get(ownerOf(token), row.address),
      '该身份已绑定，请重新登录。',
      409,
    )
    root = token
    const owner = ownerOf(root)
    db.prepare('INSERT OR IGNORE INTO identity_config VALUES(1,?)').run(mail.mac('version', 'v1'))
    db.prepare('INSERT INTO residents VALUES(?,?,?,?,?,1)').run(
      owner,
      row.address,
      row.hint,
      seal(key, root),
      checkedProfile(msg.profile),
    )
    db.prepare('DELETE FROM harbor_passports WHERE owner=?').run(owner)
    db.prepare('DELETE FROM harbor_recovery WHERE owner=?').run(owner)
    db.prepare('DELETE FROM passport_delivery WHERE owner=? OR receiver=?').run(owner, owner)
  } else {
    const resident = db.prepare('SELECT owner,wrapped FROM residents WHERE address=?').get(row.address)
    check(resident, invalid)
    root = open(key, resident.wrapped).token
    check(ownerOf(root) === resident.owner, invalid)
  }
  db.prepare('DELETE FROM login_codes WHERE address=?').run(row.address)
  const { id, secret } = createDevice(db, root, req.headers['user-agent'])
  return { secret, data: { id, ...accountView(db, ownerOf(root), id), sameGuest: root === token } }
}

// Both grants, the current device and mailbox ownership are checked again inside
// the mutation transaction. A normal sign-in proof cannot be promoted to either action.
function changeIdentity({ db, mail, actor, msg, req, token, distributed }) {
  const { owner, resident, root } = authenticated(db, token, req)
  const close = msg.action === 'close'
  proofFor(db, actor, msg.current, close ? 'close' : 'current', resident.address)
  if (close) {
    check(msg.confirm === 'CLOSE', '请再次确认注销。')
    // A non-login tombstone prevents an old browser from reclaiming the guest.
    db.prepare("UPDATE residents SET address=?,hint='',wrapped='',profile='{}',revision=revision+1 WHERE owner=?")
      .run('closed:' + owner, owner)
    db.prepare('DELETE FROM resident_devices WHERE owner=?').run(owner)
    closeRooms(db, root, distributed)
    retireRoom(db, owner)
    db.prepare('UPDATE harbor_works SET hidden=1 WHERE owner=?').run(owner)
    db.prepare('DELETE FROM harbor_passports WHERE owner=?').run(owner)
    db.prepare('DELETE FROM harbor_recovery WHERE owner=?').run(owner)
    db.prepare('DELETE FROM passport_delivery WHERE owner=? OR receiver=?').run(owner, owner)
    db.prepare('DELETE FROM login_codes WHERE actor=? OR address=?').run(actor, resident.address)
    return { secret: '', data: { closed: true } }
  }
  const next = proofFor(db, actor, msg.replacement, 'replacement')
  check(!db.prepare('SELECT 1 FROM residents WHERE address=?').get(next.address), '此邮箱已绑定账号。', 409)
  db.prepare('UPDATE residents SET address=?,hint=?,wrapped=?,revision=revision+1 WHERE owner=?')
    .run(next.address, next.hint, seal(mail.keyFor(next.address), root), owner)
  db.prepare('DELETE FROM resident_devices WHERE owner=? AND id<>?').run(owner, token)
  db.prepare('DELETE FROM login_codes WHERE actor=? OR address=? OR address=?')
    .run(actor, resident.address, next.address)
  return { data: { localTag: mail.mac('local-drafts', next.address), account: accountView(db, owner, token) } }
}

function manage({ db, token, req, msg, actor, command }) {
  check(isDevice(token), '请先登录。', 401)
  const owner = ownerOf(requireIdentity(db, token, deviceSecret(req)))
  if (!msg) return { data: accountView(db, owner, token) }
  check(!receipt(db, actor, command), '该操作已处理，请刷新查看。', 409)
  if (msg.action === 'logout') {
    db.prepare('DELETE FROM resident_devices WHERE id=?').run(token)
    return { secret: '', data: { signedOut: true } }
  }
  if (msg.action === 'revoke') {
    check(typeof msg.device === 'string' && msg.device !== token, '不能移除当前设备。')
    db.prepare('DELETE FROM resident_devices WHERE id=? AND owner=?').run(msg.device, owner)
  } else if (msg.action === 'profile') {
    check(Number.isSafeInteger(msg.revision))
    const changed = db
      .prepare('UPDATE residents SET profile=?,revision=revision+1 WHERE owner=? AND revision=?')
      .run(checkedProfile(msg.profile), owner, msg.revision)
    check(changed.changes === 1, '另一台设备已更新资料，请刷新后再编辑。', 409)
  } else throw new RequestError('未知的账号操作。')
  record(db, actor, command)
  return { data: accountView(db, owner, token) }
}

export async function accountRequest({ db, transaction, mail, req, res, token, action: msg, distributed = false }) {
  const write = (fn) => transaction(db, true, fn)
  const op = msg?.action
  // Receipts never fingerprint OTPs, email addresses, or verification grants.
  const args = {
    db,
    write,
    distributed,
    mail,
    req,
    token,
    msg,
    actor: digest('account:' + token),
    command: msg ? commandKey(req, { action: op, purpose: msg.purpose ?? '' }) : null,
  }
  if (!msg && !isDevice(token))
    return {
      enabled: keyReady(db, mail),
      claimed: !!db.prepare('SELECT 1 FROM residents WHERE owner=?').get(ownerOf(token)),
    }
  const auth = ['send', 'verify', 'finish', 'changeEmail', 'close'].includes(op)
  if (auth) {
    check(keyReady(db, mail), unavailable, 503)
    check(
      !req.headers.origin || req.headers.origin.startsWith('https://') || local(req),
      '请使用 HTTPS 登录。',
      403,
    )
    if (op === 'close' || op === 'changeEmail') {
      const result = write(() => changeIdentity(args))
      if (result.secret !== undefined) res.setHeader('Set-Cookie', sessionCookie(req, result.secret))
      return result.data
    }
    if (op === 'send') return sendCode(args)
    if (op === 'verify') return verify(args)
  }
  const result = transaction(db, !!msg, () => (auth ? finish(args) : manage(args)))
  if (result.secret !== undefined) res.setHeader('Set-Cookie', sessionCookie(req, result.secret))
  return result.data
}
