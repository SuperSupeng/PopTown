import { webFile } from '../shared/web-files.mjs'
import { version } from '../shared/version.mjs'
import { isPage, isSocket, isStreetHttp, roomHttp } from '../shared/routes.mjs'
// PopTown runs as one process. Only the built assets are public. All writable
// files live outside this tree, including the one database used by both worlds.
import { createServer } from 'node:http'
import { createHash, timingSafeEqual } from 'node:crypto'
import { createReadStream, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, relative, resolve, extname, sep } from 'node:path'
import { EventEmitter } from 'node:events'
import { pipeline } from 'node:stream'
import { createBrotliCompress, constants, createGzip } from 'node:zlib'
import { createPopTownRuntime } from './town-runtime.mjs'
import { attachBay } from './bay-room.mjs'
import { createCupAPI } from './cup-api.mjs'

const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.hex': 'application/octet-stream',
  '.py': 'text/plain',
  '.md': 'text/plain',
  '.txt': 'text/plain',
}
function fail(res, status, error) {
  if (res.headersSent) {
    res.destroy()
    return
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ error }))
}

function assets(root) {
  const files = new Map()
  // Index regular files only. Neither user paths nor symlinks are passed to fs at request time.
  function index(prefix) {
    for (const item of readdirSync(root + prefix, { withFileTypes: true })) {
      if (item.name.startsWith('.')) continue
      const key = prefix + '/' + item.name
      if (item.isDirectory()) {
        if (prefix || ['assets', 'cup', 'controller'].includes(item.name)) index(key)
        continue
      }
      if (!item.isFile() || !webFile(key.slice(1))) continue
      const type = types[extname(item.name)] ?? (item.name === 'LICENSE' && 'text/plain')
      if (!type) continue
      const { size, mtimeMs } = statSync(root + key)
      files.set(key, { type, size, etag: 'W/"' + size + '-' + Math.floor(mtimeMs) + '"' })
    }
  }
  index('')
  for (const key of [
    '/index.html',
    '/cup/index.html',
    '/controller/build.html',
    '/assets/town/empty-bay.webp',
  ]) {
    if (!files.has(key)) throw Error('Missing ' + key + ' — run pnpm build first')
  }
  const hashes = Array.from(
    readFileSync(root + '/controller/build.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/gi),
    (m) => "'sha256-" + createHash('sha256').update(m[1].replaceAll('\r\n', '\n')).digest('base64') + "'",
  )
  return (req, res, path) => {
    if (!['GET', 'HEAD'].includes(req.method)) return fail(res, 405, 'Method not allowed')
    const key = isPage(path) ? '/index.html' : path === '/cup/' ? '/cup/index.html' : path
    const file = files.get(key)
    if (!file) return fail(res, 404, 'Not found')
    const { type, size, etag } = file
    if (type === 'text/html') {
      const script = key === '/controller/build.html' ? hashes.join(' ') : "'wasm-unsafe-eval'"
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "base-uri 'none'",
          "frame-ancestors 'self'",
          "object-src 'none'",
          "script-src 'self' " + script,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "media-src 'self' blob:",
          "worker-src 'self' blob:",
          "connect-src 'self' " +
            (req.socket.encrypted ? 'wss://' : 'ws://') +
            req.headers.host +
            ' wss://' +
            req.headers.host,
          "form-action 'self'",
        ].join('; '),
      )
    }
    const compress = size > 1024 && (type.startsWith('text/') || /\.(svg|hex|wasm)$/.test(key))
    res.setHeader('Content-Type', type + (type.startsWith('text/') ? '; charset=utf-8' : ''))
    res.setHeader(
      'Cache-Control',
      /^\/assets\/[^/]+-[a-zA-Z0-9_-]{8,}\.(js|css)$/.test(key)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    )
    if (compress) res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('ETag', etag)
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304)
      res.end()
      return
    }
    const encodings = (req.headers['accept-encoding'] ?? '').split(',').map((v) => v.trim())
    const encoding = compress && ['br', 'gzip'].find((value) => encodings.includes(value))
    if (encoding) res.setHeader('Content-Encoding', encoding)
    else res.setHeader('Content-Length', size)
    if (/\.(py|hex)$/.test(key)) res.setHeader('Content-Disposition', 'attachment')
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    const input = createReadStream(root + key)
    const finished = (err) => {
      if (err && !res.destroyed) res.destroy()
    }
    if (!encoding) return pipeline(input, res, finished)
    const encoder =
      encoding === 'br'
        ? createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })
        : createGzip()
    pipeline(input, encoder, res, finished)
  }
}

