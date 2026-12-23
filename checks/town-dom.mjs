// Optional no-socket integration run for restricted development machines.
// Use the regular React entry, real request handlers, SQLite, WS frames and
// Canvas2D. Layout, native device input and GPU timing require Chrome separately.
import './streams.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { setTimeout as delay } from 'node:timers/promises'
import { createSite } from '../server/site.mjs'
import { WebSocket } from 'ws'

const load = createRequire(resolve(process.env.POPTOWN_DOM_DIR || '.', 'package.json'))
const { JSDOM } = load('jsdom')
const { Image, Path2D, DOMMatrix, createCanvas } = load('@napi-rs/canvas')
assert.ok(
  vm.SourceTextModule,
  'Run node --experimental-vm-modules checks/town-dom.mjs after building the app.',
)
const dir = mkdtempSync(join(tmpdir(), 'pt-dom-'))
const site = createSite({ dbFile: join(dir, 'town.sqlite'), craftFile: join(dir, 'crafts.json') })
site.server.listen(0, '127.0.0.1')
await once(site.server, 'listening')
const origin = 'http://127.0.0.1:' + site.server.address().port
const sessions = new Set()
const failures = []
// Load the deployed entry and its lazy chunks through the same site as the APIs.
// DOM emulation has no module loader. Each visitor gets its own import cache.
async function resource(url) {
  assert.equal(new URL(url).origin, origin)
  const response = await fetch(url)
  assert.equal(response.status, 200, url)
  return response.text()
}
async function startPage(dom) {
  const ctx = dom.getInternalVMContext(),
    w = dom.window,
    d = w.document
  const modules = new Map()
  const resolveModule = (specifier, parent) => {
    const url = new URL(specifier, parent.identifier).href
    if (!modules.has(url))
      modules.set(
        url,
        resource(url).then(
          (code) =>
            new vm.SourceTextModule(code, {
              context: ctx,
              identifier: url,
              initializeImportMeta(meta) {
                meta.url = url
              },
              importModuleDynamically: run,
            }),
        ),
      )
    return modules.get(url)
  }
  let queue = Promise.resolve()
  function run(specifier, parent) {
    const task = queue.then(async () => {
      const mod = await resolveModule(specifier, parent)
      if (mod.status === 'unlinked') await mod.link(resolveModule)
      if (mod.status === 'linked') await mod.evaluate()
      if (mod.status === 'errored') throw mod.error
      return mod
    })
    queue = task.then(
      () => {},
      () => {},
    )
    return task
  }
  async function style(link) {
    try {
      const css = await resource(link.href)
      assert.ok(css.length > 0)
      const el = d.createElement('style')
      el.textContent = css
      d.head.append(el)
      link.dispatchEvent(new w.Event('load'))
    } catch (error) {
      failures.push(error.message)
      link.dispatchEvent(new w.Event('error'))
    }
  }
  const links = new w.MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.addedNodes) if (node.rel === 'stylesheet') void style(node)
  })
  links.observe(d.head, { childList: true })
  await Promise.all([...d.querySelectorAll('link[rel=stylesheet]')].map(style))
  await run(d.querySelector('script[type=module]').src, { identifier: w.location.href })
}

