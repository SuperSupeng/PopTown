import { books, bookPosition, savePage } from './trails/deskMemory'
import { useEffect, useState } from 'react'
import type { Lang } from '../../shared/street'

type Props = { lang: Lang; done: () => void }
export function Reading({ lang, done }: Props) {
  const [index, choose] = useState(() => bookPosition().book)
  const [page, turn] = useState(() => bookPosition().page)
  const book = books[index][lang]
  const zh = lang === 'zh'
  function read(n: number) {
    turn(n)
    savePage(index, n)
    if (n === book.length - 1) done()
  }
  return (
    <>
      <div className="day-flex">
        {books.map((b, i) => (
          <button
            key={i}
            aria-pressed={index === i}
            onClick={() => {
              choose(i)
              const page = bookPosition(i).page
              turn(page)
              savePage(i, page)
            }}
          >
            {b[lang][0]}
          </button>
        ))}
      </div>
      <article className="day-page">
        <small>
          {book[0]}　·　{page} / {book.length - 1}
        </small>
        <p>{book[page]}</p>
      </article>
      <div className="day-flex">
        <button disabled={page === 1} onClick={() => read(page - 1)}>
          ← {zh ? '上一页' : 'Back'}
        </button>
        {page < book.length - 1 ? (
          <button onClick={() => read(page + 1)}>{zh ? '下一页' : 'Next'} →</button>
        ) : (
          <b>✓ {zh ? '读完了' : 'Finished'}</b>
        )}
        <small>{zh ? '已夹好书签' : 'Bookmarked'}</small>
      </div>
    </>
  )
}

export function Diner({ lang, done }: Props) {
  const zh = lang === 'zh'
  const menu = zh
    ? ['🍙 海苔饭团', '🍜 竹笋汤面', '🍛 南瓜咖喱']
    : ['🍙 Rice ball', '🍜 Bamboo noodles', '🍛 Squash curry']
  const [order, choose] = useState<number>()
  const [bites, eat] = useState(0)
  return (
    <>
      <b>{zh ? '午餐和晚餐都供应，选一份坐下吃吧。' : 'Lunch or supper, have a seat.'}</b>
      <div className="day-flex">
        {menu.map((name, i) => (
          <button
            key={i}
            aria-pressed={i === order}
            onClick={() => {
              choose(i)
              eat(0)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {order !== undefined && (
        <div className="day-feature">
          <span style={{ fontSize: 58 - bites * 9 }}>{bites === 3 ? '🍵' : Array.from(menu[order])[0]}</span>
          <b>
            {
              (zh
                ? ['热腾腾的，刚好。', '好香！', '还剩最后一口。', '吃饱了，喝杯茶。']
                : ['Fresh from the kitchen.', 'Delicious!', 'One last bite.', 'Tea to finish.'])[bites]
            }
          </b>
          {bites < 3 && (
            <button
              onClick={() => {
                eat(bites + 1)
                if (bites === 2) done()
              }}
            >
              {zh ? '吃一口' : 'Take a bite'} · {bites}/3
            </button>
          )}
        </div>
      )}
    </>
  )
}

const sessions = {
  zen: { duration: 4, rounds: 4, zh: ['吸气', '呼气'], en: ['Breathe in', 'Breathe out'] },
  yoga: {
    duration: 6,
    rounds: 2,
    zh: ['山式 · 站稳', '上举双手', '向左侧伸展', '向右侧伸展'],
    en: ['Mountain', 'Reach up', 'Lean left', 'Lean right'],
  },
  gym: { duration: 2, rounds: 8, zh: ['下蹲', '站起'], en: ['Squat', 'Stand'] },
}
type Practice = keyof typeof sessions
function Pose({ kind, step }: { kind: Practice; step: number }) {
  const bent = kind === 'gym' && step === 0,
    raised = kind === 'yoga' && step > 0
  return (
    <svg width="128" height="116" viewBox="0 0 60 58" shapeRendering="crispEdges" aria-hidden>
      <path fill="#8dba98" d="M4 51H56V54H4z" />
      <g fill="none" strokeWidth="4" stroke="#4e3652" strokeLinejoin="round">
        <path d={bent ? 'M26 40L19 41L23 49H19 M34 40L41 41L37 49H41' : 'M27 30L24 49H20 M33 30L36 49H40'} />
        <g
          transform={
            'translate(0 ' +
            (bent ? 10 : 0) +
            ') rotate(' +
            (raised ? (step === 2 ? -22 : step === 3 ? 22 : 0) : 0) +
            ' 30 30)'
          }
        >
          <path
            stroke="#c57959"
            d={
              raised
                ? 'M24 21L20 13L25 4 M36 21L40 13L35 4'
                : bent
                  ? 'M24 20H10 M36 20H50'
                  : 'M24 21L19 33 M36 21L41 33'
            }
          />
          <path fill="#e78379" stroke="#6a3940" strokeWidth="2" d="M24 19H36V32H24z" />
          <path fill="#f4c094" strokeWidth="2" d="M24 9H36V17H33V19H27V17H24Z" />
          <path
            fill="#55394a"
            stroke="none"
            d="M22 14V8H25V6H34V8H38V14H35V11H26V14Z M27 13H29V15H27Z M32 13H34V15H32Z"
          />
        </g>
      </g>
    </svg>
  )
}
export function PracticeRoom({ kind, lang, done }: { kind: Practice } & Props) {
  const session = sessions[kind],
    zh = lang === 'zh'
  const length = session[lang].length,
    total = session.duration * length * session.rounds
  const [start, setStart] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const index = Math.floor(elapsed / session.duration) % length
  useEffect(() => {
    if (!start) return
    const timer = setInterval(() => {
      const delta = Math.floor((Date.now() - start) / 1000)
      setElapsed(Math.min(total, delta))
      if (delta >= total) {
        done()
        setStart(0)
        clearInterval(timer)
      }
    }, 200)
    return () => clearInterval(timer)
  }, [start, total, done])
  return (
    <div className="day-feature">
      {kind === 'zen' ? (
        <div className={'day-breath' + (start ? ' is-breathing' : '')}>❀</div>
      ) : (
        <Pose kind={kind} step={index} />
      )}
      <b aria-live="polite">
        {elapsed === total ? (zh ? '练习完成，休息一下吧。' : 'Session complete!') : session[lang][index]}
      </b>
      <progress value={elapsed} max={total} />
      <small>
        {Math.min(session.rounds, Math.floor(elapsed / session.duration / length) + 1)} / {session.rounds}{' '}
        {zh ? '轮' : 'rounds'}　·　{total - elapsed}s
      </small>
      <button
        onClick={() => {
          setStart(start ? 0 : Date.now())
          setElapsed(0)
        }}
      >
        {start ? (zh ? '停止' : 'Stop') : zh ? '开始练习' : 'Start session'}
      </button>
    </div>
  )
}
