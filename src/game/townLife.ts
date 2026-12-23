import { ResidentDiary, residentSchedule, vocations, type Vocation, type DiaryOptions } from './residentDiary'
import { StreetSurprises } from './street/streetSurprises'
import { steps, walkFacing, walkerHeight, updateHeading, type Heading } from './street/walkCycle'
import type { Extras } from './keepsakes'
import type { Facing, Lang, TimeOfDay, TownActor } from '../../shared/street'
import { allStops, areaOf, passage, paths, type Destination, type Zone } from '../packs/districts'
import { distance, type Point } from '../packs/walk-map'
import type { Player } from './street/streetActors'

type Sheet = 'trades' | 'shore' | 'garden' | 'stage' | 'residents'
type Routine = [
  Sheet,
  number,
  string,
  number,
  number,
  boolean,
  Destination,
  Destination,
  Destination,
  Destination,
  string,
  string,
]
// Sprite, seat and direction, regular haunt, daytime errand, sunset stop, evening stop, greeting.
// prettier-ignore
const routines: Routine[] = [
  ['trades',0,'Taro',1180,384,false,'clay','tea','stage','diner','今天这窑杯子，釉色像退潮后的海。','The new glaze looks like the sea at low tide.'],
  ['trades',1,'Nori',1248,623,false,'beads','arcade','library','games','我在拼一幅像素日落，就差最后一粒橘色。','One orange bead left to finish my pixel sunset.'],
  ['trades',2,'Byte',1518,617,true,'arcade','beads','gym','games','等我关店，去桌游室破纪录吧！','Meet me at the games table after closing!'],
  ['trades',3,'Hana',1474,378,false,'tea','clay','yoga','zen','泡茶前，我会先听一会儿水声。','I listen to the water before I brew the tea.'],
  ['trades',4,'Koji',195,385,false,'coffee','vinyl','picnic','camp','试试今天的豆子？有一点杏子的甜味。','Today’s roast has a sweet hint of apricot.'],
  ['shore',0,'Mina',459,403,false,'vinyl','coffee','stage','camp','打烊后，来海边听我的新唱片吧。','Come hear the new record by the sea after closing.'],
  ['shore',1,'Kai',1162,809,false,'pier','board','lighthouse','diner','码头的鱼，最爱跟着灯塔的光游。','Fish follow the beam of the lighthouse.'],
  ['shore',2,'Otto',977,551,true,'board','hall','tea','library','我在抄旧镇志。那时候还没有这座钟楼呢。','The clock tower isn’t even in my old town atlas.'],
  ['shore',3,'Ren',160,797,false,'camp','vinyl','stage','pier','海浪刚好能给这首曲子打拍子。','The waves keep time for this tune.'],
  ['shore',4,'Yui',236,801,true,'camp','gacha','diner','picnic','棉花糖要转着烤，等它变成淡金色。','Keep turning the marshmallow until it goes golden.'],
  ['garden',0,'Finn',264,143,false,'picnic','office','diner','camp','我多带了一份三明治，分你一半。','Extra sandwich today. Want half?'],
  ['garden',1,'Mei',310,146,true,'picnic','coffee','yoga','library','上山前我喜欢在树下吃个苹果。','An apple under this tree before the climb.'],
  ['garden',2,'Aya',1553,381,true,'tea','zen','stage','pier','从山谷回来，连茶香都清楚了一点。','Tea smells brighter after a walk in the valley.'],
  ['garden',3,'Noa',678,551,false,'fountain','library','coffee','office','我的书签是一片干樱花。','I use a pressed blossom as a bookmark.'],
  ['garden',4,'Rin',719,554,true,'fountain','board','photo','games','你看到相馆橱窗里的合照了吗？','Did you see our group portrait at the photo shop?'],
  ['stage',0,'Leo',1369,119,false,'stage','tea','vinyl','camp','下一首歌，写的是山谷的第一场雨。','The next song is about the first rain in the valley.'],
  ['stage',1,'Ben',1320,174,false,'stage','gym','arcade','tea','听完这首，再去跑一小圈。','One more song, then a little run.'],
  ['stage',2,'June',1360,185,false,'stage','library','tea','pier','我在收集每一场演出的票根。','I save the stub from every show.'],
  ['stage',3,'Ivy',1423,179,false,'stage','yoga','zen','camp','我能在瀑布的声音里听见和弦。','There’s a chord in the sound of the falls.'],
  ['stage',4,'Sol',1479,175,false,'stage','zen','gym','lighthouse','等灯塔亮起来，我就去看海。','I’ll watch the sea when the lighthouse wakes up.'],
  ['residents',0,'Bo',738,408,false,'hall','office','board','diner','今天有一封没写收件人的信。是给你的吧？','An unaddressed letter today. Maybe it’s yours?'],
  ['residents',1,'Sora',776,401,true,'photo','picnic','pier','camp','傍晚的码头最适合拍照。','I love taking photographs on the pier at dusk.'],
  ['residents',2,'Pip',479,634,false,'gacha','photo','arcade','games','我来看看大家都抽到了什么。','What came out of your capsule?'],
  ['residents',3,'Lulu',546,634,true,'gacha','diner','beads','coffee','下次想抽一只薄荷绿的小猫。','Fingers crossed for a mint kitten.'],
  ['residents',4,'Ash',1341,651,false,'arcade','office','gym','games','写完最后一行代码，就下楼玩牌。','One more line of code, then cards downstairs.'],
  ['residents',5,'Theo',1380,657,true,'arcade','games','diner','office','我在试做一款两个人一起翻牌的游戏。','I’m testing a memory game for two.'],
]

