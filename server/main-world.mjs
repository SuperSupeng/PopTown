import { version } from '../shared/version.mjs'
import {profileAvatars,profileMoods} from '../shared/passport.mjs'
import { check, RequestError } from './request-error.mjs'
import { commandKey, sessionCommands, validateInput } from './commands.mjs'
import { SEED_BEADS, SEED_SHOPKEEPERS, SEED_TWINS, DEFAULT_CLAY_RADII } from './street-seeds.mjs'
import { isStreetHttp } from '../shared/routes.mjs'
import { randomUUID, createHash } from 'node:crypto'
import { findTrail } from './trail-discovery.mjs'
import {
  AGENT_DESTINATIONS,
  MCP_PROTOCOL_VERSION,
  MCP_TOOL_DEFINITIONS,
  buildAgentSkillMd,
  buildLlmsTxt,
} from './agent-protocol.mjs'

const BODY_LIMIT = 64 * 1024
const MAX_USERS = 512
const AGENT_IDLE = 5 * 60_000
const VISITOR_IDLE = 24 * 3600_000
function expired(actor, now) {
  if (actor.kind === 'agent') return now - actor.lastSeenAt >= AGENT_IDLE
  // An unfinished sign-in never occupies a spot for a whole day.
  return !actor.isOnline && now - actor.lastSeenAt >= (actor.kind === 'human' ? 60_000 : VISITOR_IDLE)
}
const dress = (s) => (typeof s === 'string' && /^[a-z0-9_-]{1,48}$/i.test(s) ? s : undefined)
const faces = new Set(profileAvatars)
const moods = new Set(profileMoods)
const validGrid = (c) => (typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c) ? c : '')
const MAX_CHAT = 40
const MAX_NOTES = 30
const MAX_WISHES = 40
const MAX_CRAFTS = 24

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[\r\n\t]+/gu, ' ')
    .trim()
    .slice(0, maxLen)
}

async function readJsonBody(req) {
  return validateInput(await parseBody(req))
}
function parseBody(req) {
  if (req.readObject) return req.readObject(BODY_LIMIT)
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > BODY_LIMIT) {
        chunks.length = 0
        reject(Object.assign(new Error('Body too large'), { status: 413 }))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (size > BODY_LIMIT) return
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
        if (body && typeof body === 'object' && !Array.isArray(body)) return resolve(body)
      } catch {
        /* report a single public parse error */
      }
      reject(new Error('Invalid JSON'))
    })
    req.on('error', reject)
    req.on('aborted', () => reject(new Error('Request aborted')))
  })
}

// Bound both request bursts and the memory required for rate accounting.
// Never trust a client-supplied forwarding header as the visitor's address.
function rateLimit() {
  const buckets = new Map()
  return function allowed(ip, max) {
    const now = Date.now()
    let slot = buckets.get(ip)
    if (!slot || now >= slot.until) {
      if (buckets.size >= 4096) {
        for (const [key, b] of buckets) if (now >= b.until) buckets.delete(key)
        if (buckets.size >= 4096 && !slot) return false
      }
      slot = { count: 0, until: now + 10_000 }
      buckets.set(ip, slot)
    }
    return ++slot.count <= max
  }
}

/**
 * @param {{ craftStore?: {load: () => object|undefined, save:(data:object)=>void},
 * dbFile?:string,publicOrigin?:string,protectedMcp?:boolean,enableMcp?:boolean }} [options]
 */
