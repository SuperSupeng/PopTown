import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createPopTownRuntime } from '../server/town-runtime.mjs'
import { createCupAPI } from '../server/cup-api.mjs'

const tool = 'poptown_find_trail'
let dir: string
let filename: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'poptown-mcp-'))
  filename = join(dir, 'relay.sqlite')
  vi.stubEnv('POPTOWN_CUP_DB', filename)
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true, force: true })
})

function rpc(args: object) {
  return { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }
}

it('lists a credential-free read-only discovery tool and never creates a database on a fresh town', () => {
  const runtime = createPopTownRuntime()
  const tools = runtime.handleMcpCall({ id: 0, method: 'tools/list' }).result?.tools
  expect(tools?.find((t) => t.name === tool)).toMatchObject({
    annotations: { readOnlyHint: true, destructiveHint: false },
    inputSchema: { additionalProperties: false },
  })
  const call = (args: object) => JSON.parse(runtime.handleMcpCall(rpc(args)).result?.content?.[0].text ?? '{}')
  expect(call({})).toEqual({ ok: true, finding: null })
  for (const invalid of [
    { place: 'other' },
    { space: 'other' },
    { keyword: 'x'.repeat(41) },
    { token: randomUUID() },
    { agentToken: randomUUID() },
  ]) {
    expect(call(invalid).ok).toBe(false)
  }
  expect(readdirSync(dir)).toEqual([])
  expect(runtime.getSnapshot().stats.connectedAgents).toBe(0)
})

it('finds one live default-room relay via MCP, preserving links without exposing credentials or non-public records', async () => {
  const runtime = createPopTownRuntime()
  const api = createCupAPI(filename)
  const server = createServer((req, res) =>
    api.middleware(req, res, () => {
      void runtime.handleApi(req, res)
    }),
  )
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
  const owner = randomUUID()
  const submit = async (path: string, body: object) => {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + owner },
      body: JSON.stringify(body),
    })
    expect(res.ok).toBe(true)
    return res.json()
  }
  const discover = async (args: object) => {
    const res = await fetch(base + '/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rpc(args)),
    })
    expect(res.ok).toBe(true)
    return JSON.parse((await res.json()).result.content[0].text)
  }
  const work = {
    action: 'post',
    title: 'Wind by the bay',
    text: '今晚有海风',
    from: 'pier',
    to: 'library',
    kind: 'note',
    author: '签名',
    data: { notes: [1, 2], extra: '不可见' },
  }
  try {
    await submit('/cup-api?space=town', {
      action: 'create',
      name: '海风',
      shape: { rim: 24, belly: 26, tall: 40, glaze: 2, stamp: 0 },
      story: '杯底私信',
      mode: 2,
    })
    await submit('/trail-api?space=hidden', work)
    expect(await discover({ keyword: '海风' })).toEqual({ ok: true, finding: null })
    expect(await discover({ keyword: '杯底私信' })).toEqual({ ok: true, finding: null })
    const first = (await submit('/trail-api', work)).items[0]
    const second = (
      await submit('/trail-api', { ...work, from: 'coffee', title: 'Leaf', text: '一页纸', parentId: first.id })
    ).items[0]
    api.close()
    const before = readFileSync(filename)
    const time = statSync(filename).mtimeMs
    const expected = {
      id: first.id,
      from: work.from,
      to: work.to,
      title: work.title,
      text: work.text,
      href: '/town?space=town&trail=library&piece=' + first.id,
    }
    expect((await discover({ keyword: 'wINd', place: 'library' })).finding).toEqual(expected)
    expect((await discover({ place: 'pier' })).finding).toEqual(expected)
    expect((await discover({ keyword: '海风' })).finding).toEqual(expected)
    expect((await discover({ place: 'library' })).finding.id).toBe(second.id)
    expect((await discover({ keyword: '%' })).finding).toBeNull()
    expect((await discover({ keyword: '海风', place: 'coffee' })).finding).toBeNull()
    expect((await discover({ keyword: '签名' })).finding).toBeNull()
    expect((await discover({ keyword: '不可见' })).finding).toBeNull()
    expect(readFileSync(filename).equals(before)).toBe(true)
    expect(statSync(filename).mtimeMs).toBe(time)
    expect(readdirSync(dir)).toEqual(['relay.sqlite'])
    await submit('/trail-api', { action: 'remove', id: first.id })
    expect((await discover({ place: 'pier' })).finding).toBeNull()
    expect(runtime.getSnapshot().stats.connectedAgents).toBe(0)
  } finally {
    api.close()
    server.close()
    await once(server, 'close')
  }
})
