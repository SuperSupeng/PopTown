import { cafeBrowser } from './cafe-browser'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createCupAPI } from '../server/cup-api.mjs'
import { cupShape } from '../shared/cup-shape.mjs'
import { receipts } from '../src/game/keepsakes'

let api: ReturnType<typeof createCupAPI>
const maker = randomUUID(), guest = randomUUID(), visitor = randomUUID()
const base = { rim: 26, belly: 28, tall: 46, glaze: 4, stamp: 1 }
const shape = { ...base, lean: -5, dent: 3, mark: '0100302'.repeat(7) }
const cells = Array.from({ length: 81 }, (_, i) => i % 4)
const create = {
  action: 'create', name: 'hidden-name', story: 'hidden-story', alias: 'hidden-alias',
  bio: 'hidden-bio', shape, mode: 0, foam: true,
}
beforeEach(() => { api = createCupAPI(':memory:') })
afterEach(() => { api.close() })

// Exercise the transaction and room-scoped identity handling without a socket.
async function request(who: string, data?: object, code = 200, path = 'cup-api', space = 'bay') {
  const req = Object.assign(Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []), {
    method: data ? 'POST' : 'GET', url: '/' + path + '?space=' + space,
    headers: { authorization: 'Bearer ' + who, 'content-type': 'application/json' },
  })
  let body = ''
  const res = { statusCode: 200, setHeader() {}, end(value: string) { body = value } }
  await api.middleware(req as IncomingMessage, res as unknown as ServerResponse, () => { throw Error('Missing route') })
  expect(res.statusCode, body).toBe(code)
  return JSON.parse(body)
}

async function serve(foam = true) {
  const cupId = (await request(maker, { ...create, foam })).mine[0].id
  const order = { action: 'order', drink: 'secret-drink', cupId }
  const orderId = (await request(guest, order)).orders[0].id
  return { cupId, order, draw: { action: 'foam', orderId, cells } }
}

it('retains bounded handmade marks while preserving the original five-field shape', () => {
  expect(cupShape({ ...base, story: 'strip me' })).toEqual(base)
  expect(cupShape({ ...shape, owner: guest })).toEqual(shape)
  for (const invalid of [{ lean: 8 }, { lean: 1.1 }, { dent: -9 }, { mark: '3'.repeat(50) }, { mark: 'x'.repeat(49) }])
    expect(cupShape({ ...base, ...invalid })).toBeNull()
})

it('links a real order to an anonymous public latte and an artwork receipt, never to the private letter', async () => {
  const { draw, cupId } = await serve()
  const response = await request(guest, { ...draw, cupId: 'fake', story: 'hidden-story', author: guest })
  const id = response.orders[0].foamId
  expect(id).toBeTruthy()
  expect(response.foam).toEqual([])
  const owner = await request(maker)
  expect(owner.foam).toEqual([{ id, cupId, cells, createdAt: expect.any(Number) }])
  expect(receipts(owner)).toContain('foam-' + id)
  const publicState = await request(visitor, undefined, 200, 'trail-api')
  expect(publicState.items[0]).toMatchObject({
    id, kind: 'latte', author: '', from: 'coffee', to: 'office', mine: false,
    data: { kind: 'latte', cup: shape, cupId, cells, notes: expect.any(Array) },
  })
  expect(publicState.items[0].createdAt % 86400000).toBe(0)
  for (const secret of [maker, guest, 'hidden-', 'secret-drink', draw.orderId])
    expect(JSON.stringify(publicState)).not.toContain(secret)
  expect(JSON.stringify(owner)).not.toContain(draw.orderId)
  expect((await request(visitor)).foam).toEqual([])
  expect((await request(visitor, undefined, 200, 'trail-api', 'elsewhere')).items).toEqual([])
  await request(guest, draw, 409)
  await request(visitor, { action: 'removeFoam', orderId: draw.orderId }, 404)
  await request(guest, { action: 'removeFoam', orderId: draw.orderId })
  expect((await request(maker)).foam).toEqual([])
  expect((await request(visitor, undefined, 200, 'trail-api')).items).toEqual([])
})

it('requires real outsider ownership, positive consent, 81 valid pixels and a live cup', async () => {
  const { cupId, draw, order } = await serve(false)
  await request(guest, draw, 403)
  await request(maker, { action: 'update', cupId, foam: true })
  await request(visitor, draw, 404)
  await request(guest, draw, 404, 'cup-api', 'elsewhere')
  const ownOrder = (await request(maker, order)).orders[0]
  await request(maker, { ...draw, orderId: ownOrder.id }, 403)
  for (const bad of [[], cells.slice(1), [...cells.slice(1), 4], Array(81).fill('2'), Array(81).fill(0)])
    await request(guest, { ...draw, cells: bad }, 400)
  await request(maker, { action: 'update', cupId, active: false })
  await request(guest, draw, 403)
  expect((await request(maker)).foam).toEqual([])
})

it.each([{ active: false }, { foam: false }])('detaches the cup but preserves guest artwork after %j, even on relisting', async (update) => {
  const { cupId, draw } = await serve()
  const result = await request(guest, draw)
  const id = result.orders[0].foamId
  await request(maker, { action: 'update', cupId, ...update })
  const makerState = await request(maker, { action: 'update', cupId, active: true, foam: true })
  expect(makerState.foam).toEqual([])
  const item = (await request(visitor, undefined, 200, 'trail-api')).items[0]
  expect(item.data.cells).toEqual(cells)
  expect(item.data).not.toHaveProperty('cupId')
  expect(item.data).not.toHaveProperty('cup')
  await request(guest, { action: 'remove', id }, 200, 'trail-api')
  expect((await request(guest)).orders[0].foamId).toBeFalsy()
})

