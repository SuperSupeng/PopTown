import assert from 'node:assert/strict'
import test from 'node:test'
import forward from '../cloudflare/pages/forward.js'
import entry from '../cloudflare/pages/entry.js'

function mockEnv(extra = {}) {
  return {
    ASSETS: {
      async fetch() {
        return new Response('<html>ok</html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        })
      },
    },
    TOWN_BACKEND: {
      async fetch() {
        return Response.json({ ok: true })
      },
    },
    ...extra,
  }
}

test('Pages entry works on any HTTPS host when custom domain vars are unset (open-source forks)', async () => {
  const ok = await entry.fetch(new Request('https://fork-demo.pages.dev/town'), mockEnv())
  assert.equal(ok.status, 200)

  const redirect = await entry.fetch(new Request('http://fork-demo.pages.dev/town?space=river'), mockEnv())
  assert.equal(redirect.status, 308)
  assert.equal(redirect.headers.get('location'), 'https://fork-demo.pages.dev/town?space=river')
})

test('Pages entry enforces canonical domain and redirects pages.dev host when env vars are set', async () => {
  const env = mockEnv({
    POPTOWN_PUBLIC_DOMAIN: 'town.example.org',
    POPTOWN_PAGES_HOST: 'poptown-abc.pages.dev',
  })

  const ok = await entry.fetch(new Request('https://town.example.org/'), env)
  assert.equal(ok.status, 200)

  const fromPages = await entry.fetch(new Request('https://poptown-abc.pages.dev/town?lang=zh'), env)
  assert.equal(fromPages.status, 308)
  assert.equal(fromPages.headers.get('location'), 'https://town.example.org/town?lang=zh')

  const foreign = await entry.fetch(new Request('https://evil.example.net/'), env)
  assert.equal(foreign.status, 404)
})

test('living world, event wall, phone and scout are routed through their intended services', async () => {
  const env = mockEnv()
  for (const path of ['/window?space=river', '/remote', '/screen?space=river']) {
    const page = await entry.fetch(new Request('https://town.test' + path), env)
    assert.equal(page.status, 200)
    assert.match(page.headers.get('content-type'), /html/)
  }
  for (const path of ['/harbor-api', '/world-api', '/wall-api', '/scout-mcp']) {
    const url = 'https://town.test' + path
    assert.deepEqual(await (await entry.fetch(new Request(url), env)).json(), { ok: true })
    assert.equal(
      (await entry.fetch(new Request(url, { headers: { Origin: 'https://elsewhere.test' } }), env)).status,
      403,
    )
  }
})

test('Pages proxy keeps the canonical host and sends every route only to the bound Worker', async () => {
  const requests = []
  const env = {
    POPTOWN_PUBLIC_DOMAIN: 'town.example.org',
    POPTOWN_PAGES_HOST: 'fork.pages.dev',
    TOWN_BACKEND: {
      fetch(request) {
        requests.push(request)
        return new Response('ok')
      },
    },
  }
  const other = new Request('https://other.example.org/town')
  assert.equal((await forward.fetch(other, env)).status, 404)
  const redirect = await forward.fetch(new Request('https://fork.pages.dev/town?space=river'), env)
  assert.equal(redirect.headers.get('location'), 'https://town.example.org/town?space=river')
  assert.equal(requests.length, 0)
  for (const path of ['/town?space=river', '/assets/site.js', '/readyz', '/bay-live']) {
    const request = new Request('https://town.example.org' + path)
    assert.equal((await forward.fetch(request, env)).status, 200)
    assert.equal(requests.at(-1), request)
    assert.equal((await forward.fetch(request, {})).status, 503)
  }
})
