import { useRef, useState } from 'react'
import { account, AccountError, type Account } from '../game/account'
import { localTagKey, signOutHere } from '../game/traveler'
import { downloadAccount } from '../game/residentCare'

type Grant = { challenge: string; grant: string }
type Operation = 'changeEmail' | 'close'
export default function AccountSettings({
  user,
  lang,
  update,
}: {
  user: Account
  lang: string
  update: (value: Account) => void
}) {
  const t = (z: string, e: string) => (lang === 'zh' ? z : e)
  const [mode, setMode] = useState<Operation>()
  const [email, address] = useState('')
  const [code, digits] = useState('')
  const [challenge, challengeId] = useState('')
  const [current, approve] = useState<Grant>()
  const [replacement, replace] = useState<Grant>()
  const [confirm, type] = useState('')
  const [notice, say] = useState('')
  const [busy, wait] = useState(false)
  const lock = useRef(false)
  const close = mode === 'close'
  const purpose = close ? 'close' : current ? 'replacement' : 'current'
  const ready = current && (close || replacement)
  function clear(next?: Operation) {
    setMode(next)
    address('')
    digits('')
    approve(undefined)
    replace(undefined)
    type('')
    challengeId('')
    say('')
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    wait(true)
    say('')
    try {
      await fn()
    } catch (err) {
      if (err instanceof AccountError && err.status === 401)
        window.dispatchEvent(new Event('town:identity-expired'))
      say(
        err instanceof AccountError
          ? t(
              err.message,
              err.status === 429
                ? 'Wait before requesting another code.'
                : 'Check the address and code. Restart if expired.',
            )
          : t('未确认结果，请刷新查看。', 'Refresh to confirm the result.'),
      )
    } finally {
      wait(false)
      lock.current = false
    }
  }
  async function advance() {
    if (ready) {
      if (close) {
        if (confirm !== 'CLOSE') return
        await account({ action: 'close', current, confirm })
        signOutHere()
        return
      }
      const result = await account<{ account: Account; localTag: string }>({
        action: 'changeEmail',
        current,
        replacement,
      })
      localStorage.setItem(localTagKey, result.localTag)
      update(result.account)
      clear()
      say(t('已更新邮箱，其他设备已退出。', 'Email changed. Other devices signed out.'))
    } else if (!challenge) {
      const result = await account<{ challenge: string }>({ action: 'send', email, purpose, current, lang })
      challengeId(result.challenge)
    } else {
      const grant = await account<Grant>({ action: 'verify', code, challenge, purpose })
      if (current) replace(grant)
      else {
        approve(grant)
        if (!close) address('')
      }
      digits('')
      challengeId('')
    }
  }
  return (
    <div className="pt-settings">
      <h4>{t('账号与数据', 'Account and data')}</h4>
      {!mode ? (
        <>
          <p>
            {t(
              '昵称、头像、已发布作品和私信可跨设备使用。背包和本地草稿只留在这台设备。',
              'Your profile, published work and messages sync. Inventory and drafts stay here.',
            )}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await downloadAccount(user)
                say(
                  t(
                    '已生成文件，包含私信，请妥善保管。',
                    'The file includes your messages. Keep it private.',
                  ),
                )
              })
            }
          >
            {t('导出我的数据', 'Export my data')}
          </button>
          <button type="button" disabled={busy} onClick={() => clear('changeEmail')}>
            {t('换绑邮箱', 'Change sign-in email')}
          </button>
          <button type="button" disabled={busy} className="pt-danger" onClick={() => clear('close')}>
            {t('注销账号', 'Close account')}
          </button>
          <small>
            {t(
              '导出包含当前房间和已记录的房间。旧分镇请先登录并打开一次。',
              'Export covers this room and known rooms. Open older rooms once while signed in.',
            )}
          </small>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(advance)
          }}
        >
          <strong>
            {close ? t('永久注销账号', 'Permanently close account') : t('换绑邮箱', 'Change sign-in email')}
          </strong>
          <p>
            {close
              ? t(
                  '将清除身份和本机草稿，退出所有设备，撤下已记录房间的作品。对方已收到的消息、旧房间和复制件可能保留。请先导出所需数据。',
                  'This erases your identity and local drafts, signs out all devices and withdraws work from known rooms. Delivered messages, older rooms and copies may remain. Export first.',
                )
              : t(
                  '依次验证原邮箱和新邮箱。完成后，其他设备需要重新登录。',
                  'Verify both addresses. Other devices will need to sign in again.',
                )}
          </p>
          {ready ? (
            close ? (
              <label>
                {t('输入 CLOSE 确认永久注销', 'Type CLOSE to confirm')}
                <input
                  className="hb-field"
                  value={confirm}
                  onChange={(e) => type(e.target.value)}
                  autoComplete="off"
                  required
                  pattern="CLOSE"
                />
              </label>
            ) : (
              <p>
                {t('新登录邮箱', 'New email')} · {email}
              </p>
            )
          ) : challenge ? (
            <label>
              {email} · {t('六位验证码', 'Six-digit code')}
              <input
                className="hb-field"
                autoComplete="one-time-code"
                inputMode="numeric"
                value={code}
                pattern="[0-9]{6}"
                maxLength={6}
                required
                onChange={(e) => digits(e.target.value.replace(/\D/g, ''))}
              />
            </label>
          ) : (
            <label>
              {current ? t('新邮箱', 'New email') : t('原邮箱', 'Current email')}
              <input
                className="hb-field"
                type="email"
                value={email}
                required
                maxLength={254}
                onChange={(e) => address(e.target.value)}
              />
            </label>
          )}
          <button disabled={busy || (!!ready && close && confirm !== 'CLOSE')} type="submit">
            {busy
              ? t('请稍候…', 'Please wait…')
              : ready
                ? close
                  ? t('确认永久注销', 'Close permanently')
                  : t('确认换绑', 'Confirm change')
                : challenge
                  ? t('核对验证码', 'Verify code')
                  : t('发送验证邮件', 'Email a code')}
          </button>
          <button type="button" disabled={busy} onClick={() => clear()}>
            {t('取消', 'Cancel')}
          </button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  )
}
