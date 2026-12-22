import { signedIn, profileVersion, saveAccountProfile, AccountError } from '../game/account'
import { lazy, Suspense, useState } from 'react'
import { MOOD_META, pickText, t } from '../core/i18n'
import { PLAYABLE_AVATAR_IDS, type Lang, type StatusMood } from '../../shared/street'
import { portrait, type Portrait } from '../game/profile'
import ModalDialog from './ModalDialog'
import { space } from '../game/bayIdentity'
import './resident.css'

const Passport = lazy(() => import('../game/harbor/HarborPassport'))
export type ResidentPage = 'profile' | 'passport' | 'login'
export type Shortcut = 'works' | 'home' | 'letters' | 'post' | 'pocket'
type Props = {
  lang: Lang
  me: Portrait
  town: boolean
  initial: ResidentPage
  onClose: () => void
  onSave: (value: Portrait) => boolean
  onVisit: (to: Shortcut) => void
}

// Mounted once per opening. Realtime movement and profile echoes must not
// replace a half-written nickname or reset the current passport task.
export default function WelcomeModal({ lang, me, town, initial, onClose, onSave, onVisit }: Props) {
  const l = (zh: string, en: string) => t(lang, zh, en)
  const [page, setPage] = useState(initial)
  const [draft, edit] = useState(() => portrait(me))
  const [error, report] = useState('')
  const saving = page === 'profile'
  const shortcuts: [Shortcut, string][] = [
    ['works', l('我的作品', 'My work')],
    ['home', l('我的小屋', 'My home')],
    ['letters', l('杯底来信', 'Cup letters')],
    ['post', l('店铺回信', 'Shop replies')],
    ['pocket', l('随身口袋', 'Pocket')],
  ]
  const [version] = useState(profileVersion)
  const [pending, wait] = useState(false)
  const registered = signedIn()
  async function apply() {
    if (pending) return
    const name = draft.name.trim()
    if (!name) {
      report(l('请先给自己取个昵称。', 'Choose a nickname first.'))
      return
    }
    const value = {
      ...draft,
      name,
      headline: draft.headline.trim() || l('在泡泡镇散步', 'Strolling through PopTown'),
    }
    if (registered) {
      wait(true)
      try {
        await saveAccountProfile(value, version)
      } catch (e) {
        wait(false)
        if (e instanceof AccountError && e.status === 401)
          window.dispatchEvent(new Event('town:identity-expired'))
        report(
          e instanceof AccountError && e.status === 409
            ? l(
                '另一台设备更新了资料，请刷新后再编辑。',
                'Your profile changed on another device. Reload to edit it.',
              )
            : l('账号资料未能确认保存，请检查网络后重试。', 'Check your connection before saving again.'),
        )
        return
      }
      wait(false)
    }
    if (!onSave(value)) {
      report(
        l(
          '浏览器未能保存。请允许本站存储数据并检查可用空间。',
          'Could not save. Enable site storage and check available space.',
        ),
      )
      return
    }
    onClose()
  }
  return (
    <ModalDialog
      open
      onClose={onClose}
      title={l('我的', 'Me')}
      kicker="POPTOWN  /  RESIDENT"
      accentHex="#ffd07b"
    >
      <div className="resident">
        <div className="resident-switch">
          <button aria-pressed={saving} onClick={() => setPage('profile')}>
            {l('个人资料', 'Profile')}
          </button>
          <button disabled={pending} aria-pressed={!saving} onClick={() => setPage('passport')}>
            {l('镇民护照', 'Passport')}
          </button>
        </div>
        {saving ? (
          <form
            className="pt-profile-form"
            onSubmit={(e) => {
              e.preventDefault()
              apply()
            }}
          >
            <button
              type="button"
              disabled={pending}
              className="pt-account-entry"
              onClick={() => setPage('passport')}
            >
              {registered
                ? l('已登录 · 管理账号和设备', 'Signed in · Account and devices')
                : l('游客 · 登录或注册', 'Guest · Sign in or register')}{' '}
              <span aria-hidden>→</span>
            </button>
            <div className="resident-id">
              <img src={'/assets/poptown/portraits/avatar_' + draft.avatar + '.png'} alt="" />
              <label className="pt-field">
                <span>{l('昵称', 'Nickname')}</span>
                <input
                  autoComplete="off"
                  type="text"
                  className="pt-input"
                  required
                  maxLength={20}
                  value={draft.name}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    report('')
                    edit({ ...draft, name: e.target.value })
                  }}
                />
              </label>
            </div>
            <label className="pt-field">
              <span>{l('一句话介绍', 'Bio')}</span>
              <input
                type="text"
                className="pt-input"
                maxLength={64}
                value={draft.headline}
                onChange={(e) => edit({ ...draft, headline: e.target.value })}
              />
            </label>
            <small>
              {l(
                '这些资料可以被其他玩家看到。昵称可以重名，请勿填写联系方式。',
                'Other players can see your profile. Nicknames can repeat. Keep contact details private.',
              )}
            </small>
            <div className="pt-avatar-grid" role="group" aria-label={l('头像', 'Avatar')}>
              {PLAYABLE_AVATAR_IDS.map((id, i) => (
                <button
                  type="button"
                  key={id}
                  aria-label={l('头像 ', 'Avatar ') + (i + 1)}
                  aria-pressed={draft.avatar === id}
                  className={'pt-avatar-btn' + (draft.avatar === id ? ' is-active' : '')}
                  onClick={() => edit({ ...draft, avatar: id })}
                >
                  <img src={'/assets/poptown/portraits/avatar_' + id + '.png'} alt="" />
                </button>
              ))}
            </div>
            <div className="pt-chip-row" role="group" aria-label={l('心情', 'Mood')}>
              {(Object.keys(MOOD_META) as StatusMood[]).map((m) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={m === draft.mood}
                  className={'pt-chip' + (m === draft.mood ? ' is-active' : '')}
                  onClick={() => edit({ ...draft, mood: m })}
                >
                  {MOOD_META[m].emoji} {pickText(lang, MOOD_META[m].label)}
                </button>
              ))}
            </div>
            {error && <b role="alert">{error}</b>}
            <button disabled={pending} type="submit" className="pt-btn-primary">
              {l('保存资料', 'Save profile')}
            </button>
            <small>
              {registered
                ? l('昵称、头像、心情和签名会同步到账号。', 'Your profile syncs across signed-in devices.')
                : l(
                    '游客资料保存在本机。登录后可以换设备使用。',
                    'Guest profiles stay here. Sign in to use other devices.',
                  )}
            </small>
          </form>
        ) : (
          <>
            <div className="resident-owner">
              <img src={'/assets/poptown/portraits/avatar_' + me.avatar + '.png'} alt="" />
              <strong>{me.name}</strong>
              <small>{l('当前身份', 'Current identity')}</small>
            </div>
            {JSON.stringify(draft) !== JSON.stringify(portrait(me)) && (
              <small>
                {l(
                  '资料还有未保存的改动，凭证只会带走已保存的资料。',
                  'Save your profile first to include any recent edits.',
                )}
              </small>
            )}
            <Suspense fallback={<small role="status">{l('正在打开护照…', 'Opening passport…')}</small>}>
              <Passport lang={lang} initial={page === 'login' ? 'login' : 'backup'} />
            </Suspense>
          </>
        )}
        {saving && town && (
          <small className="resident-room">
            {l('当前房间', 'Room')} · <strong>{space}</strong>　
            {l('回到同一房间查看作品和来信。', 'Return to the same room to find your work and letters.')}
          </small>
        )}
        {saving && (
          <nav aria-label={l('常用入口', 'Shortcuts')} className="resident-shortcuts">
            {shortcuts
              .filter(([id]) => town || id === 'pocket')
              .map(([id, label]) => (
                <button key={id} onClick={() => onVisit(id)}>
                  {label}
                  <span aria-hidden> →</span>
                </button>
              ))}
          </nav>
        )}
      </div>
    </ModalDialog>
  )
}
