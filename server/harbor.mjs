import {passport,setupPassports} from './passport.mjs'
import {passportFields} from '../shared/passport.mjs'
import { TRAIL_PLACES } from '../shared/places.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { check } from './request-error.mjs'
import { validId } from '../shared/commands.mjs'
import { cupShape, petGrid } from '../shared/cup-shape.mjs'

// Only the default room is the exchange. Local rooms expose one narrow, internal
// read of an explicitly selected, owned work. External files are previewed as untrusted input and never earn journey stamps.
export function setupHarbor(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS harbor_works(
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, room TEXT NOT NULL, source TEXT UNIQUE,
      port TEXT NOT NULL, current TEXT NOT NULL, remix INTEGER NOT NULL, work TEXT NOT NULL,
      parent TEXT, created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS harbor_owned ON harbor_works(owner,created);
    CREATE INDEX IF NOT EXISTS harbor_current ON harbor_works(hidden,current,created);
    CREATE INDEX IF NOT EXISTS harbor_recent ON harbor_works(hidden,created);
    CREATE TABLE IF NOT EXISTS harbor_legs(
      boat TEXT NOT NULL, room TEXT NOT NULL, person TEXT NOT NULL, local TEXT UNIQUE,
      port TEXT NOT NULL, landed INTEGER NOT NULL, sequel TEXT, PRIMARY KEY(boat,room,person)
    );
    CREATE INDEX IF NOT EXISTS harbor_leg_date ON harbor_legs(boat,landed);
    CREATE TABLE IF NOT EXISTS harbor_reports(boat TEXT, person TEXT, PRIMARY KEY(boat,person));
    CREATE TABLE IF NOT EXISTS harbor_quarantine(fingerprint TEXT PRIMARY KEY);
  `)
  setupPassports(db)
}
const digest = (value) => createHash('sha256').update(value).digest('hex')
const identity = (space, token) => digest(space + ':' + token)
const validRoom = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(s)
const portName = (s) => typeof s === 'string' && /^[\p{L}\p{N}· _-]{0,18}$/u.test(s)
const clean = (value) =>
  value
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const currents = ['craft', 'sound', 'relay', 'build']
const prepared = Symbol('trusted room read')
const num = (value, hi, lo = 0) => Number.isInteger(value) && value >= lo && value <= hi
const series = (a, n, hi) => Array.isArray(a) && a.length === n && a.every((v) => num(v, hi))
const sites = new Set(TRAIL_PLACES)

// Reconstruct every supported format, never spread an untrusted data object.
// No captions, source metadata, identities, microphone data, URLs or hidden layers.
function materials(kind, d) {
  if (!d || typeof d !== 'object') return null
  const out = { kind }
  if (series(d.notes, 16, 8)) out.notes = d.notes
  if (series(d.beat, 16, 3)) out.beat = d.beat
  if (series(d.harmony, 16, 8)) out.harmony = d.harmony
  if (num(d.bpm, 136, 64)) out.bpm = d.bpm
  switch (kind) {
    case 'melody':
      if (!out.notes) return null
      if (['record', 'stage', 'camp'].includes(d.tone)) out.tone = d.tone
      break
    case 'beads':
    case 'bookmark':
      if (!petGrid(d.grid)) return null
      out.grid = d.grid
      if (kind === 'bookmark') {
        if (num(d.book, 12)) out.book = d.book
        if (num(d.page, 32, 1)) out.page = d.page
        if (d.lang === 'en' || d.lang === 'zh') out.lang = d.lang
      }
      break
    case 'monster':
      if (
        !Array.isArray(d.pixels) ||
        d.pixels.length !== 24 ||
        !d.pixels.every((row) => typeof row === 'string' && /^[0-6]{12}$/.test(row))
      )
        return null
      out.pixels = d.pixels
      break
    case 'clay':
      if (
        !Array.isArray(d.radii) ||
        d.radii.length !== 24 ||
        !d.radii.every((v) => Number.isFinite(v) && v >= 0.45 && v <= 1.42) ||
        typeof d.colorHex !== 'string' ||
        !/^#[a-f0-9]{6}$/i.test(d.colorHex)
      )
        return null
      out.radii = d.radii
      out.colorHex = d.colorHex
      out.stickers = (Array.isArray(d.stickers) ? d.stickers : [])
        .slice(0, 16)
        .filter(
          (s) =>
            ['eyes', 'smile', 'flower', 'star', 'blush', 'crown'].includes(s?.kind) &&
            [s.x, s.y].every((v) => Number.isFinite(v) && Math.abs(v) <= 1),
        )
        .map(({ kind, x, y }, i) => ({ id: 's' + i, kind, x, y }))
      break
    case 'photo':
      for (const [key, max] of Object.entries({ scene: 7, x: 1670, y: 941, zoom: 4, filter: 2, stamp: 3 })) {
        if (!num(d[key], max)) return null
        out[key] = d[key]
      }
      out.left = d.left === true
      if (petGrid(d.motif)) out.motif = d.motif
      break
    case 'latte':
    case 'bento':
    case 'mat':
      if (!series(d.cells, kind === 'latte' ? 81 : kind === 'bento' ? 6 : 12, kind === 'latte' ? 3 : 10))
        return null
      out.cells = d.cells
      if (kind === 'latte' && num(d.base, 2)) out.base = d.base
      break
    case 'desk':
      if (!series(d.items, 6, 6)) return null
      out.items = d.items
      if (cupShape(d.cup)) out.cup = cupShape(d.cup)
      if (series(d.cells, 81, 3)) out.cells = d.cells
      break
    case 'blend':
      for (const [key, max] of Object.entries({ base: 2, fruit: 2, syrup: 5, time: 5 })) {
        if (!num(d[key], max)) return null
        out[key] = d[key]
      }
      break
    case 'bottle':
      if (num(d.seal, 6)) out.seal = d.seal
      if (petGrid(d.motif)) out.motif = d.motif
      break
    case 'idea':
    case 'plan':
      break
    default:
      return null
  }
  return out
}

// Internal DO RPC. Select only fields used in the public preview and verification.
// The destination's own bearer-derived room digest is computed by the caller.
export function harborSource(db, space, owner, id, shareText = false) {
  if (!validRoom(space) || !validId(id) || !/^[0-9a-f]{64}$/.test(owner)) return null
  const row = db
    .prepare('SELECT src,dest,title,text,kind,data,parentId FROM trails WHERE space=? AND owner=? AND id=?')
    .get(space, owner, id)
  if (!row) {
    const cup = db
      .prepare('SELECT shape,name FROM cups WHERE space=? AND owner=? AND id=? AND active=1')
      .get(space, owner, id)
    const shape = cup && cupShape(JSON.parse(cup.shape))
    if (!shape || !clean(cup.name)) return null
    // A public cup travels as a desk stamp. It grants no ownership or café privileges.
    return {
      work: {
        from: 'clay',
        to: 'office',
        title: clean(cup.name),
        text: '',
        kind: 'desk',
        data: { kind: 'desk', items: [0, 0, 0, 0, 0, 3], cup: shape },
      },
    }
  }
  if (!sites.has(row.src) || !sites.has(row.dest) || !clean(row.title)) return null
  const source = JSON.parse(row.data)
  const data = materials(row.kind, source)
  if (!data) return null
  const text = shareText && ['bottle', 'idea', 'plan'].includes(row.kind) ? clean(row.text) : ''
  return {
    work: { from: row.src, to: row.dest, title: clean(row.title), text, kind: row.kind, data },
    imported: validId(source.harborId) ? source.harborId : null,
    parent: row.parentId,
  }
}

const fields = {
  browse: 'space current focus before',
  ship: 'space id port current remix shareText',
  pickup: 'space id',
  export: 'id',
  preview: 'packet',
  land: 'space id local port',
  withdraw: 'id',
  report: 'id',
  ...passportFields,
}

// Do cross-object I/O before entering the authoritative, synchronous exchange
// transaction. Credentials never cross the DO boundary or enter durable storage.
export async function prepareHarbor(db, token, action, readHarborWork) {
  if (action === null) return null
  const key = action?.action
  check(typeof key === 'string' && Object.hasOwn(fields, key))
  const allowed = fields[key].split(' ').filter(Boolean)
  check(Object.keys(action).every((k) => k === 'action' || allowed.includes(k)))
  if (allowed.includes('space')) check(validRoom(action.space))
  if (allowed.includes('id')) check(validId(action.id))
  if (allowed.includes('port')) check(portName(action.port), '请填写不超过 18 个字的港口别名。')
  if (key === 'ship')
    check(
      currents.includes(action.current) &&
        typeof action.remix === 'boolean' &&
        typeof action.shareText === 'boolean',
    )
  if (key === 'issue' || key === 'backup') return { ...action, [prepared]: { token } }
  if (key !== 'ship' && key !== 'land') return action
  const { space } = action
  const local = key === 'ship' ? action.id : action.local
  check(validId(local))
  // Receipts can only refer to a previously published public copy.
  let shareText = action.shareText
  if (key === 'land') {
    const boat = db
      .prepare('SELECT work FROM harbor_works WHERE id=? AND hidden=0 AND remix=1 AND owner<>? AND room<>?')
      .get(action.id, identity('town', token), digest('room:' + space))
    check(boat, '作品已离港。', 404)
    shareText = !!JSON.parse(boat.work).text
  }
  const owner = identity(space, token)
  const source = readHarborWork
    ? await readHarborWork(space, owner, local, shareText)
    : harborSource(db, space, owner, local, shareText)
  check(source, '只可选用自己的公开作品。', 404)
  return { ...action, [prepared]: { ...source, owner: identity('town', token) } }
}

export function harborBrowse(db) {
  return db
    .prepare('SELECT id,work FROM harbor_works WHERE hidden=0 ORDER BY created DESC,rowid DESC LIMIT 24')
    .all()
    .map(({ id, work }) => ({ id, title: JSON.parse(work).title }))
}

export function harbor(db, me, msg) {
  const now = Date.now()
  const room = msg?.space && digest('room:' + msg.space)
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const day = (timestamp) => Math.floor(timestamp / 86400000) * 86400000
  const card = (row) => {
    const journey = all(
      `SELECT l.port,l.landed,s.id AS sequel FROM harbor_legs l
      LEFT JOIN harbor_works s ON l.sequel=s.id AND s.hidden=0
      WHERE l.boat=? ORDER BY l.landed DESC LIMIT 24`,
      row.id,
    )
    const local =
      room &&
      get('SELECT local FROM harbor_legs WHERE boat=? AND person=? AND room=?', row.id, me, room)?.local
    return {
      ...JSON.parse(row.work),
      id: row.id,
      current: row.current,
      port: row.port,
      remix: !!row.remix,
      created: day(row.created),
      hidden: !!row.hidden,
      journey: journey.map((leg) => ({ ...leg, landed: day(leg.landed) })),
      local,
      parent: row.parent && get('SELECT id FROM harbor_works WHERE id=? AND hidden=0', row.parent)?.id,
      ...(row.owner === me ? { source: row.source, mine: true } : {}),
      sameRoom: room === row.room,
    }
  }
  if (!msg)
    return {
      mine: all('SELECT * FROM harbor_works WHERE owner=? ORDER BY created DESC', me).map(card),
      passportUntil:
        get('SELECT expires FROM harbor_passports WHERE owner=? AND expires>?', me, now)?.expires ?? null,
    }
  if (Object.hasOwn(passportFields,msg.action)) return passport(db,me,msg,msg[prepared]?.token,now)
  const { id } = msg
  if (msg.action === 'export') {
    const boat=get('SELECT work FROM harbor_works WHERE id=? AND owner=? AND remix=1 AND hidden=0',id,me)
    check(boat,'只能导出自己允许接力的漂流作品。',403)
    return {protocol:'poptown/1',work:JSON.parse(boat.work)}
  }
  if (msg.action === 'preview') {
    const work=msg.packet?.work
    check(msg.packet?.protocol==='poptown/1' && work && sites.has(work.from) && sites.has(work.to))
    check(typeof work.title==='string' && clean(work.title) && [...work.title].length<=36 &&
       typeof work.text==='string' && [...work.text].length<=260 && typeof work.kind==='string')
    const data=materials(work.kind,work.data)
    check(data,'无法识别作品材料。')
    return {draft:{from:work.from,to:work.to,kind:work.kind,data,title:clean(work.title),
      text:['bottle','plan','idea'].includes(work.kind)?clean(work.text):''}}
  }
  if (msg.action === 'browse') {
    check(msg.current === 'all' || currents.includes(msg.current))
    const before = msg.before ?? Number.MAX_SAFE_INTEGER
    check(Number.isSafeInteger(before) && before > 0)
    if (msg.focus !== undefined) check(validId(msg.focus))
    const rows = all(
      `SELECT rowid AS seq,* FROM harbor_works w WHERE hidden=0 AND rowid<?
      AND NOT EXISTS(SELECT 1 FROM harbor_reports WHERE boat=w.id AND person=?)
      AND ((? IS NOT NULL AND id=?) OR (? IS NULL AND owner<>? AND room<>? AND (?='all' OR current=?)))
      ORDER BY rowid DESC LIMIT 17`,
      before,
      me,
      msg.focus ?? null,
      msg.focus ?? null,
      msg.focus ?? null,
      me,
      room,
      msg.current,
      msg.current,
    )
    return { items: rows.slice(0, 16).map(card), before: rows.length > 16 ? rows[15].seq : null }
  }
  if (msg.action === 'ship') {
    const src = msg[prepared]
    check(src?.owner === me && !src.imported, '请先给作品添上一笔，再送它出海。')
    check(!get('SELECT 1 FROM harbor_quarantine WHERE fingerprint=?', digest(id)), '该作品已暂停展示。', 403)
    check(!get('SELECT 1 FROM harbor_works WHERE source=?', id), '作品已经出海。', 409)
    check(
      get('SELECT count(*) AS n FROM harbor_works WHERE owner=?', me).n < 24,
      '最多可同时寄出 24 件作品。',
      409,
    )
    const leg =
      src.parent &&
      get(
        `SELECT boat FROM harbor_legs l JOIN harbor_works w ON w.id=l.boat
      WHERE l.local=? AND l.room=? AND w.hidden=0`,
        src.parent,
        room,
      )
    const boat = randomUUID()
    const work = { ...src.work, text: msg.shareText ? src.work.text : '' }
    run(
      'INSERT INTO harbor_works(id,owner,room,source,port,current,remix,work,parent,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
      boat,
      me,
      room,
      id,
      msg.port.trim(),
      msg.current,
      +msg.remix,
      JSON.stringify(work),
      leg?.boat ?? null,
      now,
    )
    if (leg) run('UPDATE harbor_legs SET sequel=? WHERE local=?', boat, src.parent)
    return { id: boat }
  }
  if (msg.action === 'withdraw') {
    check(run('DELETE FROM harbor_works WHERE id=? AND owner=?', id, me).changes, '找不到作品。', 404)
    run('DELETE FROM harbor_legs WHERE boat=?', id)
    run('DELETE FROM harbor_reports WHERE boat=?', id)
    return { withdrawn: true }
  }
  const row = get(
    `SELECT * FROM harbor_works WHERE id=? AND hidden=0 AND owner<>?
    AND NOT EXISTS(SELECT 1 FROM harbor_reports WHERE boat=? AND person=?)`,
    id,
    me,
    id,
    me,
  )
  check(row, '作品已离港。', 404)
  if (msg.action === 'report') {
    run('INSERT OR IGNORE INTO harbor_reports VALUES(?,?)', id, me)
    if (get('SELECT count(*) AS n FROM harbor_reports WHERE boat=?', id).n >= 2) {
      run('UPDATE harbor_works SET hidden=1 WHERE id=?', id)
      run('INSERT OR IGNORE INTO harbor_quarantine(fingerprint) VALUES(?)', digest(row.source))
    }
    return { reported: true }
  }
  check(row.remix && row.room !== room, '这件作品暂不开放接力。', 403)
  const work = JSON.parse(row.work)
  if (msg.action === 'pickup') {
    const draft = { action: 'post', ...work, author: '⚓ ' + row.port, data: { ...work.data, harborId: id } }
    return { draft }
  }
  check(msg.action === 'land')
  const src = msg[prepared]
  check(
    src?.owner === me && src.imported === id && JSON.stringify(src.work) === row.work,
    '请先将原作带回小镇。',
    409,
  )
  run(
    `INSERT INTO harbor_legs(boat,room,person,local,port,landed) VALUES(?,?,?,?,?,?)
     ON CONFLICT(boat,room,person) DO UPDATE SET local=excluded.local`,
    id,
    room,
    me,
    msg.local,
    msg.port.trim(),
    now,
  )
  return { local: msg.local }
}
