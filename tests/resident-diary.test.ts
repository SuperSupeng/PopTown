import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ResidentLog, ResidentVisit } from '../src/game/ResidentVisit'
import { shopkeeper, TownLife } from '../src/game/townLife'
import { allStops, areaOf, type Destination } from '../src/packs/districts'
import { townDay } from '../src/game/street/climate'
import { relativeMotion, updateHeading, walkOctant, type Heading } from '../src/game/street/walkCycle'

function calendar() {
  let time = Date.parse('2026-03-02T23:59:59+08:00')
  const records = new Map<string, string>()
  let writes = 0
  const options = {
    now: () => time,
    storage: {
      getItem: (k: string) => records.get(k) ?? null,
      setItem: (k: string, value: string) => {
        records.set(k, value)
        writes++
      },
    },
  }
  function enter(place = 'bay', player = 'traveler') {
    const life = new TownLife()
    life.connectTown(place, player, options)
    return life
  }
  return {
    options,
    enter,
    records,
    writes: () => writes,
    advance: (ms: number) => {
      time += ms
    },
  }
}

it('keeps all eight directions in both views, with a short turn across the angle seam', () => {
  const p: Heading = {}
  for (let sector = 0; sector < 8; sector++) {
    const motion = { x: Math.sin((sector * Math.PI) / 4), y: -Math.cos((sector * Math.PI) / 4) }
    updateHeading(p, motion, 1)
    expect(walkOctant(p, 'left')).toBe(sector)
    const projected = relativeMotion({ x: 0, y: 0 }, { x: 1, y: 0 }, motion)
    expect(walkOctant({ motion: projected }, 'left')).toBe((sector + 6) % 8)
  }
  updateHeading(p, { x: 0.02, y: 1 }, 1)
  updateHeading(p, { x: -0.02, y: 1 }, 1 / 60)
  expect(walkOctant(p, 'up')).toBe(4)
  updateHeading(p, { x: 0, y: -1 }, 1 / 60)
  expect([1, 7]).toContain(walkOctant(p, 'left'))
  updateHeading(p, { x: 0, y: -1 }, 0.2)
  expect(walkOctant(p, 'left')).toBe(0)
  updateHeading(p, undefined, 1)
  expect(walkOctant(p, 'left')).toBe(6)
  expect(p.motion).toBeUndefined()
})

it('assigns a profession, a collaborator and a separate indoor host to every site', () => {
  const life = new TownLife()
  for (const p of life.residents) {
    expect(life.closestFriend(p).name).toBe(p.job.partner)
    expect(life.closestFriend(life.closestFriend(p))).toBe(p)
  }
  for (const key of Object.keys(allStops) as Destination[]) {
    const host = shopkeeper(key)
    expect(host.job.work).toBe(key)
    expect(host.indoor).toBe(true)
    expect(host.area).toBe(areaOf(key))
    expect(host.route).toHaveLength(0)
    expect(host).not.toBe(shopkeeper(key))
    expect(life.residents[host.id].name).toBe(host.name)
  }
})

it('changes shifts at town midnight and limits a repeated conversation to one friendship day', () => {
  const cal = calendar(),
    life = cal.enter()
  const p = life.residents[0]
  const shifts = () => life.residents.map((q) => life.schedule(q))
  const before = shifts()
  const baseline = cal.writes()
  life.diary.talk(p)
  life.diary.talk(p)
  expect(life.diary.bond(p).chats).toBe(1)
  expect(cal.writes() - baseline).toBe(1)
  cal.advance(1000)
  life.update(0.01, 'night')
  expect(life.diary.day).toBe(townDay(cal.options.now()))
  expect(shifts()).not.toEqual(before)
  life.diary.talk(p)
  expect(life.diary.bond(p).chats).toBe(2)
  const reloaded = cal.enter()
  expect(reloaded.diary.bond(p)).toEqual(life.diary.bond(p))
  expect(cal.enter('other').diary.bond(p).chats).toBe(0)
  expect(cal.enter('bay', 'guest').diary.bond(p).chats).toBe(0)
  expect(cal.enter('a.b', 'c').diary.bond(p).chats).toBe(0)
  cal.enter('a', 'b.c').diary.talk(p)
  expect(cal.enter('a.b', 'c').diary.bond(p).chats).toBe(0)
})