it('rejects invented cup links from the ordinary trail endpoint and detaches blocked participants', async () => {
  const { cupId, draw } = await serve()
  await request(visitor, {
    action: 'post', from: 'coffee', to: 'office', kind: 'latte', title: 'copy',
    data: { kind: 'latte', cupId, cells },
  }, 403, 'trail-api')
  await request(guest, draw)
  await request(maker, { action: 'update', cupId, mode: 1 })
  await request(guest, { action: 'echo', orderId: draw.orderId, body: 'message' })
  const letterId = (await request(maker)).letters[0].id
  await request(maker, { action: 'block', letterId })
  expect((await request(maker)).foam).toEqual([])
  expect((await request(visitor, undefined, 200, 'trail-api')).items[0].data.cupId).toBeUndefined()
})

// The real static script talks to the in-memory room middleware here. A few
// DOM targets are enough to exercise button dispatch, state and cross-frame
// navigation without a headless browser or a listening server.
async function cafe(who: string, search: string, handoff?: object) {
  const { runInNewContext } = await import('node:vm')
  const { readFileSync } = await import('node:fs')
  const script = readFileSync('public/cup/cafe.js', 'utf8')
  const target = () => ({
    innerHTML: '', value: '', lastChild: {}, open: false,
    focus() {}, addEventListener() {}, setAttribute() {},
    showModal() { this.open = true }, close() { this.open = false },
    querySelectorAll() { return [] }, querySelector() { return target() },
    classList: { toggle() {} }, onclick() {},
  })
  const nodes = new Map<string, ReturnType<typeof target>>()
  function find(id: string) {
    if (!nodes.has(id)) nodes.set(id, target())
    return nodes.get(id)!
  }
  const storage = new Map([['poptown.cup.token', who]])
  const remote = 'poptown.remote.shape.bay'
  if (handoff) storage.set(remote, JSON.stringify(handoff))
  const store = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  }
  const events = new Map<string, (event: object) => void>()
  const frames: object[] = []
  const parent = { postMessage: (item: object) => frames.push(item) }
  const timers: (() => void)[] = []
  let wheel: object | undefined
  const payloads: object[] = []
  const { crypto, tick } = cafeBrowser(randomUUID)
  runInNewContext(script, {
    location: { search, origin: 'https://test.invalid' }, URLSearchParams,
    setInterval() {}, clearInterval() {}, clearTimeout() {}, setTimeout: (f: () => void) => timers.push(f),
    TextEncoder, crypto, parent, window: { parent, addEventListener() {} },
    localStorage: store, sessionStorage: store,
    document: {
      getElementById: find, querySelector: find,
      addEventListener: (name: string, fn: (event: object) => void) => events.set(name, fn),
    },
    Pottery: { paint: (_: object, p: object) => { wheel = p }, glazes: [], stamps: [], enamel: [] },
    matchMedia: () => ({ matches: true }),
    fetch: async (_: string, options: { body?: string }) => {
      const data = options.body ? JSON.parse(options.body) : undefined
      if (data) payloads.push(data)
      const result = await request(who, data)
      return { ok: true, headers: { get: () => 'application/json' }, json: async () => result }
    },
  })
  const click = async (cmd: string, id = '') => {
    events.get('click')!({ target: { closest: () => ({ dataset: { cmd, id } }) } })
    await tick()
  }
  await tick()
  return { click, find, frames, timers, storage, wheel, remote, payloads, html: () => find('screen').innerHTML }
}

it('opens a shared cup, traces the actual mark, and returns through the illustrated private receipt', async () => {
  const cupId = (await request(maker, create)).mine[0].id
  const page = await cafe(guest, '?space=bay&view=order&cup=' + cupId)
  expect(page.html()).toContain('今日菜单')
  expect(page.html()).not.toContain('hidden-story')
  await page.click('brew', '0')
  page.timers[0]()
  expect(page.html()).toContain('画一朵拉花')
  await page.click('foam')
  expect(page.html()).toContain('匿名公开拉花')
  expect(page.html()).not.toContain('hidden-story')
  page.find('trace').onclick()
  await page.click('share-foam')
  expect(page.html()).toContain('拉花留在晴光了')
  expect(Object.keys(page.payloads.at(-1)!)).toEqual(['action', 'orderId', 'cells'])
  const receipt = (await request(maker)).foam[0]
  expect(receipt.cells.slice(10, 17)).toEqual([0, 1, 0, 0, 3, 0, 2])
  const inbox = await cafe(maker, '?space=bay&view=box')
  expect(inbox.html()).toContain('foam-print')
  expect(inbox.html()).toContain(receipt.id)
  expect(JSON.parse(inbox.storage.get('poptown.receipts.bay')!)).toEqual(['foam-' + receipt.id])
  await inbox.click('piece', receipt.id)
  expect(inbox.frames).toContainEqual({ type: 'cup:piece', detail: receipt.id })
})

it('consumes only validated clay from the paired phone, and never auto-publishes it', async () => {
  const page = await cafe(maker, '?space=bay&view=make', { ...shape, story: 'private', mode: 2 })
  expect(page.wheel).toEqual(shape)
  expect(page.storage.has(page.remote)).toBe(false)
  expect(page.payloads).toEqual([])
})
