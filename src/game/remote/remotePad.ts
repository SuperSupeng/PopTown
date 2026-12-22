import { useCallback, useEffect, useRef, useState } from 'react'
import { wingValue } from '../motion/wingControl'

export const games = {
  flight: ['蓝翼号', 'Bluewing'],
  frog: ['蛙跳', 'Frog hop'],
  wheel: ['陶轮', 'Wheel'],
  pier: ['钓鱼', 'Fishing'],
  coffee: ['摇咖啡', 'Shaker'],
  vinyl: ['唱片', 'Vinyl'],
  beads: ['照片变跟宠', 'Pixel pet'],
} as const
export type Game = keyof typeof games
export type Cue = 'stamp' | 'bite' | 'catch' | 'thin' | 'done'
export type Control = { type: 'input'; mode: Game; x: number; y: number; pressed: boolean }
export type Packet = Control | { type: 'rest' } | { type: 'mode'; mode: Game }
  | { type: 'cue'; cue: Cue } | { type: 'beads'; cells: string }

export function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(18)), (v) => v.toString(16).padStart(2, '0')).join('')
}

// Only the four-digit shard is visible to HTTP infrastructure. The independent
// secret stays in the URL fragment until it is sent over the socket.
export function pairRequest(code: string, origin: string, side: 'host' | 'phone') {
  if (!/^[a-f0-9]{36}$/.test(code)) return
  const url = new URL('/bay-live', origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('space', 'pad_v1_' + code.slice(0, 4))
  return { url, hello: { type: 'pair', side, secret: code.slice(4) } }
}

export function usePeer(side: 'host' | 'phone', code: string, handle: (packet: Packet) => void) {
  const handler = useRef(handle)
  handler.current = handle
  const [state, set] = useState<'connecting' | 'waiting' | 'paired' | 'closed' | 'taken'>('connecting')
  const [epoch, retry] = useState(0)
  const socket = useRef<WebSocket | null>(null)
  const send = useCallback((packet: Packet) => {
    const ws = socket.current
    if (ws?.readyState !== 1 || ws.bufferedAmount > 8192) return false
    ws.send(JSON.stringify(packet))
    return true
  }, [])
  const disconnect = useCallback(() => {
    const ws = socket.current
    socket.current = null
    ws?.close()
    set('closed')
  }, [])
  useEffect(() => {
    const request = pairRequest(code, location.origin, side)
    if (!request) return set('closed')
    set('connecting')
    let ws: WebSocket
    try {
      ws = new WebSocket(request.url)
    } catch {
      return set('closed')
    }
    socket.current = ws
    const timeout = setTimeout(() => {
      if (socket.current === ws) disconnect()
    }, 12000)
    ws.onopen = () => {
      if (socket.current === ws) ws.send(JSON.stringify(request.hello))
    }
    ws.onmessage = (e) => {
      if (socket.current !== ws) return
      let packet
      try {
        packet = JSON.parse(e.data)
      } catch {
        return
      }
      if (packet?.type === 'waiting' || packet?.type === 'paired') {
        clearTimeout(timeout)
        set(packet.type)
      } else if (packet?.type) handler.current(packet)
    }
    ws.onclose = (event) => {
      if (socket.current !== ws) return
      socket.current = null
      set(event.code === 4009 ? 'taken' : 'closed')
    }
    window.addEventListener('pagehide', disconnect)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('pagehide', disconnect)
      socket.current = null
      ws.close()
    }
  }, [code, epoch, side, disconnect])
  return { state, send, disconnect, reconnect: () => retry((v) => v + 1) }
}

export function tiltAxes(beta: number, gamma: number, rotation: number) {
  const angle = (rotation + 360) % 360
  if (angle === 90) return { x: beta, y: -gamma }
  if (angle === 270) return { x: -beta, y: gamma }
  if (angle === 180) return { x: -gamma, y: -beta }
  return { x: gamma, y: beta }
}
export function dial(delta: number) {
  return Math.round(100 * wingValue([0, -28, 28], delta))
}