async function page(user, width, height, query = '', storage = {}) {
  const dom = new JSDOM(await resource(origin + '/town?space=flow&lang=zh' + query), {
    url: origin + '/town?space=flow&lang=zh' + query,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  })
  const w = dom.window,
    d = w.document
  sessions.add(w)
  for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v)
  w.localStorage.setItem('poptown.cup.token', user)
  const errors = []
  w.addEventListener('error', (e) => {
    errors.push(e.error || e.message)
    e.preventDefault()
  })
  Object.defineProperty(w.crypto, 'subtle', { value: crypto.subtle })
  const sockets = []
  const packets = []
  const residents = []
  const saved = new WeakMap()
  const canvas = w.HTMLCanvasElement.prototype
  function bitmap(el) {
    const b = saved.get(el)
    if (b && b.width === el.width && b.height === el.height) return b
    const data = createCanvas(el.width, el.height)
    const ctx = data.getContext('2d'),
      draw = ctx.drawImage.bind(ctx)
    // Record the drawn foot anchors, then send ordinary taps to visible residents.
    const oval = ctx.ellipse.bind(ctx)
    ctx.ellipse = (x, y, rx, ry, ...rest) => {
      if (rx === 17 && ry === 4 && el.matches('main.west canvas')) {
        const m = ctx.getTransform()
        const point = { x: m.e / el.width, y: (m.f - 21 * Math.abs(m.d)) / el.height }
        if (point.x > 0.08 && point.y > 0.16 && point.x < 0.92 && point.y < 0.85) residents.push(point)
      }
      return oval(x, y, rx, ry, ...rest)
    }
    ctx.drawImage = (src, ...args) => draw(src instanceof w.HTMLCanvasElement ? bitmap(src) : src, ...args)
    saved.set(el, data)
    return data
  }
  for (const prop of ['width', 'height']) {
    const desc = Object.getOwnPropertyDescriptor(canvas, prop)
    Object.defineProperty(canvas, prop, {
      ...desc,
      set(value) {
        desc.set.call(this, value)
        if (saved.has(this)) saved.get(this)[prop] = value
      },
    })
  }
  canvas.getContext = function (type) {
    return type === '2d' ? bitmap(this).getContext('2d') : null
  }
  Object.defineProperties(canvas, {
    clientWidth: {
      get() {
        return width
      },
    },
    clientHeight: {
      get() {
        return height
      },
    },
  })
  canvas.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width,
    height,
    bottom: height,
    right: width,
  })
  canvas.setPointerCapture = canvas.releasePointerCapture = () => {}
  w.HTMLElement.prototype.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {}
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }
  let serial = 0,
    now = w.performance.now()
  const frames = new Map()
  Object.assign(w, {
    innerWidth: width,
    innerHeight: height,
    Headers,
    Request,
    Response,
    TextEncoder,
    TextDecoder,
    structuredClone,
    AbortController,
    AbortSignal,
    Path2D,
    DOMMatrix,
    Image: class extends Image {
      set src(src) {
        const url = new URL(src, origin)
        assert.equal(url.origin, origin)
        assert.ok(url.pathname.startsWith('/assets/'))
        super.src = readFileSync('dist' + url.pathname)
      }
      get src() {
        return super.src
      }
    },
    WebSocket: class extends WebSocket {
      constructor(url) {
        super(url, { origin })
        sockets.push(this)
        this.on('message', (message) => packets.push(JSON.parse(message)))
      }
    },
    fetch: async (input, options = {}) => {
      const url = new URL(input, origin)
      assert.equal(url.origin, origin)
      const response = await fetch(url, options)
      if (!response.ok) failures.push(url.pathname + ' ' + response.status)
      return response
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame(cb) {
      frames.set(++serial, cb)
      return serial
    },
    cancelAnimationFrame(n) {
      frames.delete(n)
    },
  })
  await startPage(dom)
  async function tick(n = 1) {
    for (let k = 0; k < n; k++) {
      if (errors.length) throw errors[0]
      residents.length = 0
      now += 50
      for (const [id, fn] of [...frames]) if (frames.delete(id)) fn(now)
      await delay(2)
    }
  }
  async function until(check, description, limit = 360) {
    for (let i = 0; i < limit; i++) {
      await tick()
      const value = check()
      if (value) return value
    }
    throw Error(description + ' | ' + d.body.textContent.slice(0, 440))
  }
  const one = (sel) => d.querySelector(sel)
  const wait = (sel) => until(() => one(sel), sel)
  const visible = (el) => !el.disabled && !el.closest('[hidden],dialog:not([open])')
  const click = async (sel, pattern) => {
    const el = await until(
      () =>
        [...d.querySelectorAll(sel)].find((el) => visible(el) && (!pattern || pattern.test(el.textContent))),
      sel + ' ' + pattern,
    )
    el.click()
    await tick(2)
  }
  function key(code, kind = 'keydown') {
    w.dispatchEvent(
      new w.KeyboardEvent(kind, {
        key: code === 'Escape' ? code : code.slice(-1),
        code,
        bubbles: true,
        cancelable: true,
      }),
    )
  }
  function pointer(selector, type, x, y) {
    const el = one(selector)
    el.dispatchEvent(
      new w.PointerEvent(type, {
        isPrimary: true,
        pointerType: 'touch',
        pointerId: 7,
        clientX: x * width,
        clientY: y * height,
        bubbles: true,
        button: 0,
      }),
    )
  }
  const set = (el, value) => {
    el.value = value
    el.dispatchEvent(new w.Event('change', { bubbles: true }))
  }
  const close = () => {
    for (const socket of sockets) {
      socket.onclose = null
      socket.terminate()
    }
    w.close()
    sessions.delete(w)
  }
  return { tick, wait, until, click, one, key, pointer, set, close, packets, sockets, bitmap, w, residents }
}