// Some neighbors are already at work or on an outing when the doors open.
const morning: Partial<Record<string, Destination>> = {
  Byte: 'gym',
  Otto: 'library',
  Yui: 'diner',
  Mei: 'yoga',
  Aya: 'zen',
  Rin: 'office',
  Ben: 'gym',
  June: 'library',
  Ivy: 'yoga',
  Sol: 'zen',
  Sora: 'games',
  Lulu: 'diner',
  Ash: 'office',
  Theo: 'games',
}

const exchanges = [
  ['一起喝咖啡吗？', '好呀，我请客！', 'Coffee?', 'My treat!'],
  ['等会儿去哪？', '去山谷散步吧。', 'Where next?', 'The valley!'],
  ['今晚有演出！', '给我留个位。', 'Live music tonight!', 'Save me a seat.'],
  ['来一局翻牌？', '等我收工！', 'A game of pairs?', 'After work!'],
  ['食堂出新菜了。', '一起去尝尝？', 'New lunch menu!', 'Shall we go?'],
  ['书看完了吗？', '还有最后一页。', 'Finished the book?', 'One page left.'],
]

export type Resident = Point &
  Heading & {
    id: number
    job: Vocation
    sheet: Sheet
    row: number
    name: string
    seat: Point
    left: boolean
    home: Destination
    day: Destination
    sunset: Destination
    night: Destination
    greeting: { zh: string; en: string }
    area: Zone
    goal: Destination
    place: Point
    wait: number
    stride: number
    facing: Facing
    indoor?: boolean
    resting: number
    chatting?: boolean
    route: Point[]
    flip: boolean
    turn: number
    special: boolean
    talk: number
    line?: string
    cooldown: number
  }
export type Neighbor = Player &
  Extras &
  Pick<TownActor, 'name' | 'avatar' | 'id'> & {
    area: Zone
    actor?: TownActor
    activity: string
    end: number
    task: string
    desk: number
  }
export function seated(p: Resident) {
  return p.special && p.sheet !== 'residents' && !p.route.length
}

// Agents visit named landmarks. Translating the old tile coordinates to
// bay destinations lets the same actor walk on the painted town's paths.
const landmarks: [number, number, Destination][] = [
  [32, 26, 'fountain'],
  [7.5, 15, 'coffee'],
  [14.5, 15, 'vinyl'],
  [21.5, 15, 'beads'],
  [9.5, 25, 'photo'],
  [18.5, 25, 'gacha'],
  [42.5, 15, 'clay'],
  [49.5, 15, 'arcade'],
  [56.5, 15, 'tea'],
  [11, 4.8, 'picnic'],
  [49.5, 34, 'pier'],
  [12.5, 29.6, 'camp'],
  [54, 8.4, 'stage'],
]
type Walker = Neighbor & { route: Point[]; goal: Destination; stride: number }

