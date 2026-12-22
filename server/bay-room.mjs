import { WebSocketServer } from 'ws'
import { readSpace } from '../shared/room.mjs'
import { createBayHub } from './bay-live.mjs'

export function attachBay(server, connect, limit = 512) {
  if (!server) return
  const hub = createBayHub(connect)
  const prune = setInterval(() => {
    try {
      hub.prune()
    } catch {
      console.error('Could not expire invitations')
    }
  }, 60_000).unref()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false })
  const awaitingPong = new WeakSet()
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (awaitingPong.has(client)) client.terminate()
      else if (client.readyState === 1) {
        awaitingPong.add(client)
        client.ping()
      }
    }
  }, 25_000).unref()
  function upgrade(req, socket, head) {
    let url
    try {
      url = new URL(req.url, 'http://localhost')
    } catch {
      return socket.destroy()
    }
    if (url.pathname !== '/bay-live') return
    if (req.headers['sec-fetch-site'] === 'cross-site') return socket.destroy()
    if (
      req.headers.origin &&
      !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin)
    )
      return socket.destroy()
    const space = readSpace(url.searchParams)
    if (!space || wss.clients.size >= limit) return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate())
      ws.on('pong', () => awaitingPong.delete(ws))
      hub.accept(space, ws)
    })
  }
  server.on('upgrade', upgrade)
  server.once('close', () => {
    clearInterval(prune)
    clearInterval(heartbeat)
    server.off('upgrade', upgrade)
    for (const client of wss.clients) client.terminate()
    wss.close()
  })
}
