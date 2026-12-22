import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCupAPI } from '../server/cup-api.mjs'
import { requestHostedTrip } from '../src/game/useTownScout'

let dir: string
let filename: string
let api: ReturnType<typeof createCupAPI>
let now: number
const me = randomUUID(),
  artist = randomUUID(),
  another = randomUUID()
const start = { action: 'start', tone: 0 }
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'poptown-scout-'))
  filename = join(dir, 'scout.sqlite')
  api = createCupAPI(filename)
  now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
})
afterEach(() => {
  api.close()
  rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function call(body?: object, token = me, room = 'town', path = 'scout-api', status = 200) {
  const req = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), {
    url: '/' + path + '?space=' + room,
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
  })
  let result = ''
  const res = {
    statusCode: 200,
    setHeader() {},
    end(text: string) {
      result = text
    },
  }
  await api.middleware(req as unknown as IncomingMessage, res as unknown as ServerResponse, () => {
    throw Error('missing route')
  })
  expect(res.statusCode).toBe(status)
  return JSON.parse(result)
}
async function exhibit(title: string, token = artist, from = 'pier', kind = 'bottle', space = 'town') {
  const shelf = await call(
    {
      action: 'post',
      from,
      to: 'library',
      title,
      text: 'Hello',
      author: 'Lee',
      kind,
      data: { notes: [2, 3, 4] },
    },
    token,
    space,
    'trail-api',
  )
  return shelf.mine[0].id
}
describe('One-time hosted scouting', () => {
  it('requires explicit consent per visitor and room, rejects private fields, and supports cancellation', async () => {
    expect((await call()).trip).toBeNull()
    for (const invalid of [
      { ...start, keyword: 'private' },
      { ...start, tone: 4 },
      { ...start, tone: '0' },
      { action: 'repeat' },
    ]) {
      await call(invalid, me, 'town', 'scout-api', 400)
    }
    expect((await call()).trip).toBeNull()
    expect((await call(start)).trip).toEqual({
      tone: 0,
      start: now,
      until: now + 60_000,
      done: false,
      story: null,
    })
    await call(start, me, 'town', 'scout-api', 409)
    expect((await call(undefined, me, 'private')).trip).toBeNull()
    expect((await call(undefined, artist)).trip).toBeNull()
    await call({ action: 'cancel' })
    now += 61_000
    expect((await call()).trip).toBeNull()
  })
  it('survives a restart and returns one eligible work by the cutoff with no payload or token', async () => {
    await call(start)
    now += 10_000
    const id = await exhibit('Wind and sea')
    now += 1000
    await exhibit('Cup', another, 'coffee')
    await exhibit('Self', me)
    await exhibit('Secret', artist, 'pier', 'capsule')
    await exhibit('Other room', artist, 'pier', 'bottle', 'elsewhere')
    api.close()
    api = createCupAPI(filename)
    now += 55_000
    await exhibit('Too late')
    const { trip } = await call()
    expect(trip.done).toBe(true)
    expect(trip.story).toEqual({
      id,
      from: 'pier',
      to: 'library',
      title: 'Wind and sea',
      text: 'Hello',
      author: 'Lee',
      kind: 'bottle',
      createdAt: trip.start + 10_000,
    })
    expect(JSON.stringify(trip)).not.toContain(artist)
    await call({ action: 'remove', id }, artist, 'town', 'trail-api')
    expect((await call()).trip).toMatchObject({ story: null, done: true })
    now += 180_000
    expect((await call()).trip.story).toBeNull()
  })
  it('uses only matching public work and does not retry a completed empty trip or bypass blocks', async () => {
    await exhibit('Sea', artist)
    await call({ ...start, tone: 2 })
    now += 60_001
    expect((await call()).trip).toMatchObject({ done: true, story: null })
    await exhibit('Record', artist, 'vinyl', 'song')
    expect((await call()).trip.story).toBeNull()
    await call({ action: 'cancel' })
    await call({ ...start, tone: 2 })
    now += 60_001
    expect((await call()).trip.story.title).toBe('Record')
    const digest = (token: string) =>
      createHash('sha256')
        .update('town:' + token)
        .digest('hex')
    api.connect().prepare('INSERT INTO blocks VALUES (?,?)').run(digest(artist), digest(me))
    expect((await call()).trip.story).toBeNull()
    await call({ action: 'cancel' })
    await call(start)
    now += 60_001
    expect((await call()).trip.story).toBeNull()
  })
  it('sends no local private keyword or saved stories from the client', async () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'poptown.cup.token' ? me : 'private keyword'),
    })
    const send = vi.fn().mockImplementation(async () => Response.json({ trip: null, now }))
    vi.stubGlobal('fetch', send)
    await requestHostedTrip(3)
    await requestHostedTrip()
    await requestHostedTrip('cancel')
    expect(send.mock.calls[0][0]).toBe('/scout-api?space=town')
    expect(JSON.parse(send.mock.calls[0][1].body)).toEqual({ action: 'start', tone: 3 })
    expect(send.mock.calls[1][1].body).toBeUndefined()
    expect(JSON.parse(send.mock.calls[2][1].body)).toEqual({ action: 'cancel' })
    expect(JSON.stringify(send.mock.calls)).not.toContain('private keyword')
  })
})

it('discards restricted stories returned by an older hosted scout', async () => {
  vi.stubGlobal('localStorage', { getItem: () => me })
  for (const kind of ['capsule', 'invite', 'cinder', 'rsvp']) {
    const story = { id: randomUUID(), from: 'pier', to: 'library', kind, text: 'hidden', createdAt: now }
    vi.stubGlobal('fetch', async () =>
      Response.json({ trip: { tone: 0, start: now, until: now, done: true, story }, now }),
    )
    expect((await requestHostedTrip())?.story).toBeNull()
  }
})
