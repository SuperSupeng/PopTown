import { brewFromSteps } from './trailRelay'
import { useEffect, useRef, useState } from 'react'
import type { BenchProps } from './trailMap'
import { CupPreview, useKeepsakes } from '../TownKeepsakes'
import { readArt } from './trailArtwork'
import { clayPet } from '../keepsakes'
import type { CupShape } from '../keepsakes'
import { cupShape } from '../../../shared/cup-shape.mjs'

type Site = 'tea' | 'coffee' | 'diner' | 'picnic'
const dishNames = [
  '梅子饭团',
  '玉子烧',
  '小番茄',
  '花椰菜',
  '三文鱼',
  '胡萝卜',
  '抹茶团子',
  '桃子',
  '热咖啡',
  '冷泡茶',
  '空位',
]
const colors = [
  '#fffadc',
  '#ffd664',
  '#fa6556',
  '#82bc60',
  '#ff966c',
  '#ed803e',
  '#a6d98b',
  '#ffbb92',
  '#985041',
  '#7ab59d',
  '#ffe0ae',
]
const marks = [
  'M6 3h4v2h2v3h2v5H2V8h2V5h2z',
  'M2 6h12v6H2z',
  'M4 4h8v2h2v6h-2v2H4v-2H2V6h2z',
  'M6 2h4v2h3v2h2v4H1V6h2V4h3z',
  'M3 6h3V4h6v2h2v6H2V6z',
  'M4 4h8v5h-2v3H8v2H6V9H4z',
  'M2 6h12v5H2z',
  'M4 4h8v2h2v5h-2v2H9v1H7v-1H4v-2H2V6h2z',
  'M3 5h9v1h3v5h-3v2H3z',
  'M4 3h8v9h-1v2H5v-2H4z',
  'M3 7h10v2H3z',
]
const trim = [
  'M6 9h4v4H6z',
  'M4 6h1v6H4zm6 0h1v6h-1z',
  'M5 3h6v1H9v2H7V4H5z',
  'M7 8h2v6H7z',
  'M5 6h2v5H5zm5-1h2v6h-2z',
  'M6 1h1v3H6zm3 0h1v3H9z',
  'M0 8h16v1H0z',
  'M8 3h4v1H8zm0 1h1v4H8z',
  'M4 6h7v2H4zm9 1h1v3h-1z',
  'M9 1h1v6H9zM5 6h6v1H5z',
  '',
]
function Dish({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" role="img" aria-label={dishNames[n]}>
      <path d={marks[n]} fill={colors[n]} stroke="#623649" strokeWidth="1.2" />
      <path d={trim[n]} fill={n === 0 ? '#2b4b46' : n === 2 || n === 5 ? '#3c7650' : '#fff4c9'} />
      <path d="M5 6h2v1H5z" fill="#fff9dc" opacity=".75" />
    </svg>
  )
}
const roast = ['黑糖拿铁', '榛果摩卡', '燕麦澳白']
const tea = ['山乌龙', '白桃煎茶', '茉莉春茶']
const flavor = ['樱花', '青梅', '柚子']
const ink = ['#884333', '#fff1bd', '#ffc082', '#a3ca84']
const initLatte = [
  '000000000',
  '000000000',
  '001101100',
  '012111110',
  '011111110',
  '001111100',
  '000111000',
  '000010000',
  '000000000',
]
  .join('')
  .split('')
  .map(Number)
const num = (a: unknown, max: number, d = 0) =>
  typeof a === 'number' && Number.isInteger(a) && a >= 0 && a <= max ? a : d
