import { useState } from 'react'
import {
  cycles,
  games,
  media,
  themes,
  sketch,
  hoursAt,
  type Rule,
  type Game,
  type Medium,
  type Theme,
  type Cycle,
} from '../../../shared/blueprint.mjs'
import type { Lang } from '../../../shared/street'
import { label, stops, landscape } from '../trails/trailMap'
import { paint, gameLabel, gameHint, mediaLabel, when, decodeBlueprint } from './worldClient'
import { Awning } from './WorldArt'
export const themeNames = {
  tea: ['松木', 'Pine'],
  sea: ['海盐', 'Blue'],
  plum: ['莓果', 'Berry'],
  sun: ['琥珀', 'Amber'],
}
const cycleNames = {
  always: ['一直开放', 'Always'],
  weekly: ['每周', 'Weekly'],
  daily: ['每天', 'Daily'],
  once: ['限时一次', 'One-off'],
}
export function ThemePicker({ theme, pick, lang }: { theme: Theme; pick: (s: Theme) => void; lang: Lang }) {
  return (
    <div className="lv-line">
      {themes.map((k) => (
        <button type="button" key={k} aria-pressed={theme === k} onClick={() => pick(k)}>
          <i className="lv-color" style={{ background: paint[k] }} />
          {themeNames[k][lang === 'zh' ? 0 : 1]}
        </button>
      ))}
    </div>
  )
}
export function Schedule({ rule, change, lang }: { rule: Rule; change: (r: Rule) => void; lang: Lang }) {
  const zh = lang === 'zh',
    status = hoursAt(rule, Date.now())
  return (
    <div className="lv-line">
      <label>
        {zh ? '营业时间' : 'Opening hours'}{' '}
        <select
          value={rule.cycle}
          onChange={(e) => {
            const cycle = e.target.value as Cycle
            change({
              ...rule,
              cycle,
              at: cycle === 'always' ? 0 : rule.at || Math.floor(Date.now() / 60000) * 60000,
              hours: Math.min(rule.hours, cycle === 'daily' ? 24 : 168),
            })
          }}
        >
          {cycles.map((c) => (
            <option key={c} value={c}>
              {cycleNames[c][zh ? 0 : 1]}
            </option>
          ))}
        </select>
      </label>
      {rule.cycle !== 'always' && (
        <>
          <label>
            {zh ? '首次开门 · 北京时间' : 'Starts · UTC+8'}{' '}
            <input
              type="datetime-local"
              required
              min="2020-01-01T00:00"
              max="2099-12-31T23:59"
              value={rule.at ? new Date(rule.at + 28800000).toISOString().slice(0, 16) : ''}
              onChange={(e) => change({ ...rule, at: Date.parse(e.target.value + '+08:00') || 0 })}
            />
          </label>
          <label>
            {zh ? '每次开放几小时' : 'Hours'}{' '}
            <input
              type="number"
              required
              min={1}
              max={rule.cycle === 'daily' ? 24 : 168}
              value={rule.hours || ''}
              onChange={(e) => change({ ...rule, hours: Number(e.target.value) })}
            />
          </label>
          <small>
            {status.open
              ? (zh ? '营业至 ' : 'Until ') + when(status.end!, lang)
              : status.next
                ? (zh ? '下次开门 ' : 'Next ') + when(status.next, lang)
                : zh
                  ? '已结束，请调整日期'
                  : 'Ended. Change the start date.'}
          </small>
        </>
      )}
    </div>
  )
}
export function Studio({
  initial,
  lang,
  busy,
  submit,
}: {
  initial?: Rule
  lang: Lang
  busy: boolean
  submit: (r: Rule) => void
}) {
  const zh = lang === 'zh',
    i = zh ? 0 : 1
  const examples = zh
    ? [
        '在书店开「借一句春天」，用一句喜欢的话换走另一句。',
        '在海边开一家「浪花唱片」，给前一个人接力补一段旋律。',
        '在草坪开「邻居的花圃」，给一朵花起名字，等它开花。',
        '每周五晚上八点在咖啡馆「猜猜是谁」，三个人猜一句话是谁写的。',
        '在海边开「补一笔」，接力画一只奇怪的猫。',
        '在市政厅「周末展览」展出自己的公开作品。',
      ]
    : [
        'Open a library called “Spring” to swap a sentence.',
        'A seaside “Tide” melody relay',
        'Plant a flower in “Garden”',
        'Guess who wrote each sentence in “Letterbox”',
        'A pixel art relay called “Night”',
        'Exhibit works at “Market”',
      ]
  const [idea, set] = useState(initial?.prompt || examples[0])
  const [rule, change] = useState(() => initial || sketch(idea))
  const [json, edit] = useState(''),
    [error, fail] = useState(false)
  const patch = (delta: Partial<Rule>) => change({ ...rule, ...delta })
  const kind = (game: Game) =>
    patch({
      game,
      medium:
        game === 'garden' || game === 'guess' || (rule.medium === 'piece' && game !== 'gallery')
          ? 'text'
          : rule.medium,
    })
  return (
    <form
      className="lv-stack"
      onSubmit={(e) => {
        e.preventDefault()
        submit(rule)
      }}
    >
      <div className="lv-fields">
        <div className="lv-stack">
          <strong>{zh ? '你想邀请路人做什么？' : 'What should visitors do?'}</strong>
          <textarea
            aria-label={zh ? '一句话开店' : 'Shop idea'}
            maxLength={180}
            value={idea}
            onChange={(e) => set(e.target.value)}
          />
          <div className="lv-line">
            <button
              className="primary"
              type="button"
              disabled={!idea.trim()}
              onClick={() => change(sketch(idea))}
            >
              {zh ? '生成草稿' : 'Sketch shop'}
            </button>
            <small>{zh ? '本地识别关键词，可手动调整' : 'Uses local keywords. Edit below.'}</small>
          </div>
          <div className="lv-line">
            {examples.map((s, j) => (
              <button
                type="button"
                key={s}
                onClick={() => {
                  set(s)
                  change(sketch(s))
                }}
              >
                {zh
                  ? ['换句话', '接首歌', '种花', '猜信', '合画', '办展'][j]
                  : ['Swap', 'Write music', 'Plant', 'Guess', 'Draw', 'Exhibit'][j]}
              </button>
            ))}
          </div>
        </div>
        <div style={landscape(rule.site)} className="lv-panorama">
          <Awning theme={rule.theme} />
          <span>
            {label(rule.site, lang)} · {gameLabel[rule.game][i]}
          </span>
          <strong>{rule.title}</strong>
          <p>{rule.prompt}</p>
        </div>
      </div>
      <details>
        <summary>{zh ? '使用个人 Agent 写的规则' : 'Use an agent draft'}</summary>
        <p>
          {zh
            ? '在「回信」里授权个人助手通过 MCP 送来草稿，或在此粘贴玩法 JSON。仅导入规则，需亲自确认。'
            : 'Authorize a personal agent in Mail or paste blueprint JSON here. Review before opening.'}
        </p>
        <textarea
          aria-label="JSON"
          value={json}
          maxLength={1400}
          placeholder={JSON.stringify(rule)}
          onChange={(e) => edit(e.target.value)}
        />
        <button
          type="button"
          onClick={() => {
            const draft = decodeBlueprint(encodeURIComponent(json))
            fail(!draft)
            if (draft) {
              change(draft)
              set(draft.prompt)
            }
          }}
        >
          {zh ? '读取规则' : 'Import'}
        </button>
        {error && <p role="alert">{zh ? '没有识别出可用的规则。' : 'Invalid blueprint.'}</p>}
      </details>
      <div className="lv-fields">
        <label>
          {zh ? '店名' : 'Sign'}
          <input
            value={rule.title}
            required
            maxLength={24}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <label>
          {zh ? '街上位置' : 'Street location'}
          <select value={rule.site} onChange={(e) => patch({ site: e.target.value as Rule['site'] })}>
            {stops.map((site) => (
              <option key={site} value={site}>
                {label(site, lang)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {zh ? '玩法' : 'Activity'}
          <select value={rule.game} onChange={(e) => kind(e.target.value as Game)}>
            {games.map((g) => (
              <option key={g} value={g}>
                {gameLabel[g][i]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {zh ? '材料' : 'Medium'}
          <select
            value={rule.medium}
            disabled={['guess', 'garden'].includes(rule.game)}
            onChange={(e) => patch({ medium: e.target.value as Medium })}
          >
            {media
              .filter((m) => m !== 'piece' || rule.game === 'gallery')
              .map((m) => (
                <option key={m} value={m}>
                  {mediaLabel[m][i]}
                </option>
              ))}
          </select>
        </label>
      </div>
      <small>{gameHint[rule.game][i]}</small>
      <label>
        {zh ? '给客人的邀请' : 'Invitation'}
        <input
          value={rule.prompt}
          maxLength={120}
          required
          onChange={(e) => patch({ prompt: e.target.value })}
        />
      </label>
      <ThemePicker theme={rule.theme} lang={lang} pick={(theme) => patch({ theme })} />
      <Schedule rule={rule} change={change} lang={lang} />
      <div className="lv-line">
        <button className="primary" disabled={busy || !rule.title.trim() || !rule.prompt.trim()}>
          {zh ? '确认，在镇上开店' : 'Open my place'}
        </button>
        <small>
          {zh
            ? '店名与邀请会在本镇、活动大屏与寻访中出现。可随时收摊。'
            : 'Sign and invitation are visible to this town, event wall and scouts. Archive anytime.'}
        </small>
      </div>
    </form>
  )
}