function createResident(
  [sheet, row, name, x, y, left, home, day, sunset, night, zh, en]: Routine,
  id: number,
): Resident {
  const start = morning[name] ?? home
  const point = start === home ? { x, y } : { x: allStops[start].x, y: allStops[start].y }
  return {
    ...point,
    id,
    job: vocations[name],
    resting: 30,
    sheet,
    row,
    name,
    seat:
      sheet === 'residents' && Math.hypot(x - allStops[home].x, y - allStops[home].y) > 75
        ? allStops[home]
        : { x, y },
    left,
    home,
    day,
    sunset,
    night,
    greeting: { zh, en },
    area: areaOf(start),
    goal: start,
    place: point,
    wait: [1, 2, 9, 14, 20, 23].includes(id) ? 1 + (id % 5) : 9 + ((id * 13) % 24),
    stride: 0,
    facing: 'down',
    route: [],
    flip: left,
    turn: 0,
    special: start === home,
    talk: 0,
    cooldown: 0,
  }
}

export function shopkeeper(site: Destination): Resident {
  const id = routines.findIndex(([, , name]) => vocations[name].work === site)
  const p = createResident(routines[id], id)
  const { x, y } = allStops[site]
  return {
    ...p,
    x,
    y,
    place: { x, y },
    area: areaOf(site),
    goal: site,
    special: false,
    flip: false,
    indoor: true,
  }
}

export class TownLife {
  diary = new ResidentDiary()
  connectTown(space: string, traveler: string, options?: DiaryOptions) {
    const diary = new ResidentDiary(this.residents)
    diary.connect(space, traveler, options)
    this.guest = undefined
    this.diary = diary
    return () => {
      if (this.diary === diary) this.diary = new ResidentDiary()
    }
  }

