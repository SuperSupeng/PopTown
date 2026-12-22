import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

// Exercise the same Request implementation and compatibility date as production.
// All outbound calls terminate inside the test runtime, with no listening socket.
test('Workers can construct a login request and refuse to forward it on redirect', (t) => {
  const require = createRequire(import.meta.url)
  const wrangler = createRequire(require.resolve('wrangler/package.json'))
  const { compatibility_date, compatibility_flags } = JSON.parse(
    readFileSync(new URL('../worker/wrangler.jsonc', import.meta.url), 'utf8'),
  )
  const work = mkdtempSync(join(tmpdir(), 'poptown-mail-'))
  t.after(() => rmSync(work, { recursive: true, force: true }))
  copyFileSync(new URL('../server/account-mail.mjs', import.meta.url), join(work, 'account-mail.mjs'))
  writeFileSync(join(work, 'test.mjs'), `
    import { accountMail } from './account-mail.mjs'
    import assert from 'node:assert/strict'
    export default {
      async test() {
        const mail = accountMail({
          POPTOWN_IDENTITY_KEY: '1'.repeat(64), RESEND_API_KEY: 'test',
          POPTOWN_MAIL_FROM: 'noreply@example.org',
        })
        const message = { email: 'test@example.org', code: '000123', lang: 'zh', challenge: 'test' }
        await mail.send(message)
        await assert.rejects(mail.send({ ...message, challenge: 'redirect' }))
      },
    }
  `)
  writeFileSync(join(work, 'provider.mjs'), `
    export default {
      async fetch(request) {
        if (request.url !== 'https://api.resend.com/emails') return new Response('unexpected redirect')
        if (request.headers.get('Idempotency-Key') === 'pt-login-redirect')
          return Response.redirect('https://example.org/redirected', 307)
        if (request.method !== 'POST' || !(await request.json()).html.includes('000123'))
          return new Response(null, {status: 400})
        return Response.json({ id: 'test' })
      },
    }
  `)
  const config = join(work, 'tests.capnp')
  writeFileSync(config, `
    using Workerd = import "/workerd/workerd.capnp";
    const config :Workerd.Config = (services = [
      (name = "mail", worker = (
        modules = [(name = "test.mjs", esModule = embed "test.mjs"),
                   (name = "account-mail.mjs", esModule = embed "account-mail.mjs")],
        globalOutbound = "provider",
        compatibilityDate = ${JSON.stringify(compatibility_date)},
        compatibilityFlags = ${JSON.stringify(compatibility_flags)}
      )),
      (name = "provider", worker = (
        modules = [(name = "provider.mjs", esModule = embed "provider.mjs")],
        compatibilityDate = ${JSON.stringify(compatibility_date)}
      ))
    ]);
  `)
  execFileSync(wrangler('workerd').default, ['test', config], { stdio: 'pipe', timeout: 15000 })
})
