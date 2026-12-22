import { createHash, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupHarbor, harbor, harborSource, harborBrowse, prepareHarbor } from '../server/harbor.mjs'
import { setupStore, session } from '../server/cup-store.mjs'

const alice = randomUUID(),
  bob = randomUUID(),
  eve = randomUUID()
const sha = (space: string, token: string) =>
  createHash('sha256')
    .update(space + ':' + token)
    .digest('hex')
const src = 'rain',
  dst = 'sunny'
let db: DatabaseSync
let rooms: Record<string, DatabaseSync>
beforeEach(() => {
  db = new DatabaseSync(':memory:')
  setupHarbor(db)
  setupHarbor(db)
  rooms = { [src]: new DatabaseSync(':memory:'), [dst]: new DatabaseSync(':memory:') }
  for (const room of Object.values(rooms)) setupStore(room)
})
afterEach(() => {
  vi.restoreAllMocks()
  db.close()
  for (const room of Object.values(rooms)) room.close()
})

const read = (space: string, owner: string, id: string, shareText = false) =>
  JSON.parse(JSON.stringify(harborSource(rooms[space], space, owner, id, shareText)))
async function api(token: string, action: object | null = null) {
  const result = harbor(db, sha('town', token), await prepareHarbor(db, token, action, read))
  // Assert on the serialized wire response, as for cross-room reads above.
  return JSON.parse(JSON.stringify(result))
}
const bottle = {
  action: 'post',
  from: 'pier',
  to: 'vinyl',
  title: 'One more song',
  text: 'Moonlit sea',
  author: 'private alias',
  kind: 'bottle',
  data: { kind: 'bottle', notes: Array(16).fill(4), secret: 'do not copy', nested: { token: 'do not copy' } },
}
function post(space = src, token = alice, msg: object = bottle) {
  const room = session(rooms[space], space, sha(space, token))
  room.trailAction(msg)
  return room.trailState(null).mine[0].id
}
const ship = (id: string, space = src) => ({
  action: 'ship',
  space,
  id,
  current: 'relay',
  remix: true,
  port: 'Blue',
  shareText: false,
})
const browse = { action: 'browse', space: dst, current: 'all' }
const arrival = (id: string, local: string) => ({ action: 'land', id, space: dst, local, port: 'Gold' })

