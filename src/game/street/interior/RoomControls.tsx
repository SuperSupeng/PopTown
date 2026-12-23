import { useEffect, useState, type RefObject } from 'react'
import type { Lang } from '../../../../shared/street'
import { soundEngine, VINYL_TRACKS } from '../../../core/sound'
import { books, bookPosition, savePage, deskKey, readLocal, writeLocal } from '../../trails/deskMemory'
import type { Station } from './rooms'
import {
  breathing,
  breaths,
  beadColors,
  glazes,
  notes,
  signals,
  suits,
  strikeWindow,
  timeLeft,
  type RoomMotion,
  type RoomDay,
} from './session'

type Props = {
  play: RoomMotion
  day: RoomDay
  lang: Lang
  canvas: RefObject<HTMLCanvasElement | null>
  spot?: Station
  paused?: boolean
  onUse: () => void
  move: (s: Station) => void
  stations: Station[]
}
const complete = (detail: string) => window.dispatchEvent(new CustomEvent('town:completed', { detail }))
const tr = (lang: Lang) => (cn: string, en: string) => (lang === 'zh' ? cn : en)
type Activity = Props & { spot: Station }
function useSeconds({ play, paused }: Props) {
  const [time, tick] = useState(() => play.seconds)
  useEffect(() => {
    if (paused) return
    const id = setInterval(() => tick(play.seconds), 80)
    return () => clearInterval(id)
  }, [play, paused])
  return time
}
function Office({ day, spot, play, lang, stations, move }: Activity) {
  const l = tr(lang)
  const [task, write] = useState('')
  const [list, update] = useState<{ text: string; done: boolean }[]>(() => {
    try {
      const raw = JSON.parse(sessionStorage.getItem(deskKey + '.notes') ?? '[]')
      return Array.isArray(raw)
        ? raw.filter((t) => t && typeof t.text === 'string' && typeof t.done === 'boolean').slice(0, 3)
        : []
    } catch {
      return []
    }
  })
  const [note, setNote] = useState('')
  useEffect(() => {
    play.checks = list.filter((item) => item.done).length
  }, [list, play])
  function save(items: typeof list) {
    update(items)
    try {
      sessionStorage.setItem(deskKey + '.notes', JSON.stringify(items))
    } catch {
      /* private browsing */
    }
  }
  const peer = day.occupied[spot.index]
  const seat = day.seat
  const desk = stations.find((s) => s.act === 'work' && s.index === seat)
  const board = spot.act === 'plan'
  const pinboard = stations.find((s) => s.act === 'plan')
  const mate = peer ?? day.focused[0]
  function join() {
    if (!mate || day.end) return
    day.start(peer ? seat : spot.index, mate.end, task)
    if (peer && desk) move(desk)
  }
  return (
    <>
      {board && <span>{l('我的便签 · 仅本标签页', 'Private notes in this tab')}</span>}
      {!board && pinboard && (
        <button onClick={() => move(pinboard)}>
          {l('我的便签', 'My notes')} · {list.filter((i) => i.done).length}/{list.length}
        </button>
      )}
      {list.map((item, i) => (
        <span className="room-note" key={i}>
          <button
            aria-pressed={item.done}
            onClick={() => save(list.map((v, n) => (n === i ? { ...v, done: !v.done } : v)))}
          >
            {item.done ? '✓' : '□'} {item.text}
          </button>
          {board && (
            <button aria-label={l('删除', 'Delete')} onClick={() => save(list.filter((_, n) => n !== i))}>
              ×
            </button>
          )}
        </span>
      ))}
      {board ? (
        <>
          {list.length < 3 && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (note.trim()) {
                  save([...list, { text: note.trim(), done: false }])
                  setNote('')
                }
              }}
            >
              <input
                aria-label={l('便签', 'Note')}
                value={note}
                maxLength={26}
                onChange={(e) => setNote(e.target.value)}
                placeholder={l('下一件小事', 'One small task')}
              />
              <button disabled={!note.trim()}>{l('钉上去', 'Pin')}</button>
            </form>
          )}
          {desk && (
            <button onClick={() => move(desk)}>
              {l('去工位', 'Go to desk')} {seat + 1} →
            </button>
          )}
        </>
      ) : day.end > 0 ? (
        <>
          <b>
            {day.task} · {timeLeft(day.end - day.now)}
          </b>
          {seat !== spot.index &&
            (desk ? (
              <button onClick={() => move(desk)}>
                {l('回到工位', 'Return to desk')} {seat + 1}
              </button>
            ) : (
              <span>{l('长桌', 'Shared table')}</span>
            ))}
          <button onClick={day.stop}>{l('结束专注', 'End focus')}</button>
        </>
      ) : (
        <>
          {day.finished && <b>{l('这一轮完成了。', 'Session complete.')}</b>}
          {!peer && (
            <>
              <input
                maxLength={56}
                value={task}
                onChange={(e) => write(e.target.value)}
                aria-label={l('公开目标', 'Public goal')}
                placeholder={l('目标可选，同房间可见', 'Optional goal · visible to room')}
              />
              {[5, 25, 50].map((n) => (
                <button key={n} onClick={() => day.start(spot.index, Date.now() + n * 60000, task)}>
                  {n}
                  {l(' 分钟', ' min')}
                </button>
              ))}
            </>
          )}
          {mate && (
            <>
              <span>
                {mate.name} · {mate.task} · {timeLeft(mate.end - day.now)}
              </span>
              <button onClick={join}>{l('一起收工', 'Join timer')}</button>
            </>
          )}
          {peer && desk && (
            <button onClick={() => move(desk)}>
              {l('坐空位', 'Free desk')} {seat + 1}
            </button>
          )}
        </>
      )}
    </>
  )
}

