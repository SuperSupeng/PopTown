import { ownerOf, roomOwner } from './identity.mjs'
import { check } from './request-error.mjs'

// Explicit projections only. No other writer's words, device IDs, owner hashes,
// delivery tokens, gift codes, login records or credentials belong in an export.
const sections = {
  cups: 'SELECT id,shape,name,alias,bio,story,mode,active,createdAt FROM cups WHERE owner=? ORDER BY rowid',
  orders: 'SELECT drink,saved,createdAt FROM orders WHERE guest=? ORDER BY rowid',
  letters: 'SELECT kind,body,status,createdAt FROM exchanges WHERE guest=? ORDER BY createdAt,id',
  messages: 'SELECT body,createdAt FROM messages WHERE sender=? ORDER BY rowid',
  works: 'SELECT id,src,dest,title,text,kind,author,data,createdAt FROM trails WHERE owner=? ORDER BY rowid',
  shops:
    'SELECT p.id,p.rule,p.game,p.created,p.archived,d.decor,d.revision FROM places p LEFT JOIN place_decor d ON d.place=p.id WHERE p.owner=? ORDER BY p.rowid',
  creations: 'SELECT caption,cells,created,alias,vote FROM artifacts WHERE owner=? ORDER BY rowid',
  home: 'SELECT title,theme,visible,updated FROM houses WHERE owner=?',
  interests: 'SELECT mode,alias,interests,hours,pace FROM meet_profiles WHERE person=?',
  chats:
    'SELECT body,site,createdAt FROM meet_chat WHERE sender IN (SELECT id FROM meet_profiles WHERE person=?) ORDER BY rowid',
  drift: 'SELECT room,work,created,hidden FROM harbor_works WHERE owner=? ORDER BY rowid',
}
export function exportRoom(db, owner, cursor = {}) {
  const names = Object.keys(sections)
  const { section = 0, offset = 0 } = cursor || {}
  check(
    Number.isSafeInteger(section) &&
      section >= 0 &&
      section < names.length &&
      Number.isSafeInteger(offset) &&
      offset >= 0 &&
      offset < 10000000,
  )
  const data = {}
  for (let n = section; n < names.length; n++) {
    const name = names[n],
      start = n === section ? offset : 0
    const rows = db.prepare(sections[name] + ' LIMIT 26 OFFSET ?').all(owner, start)
    data[name] = rows.slice(0, 25)
    if (rows.length > 25) return { data, next: { section: n, offset: start + 25 } }
  }
  return { data, next: null }
}

// Closing a sign-in identity is distinct from erasing a shared conversation.
// Withdraw public listings, private authorizations and drafts stored by the server.
export function retireRoom(db, me) {
  for (const sql of [
    'DELETE FROM study WHERE person=?',
    'DELETE FROM living_passes WHERE owner=?',
    'DELETE FROM scout_trips WHERE person=?',
    'DELETE FROM carried WHERE person=?',
    'DELETE FROM houses WHERE owner=?',
    'DELETE FROM wall_cups WHERE cupId IN (SELECT id FROM cups WHERE owner=?)',
    "UPDATE cups SET active=0, mode=0,alias='',bio='',story='' WHERE owner=?",
    "UPDATE gifts SET status='closed',code=NULL WHERE cupId IN (SELECT id FROM cups WHERE owner=?) AND status='pending'",
    'DELETE FROM place_decor WHERE place IN (SELECT id FROM places WHERE owner=?)',
    'UPDATE places SET archived=1 WHERE owner=?',
    'DELETE FROM artifacts WHERE owner=?',
    'DELETE FROM trails WHERE owner=?',
    'DELETE FROM meet_profiles WHERE person=?',
  ])
    db.prepare(sql).run(me)
}

export function setupDirectory(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS resident_rooms(owner TEXT, space TEXT, PRIMARY KEY(owner,space));
    CREATE TABLE IF NOT EXISTS retire_queue(person TEXT PRIMARY KEY, space TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS retired_visitors(person TEXT PRIMARY KEY);`)
}

// Record a room name, never its secret or its content. Includes pre-upgrade writes.
export function rememberRoom(db, root, space) {
  if (space === 'town') return
  const owner = ownerOf(root)
  if (db.prepare('SELECT 1 FROM resident_rooms WHERE owner=? AND space=?').get(owner, space)) return
  check(
    db.prepare('SELECT count(*) n FROM resident_rooms WHERE owner=?').get(owner).n < 256,
    '已达到房间记录上限。',
    409,
  )
  db.prepare('INSERT OR IGNORE INTO resident_rooms VALUES(?,?)').run(owner, space)
}

export function closeRooms(db, root, distributed) {
  const owner = ownerOf(root)
  const rooms = db.prepare('SELECT space FROM resident_rooms WHERE owner=?').all(owner)
  for (const { space } of rooms) {
    const me = roomOwner(space, root)
    if (distributed) db.prepare('INSERT OR IGNORE INTO retire_queue VALUES(?,?)').run(me, space)
    else retireRoom(db, me)
  }
  db.prepare('DELETE FROM resident_rooms WHERE owner=?').run(owner)
}
