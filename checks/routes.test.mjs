import assert from 'node:assert/strict'
import test from 'node:test'
import entry from '../cloudflare/pages/entry.js'
import { isPage, isCloudRequest, roomHttp, isRoomRequest, isSocket } from '../shared/routes.mjs'

test('every room endpoint reaches the bound backend and retains its query', async () => {
  const services = [...roomHttp, '/bay-live', '/api/health', '/ws', '/readyz', '/llms.txt', '/agent-skill.md']
  assert.equal(new Set(services).size, services.length)
  for (const path of services) {
    const request = new Request('https://town.test' + path + '?space=river')
    assert.equal(isRoomRequest(path), roomHttp.includes(path) || path === '/bay-live', path)
    assert.equal(isSocket(path), ['/bay-live', '/ws'].includes(path), path)
    const response = await entry.fetch(request, { TOWN_BACKEND: { fetch: (req) => new Response(req.url) } })
    assert.equal(await response.text(), request.url)
  }
})

test('Pages rejects operator-only paths, private files and unknown routes before dispatch', async () => {
  for (const path of [
    '/mcp',
    '/api/agent/checkin',
    '/.private/notes.md',
    '/world-api/',
    '/town/nested',
    '/window//',
  ]) {
    assert.equal(isPage(path), false, path)
    assert.equal(isCloudRequest(path), false, path)
    const res = await entry.fetch(new Request('https://town.test' + path), {})
    assert.equal(res.status, 404, path)
  }
  for (const path of ['/', '/index.html', '/main', '/town/', '/screen', '/west', '/remote/', '/window'])
    assert.equal(isPage(path), true, path)
})