// Only sound the bowl after an explicit gesture. Inharmonic partials decay
// separately, and standing up releases the audio context.
function Stillness(props: Activity) {
  const { lang, spot, play, paused } = props,
    l = tr(lang)
  const time = useSeconds(props)
  const { lift, inhale, done, round } = breathing(time)
  const [audio, setAudio] = useState<AudioContext>()
  const sitting = spot.act === 'breathe'
  useEffect(() => {
    if (done && sitting) complete('zen')
  }, [done, sitting])
  useEffect(
    () => () => {
      if (audio) void audio.close().catch(() => {})
    },
    [audio],
  )
  useEffect(() => {
    if (paused && audio) setAudio(undefined)
  }, [paused, audio])
  function ring() {
    play.touch()
    if (!window.AudioContext) return
    const ctx = audio ?? new AudioContext()
    if (!audio) setAudio(ctx)
    void ctx.resume().catch(() => {})
    const now = ctx.currentTime
    for (const [freq, peak, duration] of [
      [330, 0.075, 5],
      [333, 0.038, 4],
      [892, 0.026, 2.8],
      [1652, 0.014, 1.5],
    ]) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(peak, now + 0.035)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now)
      osc.stop(now + duration)
    }
  }
  return (
    <>
      {sitting &&
        (done ? (
          <>
            <span>{l('四轮已满，想坐多久都可以。', 'Four rounds. Stay as long as you like.')}</span>
            <button
              onClick={() => {
                play.seconds = 0
                play.pulse = -10
              }}
            >
              {l('再来四轮', 'Repeat')}
            </button>
          </>
        ) : (
          <>
            <b>{inhale ? l('吸气', 'Inhale') : l('呼气', 'Exhale')}</b>
            <progress max={1} value={lift} />
            <span>
              {round} / {breaths}
            </span>
          </>
        ))}
      <button data-tap onClick={ring}>
        {l('轻敲一声', 'Ring once')}
      </button>
      {!sitting && <button onClick={() => props.move(props.stations[0])}>{l('去静坐', 'Meditate')}</button>}
    </>
  )
}
function Library({ spot, play, lang }: Activity) {
  const l = tr(lang),
    index = spot.index,
    book = books[index][lang]
  const [page, turn] = useState(() => bookPosition(index).page)
  useEffect(() => savePage(index, page), [index, page])
  function flip(delta: number) {
    play.touch()
    turn(page + delta)
    if (page + delta === book.length - 1) complete('library')
  }
  return (
    <>
      <b>
        {book[0]} · {page}/{book.length - 1}
      </b>
      <span className="room-page">{book[page]}</span>
      <button disabled={page <= 1} onClick={() => flip(-1)}>
        ← {l('上一页', 'Back')}
      </button>
      <button data-tap disabled={page === book.length - 1} onClick={() => flip(1)}>
        {page === book.length - 1 ? l('读完了', 'Finished') : l('下一页 →', 'Next →')}
      </button>
    </>
  )
}
function Tea({ lang, play }: Activity) {
  const l = tr(lang)
  const teas = [l('龙井', 'Longjing'), l('乌龙', 'Oolong'), l('红茶', 'Black tea')]
  const flowers = [l('桂花', 'Osmanthus'), l('茉莉', 'Jasmine'), l('樱花', 'Cherry blossom')]
  const [leaf, pick] = useState(0),
    [flower, add] = useState(-1),
    [round, serve] = useState(0)
  const brew = () => {
    play.tea = leaf
    play.flower = flower
    play.served = true
    play.pour = 1 - round * 0.28
    play.touch()
    serve(round + 1)
    if (!round) complete('tea')
  }
  const reset = () => {
    play.served = false
    play.pour = 0
    play.flower = -1
    serve(0)
  }
  return round ? (
    <>
      <b>
        {flower >= 0 ? flowers[flower] : ''} {teas[leaf]} · {round}/3
      </b>
      <span>
        {
          [
            l('第一泡，先闻香。', 'First cup. Breathe in the aroma.'),
            l('第二泡，回甘了。', 'A sweet finish on the second cup.'),
            l('第三泡，茶色淡了。', 'The third cup runs pale.'),
          ][round - 1]
        }
      </span>
      {round < 3 && (
        <button data-tap onClick={brew}>
          {l('续水', 'Refill')}
        </button>
      )}
      <button data-tap={round === 3 ? true : undefined} onClick={reset}>
        {l('换茶', 'New pot')}
      </button>
    </>
  ) : (
    <>
      <select aria-label={l('茶底', 'Tea')} value={leaf} onChange={(e) => pick(Number(e.target.value))}>
        {teas.map((v, i) => (
          <option value={i} key={i}>
            {v}
          </option>
        ))}
      </select>
      {flowers.map((v, i) => (
        <button key={i} aria-pressed={flower === i} onClick={() => add(flower === i ? -1 : i)}>
          {v}
        </button>
      ))}
      <button data-tap onClick={brew}>
        {l('沏一壶', 'Brew')}
      </button>
    </>
  )
}
function Brew(props: Activity) {
  const { play, lang } = props,
    l = tr(lang)
  const time = useSeconds(props)
  const [start, setStart] = useState<number>()
  const [level, serve] = useState(0)
  const progress = start === undefined ? level : Math.min(1, (time - start) / 4)
  useEffect(() => {
    play.pour = Math.max(0, progress)
  }, [play, progress])
  function pour() {
    if (start === undefined) {
      setStart(play.seconds)
      serve(0)
      play.served = false
      return
    }
    const amount = Math.min(1, Math.max(0.01, (play.seconds - start) / 4))
    serve(amount)
    setStart(undefined)
    play.touch()
    play.served = true
    if (amount >= 0.55 && amount <= 0.8) complete('coffee')
  }
  return (
    <>
      <span>
        {!level
          ? l('指针到绿色时收手', 'Stop in the green')
          : level < 0.55
            ? l('偏淡，试着多等一下', 'Light. Wait a little longer.')
            : level > 0.8
              ? l('略苦，早点收手试试', 'Bitter. Stop sooner.')
              : l('刚刚好，尝一口。', 'Just right. Take a sip.')}
      </span>
      <span className="brew-track">
        <i style={{ left: Math.max(0, progress) * 100 + '%' }} />
      </span>
      <button data-tap onClick={pour}>
        {start !== undefined
          ? l('停机', 'Stop')
          : level
            ? l('再来一杯', 'Try again')
            : l('开始萃取', 'Extract')}
      </button>
    </>
  )
}
function Music({ play, lang, paused, spot }: Activity) {
  const l = tr(lang)
  const [track, choose] = useState(-1)
  const [tune, record] = useState<number[]>([])
  const [replay, setReplay] = useState(false)
  function press(i: number) {
    play.touch(i)
    soundEngine.playPopSfx(notes[i])
  }
  useEffect(() => {
    if (!replay || paused) return
    let i = 0
    const id = setInterval(() => {
      if (i === tune.length) setReplay(false)
      else press(tune[i++])
    }, 300)
    return () => clearInterval(id)
  }, [replay, paused, tune])
  useEffect(() => {
    if (paused) {
      choose(-1)
      setReplay(false)
      play.playing = false
    }
    if (track >= 0)
      return () => {
        if (soundEngine.getPlayingTrack() === VINYL_TRACKS[track].id) soundEngine.stopTrack()
      }
  }, [track, paused, play])
  if (spot.act === 'listen')
    return (
      <>
        {VINYL_TRACKS.map((v, i) => (
          <button
            data-tap
            key={v.id}
            aria-pressed={i === track}
            onClick={() => {
              if (i === track) {
                choose(-1)
                play.playing = false
                soundEngine.stopTrack()
              } else {
                choose(i)
                play.playing = true
                soundEngine.playTrack(v.id)
              }
            }}
          >
            {i === track ? 'Ⅱ ' : '▷ '}
            {v.title[lang]}
          </button>
        ))}
      </>
    )
  return (
    <>
      <span className="room-keys" title={l('按数字键 1–8 弹奏', 'Play with keys 1–8')}>
        {notes.map((_, i) => (
          <button
            data-tap
            key={i}
            aria-keyshortcuts={String(i + 1)}
            disabled={replay}
            onClick={() => {
              press(i)
              record([...tune.slice(-15), i])
            }}
          >
            {'CDEFGABC'[i]}
          </button>
        ))}
      </span>
      <button disabled={!tune.length} onClick={() => setReplay(!replay)}>
        {replay ? l('停止', 'Stop') : l('回放', 'Replay')} · {tune.length}
      </button>
      <button disabled={replay} onClick={() => record([])}>
        {l('清空', 'Clear')}
      </button>
    </>
  )
}

