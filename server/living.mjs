import { validDecor } from '../shared/decor.mjs'
import { discoverable, exclusions } from './discovery-policy.mjs'
import { randomUUID } from 'node:crypto'
import { meet, setupMeet } from './cup-meet.mjs'
import { check } from './cup-store.mjs'
import { validateRule, text } from './place-rule.mjs'
import { themes, hoursAt, day } from '../shared/blueprint.mjs'
import { managePass, passState } from './visiting.mjs'

export function setupLiving(db) {
  setupMeet(db)
  db.exec(`
  CREATE TABLE IF NOT EXISTS places (
    id TEXT PRIMARY KEY, space TEXT, owner TEXT, rule TEXT, game TEXT, created INTEGER, archived INTEGER DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS placeOwner ON places(space,owner);
  CREATE INDEX IF NOT EXISTS byBlocked ON blocks(b,a);
  CREATE INDEX IF NOT EXISTS placeStreet ON places(space,archived,created);
  CREATE TABLE IF NOT EXISTS artifacts (
    id TEXT PRIMARY KEY, place TEXT REFERENCES places(id), owner TEXT, caption TEXT, cells TEXT, piece TEXT REFERENCES trails(id) ON DELETE CASCADE,
    parent TEXT REFERENCES artifacts(id) ON DELETE SET NULL, created INTEGER, batch TEXT, alias TEXT, vote TEXT
  );
  CREATE INDEX IF NOT EXISTS onTable ON artifacts(place,batch,created);
  CREATE INDEX IF NOT EXISTS byResident ON artifacts(owner,place);
  CREATE INDEX IF NOT EXISTS byBatch ON artifacts(batch);
  CREATE INDEX IF NOT EXISTS byParent ON artifacts(parent);
  CREATE INDEX IF NOT EXISTS byPiece ON artifacts(piece);
  CREATE TABLE IF NOT EXISTS touches (
    item TEXT REFERENCES artifacts(id) ON DELETE CASCADE, visitor TEXT, kind TEXT, slot INTEGER, at INTEGER,
    PRIMARY KEY(item,visitor,kind,slot)
  );
  CREATE INDEX IF NOT EXISTS savedArtifacts ON touches(visitor,kind);
  CREATE TABLE IF NOT EXISTS houses (
    id TEXT PRIMARY KEY, space TEXT, owner TEXT, title TEXT, theme TEXT, visible INTEGER, pins TEXT, updated INTEGER, UNIQUE(space,owner)
  );
  CREATE INDEX IF NOT EXISTS streetHomes ON houses(space,visible,updated);
  CREATE TABLE IF NOT EXISTS living_passes (
    owner TEXT PRIMARY KEY, space TEXT, digest TEXT UNIQUE, expires INTEGER, draft TEXT, picked TEXT REFERENCES places(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS scout_links (
    owner TEXT PRIMARY KEY REFERENCES living_passes ON DELETE CASCADE, source TEXT
  );
  CREATE TABLE IF NOT EXISTS follows (
    owner TEXT, place TEXT REFERENCES places(id), PRIMARY KEY(owner,place)
  );
  CREATE TABLE IF NOT EXISTS sparks(
    item TEXT PRIMARY KEY REFERENCES artifacts ON DELETE CASCADE, profile TEXT REFERENCES meet_profiles ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS remembrances (
    owner TEXT, item TEXT REFERENCES artifacts(id) ON DELETE CASCADE, seen INTEGER, PRIMARY KEY(owner,item)
  );
  CREATE TABLE IF NOT EXISTS place_decor (
    place TEXT PRIMARY KEY REFERENCES places(id) ON DELETE CASCADE, revision INTEGER NOT NULL, decor TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rulings (
    place TEXT REFERENCES places(id), voter TEXT, PRIMARY KEY(place,voter)
  );
  `)
}
const sealed = (game) => game === 'swap' || game === 'guess'
const muted = 'a.owner NOT IN muted AND p.owner NOT IN muted'
const itemQuery =
  exclusions +
  ` SELECT a.*,p.game,p.rule,t.title AS pieceTitle,
 (SELECT COUNT(*) FROM touches WHERE item=a.id AND kind='water') AS watered,
 (SELECT COUNT(*) FROM touches WHERE item=a.id AND kind='save') AS saved
 FROM artifacts a JOIN places p ON p.id=a.place LEFT JOIN trails t ON a.piece=t.id WHERE p.space=? AND ` +
  muted
