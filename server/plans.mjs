// Store scheduled invitations independently of transient WebSocket connections.
// The client only ever receives connection IDs, never these private keys.
import { createHash } from 'node:crypto'

export const keepAfterStart = 10 * 60_000

export function visitorKey(space, token, socketId) {
  if (typeof token !== 'string' || !/^[a-f0-9-]{36}$/i.test(token)) return socketId
  return createHash('sha256')
    .update('rsvp:' + space + ':' + token)
    .digest('hex')
}

export function planStore(connect) {
  if (!connect) return
  let initialized
  function database() {
    const db = connect()
    if (db !== initialized) {
      db.exec(`CREATE TABLE IF NOT EXISTS bay_plans (
        space TEXT NOT NULL, owner TEXT NOT NULL, id TEXT NOT NULL,
        name TEXT NOT NULL, dest TEXT NOT NULL, at INTEGER NOT NULL, going TEXT NOT NULL,
        PRIMARY KEY(space,owner)
      );
      CREATE INDEX IF NOT EXISTS plans_by_time ON bay_plans(at)`)
      initialized = db
    }
    return db
  }
  function prune() {
    database()
      .prepare('DELETE FROM bay_plans WHERE at <= ?')
      .run(Date.now() - keepAfterStart)
  }
  return {
    prune,
    load(space) {
      prune()
      return database()
        .prepare(
          'SELECT id,owner,name,dest,at,going FROM bay_plans WHERE space=? ORDER BY rowid DESC LIMIT 32',
        )
        .all(space)
        .map((row) => ({ ...row, going: JSON.parse(row.going) }))
    },
    save(space, item, remove = false) {
      if (item.owner.length !== 64) return
      const db = database()
      if (remove) db.prepare('DELETE FROM bay_plans WHERE space=? AND owner=?').run(space, item.owner)
      else
        db.prepare('INSERT OR REPLACE INTO bay_plans VALUES (?,?,?,?,?,?,?)').run(
          space,
          item.owner,
          item.id,
          item.name,
          item.dest,
          item.at,
          JSON.stringify(item.going.filter((k) => k.length === 64)),
        )
    },
  }
}

export function visiblePlans(invites, key, id, online) {
  // Offline guests still count towards the total without exposing a persistent identifier.
  return invites.map(({ owner, going, ...item }) => {
    const display = (who) => (who === key ? id : (online.get(who) ?? ''))
    return { ...item, owner: display(owner), going: going.map(display) }
  })
}
