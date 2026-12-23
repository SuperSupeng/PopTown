import { useEffect, useState } from 'react'
import type { Lang } from '../../shared/street'
import type { Destination } from '../packs/districts'
import type { Resident, TownLife } from './townLife'

type Props = {
  life: TownLife
  lang: Lang
  name: (site: Destination) => string
  travel: (site: Destination, arrived?: () => void) => void
}

// Walk to the doorstep to see the other resident arrive. Entering the
// activity immediately would hide them behind the interior scene.
export function visitNeighbor(life: TownLife, p: Resident, travel: Props['travel']) {
  const place = p.goal
  p.wait = Math.max(p.wait, 32)
  travel(place, () => {
    if (p.goal !== place || p.route.length || p === life.guest) return
    p.wait = Math.max(p.wait, 12)
    if (life.player) p.flip = p.x > life.player.x
    p.talk = 2.5
    p.cooldown = 10
    p.line = life.lang === 'zh' ? '我在这里！' : 'Over here!'
  })
}

function bondLabel(life: TownLife, p: Resident, lang: Lang) {
  const { chats, outings } = life.diary.bond(p)
  const level = chats + outings * 2
  const i = level >= 7 ? 3 : level >= 3 ? 2 : level > 0 ? 1 : 0
  return lang === 'zh'
    ? ['初见', '相识', '朋友', '挚友'][i]
    : ['New face', 'Acquaintance', 'Friend', 'Close friend'][i]
}

export function ResidentLog({ life, lang, name, travel }: Props) {
  const known = life.residents.filter((p) => life.diary.bond(p).chats || life.diary.bond(p).outings)
  if (!known.length) return null
  return (
    <details>
      <summary>
        {lang === 'zh' ? '认识的镇民' : 'My neighbors'} · {known.length} / {life.residents.length}
      </summary>
      <div className="day-list">
        {known.map((p) => {
          const { drink } = life.diary.bond(p)
          return (
            <button key={p.name} onClick={() => visitNeighbor(life, p, travel)}>
              <b>{p.name}</b> {bondLabel(life, p, lang)}
              {drink && ' · ' + (lang === 'zh' ? '一起去过' : 'Met at ') + name(drink.at)}
              <small>
                {p.route.length ? (lang === 'zh' ? '正前往 ' : 'En route to ') : ''}
                {name(p.goal)} →
              </small>
            </button>
          )
        })}
      </div>
    </details>
  )
}

export function ResidentVisit({
  life,
  person: p,
  lang,
  name,
  travel,
  activity,
}: Props & { person: Resident; activity: string }) {
  const l = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [reply, respond] = useState<'plans' | 'friend' | 'missed'>()
  const [last] = useState(() => life.diary.bond(p))
  const [friend] = useState(() => life.closestFriend(p))
  const plan = life.schedule(p)
  const encounter = life.diary.encounter(p, friend)
  const bond = life.diary.bond(p)
  const drink = p.goal === 'coffee' ? 'tea' : 'coffee'
  // The person keeps their route and waits until the conversation ends.
  useEffect(() => {
    p.chatting = true
    return () => {
      p.chatting = false
    }
  }, [p])

  const prev = last.drink ?? last.talked
  const ago = prev ? life.diary.day - prev.day : 0
  const when =
    ago === 0 ? l('今天', 'today') : ago === 1 ? l('昨天', 'yesterday') : l(ago + ' 天前', ago + ' days ago')
  const recall = last.drink
    ? l(
        when + '在' + name(last.drink.at) + '一起喝的那杯，味道真好。',
        'I enjoyed our drink at ' + name(last.drink.at) + ' ' + when + '.',
      )
    : last.talked
      ? ago === 0
        ? l('又见面啦！', 'Hi again!')
        : l(when + '跟你聊天很开心。', 'Good to see you again. I enjoyed our chat ' + when + '.')
      : ''
  const meet = () => {
    life.diary.talk(p)
    if (!life.send(p, drink, true)) return respond('missed')
    visitNeighbor(life, p, travel)
  }
  return (
    <>
      <small>
        {p.job[lang]} · {bondLabel(life, p, lang)} · {activity}
      </small>
      <div className="day-paper">
        {recall && <p>{recall}</p>}
        <p>{p.greeting[lang]}</p>
        {(bond.outings > 0 || bond.chats > 0) && (
          <small>
            {l(
              '聊过 ' + bond.chats + ' 天 · 一起喝过茶或咖啡 ' + bond.outings + ' 天',
              'Days chatting · ' + bond.chats + '　Days sharing drinks · ' + bond.outings,
            )}
          </small>
        )}
      </div>
      <div className="day-flex">
        <button
          onClick={() => {
            life.diary.talk(p)
            respond('plans')
          }}
        >
          {l('今天有什么安排？', 'Plans today?')}
        </button>
        <button
          onClick={() => {
            life.diary.talk(p)
            respond('friend')
          }}
        >
          {l('聊聊 ', 'Tell me about ')}
          {friend.name}
        </button>
      </div>
      <div aria-live="polite">
        {reply === 'plans' && (
          <p>
            {l(
              '我在' +
                name(p.job.work) +
                '工作。白天会去' +
                name(plan.day) +
                '，傍晚去' +
                name(plan.sunset) +
                '，夜里来' +
                name(plan.night) +
                '找我吧。',
              'I work at ' +
                name(p.job.work) +
                '. Today I’ll stop at ' +
                name(plan.day) +
                ', then ' +
                name(plan.sunset) +
                ' at sunset. After dark, try ' +
                name(plan.night) +
                '.',
            )}
          </p>
        )}
        {reply === 'friend' && (
          <>
            <p>
              {encounter
                ? l(
                    '我和 ' +
                      friend.name +
                      ' 最近一次在' +
                      name(encounter.at) +
                      '碰面。我们已经聊过 ' +
                      encounter.days +
                      ' 天了。',
                    'I last saw ' +
                      friend.name +
                      ' at ' +
                      name(encounter.at) +
                      '. We’ve caught up on ' +
                      encounter.days +
                      (encounter.days === 1 ? ' day.' : ' days.'),
                  )
                : l(
                    friend.name + ' 是我的老搭档，在' + name(friend.job.work) + '工作。',
                    friend.name + ' works at ' + name(friend.job.work) + '. We go way back.',
                  )}
            </p>
            <button onClick={() => visitNeighbor(life, friend, travel)}>
              {l('去找 ', 'Visit ')}
              {friend.name} · {name(friend.goal)} →
            </button>
          </>
        )}
        {reply === 'missed' && <p>{l('等我腾出手来，再约吧。', 'Let’s try again in a moment.')}</p>}
      </div>
      <div className="day-flex">
        <button className="primary" onClick={meet}>
          {drink === 'coffee' ? l('约杯咖啡', 'Meet for coffee') : l('约杯茶', 'Meet for tea')} →
        </button>
        <button onClick={() => visitNeighbor(life, p, travel)}>
          {l('去', 'Visit ')}
          {name(p.goal)} →
        </button>
      </div>
    </>
  )
}
