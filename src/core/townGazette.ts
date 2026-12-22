import { isDiscoverable } from '../../shared/places.mjs'
import { isSite, label, type Item } from '../game/trails/trailMap'
import type { OvernightGazette, OvernightEvent, TownActor, TownSnapshot } from '../../shared/street'
import type { CupNews } from '../game/keepsakes'

export type Finding = OvernightEvent & {
  id: string
  createdAt: number
  place: string
  cupId?: string
  trailTo?: string
}
const l = (zh: string, en: string) => ({ zh, en })

export function publicFindings(snapshot: TownSnapshot, cups: CupNews[] = [], trail: Item[] = []): Finding[] {
  const events: Finding[] = []
  function record(
    { id, createdAt }: { id: string; createdAt: number },
    place: string,
    icon: string,
    headline: Finding['headline'],
    detail: string,
    shopId?: string,
  ) {
    if (/(^|-)(seed|solo|local)-/.test(id) || !Number.isFinite(createdAt)) return
    const time = new Date(createdAt)
    const timeLabel =
      time.toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' }) +
      ' ' +
      time.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
    events.push({ id, createdAt, place, timeLabel, icon, headline, detail: l(detail, detail), shopId })
  }
  for (const b of snapshot.beadGallery)
    record(b, 'beads', '🧩', l('新拼豆挂件', 'Bead charm'), b.title + ' · ' + b.authorName, 'perler-studio')
  for (const p of snapshot.clayShelf)
    record(
      p,
      'clay',
      '🏺',
      l('泥塑出窑', 'Fresh from the kiln'),
      p.title + ' · ' + p.makers.join(' & '),
      'clay-studio',
    )
  for (const w of snapshot.wishes)
    record(w, 'tea', '🏮', l('茶屋的心愿灯', 'Tea house wish'), w.text + ' · ' + w.authorName, 'sakura-tea')
  for (const n of snapshot.notes)
    record(n, 'board', '📌', l('布告栏新帖', 'Town notice'), n.text + ' · ' + n.authorName)
  for (const m of snapshot.worldChat)
    if (m.actorKind === 'agent')
      record(m, 'fountain', '✦', l('分身在主街说', 'Agent on Main Street'), m.text + ' · ' + m.actorName)
  // Only the public shelf is eligible. Never read payloads or private drafts.
  for (const item of trail) {
    if (item.local || !isDiscoverable(item.kind) || !isSite(item.from) || !isSite(item.to)) continue
    record(
      item,
      item.from,
      '✉️',
      l(label(item.from, 'zh') + '的接力', 'Relay from ' + label(item.from, 'en')),
      [item.title, item.author, item.text.slice(0, 96)].filter(Boolean).join(' · '),
      'town-trail',
    )
  }
  for (const c of cups) {
    if (/(^|-)(seed|solo|local)-/.test(c.id) || !Number.isFinite(c.createdAt)) continue
    const detail =
      c.kind === 'created'
        ? l('一只手作杯刚刚上架。', 'A handmade cup joined the shelf.')
        : c.kind === 'selected'
          ? l('有客人挑中了一只手作杯。', 'A guest chose a handmade cup.')
          : l('有人留了一份礼物。', 'Someone left a little gift.')
    events.push({
      id: c.id,
      createdAt: c.createdAt,
      timeLabel: new Date(c.createdAt).toISOString().slice(5, 10),
      place: 'coffee',
      icon: '☕',
      headline: l('晴光咖啡', 'Sunbeam Coffee'),
      detail,
      cupId: c.cupId,
      shopId: 'sunbeam-coffee',
    })
  }
  return events.sort((a, b) => b.createdAt - a.createdAt)
}

export function townGazette(
  resident: TownActor,
  snapshot: TownSnapshot,
  cups: CupNews[] | undefined,
  issueNumber: number,
  trail: Item[] = [],
): OvernightGazette {
  const events = publicFindings(snapshot, cups, trail).slice(0, 3)
  return {
    id: 'bay-' + Date.now(),
    real: true,
    issueNumber,
    dateLabel: new Date().toLocaleDateString(),
    residentName: resident.name,
    residentAvatar: resident.avatar,
    headline: events.length ? l('今天，海湾有什么新鲜事？', 'Notes from the bay') : l('海湾还很安静', 'A quiet bay'),
    moodSummary: l('公开见闻 · 最近三则', 'Recent public events'),
    quoteOfTheNight: events.length
      ? l('循着这些小事，去镇上走走吧。', 'Follow a story around town.')
      : l('还没有消息。去工坊留下一件作品吧。', 'No news yet. Make something at the studio.'),
    events,
  }
}
