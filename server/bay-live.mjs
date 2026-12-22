import { createHash, randomUUID } from 'node:crypto'
import { newTable } from '../shared/pairs.mjs'
import { cupShape, petGrid } from '../shared/cup-shape.mjs'

import { TRAIL_PLACES as places } from '../shared/places.mjs'
import { keepAfterStart, visitorKey, visiblePlans, planStore } from './plans.mjs'

// The phone handshake is ephemeral. Socket attachments retain only a
// room-specific lookup digest, never the re-usable pairing credential.
const pairId = (space, secret) =>
  createHash('sha256')
    .update(space + ':' + secret)
    .digest('hex')
const text = (s, len) =>
  typeof s === 'string'
    ? s
        .trim()
        .replace(/[\u0000-\u001F]/g, ' ')
        .slice(0, len)
    : ''
const clamp = (n, max) => (Number.isFinite(n) ? Math.max(0, Math.min(n, max)) : 0)
const send = (socket, data) => {
  if (socket.readyState !== 1 || socket.bufferedAmount >= 100000) return
  try {
    socket.send(JSON.stringify(data))
  } catch {
    socket.terminate()
  }
}

// A remote is never a public member. Forward only a small vocabulary of game
// controls, never an arbitrary sensor packet, profile, photo or chat message.
const activities = ['flight', 'frog', 'wheel', 'pier', 'beads', 'coffee', 'vinyl']
function relayPad(pair, side, msg) {
  if (side === 'host' && pair.phone) {
    if (msg.type === 'mode' && activities.includes(msg.mode))
      send(pair.phone, { type: 'mode', mode: msg.mode })
    if (msg.type === 'cue' && ['stamp', 'bite', 'catch', 'thin', 'done'].includes(msg.cue))
      send(pair.phone, { type: 'cue', cue: msg.cue })
  } else if (side === 'phone' && pair.host) {
    if (msg.type === 'rest') send(pair.host, { type: 'rest' })
    if (
      msg.type === 'input' &&
      activities.includes(msg.mode) &&
      [msg.x, msg.y].every((v) => Number.isInteger(v) && v >= 0 && v <= 100)
    )
      send(pair.host, { type: 'input', mode: msg.mode, x: msg.x, y: msg.y, pressed: msg.pressed === true })
    if (msg.type === 'beads' && typeof msg.cells === 'string' && /^[0-9a-e]{144}$/.test(msg.cells))
      send(pair.host, { type: 'beads', cells: msg.cells })
  }
}

// One shared one-minute round, optional to join. Schedule a visit on the hour
// for busy rooms and allow the same encounter to be started from the square.

// Presence and chat expire with the room. Scheduled plans can outlive it.

/**
 * @param {() => any} connect
 * @param {{ timers?: 'timeout' | 'alarm', onAlarm?: (at: number | null) => void }} [options]
 */
