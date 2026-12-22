// Read only. No mail requests, sign-in, or test posts on deployed rooms.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { version } from '../shared/version.mjs'
import { WebSocket } from 'ws'
import { once } from 'node:events'

const url = new URL(process.argv[2])
assert.ok(url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1'))
assert.equal(url.href, url.origin + '/')
const { origin } = url
const commit = process.argv.find((arg) => arg.startsWith('--commit='))?.slice(9)
if (commit !== undefined) assert.match(commit, /^(?:[0-9a-f]{40}|local)$/)
async function get(path, extra = {}) {
  const r = await fetch(origin + path, {
    headers: { Origin: origin, ...extra },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  assert.equal(r.status, 200, path + ' status ' + r.status)
  if (commit && (path === '/readyz' || path.startsWith('/town?')))
    assert.equal(r.headers.get('x-poptown-commit'), commit, path + ' serving a different commit')
  return r
}
async function json(path, headers) {
  const r = await get(path, headers)
  assert.match(r.headers.get('cache-control') || '', /no-store/)
  return r.json()
}

async function verify() {
  const ready = await json('/readyz')
  assert.ok(ready.ok && ready.store === 'ready', 'Storage unavailable')
  assert.ok(!['failed', 'pending'].includes(ready.recovery), 'Recovery check incomplete')
  if (process.argv.includes('--recovery')) assert.equal(ready.recovery, 'verified')
  const health = await json('/api/health')
  assert.ok(health.ok && health.version === ready.version, 'Inconsistent backend')
  if (process.argv.includes('--release')) assert.equal(ready.version, version)
  if (process.argv.includes('--mail')) {
    const options = await json('/account-api', { Authorization: 'Bearer ' + randomUUID() })
    assert.ok(options.enabled && !options.claimed, 'Login configuration unavailable')
  }
  const page = await get('/town?lang=zh')
  assert.match(page.headers.get('content-security-policy') || '', /frame-ancestors 'self'/)
  const asset = (await page.text()).match(/src="(\/assets\/index-[\w-]+\.js)"/)?.[1]
  assert.ok(asset, 'Missing script')
  const script = await get(asset)
  assert.match(script.headers.get('content-type') || '', /javascript/)
  await script.body.cancel()
  // Stop after the upgrade. Do not announce a player, send messages or create a named room.
  const ws = new WebSocket(origin.replace(/^http/, 'ws') + '/bay-live', { origin, handshakeTimeout: 12000 })
  try {
    await once(ws, 'open')
    ws.close()
    await once(ws, 'close', { signal: AbortSignal.timeout(5000) })
  } finally {
    ws.terminate()
  }
  console.log('PASS storage, API, entry script, CSP and WebSocket, version', ready.version)
}
for (let i = 0; i < 3; i++) {
  try {
    await verify()
    break
  } catch (error) {
    if (i === 2) throw error
    await new Promise((resolve) => setTimeout(resolve, 5000 * (i + 1)))
  }
}
