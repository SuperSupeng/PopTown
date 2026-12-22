import { cafeBrowser } from './cafe-browser'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const cafe = readFileSync('public/cup/cafe.js', 'utf8')
const shape = { rim: 25, belly: 29, tall: 49, glaze: 0, stamp: 0 }
const cup = { id: 'monday', name: '周一', shape, mode: 2, story: '风起了', active: true }
const order = { id: 'drink', cup, drink: '桂花拿铁', own: false, echoed: false }
const letter = { id: 'note', kind: 'invite', cupId: cup.id, incoming: true, status: 'accepted', messages: [] }

// Run the actual static café script against an in-memory shelf and event targets.
// No database, camera, network, browser storage or user credentials are involved.
async function room(query: string, content = {}) {
  const nodes = new Map<string, ReturnType<typeof makeNode>>()
  function makeNode() {
    return {
      dataset: {},
      innerHTML: '',
      textContent: '',
      lastChild: {},
      value: '',
      min: '18',
      max: '31',
      open: false,
      showModal() {
        this.open = true
      },
      close() {
        this.open = false
      },
      classList: { toggle: vi.fn() },
      addEventListener: vi.fn(),
      focus: vi.fn(),
      setAttribute: vi.fn(),
      replaceChildren: vi.fn(),
      querySelectorAll: () => [],
      querySelector: () => makeNode(),
      oninput(_e: object) {},
      dispatchEvent(_: Event) {
        this.oninput({ target: this })
      },
    }
  }
  const node = (id: string) => {
    if (!nodes.has(id)) nodes.set(id, makeNode())
    return nodes.get(id)!
  }
  const events = new Map<string, (e: object) => void>()
  const state = {
    mine: [],
    shelf: [{ id: cup.id, shape }],
    orders: [],
    gifts: [],
    letters: [],
    carried: null,
    ...content,
  }
  const storage = new Map<string, string>()
  const postMessage = vi.fn()
  const parent = { postMessage }
  const paint = vi.fn()
  const fetch = vi.fn(async () => ({
    ok: true,
    headers: { get: () => 'application/json' },
    json: async () => structuredClone(state),
  }))
  const setInterval = vi.fn((fn: () => void) => fn)
  const setTimeout = vi.fn((fn: () => void) => fn)
  const { crypto, tick } = cafeBrowser(() => 'unit-test')
  runInNewContext(cafe, {
    location: { search: query, origin: 'https://test.invalid' },
    URLSearchParams,
    Event,
    fetch,
    setInterval,
    setTimeout,
    clearInterval: vi.fn(),
    clearTimeout: vi.fn(),
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    },
    parent,
    window: { parent, addEventListener: vi.fn() },
    TextEncoder, crypto,
    Pottery: { paint, glazes: [], stamps: [] },
    document: {
      getElementById: node,
      querySelector: node,
      addEventListener: (k: string, f: () => void) => events.set(k, f),
    },
    matchMedia: () => ({ matches: true }),
    Math: Object.assign(Object.create(Math), { random: () => 0.01 }),
  })
  const click = async (cmd: string, id = '') => {
    events.get('click')?.({ target: { closest: () => ({ dataset: { cmd, id } }) } })
    await tick()
  }
  await tick()
  return {
    node,
    storage,
    fetch,
    postMessage,
    state,
    paint,
    click,
    html: () => node('screen').innerHTML,
    seen: () => JSON.parse(storage.get('poptown.receipts.bay') ?? '[]'),
    poll: async () => {
      setInterval.mock.calls[0][0]()
      await tick()
    },
    pour: () => setTimeout.mock.calls[0][0](),
  }
}

it.each(['?space=', '?space=%20', '?space=one&space=two', '?space=' + 'x'.repeat(49)])(
  'rejects %s before reading the shelf or creating an identity',
  async (query) => {
    const page = await room(query)
    expect(page.fetch).not.toHaveBeenCalled()
    expect(page.storage.size).toBe(0)
    expect(page.node('.world').innerHTML).toContain('房间名无效')
  },
)