export function createBayHub(connect, options = {}) {
  const useAlarm = options.timers === 'alarm'
  const onAlarm = typeof options.onAlarm === 'function' ? options.onAlarm : null
  const spaces = new Map()
  const plans = planStore(connect)

  function broadcast(room, data, except) {
    for (const [client, person] of room.members) if (person && client !== except) send(client, data)
  }

  function publish(room) {
    const online = new Map()
    for (const [socket, visitor] of room.keys) {
      const person = room.members.get(socket)
      if (person) online.set(visitor, person.id)
    }
    room.invites = room.invites.filter(
      (i) => i.at > Date.now() - keepAfterStart && (i.owner.length === 64 || online.has(i.owner)),
    )
    const people = [...room.members.values()].filter(Boolean)
    for (const [socket, visitor] of room.keys) {
      const person = room.members.get(socket)
      if (!person) continue
      const invites = visiblePlans(room.invites, visitor, person.id, online)
      send(socket, { type: 'room', people, notes: room.notes, invites })
    }
  }

  function sendTable(room) {
    broadcast(room, { type: 'table', board: room.table.snapshot() })
  }

  function syncAlarm() {
    if (!useAlarm || !onAlarm) return
    let earliest = Infinity
    for (const room of spaces.values()) {
      for (const at of room.deadlines.values()) {
        if (at && at < earliest) earliest = at
      }
      if (room.hideAt && room.hideAt < earliest) earliest = room.hideAt
      if (room.festival) {
        const at = room.festival.outcome === 'playing' ? room.festival.end : room.festivalClearAt
        if (at && at < earliest) earliest = at
      }
      const hasBay = [...room.members.values()].some((m) => m?.area === 'bay')
      if (hasBay) {
        if (!room.nextHour) {
          const hour = 3600000
          room.nextHour = Math.floor(Date.now() / hour + 1) * hour
        }
        if (room.nextHour < earliest) earliest = room.nextHour
      } else {
        room.nextHour = 0
      }
    }
    onAlarm(Number.isFinite(earliest) ? earliest : null)
  }

  function finishFestival(room, outcome, now = Date.now()) {
    if (!room.festival) return
    clearTimeout(room.roundTimer)
    room.roundTimer = undefined
    room.festival.outcome = outcome
    broadcast(room, { type: 'festival', festival: room.festival })
    if (useAlarm) {
      room.festivalClearAt = now + 12000
      syncAlarm()
      return
    }
    room.roundTimer = setTimeout(() => {
      room.festival = null
      broadcast(room, { type: 'festival', festival: null })
    }, 12000)
  }

  function startFestival(room, now = Date.now()) {
    if (room.festival) return
    const festival = {
      id: randomUUID(),
      end: now + 60000,
      pets: 0,
      goal: 20,
      helpers: 0,
      outcome: 'playing',
    }
    room.festival = festival
    room.festivalClearAt = 0
    room.helping = new Set()
    if (useAlarm) {
      syncAlarm()
    } else {
      room.roundTimer = setTimeout(() => finishFestival(room, 'asleep'), 60000)
    }
    broadcast(room, { type: 'festival', festival })
  }

  function nextVisit(room) {
    if (useAlarm) return
    const hour = 3600000
    room.visit = setTimeout(
      () => {
        if ([...room.members.values()].some((m) => m?.area === 'bay')) startFestival(room)
        nextVisit(room)
      },
      hour - (Date.now() % hour),
    )
  }

  function ensureRoom(space) {
    if (!spaces.has(space)) {
      spaces.set(space, {
        members: new Map(),
        pads: new Map(),
        keys: new Map(),
        deadlines: new Map(),
        closeHandlers: new Map(),
        notes: [],
        invites: plans?.load(space) ?? [],
        table: newTable(),
        hideAt: 0,
        festival: null,
        festivalClearAt: 0,
        helping: new Set(),
        nextHour: 0,
        roundTimer: undefined,
        visit: undefined,
        hide: undefined,
      })
    }
    return spaces.get(space)
  }

  function prune() {
    if (spaces.size) plans?.prune()
  }

  function bindSocket(space, room, ws, restoredMeta) {
    const { members, notes } = room
    const id = restoredMeta?.id || randomUUID()
    let key = restoredMeta?.key || id
    let me = restoredMeta?.me || null
    let pad = restoredMeta?.pad || null
    if (pad?.secret) pad = { side: pad.side, pairId: pairId(space, pad.secret) }
    let helloDeadline = restoredMeta ? restoredMeta.helloDeadline || 0 : useAlarm ? Date.now() + 12_000 : 0
    let count = 0
    let start = Date.now()
    let lastPet = 0
    let closed = false

    const saveMeta = () => {
      ws.setMeta?.({ kind: 'bay', space, id, key, me, helloDeadline, ...(pad && { pad }) })
    }

    members.set(ws, me)
    function bindPad() {
      const pair = room.pads.get(pad.pairId) || {}
      pair[pad.side] = ws
      room.pads.set(pad.pairId, pair)
    }
    // The Worker can restore the two sockets in either order.
    if (pad) bindPad()
    if (me) room.keys.set(ws, key)
    if (!restoredMeta || restoredMeta.pad?.secret) saveMeta()

    function persist(item, remove) {
      try {
        plans?.save(space, item, remove)
        return true
      } catch {
        ws.close(1011, 'Plan unavailable')
        return false
      }
    }

    if (!useAlarm && !room.visit) nextVisit(room)
    let deadline
    if (!me) {
      if (useAlarm) {
        if (helloDeadline) room.deadlines.set(ws, helloDeadline)
      } else {
        deadline = setTimeout(() => {
          if (!me) ws.terminate()
        }, 12_000)
        deadline.unref?.()
      }
    }

    function cleanup() {
      if (closed) return
      closed = true
      clearTimeout(deadline)
      room.deadlines.delete(ws)
      room.closeHandlers.delete(ws)
      room.keys.delete(ws)
      members.delete(ws)
      if (pad) {
        const pair = room.pads.get(pad.pairId)
        if (pair?.[pad.side] === ws) {
          delete pair[pad.side]
          if (pad.side === 'host') {
            room.pads.delete(pad.pairId)
            pair.phone?.close(4004, 'Host left')
          } else if (pair.host) send(pair.host, { type: 'waiting' })
          else room.pads.delete(pad.pairId)
        }
      }
      if (!members.size) {
        clearTimeout(room.hide)
        clearTimeout(room.visit)
        clearTimeout(room.roundTimer)
        spaces.delete(space)
      } else if (me) {
        for (const item of room.invites) item.going = item.going.filter((k) => k !== id)
        publish(room)
      }
      syncAlarm()
    }
    room.closeHandlers.set(ws, cleanup)

    ws.on('message', (raw, binary) => {
      if (closed) return
      if (binary) return ws.close(1003, 'Text required')
      if (Date.now() - start > 1000) {
        count = 0
        start = Date.now()
      }
      if (++count > 120) return ws.close(1008, 'Unexpected traffic')
      if (count > 40) return
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (!msg || typeof msg !== 'object') return
      const now = Date.now()
      if (pad) {
        if (helloDeadline <= now) return ws.close(4004, 'Pair expired')
        const pair = room.pads.get(pad.pairId)
        if (pair?.[pad.side] === ws) relayPad(pair, pad.side, msg)
        return
      }
      if (!me && msg.type === 'pair') {
        const { side, secret } = msg
        if (
          !/^pad_v1_[0-9a-f]{4}$/.test(space) ||
          !['host', 'phone'].includes(side) ||
          typeof secret !== 'string' ||
          !/^[0-9a-f]{32}$/.test(secret)
        )
          return ws.close(1008, 'Invalid pairing')
        const pair = room.pads.get(pairId(space, secret))
        if (pair?.[side]) return ws.close(4009, 'Already paired')
        if (side === 'phone' && !pair?.host) return ws.close(4004, 'Host unavailable')
        pad = { side, pairId: pairId(space, secret) }
        bindPad()
        clearTimeout(deadline)
        helloDeadline = now + 30 * 60_000
        if (useAlarm) room.deadlines.set(ws, helloDeadline)
        else {
          deadline = setTimeout(() => ws.close(4004, 'Pair expired'), helloDeadline - now)
          deadline.unref?.()
        }
        saveMeta()
        syncAlarm()
        if (side === 'host') send(ws, { type: 'waiting' })
        else {
          send(ws, { type: 'paired' })
          send(pair.host, { type: 'paired' })
        }
        return
      }
      if (msg.type === 'hello' && !me) {
        me = {
          id,
          name: '',
          avatar: 'hacker_lime',
          area: 'bay',
          x: 830,
          y: 674,
          step: 0,
          facing: 'right',
          activity: '',
          end: 0,
          task: '',
          desk: -1,
          cup: null,
          pet: null,
        }
        clearTimeout(deadline)
        room.deadlines.delete(ws)
        helloDeadline = 0
        key = visitorKey(space, msg.visitor, id)
        room.keys.set(ws, key)
        members.set(ws, me)
        send(ws, { type: 'welcome', id, board: room.table.snapshot(), festival: room.festival ?? null })
        syncAlarm()
      }
      if (!me) return
      switch (msg.type) {
        case 'hello':
        case 'profile':
          me.name = text(msg.name, 20) || 'Guest'
          if (/^[a-z_]{2,32}$/.test(text(msg.avatar, 32))) me.avatar = text(msg.avatar, 32)
          saveMeta()
          break
        case 'move': {
          if (
            !['bay', 'commons', 'valley'].includes(msg.area) ||
            !['left', 'up', 'right', 'down'].includes(msg.facing)
          )
            return
          const prevArea = me.area
          Object.assign(me, {
            area: msg.area,
            x: clamp(msg.x, 1672),
            y: clamp(msg.y, 941),
            step: Math.floor(clamp(msg.step, 3)),
            facing: msg.facing,
          })
          saveMeta()
          if (prevArea !== me.area) syncAlarm()
          const { cup, pet, ...movement } = me
          broadcast(room, { type: 'move', person: movement }, ws)
          return
        }
        case 'status': {
          if ('cup' in msg) me.cup = cupShape(msg.cup)
          if ('pet' in msg) me.pet = petGrid(msg.pet)
          me.activity = places.includes(msg.activity) ? msg.activity : ''
          me.end = Math.floor(clamp(msg.end, now + 3600000))
          me.task = me.end > now ? text(msg.task, 56) : ''
          const desks = [0, 1, 2, 3].filter(
            (n) => ![...members.values()].some((p) => p && p !== me && p.end > now && p.desk === n),
          )
          me.desk = me.end > now ? (desks.includes(msg.desk) ? msg.desk : (desks[0] ?? -1)) : -1
          saveMeta()
          break
        }
        case 'chat': {
          const body = text(msg.body, 180)
          if (!body) return
          notes.push({ id: randomUUID(), sender: id, name: me.name, body })
          if (notes.length > 25) notes.shift()
          break
        }
        case 'invite': {
          if (!places.includes(msg.dest)) return
          // Reject stale replacements instead of clearing a newer guest list.
          const current = room.invites.find((i) => i.owner === key && i.at > now - keepAfterStart)
          if (msg.replaces !== undefined && msg.replaces !== (current?.id ?? null)) return publish(room)
          const rest = room.invites.filter((i) => i.owner !== key && i.at > now - keepAfterStart)
          if (rest.length >= 32) return
          const item = {
            id: randomUUID(),
            owner: key,
            name: me.name,
            dest: msg.dest,
            at: now + clamp(msg.delay, 7200000),
            going: [key],
          }
          if (!persist(item)) return
          room.invites = [item, ...rest]
          break
        }
        case 'rsvp': {
          const item = room.invites.find((i) => i.id === msg.id && i.at > now - keepAfterStart)
          if (!item) return
          if (msg.going !== undefined && typeof msg.going !== 'boolean') return
          if (item.owner === key) {
            if (msg.going === true) return
            if (!persist(item, true)) return
            room.invites = room.invites.filter((i) => i.id !== item.id)
          } else {
            if (msg.going === item.going.includes(key)) return
            if (!item.going.includes(key) && item.going.length >= 32) return
            const going = item.going.includes(key)
              ? item.going.filter((k) => k !== key)
              : [...item.going, key]
            if (!persist({ ...item, going })) return
            item.going = going
          }
          break
        }
        case 'festival': {
          if (me.area !== 'bay') return
          if (msg.action === 'start') {
            if (room.festival) send(ws, { type: 'festival', festival: room.festival })
            else startFestival(room, now)
            return
          }
          const game = room.festival
          if (
            msg.action !== 'pet' ||
            game?.outcome !== 'playing' ||
            game.id !== msg.id ||
            game.end <= now ||
            now - lastPet < 75
          )
            return
          lastPet = now
          room.helping.add(id)
          game.helpers = room.helping.size
          if (++game.pets === game.goal) finishFestival(room, 'awake', now)
          else broadcast(room, { type: 'festival', festival: game })
          return
        }
        case 'flip': {
          const before = room.table.snapshot().pairs
          if (me.activity !== 'games' || !room.table.flip(msg.index)) return
          if (room.table.snapshot().pairs > before) send(ws, { type: 'matched' })
          sendTable(room)
          if (room.table.snapshot().until) {
            if (useAlarm) {
              room.hideAt = now + 970
              syncAlarm()
            } else {
              clearTimeout(room.hide)
              room.hide = setTimeout(() => sendTable(room), 970)
            }
          }
          return
        }
        case 'reset':
          if (me.activity === 'games' && room.table.snapshot().pairs === 8) {
            room.table = newTable()
            room.hideAt = 0
            sendTable(room)
            syncAlarm()
          }
          return
        default:
          return
      }
      publish(room)
    })
    ws.on('close', cleanup)
    syncAlarm()
  }

  function accept(space, ws) {
    let room
    try {
      room = ensureRoom(space)
    } catch {
      return ws.close(1011, 'Room unavailable')
    }
    if (room.members.size >= 32) return ws.close(1013)
    bindSocket(space, room, ws, null)
  }

  function restore(space, ws, meta) {
    let room
    try {
      room = ensureRoom(space)
    } catch {
      return ws.close(1011, 'Room unavailable')
    }
    if (room.members.size >= 32) return ws.close(1013)
    bindSocket(space, room, ws, meta)
  }

  function tick(now = Date.now()) {
    for (const [space, room] of [...spaces.entries()]) {
      for (const [ws, at] of [...room.deadlines.entries()]) {
        if (at <= now && !room.members.get(ws)) {
          room.deadlines.delete(ws)
          ws.terminate()
          room.closeHandlers.get(ws)?.()
        }
      }
      if (!spaces.has(space)) continue
      if (room.hideAt && room.hideAt <= now) {
        room.hideAt = 0
        sendTable(room)
      }
      if (room.festival) {
        if (room.festival.outcome === 'playing' && room.festival.end <= now) {
          finishFestival(room, 'asleep', now)
        } else if (
          room.festival.outcome !== 'playing' &&
          room.festivalClearAt &&
          room.festivalClearAt <= now
        ) {
          room.festival = null
          room.festivalClearAt = 0
          broadcast(room, { type: 'festival', festival: null })
        }
      }
      if (room.nextHour && room.nextHour <= now) {
        const hour = 3600000
        room.nextHour = Math.floor(now / hour + 1) * hour
        if (!room.festival && [...room.members.values()].some((m) => m?.area === 'bay')) {
          startFestival(room, now)
        }
      }
    }
    syncAlarm()
  }

  return { accept, restore, tick, prune }
}
