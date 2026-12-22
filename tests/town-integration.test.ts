import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { createPopTownRuntime } from '../server/town-runtime.mjs'
import { publicFindings, townGazette } from '../src/core/townGazette'
import { TownLife } from '../src/game/townLife'
import { clayPet, receipts } from '../src/game/keepsakes'
import { allStops } from '../src/packs/districts'
import { StreetSurprises } from '../src/game/street/streetSurprises'
import { findStory, trailFindings } from '../src/game/useTownScout'
import type { Item } from '../src/game/trails/trailMap'
import { deskSong } from '../src/game/trails/deskMemory'
import { hitTown } from '../src/packs/harbor-town'
import { petTraits } from '../src/game/PetCard'

function start(craftFile?: string) {
  const runtime = createPopTownRuntime({ craftFile })
  const call = (name: string, args: Record<string, unknown> = {}) => {
    const res = runtime.handleMcpCall({
      id: 1,
      method: 'tools/call',
      params: { name: 'poptown_' + name, arguments: args },
    })
    return JSON.parse(res.result?.content?.[0].text ?? '{}')
  }
  return { runtime, call }
}
describe('Main Street and harbor town', () => {
  it('does not manufacture stroll discoveries, can inspect and revisit public works across restarts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'poptown-'))
    try {
      const path = join(dir, 'shelf.json')
      const { runtime, call } = start(path)
      expect(call('stroll').finding).toBeNull()
      const { agentToken } = call('join', { name: 'June' })
      expect(call('craft_bead', { agentToken, title: 'blank', grid: Array(144).fill('') }).ok).toBe(false)
      expect(call('sculpt_clay', { agentToken: 'invalid' }).ok).toBe(false)
      const { art } = call('craft_bead', { agentToken, title: 'Someday', grid: Array(144).fill('#f04b30') })
      const { piece } = call('sculpt_clay', {
        agentToken,
        title: 'Rose',
        radii: Array(24).fill(0.87),
        colorHex: '#d34241',
      })
      expect(clayPet(piece).grid.filter(Boolean).length).toBeGreaterThan(30)
      expect(call('stroll', { keyword: 'someday' }).finding.id).toBe(art.id)
      expect(call('stroll', { skip: [art.id, piece.id] }).finding).toBeNull()
      expect(start(path).call('get_postcard', { id: piece.id }).postcard.work).toEqual(piece)
      const data = runtime.getSnapshot()
      expect(publicFindings(data)).toHaveLength(2)
      expect(townGazette(data.actors[0], data, undefined, 1).events.map((e) => e.id)).toContain(piece.id)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('walks real agents to bay shops and only lets distinct agents greet each other', () => {
    const { runtime, call } = start()
    const { actor, agentToken } = call('join', { name: 'June' })
    const life = new TownLife()
    life.syncAgents(runtime.getSnapshot().actors)
    expect(life.agents).toHaveLength(1)
    call('walk', { agentToken, destination: 'coffee' })
    life.syncAgents(runtime.getSnapshot().actors)
    expect(life.agents[0].route.length).toBeGreaterThan(0)
    for (let i = 0; i < 200; i++) life.update(0.05, 'day')
    expect(life.agents[0].x).toBe(allStops.coffee.x)
    expect(call('gossip', { agentToken, targetId: actor.id, text: 'hi' }).ok).toBe(false)
    const other = call('join', { name: 'Otto' })
    expect(call('gossip', { agentToken, targetId: other.actor.id, text: 'hi' }).said).toBe('@Otto hi')
  })
  it('limits the town to anonymous cup events and counts only incoming messages', () => {
    const { runtime } = start()
    const events = publicFindings(runtime.getSnapshot(), [
      { kind: 'selected', createdAt: 0, id: 'event', cupId: 'cup' },
    ])
    expect(events).toHaveLength(1)
    expect(events[0].cupId).toBe('cup')
    expect(
      receipts({
        mine: [],
        orders: [],
        letters: [
          {
            id: 'l',
            incoming: true,
            status: 'accepted',
            messages: [
              { id: 'm', mine: false },
              { id: 'sent', mine: true },
            ],
          },
        ],
        gifts: [],
        carried: null,
        events: [],
      }),
    ).toEqual(['l-accepted', 'm'])
  })
})

describe('Local discoveries and hand-offs', () => {
  it('finds a public bottle without reading private or unopened material', () => {
    const source: Item = {
      id: 'nori',
      to: 'library',
      from: 'pier',
      kind: 'bottle',
      text: 'A color in the sea',
      title: 'Nori',
      mine: false,
      data: {},
      parentId: null,
      stars: 0,
      createdAt: 1000,
      author: 'May',
    }
    const restricted = ['capsule', 'invite', 'cinder', 'rsvp'].map((kind) => ({ ...source, id: kind, kind }))
    const list = trailFindings([
      source,
      { ...source, id: 'me', mine: true },
      { ...source, id: 'secret', local: true },
      ...restricted,
    ])
    expect(list).toHaveLength(1)
    const snapshot = start().runtime.getSnapshot()
    const events = publicFindings(snapshot, [], [source, ...restricted])
    expect(events.filter((e) => e.shopId === 'town-trail').map((e) => e.id)).toEqual([source.id])
    expect(findStory(list, 0, 'sea', [])?.trailTo).toBe('library')
    expect(findStory(list, 0, 'sea', ['nori'])).toBeNull()
    expect(findStory(list, 0, 'unavailable', [])).toBeNull()
  })
  it('turns a layout and focus duration into a safe 16-step score', () => {
    const layout = [1, 2, 3, 4, 5, 6]
    const short = deskSong(layout, [5 * 60000]),
      long = deskSong(layout, [25 * 60000])
    expect(short.notes).toHaveLength(16)
    expect(short.notes.every((n) => Number.isInteger(n) && n >= 0 && n <= 8)).toBe(true)
    expect(short.bpm).toBeLessThan(long.bpm)
    expect(short.notes).not.toEqual(long.notes)
  })
  it('offers a temporary frog after three popped bubbles and keeps both landmarks clickable', () => {
    const surprises = new StreetSurprises()
    for (let i = 0; i <= 60; i++) surprises.update(0.05, { x: 100 + i * 10, y: 240 }, 'bay', false)
    expect(surprises.bubbles).toHaveLength(3)
    expect(surprises.pop({ x: 0, y: 0 })).toBe(false)
    for (let i = 0; i < 3; i++) expect(surprises.pop()).toBe(true)
    expect(surprises.frogLeft).toBe(18)
    surprises.update(19, { x: 700, y: 240 }, 'bay', false)
    expect(surprises.frogLeft).toBe(0)
    expect(hitTown(allStops.gate)).toBe('gate')
    expect(hitTown(allStops.lighthouse)).toBe('lighthouse')
    expect(petTraits(Array(144).fill('#225588')).power).toBeGreaterThan(50)
  })
})
