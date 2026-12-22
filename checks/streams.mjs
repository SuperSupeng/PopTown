// Use real Node HTTP parsers and real WS frames over two in-memory streams.
// Only synthetic loopback endpoints registered by this test process exist.
import http from 'node:http'
import net from 'node:net'
import { duplexPair } from 'node:stream'
import { createRequire, syncBuiltinESMExports } from 'node:module'
const endpoints = new Map()
let n = 35000
http.Server.prototype.listen = function (port, host) {
  if (port !== 0 || host !== '127.0.0.1') throw new Error('Test endpoints only')
  const portId = n++
  endpoints.set(portId, this)
  this.address = () => ({ address: host, port: portId, family: 'IPv4' })
  this.close = (cb) => {
    endpoints.delete(portId)
    if (cb) this.once('close', cb)
    process.nextTick(() => this.emit('close'))
  }
  process.nextTick(() => this.emit('listening'))
  return this
}
net.connect = net.createConnection = function (options, ...args) {
  const endpoint = endpoints.get(Number(options.port))
  if (!endpoint || options.host !== '127.0.0.1') throw Error('Endpoint not registered in memory')
  const [client, server] = duplexPair()
  for (const [s, peer] of [
    [server, client],
    [client, server],
  ]) {
    s.setNoDelay = s.setKeepAlive = s.setTimeout = s.ref = s.unref = () => s
    s.remoteAddress = s.localAddress = '127.0.0.1'
    s.remotePort = s.localPort = +options.port
    s.once('close', () => {
      if (!peer.destroyed) peer.destroy()
    })
    s.destroySoon = () => s.end()
  }
  if (typeof args.at(-1) === 'function') client.once('connect', args.at(-1))
  process.nextTick(() => {
    endpoint.emit('connection', server)
    client.emit('connect')
  })
  return client
}
syncBuiltinESMExports()
globalThis.WebSocket = createRequire(process.cwd() + '/package.json')('ws')
globalThis.fetch = async (input, init = {}) => {
  const request = new Request(input, init)
  const body = request.body ? Buffer.from(await request.arrayBuffer()) : null
  return new Promise((resolve, reject) => {
    const req = http.request(
      request.url,
      { method: request.method, headers: Object.fromEntries(request.headers), agent: false },
      (res) => {
        const data = []
        res.on('data', (c) => data.push(c))
        res.on('error', reject)
        res.on('end', () =>
          resolve(
            new Response(data.length ? Buffer.concat(data) : null, {
              status: res.statusCode,
              headers: res.headers,
            }),
          ),
        )
      },
    )
    req.on('error', reject)
    req.end(body)
  })
}
