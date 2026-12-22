import { traveler } from '../src/game/traveler'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCupAPI } from '../server/cup-api.mjs'
import {
  boatLink,
  exchange,
  importWork,
  island,
  islandLink,
  localLink,
  ownWorks,
  type Tide,
  type Shelf,
} from '../src/game/harbor/harborClient'

let api: ReturnType<typeof createCupAPI>
let visitor = randomUUID()
const events = vi.fn()
const from = 'other'
const post = {
  action: 'post',
  kind: 'melody',
  title: 'The morning',
  from: 'vinyl',
  to: 'stage',
  author: 'alias',
  text: 'unshared text',
  data: {
    kind: 'melody',
    notes: Array(16).fill(5),
    beat: Array(16).fill(2),
    harmony: Array(16).fill(6),
    bpm: 110,
    tone: 'stage',
    private: 'removed',
  },
}
async function send(url: string, init: RequestInit = {}) {
  const headers = Object.fromEntries(new Headers(init.headers))
  const req = Object.assign(Readable.from(init.body ? [Buffer.from(String(init.body))] : []), {
    url,
    method: init.method ?? 'GET',
    headers,
  })
  const responseHeaders = new Headers()
  let body = ''
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      responseHeaders.set(name, value)
    },
    end(data: string) {
      body = data
    },
  }
  await api.middleware(req as unknown as IncomingMessage, res as unknown as ServerResponse, () => {
    throw Error('route not found')
  })
  return new Response(body, { headers: responseHeaders, status: res.statusCode })
}
function call(url: string, action?: object) {
  return send(url, {
    method: action ? 'POST' : 'GET',
    body: action && JSON.stringify(action),
    headers: { authorization: 'Bearer ' + visitor, 'content-type': 'application/json' },
  })
}
beforeEach(() => {
  api = createCupAPI(':memory:')
  visitor = randomUUID()
  vi.stubGlobal('fetch', send)
  vi.stubGlobal('window', { dispatchEvent: events })
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => (name === 'poptown.cup.token' ? visitor : null),
  })
})
afterEach(() => {
  api.close()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
describe('Harbor client and Node middleware', () => {
  it('travels from a named room to town, resumes a failed receipt, keeps the score and issues only one stamp', async () => {
    const author = visitor
    const result = await call('/trail-api?space=' + from, post)
    const [{ id }] = (await result.json()).mine
    const boat = await exchange<{ id: string }>({
      action: 'ship',
      space: from,
      id,
      current: 'sound',
      port: 'Rain',
      shareText: true,
      remix: true,
    })
    visitor = randomUUID()
    const arrivals = await exchange<Tide>({ action: 'browse', space: 'town', current: 'sound' })
    expect(arrivals.items).toHaveLength(1)
    expect(arrivals.items[0].text).toBe('')
    let fail = true
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (fail && url === '/harbor-api' && JSON.parse(String(init.body)).action === 'land') {
        fail = false
        throw Error('timeout')
      }
      return send(url, init)
    })
    await expect(importWork(boat.id, 'Blue')).rejects.toThrow('timeout')
    const local = await importWork(boat.id, 'Blue')
    expect(await importWork(boat.id, 'Blue')).toEqual(local)
    expect(await ownWorks()).toEqual([])
    const shelf = await (await call('/trail-api?space=town')).json()
    expect(shelf.mine).toHaveLength(1)
    expect(shelf.mine[0].data).toEqual({ ...post.data, private: undefined, harborId: boat.id })
    expect(JSON.stringify(shelf)).not.toContain('removed')
    expect(events).toHaveBeenCalled()
    await call('/trail-api?space=town', { action: 'remove', id: local })
    const restored = await importWork(boat.id, '')
    expect(restored).not.toBe(local)
    expect((await exchange<Tide>({ action: 'browse', space: 'town', current: 'sound' })).items[0].local).toBe(
      restored,
    )
    visitor = author
    vi.stubGlobal('fetch', send)
    const log = await exchange<Shelf>()
    expect(log.mine[0].journey).toHaveLength(1)
    expect(log.mine[0].journey[0].port).toBe('Blue')
    expect(localLink('zh', local, 'stage')).toContain('piece=' + local)
    expect(boatLink('en', boat.id)).not.toContain('space=')
  })
  it('requires same-origin authenticated calls and keeps passport exchange out of HTTP caches', async () => {
    expect((await send('/harbor-api')).status).toBe(401)
    expect((await call('/harbor-api?space=other')).status).toBe(400)
    expect(
      (await call('/harbor-api', { action: 'browse', space: 'town', current: 'all', focus: false })).status,
    ).toBe(400)
    expect(
      (
        await send('/harbor-api', {
          headers: { origin: 'https://elsewhere.invalid', authorization: 'Bearer ' + visitor },
        })
      ).status,
    ).toBe(403)
    const owner = traveler()
    const issue = await call('/harbor-api', { action: 'issue' })
    expect(issue.headers.get('cache-control')).toContain('no-store')
    const { code } = await issue.json()
    expect((await call('/harbor-api', { action: 'redeem', code })).status).toBe(404)
    visitor = randomUUID()
    const claim = await call('/harbor-api', { action: 'redeem', code })
    expect(claim.headers.get('cache-control')).toContain('no-store')
    expect(await claim.json()).toEqual({ token: owner })
    expect((await call('/harbor-api', { action: 'redeem', code })).status).toBe(404)
  })
  it('preserves island names, color and landing while dropping unrelated URL values', () => {
    const item = island(new URLSearchParams('space=cloud-7&trail=library&hue=2&port=雨天书店&ticket=secret'))!
    expect(item).toEqual({ room: 'cloud-7', name: '雨天书店', hue: 2, site: 'library' })
    const link = islandLink('zh', item)
    expect(link).not.toContain('secret')
    expect(island(new URL(link, 'https://poptown.test').searchParams)).toEqual(item)
    expect(island(new URLSearchParams('space=/bad'))).toBeUndefined()
  })
})