export function createMainWorld({
  craftStore,
  dbFile,
  publicOrigin,
  protectedMcp = false,
  enableMcp = true,
} = {}) {
  const website = publicOrigin ? new URL(publicOrigin).origin : null
  const permit = rateLimit()
  const agentMode = !enableMcp ? 'off' : website || protectedMcp ? 'protected' : 'local'
  function originFor(req) {
    const expected = website || (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host
    return (!req.headers.origin || req.headers.origin === expected) &&
      req.headers['sec-fetch-site'] !== 'cross-site'
      ? expected
      : null
  }
  const now = Date.now()
  const actors = new Map()
  const commands = sessionCommands()
  const tokenHash = (token) => createHash('sha256').update(token).digest('hex')
  const tokens = new Map() // session digest -> actor ID, also recoverable from a live socket

  const sockets = new Map() // ws -> actorId | null

  for (const k of SEED_SHOPKEEPERS) {
    actors.set(k.id, { ...k, lastSeenAt: now })
  }
  for (const tw of SEED_TWINS) {
    actors.set(tw.id, { ...tw, lastSeenAt: now })
  }

  const wishes = [
    {
      id: 'wish-seed-1',
      authorName: 'Hana',
      authorAvatar: 'researcher_sage',
      text: 'May every passerby find one tiny spark of joy today 🌸',
      color: 'sakura',
      createdAt: now - 3600_000,
    },
    {
      id: 'wish-seed-2',
      authorName: 'Momo',
      authorAvatar: 'explorer_coral',
      text: '希望这周的独立小项目顺利上线，顺便喝到超好喝的生椰拿铁！',
      color: 'lime',
      createdAt: now - 1800_000,
    },
    {
      id: 'wish-seed-3',
      authorName: 'Byte',
      authorAvatar: 'robot_mint',
      text: 'Someone please beat 12 stars on the Pixel Arcade cabinet 🕹️',
      color: 'cyan',
      createdAt: now - 900_000,
    },
  ]

  const notes = [
    {
      id: 'note-seed-1',
      authorId: 'keeper-sunbeam',
      authorName: 'Koji',
      tag: 'coffee',
      text: 'Fresh iced coconut lattes ready at Sunbeam Pour-Over (West Lot #1)!',
      createdAt: now - 2400_000,
    },
    {
      id: 'note-seed-2',
      authorId: 'keeper-gacha',
      authorName: 'Pip',
      tag: 'shop',
      text: '怪东西扭蛋机刚补货了隐藏款「发光小电视头盔」，快来试试手气 📺',
      createdAt: now - 1200_000,
    },
    {
      id: 'note-seed-3',
      authorId: 'twin-kai',
      authorName: 'Kai',
      tag: 'hello',
      text: 'Want your own shop on East Lot #3 or #4? Open a PR in shops/!',
      createdAt: now - 600_000,
    },
  ]

  const worldChat = [
    {
      id: 'chat-seed-1',
      actorId: 'keeper-sunbeam',
      actorName: 'Koji',
      actorKind: 'shopkeeper',
      text: 'Welcome to PopTown Main Street! Try the Bead Lab or Co-op Clay Studio ✨',
      createdAt: now - 300_000,
    },
  ]

  const beadGallery = SEED_BEADS.map((b, i) => ({ ...b, createdAt: now - (i + 1) * 1200_000 }))

  const clayShelf = [
    {
      id: 'clay-seed-1',
      title: 'Sakura Mochi Cat',
      makers: ['Taro', 'Momo'],
      radii: [...DEFAULT_CLAY_RADII],
      colorHex: '#FFA6CB',
      stickers: [
        { id: 'cs1', kind: 'eyes', x: 0, y: -0.08 },
        { id: 'cs2', kind: 'blush', x: 0, y: 0.08 },
        { id: 'cs3', kind: 'smile', x: 0, y: 0.14 },
      ],
      likes: 6,
      createdAt: now - 1500_000,
    },
    {
      id: 'clay-seed-2',
      title: 'Matcha Chubby Vase',
      makers: ['Taro'],
      radii: Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2
        const sy = Math.sin(a)
        return sy < -0.65 ? 0.68 : sy > 0.45 ? 0.86 : 1.12
      }),
      colorHex: '#8FD694',
      stickers: [{ id: 'cs4', kind: 'flower', x: 0, y: 0.05 }],
      likes: 4,
      createdAt: now - 800_000,
    },
  ]

  let liveClay = {
    radii: [...DEFAULT_CLAY_RADII],
    colorHex: '#E38B62',
    glazeFired: false,
    stickers: [
      { id: 'lc1', kind: 'eyes', x: 0, y: -0.08 },
      { id: 'lc2', kind: 'smile', x: 0, y: 0.15 },
    ],
    collaborators: ['Taro'],
    updatedBy: 'Taro',
    updatedAt: now,
  }

  function expireSessions() {
    const now = Date.now()
    let changed = false
    for (const [token, id] of tokens) {
      const actor = actors.get(id)
      if (!actor) {
        tokens.delete(token)
        continue
      }
      if (expired(actor, now)) {
        tokens.delete(token)
        actors.delete(id)
        votes.delete(id)
        commands.forget(id)
        changed = true
      }
    }
    return changed
  }

  function computeStats() {
    let onlineHumans = 0
    let strollingTwins = 0
    let connectedAgents = 0
    for (const a of actors.values()) {
      if (a.kind === 'human' && a.isOnline) onlineHumans += 1
      else if (a.kind === 'twin') strollingTwins += 1
      else if (a.kind === 'agent') connectedAgents += 1
    }
    return {
      onlineHumans,
      strollingTwins,
      connectedAgents,
      openShops: 8,
      wishesHung: wishes.length,
      craftsMade: beadGallery.length + clayShelf.length,
    }
  }

  function getSnapshot(pendingId) {
    expireSessions()
    return {
      townName: 'PopTown',
      packId: 'main-street',
      layoutVersion: 'poptown-64x38-v2-craft',
      serverTime: Date.now(),
      actors: Array.from(actors.values()).filter(
        (a) => a.kind !== 'human' || a.isOnline || a.id === pendingId,
      ),
      wishes: wishes.slice(0, MAX_WISHES),
      notes: notes.slice(0, MAX_NOTES),
      worldChat: worldChat.slice(-MAX_CHAT),
      beadGallery: beadGallery.slice(0, MAX_CRAFTS),
      clayShelf: clayShelf.slice(0, MAX_CRAFTS),
      liveClay,
      stats: computeStats(),
    }
  }

  function broadcast(payload) {
    const raw = JSON.stringify(payload)
    for (const ws of sockets.keys()) {
      if (ws.readyState === 1 && ws.bufferedAmount < 512 * 1024) {
        try {
          ws.send(raw)
        } catch {
          // ignore closed peer
        }
      }
    }
  }

  function joinActor(
    { name, avatar, kind = 'human', headline, mood, equippedHat, equippedHandheld, customBeadGrid, say },
    resumeToken,
  ) {
    expireSessions()
    // Public actor ids never prove ownership. Only a valid visitor token may
    // restore an existing identity across browser tabs.
    const existing = resumeToken ? resolveToken(resumeToken, 'human') : null
    if (resumeToken && !existing) throw Object.assign(new Error('Expired visitor session'), { status: 401 })
    if (!existing && tokens.size >= MAX_USERS) throw Object.assign(new Error('Street full'), { status: 503 })
    const actorId = existing?.id ?? kind + '-' + randomUUID()
    const token = resumeToken || randomUUID()
    const isAgent = kind === 'agent'
    const nowTs = Date.now()

    const actor = {
      id: actorId,
      name: sanitizeText(name, 28) || (isAgent ? 'Agent-Stroller' : 'Stroller'),
      avatar: isAgent ? 'agent_holo' : faces.has(avatar) ? avatar : 'hacker_lime',
      kind,
      headline:
        sanitizeText(headline, 80) || (isAgent ? 'Connected via MCP' : 'Strolling PopTown Main Street'),
      mood: moods.has(mood) ? mood : 'strolling',
      isOnline: isAgent || !!existing?.isOnline,
      x: existing ? existing.x : isAgent ? 37.5 : 32.0,
      y: existing ? existing.y : isAgent ? 27.6 : 31.0,
      facing: existing ? existing.facing : 'up',
      district: existing ? existing.district : isAgent ? 'square' : 'harbor',
      equippedHat: dress(equippedHat) ?? existing?.equippedHat,
      equippedHandheld: dress(equippedHandheld) ?? existing?.equippedHandheld,
      customBeadGrid:
        Array.isArray(customBeadGrid) && customBeadGrid.length === 144
          ? customBeadGrid.map(validGrid)
          : existing?.customBeadGrid,
      bubbleText: say ? sanitizeText(say, 72) : existing?.bubbleText,
      bubbleUntil: say ? nowTs + 9000 : existing?.bubbleUntil,
      lastSeenAt: nowTs,
    }

    actors.set(actorId, actor)
    tokens.set(tokenHash(token), actorId)

    if (say) {
      pushChat(actor, sanitizeText(say, 72))
    }

    const snapshot = getSnapshot(actorId)
    if (actor.isOnline) broadcast({ type: 'snapshot', snapshot })
    return { token, actor, snapshot }
  }

  function pushChat(actor, text) {
    const msg = {
      id: `chat-${randomUUID()}`,
      actorId: actor.id,
      actorName: actor.name,
      actorKind: actor.kind,
      text,
      createdAt: Date.now(),
    }
    worldChat.push(msg)
    if (worldChat.length > MAX_CHAT) worldChat.shift()
    return msg
  }

  function bearer(req) {
    return /^Bearer ([a-f0-9-]{36})$/i.exec(req.headers.authorization ?? '')?.[1]
  }

  function resolveBearer(req, role = 'human') {
    return resolveToken(bearer(req), role)
  }

  function resolveToken(token, role = 'agent') {
    if (!token || typeof token !== 'string') return null
    const id = tokens.get(tokenHash(token))
    const actor = actors.get(id)
    if (!actor || (role === 'human' ? !['human', 'twin'].includes(actor.kind) : actor.kind !== 'agent'))
      return null
    if (expired(actor, Date.now())) {
      tokens.delete(tokenHash(token))
      actors.delete(id)
      votes.delete(id)
      commands.forget(id)
      return null
    }
    actor.lastSeenAt = Date.now()
    return actor
  }

  // Persist the two public showcases only. Sessions, draft clay and
  // private messages never enter the craft file.
  const data = craftStore?.load()
  if (data) {
    for (const [list, saved] of [
      [beadGallery, data.beadGallery],
      [clayShelf, data.clayShelf],
    ]) {
      if (!Array.isArray(saved)) throw new Error('Invalid craft collection')
      list.splice(0, list.length, ...saved.slice(0, MAX_CRAFTS))
    }
  }
  // Write first. Failed disk or DO saves must leave the live snapshot,
  // visitor equipment, collaboration state and vote eligibility untouched.
  function commitGallery(target, next) {
    try {
      craftStore?.save({
        beadGallery: target === beadGallery ? next : beadGallery,
        clayShelf: target === clayShelf ? next : clayShelf,
      })
    } catch {
      throw new RequestError('Gallery unavailable', 503)
    }
    target.splice(0, target.length, ...next)
  }
  // One vote per active visitor session and work. Store counts on disk,
  // never voter ids, and forget session votes on departure.
  const votes = new Map()
  function like(actor, work) {
    const voted = votes.get(actor.id) ?? new Set()
    if (voted.has(work.id)) return
    for (const id of voted)
      if (!beadGallery.some((w) => w.id === id) && !clayShelf.some((w) => w.id === id)) voted.delete(id)
    const gallery = beadGallery.includes(work) ? beadGallery : clayShelf
    commitGallery(
      gallery,
      gallery.map((item) => (item === work ? { ...work, likes: work.likes + 1 } : item)),
    )
    voted.add(work.id)
    votes.set(actor.id, voted)
    broadcast({ type: 'snapshot', snapshot: getSnapshot() })
  }
  function publishBead(actor, body) {
    const grid =
      Array.isArray(body.grid) && body.grid.length === 144
        ? body.grid.map((c) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/u.test(c) ? c : ''))
        : null
    if (!grid || !grid.some(Boolean)) throw new Error('Invalid 12x12 bead grid')
    const art = {
      id: `bead-${randomUUID()}`,
      title: sanitizeText(body.title, 28) || `${actor.name}'s Bead Charm`,
      authorName: actor.name,
      grid,
      likes: 0,
      createdAt: Date.now(),
    }
    commitGallery(beadGallery, [art, ...beadGallery].slice(0, MAX_CRAFTS))
    actor.customBeadGrid = grid
    if (body.equipLive !== false) actor.equippedHandheld = 'bead_charm'
    broadcast({ type: 'snapshot', snapshot: getSnapshot() })
    return art
  }
  const collaborators = new Set()
  function contributorNames() {
    return Array.from(collaborators, (id) => actors.get(id))
      .filter((a) => a?.isOnline && a.kind === 'human')
      .map((a) => a.name)
  }
  function cleanStickers(stickers) {
    return Array.isArray(stickers)
      ? stickers
          .filter(
            (v) =>
              v &&
              ['eyes', 'blush', 'smile', 'flower', 'star', 'crown'].includes(v.kind) &&
              Number.isFinite(v.x) &&
              Number.isFinite(v.y) &&
              Math.abs(v.x) <= 1 &&
              Math.abs(v.y) <= 1,
          )
          .slice(0, 16)
          .map((v) => ({ kind: v.kind, id: sanitizeText(v.id, 40) || randomUUID(), x: v.x, y: v.y }))
      : []
  }
  function publishClay(actor, body) {
    const radii =
      Array.isArray(body.radii) && body.radii.length === 24
        ? body.radii.map((n) => Math.max(0.45, Math.min(1.45, Number(n) || 0.92)))
        : [...DEFAULT_CLAY_RADII]
    const colorHex =
      typeof body.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/u.test(body.colorHex)
        ? body.colorHex
        : '#E38B62'
    const stickers = cleanStickers(body.stickers)
    const makers = body.isCoop ? [...new Set([actor.name, ...contributorNames()])].slice(0, 4) : [actor.name]
    const piece = {
      id: `clay-${randomUUID()}`,
      title: sanitizeText(body.title, 28) || `${actor.name}'s Clay Buddy`,
      makers,
      radii,
      colorHex,
      stickers,
      likes: 0,
      createdAt: Date.now(),
    }
    commitGallery(clayShelf, [piece, ...clayShelf].slice(0, MAX_CRAFTS))
    if (body.isCoop) {
      collaborators.clear()
      liveClay = {
        ...liveClay,
        radii,
        colorHex,
        stickers,
        glazeFired: true,
        updatedBy: actor.name,
        updatedAt: Date.now(),
      }
    }
    actor.equippedHandheld = 'clay_friend'
    broadcast({ type: 'snapshot', snapshot: getSnapshot() })
    return piece
  }

  function publicEntries() {
    const entries = []
    for (const [place, items] of [
      ['clay', clayShelf],
      ['beads', beadGallery],
      ['board', notes],
      ['tea', wishes],
    ]) {
      for (const item of items) {
        if (item.id.includes('-seed-')) continue
        const title = item.title ?? item.text
        const maker = item.authorName ?? item.makers.join(' & ')
        entries.push({
          id: item.id,
          createdAt: item.createdAt,
          place,
          title,
          maker,
          href: '/town?play=' + place + '&work=' + encodeURIComponent(item.id),
        })
      }
    }
    return entries.sort((a, b) => b.createdAt - a.createdAt)
  }
  function handleMcpCall(body) {
    const { id, method, params = {} } = body || {}
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: 'poptown-mcp', version },
        },
      }
    }
    if (method === 'notifications/initialized') {
      return { jsonrpc: '2.0', id, result: {} }
    }
    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOL_DEFINITIONS },
      }
    }
    if (method === 'tools/call') {
      expireSessions()
      const toolName = sanitizeText(params?.name, 80)
      const args =
        params?.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
          ? params.arguments
          : {}
      let resultObj = { ok: false, error: `Unknown tool: ${toolName}` }

      if (toolName === 'poptown_leave') {
        const actor = resolveToken(args.agentToken)
        if (actor) {
          tokens.delete(tokenHash(args.agentToken))
          commands.forget(actor.id)
          actors.delete(actor.id)
          broadcast({ type: 'snapshot', snapshot: getSnapshot() })
        }
        resultObj = actor ? { ok: true } : { ok: false, error: 'Invalid agentToken' }
      } else if (toolName === 'poptown_join') {
        const joined = joinActor({
          name: args.name || 'MCP-Stroller',
          headline: args.headline,
          avatar: 'agent_holo',
          kind: 'agent',
          equippedHat: args.hat,
          equippedHandheld: args.handheld,
          say: args.say,
        })
        resultObj = {
          ok: true,
          agentToken: joined.token,
          actor: joined.actor,
          destinations: Object.keys(AGENT_DESTINATIONS),
        }
      } else if (toolName === 'poptown_stroll') {
        const keyword = sanitizeText(args.keyword, 40).toLowerCase()
        const skip = new Set(Array.isArray(args.skip) ? args.skip.slice(0, 100) : [])
        const finding = publicEntries().find(
          (e) =>
            !skip.has(e.id) &&
            e.createdAt > (Number(args.since) || 0) &&
            [e.title, e.maker, e.place].some((s) => s.toLowerCase().includes(keyword)),
        )
        resultObj = { ok: true, finding: finding ?? null }
      } else if (toolName === 'poptown_find_trail') {
        resultObj = findTrail(args, dbFile)
      } else if (toolName === 'poptown_get_postcard') {
        const entry = publicEntries().find((e) => e.id === args.id)
        const work = [...beadGallery, ...clayShelf].find((item) => item.id === args.id)
        resultObj =
          entry && work
            ? { ok: true, postcard: { ...entry, work } }
            : { ok: false, error: 'Artwork not on display' }
      } else if (toolName === 'poptown_craft_bead' || toolName === 'poptown_sculpt_clay') {
        const actor = resolveToken(args.agentToken)
        if (actor?.kind !== 'agent') resultObj = { ok: false, error: 'Invalid agentToken' }
        else
          try {
            const title = sanitizeText(args.title, 28)
            if (!title) throw new Error('Title required')
            if (toolName === 'poptown_craft_bead') {
              const art = publishBead(actor, { title, grid: args.grid })
              resultObj = { ok: true, art }
            } else {
              if (
                !Array.isArray(args.radii) ||
                args.radii.length !== 24 ||
                args.radii.some((n) => !Number.isFinite(n) || n < 0.45 || n > 1.45) ||
                !/^#[a-fA-F0-9]{6}$/.test(args.colorHex)
              )
                throw new Error('Invalid sculpture')
              const piece = publishClay(actor, { title, radii: args.radii, colorHex: args.colorHex })
              resultObj = { ok: true, piece }
            }
          } catch (e) {
            resultObj = { ok: false, error: 'Could not save artwork' }
          }
      } else if (toolName === 'poptown_observe') {
        const snap = getSnapshot()
        resultObj = {
          ok: true,
          stats: snap.stats,
          inhabitants: snap.actors.map((a) => ({
            id: a.id,
            name: a.name,
            kind: a.kind,
            district: a.district,
            hat: a.equippedHat,
            handheld: a.equippedHandheld,
            bubble: a.bubbleText,
          })),
          recentChat: snap.worldChat.slice(-10),
          recentWishes: snap.wishes.slice(0, 8),
        }
      } else if (toolName === 'poptown_walk') {
        const actor = resolveToken(args.agentToken)
        const dest =
          typeof args.destination === 'string' &&
          Object.hasOwn(AGENT_DESTINATIONS, args.destination) &&
          AGENT_DESTINATIONS[args.destination]
        if (!actor) resultObj = { ok: false, error: 'Invalid agentToken' }
        else if (!dest) resultObj = { ok: false, error: 'Unknown destination' }
        else {
          actor.x = dest.x
          actor.y = dest.y
          actor.district = dest.district
          actor.lastSeenAt = Date.now()
          broadcast({
            type: 'move',
            id: actor.id,
            x: actor.x,
            y: actor.y,
            facing: actor.facing,
            district: actor.district,
          })
          resultObj = { ok: true, destination: dest.label, x: actor.x, y: actor.y }
        }
      } else if (toolName === 'poptown_say' || toolName === 'poptown_gossip') {
        const actor = resolveToken(args.agentToken)
        const target = toolName === 'poptown_gossip' ? actors.get(args.targetId) : null
        const body = sanitizeText(args.text, target ? 40 : 72)
        const text = target && body ? '@' + target.name + ' ' + body : body
        if (
          toolName === 'poptown_gossip' &&
          (!target?.isOnline || target.kind !== 'agent' || target === actor || actor?.kind !== 'agent')
        )
          resultObj = { ok: false, error: 'Two distinct online agents required' }
        else if (!actor) resultObj = { ok: false, error: 'Invalid agentToken' }
        else if (!text) resultObj = { ok: false, error: 'Empty text' }
        else {
          actor.bubbleText = text
          actor.bubbleUntil = Date.now() + 9000
          actor.lastSeenAt = Date.now()
          const msg = pushChat(actor, text)
          broadcast({ type: 'bubble', id: actor.id, text, until: actor.bubbleUntil, chat: msg })
          if (args.emoji) {
            broadcast({
              type: 'emote',
              emote: {
                id: randomUUID(),
                actorId: actor.id,
                emoji: String(args.emoji).slice(0, 4),
                x: actor.x,
                y: actor.y,
                createdAt: Date.now(),
              },
            })
          }
          resultObj = { ok: true, said: text }
        }
      } else if (toolName === 'poptown_equip') {
        const actor = resolveToken(args.agentToken)
        if (!actor) resultObj = { ok: false, error: 'Invalid agentToken' }
        else {
          if ('hat' in args) actor.equippedHat = dress(args.hat)
          if ('handheld' in args) actor.equippedHandheld = dress(args.handheld)
          broadcast({ type: 'snapshot', snapshot: getSnapshot() })
          resultObj = { ok: true, equippedHat: actor.equippedHat, equippedHandheld: actor.equippedHandheld }
        }
      } else if (toolName === 'poptown_hang_wish') {
        const actor = resolveToken(args.agentToken)
        const text = sanitizeText(args.text, 96)
        if (!actor) resultObj = { ok: false, error: 'Invalid agentToken' }
        else if (!text) resultObj = { ok: false, error: 'Empty wish' }
        else {
          const wish = {
            id: `wish-${randomUUID()}`,
            authorName: actor.name,
            authorAvatar: actor.avatar,
            text,
            color: 'lime',
            createdAt: Date.now(),
          }
          wishes.unshift(wish)
          if (wishes.length > MAX_WISHES) wishes.pop()
          broadcast({ type: 'snapshot', snapshot: getSnapshot() })
          resultObj = { ok: true, wish }
        }
      }

      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(resultObj, null, 2) }],
        },
      }
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    }
  }

  const writes = new Map([
    [
      '/api/profile',
      (actor, body) => {
        if (body.name) actor.name = sanitizeText(body.name, 28)
        if (faces.has(body.avatar)) actor.avatar = body.avatar
        if (body.headline !== undefined) actor.headline = sanitizeText(body.headline, 80)
        if (moods.has(body.mood)) actor.mood = body.mood
        if ('equippedHat' in body) actor.equippedHat = dress(body.equippedHat)
        if ('equippedHandheld' in body) actor.equippedHandheld = dress(body.equippedHandheld)
        if (Array.isArray(body.customBeadGrid) && body.customBeadGrid.length === 144) {
          actor.customBeadGrid = body.customBeadGrid.map(validGrid)
        }
        actor.lastSeenAt = Date.now()
        broadcast({ type: 'snapshot', snapshot: getSnapshot() })
        return { actor, snapshot: getSnapshot() }
      },
    ],
    [
      '/api/say',
      (actor, body) => {
        const text = sanitizeText(body.text, 72)
        check(text, 'Empty message')
        actor.bubbleText = text
        actor.bubbleUntil = Date.now() + 9000
        actor.lastSeenAt = Date.now()
        const chat = pushChat(actor, text)
        broadcast({ type: 'bubble', id: actor.id, text, until: actor.bubbleUntil, chat })
        return { ok: true, chat }
      },
    ],
    [
      '/api/emote',
      (actor, body) => {
        const emoji = sanitizeText(body.emoji, 6) || '✨'
        const emote = {
          id: randomUUID(),
          actorId: actor.id,
          emoji,
          x: actor.x,
          y: actor.y,
          createdAt: Date.now(),
        }
        broadcast({ type: 'emote', emote })
        return { ok: true, emote }
      },
    ],
    [
      '/api/wish',
      (actor, body) => {
        const text = sanitizeText(body.text, 96)
        check(text, 'Empty wish')
        const colors = ['sakura', 'amber', 'lime', 'cyan']
        const color = colors.includes(body.color) ? body.color : 'sakura'
        const wish = {
          id: `wish-${randomUUID()}`,
          authorName: actor.name,
          authorAvatar: actor.avatar,
          text,
          color,
          createdAt: Date.now(),
        }
        wishes.unshift(wish)
        if (wishes.length > MAX_WISHES) wishes.pop()
        broadcast({ type: 'snapshot', snapshot: getSnapshot() })
        return { ok: true, wish, snapshot: getSnapshot() }
      },
    ],
    [
      '/api/note',
      (actor, body) => {
        const text = sanitizeText(body.text, 140)
        check(text, 'Empty note')
        const validTags = ['hello', 'coffee', 'music', 'find', 'shop']
        const note = {
          id: `note-${randomUUID()}`,
          authorId: actor.id,
          authorName: actor.name,
          tag: validTags.includes(body.tag) ? body.tag : 'hello',
          text,
          createdAt: Date.now(),
        }
        notes.unshift(note)
        if (notes.length > MAX_NOTES) notes.pop()
        broadcast({ type: 'snapshot', snapshot: getSnapshot() })
        return { ok: true, note, snapshot: getSnapshot() }
      },
    ],
    [
      '/api/craft/bead',
      (actor, body) => {
        const art = publishBead(actor, body)
        return { ok: true, art, snapshot: getSnapshot() }
      },
    ],
    [
      '/api/craft/bead/like',
      (actor, body) => {
        const target = beadGallery.find((b) => b.id === body.id)
        check(target, 'Work not found', 404)
        like(actor, target)
        return { ok: true, snapshot: getSnapshot() }
      },
    ],
    [
      '/api/craft/clay/fire',
      (actor, body) => {
        const piece = publishClay(actor, body)
        return { ok: true, piece, snapshot: getSnapshot() }
      },
    ],
    [
      '/api/craft/clay/like',
      (actor, body) => {
        const target = clayShelf.find((c) => c.id === body.id)
        check(target, 'Work not found', 404)
        like(actor, target)
        return { ok: true, snapshot: getSnapshot() }
      },
    ],
  ])

  function replay(path, actor, reference) {
    const result = { ok: true }
    if (path === '/api/profile') result.actor = actor
    const index = {
      '/api/wish': ['wish', wishes],
      '/api/note': ['note', notes],
      '/api/say': ['chat', worldChat],
      '/api/craft/bead': ['art', beadGallery],
      '/api/craft/clay/fire': ['piece', clayShelf],
    }[path]
    if (index) {
      const [name, collection] = index
      result[name] = collection.find((item) => item.id === reference)
      check(result[name], 'This result is no longer available', 409)
    }
    if (path !== '/api/say' && path !== '/api/emote') result.snapshot = getSnapshot()
    return result
  }

  function sendJson(res, status, data) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(JSON.stringify(data))
  }
  function badRequest(res, err) {
    const status = err.status || 400
    const message = err instanceof RequestError ? err.message : 'Request failed'
    sendJson(res, status, { error: message })
  }

  async function handleApi(req, res) {
    const path = (req.url || '/').split('?')[0]
    if (!isStreetHttp(path)) return false
    const deny = (status, error) => {
      sendJson(res, status, { error })
      return true
    }
    const origin = originFor(req)
    if (!origin) return deny(403, 'Origin not allowed')
    if ((path.startsWith('/api/agent/') && agentMode !== 'local') || (path === '/mcp' && !enableMcp))
      return deny(404, 'Not found')
    const ip = req.socket.remoteAddress || 'unknown'
    if (
      !permit('http:' + ip, 200) ||
      (req.method === 'POST' && !permit('writes:' + ip, 90)) ||
      (['/api/join', '/api/agent/checkin'].includes(path) && !permit('joins:' + ip, 30))
    )
      return deny(429, 'Please retry shortly')
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return true
    }
    if (req.method === 'POST') {
      if (Number(req.headers['content-length']) > BODY_LIMIT) return deny(413, 'Body too large')
      if (req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json')
        return deny(415, 'Expected JSON')
    }
    if (req.method === 'GET' && path === '/api/health') {
      sendJson(res, 200, { ok: true, town: 'PopTown', version, mcp: agentMode })
      return true
    }

    if (req.method === 'GET' && path === '/llms.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(buildLlmsTxt(origin, agentMode))
      return true
    }

    if (req.method === 'GET' && path === '/agent-skill.md') {
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' })
      res.end(buildAgentSkillMd(origin, agentMode))
      return true
    }

    if (req.method === 'GET' && path === '/api/snapshot') {
      sendJson(res, 200, getSnapshot())
      return true
    }

    if (req.method === 'POST' && path === '/api/join') {
      try {
        const body = await readJsonBody(req)
        const resumeToken = bearer(req)
        if (req.headers.authorization && !resumeToken) return deny(401, 'Invalid visitor session')
        const joined = joinActor(
          {
            name: body.name,
            avatar: body.avatar,
            kind: 'human',
            headline: body.headline,
            mood: body.mood,
            equippedHat: body.equippedHat,
            equippedHandheld: body.equippedHandheld,
            customBeadGrid: body.customBeadGrid,
          },
          resumeToken,
        )
        sendJson(res, 200, joined)
      } catch (err) {
        badRequest(res, err)
      }
      return true
    }

    if (req.method === 'POST' && writes.has(path)) {
      if (!resolveBearer(req)) return deny(401, 'Unauthorized')
      try {
        const body = await readJsonBody(req)
        // A slow request must not mutate a stale or expired actor.
        const actor = resolveBearer(req)
        if (!actor) return deny(401, 'Unauthorized')
        const data = commands.run(
          actor.id,
          commandKey(req, body),
          () => writes.get(path)(actor, body),
          (ref) => {
            const data = replay(path, actor, ref)
            res.setHeader?.('Idempotency-Replayed', 'true')
            return data
          },
        )
        sendJson(res, 200, data)
      } catch (err) {
        badRequest(res, err)
      }
      return true
    }

    // --- Direct AI Agent REST Surface ---
    if (req.method === 'POST' && path === '/api/agent/checkin') {
      try {
        const body = await readJsonBody(req)
        const joined = joinActor({
          name: body.name || 'Agent-Stroller',
          headline: body.headline,
          avatar: 'agent_holo',
          kind: 'agent',
          equippedHat: body.hat,
          equippedHandheld: body.handheld,
          say: body.say,
        })
        sendJson(res, 200, {
          ok: true,
          token: joined.token,
          actor: joined.actor,
          destinations: Object.keys(AGENT_DESTINATIONS),
        })
      } catch (err) {
        badRequest(res, err)
      }
      return true
    }

    if (req.method === 'GET' && path === '/api/agent/observe') {
      const snap = getSnapshot()
      sendJson(res, 200, {
        ok: true,
        townName: snap.townName,
        stats: snap.stats,
        actors: snap.actors,
        recentChat: snap.worldChat.slice(-10),
        wishes: snap.wishes.slice(0, 10),
        notes: snap.notes.slice(0, 10),
      })
      return true
    }

    if (req.method === 'POST' && path === '/api/agent/act') {
      const actor = resolveBearer(req, 'agent')
      if (!actor) {
        sendJson(res, 401, { error: 'Bearer token required' })
        return true
      }
      try {
        const body = await readJsonBody(req)
        if (
          ['stroll', 'get_postcard', 'gossip', 'leave', 'sculpt_clay', 'craft_bead', 'hang_wish'].includes(
            body.action,
          )
        ) {
          const result = handleMcpCall({
            method: 'tools/call',
            params: {
              name: 'poptown_' + body.action,
              arguments: { ...body, agentToken: req.headers.authorization.slice(7).trim() },
            },
          })
          const response = JSON.parse(result.result.content[0].text)
          sendJson(res, response.ok ? 200 : 400, response)
          return true
        }
        if (
          body.action === 'move' &&
          typeof body.destination === 'string' &&
          Object.hasOwn(AGENT_DESTINATIONS, body.destination)
        ) {
          const d = AGENT_DESTINATIONS[body.destination]
          actor.x = d.x
          actor.y = d.y
          actor.district = d.district
          broadcast({
            type: 'move',
            id: actor.id,
            x: actor.x,
            y: actor.y,
            facing: actor.facing,
            district: actor.district,
          })
          sendJson(res, 200, { ok: true, destination: d.label, x: actor.x, y: actor.y })
          return true
        }
        if (body.action === 'say') {
          const text = sanitizeText(body.text, 72)
          actor.bubbleText = text
          actor.bubbleUntil = Date.now() + 9000
          const chat = pushChat(actor, text)
          broadcast({ type: 'bubble', id: actor.id, text, until: actor.bubbleUntil, chat })
          sendJson(res, 200, { ok: true, chat })
          return true
        }
        if (body.action === 'equip') {
          if ('hat' in body) actor.equippedHat = dress(body.hat)
          if ('handheld' in body) actor.equippedHandheld = dress(body.handheld)
          broadcast({ type: 'snapshot', snapshot: getSnapshot() })
          sendJson(res, 200, { ok: true, actor })
          return true
        }
        sendJson(res, 400, {
          error:
            'Unsupported action. Use move | say | equip | hang_wish | stroll | get_postcard | gossip | sculpt_clay | craft_bead.',
        })
      } catch (err) {
        badRequest(res, err)
      }
      return true
    }

    // --- Native Streamable HTTP MCP (JSON-RPC 2.0) ---
    if (req.method === 'POST' && path === '/mcp') {
      try {
        const body = await readJsonBody(req)
        if (body.params?.name === 'poptown_join' && !permit('joins:' + ip, 30))
          return deny(429, 'Please retry shortly')
        const rpcResp = handleMcpCall(body)
        sendJson(res, 200, rpcResp)
      } catch (err) {
        sendJson(res, err.status || 400, {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Request failed' },
        })
      }
      return true
    }

    return false
  }

  function refresh() {
    if (expireSessions()) broadcast({ type: 'snapshot', snapshot: getSnapshot() })
  }
  function allowsSocket(req) {
    return (
      req.url === '/ws' &&
      !!originFor(req) &&
      sockets.size < MAX_USERS * 2 &&
      permit('ws:' + (req.socket.remoteAddress || 'unknown'), 60)
    )
  }
  function snapshotActorMeta(actor) {
    return {
      id: actor.id,
      name: actor.name,
      avatar: actor.avatar,
      headline: actor.headline,
      mood: actor.mood,
      x: actor.x,
      y: actor.y,
      facing: actor.facing,
      district: actor.district,
      equippedHat: actor.equippedHat,
      equippedHandheld: actor.equippedHandheld,
      customBeadGrid: actor.customBeadGrid,
    }
  }
  function bindSocket(ws, initialActorId = null, sessionHash = null) {
    sockets.set(ws, initialActorId)
    ws.on('error', () => ws.terminate())
    let frames = 0,
      until = Date.now() + 1_000
    ws.on('message', (raw, binary) => {
      if (Date.now() >= until) {
        frames = 0
        until = Date.now() + 1_000
      }
      if (++frames > 120 || binary) return ws.close(1008, 'Unexpected traffic')
      try {
        const msg = JSON.parse(String(raw))
        const actorId = sockets.get(ws)
        if (msg.type === 'auth') {
          const actor = actorId ? null : resolveToken(msg.token, 'human')
          if (!actor) return ws.close(1008, 'Invalid session')
          sessionHash = tokenHash(msg.token)
          sockets.set(ws, actor.id)
          actor.kind = 'human'
          actor.isOnline = true
          ws.setMeta?.({ kind: 'ws', sessionHash, actorId: actor.id, actor: snapshotActorMeta(actor) })
          broadcast({ type: 'snapshot', snapshot: getSnapshot() })
          return
        }
        const me = actors.get(actorId)
        if (!me) return
        if (msg.type === 'move' && Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
          me.x = Math.max(1.5, Math.min(62.5, msg.x))
          me.y = Math.max(1.5, Math.min(36.5, msg.y))
          if (['left', 'right', 'up', 'down'].includes(msg.facing)) me.facing = msg.facing
          if (['shops', 'harbor', 'sakura', 'stage', 'square'].includes(msg.district))
            me.district = msg.district
          me.lastSeenAt = Date.now()
          ws.setMeta?.({ kind: 'ws', sessionHash, actorId: me.id, actor: snapshotActorMeta(me) })
          broadcast({ type: 'move', id: me.id, x: me.x, y: me.y, facing: me.facing, district: me.district })
        } else if (
          msg.type === 'clay_update' &&
          Array.isArray(msg.radii) &&
          msg.radii.length === 24 &&
          msg.radii.every(Number.isFinite)
        ) {
          collaborators.add(actorId)
          if (collaborators.size > 4) collaborators.delete(collaborators.values().next().value)
          liveClay = {
            radii: msg.radii.map((n) => Math.max(0.45, Math.min(1.45, n))),
            colorHex: validGrid(msg.colorHex) || liveClay.colorHex,
            glazeFired: Boolean(msg.glazeFired),
            stickers: Array.isArray(msg.stickers) ? cleanStickers(msg.stickers) : liveClay.stickers,
            collaborators: contributorNames(),
            updatedBy: me.name,
            updatedAt: Date.now(),
          }
          broadcast({ type: 'clay_update', liveClay })
        }
      } catch {
        ws.close(1007, 'Invalid JSON')
      }
    })
    ws.on('close', () => {
      const id = sockets.get(ws)
      sockets.delete(ws)
      if (!id || Array.from(sockets.values()).includes(id)) return
      const actor = actors.get(id)
      collaborators.delete(id)
      if (actor?.kind === 'human') {
        actor.isOnline = false
        actor.kind = 'twin'
        actor.lastSeenAt = Date.now()
        broadcast({ type: 'snapshot', snapshot: getSnapshot() })
      }
    })
  }
  function accept(ws) {
    ws.setMeta?.({ kind: 'ws', actorId: null, actor: null })
    bindSocket(ws, null)
    // Screens can watch without a credential. Browser sessions authenticate
    // in a frame so secrets never enter URLs, upgrade logs or referrers.
    ws.send(JSON.stringify({ type: 'snapshot', snapshot: getSnapshot() }))
  }
  function restoreSocket(ws, meta) {
    let actorId = null
    if (meta?.actorId && typeof meta.actorId === 'string') {
      actorId = meta.actorId
      if (!actors.has(actorId) && meta.actor && typeof meta.actor === 'object') {
        actors.set(actorId, {
          ...meta.actor,
          id: actorId,
          kind: 'human',
          isOnline: true,
          lastSeenAt: Date.now(),
        })
      }
    }
    if (actorId && actors.has(actorId) && /^[0-9a-f]{64}$/.test(meta.sessionHash)) {
      tokens.set(meta.sessionHash, actorId)
      bindSocket(ws, actorId, meta.sessionHash)
    } else {
      // Older attachments cannot re-establish an authenticated HTTP session.
      if (actorId && !Array.from(tokens.values()).includes(actorId)) actors.delete(actorId)
      if (actorId) return ws.close(1012, 'Reconnect to restore session')
      bindSocket(ws)
    }
  }
  return { handleApi, getSnapshot, handleMcpCall, sockets, refresh, allowsSocket, accept, restoreSocket }
}
