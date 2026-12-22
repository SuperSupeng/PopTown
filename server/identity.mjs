import { createHash, randomBytes } from 'node:crypto'
import { RequestError } from './request-error.mjs'
import { open, seal } from './passport.mjs'

export const digest = (input) => createHash('sha256').update(input).digest('hex')
export const roomOwner = (space, root) => digest(space + ':' + root)
export const ownerOf = (root) => roomOwner('town', root)
export const isDevice = (token) => token.startsWith('ptd_')
const lifetime = 30 * 86400
export const local = (req) =>
  !req.socket?.encrypted && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host)
const cookieName = (req) => (local(req) ? 'pt_session_local' : '__Host-pt_session')
export function deviceSecret(req) {
  const prefix = cookieName(req) + '='
  const entries = (req.headers.cookie || '')
    .split(';')
    .map((v) => v.trim())
    .filter((v) => v.startsWith(prefix))
  const secret = entries.length === 1 ? entries[0].slice(prefix.length) : ''
  return /^[0-9a-f]{32}$/.test(secret) ? secret : ''
}
export function sessionCookie(req, secret) {
  return (
    cookieName(req) +
    '=' +
    secret +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    (secret ? lifetime : 0) +
    (local(req) ? '' : '; Secure')
  )
}

export function setupIdentity(db) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS residents(owner TEXT PRIMARY KEY, address TEXT NOT NULL UNIQUE,' +
      ' hint TEXT NOT NULL, wrapped TEXT NOT NULL, profile TEXT NOT NULL, revision INTEGER NOT NULL);' +
      'CREATE TABLE IF NOT EXISTS resident_devices(id TEXT PRIMARY KEY, owner TEXT NOT NULL, wrapped TEXT NOT NULL,' +
      ' label TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL);' +
      'CREATE INDEX IF NOT EXISTS devices_owner ON resident_devices(owner,created);' +
      'CREATE INDEX IF NOT EXISTS devices_expires ON resident_devices(expires);',
  )
}

// Only the town registry opens a device envelope. A named room receives
// its own owner digest and cannot use it to sign in to any other room.
export function resolveIdentity(db, token, secret) {
  if (!isDevice(token)) {
    if (db.prepare('SELECT 1 FROM residents WHERE owner=?').get(ownerOf(token))) return null
    return token
  }
  if (!secret) return null
  const device = db
    .prepare('SELECT owner,wrapped FROM resident_devices WHERE id=? AND expires>?')
    .get(token, Date.now())
  if (!device) return null
  try {
    const { token: root } = open(Buffer.from(secret, 'hex'), device.wrapped)
    return ownerOf(root) === device.owner ? root : null
  } catch {
    return null
  }
}
export class ExpiredIdentity extends RequestError {
  constructor() {
    super('身份已更新，请重新登录。', 401)
  }
}
export function requireIdentity(db, token, secret) {
  const root = resolveIdentity(db, token, secret)
  if (!root) throw new ExpiredIdentity()
  return root
}

export function createDevice(db, root, agent) {
  const id = 'ptd_' + randomBytes(16).toString('hex')
  const owner = ownerOf(root)
  const now = Date.now()
  const key = randomBytes(16)
  // Store only coarse device information, never a UA string or IP history.
  const label = /iPhone|iPad|Android|Windows|Macintosh|Linux/.exec(agent || '')?.[0] || 'Web'
  db.prepare('DELETE FROM resident_devices WHERE expires<=?').run(now)
  db.prepare(
    'DELETE FROM resident_devices WHERE id IN (SELECT id FROM resident_devices WHERE owner=? ORDER BY created DESC LIMIT -1 OFFSET 9)',
  ).run(owner)
  db.prepare('INSERT INTO resident_devices(id,owner,wrapped,label,created,expires) VALUES(?,?,?,?,?,?)').run(
    id,
    owner,
    seal(key, root),
    label,
    now,
    now + lifetime * 1000,
  )
  return { id, secret: key.toString('hex') }
}

export function accountView(db, owner, id) {
  const { hint, profile, revision } = db
    .prepare('SELECT hint,profile,revision FROM residents WHERE owner=?')
    .get(owner)
  const devices = db
    .prepare(
      'SELECT id,label,created,expires FROM resident_devices WHERE owner=? AND expires>? ORDER BY created DESC',
    )
    .all(owner, Date.now())
  return {
    hint,
    rooms: db.prepare('SELECT space FROM resident_rooms WHERE owner=? ORDER BY space').all(owner).map(r => r.space),
    profile: JSON.parse(profile),
    revision,
    devices: devices.map((d) => ({ ...d, current: d.id === id })),
  }
}
