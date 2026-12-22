import { check, RequestError } from './cup-store.mjs'
import { randomUUID } from 'node:crypto'

export function setupMeet(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meet_profiles (
      id TEXT PRIMARY KEY, person TEXT UNIQUE, space TEXT, mode TEXT, alias TEXT,
      interests TEXT, hours TEXT, pace TEXT
    );
    CREATE INDEX IF NOT EXISTS meetMode ON meet_profiles(space,mode);
    CREATE TABLE IF NOT EXISTS introductions (
      a TEXT REFERENCES meet_profiles ON DELETE CASCADE, b TEXT REFERENCES meet_profiles ON DELETE CASCADE,
      invitedBy TEXT, status TEXT, PRIMARY KEY(a,b)
    );
    CREATE TABLE IF NOT EXISTS meet_chat (
      a TEXT,b TEXT, sender TEXT, body TEXT, site TEXT, createdAt INTEGER,
      FOREIGN KEY(a,b) REFERENCES introductions(a,b) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS meetMessages ON meet_chat(a,b);
  `)
}

const sites = ['coffee', 'office', 'clay', 'games', 'library', 'vinyl', 'camp', 'picnic']
function validText(s, limit) {
  check(typeof s === 'string' && s.trim() && [...s].length <= limit, '请确认填写的字数。')
  return s.trim().replace(/[\u0000-\u001f]/g, ' ')
}
function register(db, space, me, msg) {
  check(['friend', 'work', 'buddy'].includes(msg.mode))
  check(['early', 'day', 'late', 'flex'].includes(msg.hours))
  check(['quiet', 'chat', 'mix'].includes(msg.pace))
  const choices = msg.interests
  check(
    Array.isArray(choices) &&
      choices.length >= 1 &&
      choices.length <= 3 &&
      new Set(choices).size === choices.length &&
      choices.every((s) => sites.includes(s)),
    '请选 1–3 个地点。',
  )
  db.prepare('INSERT INTO meet_profiles VALUES (?,?,?,?,?,?,?,?)').run(
    randomUUID(),
    me,
    space,
    msg.mode,
    validText(msg.alias, 16),
    JSON.stringify(choices),
    msg.hours,
    msg.pace,
  )
}

export function meet(db, space, me, msg, block) {
  const profile = () => db.prepare('SELECT * FROM meet_profiles WHERE person=? AND space=?').get(me, space)
  let self = profile()
  if (msg?.action === 'join') {
    check(!self, '你已经有一张搭子卡。', 409)
    register(db, space, me, msg)
    self = profile()
  } else if (msg?.action === 'leave') {
    check(self && self.id === msg.id, '搭子卡已更新。', 409)
    db.prepare('DELETE FROM meet_profiles WHERE person=?').run(me)
    self = null
  }
  if (!self) {
    check(!msg || msg.action === 'leave', '请先开启匹配。', 403)
    return { profile: null, matches: [] }
  }
  const { id, mode, alias, pace, hours } = self
  const interests = JSON.parse(self.interests)
  const candidates = db
    .prepare(
      `SELECT * FROM meet_profiles p WHERE space=? AND mode=? AND person<>?
    AND NOT EXISTS (SELECT 1 FROM blocks WHERE (a=? AND b=p.person) OR (b=? AND a=p.person))`,
    )
    .all(space, mode, me, me, me)
  const pair = (other) => [id, other].sort()
  const status = db.prepare('SELECT invitedBy,status FROM introductions WHERE a=? AND b=?')
  if (msg && msg.action !== 'join') {
    const other = candidates.find((c) => c.id === msg.id)
    check(other && msg.self === id, '这张搭子卡已失效。', 404)
    const [a, b] = pair(other.id)
    const row = status.get(a, b)
    check(row?.status !== 'closed', '这张搭子卡已失效。', 404)
    switch (msg.action) {
      case 'nod':
        if (!row) db.prepare("INSERT INTO introductions VALUES (?,?,?,'pending')").run(a, b, id)
        else if (row.invitedBy !== id && row.status === 'pending')
          db.prepare("UPDATE introductions SET status='linked' WHERE a=? AND b=?").run(a, b)
        break
      case 'chat': {
        check(row?.status === 'linked', '请等双方都点头。', 403)
        const site = msg.site ?? null
        check(site === null || sites.includes(site))
        const body = site ? '' : validText(msg.body, 180)
        db.prepare('INSERT INTO meet_chat VALUES (?,?,?,?,?,?)').run(a, b, id, body, site, Date.now())
        break
      }
      case 'block':
      case 'close':
        if (msg.action === 'block') block(other.person)
        db.prepare("INSERT OR REPLACE INTO introductions VALUES (?,?,?,'closed')").run(a, b, id)
        break
      default:
        throw new RequestError('未知操作。')
    }
  }

  const matches = []
  const messages = db.prepare(`SELECT * FROM (SELECT rowid AS n,sender,body,site,createdAt FROM meet_chat
    WHERE a=? AND b=? ORDER BY rowid DESC LIMIT 80) ORDER BY n`)
  for (const c of candidates) {
    const [a, b] = pair(c.id)
    const row = status.get(a, b)
    if (row?.status === 'closed') continue
    const common = JSON.parse(c.interests).filter((site) => interests.includes(site))
    const overlap = c.hours === hours || c.hours === 'flex' || hours === 'flex'
    const compatible = c.pace === pace || c.pace === 'mix' || pace === 'mix'
    const linked = row?.status === 'linked'
    const state = linked ? 'linked' : !row ? 'new' : row.invitedBy === id ? 'sent' : 'received'
    const rank = common.length * 3 + Number(overlap) * 2 + Number(compatible)
    matches.push({
      id: c.id,
      common,
      overlap,
      compatible,
      hours: c.hours,
      pace: c.pace,
      state,
      rank,
      ...(linked
        ? {
            alias: c.alias,
            messages: messages
              .all(a, b)
              .map((m) => ({ mine: m.sender === id, body: m.body, site: m.site, createdAt: m.createdAt })),
          }
        : {}),
    })
  }
  const order = { linked: 0, received: 1, sent: 2, new: 3 }
  matches.sort((x, y) => order[x.state] - order[y.state] || y.rank - x.rank)
  const count = matches.filter((m) => m.state !== 'new').length
  return { profile: { id, mode, alias, pace, hours, interests }, matches: matches.slice(0, count + 6) }
}
