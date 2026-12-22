import { canonicalJSON } from '../shared/commands.mjs'
import { createHash } from 'node:crypto'
import { check, RequestError } from './request-error.mjs'

const retention = 24 * 60 * 60 * 1000
const digest = (s) => createHash('sha256').update(s).digest('hex')

// Apply the same input bounds to the Node and Worker JSON adapters. Object
// keys can subsequently be copied into client-side state, so reject meta keys.
export function validateInput(data) {
  check(data && typeof data === 'object' && !Array.isArray(data))
  let remaining = 8192
  function visit(value, depth) {
    check(--remaining >= 0 && depth <= 32, '数据结构过于复杂。')
    if (typeof value === 'number') check(Number.isFinite(value))
    if (!value || typeof value !== 'object') return
    for (const key of Object.keys(value)) {
      check(!['__proto__', 'constructor', 'prototype'].includes(key), '字段名无效。')
      visit(value[key], depth + 1)
    }
  }
  visit(data, 0)
  return data
}

// Keys are scoped to the authenticated actor. The fingerprint binds the full
// command, including its endpoint. Reordered object fields are equivalent.
export function commandKey(req, body) {
  const raw = req.headers['idempotency-key']
  if (raw === undefined) return null
  check(typeof raw === 'string' && /^[a-zA-Z0-9_.:-]{1,128}$/.test(raw), '无效的请求编号。')
  return { key: digest(raw), fingerprint: digest(JSON.stringify([req.url, canonicalJSON(body)])) }
}

export function setupCommands(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS command_receipts (
    actor TEXT NOT NULL, command TEXT NOT NULL, fingerprint TEXT NOT NULL,
    reference TEXT, expires INTEGER NOT NULL, PRIMARY KEY(actor,command)
  );
  CREATE INDEX IF NOT EXISTS command_expiry ON command_receipts(expires);`)
}

// Store at most an opaque result ID. Never keep the original response, a
// bearer token, pass, pairing code, chat message, or an old visibility decision.
export function receipt(db, actor, command, now = Date.now()) {
  if (!command) return null
  const row = db
    .prepare('SELECT fingerprint,reference FROM command_receipts WHERE actor=? AND command=? AND expires>?')
    .get(actor, command.key, now)
  if (row) check(row.fingerprint === command.fingerprint, '该请求编号已用于其他操作。', 409)
  return row
}

export function record(db, actor, command, reference, now = Date.now()) {
  if (!command) return
  db.prepare(
    'DELETE FROM command_receipts WHERE rowid IN (SELECT rowid FROM command_receipts WHERE expires<=? ORDER BY expires LIMIT 32)',
  ).run(now)
  db.prepare('DELETE FROM command_receipts WHERE actor=? AND command=? AND expires<=?').run(
    actor,
    command.key,
    now,
  )
  db.prepare(
    'INSERT INTO command_receipts(actor,command,fingerprint,reference,expires) VALUES(?,?,?,?,?)',
  ).run(actor, command.key, command.fingerprint, reference ?? null, now + retention)
}

// Ephemeral Main Street commands live only as long as the visitor session.
// Execute and remember synchronously, after the request body has been read.
export function sessionCommands() {
  const visitors = new Map()
  return {
    forget(id) {
      visitors.delete(id)
    },
    run(id, command, execute, replay) {
      if (!command) return execute()
      const seen = visitors.get(id) ?? new Map()
      const old = seen.get(command.key)
      if (old) {
        if (old.fingerprint !== command.fingerprint) throw new RequestError('Request key already used', 409)
        return replay(old.reference)
      }
      const result = execute()
      if (seen.size >= 256) seen.delete(seen.keys().next().value)
      const ref = result.art ?? result.piece ?? result.note ?? result.wish ?? result.chat ?? result.emote
      seen.set(command.key, { fingerprint: command.fingerprint, reference: ref?.id })
      visitors.set(id, seen)
      return result
    },
  }
}
