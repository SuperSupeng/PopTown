import AccountPanel from '../../components/AccountPanel'
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { parsePassportCode } from '../../../shared/passport.mjs'
import { exchange } from './harborClient'
import { canKeepIdentity, previousTraveler, signOutHere, switchTraveler } from '../traveler'
import { loadProfile, portrait, type Portrait } from '../profile'
import './harbor.css'

type Status = { passportUntil: number | null; hasRecovery: boolean; now: number }
type Ticket = { code: string; expires?: number }
type Mode = 'backup' | 'issue' | 'login'
type Action = 'backup' | 'issue' | 'forgetBackup' | 'revoke' | 'login'
type Claim = { token: string; profile?: Portrait }

export default function HarborPassport({ lang, initial = 'backup' }: { lang: Lang; initial?: Mode }) {
  const [guest, showGuest] = useState(false)
  if (!guest) return <AccountPanel lang={lang} guest={() => showGuest(true)} />
  return (
    <>
      <button className="hb-button" onClick={() => showGuest(false)}>
        {lang === 'zh' ? '返回邮箱登录' : 'Back to email sign-in'}
      </button>
      <GuestPassport lang={lang} initial={initial} />
    </>
  )
}
function GuestPassport({ lang, initial = 'backup' }: { lang: Lang; initial?: Mode }) {
  const t = (z: string, e: string) => (lang === 'zh' ? z : e)
  const [mode, change] = useState<Mode>(initial)
  const [status, setStatus] = useState<Status>()
  const [ticket, setTicket] = useState<Ticket>()
  const [busy, setBusy] = useState(false)
  const [code, enter] = useState('')
  const [confirm, check] = useState(false)
  const [message, say] = useState('')
  const [previous] = useState(previousTraveler)
  const [attempt, retry] = useState(0)
  const [now, tick] = useState(Date.now)
  const [departing, leave] = useState(false)
  const [pending, setPending] = useState<Claim>()
  const [store, setStore] = useState<boolean>()
  const running = useRef(false)
  const offset = useRef(0)
  const remaining = Math.max(0, Math.ceil(((status?.passportUntil ?? 0) - now) / 1000))
  const known = !!status?.hasRecovery
  const active = remaining > 0
  const parsed = parsePassportCode(code)
  useEffect(() => {
    if (store === undefined) {
      setStore(canKeepIdentity())
      return
    }
    if (!store) return
    let alive = true
    exchange<Status>({ action: 'passport' })
      .then((s) => {
        if (!alive) return
        offset.current = s.now - Date.now()
        tick(s.now)
        setStatus(s)
      })
      .catch(() => {
        if (alive)
          say(t('暂时无法读取护照，请检查网络。', 'Could not read your passport. Check your connection.'))
      })
    return () => {
      alive = false
    }
  }, [attempt, store])
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => tick(Date.now() + offset.current), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  function select(next: Mode) {
    if (mode === next) return
    change(next)
    enter('')
    check(false)
    say('')
    leave(false)
    setTicket(undefined)
  }
  async function run(action: Action) {
    if (running.current || !status) return
    running.current = true
    setBusy(true)
    say('')
    try {
      if (action === 'login') {
        if (!confirm || !parsed) return
        if (!canKeepIdentity()) throw Error()
        const result = await exchange<Claim>({ action: parsed.action, code })
        enter('')
        check(false)
        try {
          switchTraveler(result.token, result.profile, parsed.action === 'recover')
        } catch {
          setPending(result)
          say(
            t(
              '本机存储空间不足。请保持此页打开，腾出空间后再保存。',
              'Keep this page open. Free some storage and save again.',
            ),
          )
        }
        return
      }
      if (action === 'backup' || action === 'issue') {
        const result = await exchange<Ticket>({ action, profile: portrait(loadProfile()) })
        setTicket(result)
        tick(Date.now() + offset.current)
        setStatus({
          ...status,
          ...(action === 'backup' ? { hasRecovery: true } : { passportUntil: result.expires! }),
        })
        if (action === 'backup') localStorage.setItem('poptown.passport.reminded', '1')
      } else {
        await exchange({ action })
        setTicket(undefined)
        setStatus({
          ...status,
          ...(action === 'forgetBackup' ? { hasRecovery: false } : { passportUntil: null }),
        })
        if (action === 'forgetBackup') localStorage.removeItem('poptown.passport.reminded')
        say(t('已撤销。', 'Revoked.'))
      }
    } catch {
      say(
        action === 'login'
          ? t(
              '未能登录。若刚才断网，请在两分钟内保持原码不变并重试。也请确认凭证有效且不属于当前身份。',
              'If disconnected, retry the same recovery code within two minutes. Use a valid code from another identity.',
            )
          : t(
              '操作未确认，请重新打开护照核对。',
              'Could not confirm the change. Reopen your passport to check.',
            ),
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  const backup = mode === 'backup'
  const ready = backup ? known : active
  const show = ticket && (backup || active)
  return (
    <div className="hb-harbor pt-passport">
      {store === undefined ? (
        <small role="status">{t('正在检查本机存储…', 'Checking device storage…')}</small>
      ) : !store ? (
        <p role="alert" className="hb-paper">
          {t(
            '浏览器无法保存身份。请允许此站点存储数据后刷新，再登录或创作。',
            'Enable site storage and reload before signing in or publishing.',
          )}
        </p>
      ) : !status ? (
        <div className="hb-paper" role="status">
          {message || t('正在打开护照…', 'Opening passport…')}
          {message && (
            <button
              className="hb-button"
              onClick={() => {
                say('')
                retry((v) => v + 1)
              }}
            >
              {t('重试', 'Retry')}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="pt-passport-tabs">
            {(['backup', 'issue', 'login'] as const).map((item, i) => (
              <button
                type="button"
                key={item}
                disabled={busy || !!pending}
                aria-pressed={mode === item}
                className="hb-button"
                onClick={() => select(item)}
              >
                {[t('保存身份', 'Backup'), t('换设备', 'Transfer'), t('登录已有身份', 'Sign in')][i]}
              </button>
            ))}
          </div>
          <section className="hb-paper">
            {mode === 'login' ? (
              <>
                <h3>{t('用通行码或恢复码登录', 'Sign in with a code')}</h3>
                <p>
                  {t(
                    '旧设备还在？在旧设备打开「我的 → 镇民护照 → 使用旧通行码或管理游客身份 → 换设备」。旧设备丢了，请输入先前单独保存的恢复码。',
                    'On your old device, open Me → Passport → Transfer. If it’s lost, use your saved recovery code.',
                  )}
                </p>
                <input
                  type="password"
                  className="hb-field"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={80}
                  placeholder={t('粘贴通行码或 PT-R 开头的恢复码', 'Paste a transfer or PT-R recovery code')}
                  value={code}
                  onChange={(e) => enter(e.target.value)}
                  disabled={busy || !!pending}
                  aria-label={t('通行码或恢复码', 'Transfer or recovery code')}
                />
                <small>
                  {code && !parsed
                    ? t(
                        '请填写完整的码。昵称不能用于登录。',
                        'Enter a complete code. A nickname cannot sign you in.',
                      )
                    : t(
                        '只在自己的设备登录。持有凭证的人可以查看所有房间中属于你的作品和私信。',
                        'Use only your own device. A code grants access to your works and messages across rooms.',
                      )}
                </small>
                <label className="hb-check">
                  <input type="checkbox" checked={confirm} onChange={(e) => check(e.target.checked)} />
                  {t(
                    '切换后只保留上一个身份。作品不会合并，本机私藏和草稿仍留在此浏览器。',
                    'Keep only the previous identity. Works stay separate. Local drafts and keepsakes remain in this browser.',
                  )}
                </label>
                <div className="hb-row">
                  {pending ? (
                    <button
                      className="hb-button hb-primary"
                      onClick={() => {
                        try {
                          switchTraveler(pending.token, pending.profile, true)
                        } catch {
                          say(t('仍然无法保存。', 'Still unable to save.'))
                        }
                      }}
                    >
                      {t('重新保存到本机', 'Retry local save')}
                    </button>
                  ) : (
                    <button
                      className="hb-button hb-primary"
                      disabled={busy || !parsed || !confirm}
                      onClick={() => run('login')}
                    >
                      {t('登录并切换身份', 'Sign in and switch')}
                    </button>
                  )}
                  {previous && (
                    <button
                      className="hb-button"
                      disabled={busy || !confirm || !!pending}
                      onClick={() => {
                        try {
                          switchTraveler(previous)
                        } catch {
                          say(t('切换失败，请检查浏览器存储。', 'Could not switch. Check browser storage.'))
                        }
                      }}
                    >
                      {t('切回上一个身份', 'Switch back')}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <h3>
                  {backup
                    ? known
                      ? t('已设置备用恢复码', 'Recovery code active')
                      : t('丢了手机，也能找回作品', 'Keep your work if you lose this device')
                    : t('在另一台设备上继续', 'Continue on another device')}
                </h3>
                <p>
                  {backup
                    ? t(
                        '无需邮箱和密码。恢复码只显示一次，请保存在其他安全的地方。使用、撤销或更换后失效。',
                        'No email or password needed. Save this code somewhere safe off this device. It is shown once and is invalid after use, replacement or revocation.',
                      )
                    : t(
                        '在新设备打开「我的 → 镇民护照 → 使用旧通行码或管理游客身份 → 登录已有身份」，输入下方的通行码。五分钟有效，只用一次。',
                        'On the new device, open Me → Passport → Sign in. Enter the transfer code within five minutes. It works once.',
                      )}
                </p>
                {show && ticket && (
                  <>
                    <code
                      className="hb-code"
                      aria-label={
                        backup ? t('备用恢复码', 'Recovery code') : t('一次性通行码', 'Transfer code')
                      }
                    >
                      {ticket.code}
                    </code>
                    <button
                      type="button"
                      className="hb-button hb-primary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(ticket.code)
                          say(t('已复制。请妥善保管，切勿转发。', 'Copied. Store it privately.'))
                        } catch {
                          say(t('请长按或选中凭证手动复制。', 'Select the code and copy it manually.'))
                        }
                      }}
                    >
                      {backup ? t('复制恢复码', 'Copy recovery code') : t('复制通行码', 'Copy transfer code')}
                    </button>
                  </>
                )}
                {!backup && active && (
                  <small>
                    {t('剩余 ', 'Expires in ')}
                    {Math.floor(remaining / 60)}∶{String(remaining % 60).padStart(2, '0')}
                  </small>
                )}
                {!backup && ticket && !active && (
                  <small>{t('已过期，请重新生成。', 'Expired. Generate another code.')}</small>
                )}
                <div className="hb-row">
                  <button
                    className={'hb-button' + (show ? '' : ' hb-primary')}
                    disabled={busy}
                    onClick={() => {
                      if (
                        backup &&
                        known &&
                        !window.confirm(
                          t(
                            '更换后，保存的旧恢复码将立即失效。继续吗？',
                            'Replacing your code immediately voids the previous one. Continue?',
                          ),
                        )
                      )
                        return
                      void run(backup ? 'backup' : 'issue')
                    }}
                  >
                    {backup
                      ? known
                        ? t('更换恢复码', 'Replace code')
                        : t('生成备用恢复码', 'Create recovery code')
                      : active
                        ? t('重新生成', 'Replace code')
                        : t('生成五分钟通行码', 'Create transfer code')}
                  </button>
                  {ready && (
                    <button
                      className="hb-link"
                      disabled={busy}
                      onClick={() => {
                        if (
                          backup &&
                          !window.confirm(
                            t(
                              '如果丢失所有已登录设备，将无法找回身份。确认撤销恢复码？',
                              'You will need a signed-in device to regain access. Revoke this backup?',
                            ),
                          )
                        )
                          return
                        void run(backup ? 'forgetBackup' : 'revoke')
                      }}
                    >
                      {t('撤销', 'Revoke')}
                    </button>
                  )}
                </div>
              </>
            )}
            {message && <b role="status">{message}</b>}
          </section>
          <small>
            {t(
              '作品、杯子、店铺和私信跟随身份。昵称和造型按生成凭证时的资料恢复，私藏、草稿和现场进度只留本机。登录不会让其他设备下线。',
              'Works, cups, shops and letters follow your identity. Your profile is a snapshot from when you made the code. Drafts and local progress stay here. Other devices remain signed in.',
            )}
          </small>
          {mode !== 'login' && (
            <details onToggle={(e) => leave(e.currentTarget.open)}>
              <summary>{t('退出这台设备', 'Sign out on this device')}</summary>
              {departing && (
                <div className="hb-stack">
                  <p>
                    {t(
                      '将清除这个浏览器的泡泡镇身份、上一个身份、私藏、草稿和进度。服务器上的作品不会删除。没有其他已登录设备或恢复码，退出后将无法找回。',
                      'Removes both local identities, drafts, keepsakes and progress in this browser. Server works remain. You need a code or another signed-in device to return.',
                    )}
                  </p>
                  <button
                    className="hb-button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          t(
                            '确认清除本机泡泡镇数据并退出？',
                            'Erase this browser’s PopTown data and sign out?',
                          ),
                        )
                      )
                        try {
                          signOutHere()
                        } catch {
                          say(
                            t(
                              '无法清除，请在浏览器设置中清除本站数据。',
                              'Clear site data in your browser settings.',
                            ),
                          )
                        }
                    }}
                  >
                    {t('清除本机数据并退出', 'Clear local data and sign out')}
                  </button>
                </div>
              )}
            </details>
          )}
        </>
      )}
    </div>
  )
}