  places: ReturnType<typeof import('./living/worldClient').signs> = []
  displays: ReturnType<typeof import('./street/streetShowcase').storefronts> = []
  agents: Walker[] = []
  scout?: Walker
  surprises = new StreetSurprises()
  private itinerary: Destination[] = []
  explore(tone: number | undefined, area: Zone, me: TownActor, pet?: string[]) {
    if (tone === undefined) {
      this.scout = undefined
      return
    }
    if (this.scout?.area === area) {
      this.scout.pet = pet
      return
    }
    const start =
      this.player && this.area === area
        ? this.player
        : area === 'commons'
          ? { x: 836, y: 482 }
          : area === 'valley'
            ? { x: 836, y: 690 }
            : allStops.fountain
    const trips: Destination[][] = [
      ['pier', 'lighthouse', 'camp', 'gate'],
      ['clay', 'beads', 'coffee', 'photo'],
      ['vinyl', 'stage', 'camp', 'arcade'],
      ['picnic', 'tea', 'coffee', 'hall'],
    ]
    this.itinerary =
      area === 'bay'
        ? trips[tone]
        : area === 'commons'
          ? ['library', 'office', 'diner', 'games']
          : ['zen', 'yoga', 'gym']
    const name = this.lang === 'zh' ? '寻访中的分身' : 'My scout'
    const actor: TownActor = {
      ...me,
      id: 'my-scout',
      name,
      kind: 'agent',
      avatar: 'agent_holo',
      bubbleText: undefined,
      equippedHandheld: undefined,
    }
    const goal = this.itinerary[0]
    this.scout = {
      name,
      area,
      id: actor.id,
      actor,
      avatar: actor.avatar,
      goal,
      x: start.x,
      y: start.y,
      step: 0,
      stride: 0,
      facing: 'down',
      route: paths[area].route(start, allStops[goal]),
      activity: '',
      end: 0,
      task: '',
      desk: -1,
      pet,
    }
  }
  syncAgents(actors: TownActor[]) {
    this.agents = actors
      .filter((a) => a.kind === 'agent' && a.isOnline)
      .map((actor) => {
        const goal = landmarks.find(([x, y]) => x === actor.x && y === actor.y)?.[2] ?? 'fountain'
        const old = this.agents.find((p) => p.id === actor.id)
        const { id, avatar, name } = actor
        if (old) {
          if (old.goal !== goal) old.route = paths.bay.route(old, allStops[goal])
          return { ...old, goal, actor, name, avatar }
        }
        const { x, y } = allStops[goal]
        return {
          area: 'bay',
          id,
          avatar,
          name,
          actor,
          x,
          y,
          goal,
          step: 0,
          stride: 0,
          facing: 'down',
          route: [],
          activity: '',
          end: 0,
          task: '',
          desk: -1,
        }
      })
  }
  private walkAgents(dt: number) {
    const scout = this.scout
    if (scout && !scout.route.length) {
      scout.goal = this.itinerary[(this.itinerary.indexOf(scout.goal) + 1) % this.itinerary.length]
      scout.route = paths[scout.area].route(scout, allStops[scout.goal])
    }
    for (const p of scout ? [...this.agents, scout] : this.agents) {
      const x = p.x,
        y = p.y
      let budget = dt * 170
      while (p.route.length && budget > 0) {
        const target = p.route[0],
          d = distance(p, target),
          dx = target.x - p.x,
          dy = target.y - p.y
        p.facing = walkFacing(dx, dy, p.facing)
        p.stride += Math.min(budget, d)
        if (d > budget) {
          p.x += (dx * budget) / d
          p.y += (dy * budget) / d
          break
        }
        p.x = target.x
        p.y = target.y
        budget -= d
        p.route.shift()
      }
      if (!p.route.length) p.stride = 0
      updateHeading(p, p.stride ? { x: p.x - x, y: p.y - y } : undefined, dt)
      Object.assign(p, steps(p.stride))
    }
  }
  residents: Resident[] = routines.map(createResident)
  lang: Lang = 'zh'
  area: Zone = 'bay'
  player?: Player
  neighbors: Neighbor[] = []
  extras: Extras = {}
  deskRequest?: Point
  meetAt?: Point & { area: Zone }
  guest?: Resident
  private invitedOn = 0
  focusing = false
  private phase: TimeOfDay = 'day'
  private conversation = 0
  private silence = { bay: 0.65, commons: 1.2, valley: 1.6 }

  constructor() {
    // Several older residents use the same shop's door as their home.
    // Give the second arrival its own seat instead of stacking avatars.
    for (const p of this.residents) {
      if (this.residents.some((q) => q.id < p.id && q.home === p.home && distance(q.seat, p.seat) < 33))
        p.seat = this.vacancy(p, p.home)
    }
    for (const p of this.residents) {
      if (p.special) continue
      p.place = this.vacancy(p, p.goal)
      p.x = p.place.x
      p.y = p.place.y
      p.flip = p.x > allStops[p.goal].x
      p.wait += (p.id * 5) % 19
    }
  }

  pick(zone: Zone, point: Point) {
    return this.residents
      .filter(
        (p) =>
          p.area === zone &&
          Math.abs(p.x - point.x) < 20 &&
          point.y > p.y - walkerHeight(p.y) &&
          point.y < p.y + 4,
      )
      .sort((a, b) => b.y - a.y)[0]
  }

