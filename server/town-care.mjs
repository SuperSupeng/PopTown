import { randomUUID } from 'node:crypto'
import { check } from './request-error.mjs'
import { discoverable } from './discovery-policy.mjs'
import { commandKey, receipt, record } from './commands.mjs'

const day = 86400000
export function setupCare(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY, space TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL,
    reporter TEXT NOT NULL, subject TEXT NOT NULL, reason TEXT NOT NULL, note TEXT NOT NULL,
    state TEXT NOT NULL, appeal TEXT, created INTEGER NOT NULL, changed INTEGER NOT NULL,
    moderator TEXT, revision INTEGER NOT NULL, UNIQUE(space,reporter,kind,item));
    CREATE INDEX IF NOT EXISTS review_queue ON reviews(space,state,changed);
    CREATE INDEX IF NOT EXISTS review_target ON reviews(subject,state,changed);
    CREATE INDEX IF NOT EXISTS review_sender ON reviews(reporter,created);
    CREATE TABLE IF NOT EXISTS study (
      person TEXT PRIMARY KEY, space TEXT NOT NULL, started INTEGER NOT NULL, coder INTEGER,
      made INTEGER, shared INTEGER, interacted INTEGER, received INTEGER, returned INTEGER, shop INTEGER);
    CREATE INDEX IF NOT EXISTS study_expiry ON study(started);
    CREATE INDEX IF NOT EXISTS study_room ON study(space,started);`)
}

const pause = 7 * day
export function checkPublishing(db, me, action) {
  if (
    !action ||
    [
      'block',
      'decline',
      'leave',
      'remove',
      'withdraw',
      'revoke',
      'dismiss',
      'cancel',
      'report',
      'passport',
      'read',
      'cancelGift',
      'forgetBackup',
    ].includes(action.action)
  )
    return
  check(
    !db
      .prepare(
        "SELECT 1 FROM reviews WHERE subject=? AND state IN ('paused','appealed','upheld') AND changed>? LIMIT 1",
      )
      .get(me, Date.now() - pause),
    '本房间暂时限制发布。请在镇民护照中查看或申诉。',
    403,
  )
}

// Scope to the same public listings and block rules as the town, never a private message.
function listings(db, space, me) {
  return db
    .prepare(
      `SELECT id,kind,label,owner FROM (
    SELECT id, 'trail' kind, title label, owner, createdAt at FROM trails WHERE space=? AND ${discoverable}
    UNION ALL SELECT id,'cup',name,owner,createdAt FROM cups WHERE space=? AND active=1
    UNION ALL SELECT id,'shop',json_extract(rule,'$.title'),owner,created FROM places WHERE space=? AND archived=0
  ) q WHERE owner<>? AND NOT EXISTS(SELECT 1 FROM blocks WHERE
     (a=? AND b=q.owner) OR (b=? AND a=q.owner))
    ORDER BY at DESC, id LIMIT 80`,
    )
    .all(space, space, space, me, me, me)
}
function text(value, max = 240) {
  check(
    typeof value === 'string' &&
      value.trim().length > 0 &&
      value.length <= max &&
      !/[\u0000-\u001f]/.test(value),
    '请填写简短说明。',
  )
  return value.trim()
}

function reviewView(db, me, space, operator, now) {
  const items = listings(db, space, me).map(({ kind, id, label }) => ({ kind, id, label }))
  const mine = db
    .prepare(
      `SELECT id, kind, item, reason, state, changed, revision, subject=? AS affected
    FROM reviews WHERE space=? AND (reporter=? OR subject=? AND state IN ('paused','appealed','upheld','restored'))
    ORDER BY changed DESC LIMIT 40`,
    )
    .all(me, space, me, me)
    .map((r) => ({ ...r, until: r.changed + pause }))
  const study = db.prepare('SELECT started FROM study WHERE person=? AND started>?').get(me, now - 30 * day)
  const result = {
    items,
    mine,
    operator,
    study: !!study,
    studyUntil: study ? study.started + 30 * day : null,
  }
  if (operator) {
    result.queue = db
      .prepare(
        `SELECT id, kind, item, reason, note, state, appeal, created, changed, revision,
      CASE kind WHEN 'trail' THEN (SELECT title FROM trails WHERE id=reviews.item AND owner=reviews.subject)
        WHEN 'shop' THEN (SELECT json_extract(rule,'$.title') FROM places WHERE id=reviews.item AND owner=reviews.subject)
        ELSE (SELECT name FROM cups WHERE id=reviews.item AND owner=reviews.subject) END AS label
      FROM reviews WHERE space=? AND state IN ('pending','appealed','paused')
      ORDER BY CASE state WHEN 'appealed' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, created LIMIT 60`,
      )
      .all(space)
    result.totals = db
      .prepare(
        `SELECT count(*) participants, count(made) creators,
      count(CASE WHEN made-started BETWEEN 0 AND 60000 THEN 1 END) quick,
      count(CASE WHEN shared>=made THEN 1 END) shares, count(interacted) interactions,
      count(received) recipients, count(returned) returns, count(shop) shops,
      count(CASE WHEN coder=0 THEN shop END) nonCoders FROM study WHERE space=? AND started>?`,
      )
      .get(space, now - 30 * day)
  }
  return result
}

export function careRequest({ db, req, msg, me, space, operator }) {
  const now = Date.now()
  const op = msg?.action
  db.prepare('DELETE FROM study WHERE started<=?').run(now - 30 * day)
  if (!msg || op === 'status') return reviewView(db, me, space, operator, now)
  const command = commandKey(req, msg)
  if (receipt(db, me, command)) return { ok: true }
  db.prepare("DELETE FROM reviews WHERE state IN ('dismissed','restored') AND changed<?").run(now - 90 * day)
  if (op === 'participate') {
    check(typeof msg.coder === 'boolean')
    db.prepare('INSERT OR IGNORE INTO study(person,space,started,coder) VALUES(?,?,?,?)').run(
      me,
      space,
      now,
      Number(msg.coder),
    )
  } else if (op === 'optOut') {
    db.prepare('DELETE FROM study WHERE person=?').run(me)
  } else if (op === 'shared') {
    db.prepare('UPDATE study SET shared=? WHERE person=? AND made IS NOT NULL AND shared IS NULL').run(
      now,
      me,
    )
  } else if (op === 'report') {
    const item = listings(db, space, me).find((v) => v.id === msg.item && v.kind === msg.kind)
    check(item, '这件作品已不在公开列表。', 404)
    check(['spam', 'abuse', 'privacy', 'other'].includes(msg.reason))
    check(
      db.prepare('SELECT count(*) n FROM reviews WHERE reporter=? AND created>?').get(me, now - day).n < 8,
      '今天的举报已达上限。',
      429,
    )
    db.prepare(`INSERT OR IGNORE INTO reviews VALUES(?,?,?,?,?,?,?,?,'pending',NULL,?,?,NULL,1)`).run(
      randomUUID(),
      space,
      item.kind,
      item.id,
      me,
      item.owner,
      msg.reason,
      text(msg.note),
      now,
      now,
    )
  } else if (op === 'appeal') {
    check(typeof msg.id === 'string' && Number.isSafeInteger(msg.revision))
    // Appealing never extends the suspension.
    check(
      db
        .prepare(
          `UPDATE reviews SET state='appealed', appeal=?,revision=revision+1
      WHERE id=? AND space=? AND subject=? AND state='paused' AND revision=? AND changed>?`,
        )
        .run(text(msg.note), msg.id, space, me, msg.revision, now - pause).changes === 1,
      '该处理已更新。',
      409,
    )
  } else if (op === 'decide') {
    check(operator, '没有管理权限。', 403)
    check(typeof msg.id === 'string' && Number.isSafeInteger(msg.revision))
    const item = db.prepare('SELECT * FROM reviews WHERE id=? AND space=?').get(msg.id, space)
    check(item && item.subject !== me && item.reporter !== me, '不能处理自己的举报或作品。', 403)
    const allowed = {
      pending: ['dismissed', 'paused'],
      paused: ['restored'],
      appealed: ['restored', 'upheld'],
    }
    check(
      allowed[item.state]?.includes(msg.result) && item.revision === msg.revision,
      '处理已更新，请刷新。',
      409,
    )
    const changed = item.state === 'pending' ? now : item.changed
    db.prepare('UPDATE reviews SET state=?, changed=?, moderator=?, revision=revision+1 WHERE id=?').run(
      msg.result,
      changed,
      me,
      msg.id,
    )
    if (msg.result === 'paused') {
      db.prepare('DELETE FROM living_passes WHERE owner=?').run(item.subject)
      if (item.kind === 'cup') {
        db.prepare('UPDATE cups SET active=0 WHERE id=? AND owner=?').run(item.item, item.subject)
        db.prepare('DELETE FROM wall_cups WHERE cupId=?').run(item.item)
      }
      if (item.kind === 'shop')
        db.prepare('UPDATE places SET archived=1 WHERE id=? AND owner=?').run(item.item, item.subject)
      if (item.kind === 'trail')
        db.prepare("UPDATE trails SET space='!review' WHERE id=? AND owner=?").run(item.item, item.subject)
    }
    if (
      msg.result === 'restored' &&
      item.kind === 'trail' &&
      !db
        .prepare("SELECT 1 FROM reviews WHERE item=? AND state IN ('paused','appealed','upheld')")
        .get(item.item)
    )
      db.prepare("UPDATE trails SET space=? WHERE id=? AND owner=? AND space='!review'").run(
        space,
        item.item,
        item.subject,
      )
  } else check(false)
  record(db, me, command)
  return { ok: true }
}

// Record a participant only once for each milestone. Only committed room actions
// count. No free text, email, IP, request bodies or message identifiers are stored.
export function measure(db, me, path, msg) {
  if (!msg) return
  const now = Date.now(),
    op = msg.action
  db.prepare('DELETE FROM study WHERE started<=?').run(now - 30 * day)
  if (
    (path === '/cup-api' && op === 'create') ||
    (path === '/trail-api' && op === 'post') ||
    (path === '/world-api' && op === 'put')
  )
    db.prepare('UPDATE study SET made=? WHERE person=? AND made IS NULL').run(now, me)
  if (path === '/world-api' && op === 'open')
    db.prepare('UPDATE study SET shop=? WHERE person=? AND shop IS NULL').run(now, me)
  let target
  if (path === '/cup-api' && op === 'order')
    target = db.prepare('SELECT owner FROM cups WHERE id=?').get(msg.cupId)
  if (path === '/trail-api' && op === 'post' && msg.parentId)
    target = db.prepare('SELECT owner FROM trails WHERE id=?').get(msg.parentId)
  if (path === '/world-api' && op === 'put' && typeof msg.parent === 'string')
    target = db
      .prepare(
        'SELECT owner FROM artifacts WHERE id=? AND place=? AND id IN (SELECT parent FROM artifacts WHERE owner=?)',
      )
      .get(msg.parent, msg.id, me)
  if (target && target.owner !== me) {
    db.prepare('UPDATE study SET interacted=? WHERE person=? AND interacted IS NULL').run(now, me)
    if (path === '/world-api')
      db.prepare('UPDATE study SET received=? WHERE person=? AND received IS NULL').run(now, target.owner)
  }
  if (path === '/world-api' && op === 'read')
    db.prepare(
      'UPDATE study SET returned=? WHERE person=? AND received IS NOT NULL AND returned IS NULL AND received<?',
    ).run(now, me, now - 60000)
}
