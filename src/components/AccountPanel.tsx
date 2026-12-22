import { useState, useEffect, useRef } from 'react'
import type { Lang } from '../../shared/street'
import {
  account,
  AccountError,
  enterAccount,
  signedIn,
  type Account,
  type Options,
  type Proof,
} from '../game/account'
import { canKeepIdentity, previousTraveler, signOutHere, switchTraveler } from '../game/traveler'
import '../game/harbor/harbor.css'
import TownCare from './TownCare'
import AccountSettings from './AccountSettings'
import './account.css'

export default function AccountPanel({
  lang,
  expired = false,
  guest,
}: {
  lang: Lang
  expired?: boolean
  guest?: () => void
}) {
  const t = (z: string, e: string) => (lang === 'zh' ? z : e)
  // An identity switch always reloads the document. Re-running the guest
  // storage probe during sign-out can create a new bearer before navigation.
  const [registered] = useState(() => !expired && signedIn())
  const [user, setUser] = useState<Account>()
  const [options, setOptions] = useState<Options>()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState('')
  const [proof, setProof] = useState<Proof>()
  const [cooldown, count] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, report] = useState('')
  const [attempt, retry] = useState(0)
  const [confirm, setConfirm] = useState('')
  const lock = useRef(false)
  const previous = previousTraveler()
  const english = 'Could not complete this step. Try again.'
  useEffect(() => {
    let open = true
    const load = async () => {
      if (!canKeepIdentity()) throw Error()
      if (expired) {
        setOptions({ enabled: true, claimed: true })
        return
      }
      if (registered) {
        const result = await account<Account>()
        if (open) setUser(result)
      } else {
        const result = await account<Options>()
        if (open) setOptions(result)
      }
    }
    load().catch((e) => {
      if (!open) return
      if (e instanceof AccountError && e.status === 401)
        window.dispatchEvent(new Event('town:identity-expired'))
      else
        report(
          t(
            '无法读取账号。请检查网络连接和浏览器存储权限。',
            'Check your connection and browser storage permissions.',
          ),
        )
    })
    return () => {
      open = false
    }
  }, [attempt, registered, expired, lang])
  useEffect(() => {
    if (cooldown < 1) return
    const timer = window.setTimeout(() => count((v) => v - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])
  async function run(fn: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    report('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      if (e instanceof AccountError) {
        if (e.status === 401 && registered) window.dispatchEvent(new Event('town:identity-expired'))
        const en =
          e.status === 429
            ? 'Too many requests. Try again later.'
            : e.status === 503
              ? 'Email delivery is unavailable. Please try again later.'
              : e.status === 409
                ? 'Use the email originally linked to this identity.'
                : 'Check your email and code or request another code.'
        report(t(e.message, en))
      } else report(t('操作未确认。请检查网络，并允许浏览器保存 Cookie，再重新登录。', english))
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  const send = () =>
    run(async () => {
      const result = await account<{ challenge: string }>({ action: 'send', email: email.trim(), lang })
      setChallenge(result.challenge)
      count(60)
      setCode('')
      setProof(undefined)
    })
  const go = () => {
    if (proof) return run(() => enterAccount(challenge, proof, !!options?.claimed))
    if (!challenge) return send()
    return run(async () => {
      const data = await account<Proof>({ action: 'verify', challenge, code })
      setProof(data)
      setCode('')
    })
  }
  const reset = () => {
    setChallenge('')
    setProof(undefined)
    setCode('')
    report('')
    count(0)
  }
  const exit = (restore: boolean) =>
    run(async () => {
      await account({ action: 'logout' })
      if (restore && previous) switchTraveler(previous, undefined, false, 'leave')
      else signOutHere()
    })
  const signUp = proof?.intention === 'register'
  const title = signUp
    ? t('保存当前身份', 'Save this guest')
    : proof
      ? t('登录原账号', 'Open your account')
      : challenge
        ? t('输入验证码', 'Enter your code')
        : t('邮箱登录或注册', 'Sign in or register')
  return (
    <div className="hb-harbor pt-account pt-passport">
      {user ? (
        <section className="hb-paper">
          <h3>{user.hint}</h3>
          <p>
            {t(
              '已绑定邮箱。换设备时用同一邮箱登录，回到原房间查看作品和私信。',
              'Use this email on another device, then return to your original room to find your work and private messages.',
            )}
          </p>
          <h4>
            {t('已登录的设备', 'Signed-in devices')} · {user.devices.length}
          </h4>
          {user.devices.map((d) => (
            <div key={d.id} className="pt-device">
              <div>
                <strong>
                  {d.label} {d.current && t('· 本机', '· This device')}
                </strong>
                <small>
                  {new Date(d.created).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en')} {t('登录', 'sign-in')}
                </small>
              </div>
              {!d.current && (
                <button
                  type="button"
                  className="hb-button"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      setUser(await account<Account>({ action: 'revoke', device: d.id }))
                    })
                  }
                >
                  {t('让它退出', 'Sign out')}
                </button>
              )}
            </div>
          ))}
          <AccountSettings user={user} lang={lang} update={setUser} />
          {previous && (
            <button type="button" className="hb-button" disabled={busy} onClick={() => setConfirm('guest')}>
              {t('退出并回到本机游客', 'Return to the local guest')}
            </button>
          )}
          <button type="button" className="hb-button" disabled={busy} onClick={() => setConfirm('clear')}>
            {t('退出登录', 'Sign out here')}
          </button>
          {confirm && (
            <div className="pt-logout">
              <p>
                {confirm === 'guest'
                  ? t(
                      '会清除当前账号的本机草稿，并恢复登录前的游客资料。',
                      'Clear account drafts and restore this device’s previous guest?',
                    )
                  : t(
                      '将清除本机的泡泡镇数据，包括游客身份和草稿。账号里的作品和私信会保留。',
                      'Clear all local PopTown data including guest access and drafts? Account works and messages stay saved.',
                    )}
              </p>
              <button
                type="button"
                className="hb-button"
                disabled={busy}
                onClick={() => void exit(confirm === 'guest')}
              >
                {t('确认退出', 'Confirm sign-out')}
              </button>
              <button type="button" className="hb-button" disabled={busy} onClick={() => setConfirm('')}>
                {t('取消', 'Cancel')}
              </button>
            </div>
          )}
        </section>
      ) : options?.enabled ? (
        <form
          className="hb-paper"
          onSubmit={(e) => {
            e.preventDefault()
            void go()
          }}
        >
          <h3>{title}</h3>
          {challenge ? (
            <p>{email}</p>
          ) : (
            <>
              <p>
                {t(
                  '第一次验证可保存当前身份。换手机时用同一邮箱登录。邮箱仅用于登录，不会公开。',
                  'Save this guest or return with your usual email. Your email stays private.',
                )}
              </p>
              <label>
                {t('常用邮箱', 'Email address')}
                <input
                  autoComplete="email"
                  type="email"
                  className="hb-field"
                  disabled={busy}
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            </>
          )}
          {challenge && !proof && (
            <>
              <label>
                {t('6 位邮箱验证码', '6-digit email code')}
                <input
                  className="hb-field"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  disabled={busy}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                />
              </label>
              <small>
                {t('10 分钟内有效。请回到这个页面输入。', 'Valid for 10 minutes in this window.')}
              </small>
            </>
          )}
          {proof && (
            <p>
              {signUp
                ? t(
                    '将保留已保存的昵称、头像、作品和私信。原游客通行码和恢复码会失效，其他设备需用邮箱重新登录。',
                    'Keep your saved profile, work and messages. Old guest codes expire and other devices must sign in again.',
                  )
                : options.claimed
                  ? t(
                      '登录后可回到原房间查看作品和私信。',
                      'Return to the original room to find your work and messages.',
                    )
                  : t(
                      '这个邮箱已有账号。当前游客的作品不会合并。退出时可切回本机游客身份。',
                      'This email has an account. Your local guest stays separate and can be restored at sign-out.',
                    )}
            </p>
          )}
          <button
            className="hb-button pt-next"
            disabled={busy || (!!challenge && !proof && code.length !== 6)}
            type="submit"
          >
            {busy
              ? t('请稍候…', 'Please wait…')
              : proof
                ? title
                : challenge
                  ? t('验证邮箱', 'Verify email')
                  : t('发送验证码', 'Send code')}
          </button>
          {challenge && (
            <div className="pt-passport-tabs">
              <button type="button" disabled={busy} className="hb-button" onClick={reset}>
                {t('更换邮箱', 'Change email')}
              </button>
              <button
                type="button"
                disabled={busy || cooldown > 0}
                className="hb-button"
                onClick={() => void send()}
              >
                {t('重新发送', 'Resend')}
                {cooldown > 0 ? ' (' + cooldown + 's)' : ''}
              </button>
            </div>
          )}
        </form>
      ) : options ? (
        <small>{t('本镇尚未配置邮箱登录。', 'Email sign-in has not been configured here.')}</small>
      ) : (
        !error && <small role="status">{t('正在读取账号…', 'Loading account…')}</small>
      )}
      {!expired && !challenge && <TownCare lang={lang} />}
      {error && <p role="alert">{error}</p>}
      {error && !user && !options && (
        <button
          className="hb-button"
          onClick={() => {
            report('')
            retry((n) => n + 1)
          }}
        >
          {t('重试', 'Retry')}
        </button>
      )}
      {!registered && !expired && !options?.claimed && guest && !challenge && (
        <button className="hb-button" type="button" disabled={busy} onClick={guest}>
          {t('使用旧通行码或管理游客身份', 'Guest access and legacy codes')}
        </button>
      )}
    </div>
  )
}