describe('Harbor', () => {
  it('requires a real owned public work and a strict opt-in, with no arbitrary payloads', async () => {
    const id = post()
    expect(read(src, sha(src, alice), id).work.text).toBe('')
    expect(read(src, sha(src, alice), id, true).work.text).toBe(bottle.text)
    const unsupported = post(src, alice, { ...bottle, kind: 'capsule' })
    for (const bad of [
      ship(unsupported),
      ship(randomUUID()),
      ship(id, dst),
      ship(id, 'bad room'),
      { ...ship(id), data: bottle.data },
      { ...ship(id), remix: 1 },
      { ...ship(id), current: 'toString' },
      { ...ship(id), port: 'https://example.com' },
    ])
      await expect(api(alice, bad)).rejects.toThrow()
    await expect(api(bob, ship(id))).rejects.toThrow()
    const boat = await api(alice, ship(id))
    await expect(api(alice, ship(id))).rejects.toThrow()
    const { items } = await api(bob, browse)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: boat.id,
      title: bottle.title,
      text: '',
      data: { notes: bottle.data.notes },
      port: 'Blue',
    })
    for (const secret of [
      alice,
      id,
      src,
      sha(src, alice),
      sha('town', alice),
      bottle.text,
      bottle.author,
      'do not copy',
    ])
      expect(JSON.stringify(items)).not.toContain(secret)
    expect(harborBrowse(db)).toEqual([{ id: boat.id, title: bottle.title }])
    expect((await api(bob, { ...browse, space: src })).items).toEqual([])
    expect((await api(alice, browse)).items).toEqual([])
    expect((await api(bob, { ...browse, current: 'sound' })).items).toEqual([])
  })
  it('checks real imported material in the receiving room, deduplicates receipts, credits new legs and allows withdrawal', async () => {
    const { id } = await api(alice, { ...ship(post()), shareText: true })
    const pickup = { action: 'pickup', id, space: dst }
    const { draft } = await api(bob, pickup)
    expect(draft.text).toBe(bottle.text)
    expect(draft.data.notes).toEqual(bottle.data.notes)
    await expect(api(alice, pickup)).rejects.toThrow()
    await expect(api(bob, { ...pickup, space: src })).rejects.toThrow()
    const altered = post(dst, bob, { ...draft, data: { ...draft.data, notes: Array(16).fill(6) } })
    await expect(api(bob, arrival(id, altered))).rejects.toThrow()
    const local = post(dst, bob, draft)
    await expect(api(eve, arrival(id, local))).rejects.toThrow()
    expect((await api(alice)).mine[0].journey).toEqual([])
    await api(bob, arrival(id, local))
    await api(bob, arrival(id, local))
    const mine = (await api(alice)).mine[0]
    expect(mine.journey).toHaveLength(1)
    expect(mine.journey[0].port).toBe('Gold')
    expect(JSON.stringify(mine)).not.toContain(dst)
    expect(JSON.stringify(mine)).not.toContain(local)
    expect((await api(bob, browse)).items[0].local).toBe(local)
    await expect(api(bob, ship(local, dst))).rejects.toThrow()
    const sequel = post(dst, bob, { ...bottle, parentId: local, title: 'A reprise' })
    const next = await api(bob, ship(sequel, dst))
    expect((await api(alice)).mine[0].journey[0].sequel).toBe(next.id)
    await expect(api(bob, { action: 'withdraw', id })).rejects.toThrow()
    await api(alice, { action: 'withdraw', id })
    expect((await api(alice)).mine).toEqual([])
    expect(harborBrowse(db).map((p: { id: string }) => p.id)).toEqual([next.id])
    await expect(api(eve, pickup)).rejects.toThrow()
  })
  it('supports read-only works, hides reported items and quarantines repeated reports', async () => {
    const { id } = await api(alice, { ...ship(post()), remix: false })
    await expect(api(bob, { action: 'pickup', id, space: dst })).rejects.toThrow()
    await api(bob, { action: 'report', id })
    expect((await api(bob, browse)).items).toEqual([])
    expect((await api(eve, browse)).items).toHaveLength(1)
    await api(eve, { action: 'report', id })
    expect(harborBrowse(db)).toEqual([])
    const [blocked] = (await api(alice)).mine
    expect(blocked.hidden).toBe(true)
    await api(alice, { action: 'withdraw', id })
    await expect(api(alice, ship(blocked.source))).rejects.toThrow()
  })
  it('limits cup exports to active owned shapes and excludes even public cup stories and profile fields', async () => {
    const room = session(rooms[src], src, sha(src, alice))
    const shape = { rim: 25, belly: 24, tall: 50, glaze: 4, stamp: 2 }
    room.cupAction({ action: 'create', shape, mode: 2, name: 'Sun', story: 'not here', bio: 'private' })
    const id = room.cupState().mine[0].id
    await expect(api(eve, ship(id))).rejects.toThrow()
    await api(alice, ship(id))
    const view = await api(bob, browse)
    expect(view.items[0].data.cup).toEqual(shape)
    expect(JSON.stringify(view)).not.toContain('not here')
    expect(JSON.stringify(view)).not.toContain('private')
    room.cupAction({ action: 'update', cupId: id, active: false })
    expect(read(src, sha(src, alice), id)).toBeNull()
  })
  it('also reads a local Node room directly and rejects forged preprocessed actions', async () => {
    setupStore(db)
    const room = session(db, src, sha(src, alice))
    room.trailAction(bottle)
    const id = room.trailState(null).mine[0].id
    const prepared = await prepareHarbor(db, alice, ship(id))
    expect(() => harbor(db, sha('town', alice), { ...ship(id), work: bottle })).toThrow()
    expect(() => harbor(db, sha('town', bob), prepared)).toThrow()
    expect(harbor(db, sha('town', alice), prepared)).toMatchObject({ id: expect.any(String) })
  })
})
describe('Passport', () => {
  it('issues one short-lived code, encrypted at rest, with cancellation, replacement, expiry and single use', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(100000)
    const issue = () => api(alice, { action: 'issue' })
    const claim = (code: string) => api(bob, { action: 'redeem', code })
    const first = await issue()
    expect((await api(alice)).passportUntil).toBe(first.expires)
    expect(JSON.stringify(await api(bob))).not.toContain(first.code)
    const stored = JSON.stringify(db.prepare('SELECT * FROM harbor_passports').all())
    expect(stored).not.toContain(first.code)
    expect(stored).not.toContain(alice)
    const second = await issue()
    await expect(claim(first.code)).rejects.toThrow()
    await api(alice, { action: 'revoke' })
    await expect(claim(second.code)).rejects.toThrow()
    const third = await issue()
    now.mockReturnValue(third.expires + 1)
    await expect(claim(third.code)).rejects.toThrow()
    const final = await issue()
    await expect(claim('0000')).rejects.toThrow()
    expect(await claim(final.code)).toEqual({ token: alice })
    await expect(claim(final.code)).rejects.toThrow()
    expect((await api(alice)).passportUntil).toBeNull()
  })
})

