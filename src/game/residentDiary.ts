import { townDay } from './street/climate'
import { allStops, type Destination } from '../packs/districts'
import type { Resident } from './townLife'

export type Vocation = { work: Destination; zh: string; en: string; partner: string }
export const vocations: Record<string, Vocation> = {}
function pair(a: [string, Destination, string, string], b: [string, Destination, string, string]) {
  for (const [name, work, zh, en] of [a, b])
    vocations[name] = { work, zh, en, partner: name === a[0] ? b[0] : a[0] }
}
// A regular collaborator gives each resident a reason to visit another
// workplace, even before the first new friendships form in the square.
// prettier-ignore
{
  pair(['Taro','clay','陶艺师','Potter'], ['Hana','tea','茶师','Tea brewer'])
  pair(['Nori','beads','拼豆设计师','Bead artist'], ['Byte','arcade','街机技师','Arcade technician'])
  pair(['Koji','coffee','咖啡师','Barista'], ['Mina','vinyl','唱片店主','Record dealer'])
  pair(['Kai','pier','渔夫','Fisher'], ['Sol','lighthouse','守塔人','Lighthouse keeper'])
  pair(['Ren','camp','民谣歌手','Folk singer'], ['Leo','stage','吉他手','Guitarist'])
  pair(['Yui','diner','厨师','Chef'], ['Mei','picnic','果园主','Orchard keeper'])
  pair(['Finn','office','建筑师','Architect'], ['Otto','board','镇志编纂员','Town chronicler'])
  pair(['Aya','zen','冥想老师','Meditation teacher'], ['Ivy','yoga','瑜伽教练','Yoga instructor'])
  pair(['Noa','library','图书管理员','Librarian'], ['June','stage','演出策划','Show producer'])
  pair(['Rin','fountain','花艺师','Florist'], ['Sora','photo','摄影师','Photographer'])
  pair(['Ben','gym','健身教练','Trainer'], ['Ash','office','程序员','Developer'])
  pair(['Bo','hall','邮递员','Post carrier'], ['Lulu','gate','导游','Guide'])
  pair(['Pip','gacha','玩具设计师','Toy designer'], ['Theo','games','桌游设计师','Game designer'])
}

export function residentSchedule(p: Resident, date: number) {
  const shift = (date + p.id) % 7
  const friend = vocations[p.job.partner]
  const work = p.job.work === p.home ? p.day : p.job.work
  const day = shift === 0 ? friend.work : shift === 3 ? p.day : work
  const sunset = shift === 2 ? friend.work : p.sunset
  const night = shift === 5 ? (p.night === 'games' ? 'diner' : 'games') : p.night
  return { day, sunset, night }
}
// Four complete seven-day rotations keep even a years-old save bounded.
// At 26 residents this checks at most 28 × 4 × 325 pairs.
const maxOfflineDays = 28

type Drink = 'coffee' | 'tea'
type Visit = { day: number; at: Destination }
type Bond = {
  chats: number
  outings: number
  talked?: Visit
  drink?: Visit
}
type Encounter = { days: number; day: number; at: Destination }
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>
export type DiaryOptions = { storage?: StorageLike; now?: () => number }

function browserStorage() {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}
const count = (n: unknown) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000 ? n : 0
function visit(v: unknown, day: number): Visit | undefined {
  if (
    !v ||
    typeof v !== 'object' ||
    !('day' in v) ||
    count(v.day) !== v.day ||
    v.day > day ||
    !('at' in v) ||
    typeof v.at !== 'string' ||
    !Object.hasOwn(allStops, v.at)
  )
    return
  return { day: v.day, at: v.at as Destination }
}
function key(a: Resident, b: Resident) {
  return [a.name, b.name].sort().join('/')
}

// Each record is keyed by the two names and updated at most once a day.
// Stored data cannot add actors, supply speech text or override destinations.
export class ResidentDiary {
  private bonds: Record<string, Bond> = {}
  private encounters: Record<string, Encounter> = {}
  private storage?: StorageLike
  private spaceKey = ''
  private now?: () => number
  day = 0
  private snapshot?: string
  constructor(private readonly residents: readonly Resident[] = []) {}

  connect(
    space: string,
    traveler: string,
    { storage = browserStorage(), now = Date.now }: DiaryOptions = {},
  ) {
    this.now = now
    this.day = -1
    this.snapshot = undefined
    this.bonds = {}
    this.encounters = {}
    this.storage = storage
    this.spaceKey = 'poptown.town.residents.v1.' + JSON.stringify([space, traveler])
    this.restore()
    if (this.day < 0) {
      // A new or pre-calendar save has no reliable departure date.
      this.day = townDay(now())
      this.save()
    } else this.advance()
  }