  private vacancy(p: Resident, goal: Destination) {
    const area = areaOf(goal),
      at = allStops[goal]
    // Reserve the seats even while their owners are away. A returning
    // shopkeeper should never have to sit on top of another visitor.
    const reserved: Point[] = []
    for (const q of this.residents) {
      if (q === p) continue
      if (areaOf(q.goal) === area) reserved.push(q.place)
      if (areaOf(q.home) === area) reserved.push(q.seat)
    }
    if (area === this.area && this.player) reserved.push(this.player)
    let aroundCorner: Point | undefined
    // At night the games room can fill up. Look along the next stretch
    // of pavement before reusing an occupied door or giving up the errand.
    for (const gap of [52, 39, 34]) {
      for (const r of gap === 34 ? [44, 68, 95, 126, 154, 177, 198, 222] : [56, 76, 98, 122, 146]) {
        for (let i = 0; i < 24; i++) {
          const a = ((i + (p.id % 2) * 12) * Math.PI) / 12
          const x = Math.round(at.x + Math.cos(a) * r)
          const y = Math.round(at.y + Math.sin(a) * r)
          if (!paths[area].canWalk(x, y)) continue
          if (reserved.some((q) => Math.abs(q.x - x) < gap && Math.abs(q.y - y) < Math.max(45, gap + 6)))
            continue
          if (paths[area].clearPath(at, { x, y })) return { x, y }
          aroundCorner ??= { x, y }
        }
      }
    }
    return aroundCorner ?? { x: at.x, y: at.y }
  }

  send(p: Resident, goal: Destination, together = false) {
    const place = goal === p.home && !together ? p.seat : this.vacancy(p, goal)
    const area = areaOf(goal)
    const route = paths[p.area].route(p, area === p.area ? place : passage(p.area, area))
    if (!route.length) return false
    const first = route.find((q) => distance(q, p) > 0) ?? place
    p.facing = walkFacing(first.x - p.x, first.y - p.y)
    updateHeading(p, { x: first.x - p.x, y: first.y - p.y }, 0)
    if (!p.route.length) p.stride = 0
    Object.assign(p, {
      goal,
      route,
      place,
      special: false,
      resting: 0,
      wait: together ? 42 : 9 + ((p.id * 7 + p.turn * 11) % 18),
      talk: 0,
      line: undefined,
    })
    if (together) {
      this.diary.advance()
      this.guest = p
      this.invitedOn = this.diary.day
    }
    return true
  }

  private calendarCheck = 0
  // Recompute a shift from the town's date. A change of time or a new day
  // never teleports an actor or interrupts an evening out at midnight.
  schedule(p: Resident) {
    return residentSchedule(p, this.diary.day)
  }
  closestFriend(p: Resident) {
    return this.residents.reduce(
      (best, q) => (q !== p && this.diary.affinity(p, q) > this.diary.affinity(p, best) ? q : best),
      this.residents.find((q) => q.name === p.job.partner)!,
    )
  }
  private errand(p: Resident, phase: TimeOfDay) {
    const next = this.schedule(p)[phase]
    if (p.turn % 3 === 2) {
      // Drop in on a friend, or revisit a favourite table from a past outing.
      const friend = this.closestFriend(p)
      const drink = this.diary.bond(p).drink
      if (drink && drink.day < this.diary.day && p.goal !== drink.at) return drink.at
      if (!friend.route.length && friend.wait > 8 && friend.goal !== p.goal) return friend.goal
    }
    // Every other trip returns to the workplace or the original seat.
    if (next !== p.goal) return next
    const stop = p.turn % 3 === 1 ? p.job.work : p.home
    return stop === p.goal ? p.day : stop
  }
  private meet(p: Resident) {
    if (
      !this.player ||
      p.area !== this.area ||
      !(p.goal === 'coffee' || p.goal === 'tea') ||
      distance(this.player, allStops[p.goal]) > 90
    )
      return
    this.guest = undefined
    if (!this.diary.meet(p, p.goal, this.invitedOn)) return
    p.flip = p.x > this.player.x
    p.wait = Math.max(p.wait, 12)
    p.talk = 4
    p.cooldown = 12
    p.line = this.lang === 'zh' ? '你来了！趁热喝吧。' : 'You made it! Cheers!'
  }