export function living(db, space, me, msg, selected = '', now = Date.now(), focus = '') {
  const get = (s, ...v) => db.prepare(s).get(...v)
  const all = (s, ...v) => db.prepare(s).all(...v)
  const run = (s, ...v) => db.prepare(s).run(...v)
  const exists = (v, message = '已经不在这里了。') => {
    check(v, message, 404)
    return v
  }
  const find = (id) => get('SELECT * FROM places WHERE space=? AND id=?', space, id)
  const blocked = new Set(
    all('SELECT b AS person FROM blocks WHERE a=? UNION SELECT a FROM blocks WHERE b=?', me, me).map(
      (b) => b.person,
    ),
  )
  const notBlocked = (who) => !blocked.has(who)
  const items = (s, ...v) => all(itemQuery + s, me, me, space, ...v)
  const self = get('SELECT id,mode FROM meet_profiles WHERE space=? AND person=?', space, me)
  const slot = Math.floor((now + 28800000) / day)
  const itemView = (a) => ({
    id: a.id,
    place: a.place,
    mine: a.owner === me,
    text: a.pieceTitle ?? a.caption,
    created: a.created,
    cells: JSON.parse(a.cells),
    parent: a.parent,
    piece: a.piece,
    medium: JSON.parse(a.rule).medium,
    stage:
      a.game === 'garden'
        ? Math.min(3, Math.floor(Math.max(0, now - a.created) / (8 * 3600000)) + a.watered)
        : undefined,
    watered: a.watered,
    saved: a.saved,
  })
  const publicItem = (id) => items(" AND a.id=? AND p.game NOT IN ('guess','swap')", id)[0]
  const pairRows = (batch) => all('SELECT * FROM artifacts WHERE batch=? ORDER BY id', batch)
  let issued
  if (msg) {
    const op = msg.action
    if (op === 'open') {
      const rule = validateRule(msg.rule)
      check(
        get('SELECT count(*) n FROM places WHERE space=? AND owner=? AND archived=0', space, me).n < 12,
        '已有 12 家店在营业，请先收摊。',
        409,
      )
      check(
        get('SELECT count(*) n FROM places WHERE space=? AND owner=?', space, me).n < 120,
        '小镇存档已经满了。',
        409,
      )
      selected = randomUUID()
      run(
        'INSERT INTO places(id,space,owner,rule,game,created) VALUES(?,?,?,?,?,?)',
        selected,
        space,
        me,
        JSON.stringify(rule),
        rule.game,
        now,
      )
    } else if (op === 'screen') {
      const id = text(msg.cup, 64)
      check(
        typeof msg.on === 'boolean' &&
          get('SELECT 1 FROM cups WHERE id=? AND owner=? AND active=1 AND space=?', id, me, space),
        '仅可投放自己上架的杯子。',
        403,
      )
      if (msg.on) run('INSERT OR REPLACE INTO wall_cups VALUES(?,?)', id, now)
      else run('DELETE FROM wall_cups WHERE cupId=?', id)
    } else if (op === 'home') {
      check(
        Array.isArray(msg.pins) &&
          msg.pins.length <= 6 &&
          themes.includes(msg.theme) &&
          typeof msg.visible === 'boolean',
      )
      const pins = [...new Set(msg.pins.map((id) => text(id, 64)))]
      for (const id of pins) exists(publicItem(id), '请重新选择仍在展出的作品。')
      run(
        `INSERT INTO houses VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(space,owner) DO UPDATE SET title=excluded.title, theme=excluded.theme,visible=excluded.visible,pins=excluded.pins,updated=excluded.updated`,
        randomUUID(),
        space,
        me,
        text(msg.title, 24),
        msg.theme,
        +msg.visible,
        JSON.stringify(pins),
        now,
      )
    } else if (['issue', 'revoke', 'dismiss'].includes(op)) {
      issued = managePass(db, space, me, op, now)
    } else {
      selected = text(msg.id, 64)
      const p = exists(find(selected))
      check(notBlocked(p.owner), '无法访问该场所。', 403)
      const rule = JSON.parse(p.rule)
      const owner = p.owner === me
      const requireOpen = () => check(!p.archived && hoursAt(rule, now).open, '店铺尚未营业，稍后来吧。', 409)
      const tableItem = () =>
        exists(get('SELECT * FROM artifacts WHERE place=? AND id=?', selected, text(msg.item, 64)))
      switch (op) {
        case 'archive': {
          check(owner && typeof msg.archived === 'boolean', '仅店主可以管理。', 403)
          if (!msg.archived && p.archived)
            check(
              get('SELECT count(*) n FROM places WHERE space=? AND owner=? AND archived=0', space, me).n < 12,
              '请先收摊。',
              409,
            )
          run('UPDATE places SET archived=? WHERE id=?', +msg.archived, selected)
          break
        }
        case 'decorate': {
          check(owner, '只有店主可以布置。', 403)
          check(!p.archived, '请先重新挂招牌。', 409)
          check(validDecor(msg.decor), '请检查配色和家具位置。', 400)
          const current = get('SELECT revision FROM place_decor WHERE place=?', selected)?.revision ?? 0
          check(msg.revision === current, '布置已在别处更新，请重新打开店铺后再试。', 409)
          run(
            `INSERT INTO place_decor(place,revision,decor) VALUES(?,?,?)
             ON CONFLICT(place) DO UPDATE SET revision=excluded.revision,decor=excluded.decor`,
            selected,
            current + 1,
            JSON.stringify(msg.decor),
          )
          break
        }
        case 'schedule': {
          check(owner, '仅店主可以调整营业时间。', 403)
          const next = validateRule({ ...rule, cycle: msg.cycle, at: msg.at, hours: msg.hours })
          run('UPDATE places SET rule=? WHERE id=?', JSON.stringify(next), selected)
          run('DELETE FROM rulings WHERE place=?', selected)
          break
        }
        case 'follow':
        case 'again': {
          check(typeof msg.on === 'boolean' && (op !== 'again' || !owner))
          const [table, key] = op === 'follow' ? ['follows', 'owner'] : ['rulings', 'voter']
          if (msg.on)
            run(
              'INSERT OR IGNORE INTO ' + table + ' VALUES(?,?)',
              ...(op === 'follow' ? [me, selected] : [selected, me]),
            )
          else run('DELETE FROM ' + table + ' WHERE place=? AND ' + key + '=?', selected, me)
          break
        }
        case 'put': {
          requireOpen()
          const game = rule.game
          const account = get('SELECT COUNT(*) n FROM artifacts WHERE place=? AND owner=?', selected, me)
          check(account.n < 40, '这里已经留下 40 件作品了，请先收回旧作。', 409)
          const piece = rule.medium === 'piece' ? text(msg.piece, 64) : null
          if (piece)
            exists(
              get(
                `SELECT 1 FROM trails WHERE id=? AND owner=? AND space=? AND ${discoverable}`,
                piece,
                me,
                space,
              ),
              '只能展示自己已公开的作品。',
            )
          const caption = piece ? '' : text(msg.text, game === 'garden' ? 24 : 160)
          const parent = game === 'relay' && msg.parent ? text(msg.parent, 64) : null
          if (parent) exists(publicItem(parent)?.place === selected, '原作已经撤下。')
          const cells = ['tune', 'pixel'].includes(rule.medium) ? msg.cells : null
          if (cells !== null || ['tune', 'pixel'].includes(rule.medium)) {
            check(
              Array.isArray(cells) &&
                cells.length === (rule.medium === 'tune' ? 16 : 64) &&
                cells.every((x) => Number.isInteger(x) && x >= 0 && x <= (rule.medium === 'tune' ? 8 : 6)) &&
                cells.some(Boolean),
              '请先亲手添加图案或音符。',
            )
          }
          let alias = null
          let waiting = []
          if (sealed(game)) {
            const needed = game === 'guess' ? 3 : 2
            if (game === 'guess') alias = text(msg.alias, 16)
            check(
              !get('SELECT 1 FROM artifacts WHERE place=? AND owner=? AND batch IS NULL', selected, me),
              '已经在等待下一位。',
              409,
            )
            if (game === 'guess')
              check(
                !get(
                  'SELECT 1 FROM artifacts WHERE place=? AND owner=? AND batch IS NOT NULL AND (SELECT count(vote) FROM artifacts others WHERE others.batch=artifacts.batch)<3',
                  selected,
                  me,
                ),
                '请等上一局揭晓。',
                409,
              )
            const queue = items(' AND a.place=? AND a.batch IS NULL ORDER BY a.rowid LIMIT 48', selected)
            for (const row of queue) {
              if (game === 'guess' && (row.alias === alias || waiting.some((r) => r.alias === row.alias)))
                continue
              if (
                waiting.some((r) =>
                  get(
                    'SELECT 1 FROM blocks WHERE (a=? AND b=?) OR (a=? AND b=?)',
                    row.owner,
                    r.owner,
                    r.owner,
                    row.owner,
                  ),
                )
              )
                continue
              waiting.push(row)
              if (waiting.length === needed - 1) break
            }
            if (game === 'guess' && queue.length && waiting.length < 2)
              check(!queue.some((row) => row.alias === alias), '这个化名已被占用，请换一个。', 409)
            if (waiting.length !== needed - 1) waiting = []
          }
          const batch = waiting.length ? randomUUID() : null
          for (const row of waiting) run('UPDATE artifacts SET batch=? WHERE id=?', batch, row.id)
          run(
            'INSERT INTO artifacts VALUES(?,?,?,?,?,?,?,?,?,?,?)',
            randomUUID(),
            selected,
            me,
            caption,
            JSON.stringify(cells),
            piece,
            parent,
            now,
            batch,
            alias,
            null,
          )
          break
        }
        case 'vote': {
          const batch = text(msg.round, 64)
          const group = pairRows(batch)
          check(
            p.game === 'guess' &&
              group.length === 3 &&
              group.every((r) => r.place === selected && notBlocked(r.owner)) &&
              group.some((r) => r.owner === me && !r.vote),
            '本轮不可投票。',
            403,
          )
          check(
            Array.isArray(msg.choices) &&
              msg.choices.length === 3 &&
              new Set(msg.choices).size === 3 &&
              msg.choices.every((n) => group.some((r) => r.alias === n)),
            '每个化名只能选一次。',
          )
          run('UPDATE artifacts SET vote=? WHERE owner=? AND batch=?', JSON.stringify(msg.choices), me, batch)
          break
        }
        case 'remove': {
          const a = tableItem()
          check(a.owner === me || (owner && !sealed(p.game)), '只能收回自己的作品。', 403)
          if (a.batch) {
            // Retire a sealed table as a unit. Never reassign already-read notes to new readers.
            run('DELETE FROM artifacts WHERE place=? AND batch=?', selected, a.batch)
          } else run('DELETE FROM artifacts WHERE id=?', a.id)
          break
        }
        case 'spark':
        case 'nod': {
          const a = tableItem()
          check(!sealed(p.game) && self && notBlocked(a.owner), '请先在布告栏开启匹配。', 403)
          if (op === 'spark') {
            check(a.owner === me && typeof msg.on === 'boolean', '仅作者可以设置。', 403)
            if (msg.on) {
              requireOpen()
              run('INSERT OR IGNORE INTO sparks VALUES(?,?)', a.id, self.id)
            } else run('DELETE FROM sparks WHERE item=?', a.id)
          } else {
            requireOpen()
            const invited = get(
              'SELECT profile FROM sparks JOIN meet_profiles m ON profile=m.id WHERE item=? AND m.person=? AND m.mode=? AND m.space=?',
              a.id,
              a.owner,
              self.mode,
              space,
            )
            check(a.owner !== me && invited, '作者没有开启这次匹配。', 403)
            meet(db, space, me, { action: 'nod', self: self.id, id: invited.profile })
          }
          break
        }
        case 'save':
        case 'water':
        case 'read': {
          const a = tableItem()
          check(!sealed(p.game) && a.owner !== me && notBlocked(a.owner), '无法操作。', 403)
          if (op === 'read') {
            check(
              a.parent && get('SELECT 1 FROM artifacts WHERE id=? AND owner=?', a.parent, me),
              '没有这张回执。',
              403,
            )
            run('INSERT OR IGNORE INTO remembrances VALUES(?,?,?)', me, a.id, now)
          } else {
            requireOpen()
            if (op === 'water') check(p.game === 'garden')
            check(
              run(
                'INSERT OR IGNORE INTO touches VALUES(?,?,?,?,?)',
                a.id,
                me,
                op,
                op === 'water' ? slot : 0,
                now,
              ).changes,
              '已经做过啦。',
              409,
            )
          }
          break
        }
        default:
          check(false, '未知的小镇操作。')
      }
    }
  }
  const placeQuery = `SELECT p.*,d.revision,d.decor,
 (SELECT count(*) FROM artifacts WHERE place=p.id) count,
 (SELECT count(*) FROM rulings WHERE place=p.id) requests,
 EXISTS(SELECT 1 FROM rulings WHERE place=p.id AND voter=?) requested,
 EXISTS(SELECT 1 FROM follows WHERE place=p.id AND owner=?) following
 FROM places p LEFT JOIN place_decor d ON d.place=p.id WHERE p.space=?`
  const placeView = (p) => {
    const rule = JSON.parse(p.rule)
    return {
      id: p.id,
      mine: p.owner === me,
      ...(p.decor ? { decor: JSON.parse(p.decor), revision: p.revision } : {}),
      rule,
      created: p.created,
      archived: !!p.archived,
      count: p.count,
      requests: p.requests,
      requested: !!p.requested,
      following: !!p.following,
      ...hoursAt(rule, now),
      open: !p.archived && hoursAt(rule, now).open,
    }
  }
  const places = all(placeQuery + ' ORDER BY p.archived,p.rowid DESC LIMIT 100', me, me, space)
  const extra = all(
    placeQuery +
      ` AND p.id IN (SELECT id FROM places WHERE owner=? AND space=? UNION SELECT place FROM follows WHERE owner=? UNION SELECT ?)
 ORDER BY p.id=? DESC,p.rowid DESC LIMIT 250`,
    me,
    me,
    space,
    me,
    space,
    me,
    selected,
    selected,
  )
  const rows = Array.from(new Map([...places, ...extra].map((p) => [p.id, p])).values()).filter((p) =>
    notBlocked(p.owner),
  )
  let detail
  const target = rows.find((p) => p.id === selected)
  if (target) {
    const entries = items(
      ' AND a.place=? ' + (sealed(target.game) ? 'AND a.owner=? ' : '') + 'ORDER BY a.rowid DESC LIMIT 120',
      selected,
      ...(sealed(target.game) ? [me] : []),
    )
    detail = { ...placeView(target), items: [] }
    if (target.owner === me && !sealed(target.game)) {
      detail.impact = {
        ...get(
          `SELECT count(DISTINCT CASE WHEN a.owner<>? THEN a.owner END) AS visitors,
     count(DISTINCT CASE WHEN a.owner<>parent.owner THEN parent.id END) AS continued,
     count(DISTINCT CASE WHEN r.seen IS NOT NULL THEN parent.id END) AS returned
     FROM artifacts a LEFT JOIN artifacts parent ON parent.id=a.parent
     LEFT JOIN remembrances r ON r.item=a.id AND r.owner=parent.owner WHERE a.place=?`,
          me,
          selected,
        ),
      }
    }
    if (target.game === 'guess') {
      const mine = entries[0]
      if (mine) {
        detail.ticket = mine.id
        if (mine.batch) {
          const group = pairRows(mine.batch)
          if (group.every((a) => notBlocked(a.owner))) {
            const voted = group.filter((a) => a.vote).length
            const round = {
              id: mine.batch,
              clues: group.map((a) => a.caption),
              names: group.map((a) => a.alias).sort(),
              voted,
              choices: mine.vote ? JSON.parse(mine.vote) : null,
            }
            if (voted === 3) round.answers = group.map((a) => a.alias)
            detail.round = round
          }
        } else detail.waiting = true
      }
    } else if (target.game === 'swap') {
      detail.waiting = entries.some((a) => !a.batch)
      const pairs = items(
        ' AND a.owner<>? AND a.place=? AND a.batch IN (SELECT batch FROM artifacts WHERE place=? AND owner=?)',
        me,
        selected,
        selected,
        me,
      )
      const exchanged = new Map(pairs.map((a) => [a.batch, a]))
      for (const a of entries) {
        detail.items.push(itemView(a))
        if (exchanged.has(a.batch)) detail.items.push(itemView(exchanged.get(a.batch)))
      }
    } else {
      detail.matching = !!self
      const sparks = new Map(
        all(
          `SELECT s.item,m.id,rel.status,rel.invitedBy
       FROM artifacts a JOIN sparks s ON a.id=s.item JOIN meet_profiles m ON s.profile=m.id
       LEFT JOIN introductions rel ON rel.a=MIN(?,m.id) AND rel.b=MAX(?,m.id)
       WHERE a.place=? AND m.space=? AND (? IS NULL OR m.mode=?)`,
          self?.id ?? null,
          self?.id ?? null,
          selected,
          space,
          self?.mode ?? null,
          self?.mode ?? null,
        ).map((s) => [
          s.item,
          s.status === 'closed'
            ? undefined
            : !self
              ? 'join'
              : s.id === self.id
                ? 'on'
                : s.status === 'linked'
                  ? 'linked'
                  : s.invitedBy === self.id
                    ? 'sent'
                    : s.invitedBy
                      ? 'received'
                      : 'new',
        ]),
      )
      const ownTouches = all(
        'SELECT t.item,t.kind FROM touches t JOIN artifacts a ON t.item=a.id WHERE a.place=? AND t.visitor=? AND (t.slot=0 OR t.slot=?)',
        selected,
        me,
        slot,
      )
      const done = new Set(ownTouches.map((t) => t.item + t.kind))
      const mine = items(' AND a.place=? AND a.owner=? ORDER BY a.rowid DESC', selected, me)
      const highlighted =
        focus && focus.length <= 64
          ? items(
              ' AND a.place=? AND (a.id=? OR a.id=(SELECT parent FROM artifacts WHERE id=? AND place=?))',
              selected,
              focus,
              focus,
              selected,
            )
          : []
      detail.items = [
        ...new Map(
          [...entries, ...mine, ...highlighted].map((a) => [
            a.id,
            {
              ...itemView(a),
              spark: sparks.get(a.id),
              didWater: done.has(a.id + 'water'),
              didSave: done.has(a.id + 'save'),
            },
          ]),
        ).values(),
      ]
    }
  }
  const ownHouse = get('SELECT * FROM houses WHERE space=? AND owner=?', space, me)
  const neighbors = all(
    exclusions +
      ' SELECT * FROM houses WHERE space=? AND visible=1 AND owner NOT IN muted ORDER BY updated DESC LIMIT 15',
    me,
    me,
    space,
  )
  const ids = new Set([...neighbors, ownHouse].filter(Boolean).flatMap((h) => JSON.parse(h.pins)))
  const works = ids.size
    ? items(
        " AND p.game NOT IN ('guess','swap') AND a.id IN (SELECT value FROM json_each(?))",
        JSON.stringify([...ids]),
      )
    : []
  const shelf = new Map(works.map((a) => [a.id, itemView(a)]))
  const house = (row) => ({
    id: row.id,
    title: row.title,
    theme: row.theme,
    mine: row.owner === me,
    visible: !!row.visible,
    pins: JSON.parse(row.pins)
      .map((id) => shelf.get(id))
      .filter(Boolean),
  })
  const houses = neighbors.map(house)
  const inbox = all(
    exclusions +
      `
 SELECT a.id AS item, a.place, a.created AS at,'relay' AS type, r.seen
 FROM artifacts a JOIN artifacts parent ON parent.id=a.parent JOIN places p ON p.id=a.place LEFT JOIN remembrances r ON r.item=a.id AND r.owner=?
 WHERE p.space=? AND parent.owner=? AND a.owner<>? AND a.owner NOT IN muted AND p.owner NOT IN muted
 UNION ALL SELECT a.id,a.place,t.at,t.kind,NULL FROM touches t JOIN artifacts a ON t.item=a.id JOIN places p ON p.id=a.place
 WHERE p.space=? AND a.owner=? AND t.visitor NOT IN muted AND p.owner NOT IN muted
 UNION ALL SELECT a.id,a.place,max(other.created),p.game,NULL FROM artifacts a JOIN artifacts other ON a.batch=other.batch JOIN places p ON p.id=a.place
 WHERE p.space=? AND a.owner=? AND other.owner<>? AND p.owner NOT IN muted
 GROUP BY a.id HAVING MAX(other.rowid)>a.rowid AND SUM(other.owner IN muted)=0
 ORDER BY at DESC LIMIT 40`,
    me,
    me,
    me,
    space,
    me,
    me,
    space,
    me,
    space,
    me,
    me,
  )
  const collection = items(
    ` AND p.game NOT IN ('swap','guess') AND a.id IN
 (SELECT id FROM artifacts WHERE owner=? UNION SELECT item FROM touches WHERE visitor=? AND kind='save') ORDER BY a.rowid DESC LIMIT 60`,
    me,
    me,
  ).map(itemView)
  const screened = all(
    'SELECT id FROM cups JOIN wall_cups ON cupId=id WHERE owner=? AND space=? AND active=1',
    me,
    space,
  ).map((c) => c.id)
  return {
    now,
    screened,
    places: rows.map(placeView),
    detail,
    home: ownHouse && house(ownHouse),
    houses,
    inbox,
    collection,
    pass: passState(db, me, now),
    issued,
  }
}