  // A second tab can wake from a much older snapshot. Refresh at writes
  // and day boundaries, never on every animation frame.
  private restore() {
    try {
      const raw = this.storage?.getItem(this.spaceKey)
      if (!raw || raw === this.snapshot) return
      const saved = JSON.parse(raw)
      if (!saved || saved.version !== 1) return
      this.snapshot = raw
      const active = count(saved.activeDay) === saved.activeDay ? saved.activeDay : -1
      if (active < this.day) return
      this.day = active
      const through = active < 0 ? townDay(this.now?.()) : active
      for (const name of Object.keys(vocations)) {
        const b = saved.bonds?.[name]
        if (b) {
          const talked = visit(b.talked, through),
            drink = visit(b.drink, through)
          const validDrink = drink && (drink.at === 'coffee' || drink.at === 'tea') ? drink : undefined
          this.bonds[name] = {
            talked,
            drink: validDrink,
            chats: talked ? count(b.chats) : 0,
            outings: validDrink ? count(b.outings) : 0,
          }
        }
        for (const other of Object.keys(vocations)) {
          if (other <= name) continue
          const pair = name + '/' + other
          const e = saved.encounters?.[pair]
          const recent = visit(e, through)
          if (recent && count(e.days)) this.encounters[pair] = { ...recent, days: e.days }
        }
      }
    } catch {
      /* Storage may be unavailable or the old save malformed. */
    }
  }

  advance() {
    const today = this.now ? townDay(this.now()) : this.day
    if (today <= this.day) return false
    this.restore()
    if (today > this.day) {
      // Both the departure and the return date are live days. Skip older
      // gaps permanently and write the entire catch-up in one transaction.
      for (let day = Math.max(this.day + 1, today - maxOfflineDays); day < today; day++) this.settle(day)
      this.day = today
      this.save()
    }
    return true
  }
  private settle(day: number) {
    const byTime = Array.from({ length: 4 }, () => new Map<Destination, Resident[]>())
    for (const p of this.residents) {
      const plan = residentSchedule(p, day)
      const stops = [p.job.work, plan.day, plan.sunset, plan.night]
      for (const [slot, at] of stops.entries()) {
        const visitors = byTime[slot].get(at) ?? []
        for (const q of visitors) this.remember(p, q, at, day)
        visitors.push(p)
        byTime[slot].set(at, visitors)
      }
    }
  }
  private save() {
    try {
      if (!this.storage) return
      const raw = JSON.stringify({
        version: 1,
        activeDay: this.day,
        bonds: this.bonds,
        encounters: this.encounters,
      })
      this.storage.setItem(this.spaceKey, raw)
      this.snapshot = raw
    } catch {
      /* Session memory still works if quota is exhausted. */
    }
  }
  bond(p: Resident): Readonly<Bond> {
    return this.bonds[p.name] ?? { chats: 0, outings: 0 }
  }
  talk(p: Resident) {
    this.restore()
    this.advance()
    const b = (this.bonds[p.name] ??= { chats: 0, outings: 0 })
    if (b.talked?.day === this.day) return
    this.bonds[p.name] = { ...b, talked: { day: this.day, at: p.goal }, chats: b.chats + 1 }
    this.save()
  }
  meet(p: Resident, at: Drink, invitedOn = this.day) {
    this.restore()
    this.advance()
    if (this.day - invitedOn > 1) return false
    const b = (this.bonds[p.name] ??= { chats: 0, outings: 0 })
    if (b.drink?.day === this.day && b.drink.at === at) return true
    const outings = b.outings + Number(b.drink?.day !== this.day)
    this.bonds[p.name] = { ...b, outings, drink: { day: this.day, at } }
    this.save()
    return true
  }
  encounter(a: Resident, b: Resident) {
    return this.encounters[key(a, b)]
  }
  private remember(a: Resident, b: Resident, at: Destination, day: number) {
    const pair = key(a, b)
    const old = this.encounters[pair]
    if (old && old.day >= day) return false
    this.encounters[pair] = { days: (old?.days ?? 0) + 1, day, at }
    return true
  }
  greet(a: Resident, b: Resident) {
    this.restore()
    this.advance()
    if (this.remember(a, b, a.goal, this.day)) this.save()
  }
  affinity(a: Resident, b: Resident) {
    const e = this.encounter(a, b)
    // New people can become closer than a regular collaborator. Long
    // absences slowly change preferences but don't erase a shared history.
    return (
      (a.job.partner === b.name ? 2 : 0) +
      (e ? Math.max(0, 2 * e.days - Math.floor((this.day - e.day) / 7)) : 0)
    )
  }
}
