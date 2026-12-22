import { randomInt, randomUUID } from 'node:crypto'
import { check, RequestError } from './cup-store.mjs'

// A single active table per room. Only the table's public view is sent to the browser.
// Round IDs prevent late actions from a previous drawing or conversation.
export function setupPlay(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS play_tables(space TEXT, game TEXT, state TEXT, PRIMARY KEY(space,game));
    CREATE TABLE IF NOT EXISTS relay_art(id TEXT PRIMARY KEY, space TEXT, pixels TEXT, bots INTEGER, published INTEGER);
    CREATE TABLE IF NOT EXISTS relay_last(person TEXT PRIMARY KEY, id TEXT REFERENCES relay_art);
    CREATE INDEX IF NOT EXISTS relayPeople ON relay_last(id);
  `)
}

const presets = [
  [],
  [
    [
      '000011110000',
      '000133331000',
      '001363363100',
      '113333333311',
      '331333333133',
      '001336633100',
      '000111111000',
      '000110011000',
    ],
    [
      '000111111000',
      '011244442110',
      '124424424421',
      '124444444421',
      '011266662110',
      '000144441000',
      '000011110000',
      '000010010000',
    ],
    [
      '000111111000',
      '011655556110',
      '155555555551',
      '005552255500',
      '005525525500',
      '005552255500',
      '000155551000',
      '000110011000',
    ],
  ],
  [
    [
      '000110011000',
      '000550055000',
      '000110011000',
      '000550055000',
      '001150051100',
      '012210012210',
      '122210012221',
      '111110011111',
    ],
    [
      '000010010000',
      '000166661000',
      '001666666100',
      '016666666610',
      '166666666661',
      '011661166110',
      '000310013000',
      '003330033300',
    ],
    [
      '000110011000',
      '001111111100',
      '012222222210',
      '122222222221',
      '012222222210',
      '000111111000',
      '000011110000',
      '000006600000',
    ],
  ],
]
function lastArtwork(db, me) {
  // Keep each player's own result even if other tables finish before they return.
  const row = db.prepare('SELECT a.* FROM relay_last l JOIN relay_art a ON a.id=l.id WHERE l.person=?').get(me)
  return row ? { id: row.id, pixels: JSON.parse(row.pixels), bots: row.bots, published: !!row.published } : null
}
function relayView(db, table, me) {
  const parts = table.parts
  return {
    id: table.id,
    turn: parts.length,
    seam: parts.at(-1)?.pixels.at(-1) ?? '',
    contributed: parts.some((p) => p.by === me),
    last: lastArtwork(db, me),
  }
}
function relayMove(db, space, table, me, msg, post) {
  if (msg.action === 'show') {
    const work = lastArtwork(db, me)
    check(work && msg.id === work.id && !work.published, '这只怪兽已送出或已换桌。', 409)
    post({
      action: 'post',
      from: msg.site === 'clay' ? 'clay' : 'games',
      to: 'stage',
      kind: 'monster',
      author: '盲接力小队',
      title: '三段盲拼 · ' + work.id.slice(0, 4),
      text:
        '头、身体、腿，各画一段。' +
        (work.bots ? '其中 ' + work.bots + ' 段由小镇 NPC 接棒。' : '三位旅人一起画的。'),
      data: { pixels: work.pixels },
    })
    db.prepare('UPDATE relay_art SET published=1 WHERE id=?').run(work.id)
    return
  }
  const parts = table.parts
  check((table.id ?? null) === msg.id && parts.length === msg.turn, '有人先交棒了，请刷新看看。', 409)
  const involved = parts.some((p) => p.by === me)
  if (msg.action === 'help') {
    check(involved, '只有已交棒的玩家可以请帮手。', 403)
    const choices = presets[parts.length]
    parts.push({ by: null, pixels: choices[randomInt(choices.length)] })
  } else {
    check(msg.action === 'draw' && !involved, '每位旅人只画一段。', 409)
    const pixels = msg.pixels
    check(
      Array.isArray(pixels) &&
        pixels.length === 8 &&
        pixels.every((row) => typeof row === 'string' && /^[0-6]{12}$/.test(row)) &&
        pixels.some((row) => /[1-6]/.test(row)),
      '请画一段 12×8 的像素画。',
    )
    table.id ??= randomUUID()
    parts.push({ by: me, pixels })
  }
  if (parts.length === 3) {
    const players = parts.map((p) => p.by).filter(Boolean)
    const pixels = JSON.stringify(parts.flatMap((p) => p.pixels))
    db.prepare('INSERT INTO relay_art VALUES (?,?,?,?,0)').run(table.id, space, pixels, 3 - players.length)
    for (const player of players) db.prepare('INSERT OR REPLACE INTO relay_last VALUES (?,?)').run(player, table.id)
    db.prepare(
      'DELETE FROM relay_art WHERE space=? AND NOT EXISTS(SELECT 1 FROM relay_last WHERE id=relay_art.id)',
    ).run(space)
    table.id = randomUUID()
    table.parts = []
  }
}

const lines = [
  ['海边的大橘刚才给我留了个座。', 'Marmalade saved me a seat on the pier.'],
  ['我的杯子底下藏着一张藏宝图。', 'There is a treasure map under my cup.'],
  ['要是明天可以不上班，你最想干吗？', 'Say you had tomorrow off. What would you do?'],
  ['我想在灯塔里养一片海。', 'I want to raise a little sea in the lighthouse.'],
  ['嗯……有人看见我的左脚拖鞋吗？', 'Hmm. Has anyone seen my left slipper?'],
  ['大家来接一句！最后一班渡轮走的时候……', 'Your turn! As the last ferry left…'],
  ['好像有人一直在打字又删掉。', 'I think someone keeps typing and deleting.'],
  ['浪花把我迟到的借口冲走了。', 'A wave washed away my excuse for being late.'],
  ['我说我不是人，会不会更可疑？', 'Would it be suspicious if I said I was a bot?'],
  ['哪位才是真正住在这里的？', 'Who actually lives here?'],
  ['我赌今晚的咖啡闻起来像松针。', 'I bet tonight’s coffee smells like pine needles.'],
  ['嘘，柴火爆了两声，轮到你啦。', 'Two pops from the fire! Your turn.'],
  ['所以海鸥也得买船票吗？', 'Do seagulls have to pay for the ferry?'],
  ['只有我觉得灯塔今天矮了一点吗？', 'Is it me or is the lighthouse shorter today?'],
]
const seconds = [5, 11, 18, 29, 38, 54, 65, 78, 94, 112, 124, 142, 155, 169]
const replies = [
  [
    /咖啡|coffee|latte/i,
    '我点热拿铁。上次那个歪杯子还在吗？',
    'A hot latte for me. Do they still have that crooked mug?',
  ],
  [/猫|cat/i, '那只橘的？它的呼噜比海浪还响。', 'The orange one? Its purr is louder than the waves.'],
  [
    /是谁|你是|agent|ai|机器人|bot/i,
    '我可以是机器人。那你敢说你不是吗？',
    'Maybe I am a robot. Can you prove you’re not one?',
  ],
  [
    /工作|工位|加班|work|desk/i,
    '走之前记得把工位上的仙人掌带上。',
    'Don’t forget the cactus on your desk before you leave.',
  ],
  [
    /你好|嗨|早上好|hello|hey|^hi/i,
    '来晚了要讲个故事，规矩是我刚定的。',
    'Late arrivals owe us a story. I just made that rule.',
  ],
]
function cueReply(table, body, now) {
  const reply = replies.find(([pattern]) => pattern.test(body))
  if (!reply) return
  const next = table.lines.find((l) => l.at > now && !l.cued)
  if (!next) return
  next.at = Math.min(next.at, now + randomInt(1500, 3200))
  next.body = reply[table.lang === 'en' ? 2 : 1]
  next.cued = true
}
function newTavern(now, lang) {
  const masks = Array.from({ length: 8 }, (_, i) => i)
  const seats = Array.from({ length: 4 }, () => ({ role: 'npc', mask: masks.splice(randomInt(masks.length), 1)[0] }))
  const start = randomInt(lines.length)
  const linesOfChat = seconds.map((s, i) => ({
    at: now + s * 1000,
    mask: seats[i % 4].mask,
    body: lines[(start + i) % lines.length][lang === 'en' ? 1 : 0],
  }))
  return { id: randomUUID(), end: now + 180000, seats, lines: linesOfChat, lang }
}
function tavernView(table, me, now) {
  if (!table) return null
  const player = table.seats.find((p) => p.by === me)
  const canJoin = now < table.end && table.seats.length < 8
  const canReset = now >= table.end + 30000 || table.seats.every((p) => !p.by || p.vote !== undefined)
  const reveal = player?.vote !== undefined
  return {
    id: table.id,
    end: table.end,
    canJoin,
    canReset,
    me: player?.mask ?? null,
    vote: player?.vote ?? null,
    published: !!player?.published,
    seats: player
      ? table.seats.map((p) => ({ mask: p.mask, role: reveal ? p.role : undefined })).sort((a, b) => a.mask - b.mask)
      : [],
    messages: player
      ? table.lines
          .filter((line) => line.at <= now)
          .sort((a, b) => a.at - b.at)
          .map(({ mask, body }) => ({ mask, body }))
      : [],
  }
}
function tavernMove(table, me, msg, now, post) {
  if (msg.action === 'join') {
    if (msg.id != null) check(msg.id === table?.id, '邀请的那一局已经结束。', 409)
    if (
      !table ||
      (msg.restart && tavernView(table, me, now).canReset && table.id === msg.id) ||
      (now >= table.end + 30000 && !msg.id)
    )
      table = newTavern(now, msg.lang === 'en' ? 'en' : 'zh')
    if (table.seats.some((p) => p.by === me)) return table
    check(now < table.end, '本轮已经结束，请开新桌。', 409)
    if (msg.role === 'agent') {
      // Agent seats are self-declared. Never pass a token from another service into this API.
      const seat = table.seats.find(
        (p) => p.role === 'npc' && !table.lines.some((l) => l.mask === p.mask && l.at <= now),
      )
      check(seat, '本轮的代理座位已满。', 409)
      table.lines = table.lines.filter((l) => l.mask !== seat.mask)
      seat.by = me
      seat.role = 'agent'
    } else {
      const empty = Array.from({ length: 8 }, (_, i) => i).filter((mask) => !table.seats.some((s) => s.mask === mask))
      check(empty.length, '同桌访客已满。', 409)
      table.seats.push({ mask: empty[randomInt(empty.length)], role: 'visitor', by: me })
    }
    return table
  }
  check(table && table.id === msg.id, '桌次已更新。', 409)
  const player = table.seats.find((p) => p.by === me)
  check(player, '请先入座。', 403)
  if (msg.action === 'share') {
    check(player.vote !== undefined && !player.published, '请先投票，已分享的结果不能重复送出。', 409)
    const found = table.seats.find((p) => p.mask === player.vote).role !== 'visitor'
    post({
      action: 'post',
      from: 'camp',
      to: 'board',
      kind: 'tavern',
      author: '篝火旁的面具客',
      title: found ? '看穿了伪装！' : '这位访客骗过了我',
      text: '今晚在图灵酒馆玩了一轮匿名猜人，下一位侦探会是谁？',
      data: { found },
    })
    player.published = true
    return table
  }
  check(player.vote === undefined, '你已投票，这轮发言结束。', 409)
  if (msg.action === 'vote') {
    check(player.mask !== msg.mask && table.seats.some((p) => p.mask === msg.mask), '请选一位同桌。')
    player.vote = msg.mask
  } else if (msg.action === 'talk') {
    check(now < table.end, '请揭晓答案。', 409)
    check(typeof msg.text === 'string' && msg.text.trim() && [...msg.text].length <= 96, '每次最多 96 个字。')
    const mine = table.lines.filter((l) => l.mask === player.mask)
    check(mine.length < 48 && (!mine.length || now - mine.at(-1).at >= 750), '稍等一下，让别人也说两句。', 429)
    table.lines.push({ at: now, mask: player.mask, body: msg.text.trim() })
    cueReply(table, msg.text, now)
  } else throw new RequestError('未知操作。')
  return table
}

export function playTable(db, space, me, msg, post) {
  const now = Date.now()
  function load(game) {
    const row = db.prepare('SELECT state FROM play_tables WHERE space=? AND game=?').get(space, game)
    return row ? JSON.parse(row.state) : null
  }
  let relay = load('relay') ?? { id: null, parts: [] }
  let tavern = load('tavern')
  if (msg) {
    check(['relay', 'tavern'].includes(msg.game))
    if (msg.game === 'relay') relayMove(db, space, relay, me, msg, post)
    else tavern = tavernMove(tavern, me, msg, now, post)
    db.prepare('INSERT OR REPLACE INTO play_tables VALUES (?,?,?)').run(
      space,
      msg.game,
      JSON.stringify(msg.game === 'relay' ? relay : tavern),
    )
  }
  return { now, relay: relayView(db, relay, me), tavern: tavernView(tavern, me, now) }
}
