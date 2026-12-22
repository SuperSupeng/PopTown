import { copyWeb } from './public-files.mjs'
import { build } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const pages = resolve(root, 'cloudflare/pages')
const out = resolve(pages, 'build')
const dist = resolve(root, 'dist')
const html = readFileSync(resolve(dist, 'controller/build.html'), 'utf8')
const hashes = Array.from(
  html.matchAll(/<script>([\s\S]*?)<\/script>/gi),
  ([, body]) =>
    "'sha256-" + createHash('sha256').update(body.replaceAll('\r\n', '\n')).digest('base64') + "'",
)
if (!hashes.length) throw Error('Controller script missing')
// Pages advanced mode receives a single module, including the same route
// contract as the private Worker. Never copy the repository into the output.
const bundle = await build({
  configFile: false,
  publicDir: false,
  envFile: false,
  build: {
    write: false,
    target: 'es2022',
    minify: false,
    lib: { entry: resolve(pages, 'entry.js'), formats: ['es'] },
  },
})
const [chunk] = bundle[0].output
if (bundle[0].output.length !== 1 || chunk.type !== 'chunk' || chunk.imports.length)
  throw Error('Pages entry must be a standalone module')
const worker = chunk.code.replace(/['"]__CONTROLLER_HASHES__['"]/, JSON.stringify(hashes.join(' ')))
if (!worker.includes(hashes[0])) throw Error('Missing controller CSP placeholder')
rmSync(out, { recursive: true, force: true })
copyWeb(dist, out)
writeFileSync(resolve(out, '_worker.js'), worker)
// Keep direct static assets off the Functions request path to save quota.
writeFileSync(
  resolve(out, '_routes.json'),
  JSON.stringify({
    version: 1,
    include: ['/*'],
    exclude: [
      '/assets/*',
      '/cup/art/*',
      '/cup/hands/*',
      '/cup/cafe.css',
      '/cup/cafe.js',
      '/cup/pottery.js',
      '/cup/qr.js',
      '/cup/receipt.js',
      '/cup/fabricate.js',
      '/controller/wing.svg',
      '/favicon.svg',
    ],
  }),
)
writeFileSync(
  resolve(out, '_headers'),
  [
    '/assets/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: same-origin',
    '/cup/art/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: same-origin',
    '/cup/hands/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: same-origin',
    '/cup/hands/vendor/*.wasm',
    '  Content-Type: application/wasm',
    '/cup/hands/vendor/*.mjs',
    '  Content-Type: text/javascript; charset=utf-8',
    '/cup/*.css',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: same-origin',
    '/cup/*.js',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: same-origin',
    '/controller/wing.svg',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: same-origin',
    '',
  ].join('\n'),
)
writeFileSync(
  resolve(out, '404.html'),
  '<!doctype html><meta charset="utf-8"><title>404</title><a href="/">返回小镇</a>',
)
console.log('Pages ready:', readdirSync(out, { recursive: true }).length, 'entries')