describe('Editable material across ports', () => {
  const grid = Array(144).fill('#8bc9d4')
  const notes = Array(16).fill(4)
  const beat = Array(16).fill(3)
  it.each([
    { kind: 'bookmark', book: 2, page: 3, grid, lang: 'en' },
    { kind: 'beads', grid, notes },
    { kind: 'monster', pixels: Array(24).fill('001233446000') },
    {
      kind: 'clay',
      colorHex: '#d07050',
      radii: Array(24).fill(0.85),
      stickers: [{ kind: 'smile', id: 's0', x: 0, y: 0 }],
    },
    { kind: 'photo', scene: 1, x: 450, y: 850, zoom: 2, filter: 1, stamp: 2, left: true, motif: grid },
    { kind: 'latte', cells: Array(81).fill(1), base: 2 },
    { kind: 'bento', cells: [0, 1, 2, 3, 4, 5] },
    { kind: 'mat', cells: Array(12).fill(1) },
    { kind: 'desk', items: [0, 1, 2, 3, 4, 5], notes },
    { kind: 'blend', base: 2, fruit: 1, time: 5, syrup: 1 },
    { kind: 'melody', beat, notes, harmony: notes, tone: 'stage', bpm: 100 },
    { kind: 'bottle', seal: 2, notes, motif: grid },
    { kind: 'idea' },
    { kind: 'plan' },
  ])('retains just the allowed $kind fields through an actual save and landing', async (data) => {
    const local = post(src, alice, {
      ...bottle,
      kind: data.kind,
      data: { ...data, private: 'discard', sourceId: 'discard', url: 'discard' },
    })
    const { id } = await api(alice, ship(local))
    const { draft } = await api(bob, { action: 'pickup', id, space: dst })
    expect(draft.data).toEqual({ ...data, harborId: id })
    const imported = post(dst, bob, draft)
    expect((await api(bob, arrival(id, imported))).local).toEqual(imported)
  })
  it('rejects malformed data and preserves listing order across same-timestamp pages', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1738044000000)
    const invalid = post(src, alice, {
      ...bottle,
      kind: 'beads',
      data: { grid: Array(144).fill('https://example.com') },
    })
    await expect(api(alice, ship(invalid))).rejects.toThrow()
    const ids = []
    for (let i = 0; i < 17; i++) ids.unshift((await api(alice, ship(post()))).id)
    const top = await api(bob, browse)
    const next = await api(bob, { ...browse, before: top.before })
    expect(top.items.length).toBe(16)
    expect([...top.items, ...next.items].map((w) => w.id)).toEqual(ids)
    expect(next.before).toBeNull()
  })
})