function Games(props: Activity) {
  const { play, spot, lang, day } = props,
    l = tr(lang)
  const time = useSeconds(props)
  const [combo, setCombo] = useState(0)
  const [pattern, deal] = useState<number[]>([])
  const [cursor, advance] = useState(0)
  const [begin, beginAt] = useState(0)
  const [miss, fail] = useState(false)
  const step = Math.max(0, Math.floor((time - begin) / 0.68))
  const watch = pattern.length > 0 && step < pattern.length
  const lit = watch ? ((time - begin) % 0.68 < 0.47 ? pattern[step] : -1) : -1
  useEffect(() => {
    if (lit >= 0) play.touch(lit)
  }, [lit, play])
  if (spot.act === 'match') {
    const board = day.board
    return (
      <>
        <b>
          {day.online ? l('同桌', 'Shared') : l('练习', 'Solo')} · {board.pairs}/8
        </b>
        <span className="room-cards">
          {board.cards.map((v, i) => (
            <button
              data-tap
              key={i}
              aria-label={String(i + 1)}
              disabled={v !== null || !!board.until}
              onClick={() => {
                play.touch(i)
                day.play(i)
              }}
            >
              {v === null ? '✦' : suits[v]}
            </button>
          ))}
        </span>
        {board.pairs === 8 && <button onClick={() => day.play(-1)}>{l('再来一局', 'Deal again')}</button>}
      </>
    )
  }
  if (spot.act === 'box') {
    const { ready, turn } = strikeWindow(time)
    return (
      <>
        <b>
          {combo === 8
            ? l('八连击！', 'Eight hits!')
            : ready
              ? l('出拳！', 'Now!')
              : l('等沙袋回来', 'Wait for the return')}{' '}
          · {combo}/8
        </b>
        <span className="brew-track punch">
          <i style={{ left: turn * 100 + '%' }} />
        </span>
        <button
          data-tap
          disabled={play.since < 0.6}
          onClick={() => {
            if (combo === 8) {
              setCombo(0)
              return
            }
            // Judge the cue the player actually saw, even on a slow screen.
            const hit = ready
            play.touch(hit ? 1 : 0)
            setCombo(hit ? combo + 1 : 0)
            if (hit && combo === 7) complete('gym')
          }}
        >
          {combo === 8 ? l('再来', 'Again') : l('出拳', 'Punch')}
        </button>
      </>
    )
  }
  const won = pattern.length > 0 && cursor === pattern.length
  return (
    <>
      <b>
        {watch
          ? l('记住顺序', 'Watch')
          : miss
            ? l('差一点！', 'Almost!')
            : won
              ? l('全对了！', 'Perfect!')
              : pattern.length
                ? l('轮到你了', 'Your turn')
                : l('记忆街机', 'Light memory')}{' '}
        {cursor}/{pattern.length}
      </b>
      <span className="room-signals">
        {signals.map((color, i) => (
          <button
            data-tap={pattern.length && !won && !miss ? true : undefined}
            key={i}
            style={{ background: color }}
            aria-pressed={lit === i}
            disabled={!pattern.length || watch || miss || won}
            onClick={() => {
              play.touch(i)
              if (pattern[cursor] === i) advance(cursor + 1)
              else fail(true)
            }}
          >
            {i + 1}
          </button>
        ))}
      </span>
      <button
        data-tap={!pattern.length || won || miss ? true : undefined}
        disabled={watch}
        onClick={() => {
          deal(
            miss
              ? pattern
              : Array.from({ length: won ? Math.min(9, pattern.length + 1) : 3 }, () =>
                  Math.floor(Math.random() * 4),
                ),
          )
          beginAt(play.seconds)
          advance(0)
          fail(false)
        }}
      >
        {miss ? l('重试', 'Retry') : won ? l('下一轮', 'Next round') : l('开始', 'Start')}
      </button>
    </>
  )
}
function Craft({ spot, play, lang }: Activity) {
  const l = tr(lang)
  const [color, pick] = useState(1)
  const [cells, set] = useState(play.beads)
  const [glaze, choose] = useState(play.glaze)
  const [fired, fire] = useState(false)
  if (spot.act === 'throw')
    return (
      <>
        <label>
          {l('瓶口宽度', 'Neck width')}{' '}
          <input
            type="range"
            min="10"
            max="90"
            defaultValue={play.clay}
            onChange={(e) => {
              play.clay = Number(e.target.value)
              play.touch()
              fire(false)
            }}
          />
        </label>
        {glazes.map((c, i) => (
          <button
            key={c}
            aria-label={l('釉色', 'Glaze') + (i + 1)}
            aria-pressed={glaze === i}
            style={{ background: c }}
            onClick={() => {
              choose(i)
              play.glaze = i
              play.touch()
              fire(false)
            }}
          >
            {glaze === i ? '✓' : '　'}
          </button>
        ))}
        <button
          data-tap
          onClick={() => {
            play.fired = { clay: play.clay, glaze }
            play.touch()
            fire(true)
            writeLocal(deskKey + '.vase', play.fired)
          }}
        >
          {fired ? l('已摆上展台', 'On display') : l('烧好摆上展台', 'Fire & display')}
        </button>
      </>
    )
  return (
    <>
      <span className="room-beads">
        {cells.map((v, i) => (
          <button
            key={i}
            style={{ background: beadColors[v] }}
            aria-label={l('拼豆', 'Bead') + (i + 1)}
            onClick={() => {
              play.touch(i)
              play.beads = cells.map((n, j) => (i === j ? (n === color ? 0 : color) : n))
              set(play.beads)
            }}
          />
        ))}
      </span>
      <span className="room-swatches">
        {beadColors.slice(1).map((c, i) => (
          <button
            key={c}
            aria-label={l('颜色', 'Color') + (i + 1)}
            aria-pressed={color === i + 1}
            style={{ background: c }}
            onClick={() => pick(i + 1)}
          >
            {color === i + 1 ? '✓' : '　'}
          </button>
        ))}
        <button
          data-tap
          disabled={!cells.some(Boolean)}
          onClick={() => {
            play.pinned = cells.slice()
            writeLocal(deskKey + '.wall', play.pinned)
            play.touch()
          }}
        >
          {l('熨好挂上墙', 'Iron & hang')}
        </button>
      </span>
    </>
  )
}
function Keepsake({ spot, play, lang, canvas, onUse }: Activity) {
  const l = tr(lang)
  const [count, set] = useState(0)
  const [photo, save] = useState('')
  if (spot.act === 'eat')
    return (
      <>
        <span>
          {
            [
              l('热汤面', 'Hot noodles'),
              l('还有两口', 'Two bites left'),
              l('最后一口', 'Last bite'),
              l('吃饱了！', 'All done!'),
            ][count]
          }
        </span>
        <button
          data-tap
          onClick={() => {
            play.touch()
            play.bites = (count + 1) % 4
            set(play.bites)
            if (count === 2) complete('diner')
          }}
        >
          {count === 3 ? l('再来一碗', 'Refill') : l('吃一口', 'Take a bite')}
        </button>
      </>
    )
  if (spot.act === 'print')
    return (
      <>
        <span>{['○○○', '●○○', '●●○', '●●●'][count]}</span>
        <button
          data-tap
          onClick={() => {
            if (count === 3) return onUse()
            set(count + 1)
            play.touch(count + 1)
          }}
        >
          {count === 3 ? l('取报阅读', 'Read issue') : l('转动手柄', 'Turn crank')}
        </button>
      </>
    )
  return (
    <>
      {[l('微笑', 'Smile'), l('挥手', 'Wave'), l('看书', 'Read')].map((s, i) => (
        <button
          key={i}
          aria-pressed={count === i}
          onClick={() => {
            play.touch(i)
            set(i)
            save('')
          }}
        >
          {s}
        </button>
      ))}
      <button
        data-tap
        onClick={() => {
          if (canvas.current) {
            save(canvas.current.toDataURL('image/png'))
            play.touch(count)
          }
        }}
      >
        {l('按快门', 'Shoot')}
      </button>
      {photo && (
        <a href={photo} download="PopTown.png">
          <img src={photo} alt="" />
          {l('保存照片', 'Save photo')}
        </a>
      )}
    </>
  )
}
const controls = {
  work: Office,
  plan: Office,
  read: Library,
  breathe: Stillness,
  bell: Stillness,
  steep: Tea,
  pour: Brew,
  listen: Music,
  keys: Music,
  match: Games,
  box: Games,
  echo: Games,
  throw: Craft,
  bead: Craft,
  eat: Keepsake,
  pose: Keepsake,
  print: Keepsake,
}
export default function RoomControls(props: Props) {
  const { spot, play } = props
  useEffect(() => {
    const pot = readLocal<RoomMotion['fired']>(deskKey + '.vase', undefined)
    if (
      pot &&
      Number.isInteger(pot.clay) &&
      pot.clay >= 10 &&
      pot.clay <= 90 &&
      Number.isInteger(pot.glaze) &&
      glazes[pot.glaze]
    )
      play.fired = pot
    const art = readLocal<unknown>(deskKey + '.wall', null)
    if (
      Array.isArray(art) &&
      art.length === 25 &&
      art.every((v) => Number.isInteger(v) && v >= 0 && v < beadColors.length)
    )
      play.pinned = art
  }, [play])
  if (!spot || spot.act === 'make' || spot.act === 'play') return null
  const Control = controls[spot.act]
  return (
    <aside className="room-dock" data-act={spot.act}>
      <Control key={spot.act + spot.index} {...props} spot={spot} />
    </aside>
  )
}
