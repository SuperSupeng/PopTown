import { exclusions } from './discovery-policy.mjs'
import { sameHarborCopy, validId } from '../shared/commands.mjs'
import { TRAIL_PLACES } from '../shared/places.mjs'
import { randomUUID, randomBytes } from 'node:crypto'
import { cupShape } from '../shared/cup-shape.mjs'

import { check, RequestError } from './request-error.mjs'
export { check, RequestError }

function text(value, max, optional = false) {
  if (optional && value == null) return ''
  check(
    typeof value === 'string' && (optional || value.trim()) && [...value].length <= max,
    '请检查文字长度和必填项。',
  )
  return value.trim().replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ')
}

function found(value) {
  check(value, '找不到这条记录。', 404)
  return value
}

export function setupStore(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cups (
      id TEXT PRIMARY KEY, space TEXT NOT NULL, owner TEXT NOT NULL, shape TEXT NOT NULL,
      name TEXT, alias TEXT, bio TEXT, story TEXT, mode INTEGER, active INTEGER, createdAt INTEGER
    );
    CREATE INDEX IF NOT EXISTS shelf ON cups(space, active);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, cupId TEXT REFERENCES cups, guest TEXT, drink TEXT,
      saved INTEGER, createdAt INTEGER, requestId TEXT, UNIQUE(guest, requestId)
    );
    CREATE INDEX IF NOT EXISTS cafe ON orders(cupId);
    CREATE TABLE IF NOT EXISTS letters (
      id TEXT PRIMARY KEY, orderId TEXT UNIQUE REFERENCES orders, kind TEXT, body TEXT,
      status TEXT, createdAt INTEGER
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, letterId TEXT REFERENCES letters, sender TEXT, body TEXT, createdAt INTEGER
    );
    CREATE INDEX IF NOT EXISTS thread ON messages(letterId);
    CREATE TABLE IF NOT EXISTS blocks (a TEXT, b TEXT, PRIMARY KEY(a,b));
    CREATE TABLE IF NOT EXISTS carried (person TEXT PRIMARY KEY, cupId TEXT REFERENCES cups);
    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY, cupId TEXT REFERENCES cups, code TEXT UNIQUE, recipient TEXT,
      status TEXT, createdAt INTEGER, claimedAt INTEGER
    );
    CREATE INDEX IF NOT EXISTS giftCups ON gifts(cupId);
    CREATE TABLE IF NOT EXISTS private_gifts(id TEXT PRIMARY KEY REFERENCES gifts);
    CREATE TABLE IF NOT EXISTS trails (
      id TEXT PRIMARY KEY, space TEXT, owner TEXT, src TEXT, dest TEXT, title TEXT, text TEXT,
      kind TEXT, author TEXT, parentId TEXT, data TEXT, createdAt INTEGER
    );
    CREATE INDEX IF NOT EXISTS trailRoom ON trails(space);
    CREATE INDEX IF NOT EXISTS trailParent ON trails(parentId);
    CREATE INDEX IF NOT EXISTS trailOwner ON trails(owner);
    -- Opt-in is separate from both contact preferences and public listing.
    -- Retain spent orders when a guest removes a piece. A detached drawing
    -- remains the guest's, but must never reattach on a later listing.
    CREATE TABLE IF NOT EXISTS wall_cups (cupId TEXT PRIMARY KEY REFERENCES cups, published INTEGER);
    CREATE TABLE IF NOT EXISTS cup_foam_opt_in (cupId TEXT PRIMARY KEY REFERENCES cups);
    CREATE TABLE IF NOT EXISTS order_foam (
      orderId TEXT PRIMARY KEY REFERENCES orders,
      trailId TEXT UNIQUE REFERENCES trails ON DELETE SET NULL,
      linked INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS stars (
      id TEXT REFERENCES trails ON DELETE CASCADE, person TEXT, PRIMARY KEY(id,person)
    );
    CREATE VIEW IF NOT EXISTS exchanges AS
      SELECT l.*,c.id cupId,c.owner,o.guest,c.space FROM letters l JOIN orders o ON o.id=l.orderId JOIN cups c ON c.id=o.cupId;
  `)
}

const destinations = new Set(TRAIL_PLACES)

// All identities are room-scoped digests. Never return them to callers, even in private messages.
export function session(db, space, me) {
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const blocked = (other) =>
    !!get('SELECT 1 FROM blocks WHERE (a=? AND b=?) OR (a=? AND b=?)', me, other, other, me)
  function block(other) {
    run('INSERT OR IGNORE INTO blocks VALUES (?,?)', me, other)
    run(
      `UPDATE order_foam SET linked=0 WHERE orderId IN (
        SELECT o.id FROM orders o JOIN cups c ON c.id=o.cupId
        WHERE (c.owner=? AND o.guest=?) OR (c.owner=? AND o.guest=?)
      )`,
      me,
      other,
      other,
      me,
    )
    run(
      "UPDATE letters SET status='closed' WHERE id IN (SELECT id FROM exchanges WHERE (owner=? AND guest=?) OR (owner=? AND guest=?))",
      me,
      other,
      other,
      me,
    )
  }
  const lookup = (id) => found(get('SELECT * FROM cups WHERE id=? AND space=?', text(id, 64), space))
  const ownCup = (id) => {
    const cup = lookup(id)
    found(cup.owner === me)
    return cup
  }
  const trailCount = () => get('SELECT COUNT(*) n FROM trails WHERE owner=?', me).n
  const cupCount = () => get('SELECT COUNT(*) n FROM cups WHERE owner=?', me).n
  function setFoam(cupId, enabled) {
    if (enabled) run('INSERT OR IGNORE INTO cup_foam_opt_in VALUES (?)', cupId)
    else {
      run('DELETE FROM cup_foam_opt_in WHERE cupId=?', cupId)
      run('UPDATE order_foam SET linked=0 WHERE orderId IN (SELECT id FROM orders WHERE cupId=?)', cupId)
    }
  }
  function canHold(cup) {
    return (
      cup.owner === me ||
      !!get('SELECT 1 FROM gifts WHERE cupId=? AND recipient=?', cup.id, me) ||
      (cup.active &&
        !blocked(cup.owner) &&
        !!get('SELECT 1 FROM orders WHERE guest=? AND cupId=?', me, cup.id))
    )
  }
  function trailAction(msg) {
    const id = msg.id
    switch (msg.action) {
      case 'post': {
        check(destinations.has(msg.from) && destinations.has(msg.to), '请选择镇上的地点。')
        const data = msg.data === undefined ? {} : msg.data
        check(
          data !== null &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            Buffer.byteLength(JSON.stringify(data)) <= 16384,
          '作品数据最多 16 KB。',
        )
        check(!Object.hasOwn(data, 'cupId'), '只能通过点单时的拉花关联原杯。', 403)
        const parent = msg.parentId ? text(msg.parentId, 64) : null
        // Tabs may generate different request keys for one import. The room
        // transaction serializes this lookup with the insert. A withdrawal frees
        // the slot. Harbor landing still verifies the copy against its source.
        if (Object.hasOwn(data, 'harborId')) {
          check(validId(data.harborId))
          const copies = all(
            `SELECT src AS "from",dest AS "to",title,text,kind,author,parentId,data FROM trails
            WHERE owner=? AND space=? AND json_extract(data,'$.harborId')=?`,
            me,
            space,
            data.harborId,
          )
          if (copies.some((row) => sameHarborCopy({ ...row, data: JSON.parse(row.data) }, msg))) break
        }
        if (parent) {
          const previous = found(get('SELECT kind,owner FROM trails WHERE id=? AND space=?', parent, space))
          found(!blocked(previous.owner))
          // The write transaction serializes simultaneous taps from several tabs.
          if (msg.kind === 'fortune') {
            check(previous.kind === 'cinder' && previous.owner !== me, '请选择其他旅人放飞的小煤球。')
            check(
              !get("SELECT 1 FROM trails WHERE parentId=? AND owner=? AND kind='fortune'", parent, me),
              '你已经回过这颗煤球啦。',
              409,
            )
          }
          if (msg.kind === 'rsvp') {
            check(previous.kind === 'invite' && previous.owner !== me)
            check(
              !get("SELECT 1 FROM trails WHERE parentId=? AND owner=? AND kind='rsvp'", parent, me),
              '已经报名。',
              409,
            )
          }
        }
        check(trailCount() < 500, '请先撤回一些旧作品。', 409)
        run(
          'INSERT INTO trails VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          randomUUID(),
          space,
          me,
          msg.from,
          msg.to,
          text(msg.title, 36),
          text(msg.text, 260, true),
          text(msg.kind, 32),
          text(msg.author, 20, true),
          parent,
          JSON.stringify(data),
          Date.now(),
        )
        break
      }
      case 'remove':
        found(run('DELETE FROM trails WHERE id=? AND space=? AND owner=?', text(id, 64), space, me).changes)
        break
      case 'star': {
        const work = found(get('SELECT owner FROM trails WHERE id=? AND space=?', text(id, 64), space))
        found(!blocked(work.owner))
        check(msg.on === undefined || typeof msg.on === 'boolean')
        if (msg.on === true) run('INSERT OR IGNORE INTO stars VALUES (?,?)', id, me)
        else if (!run('DELETE FROM stars WHERE id=? AND person=?', id, me).changes && msg.on === undefined)
          run('INSERT INTO stars VALUES (?,?)', id, me)
        break
      }
      default:
        throw new RequestError('未知操作。')
    }
  }
  function trailState(piece) {
    const rows = all(
      `${exclusions},
      recent(id) AS (SELECT id FROM trails WHERE space=? AND owner NOT IN muted ORDER BY rowid DESC LIMIT 150),
      personal(id) AS (SELECT id FROM trails WHERE owner=? AND space=?),
      -- Limit the search when a popular original has many generations of remixes.
      descendants(id) AS (
        SELECT id FROM trails WHERE parentId IN personal AND space=?
        UNION SELECT t.id FROM trails t JOIN descendants d ON t.parentId=d.id WHERE t.space=?
        LIMIT 1500
      ),
      followups(id) AS (SELECT id FROM trails WHERE id IN descendants ORDER BY rowid DESC LIMIT 150),
      initial(id) AS (
        SELECT id FROM recent
        UNION SELECT id FROM personal
        UNION SELECT id FROM followups
        UNION SELECT id FROM stars WHERE person=?
        UNION SELECT id FROM trails WHERE space=? AND (id=? OR parentId IN personal)
      ),
      visible(id) AS (
        SELECT id FROM initial
        UNION SELECT t.parentId FROM trails t JOIN visible v ON v.id=t.id WHERE t.space=? AND t.parentId IS NOT NULL
      )
      SELECT t.id, t.src AS "from", t.dest AS "to", t.title,t.text,t.kind,t.author,t.createdAt,
      CASE WHEN parent.owner NOT IN muted THEN t.parentId END AS parentId,t.data,
      t.owner=? AS mine, (SELECT COUNT(*) FROM stars s WHERE s.id=t.id) AS stars,
      c.id AS cupId, c.shape AS cupShape
      FROM trails t
      LEFT JOIN trails parent ON parent.id=t.parentId AND parent.space=t.space
      LEFT JOIN order_foam f ON f.trailId=t.id AND f.linked=1
      LEFT JOIN orders o ON o.id=f.orderId
      LEFT JOIN cups c ON c.id=o.cupId AND c.space=t.space AND c.active=1
        AND c.owner NOT IN muted
      WHERE t.space=? AND t.owner NOT IN muted AND t.id IN visible ORDER BY t.rowid DESC`,
      me,
      me,
      space,
      me,
      space,
      space,
      space,
      me,
      space,
      piece,
      space,
      me,
      space,
    )
    const visible = rows.map(({ cupId, cupShape, ...r }) => {
      const data = JSON.parse(r.data)
      // Never trust a client-supplied provenance field, even in legacy rows.
      delete data.cupId
      if (cupId) Object.assign(data, { cupId, cup: JSON.parse(cupShape) })
      return { ...r, data, mine: !!r.mine }
    })
    return {
      items: visible.slice(0, 150),
      mine: visible.filter((r) => r.mine),
      extra: visible.slice(150).filter((r) => !r.mine),
      stars: all(
        `${exclusions} SELECT s.id FROM stars s JOIN trails t ON t.id=s.id
        WHERE s.person=? AND t.space=? AND t.owner NOT IN muted`,
        me,
        me,
        me,
        space,
      ).map((r) => r.id),
    }
  }
  function cupAction(msg) {
    const now = Date.now()
    switch (msg.action) {
      case 'create': {
        const shape = cupShape(msg.shape)
        check(shape && [0, 1, 2].includes(msg.mode), '请确认杯型和联系偏好。')
        check(msg.active === undefined || typeof msg.active === 'boolean', '请确认上架状态。')
        check(msg.foam === undefined || typeof msg.foam === 'boolean')
        check(cupCount() < 100, '杯子收藏已满。', 409)
        const cupId = randomUUID()
        run(
          'INSERT INTO cups VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          cupId,
          space,
          me,
          JSON.stringify(shape),
          text(msg.name, 24),
          text(msg.alias, 20, true),
          text(msg.bio, 100, true),
          text(msg.story, 400, true),
          msg.mode,
          msg.active === false ? 0 : 1,
          now,
        )
        if (msg.foam && msg.active !== false) setFoam(cupId, true)
        break
      }
      case 'order': {
        const cup = lookup(msg.cupId)
        const request = msg.requestId == null ? randomUUID() : text(msg.requestId, 100)
        const drink = text(msg.drink, 36)
        const previous = get('SELECT cupId,drink FROM orders WHERE guest=? AND requestId=?', me, request)
        if (previous) {
          check(previous.cupId === cup.id && previous.drink === drink, '订单号已使用。', 409)
          return
        }
        found(cup.active && !blocked(cup.owner))
        run('INSERT INTO orders VALUES (?,?,?,?,?,?,?)', randomUUID(), cup.id, me, drink, 0, now, request)
        break
      }
      case 'foam': {
        const order = found(
          get('SELECT id,cupId FROM orders WHERE id=? AND guest=?', text(msg.orderId, 64), me),
        )
        const cup = lookup(order.cupId)
        check(
          cup.active &&
            cup.owner !== me &&
            !blocked(cup.owner) &&
            get('SELECT 1 FROM cup_foam_opt_in WHERE cupId=?', cup.id),
          '这只杯子现在不接收拉花，画还在你手上。',
          403,
        )
        check(!get('SELECT 1 FROM order_foam WHERE orderId=?', order.id), '这一单已经画过拉花。', 409)
        const { cells } = msg
        check(
          Array.isArray(cells) &&
            cells.length === 81 &&
            cells.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
            cells.some(Boolean),
          '先在奶泡上画几笔吧。',
        )
        check(trailCount() < 500, '请先撤回一些旧作品。', 409)
        const id = randomUUID()
        const notes = Array.from({ length: 16 }, (_, i) => 1 + cells[Math.floor((i * 81) / 16)] * 2)
        // The public artwork has a day, pixels and derived music. Neither
        // names, order details nor the link to the cup are baked into it.
        run(
          'INSERT INTO trails VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          id,
          space,
          me,
          'coffee',
          'office',
          '窗边的拉花',
          '把这朵奶泡带去工位吧。',
          'latte',
          '',
          null,
          JSON.stringify({ kind: 'latte', cells, notes }),
          Math.floor(now / 86400000) * 86400000,
        )
        run('INSERT INTO order_foam(orderId,trailId) VALUES (?,?)', order.id, id)
        break
      }
      case 'removeFoam': {
        found(
          run(
            `DELETE FROM trails WHERE owner=? AND space=? AND id=(
            SELECT trailId FROM order_foam WHERE orderId=?
          )`,
            me,
            space,
            text(msg.orderId, 64),
          ).changes,
        )
        break
      }
      case 'update': {
        const cup = ownCup(msg.cupId)
        const mode = msg.mode ?? cup.mode,
          active = msg.active ?? !!cup.active
        check([0, 1, 2].includes(mode) && typeof active === 'boolean')
        check(msg.foam === undefined || typeof msg.foam === 'boolean')
        if (!active || msg.foam !== undefined) setFoam(cup.id, active && msg.foam)
        run('UPDATE cups SET active=?, mode=? WHERE id=?', +active, mode, cup.id)
        if (!active) run('DELETE FROM wall_cups WHERE cupId=?', cup.id)
        if (!active || mode < 2)
          run(
            "UPDATE letters SET status='closed' WHERE kind='invite' AND orderId IN (SELECT id FROM orders WHERE cupId=?)",
            cup.id,
          )
        if (cup.active && !active) {
          run("UPDATE gifts SET status='closed',code=NULL WHERE cupId=? AND status='pending'", cup.id)
          run(
            'DELETE FROM carried WHERE cupId=? AND person<>? AND person NOT IN (SELECT recipient FROM gifts WHERE cupId=? AND recipient IS NOT NULL)',
            cup.id,
            me,
            cup.id,
          )
        }
        break
      }
      case 'carry': {
        if (msg.cupId === null) {
          if (msg.expectedCupId !== undefined) {
            const current = get('SELECT cupId FROM carried WHERE person=?', me)
            check(
              !current || current.cupId === text(msg.expectedCupId, 64),
              '随身杯已更换，请刷新小票匣。',
              409,
            )
          }
          run('DELETE FROM carried WHERE person=?', me)
          return
        }
        const cup = lookup(msg.cupId)
        found(canHold(cup))
        run('INSERT OR REPLACE INTO carried VALUES (?,?)', me, cup.id)
        break
      }
      case 'save':
        check(typeof msg.saved === 'boolean')
        found(
          run('UPDATE orders SET saved=? WHERE id=? AND guest=?', +msg.saved, text(msg.orderId, 64), me)
            .changes,
        )
        break
      case 'gift': {
        const cup = ownCup(msg.cupId)
        const giftId = randomUUID()
        check(
          !get("SELECT 1 FROM gifts WHERE cupId=? AND status='pending'", cup.id),
          '这只杯子已有待领取的礼物。',
          409,
        )
        run(
          "INSERT INTO gifts VALUES (?,?,?,NULL,'pending',?,NULL)",
          giftId,
          cup.id,
          randomBytes(12).toString('hex'),
          now,
        )
        // Listing this cup later must not turn a private gift into a public event.
        if (!cup.active) run('INSERT INTO private_gifts VALUES (?)', giftId)
        break
      }
      case 'claim': {
        const gift = found(
          get(
            `SELECT g.id,cupId,c.owner FROM gifts g JOIN cups c ON c.id=g.cupId WHERE c.space=? AND g.code=? AND g.status='pending'`,
            space,
            text(msg.code, 48).toLowerCase(),
          ),
        )
        check(gift.owner !== me && !blocked(gift.owner), '无法领取这份礼物。', 409)
        run(
          "UPDATE gifts SET recipient=?,code=NULL,status='claimed',claimedAt=? WHERE id=?",
          me,
          now,
          gift.id,
        )
        run('INSERT OR REPLACE INTO carried VALUES (?,?)', me, gift.cupId)
        break
      }
      case 'cancelGift':
        found(
          run(
            "UPDATE gifts SET status='closed',code=NULL WHERE id=? AND status='pending' AND cupId IN (SELECT id FROM cups WHERE owner=?)",
            text(msg.giftId, 64),
            me,
          ).changes,
        )
        break
      case 'echo':
      case 'invite': {
        const order = found(get('SELECT * FROM orders WHERE id=? AND guest=?', text(msg.orderId, 64), me))
        const cup = lookup(order.cupId)
        const invite = msg.action === 'invite'
        check(
          cup.owner !== me && cup.active && !blocked(cup.owner) && cup.mode >= (invite ? 2 : 1),
          '对方未开放这种回应。',
          403,
        )
        check(!get('SELECT 1 FROM letters WHERE orderId=?', order.id), '这杯咖啡已经回应过了。', 409)
        if (invite)
          check(
            !get(
              "SELECT 1 FROM exchanges WHERE guest=? AND owner=? AND kind='invite' AND cupId=?",
              me,
              cup.owner,
              cup.id,
            ),
            '你已通过这只杯子发出过邀请。',
            409,
          )
        run(
          'INSERT INTO letters VALUES (?,?,?,?,?,?)',
          randomUUID(),
          order.id,
          msg.action,
          text(msg.body, 240, invite),
          invite ? 'pending' : 'sent',
          now,
        )
        break
      }
      case 'accept':
      case 'decline':
      case 'block':
      case 'chat': {
        const letter = found(
          get(
            'SELECT * FROM exchanges WHERE id=? AND space=? AND (guest=? OR owner=?)',
            text(msg.letterId, 64),
            space,
            me,
            me,
          ),
        )
        const incoming = letter.owner === me
        const other = incoming ? letter.guest : letter.owner
        if (msg.action === 'block') {
          block(other)
          return
        }
        check(
          !blocked(other) && letter.kind === 'invite' && letter.status !== 'closed',
          '这张桌子已关闭。',
          403,
        )
        if (msg.action === 'chat') {
          check(letter.status === 'accepted', '需要双方同意。', 403)
          run(
            'INSERT INTO messages VALUES (?,?,?,?,?)',
            randomUUID(),
            letter.id,
            me,
            text(msg.body, 240),
            now,
          )
        } else {
          if (msg.action === 'accept')
            check(incoming && letter.status === 'pending', '只有收到邀请的人可以同意。', 403)
          run(
            'UPDATE letters SET status=? WHERE id=?',
            msg.action === 'accept' ? 'accepted' : 'closed',
            letter.id,
          )
        }
        break
      }
      default:
        throw new RequestError('未知操作。')
    }
  }
  function cupState() {
    const blockedSet = new Set(
      all('SELECT a AS person FROM blocks WHERE b=? UNION SELECT b FROM blocks WHERE a=?', me, me).map(
        (r) => r.person,
      ),
    )
    const cups = all(
      `SELECT c.*, EXISTS(SELECT 1 FROM cup_foam_opt_in WHERE cupId=c.id) AS foam
       FROM cups c WHERE c.space=? ORDER BY c.rowid DESC`,
      space,
    )
    const index = new Map(cups.map((c) => [c.id, c]))
    const show = (c) => !!c.active && !blockedSet.has(c.owner)
    const appearance = (c) => ({ id: c.id, shape: JSON.parse(c.shape) })
    const card = (c) => ({
      ...appearance(c),
      active: show(c),
      name: c.name,
      alias: c.alias,
      bio: c.bio,
      story: c.story,
      mode: c.mode,
      ...(c.foam ? { foam: true } : {}),
    })
    const counts = new Map(
      all(
        'SELECT cupId,COUNT(*) n FROM orders o JOIN cups c ON c.id=o.cupId WHERE c.owner=? AND c.owner<>o.guest GROUP BY cupId',
        me,
      ).map((r) => [r.cupId, r.n]),
    )
    const mine = cups
      .filter((c) => c.owner === me)
      .map((c) => ({ ...card(c), createdAt: c.createdAt, uses: counts.get(c.id) ?? 0 }))
    const shelf = cups.filter(show).map(appearance)
    const held = get('SELECT cupId FROM carried WHERE person=?', me)
    const carried = held && canHold(index.get(held.cupId)) ? appearance(index.get(held.cupId)) : null
    const orders = all(
      `SELECT o.id,o.cupId,o.drink,o.saved,o.createdAt,l.id as letter,f.orderId AS drawn,f.trailId
       FROM orders o LEFT JOIN letters l ON l.orderId=o.id LEFT JOIN order_foam f ON f.orderId=o.id
       WHERE o.guest=? ORDER BY o.rowid DESC`,
      me,
    ).map((o) => {
      const c = index.get(o.cupId)
      const cup =
        show(c) || c.owner === me
          ? card(c)
          : { ...appearance(c), name: '已撤下的杯子', active: false, mode: 0, alias: '', bio: '', story: '' }
      return {
        id: o.id,
        cup,
        drink: o.drink,
        createdAt: o.createdAt,
        saved: !!o.saved,
        echoed: !!o.letter,
        own: c.owner === me,
        ...(o.drawn ? { foamId: o.trailId } : {}),
      }
    })
    const foam = all(
      `SELECT t.id,c.id AS cupId,t.data,t.createdAt
       FROM cups c JOIN orders o ON o.cupId=c.id JOIN order_foam f ON f.orderId=o.id
       JOIN trails t ON t.id=f.trailId
       WHERE c.owner=? AND c.space=? AND c.active=1 AND f.linked=1 ORDER BY t.rowid DESC`,
      me,
      space,
    ).map(({ data, ...item }) => ({ ...item, cells: JSON.parse(data).cells }))
    const letters = all(
      `SELECT * FROM exchanges WHERE space=? AND (owner=? OR guest=?) ORDER BY createdAt DESC,id DESC`,
      space,
      me,
      me,
    ).map((l) => {
      const messages =
        l.status === 'accepted'
          ? all(
              'SELECT id,body,sender,createdAt FROM (SELECT rowid AS n,* FROM messages WHERE letterId=? ORDER BY rowid DESC LIMIT 120) ORDER BY n',
              l.id,
            ).map((m) => ({ id: m.id, body: m.body, mine: m.sender === me, createdAt: m.createdAt }))
          : []
      return {
        id: l.id,
        cupId: l.cupId,
        kind: l.kind,
        body: l.status === 'closed' ? '' : l.body,
        status: l.status,
        incoming: l.owner === me,
        createdAt: l.kind === 'echo' ? Math.floor(l.createdAt / 86400000) * 86400000 : l.createdAt,
        messages,
      }
    })
    const gifts = all(
      'SELECT g.* FROM gifts g JOIN cups c ON c.id=g.cupId WHERE c.owner=? OR g.recipient=? ORDER BY g.rowid DESC',
      me,
      me,
    ).map((g) => ({
      id: g.id,
      cupId: g.cupId,
      shape: JSON.parse(index.get(g.cupId).shape),
      code: g.code,
      status: g.status,
      incoming: g.recipient === me,
      createdAt: g.createdAt,
    }))
    // No reader information or individual receipt timestamps in the public square.
    const events = all(
      `SELECT DISTINCT cupId,kind,createdAt/86400000*86400000 AS createdAt FROM (
      SELECT id AS cupId, 'created' AS kind, createdAt FROM cups WHERE active=1 AND space=?
      UNION ALL SELECT cupId,'selected',o.createdAt FROM orders o JOIN cups c ON c.id=o.cupId WHERE c.active=1 AND c.owner<>o.guest AND c.space=?
      UNION ALL SELECT cupId,'gift',claimedAt FROM gifts g JOIN cups c ON c.id=g.cupId
        WHERE g.status='claimed' AND c.active=1 AND c.space=? AND g.id NOT IN (SELECT id FROM private_gifts)
    ) ORDER BY createdAt DESC LIMIT 30`,
      space,
      space,
      space,
    )
      .filter((e) => show(index.get(e.cupId)))
      .map((e) => ({ ...e, id: [e.kind, e.cupId, e.createdAt].join('-') }))
    return { shelf, mine, orders, letters, carried, gifts, events, foam }
  }
  return { cupAction, cupState, trailAction, trailState, block }
}
