import { discoverable } from './discovery-policy.mjs'
import { check } from './cup-store.mjs'

// Each choice grants one trip. No keywords, chat, drafts or activity logs are stored.
const routes = [
  ['pier', 'lighthouse', 'camp', 'gate', 'library'],
  ['clay', 'beads', 'coffee', 'photo', 'gacha'],
  ['vinyl', 'stage', 'camp', 'arcade', 'games'],
  ['library', 'zen', 'picnic', 'tea', 'yoga'],
]

export function setupScout(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS scout_trips (
    space TEXT NOT NULL, person TEXT NOT NULL, tone INTEGER NOT NULL,
    start INTEGER NOT NULL, until INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0,
    piece TEXT REFERENCES trails(id) ON DELETE SET NULL, PRIMARY KEY(space,person)
  );
  CREATE INDEX IF NOT EXISTS scout_piece ON scout_trips(piece);
  CREATE INDEX IF NOT EXISTS scout_works ON trails(space,src,createdAt);`)
}

const eligible = `space=? AND owner<>? AND ${discoverable}
    AND NOT EXISTS(SELECT 1 FROM blocks WHERE a=? AND b=trails.owner)
    AND NOT EXISTS(SELECT 1 FROM blocks WHERE b=? AND a=trails.owner)`

export function scout(db, space, me, action) {
  const now = Date.now()
  if (action) {
    if (action.action === 'cancel') {
      check(Object.keys(action).length === 1)
      db.prepare('DELETE FROM scout_trips WHERE space=? AND person=?').run(space, me)
      return { now, trip: null }
    }
    const { tone } = action
    check(
      action.action === 'start' &&
        Object.keys(action).length === 2 &&
        Number.isInteger(tone) &&
        tone >= 0 &&
        tone < routes.length,
      '请只选择一种分身性格。',
    )
    const inserted = db
      .prepare('INSERT OR IGNORE INTO scout_trips(space,person,tone,start,until) VALUES (?,?,?,?,?)')
      .run(space, me, tone, now, now + 60_000)
    check(inserted.changes, '还有上一趟托管，先收取或取消吧。', 409)
  }

  const row = db
    .prepare('SELECT tone,start,until,done,piece FROM scout_trips WHERE space=? AND person=?')
    .get(space, me)
  if (!row) return { now, trip: null }
  const { tone, start, until } = row
  const scope = [space, me, me, me]
  if (!row.done && now >= until) {
    // A first read after the deadline settles just this trip, even after a restart.
    // Prefer works created on the walk, then the latest still-public exhibit.
    const pick = db
      .prepare(
        `SELECT id FROM trails WHERE ${eligible}
      AND src IN (?,?,?,?,?) AND createdAt<=?
      ORDER BY createdAt DESC,rowid DESC LIMIT 1`,
      )
      .get(...scope, ...routes[tone], until)
    row.piece = pick?.id ?? null
    db.prepare('UPDATE scout_trips SET done=1,piece=? WHERE space=? AND person=?').run(row.piece, space, me)
    row.done = 1
  }
  // Recheck availability on every visit. Withdrawal or a block never causes
  // another search, even when this trip previously picked something.
  const story = row.piece
    ? (db
        .prepare(
          `SELECT id,src AS "from",dest AS "to",title,text,kind,author,createdAt
     FROM trails WHERE id=? AND ${eligible}`,
        )
        .get(row.piece, ...scope) ?? null)
    : null
  return { now, trip: { tone, start, until, done: !!row.done, story } }
}
