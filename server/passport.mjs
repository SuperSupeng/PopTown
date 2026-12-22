import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { parsePassportCode, profileAvatars, profileMoods } from '../shared/passport.mjs'
import { check } from './request-error.mjs'

const digest = (value) => createHash('sha256').update(value).digest('hex')
const ownerOf = (token) => digest('town:' + token)
const supportedProfile = new Set(['name', 'avatar', 'headline', 'mood'])
const plain = (v, max) => typeof v === 'string' && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v)
export function validProfile(profile) {
  return (
    profile &&
    typeof profile === 'object' &&
    !Array.isArray(profile) &&
    Object.keys(profile).every((k) => supportedProfile.has(k)) &&
    plain(profile.name, 28) &&
    profile.name.trim() &&
    plain(profile.headline, 80) &&
    profileAvatars.includes(profile.avatar) &&
    profileMoods.includes(profile.mood)
  )
}
export function setupPassports(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS harbor_passports(
      owner TEXT PRIMARY KEY, lookup TEXT UNIQUE, encrypted TEXT, expires INTEGER
    );
    CREATE INDEX IF NOT EXISTS harbor_expiry ON harbor_passports(expires);
    CREATE TABLE IF NOT EXISTS harbor_recovery(
      owner TEXT PRIMARY KEY, lookup TEXT UNIQUE, encrypted TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS passport_delivery(
      owner TEXT PRIMARY KEY, receiver TEXT NOT NULL, lookup TEXT UNIQUE, encrypted TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS delivery_expiry ON passport_delivery(expires);
  `)
}

// The same Node AES-GCM envelope works on both hosts. Only the code contains
// the key. Legacy, profile-free transfers contain the unadorned traveler token.
export function seal(key, token, profile) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-128-gcm', key, iv)
  const payload = profile ? JSON.stringify({ token, profile }) : token
  const body = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
export function open(key, encrypted) {
  const packet = Buffer.from(encrypted, 'base64')
  const cipher = createDecipheriv('aes-128-gcm', key, packet.subarray(0, 12))
  cipher.setAuthTag(packet.subarray(12, 28))
  const raw = Buffer.concat([cipher.update(packet.subarray(28)), cipher.final()]).toString('utf8')
  if (!raw.startsWith('{')) return { token: raw }
  const { token, profile } = JSON.parse(raw)
  check(validProfile(profile))
  return { token, profile }
}

// Called only inside the Harbor's write transaction. Replacing one purpose
// does not invalidate the other. A successful recovery closes old handoffs.
export function passport(db, me, msg, token, now) {
  const { action, profile } = msg
  if (action === 'passport')
    return {
      hasRecovery: !!db.prepare('SELECT 1 FROM harbor_recovery WHERE owner=?').get(me),
      passportUntil:
        db.prepare('SELECT expires FROM harbor_passports WHERE owner=? AND expires>?').get(me, now)
          ?.expires ?? null,
      now,
    }
  db.prepare('DELETE FROM harbor_passports WHERE expires<=?').run(now)
  db.prepare('DELETE FROM passport_delivery WHERE expires<=?').run(now)
  if (['received', 'forgetBackup', 'backup'].includes(action))
    db.prepare('DELETE FROM passport_delivery WHERE owner=?').run(me)
  if (action === 'received') return { received: true }
  const cancel = (owner) => db.prepare('DELETE FROM harbor_passports WHERE owner=?').run(owner)
  const remove = (owner) => db.prepare('DELETE FROM harbor_recovery WHERE owner=?').run(owner)
  if (action === 'forgetBackup') {
    remove(me)
    return { hasRecovery: false }
  }
  if (action === 'revoke') {
    cancel(me)
    return { passportUntil: null }
  }
  if (action === 'issue' || action === 'backup') {
    check(token && ownerOf(token) === me)
    check(profile === undefined || validProfile(profile), '请检查昵称、签名与角色。')
    const key = randomBytes(16)
    const encrypted = seal(key, token, profile)
    const code = key.toString('hex').toUpperCase().match(/.{4}/g).join('-')
    if (action === 'backup') {
      db.prepare('INSERT OR REPLACE INTO harbor_recovery(owner,lookup,encrypted) VALUES(?,?,?)').run(
        me,
        digest(key),
        encrypted,
      )
      return { code: 'PT-R-' + code }
    }
    const expires = now + 300000
    db.prepare('INSERT OR REPLACE INTO harbor_passports(owner,lookup,encrypted,expires) VALUES(?,?,?,?)').run(
      me,
      digest(key),
      encrypted,
      expires,
    )
    return { code, expires }
  }
  const parsed = parsePassportCode(msg.code)
  const failure = '凭证无效、已失效或已使用。'
  check(parsed && parsed.action === action, failure)
  const key = Buffer.from(parsed.hex, 'hex')
  const recovery = action === 'recover'
  const row = recovery
    ? db.prepare('SELECT owner,encrypted FROM harbor_recovery WHERE lookup=?').get(digest(key))
    : db
        .prepare('SELECT owner,encrypted FROM harbor_passports WHERE lookup=? AND expires>?')
        .get(digest(key), now)
  check(row && row.owner !== me, failure, 404)
  const result = open(key, row.encrypted)
  check(ownerOf(result.token) === row.owner, failure)
  if (recovery) {
    remove(row.owner)
    // Preserve only the original encrypted envelope. Re-delivery requires
    // the same receiver, code AND transaction receipt, never just the code.
    db.prepare(
      'INSERT OR REPLACE INTO passport_delivery(owner,receiver,lookup,encrypted,expires) VALUES(?,?,?,?,?)',
    ).run(row.owner, me, digest(key), row.encrypted, now + 120000)
  }
  cancel(row.owner)
  return result
}

// Only roomCommand can reach this path, after actor, key and body matching.
export function redeliverRecovery(db, receiver, code) {
  const parsed = parsePassportCode(code)
  check(parsed?.action === 'recover')
  const key = Buffer.from(parsed.hex, 'hex')
  const row = db
    .prepare('SELECT owner,encrypted FROM passport_delivery WHERE lookup=? AND receiver=? AND expires>?')
    .get(digest(key), receiver, Date.now())
  check(row, '恢复码已经使用。', 409)
  const result = open(key, row.encrypted)
  check(ownerOf(result.token) === row.owner)
  return result
}