it('remembers NPC encounters without any player chat and prefers a longtime friend over a new contact', () => {
  const cal = calendar(),
    life = cal.enter()
  const [a, b] = life.residents
  const baseline = cal.writes()
  life.diary.greet(a, b)
  life.diary.greet(b, a)
  expect(cal.writes() - baseline).toBe(1)
  expect(cal.enter().diary.encounter(b, a)?.days).toBe(1)
  cal.advance(1000)
  life.update(0.01, 'day')
  life.diary.greet(a, b)
  const later = cal.enter()
  expect(later.diary.encounter(a, b)?.days).toBe(2)
  expect(later.closestFriend(later.residents[a.id]).name).toBe(b.name)
  // Returning every day gives them no offline encounters.
  for (let i = 0; i < 28; i++) {
    cal.advance(86400_000)
    later.diary.advance()
  }
  const returnVisit = cal.enter()
  expect(returnVisit.closestFriend(returnVisit.residents[a.id]).name).toBe(a.job.partner)
  expect(returnVisit.diary.encounter(a, b)?.days).toBe(2)
})

it('records a drink only after both participants arrive and recalls it in the journal and conversation', () => {
  const cal = calendar(),
    life = cal.enter()
  const p = life.residents.find((p) => p.area === 'valley')!
  expect(life.send(p, 'coffee', true)).toBe(true)
  life.player = { x: 900, y: 490, facing: 'down', step: 0 }
  for (let i = 0; i < 1200 && p.route.length; i++) life.update(0.1, 'day')
  expect(p.area).toBe('bay')
  expect(p.route).toHaveLength(0)
  expect(life.diary.bond(p).outings).toBe(0)
  Object.assign(life.player, allStops.coffee)
  life.update(0.1, 'day')
  expect(life.guest).toBeUndefined()
  expect(life.diary.bond(p).outings).toBe(1)
  cal.advance(1000)
  const props = {
    life: cal.enter(),
    lang: 'zh' as const,
    name: (site: Destination) => site,
    travel: () => {},
  }
  const person = props.life.residents[p.id]
  const title = renderToStaticMarkup(createElement(ResidentVisit, { ...props, person, activity: '休息' }))
  expect(title).toContain('昨天在coffee')
  expect(title).toContain(person.job.zh)
  expect(title).toContain('今天有什么安排？')
  expect(title).toContain('聊聊')
  const journal = renderToStaticMarkup(createElement(ResidentLog, props))
  expect(journal).toContain(person.name)
  expect(journal).toContain('一起去过coffee')
})

it('keeps playing when saves are corrupt, stale or unavailable and detaches obsolete identities', () => {
  const cal = calendar()
  const life = cal.enter()
  const p = life.residents[0]
  life.diary.talk(p)
  const key = [...cal.records.keys()][0]
  for (const bad of [
    '{',
    'null',
    '{"version":8}',
    '{"version":1,"bonds":{"Taro":{"chats":-7,"talked":{"day":0,"at":"__proto__"}}}}',
  ]) {
    cal.records.set(key, bad)
    expect(cal.enter().diary.bond(p).chats).toBe(0)
  }
  const blocked = () => {
    throw new Error('Storage unavailable')
  }
  const detach = life.connectTown('private', 'safe', { storage: { getItem: blocked, setItem: blocked } })
  life.diary.talk(p)
  expect(life.diary.bond(p).chats).toBe(1)
  life.connectTown('b', 'other', cal.options)
  life.diary.talk(p)
  detach()
  expect(life.diary.bond(p).chats).toBe(1)
})

it('keeps the evening crowd off occupied seats through the shift with the busiest games room', () => {
  const life = new TownLife()
  life.connectTown('shift', 'reader', { now: () => Date.parse('2026-12-20T12:00:00+08:00') })
  const visited = new Set<string>()
  let clashes = 0
  for (let i = 0; i < 1800; i++) {
    life.update(0.2, i < 900 ? 'day' : i < 1350 ? 'sunset' : 'night')
    const standing = life.residents.filter((p) => !p.route.length)
    for (const p of standing) {
      visited.add(p.goal)
      for (const q of standing) {
        if (p.id < q.id && p.area === q.area && Math.abs(p.x - q.x) < 33 && Math.abs(p.y - q.y) < 45)
          clashes++
      }
    }
  }
  expect(visited.has('games')).toBe(true)
  expect(clashes).toBe(0)
})