  private greet(p: Resident) {
    if (p.cooldown > 0 || p.wait < 5 || this.silence[p.area] > 0) return
    const friend = this.residents
      .filter(
        (q) =>
          q !== p &&
          !q.chatting &&
          q !== this.guest &&
          q.area === p.area &&
          !q.route.length &&
          q.wait > 5 &&
          q.cooldown <= 0 &&
          distance(p, q) < 99 &&
          distance(p, q) > 25 &&
          Math.abs(p.y - q.y) < 45,
      )
      .sort((a, b) => this.diary.affinity(p, b) - this.diary.affinity(p, a))[0]
    if (!friend) return
    const known = this.diary.encounter(p, friend)
    const lines =
      known && known.day < this.diary.day
        ? [friend.name + '，又见面了！', '还坐老地方？', 'Hi again, ' + friend.name + '!', 'Our usual table?']
        : exchanges[this.conversation++ % exchanges.length]
    this.diary.greet(p, friend)
    const index = this.lang === 'zh' ? 0 : 2
    p.flip = p.x > friend.x
    friend.flip = !p.flip
    Object.assign(p, { talk: 2.5, line: lines[index], cooldown: 20 })
    Object.assign(friend, { talk: 5, line: lines[index + 1], cooldown: 20 })
    this.silence[p.area] = 8
  }

  update(dt: number, phase: TimeOfDay) {
    this.calendarCheck -= dt
    let newDay = false
    if (this.calendarCheck <= 0 || this.guest) {
      this.calendarCheck = 1
      newDay = this.diary.advance()
      // A live invitation may cross midnight. After whole days asleep the
      // player needs to invite the guest again before a drink can count.
      if (this.guest && this.diary.day - this.invitedOn > 1) this.guest = undefined
    }
    this.walkAgents(dt)
    for (const zone of ['bay', 'commons', 'valley'] as const) this.silence[zone] -= dt
    for (const p of this.residents) {
      p.cooldown -= dt
      p.talk -= dt
      if (p.chatting) continue
      if (!p.route.length) {
        if (this.guest === p) this.meet(p)
        p.resting += dt
        if ((newDay || phase !== this.phase) && this.guest !== p)
          p.wait = Math.min(p.wait, 2 + ((p.id * 7) % 13))
        if (p !== this.guest) this.greet(p)
        p.wait -= dt
        if (p.wait <= 0) {
          if (this.guest === p) this.guest = undefined
          let goal = this.errand(p, phase)
          // Alternate errands across the three districts. Delay returning
          // to a busy bay, without affecting player invitations or short walks.
          const outing = morning[p.name]
          if (outing && p.turn === 0) goal = p.home
          if (areaOf(goal) === 'bay' && this.residents.filter((q) => areaOf(q.goal) === 'bay').length >= 14) {
            if (p.area !== 'bay') {
              p.wait = 3 + (p.id % 5)
              continue
            }
            if (outing && goal !== p.home) goal = outing
          }
          p.turn++
          if (!this.send(p, goal === p.goal ? p.home : goal)) p.wait = 3
        }
        continue
      }
      const x = p.x,
        y = p.y
      let step = dt * (55 + ((p.id * 7) % 25))
      while (p.route.length && step > 0) {
        const target = p.route[0],
          d = distance(target, p)
        p.stride += Math.min(d, step)
        if (d > step) {
          p.x += ((target.x - p.x) * step) / d
          p.y += ((target.y - p.y) * step) / d
          break
        }
        p.x = target.x
        p.y = target.y
        step -= d
        p.route.shift()
      }
      if (p.route.length) {
        if (p.x !== x || p.y !== y) {
          const motion = { x: p.x - x, y: p.y - y }
          updateHeading(p, motion, dt)
          p.facing = walkFacing(motion.x, motion.y, p.facing)
        }
        continue
      }
      updateHeading(p, undefined, dt)
      const zone = areaOf(p.goal)
      if (zone !== p.area) {
        const gate = passage(zone, p.area)
        p.area = zone
        p.x = gate.x
        p.y = gate.y
        p.route = paths[zone].route(p, p.place)
        const next = p.route[0] ?? p.place
        p.facing = walkFacing(next.x - p.x, next.y - p.y)
      } else {
        if (this.guest === p) {
          p.line = this.lang === 'zh' ? '给你留了座！' : 'Saved you a seat!'
          p.talk = 2.5
          p.cooldown = 10
        }
        p.special = p.place === p.seat
        p.flip = p.special ? p.left : p.x > allStops[p.goal].x
        if (this.guest === p) this.meet(p)
      }
    }
    this.phase = phase
  }
}
