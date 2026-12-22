import { markShared } from '../residentCare'
import { useState } from 'react'
import type { Lang } from '../../../shared/street'
import { space } from '../bayIdentity'
import { label, stops, isSite } from '../trails/trailMap'
import { island, islandLink, validPort, colors, type Island } from './harborClient'

const saved = 'poptown.harbor.islands'
function favorites(): Island[] {
  try {
    const lines = JSON.parse(localStorage.getItem(saved) || '[]')
    if (Array.isArray(lines))
      return lines
        .filter(
          (p) =>
            p &&
            typeof p.room === 'string' &&
            /^[A-Za-z0-9_-]{1,48}$/.test(p.room) &&
            typeof p.name === 'string' &&
            validPort(p.name) &&
            isSite(p.site) &&
            Number.isInteger(p.hue) &&
            colors[p.hue],
        )
        .slice(0, 12)
  } catch {
    /* Links work even when device storage is unavailable. */
  }
  return []
}
export default function HarborIslands({ lang }: { lang: Lang }) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [current] = useState(() => island(new URLSearchParams(location.search)))
  const [list, setList] = useState(favorites)
  const [entry, setEntry] = useState<Island>({ room: '', name: '', site: 'pier', hue: 0 })
  const [message, tell] = useState('')
  const update = (next: Island[]) => {
    setList(next)
    try {
      localStorage.setItem(saved, JSON.stringify(next))
    } catch {
      tell(t('设备无法保存，请复制链接。', 'Storage is unavailable. Copy the link instead.'))
    }
  }
  const save = (item: Island) => update([item, ...list.filter((i) => i.room !== item.room)].slice(0, 12))
  function create() {
    const name = entry.name.trim()
    if (!name || !validPort(name) || (entry.room && !/^[a-zA-Z0-9_-]{1,48}$/.test(entry.room))) return
    const item = { ...entry, name, room: entry.room || 'isle_' + crypto.randomUUID().slice(0, 12) }
    save(item)
    setEntry({ ...entry, room: '', name: '' })
  }
  const copy = async (item: Island) => {
    const link = location.origin + islandLink(lang, item)
    try {
      await navigator.clipboard.writeText(link)
      markShared()
      tell(t('已复制分镇邀请。', 'Invitation copied.'))
    } catch {
      tell(link)
    }
  }
  return (
    <div className="hb-stack">
      <div className="hb-paper">
        <h3>{t('给朋友们留一座小岛', 'A little island for your friends')}</h3>
        <p>
          {t(
            '默认生成新房间号。填入已有的房间号就能重访。名字、颜色与落脚点会写进邀请链接，知道房间号的人都能进入。',
            'Leave the ID blank for a new island or enter an existing ID to revisit. Name, color and landing travel in the link. Anyone with the ID can enter.',
          )}
        </p>
        <div className="hb-split">
          <label>
            {t('分镇名', 'Island name')}
            <input
              className="hb-field"
              maxLength={18}
              placeholder={t('雨天书店镇', 'Rainy bookshop')}
              value={entry.name}
              onChange={(e) => setEntry({ ...entry, name: e.target.value })}
            />
          </label>
          <label>
            {t('房间号 · 可选', 'Room ID · optional')}
            <input
              className="hb-field"
              maxLength={48}
              placeholder="a-z A-Z 0-9 _ -"
              value={entry.room}
              onChange={(e) => setEntry({ ...entry, room: e.target.value.trim() })}
            />
          </label>
        </div>
        <div className="hb-row">
          {colors.map((color, i) => (
            <button
              key={color}
              className="hb-color"
              style={{ background: color }}
              aria-label={[t('海松', 'Pine'), t('落日', 'Sunset'), t('晚霞', 'Lilac'), t('海浪', 'Ocean')][i]}
              aria-pressed={entry.hue === i}
              onClick={() => setEntry({ ...entry, hue: i })}
            >
              {entry.hue === i ? '✓' : ''}
            </button>
          ))}
          <select
            className="hb-field hb-fit"
            aria-label={t('落脚点', 'Landing')}
            value={entry.site}
            onChange={(e) => {
              if (isSite(e.target.value)) setEntry({ ...entry, site: e.target.value })
            }}
          >
            {stops.map((site) => (
              <option value={site} key={site}>
                {label(site, lang)}
              </option>
            ))}
          </select>
          <button
            className="hb-button hb-primary"
            disabled={
              !entry.name.trim() ||
              !validPort(entry.name) ||
              (!!entry.room && !/^[a-zA-Z0-9_-]{1,48}$/.test(entry.room))
            }
            onClick={create}
          >
            {t('生成邀请', 'Create invitation')}
          </button>
        </div>
        <small>
          {t(
            '本机保留最近 12 个邀请。分镇名支持文字、数字、空格和 · _ -。',
            'This browser keeps the last 12 invitations. Use letters, numbers, spaces and · _ - in names.',
          )}
        </small>
      </div>
      {message && (
        <p className="hb-status" role="status">
          {message}
        </p>
      )}
      <div className="hb-row">
        {space !== 'town' && (
          <a className="hb-button" href={'/town?lang=' + lang}>
            {t('返回主镇', 'Return to town')}
          </a>
        )}
        {current && (
          <button className="hb-button" onClick={() => save({ ...current, name: current.name.slice(0, 18) })}>
            {t('收藏当前分镇', 'Save this island')}
          </button>
        )}
      </div>
      {list.map((item) => (
        <div className="hb-paper hb-island" style={{ borderLeftColor: colors[item.hue] }} key={item.room}>
          <strong>
            {item.name} · {label(item.site, lang)}
          </strong>
          <small>{item.room}</small>
          <div className="hb-row">
            <a className="hb-button hb-primary" href={islandLink(lang, item)}>
              {t('登岛', 'Visit')}
            </a>
            <button className="hb-button" onClick={() => copy(item)}>
              {t('复制邀请', 'Copy invitation')}
            </button>
            <button className="hb-link" onClick={() => update(list.filter((i) => i.room !== item.room))}>
              {t('移除收藏', 'Forget')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
