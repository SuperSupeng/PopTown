import PetCard from '../game/PetCard'
import { useState } from 'react'
import type { Lang } from '../../shared/street'
import type { Finding } from '../core/townGazette'
import { useKeepsakes } from '../game/TownKeepsakes'
import { personalities, useScout } from '../game/useTownScout'
import { isSite, trailLink } from '../game/trails/trailMap'
import { space } from '../game/bayIdentity'
import { t } from '../core/i18n'

type Props = { lang: Lang; visit: (story: Finding) => void; leave: () => void }

export default function AgentFindings({ lang, visit, leave }: Props) {
  const keep = useKeepsakes()
  const scout = useScout()
  const [query, change] = useState('')
  const [tone, pick] = useState(keep?.pet ? 1 : 0)
  if (!scout) return null
  const { trip, localReport: report, saved, now, begin, bookmark, dismiss, hosted } = scout
  function line(story: Finding, savedHere: boolean, fromHosted = false) {
    const remove = () => (fromHosted ? void hosted.request('cancel') : dismiss())
    const url =
      story.trailTo && isSite(story.trailTo)
        ? trailLink(story.trailTo, story.id)
        : story.cupId
          ? '/cup/index.html?' + new URLSearchParams({ space, cup: story.cupId })
          : '/town?' + new URLSearchParams({ space, play: story.place, work: story.id, lang })
    return (
      <article key={story.id}>
        <strong>
          {story.icon} {story.headline[lang]} · {story.timeLabel}
        </strong>
        <p>{story.detail[lang]}</p>
        <button type="button" className="pt-chip is-active" onClick={() => visit(story)}>
          {t(lang, '去现场', 'Visit')}
        </button>{' '}
        <button
          type="button"
          className="pt-chip"
          onClick={() => {
            const rest = saved.filter((s) => s.id !== story.id)
            bookmark(savedHere ? rest : [story, ...rest].slice(0, 20))
            if (!savedHere) remove()
          }}
        >
          {savedHere ? t(lang, '移除', 'Remove') : t(lang, '收藏', 'Save')}
        </button>
        {!savedHere && (
          <button type="button" className="pt-chip" onClick={remove}>
            {t(lang, '忽略', 'Dismiss')}
          </button>
        )}
        <a target="_blank" rel="noreferrer" href={url}>
          {t(lang, '出处', 'Source')} ↗
        </a>
      </article>
    )
  }
  return (
    <section className="agent-findings">
      <h3>
        {keep?.pet
          ? keep.pet.title + ' · ' + t(lang, '和分身一起出门', 'Travel with my agent')
          : t(lang, '替我逛一圈', 'Scout the town')}
      </h3>
      {keep?.pet && <PetCard pet={keep.pet} lang={lang} />}
      <p>
        {t(
          lang,
          '普通寻访在本机挑选公开作品，关掉网页就会停下。分身不会发言或送出物品。',
          'Regular walks stay on this device and end when the page closes. No public messages or gifts.',
        )}
      </p>
      {hosted.run && (
        <article role="status">
          <strong>
            🌙 {personalities[hosted.run.tone]?.[lang]} ·{' '}
            {hosted.run.done
              ? t(lang, '托管已结束', 'Trip finished')
              : t(lang, '托管寻访中', 'Away on a trip') + ' · ' + hosted.seconds + 's'}
          </strong>{' '}
          {!hosted.run.done && (
            <button
              type="button"
              className="pt-chip"
              disabled={hosted.busy}
              onClick={() => void hosted.request('cancel')}
            >
              {t(lang, '取消托管', 'Cancel trip')}
            </button>
          )}
          {hosted.returned && !hosted.returned.story && (
            <>
              <p>{t(lang, '没有找到仍公开、符合性格的作品。', 'No matching public work is available.')}</p>
              <button
                type="button"
                className="pt-chip"
                disabled={hosted.busy}
                onClick={() => void hosted.request('cancel')}
              >
                {t(lang, '收起回报', 'Dismiss')}
              </button>
            </>
          )}
        </article>
      )}
      {hosted.returned?.story && line(hosted.returned.story, false, true)}
      {hosted.failed && (
        <p role="status">
          {t(lang, '暂时无法确认托管状态。请联网后重试。', 'Could not confirm the trip status. Reconnect and retry.')}{' '}
          <button type="button" disabled={hosted.busy} className="pt-chip" onClick={() => void hosted.request()}>
            {t(lang, '重新查询', 'Check again')}
          </button>
        </p>
      )}
      {trip ? (
        <article role="status">
          <strong>
            {scout.waiting
              ? t(lang, '正在翻找…', 'Searching…')
              : t(lang, '出门寻访中', 'Out exploring') +
                ' · ' +
                Math.max(0, Math.ceil((trip.until - now) / 1000)) +
                's'}
          </strong>{' '}
          {!scout.waiting && (
            <button className="pt-chip" onClick={() => scout.returnNow()}>
              {t(lang, '现在回来', 'Return now')}
            </button>
          )}
          <button className="pt-chip" onClick={scout.cancel}>
            {t(lang, '停止寻访', 'Stop')}
          </button>
        </article>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              begin(tone, query, 0)
            }}
          >
            <select
              value={tone}
              aria-label={t(lang, '分身性格', 'Personality')}
              onChange={(e) => pick(Number(e.target.value))}
            >
              {personalities.map((p, i) => (
                <option key={p.en} value={i}>
                  {p[lang]}
                </option>
              ))}
            </select>
            <input
              value={query}
              onChange={(e) => change(e.target.value)}
              placeholder={t(lang, '心情关键词，如“海风”或留空', 'Keywords or leave blank')}
              maxLength={40}
            />
            <button className="pt-chip is-active">{t(lang, '出发', 'Start')}</button>
          </form>
          <div className="pt-chip-row">
            {[30, 300].map((n) => (
              <button
                type="button"
                className="pt-chip"
                key={n}
                onClick={() => {
                  begin(tone, query, n)
                  change('')
                  leave()
                }}
              >
                {n === 30 ? t(lang, '到街上转 30 秒', '30 second walk') : t(lang, '放风 5 分钟', '5 minute walk')}
              </button>
            ))}
          </div>
          {!hosted.run && !hosted.failed && (
            <details>
              <summary>🌙 {t(lang, '托管一趟 · 关掉网页也能寻访', 'One-time trip · Continues offline')}</summary>
              <p>
                {t(
                  lang,
                  '仅将选中的性格交给小镇 1 分钟。回访时，从截止前已发布、仍公开的作品中带回一条。关键词不会上传，可随时取消。',
                  'Share only this personality for one minute. On return, see one matching work published by the deadline and still public. Keywords stay local. Cancel anytime.',
                )}
              </p>
              <button
                type="button"
                disabled={hosted.busy}
                className="pt-chip is-active"
                onClick={() => void hosted.request(tone)}
              >
                {personalities[tone][lang]} · {t(lang, '仅授权这一次', 'Allow once')}
              </button>
            </details>
          )}
        </>
      )}
      {scout.error && (
        <small>
          {t(
            lang,
            '漂流柜暂不可用，仅查看本地和主街消息。',
            'The trail is offline. Searching available activity only.',
          )}
        </small>
      )}
      {report &&
        (report.story ? (
          line(report.story, false)
        ) : (
          <p>{t(lang, '没有找到新消息，过一会儿再来吧。', 'Nothing new yet. Try again later.')}</p>
        ))}
      {!!saved.length && (
        <details>
          <summary>
            {t(lang, '我的收藏', 'Saved finds')} · {saved.length}
          </summary>
          {saved.map((s) => line(s, true))}
        </details>
      )}
    </section>
  )
}
