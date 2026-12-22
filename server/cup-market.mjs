import { exclusions } from './discovery-policy.mjs'
import { check } from './cup-store.mjs'

export function setupMarket(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bids (
      space TEXT, round TEXT, id TEXT REFERENCES trails ON DELETE CASCADE,
      person TEXT, amount INTEGER, PRIMARY KEY(space, round, id, person)
    );
    CREATE INDEX IF NOT EXISTS bidder ON bids(person,round);
    CREATE INDEX IF NOT EXISTS bidWork ON bids(id);
  `)
}

// The fair runs by the same local calendar for every visitor, even when clients
// are in different time zones. Friday and Saturday make one continuous round.
function period(now) {
  const day = 86400000
  const offset = 8 * 3600000
  const date = new Date(now + offset)
  const weekday = date.getUTCDay()
  const start = Math.floor(date.getTime() / day) * day - (weekday === 6 ? day : 0)
  const flash = weekday === 5 || weekday === 6
  return {
    now,
    round: new Date(start).toISOString().slice(0, 10),
    flash,
    end: start + (flash ? 2 : 1) * day - offset,
  }
}

export function market(db, space, me, msg) {
  const clock = period(Date.now())
  const round = clock.round
  let remaining =
    100 -
    db.prepare('SELECT COALESCE(SUM(amount),0) AS spent FROM bids WHERE person=? AND round=?').get(me, round)
      .spent
  if (msg) {
    check(
      msg.action === 'bid' &&
        typeof msg.id === 'string' &&
        Number.isInteger(msg.amount) &&
        msg.amount > 0 &&
        msg.amount <= 100,
      '出价应为 1 到 100 的整数。',
    )
    check(round === msg.round, '上一轮已经结束，请刷新。', 409)
    const work = db
      .prepare(`${exclusions} SELECT owner FROM trails WHERE id=? AND space=? AND owner NOT IN muted`)
      .get(me, me, msg.id, space)
    check(work, '作品已被撤下。', 404)
    check(work.owner !== me, '不能为自己的作品出价。', 403)
    const { highest, mine } = db
      .prepare(
        `SELECT COALESCE(MAX(amount),0) AS highest,
      COALESCE(MAX(CASE WHEN person=? THEN amount END),0) AS mine FROM bids WHERE space=? AND round=? AND id=?`,
      )
      .get(me, space, round, msg.id)
    check(msg.amount > highest, '已有更高出价，请刷新。', 409)
    check(msg.amount <= remaining + mine, '本轮剩余币不足。', 409)
    db.prepare('INSERT OR REPLACE INTO bids VALUES (?,?,?,?,?)').run(space, round, msg.id, me, msg.amount)
    remaining -= msg.amount - mine
  }
  const bids = db
    .prepare(
      `${exclusions} SELECT id,MAX(amount) AS highest,
    COALESCE(MAX(CASE WHEN person=? THEN amount END),0) AS mine,COUNT(*) AS count
    FROM bids WHERE space=? AND round=? AND id IN (SELECT id FROM trails WHERE space=? AND owner NOT IN muted) GROUP BY id ORDER BY highest DESC,id`,
    )
    .all(me, me, me, space, round, space)
    .map((row) => ({ ...row, winning: row.highest === row.mine }))
  const wins = db
    .prepare(
      `${exclusions} SELECT b.id,t.title,b.amount,b.round FROM bids b JOIN trails t ON t.id=b.id
    WHERE t.owner NOT IN muted AND b.person=? AND b.round<? AND b.space=? AND NOT EXISTS (
      SELECT 1 FROM bids higher WHERE higher.space=b.space AND higher.round=b.round AND higher.id=b.id AND higher.amount>b.amount
    ) ORDER BY b.round DESC,b.amount DESC`,
    )
    .all(me, me, me, round, space)
  const featured = db
    .prepare(
      `${exclusions} SELECT id,title,amount,round FROM (
    SELECT b.id,t.owner,t.title,b.amount,b.round,ROW_NUMBER() OVER(PARTITION BY b.round ORDER BY b.amount DESC,b.rowid) AS place
    FROM bids b JOIN trails t ON t.id=b.id WHERE b.space=? AND b.round<?
    ) WHERE place=1 AND owner NOT IN muted ORDER BY round DESC LIMIT 6`,
    )
    .all(me, me, space, round)
  return { ...clock, remaining, bids, wins, featured }
}
