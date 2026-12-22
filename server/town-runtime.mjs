import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { WebSocketServer } from 'ws'
import { createMainWorld } from './main-world.mjs'

export function createPopTownRuntime({ craftFile, ...options } = {}) {
  const craftStore = craftFile && {
    load() {
      try {
        return JSON.parse(readFileSync(craftFile, 'utf8'))
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    },
    save(data) {
      mkdirSync(dirname(craftFile), { recursive: true })
      const temp = craftFile + '.' + randomUUID() + '.tmp'
      try {
        writeFileSync(temp, JSON.stringify(data), { flag: 'wx', mode: 0o600, flush: true })
        renameSync(temp, craftFile)
      } catch (error) {
        if (error.code !== 'EEXIST') rmSync(temp, { force: true })
        throw error
      }
    },
  }
  const { handleApi, getSnapshot, handleMcpCall, sockets, refresh, allowsSocket, accept } = createMainWorld({
    ...options,
    craftStore,
  })
  function attachWebSocket(server) {
    // Keep /bay-live, Vite HMR and other upgrade listeners independent.
    const wss = new WebSocketServer({ noServer: true, maxPayload: 12 * 1024, perMessageDeflate: false })
    function upgrade(req, socket, head) {
      const path = (req.url || '').split('?')[0]
      if (path !== '/ws') return
      if (!allowsSocket(req)) return socket.destroy()
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
    }
    server.on('upgrade', upgrade)
    const pending = new WeakSet()
    const heartbeat = setInterval(() => {
      for (const ws of sockets.keys()) {
        if (pending.has(ws)) {
          ws.terminate()
          continue
        }
        if (ws.readyState === 1) {
          pending.add(ws)
          ws.ping()
        }
      }
      refresh()
    }, 20_000)
    heartbeat.unref()
    function stop() {
      server.off('upgrade', upgrade)
      clearInterval(heartbeat)
      for (const ws of sockets.keys()) ws.terminate()
    }
    server.once('close', stop)
    wss.once('close', stop)
    wss.on('connection', (ws) => {
      ws.on('pong', () => pending.delete(ws))
      accept(ws)
    })
    return wss
  }
  return { handleApi, attachWebSocket, getSnapshot, handleMcpCall }
}