const owner = randomUUID(),
  guest = randomUUID()
async function request(user, action, place = '') {
  const response = await fetch(origin + '/world-api?space=flow&place=' + place, {
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + user },
    method: action ? 'POST' : 'GET',
    body: action && JSON.stringify(action),
  })
  assert.equal(response.status, 200)
  return response.json()
}
try {
  const rule = {
    site: 'coffee',
    game: 'gallery',
    theme: 'sun',
    medium: 'text',
    title: '海风小屋',
    prompt: '留下你的故事',
    at: 0,
    hours: 3,
    cycle: 'always',
  }
  const id = (await request(owner, { action: 'open', rule })).detail.id
  const a = await page(owner, 960, 540)
  await a.wait('main.west:not([hidden]) .eye-toggle:not(:disabled)')
  await a.until(() => a.packets.some((m) => m.type === 'welcome'), 'live handshake')
  console.log('PASS React startup, scene and WS welcome')
  await a.until(() => a.residents.length, 'resident images')
  for (const { x, y } of [...a.residents].reverse()) {
    a.pointer('.west canvas', 'pointerdown', x, y)
    a.pointer('.west canvas', 'pointerup', x, y)
    await a.tick(2)
    if (a.one('dialog[open]')) break
  }
  await a.click('dialog button', /今天有什么安排/)
  await a.click('dialog button', /聊聊/)
  await a.click('dialog button', /约杯/)
  await a.until(() => !a.one('dialog[open]'), 'start meeting')
  await a.until(
    () =>
      Object.entries(a.w.localStorage).some(
        ([key, value]) => key.startsWith('poptown.town.residents.') && value.includes('"outings":1'),
      ),
    'shared drink recorded',
    1050,
  )
  await a.click('.day-letter')
  await a.until(() => a.one('dialog[open]')?.textContent.includes('认识的镇民'), 'journal entry')
  assert.match(a.one('dialog[open]').textContent, /一起去过/)
  console.log('PASS NPC plans, relationships, full rendezvous and journal')
  await a.click('dialog .pt-modal-close')
  await a.click('.eye-toggle')
  await a.wait('[data-view=eye]')
  await a.tick(8)
  a.key('KeyV')
  await a.wait('[data-view=map]')
  await a.click('.west-tools [aria-expanded=false]')
  a.set(await a.wait('.west-settings select'), 'autumn')
  a.set(a.one('.west-settings label:nth-child(2) select'), 'rain')
  await a.click('.district-version')
  await a.wait('[data-edition=classic] .eye-toggle:not(:disabled)')
  await a.click('.west-tools [aria-expanded=false]')
  await a.click('.district-version')
  await a.wait('[data-edition=current] .eye-toggle:not(:disabled)')
  console.log('PASS camera switch, weather selection and district rollback/recovery')
  await a.click('.west-tools [aria-expanded=false]')
  await a.click('.street-destinations button', /咖啡/)
  await a.wait('.indoor:not([hidden])')
  await a.tick(10)
  a.pointer('.indoor canvas', 'pointerdown', 0.2, 0.43)
  await a.until(() => a.one('.indoor footer').textContent.includes('水珠'), 'water plant')
  await a.click('.indoor header button', /切换店铺/)
  await a.click('dialog button', /海风小屋/)
  await a.click('.indoor header button', /布置/)
  await a.click('.decor-swatches button[data-palette=indigo]')
  a.set(a.one('.decor-plan select'), 'lamp')
  await a.click('.shop-decor .primary')
  await a.until(() => !a.one('.shop-decor'), 'save decor')
  const updated = (await request(guest, null, id)).detail
  assert.equal(updated.decor.palette, 'indigo')
  assert.deepEqual(updated.decor.furniture[0], { slot: 0, kind: 'lamp' })
  console.log('PASS indoor walk, water plant, switch shop, save decor, second identity reads it')
  await a.click('.indoor-use')
  await a.wait('dialog[open] .lv-panorama')
  const b = await page(guest, 390, 844, '&place=' + id)
  await b.wait('dialog[open] .lv-panorama')
  await b.until(() => b.packets.some((m) => m.type === 'room' && m.people.length === 2), 'two live players')
  await b.click('dialog button', /走进这家店/)
  await b.wait('.indoor:not([hidden])')
  await b.tick(10)
  assert.equal(b.one('.indoor strong').textContent, rule.title)
  assert.ok(!b.one('.indoor header').textContent.includes('布置'))
  b.pointer('.indoor canvas', 'pointerdown', 0.2, 0.4)
  await b.until(() => b.one('.indoor footer').textContent.includes('灯熄了'), 'guest can use owner lamp')
  b.key('Escape')
  await b.wait('main.west:not([hidden])')
  b.pointer('.west canvas', 'pointerdown', 0.5, 0.56)
  b.pointer('.west canvas', 'pointermove', 0.7, 0.72)
  await b.tick(10)
  b.pointer('.west canvas', 'pointercancel', 0.7, 0.72)
  const pos = b.one('.west-map span').style.cssText
  await b.tick(6)
  assert.equal(b.one('.west-map span').style.cssText, pos)
  console.log('PASS two players, shop link, visitor lamp, keyboard exit and touch cancellation')
  b.w.dispatchEvent(new b.w.Event('offline'))
  await b.until(() => b.sockets[0].readyState === WebSocket.CLOSED, 'offline')
  b.w.dispatchEvent(new b.w.Event('online'))
  await b.until(() => b.packets.filter((m) => m.type === 'welcome').length > 1, 'reconnected', 500)
  await b.until(
    () => b.packets.filter((m) => m.type === 'room' && m.people.length === 2).length > 1,
    'rejoined',
  )
  for (const [district, zone, building] of [
    [/溪畔工坊/, 'commons', /图书馆/],
    [/竹泉山谷/, 'valley', /冥想堂/],
  ]) {
    await b.click('.west-tools [aria-expanded=false]')
    await b.click('.street-destinations button', district)
    await b.wait('[data-district=' + zone + '] .eye-toggle:not(:disabled)')
    await b.click('.west-tools [aria-expanded=false]')
    await b.click('.street-destinations button', building)
    await b.wait('.indoor:not([hidden])')
    await b.click('.room-primary')
    if (zone === 'commons') {
      await b.wait('.room-dock[data-act=read]')
      b.pointer('.indoor canvas', 'pointerdown', 226 / 816, 385 / 612)
      await b.until(() => b.w.localStorage.getItem('bay.book.0') === '2', 'turn page from chair')
      assert.equal(b.w.localStorage.getItem('bay.book.0'), '2')
    } else {
      await b.wait('.room-dock[data-act=breathe]')
      b.pointer('.indoor canvas', 'pointerdown', 408 / 816, 225 / 612)
      await b.tick(88)
      assert.ok(b.one('.room-dock[data-act=breathe]'))
      await b.until(() => b.one('.room-dock').textContent.includes('呼气'), 'guided breath')
    }
    assert.equal(b.one('dialog[open]'), null)
    b.key('KeyE')
    await b.until(() => !b.one('.room-dock'), 'stand up without leaving')
    await b.click('.indoor-use')
    await b.wait('dialog[open]')
    await b.click('dialog .pt-modal-close')
    await b.wait('.indoor:not([hidden])')
    await b.click('.indoor header button', /离开/)
    await b.wait('main.west:not([hidden])')
  }
  console.log('PASS disconnect, automatic rejoin, crossing all districts, library and meditation activities')
  const storage = { ...a.w.localStorage }
  a.close()
  b.close()
  const back = await page(owner, 860, 480, '', storage)
  await back.wait('.eye-toggle:not(:disabled)')
  await back.click('.day-letter')
  await back.until(() => back.one('dialog[open]')?.textContent.includes('一起去过'), 'revisit memory')
  back.close()
  const direct = await page(guest, 844, 390, '&play=library')
  await direct.wait('dialog[open]')
  assert.ok(!direct.one('.indoor'))
  direct.close()
  console.log('PASS retained memories after reload and direct activity links')
  // A second visitor can choose a free computer or join the first
  // visitor's end time. The server, not the local simulation, owns seats.
  const office = async (token) => {
    const visitor = await page(token, 390, 844, '&trail=office')
    await visitor.click('dialog[open] .pt-modal-close')
    await visitor.wait('[data-district=commons] .eye-toggle:not(:disabled)')
    await visitor.click('.west-tools [aria-expanded=false]')
    await visitor.click('.street-destinations button', /共享办公室/)
    await visitor.wait('.indoor[data-room=office]:not([hidden])')
    await visitor.tick(6)
    return visitor
  }
  const host = await office(owner)
  host.pointer('.indoor canvas', 'pointerdown', 408 / 816, 211 / 612)
  const input = await host.wait('.room-dock[data-act=plan] input')
  Object.getOwnPropertyDescriptor(host.w.HTMLInputElement.prototype, 'value').set.call(input, '读两页')
  input.dispatchEvent(new host.w.Event('input', { bubbles: true }))
  await host.click('.room-dock button', /钉上去/)
  await host.wait('.room-note button')
  host.pointer('.indoor canvas', 'pointerdown', 622 / 816, 425 / 612)
  await host.wait('.room-dock[data-act=work]')
  await host.click('.room-note button', /读两页/)
  await host.wait('.room-note [aria-pressed=true]')
  await host.click('.room-dock button', /^5 分钟/)
  const timer = (visitor) => JSON.parse(visitor.w.sessionStorage.getItem('poptown.desk.flow.timer'))
  await host.until(() => timer(host)?.desk === 3, 'chosen desk')
  const partner = await office(guest)
  partner.pointer('.indoor canvas', 'pointerdown', 622 / 816, 425 / 612)
  await partner.click('.room-dock button', /一起收工/)
  await partner.until(() => timer(partner)?.end === timer(host).end, 'joined timer')
  assert.notEqual(timer(partner).desk, timer(host).desk)
  assert.equal(partner.w.sessionStorage.getItem('poptown.desk.flow.notes'), null)
  assert.ok(!JSON.stringify(partner.packets).includes('读两页'))
  await host.until(
    () =>
      host.packets.some(
        (m) => m.type === 'room' && m.people.filter((p) => p.end === timer(host).end).length === 2,
      ),
    'both focusing',
  )
  host.key('Escape')
  await host.until(() => !host.one('.room-dock'), 'leave the desk')
  assert.ok(timer(host).end > Date.now())
  assert.equal(host.one('dialog[open]'), null)
  await partner.click('.room-dock button', /结束专注/)
  await partner.until(() => !timer(partner), 'end one timer')
  assert.ok(timer(host).end > Date.now())
  host.close()
  partner.close()
  console.log('PASS live office desks, synchronous focus, independent leave and end')
  assert.deepEqual(failures, [])
} finally {
  for (const w of sessions) w.close()
  await site.shutdown()
  rmSync(dir, { recursive: true, force: true })
}
