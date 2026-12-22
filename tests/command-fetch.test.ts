import { afterEach, expect, it, vi } from 'vitest'
import { commandFetch } from '../src/lib/commandFetch'

afterEach(() => vi.unstubAllGlobals())
function write(token: string, text: string) {
  return commandFetch('/world-api?space=town', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ action: 'put', text }),
  })
}
it('coalesces simultaneous submissions but assigns a fresh key to a later intentional repeat', async () => {
  const send = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ok: true }))
  vi.stubGlobal('fetch', send)
  const actor = crypto.randomUUID()
  const [a, b] = await Promise.all([write(actor, 'one'), write(actor, 'one')])
  expect(await a.json()).toEqual(await b.json())
  expect(send).toHaveBeenCalledTimes(1)
  await write(actor, 'one')
  expect(send).toHaveBeenCalledTimes(2)
  const keys = send.mock.calls.map(([, init]) => new Headers(init.headers).get('Idempotency-Key'))
  expect(keys.every(Boolean)).toBe(true)
  expect(keys[0]).not.toEqual(keys[1])
})

it('reuses the original key after an uncertain write, separated by identity and content', async () => {
  const keys: string[] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    keys.push(new Headers(init.headers).get('Idempotency-Key')!)
    expect(init.redirect).toBe('error')
    expect(init.referrerPolicy).toBe('no-referrer')
    if (keys.length === 1) throw Error('offline')
    return Response.json({ ok: true })
  })
  const a = crypto.randomUUID()
  await expect(write(a, 'hello')).rejects.toThrow('offline')
  await write(crypto.randomUUID(), 'hello')
  await write(a, 'different')
  await write(a, 'hello')
  expect(new Set(keys)).toHaveLength(3)
  expect(keys[0]).toBe(keys[3])
})