function grid(a: unknown, length: number, max: number, def: number[]) {
  return Array.isArray(a) && a.length === length ? a.map((v) => num(v, max)) : def
}
function Foam({ cells, draw }: { cells: number[]; draw?: (i: number) => void }) {
  const down = useRef(false)
  return (
    <div
      className="tr-foam"
      onPointerLeave={() => (down.current = false)}
      onPointerUp={() => (down.current = false)}
      onPointerCancel={() => (down.current = false)}
    >
      {cells.map((cell, i) =>
        draw ? (
          <button
            key={i}
            style={{ backgroundColor: ink[cell] }}
            aria-label={'奶泡 ' + (i + 1)}
            onPointerDown={(e) => {
              down.current = true
              if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
              draw(i)
            }}
            onPointerEnter={() => down.current && draw(i)}
            onClick={(e) => {
              if (!e.detail) draw(i)
            }}
          />
        ) : (
          <i key={i} style={{ backgroundColor: ink[cell] }} />
        ),
      )}
    </div>
  )
}
function TeaGlass({ base, syrup, time, fruit }: { base: number; syrup: number; time: number; fruit: number }) {
  return (
    <svg className="tr-tea" viewBox="0 0 100 70" shapeRendering="crispEdges" aria-label="茶色">
      <path fill="#e4aa77" d="M16 61h64v5H16z" />
      <path
        d="M25 15h44v7h16v26H69v12H25zm44 12v15h10V27z"
        fillRule="evenodd"
        fill="#fffadc"
        stroke="#603644"
        strokeWidth="3"
      />
      <path fill={['#a84821', '#e98248', '#84a344'][base]} opacity={0.45 + time * 0.11} d="M28 23h38v34H28z" />
      <rect x="28" y={57 - syrup * 3} width="38" height={syrup * 3} fill="#ffba64" />
      {[0, 1, 2].map((i) => (
        <g key={i} fill={['#ffa8b7', '#9bb94d', '#ffdf63'][fruit]}>
          <rect x={33 + i * 11} y={29 + (i % 2) * 6} width="6" height="6" />
          <rect x={35 + i * 11} y={26 + (i % 2) * 6} width="3" height="12" />
        </g>
      ))}
      <path fill="#fff1cc" opacity=".8" d="M30 24h3v19h-3z" />
      <path stroke="#a58b6c" strokeWidth="2" fill="none" d="M39 12v-5h4V2m10 10V7h4V1" />
    </svg>
  )
}
function Tray({ cells, place }: { cells: number[]; place?: (i: number) => void }) {
  return (
    <div className={'tr-tray ' + (cells.length === 12 ? 'mat' : '')}>
      {cells.map((n, i) =>
        place ? (
          <button key={i} onClick={() => place(i)} aria-label={'第 ' + (i + 1) + ' 格 · ' + dishNames[n]}>
            <Dish n={n} />
          </button>
        ) : (
          <span key={i}>
            <Dish n={n} />
          </span>
        ),
      )}
    </div>
  )
}
export function KitchenPrint({ data: d }: { data: Record<string, unknown> }) {
  if (d.kind === 'latte') {
    const cells = grid(d.cells, 81, 3, initLatte)
    const shape = cupShape(d.cup)
    if (!shape) return <Foam cells={cells} />
    return (
      <div className="tr-stack">
        <CupPreview shape={shape} foam={cells} />
        {typeof d.cupId === 'string' && (
          <button type="button" className="tr-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('town:cup', { detail: { cup: d.cupId } }))}>
            用原杯点一杯 →
          </button>
        )}
      </div>
    )
  }
  if (d.kind === 'blend')
    return <TeaGlass base={num(d.base, 2)} syrup={num(d.syrup, 5)} time={num(d.time, 5)} fruit={num(d.fruit, 2)} />
  return <Tray cells={grid(d.cells, d.kind === 'mat' ? 12 : 6, 10, [1, 0, 2, 4, 3, 5])} />
}
export default function TrailKitchen({ site, input, onChange, lang }: BenchProps<Site>) {
  const keep = useKeepsakes()
  const zh = lang === 'zh',
    carry = keep?.overview?.carried
  const borrowed = carry && keep?.overview?.orders.some((order) => order.cup.id === carry.id)
    && !keep?.overview?.mine.some((cup) => cup.id === carry.id)
  const [print, setPrint] = useState<CupShape>()
  const motif = Array.isArray(input?.notes) ? input.notes.map((n) => num(n, 8)) : []
  const recipe = site === 'tea' ? brewFromSteps(input) : undefined
  const [base, setBase] = useState(num(input?.base, 2, recipe?.base ?? (motif[0] || 0) % 3)),
    [fruit, addFruit] = useState(num(input?.fruit, 2, recipe?.fruit ?? (motif[4] || 1) % 3))
  const [syrup, sweeten] = useState(num(input?.syrup, 5, recipe?.syrup ?? (motif[2] || 2) % 6)),
    [time, steep] = useState(num(input?.time, 5, recipe?.time ?? 2))
  const [running, brew] = useState(false)
  const coffee = site === 'coffee',
    mat = site === 'picnic',
    drink = input?.kind === 'blend' ? 9 : 8
  const [brush, setBrush] = useState(coffee ? 1 : 0)
  const [cells, change] = useState(() => {
    if (coffee) {
      const art = readArt(input)
      const motif =
        art?.kind === 'clay' ? clayPet({ ...art, title: '' }).grid : art?.kind === 'beads' ? art.grid : art?.motif
      if (motif)
        return Array.from({ length: 81 }, (_, i) => {
          const c = motif[Math.round((Math.floor(i / 9) * 11) / 8) * 12 + Math.round(((i % 9) * 11) / 8)]
          return c ? 1 + (parseInt(c.slice(1, 3), 16) % 3) : 0
        })
      return grid(input?.cells, 81, 3, initLatte)
    }
    const dishes = grid(input?.cells, 6, 10, [0, 2, 4, 1, 3, drink])
    return mat ? grid(input?.cells, 12, 10, [...dishes, 6, 7, 10, 10, drink, 10]) : dishes
  })
  useEffect(() => {
    if (!running) return
    if (time >= 5) {
      window.dispatchEvent(new CustomEvent('town:completed', { detail: 'tea' }))
      brew(false)
      return
    }
    const id = setTimeout(() => steep((t) => t + 1), 700)
    return () => clearTimeout(id)
  }, [running, time])
  useEffect(() => {
    const notes = Array.from({ length: 16 }, (_, i) =>
      site === 'tea'
        ? [base + 1, fruit + 3, syrup + 1, time + 2][i % 4]
        : coffee
          ? 1 + cells[Math.floor((i * 81) / 16)] * 2
          : cells[i % cells.length] === 10
            ? 0
            : 1 + (cells[i % cells.length] % 8),
    )
    const beverage =
      input?.kind === 'blend' || input?.kind === 'latte' ? String(input?.sourceTitle || '').slice(0, 36) : ''
    if (coffee)
      onChange({
        title: roast[base],
        text: print ? '一杯带着手作杯印的咖啡。' : '给下一个坐在窗边的人。',
        data: { kind: 'latte', base, cells, notes, ...(print ? { cup: print } : {}) },
      })
    else if (site === 'tea')
      onChange({
        title: flavor[fruit] + tea[base],
        text: '甜度 ' + syrup + '/5 · 浸泡 ' + time + ' 拍',
        data: { kind: 'blend', base, fruit, syrup, time, notes },
      })
    else
      onChange({
        title: mat ? '草坪上的空位' : '日光便当',
        text: (beverage ? '搭配《' + beverage + '》 · ' : '') + cells.map((i) => dishNames[i]).join(' / '),
        data: { kind: mat ? 'mat' : 'bento', cells, notes },
      })
  }, [cells, site, base, fruit, syrup, time, coffee, mat, input, print, onChange])
  const place = (i: number) => change((prev) => prev.map((n, k) => (i === k ? brush : n)))
  const choice = (names: string[], v: number, f: (n: number) => void) => (
    <div className="tr-row">
      {names.map((name, i) => (
        <button className="tr-btn" aria-pressed={v === i} onClick={() => f(i)} key={i}>
          {name}
        </button>
      ))}
    </div>
  )
  return (
    <div className="tr-counter">
      <div className="tr-surface">
        {coffee ? (
          <Foam cells={cells} draw={place} />
        ) : site === 'tea' ? (
          <TeaGlass {...{ base, syrup, time, fruit }} />
        ) : (
          <Tray cells={cells} place={place} />
        )}
      </div>
      <div className="tr-stack">
        {coffee ? (
          <>
            {choice(roast, base, setBase)}
            <strong>{zh ? '挑一种颜色，在奶泡上画画' : 'Paint on the foam'}</strong>
            <div className="tr-row">
              {ink.map((color, i) => (
                <button
                  key={i}
                  aria-label={['咖啡', '奶白', '焦糖', '抹茶'][i]}
                  aria-pressed={i === brush}
                  className="tr-btn tr-ink"
                  style={{ background: color }}
                  onClick={() => setBrush(i)}
                />
              ))}
              <button className="tr-btn" onClick={() => change(initLatte.map(() => 0))}>
                清空
              </button>
            </div>
            {carry && (borrowed ? (
              <button className="tr-btn" onClick={() => keep?.open({ receipt: carry.id })}>
                <CupPreview shape={carry.shape} /> {zh ? '回到点单的原杯画拉花' : 'Draw in the borrowed cup'}
              </button>
            ) : (
              <button
                className="tr-btn"
                aria-pressed={!!print}
                onClick={() => setPrint(print ? undefined : carry.shape)}
              >
                <CupPreview shape={carry.shape} /> {print ? '取消附上杯型' : '附上随身杯的外形（不带信）'}
              </button>
            ))}
          </>
        ) : site === 'tea' ? (
          <>
            {recipe && <small>这杯茶按脚步调配。第一拍挑果香，右脚越多，茶越甜。</small>}
            {choice(tea, base, setBase)}
            {choice(flavor, fruit, addFruit)}
            <label>
              甜度 {syrup}/5{' '}
              <input type="range" min={0} max={5} value={syrup} onChange={(e) => sweeten(+e.target.value)} />
            </label>
            <button
              className="tr-btn"
              onClick={() => {
                if (!running) steep(0)
                else if (time > 0) window.dispatchEvent(new CustomEvent('town:completed', { detail: 'tea' }))
                brew(!running)
              }}
            >
              {running ? '现在出茶' : '重新浸泡'} · {time}/5
            </button>
          </>
        ) : (
          <>
            <strong>{mat ? '选点心放上野餐垫，给朋友留个空位' : '先选菜，再点餐盒里的格子'}</strong>
            <div className="tr-row">
              {dishNames.map((name, i) => (
                <button
                  className="tr-btn tr-dish"
                  key={i}
                  aria-label={name}
                  title={name}
                  aria-pressed={i === brush}
                  onClick={() => setBrush(i)}
                >
                  <Dish n={i} />
                </button>
              ))}
            </div>
            <span>手上拿着 · {dishNames[brush]}</span>
          </>
        )}
      </div>
    </div>
  )
}
