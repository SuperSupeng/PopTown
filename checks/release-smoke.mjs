import { version } from '../shared/version.mjs'
import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
import { once } from 'node:events'
import { join, basename, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
// Run against a freshly built, trusted local release. Extract outside this
// checkout so missing runtime dependencies cannot resolve from node_modules.
const archive = process.argv[2]
assert.equal(process.argv.length, 3, 'Supply one local Node release archive')
const sum = createHash('sha256').update(readFileSync(archive)).digest('hex')
assert.equal(readFileSync(archive + '.sha256', 'utf8').trim(), sum + '  ' + basename(archive))
const tmp = mkdtempSync(join(tmpdir(), 'poptown-runtime-'))
let site, base
try {
  execFileSync('tar', ['-xzf', process.argv[2], '-C', tmp])
  const root = join(tmp, 'PopTown')
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, version)
  assert.equal(basename(archive), 'PopTown-v' + version + '-node-' + sum.slice(0, 12) + '.tar.gz')
  const vendor = readdirSync(join(root, 'dist/cup/hands/vendor')).sort()
  assert.deepEqual(vendor, ['LICENSE', 'NOTICE.md'])
  assert.ok(existsSync(join(root, 'scripts/prepare-vision.mjs')))
  const guides = readdirSync(join(root, 'docs')).sort()
  assert.deepEqual(guides, ['BACKUP.md', 'DEPLOYMENT.md', 'HARBOR.md', 'LIVING_WORLD.md', 'REMOTE.md'])
  for (const name of ['README.md', ...guides.map((guide) => 'docs/' + guide)]) {
    const text = readFileSync(join(root, name), 'utf8')
    for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|#)/i.test(href)) continue
      assert.ok(existsSync(join(root, dirname(name), href.split(/[?#]/)[0])), name + ' links to ' + href)
    }
  }
  const { createSite } = await import(pathToFileURL(join(root, 'server/site.mjs')))
  const config = {
    dist: join(root, 'dist'),
    dbFile: join(tmp, 'new.sqlite'),
    craftFile: join(tmp, 'crafts.json'),
  }
  const launch = async () => {
    site = createSite(config)
    site.server.listen(0, '127.0.0.1')
    await once(site.server, 'listening')
    base = 'http://127.0.0.1:' + site.server.address().port
  }
  const owner = randomUUID(),
    maker = randomUUID(),
    guest = randomUUID()
  const req = async (path, token, body) => {
    const r = await fetch(base + path, {
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    })
    const json = await r.json()
    assert.equal(r.status, 200, path)
    return json
  }
  await launch()
  assert.equal((await req('/readyz')).version, version)
  for (const path of [
    '/',
    '/remote',
    '/window',
    '/screen?space=weekend',
    '/town?living=street',
    '/assets/poptown-scout/SKILL.md',
    '/cup/fabricate.js',
    '/cup/qr.js',
    '/cup/receipt.js',
  ]) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200, path)
    assert((await res.text()).length > 60)
  }
  for (const path of [
    '/.private/notes.md',
    '/server/site.mjs',
    '/docs/DEPLOYMENT.md',
    '/shared/routes.mjs',
  ]) {
    assert.equal((await fetch(base + path)).status, 404, path)
  }
  const place = '/world-api?space=weekend'
  const rule = {
    title: '海风唱片',
    prompt: '补一段旋律',
    game: 'relay',
    site: 'vinyl',
    medium: 'tune',
    cycle: 'always',
    hours: 2,
    at: 0,
    theme: 'sea',
  }
  const id = (await req(place, owner, { action: 'open', rule })).detail.id
  const cells = Array(16).fill(5)
  const parent = (await req(place, maker, { action: 'put', id, cells, text: 'first' })).detail.items[0]
  const child = (await req(place, guest, { action: 'put', id, cells, text: 'second', parent: parent.id }))
    .detail.items[0]
  await req(place, maker, { action: 'home', pins: [child.id], title: '窗边', visible: true, theme: 'tea' })
  const { issued } = await req(place, maker, { action: 'issue' })
  assert(issued)
  await site.shutdown()
  await launch()
  const state = await req(place, maker)
  assert.equal(state.home.pins[0].text, 'second')
  assert.equal(state.inbox[0].item, child.id)
  assert.equal((await req('/wall-api?space=weekend')).latest[0].text, 'second')
  assert.equal((await req('/wall-api?space=another')).latest.length, 0)
  assert.equal(
    (await req('/scout-mcp?space=weekend', issued, { id: 1, jsonrpc: '2.0', method: 'tools/list' })).result
      .tools.length,
    5,
  )
  await req(place, maker, { action: 'read', id, item: child.id })
  assert.equal((await req(place + '&place=' + id, owner)).detail.impact.returned, 1)
  console.log(
    'PASS extracted Node release, 9 public resources, 3 identities, HTTP, SQLite restart, home, relay return, MCP and room isolation',
  )
} finally {
  await site?.shutdown()
  rmSync(tmp, { recursive: true, force: true })
}