const fullDay = 86400_000
it('settles only complete days of absence, matching a workplace or the same stop at the same time', () => {
  const cal = calendar(),
    leave = cal.enter()
  const [leo, june] = [leave.residents[15], leave.residents[17]]
  const [nori, byte] = [leave.residents[1], leave.residents[2]]
  const [kai, mei] = [leave.residents[6], leave.residents[11]]
  const guest = leave.residents[4]
  leave.diary.talk(guest)
  expect(leave.send(guest, 'tea', true)).toBe(true)
  const before = leave.diary.bond(guest)
  const initialWrites = cal.writes()
  // Leaving one second before midnight, then missing four complete days.
  cal.advance(1000 + 4 * fullDay)
  const life = cal.enter()
  expect(cal.writes() - initialWrites).toBe(1)
  expect(life.diary.encounter(leo, june)).toMatchObject({ days: 4, day: life.diary.day - 1, at: 'stage' })
  expect(life.diary.encounter(nori, byte)?.at).toBe('games')
  expect(life.diary.encounter(kai, mei)).toBeUndefined()
  expect(life.guest).toBeUndefined()
  for (const p of life.residents) {
    expect(life.diary.bond(p)).toEqual(p === life.residents[guest.id] ? before : { chats: 0, outings: 0 })
  }
  expect(cal.enter('another').diary.encounter(leo, june)).toBeUndefined()
  expect(cal.enter('bay', 'another').diary.encounter(leo, june)).toBeUndefined()
})

it('does not double-settle on refresh, clock rollback, a stale tab or a replayed transfer', () => {
  const cal = calendar(),
    original = cal.enter()
  const [a, b] = [original.residents[10], original.residents[24]]
  cal.advance(6 * fullDay)
  const next = cal.enter()
  const current = next.diary.day
  next.diary.talk(a)
  const snapshot = next.diary.encounter(a, b)
  const otherDevice = calendar()
  for (const [key, value] of cal.records) otherDevice.records.set(key, value)
  expect(otherDevice.enter().diary.encounter(a, b)).toEqual(snapshot)
  expect(otherDevice.enter().diary.bond(a).chats).toBe(1)
  expect(snapshot).toMatchObject({ days: 5, day: current - 1, at: 'office' })
  const n = cal.writes()
  expect(cal.enter().diary.encounter(a, b)).toEqual(snapshot)
  cal.advance(-9 * fullDay)
  const restored = cal.enter()
  expect(restored.diary.day).toBe(current)
  expect(restored.diary.bond(a).chats).toBe(1)
  restored.diary.talk(a)
  expect(cal.writes()).toBe(n)
  original.diary.talk(b)
  expect(cal.enter().diary.encounter(a, b)).toEqual(snapshot)
  cal.advance(9 * fullDay)
  expect(cal.enter().diary.encounter(a, b)).toEqual(snapshot)
  cal.advance(2 * fullDay)
  expect(cal.enter().diary.encounter(a, b)).toMatchObject({ days: 6, day: current + 1 })
})

it('caps long absences at the last four weeks and never processes the older gap on subsequent loads', () => {
  const cal = calendar(),
    life = cal.enter()
  const [a, b] = [life.residents[15], life.residents[17]]
  cal.advance(3650 * fullDay)
  const resumed = cal.enter()
  expect(resumed.diary.encounter(a, b)).toEqual({ days: 28, day: resumed.diary.day - 1, at: 'stage' })
  expect(cal.enter().diary.encounter(b, a)).toEqual(resumed.diary.encounter(a, b))
  cal.advance(fullDay)
  expect(cal.enter().diary.encounter(b, a)).toEqual(resumed.diary.encounter(a, b))
})

it('catches up a sleeping tab once, expires its old invitation and never counts a drink on wake', () => {
  const cal = calendar(),
    life = cal.enter()
  const [a, b] = [life.residents[15], life.residents[17]]
  const guest = life.residents[0]
  life.send(guest, 'coffee', true)
  life.player = { ...allStops.coffee, step: 0, facing: 'down' }
  life.update(0.01, 'day')
  cal.advance(3 * fullDay)
  life.update(0.01, 'day')
  expect(life.guest).toBeUndefined()
  expect(life.diary.encounter(a, b)?.days).toBe(2)
  life.update(0.01, 'day')
  expect(life.diary.encounter(a, b)?.days).toBe(2)
  expect(life.diary.bond(guest).outings).toBe(0)
})

it('migrates old journals without guessing an absence from the last conversation', () => {
  const cal = calendar(),
    life = cal.enter()
  const p = life.residents[2]
  life.diary.talk(p)
  const [k, v] = [...cal.records][0]
  const legacy = JSON.parse(v)
  delete legacy.activeDay
  cal.records.set(k, JSON.stringify(legacy))
  cal.advance(10 * fullDay)
  const restored = cal.enter()
  expect(restored.diary.bond(p).chats).toBe(1)
  expect(restored.diary.encounter(restored.residents[15], restored.residents[17])).toBeUndefined()
  expect(JSON.parse(cal.records.get(k)!).activeDay).toBe(restored.diary.day)
})