it('shows a withdrawn link instead of substituting the first cup', async () => {
  const page = await room('?space=bay&cup=missing')
  expect(page.html()).toContain('这只杯子不在架上')
  expect(page.fetch).toHaveBeenCalledTimes(1)
})

it('also warns when an open shelf loses the selected cup on refresh', async () => {
  const page = await room('?space=bay&cup=monday')
  page.state.shelf = []
  await page.poll()
  expect(page.html()).toContain('这只杯子不在架上')
})

it('rechecks invitations before writing so a second tab cannot offer duplicate contact', async () => {
  const page = await room('?space=bay&view=box&receipt=monday', { orders: [order] })
  expect(page.html()).toContain('data-cmd="invite"')
  Object.assign(page.state, { letters: [{ ...letter, incoming: false, status: 'pending' }] })
  await page.click('invite')
  expect(page.html()).not.toContain('data-cmd="invite"')
  expect(page.html()).toContain('已发邀请')
})

it('updates all three dimensions on the wheel and reports its presence', async () => {
  const page = await room('?space=bay&view=make')
  for (const [id, min, max] of [
    ['belly', '19', '33'],
    ['tall', '38', '57'],
  ])
    Object.assign(page.node(id), { min, max })
  await page.click('shuffle')
  expect(page.paint.mock.calls.at(-1)?.[1]).toEqual({ ...shape, rim: 18, belly: 19, tall: 38 })
  expect(page.postMessage).toHaveBeenCalledWith({ type: 'cup:presence', detail: 'clay' }, 'https://test.invalid')
  await page.click('close')
  expect(page.postMessage).toHaveBeenCalledWith({ type: 'cup:presence', detail: 'coffee' }, 'https://test.invalid')
})

it('reports completed orders and does not offer a second invitation after contact ends', async () => {
  const page = await room('?space=bay', {
    orders: [order],
    letters: [{ ...letter, status: 'closed', incoming: false }],
  })
  await page.click('order')
  await page.click('brew', '0')
  expect(page.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'cup:ordered' }),
    'https://test.invalid',
  )
  page.pour()
  await page.click('unfold')
  expect(page.html()).toContain(cup.story)
  expect(page.html()).not.toContain('data-cmd="invite"')
  expect(page.html()).toContain('data-cmd="echo"')
})

it('really puts a borrowed cup down from the desk and the inbox, even with no cups of my own', async () => {
  for (const [query, cmd] of [
    ['&receipt=monday', 'return'],
    ['', 'putdown'],
  ]) {
    const page = await room('?space=bay&view=box' + query, { orders: [order], carried: { id: cup.id, shape } })
    expect(page.html()).toContain('放下随身杯')
    expect(page.html()).toContain('外形会随角色')
    await page.click(cmd, cup.id)
    expect(page.fetch).toHaveBeenCalledWith(
      '/cup-api?space=bay',
      expect.objectContaining({
        body: JSON.stringify({ action: 'carry', cupId: null, expectedCupId: cup.id }),
      }),
    )
  }
})

it('never marks unseen tabs, background updates or unopened conversation messages as read', async () => {
  const page = await room('?space=bay&view=box', { mine: [{ ...cup, uses: 1 }] })
  expect(page.seen()).toEqual(['monday-1'])
  Object.assign(page.state, {
    letters: [{ ...letter, messages: [{ id: 'first', body: '明天见', mine: false }] }],
    gifts: [{ id: 'box', incoming: true, shape, cupId: cup.id, status: 'claimed' }],
  })
  await page.poll()
  expect(page.seen()).toEqual(['monday-1'])
  await page.click('tab', 'letters')
  expect(page.seen()).toEqual(['monday-1', 'note-accepted'])
  expect(page.html()).toContain('1 条新消息')
  await page.click('table', 'note')
  expect(page.seen()).toEqual(['monday-1', 'note-accepted', 'first'])
  expect(page.node('log').innerHTML).toContain('明天见')
})
