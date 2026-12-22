import { lazy, Suspense, useState } from 'react'
import type { Lang } from '../../../shared/street'
import type { Destination } from '../../packs/districts'
import { collectLesson } from '../motion/motionRound'
import { fieldAt, type Bookmark } from './fieldStops'
import { cardsFor } from '../motion/MotionBook'
const labs = {
  music: lazy(() => import('./FieldMusic')),
  tide: lazy(() => import('./FieldTide')),
  nature: lazy(() => import('./FieldNature')),
}
type Props = { site: Destination; lang: Lang; openBook: (b: Bookmark) => void; expanded: boolean }
export default function FieldStudy({ site, lang, openBook, expanded }: Props) {
  const [open, toggle] = useState(expanded)
  const [discovery, stamp] = useState<number[]>()
  const visit = fieldAt(site)
  if (!visit) return null
  const { theme, entry, page } = visit
  const Study = labs[theme]
  const zh = lang === 'zh'
  const card = cardsFor(theme, lang)[page]
  return (
    <div className="tr-study">
      <button className="tr-study-toggle" aria-expanded={open} onClick={() => toggle(!open)}>
        <span>
          {discovery ? '✦' : '◇'}　{entry[zh ? 1 : 2]}
        </span>
        <span>{open ? (zh ? '收起 ↑' : 'Close ↑') : zh ? '动手试试 ↓' : 'Try it ↓'}</span>
      </button>
      {open && (
        <div className="tr-stack tr-lab">
          <Suspense fallback={<small>{zh ? '翻开观察笔记…' : 'Opening journal…'}</small>}>
            <Study
              index={page}
              lang={lang}
              onDiscover={() => {
                if (!discovery) stamp(collectLesson(theme, page))
              }}
            />
          </Suspense>
          <div className="tr-row">
            <span role="status">
              {discovery
                ? zh
                  ? '✦ 收好「' + card.label + '」印章'
                  : '✦ Collected ' + card.label
                : zh
                  ? '玩一玩，收集知识册的印章。'
                  : 'Try it to earn a stamp.'}
            </span>
            <button className="tr-btn" onClick={() => openBook({ theme, found: discovery ?? [], page })}>
              {zh ? '去图书馆读这一页 →' : 'Read this page →'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
