import type { Festival } from './TownFestival'
import { useKeepsakes } from './TownKeepsakes'
import { useCallback, useEffect, useRef, useState } from 'react'
import { newTable, type Board } from '../../shared/pairs.mjs'
import type { TownActor } from '../../shared/street'
import type { Destination } from '../packs/districts'
import type { Neighbor, TownLife } from './townLife'

type Note = { id: string; sender: string; name: string; body: string }
export type Invitation = {
  id: string
  name: string
  owner: string
  dest: Destination
  at: number
  going: string[]
}
type Room = { people: Neighbor[]; notes: Note[]; invites: Invitation[] }
type Message =
  | ({ type: 'room' } & Room)
  | { type: 'move'; person: Neighbor }
  | { type: 'welcome'; id: string; board: Board; festival: Festival | null }
  | { type: 'festival'; festival: Festival | null }
  | { type: 'table'; board: Board }
  | { type: 'matched' }
import { space } from './bayIdentity'
export { space } from './bayIdentity'
const empty: Room = { people: [], notes: [], invites: [] }

const matched = () => window.dispatchEvent(new CustomEvent('town:completed', { detail: 'games' }))
const visitorKey = 'poptown.invite.visitor'
function invitationIdentity() {
  if (!globalThis.crypto?.randomUUID) return
  const id = crypto.randomUUID()
  try {
    const saved = localStorage.getItem(visitorKey)
    if (saved && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(saved))
      return saved
    localStorage.setItem(visitorKey, id)
  } catch {
    // A private window can still keep the same invitations on reconnect.
  }
  return id
}
export function useBay(
  life: TownLife,
  me: TownActor,
  activity: string,
  end: number,
  task: string,
  desk: number,
) {
  const [id, setId] = useState('')
  const [full, setFull] = useState(false)
  const [festival, setFestival] = useState<Festival | null>(null)
  const [room, setRoom] = useState(empty)
  const socket = useRef<WebSocket | null>(null)
  const [solo] = useState(() => ({ current: newTable() }))
  const [board, setBoard] = useState(() => solo.current.snapshot())
  const send = useCallback((msg: object) => {
    const ws = socket.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }, [])
  useEffect(() => {
    if (!space) return
    let disposed = false,
      reconnect = 0,
      failures = 0,
      fullUntil = 0,
      last = '',
      self = ''
    const visitor = invitationIdentity()
    const url = new URL('/bay-live', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    url.searchParams.set('space', space)
    function connect() {
      clearTimeout(reconnect)
      if (disposed || socket.current || navigator.onLine === false) return
      const delay = fullUntil - Date.now()
      if (delay > 0) {
        reconnect = window.setTimeout(connect, delay)
        return
      }
      const ws = new WebSocket(url)
      socket.current = ws
      ws.onopen = () => {
        if (!disposed && ws === socket.current)
          send({ type: 'hello', name: me.name, avatar: me.avatar, visitor })
      }
      ws.onmessage = (event) => {
        if (disposed || socket.current !== ws) return
        const msg: Message = JSON.parse(event.data)
        if (msg.type === 'welcome') {
          failures = 0
          setFull(false)
          self = msg.id
          setId(self)
          setFestival(msg.festival)
          setBoard(msg.board)
        } else if (msg.type === 'room') {
          life.neighbors = msg.people.filter((p) => p.id !== self).map((p) => ({ ...p }))
          setRoom(msg)
        } else if (msg.type === 'move') {
          const p = life.neighbors.find((p) => p.id === msg.person.id)
          if (p) {
            const changed = p.area !== msg.person.area
            Object.assign(p, msg.person)
            if (changed)
              setRoom((r) => ({
                ...r,
                people: r.people.map((q) => (q.id === p.id ? { ...q, ...msg.person } : q)),
              }))
          }
        } else if (msg.type === 'table') setBoard(msg.board)
        else if (msg.type === 'matched') matched()
        else if (msg.type === 'festival') setFestival(msg.festival)
      }
      ws.onclose = (event) => {
        if (disposed || socket.current !== ws) return
        socket.current = null
        setFull(event.code === 1013)
        life.neighbors = []
        setId('')
        self = last = ''
        setRoom(empty)
        setFestival(null)
        setBoard(solo.current.snapshot())
        const base = event.code === 1013 ? 20000 : Math.min(30000, 1500 * 2 ** failures)
        failures = Math.min(5, failures + 1)
        const delay = base + Math.floor(Math.random() * (base / 4))
        if (event.code === 1013) fullUntil = Date.now() + delay
        reconnect = window.setTimeout(connect, delay)
      }
    }
    const online = () => {
      clearTimeout(reconnect)
      reconnect = window.setTimeout(connect, Math.floor(Math.random() * 750))
    }
    const offline = () => socket.current?.close()
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    connect()
    const interval = window.setInterval(() => {
      const p = life.player
      if (!self || !p) return
      const pos = { x: Math.round(p.x), y: Math.round(p.y), step: p.step, facing: p.facing, area: life.area }
      const key = JSON.stringify(pos)
      if (last === key) return
      last = key
      send({ type: 'move', ...pos })
    }, 85)
    return () => {
      disposed = true
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      socket.current?.close()
      socket.current = null
      clearInterval(interval)
      clearTimeout(reconnect)
    }
  }, [life, send])
  useEffect(() => {
    if (id) send({ type: 'profile', name: me.name, avatar: me.avatar })
  }, [me.name, me.avatar, id, send])
  const keepsakes = useKeepsakes()
  const pet = keepsakes?.pet?.grid ?? null
  const cup = keepsakes?.overview?.carried?.shape ?? null
  useEffect(() => {
    life.extras = { pet, cup }
    if (id) send({ type: 'status', activity, end, task, desk, pet, cup })
  }, [id, activity, end, task, desk, send, life, pet, cup])
  useEffect(() => {
    if (!id && board.until) {
      const timeout = setTimeout(() => setBoard(solo.current.snapshot()), 1000)
      return () => clearTimeout(timeout)
    }
  }, [id, board.until])
  function play(index: number) {
    if (id) send(index < 0 ? { type: 'reset' } : { type: 'flip', index })
    else {
      if (index < 0) solo.current = newTable()
      else {
        const before = solo.current.snapshot().pairs
        if (solo.current.flip(index) && solo.current.snapshot().pairs > before) matched()
      }
      setBoard(solo.current.snapshot())
    }
  }
  return { ...room, id, board, send, play, festival, full }
}