function accessMatches(header, key) {
  if (!key || typeof header !== 'string') return false
  const provided = Buffer.from(header),
    expected = Buffer.from('Bearer ' + key)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

function limiter() {
  const entries = new Map()
  return (req, cost) => {
    const who = req.socket.remoteAddress
    const now = Date.now()
    let bucket = entries.get(who)
    if (!bucket) {
      if (entries.size >= 4096) {
        for (const [key, b] of entries) if (now - b.last > 60_000) entries.delete(key)
        if (entries.size >= 4096) return false
      }
      bucket = { last: now, left: 600 }
      entries.set(who, bucket)
    }
    bucket.left = Math.min(600, bucket.left + (now - bucket.last) * 0.1)
    bucket.last = now
    if (bucket.left < cost) return false
    bucket.left -= cost
    return true
  }
}

function realTarget(path) {
  const full = resolve(path)
  let parent = full
  while (!statSync(parent, { throwIfNoEntry: false })) {
    if (dirname(parent) === parent) throw Error('Cannot resolve server directory')
    parent = dirname(parent)
  }
  return resolve(realpathSync(parent), relative(parent, full))
}

export function createSite({ dist = 'dist', dbFile, craftFile, publicOrigin, mcpKey, mail, realtimeLimit = 768 } = {}) {
  if (!Number.isSafeInteger(realtimeLimit) || realtimeLimit < 1 || realtimeLimit > 2048)
    throw Error('Realtime connection limit must be between 1 and 2048')
  const root = realTarget(dist)
  const webFolders = [root, realTarget(resolve(root, '../public'))]
  for (const path of [dbFile, craftFile]) {
    const target = path && realTarget(path)
    if (!target || webFolders.some((web) => target === web || target.startsWith(web + sep)))
      throw Error('Data files must be set outside the build folder')
  }
  if (realTarget(dbFile) === realTarget(craftFile))
    throw Error('Database and crafts must use different files')
  if (mcpKey && (mcpKey.length < 32 || /\s/.test(mcpKey)))
    throw Error('Set a dedicated MCP key of at least 32 characters')
  const domain = publicOrigin && new URL(publicOrigin)
  if (domain && (domain.protocol !== 'https:' || domain.origin !== publicOrigin)) {
    throw Error('POPTOWN_PUBLIC_ORIGIN must be an HTTPS origin without a path or trailing slash')
  }
  const serve = assets(root)
  const runtime = createPopTownRuntime({
    craftFile,
    publicOrigin,
    enableMcp: !!mcpKey,
    protectedMcp: true,
    dbFile,
  })
  const api = createCupAPI(dbFile, mail)
  api.connect().prepare('SELECT count(*) FROM sqlite_schema').get()
  const allow = limiter()
  function sameSite(req) {
    if (
      req.headers['sec-fetch-site'] === 'cross-site' &&
      (req.method !== 'GET' || req.headers.upgrade || req.headers['sec-fetch-mode'] !== 'navigate')
    )
      return false
    const { origin, host } = req.headers
    if (domain) return host === domain.host && (!origin || origin === domain.origin)
    return (
      /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(host) && (!origin || origin === 'http://' + host)
    )
  }
  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), serial=(self), geolocation=()')
    const path = req.url.split('?')[0]
    if (!sameSite(req)) return fail(res, 403, 'Invalid site origin')
    if (path === '/index.html' || path === '/town/') {
      res.writeHead(302, { Location: '/town' + req.url.slice(path.length) })
      return res.end()
    }
    if (path === '/readyz' && req.method === 'GET') {
      api.connect().prepare('SELECT 1 FROM cups LIMIT 1').get()
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify({ ok: true, store: 'ready', version }))
    }
    if (!roomHttp.includes(path) && !isStreetHttp(path)) return serve(req, res, path)
    if (!allow(req, req.method === 'GET' ? 1 : 8)) return fail(res, 429, 'Please slow down')
    res.setHeader('Cache-Control', 'private, no-store')
    if (path === '/mcp') {
      if (!mcpKey) return fail(res, 404, 'MCP is disabled')
      if (!accessMatches(req.headers.authorization, mcpKey)) return fail(res, 401, 'MCP credentials required')
    }
    if (path.startsWith('/api/agent/')) return fail(res, 404, 'Use the configured MCP endpoint')
    if (roomHttp.includes(path)) return api.middleware(req, res, () => fail(res, 404, 'Not found'))
    if (!(await runtime.handleApi(req, res))) fail(res, 404, 'Not found')
  }
  const server = createServer({ requestTimeout: 30_000, headersTimeout: 15_000 }, (req, res) => {
    handle(req, res).catch((e) => {
      console.error('Town request failed:', e.code ?? e.name)
      fail(res, 500, 'Please try again later')
    })
  })
  const realtime = new EventEmitter()
  runtime.attachWebSocket(realtime)
  attachBay(realtime, api.connect, realtimeLimit)
  const upgraded = new Set()
  server.on('upgrade', (req, socket, head) => {
    const path = req.url.split('?')[0]
    if (!sameSite(req) || !isSocket(path) || !allow(req, 5) || upgraded.size >= realtimeLimit) return socket.destroy()
    upgraded.add(socket)
    socket.once('close', () => upgraded.delete(socket))
    realtime.emit('upgrade', req, socket, head)
  })
  server.once('close', () => {
    realtime.emit('close')
    api.close()
  })
  async function shutdown() {
    const closed = new Promise((resolve) => server.close(resolve))
    for (const socket of upgraded) socket.destroy()
    const timer = setTimeout(() => server.closeAllConnections(), 5000).unref()
    try {
      await closed
    } finally {
      clearTimeout(timer)
    }
  }
  return { server, shutdown }
}
