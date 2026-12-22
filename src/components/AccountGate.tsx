import './account.css'
import { lazy, useEffect, useState, type ReactNode } from 'react'
import { AccountError, refreshAccount, signedIn } from '../game/account'
import { previousTraveler, signOutHere, switchTraveler } from '../game/traveler'

const AccountPanel = lazy(() => import('./AccountPanel'))
export default function AccountGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState(() => (signedIn() ? 'checking' : 'ready'))
  const zh = document.documentElement.lang.startsWith('zh')
  useEffect(() => {
    let stopped = false,
      busy = false
    const expired = () => setStatus('expired')
    const check = async (initial = false) => {
      if (stopped || busy || !signedIn() || (!initial && document.hidden)) return
      busy = true
      try {
        await refreshAccount(initial)
        if (!stopped && initial) setStatus('ready')
      } catch (e) {
        if (!stopped && e instanceof AccountError && e.status === 401) expired()
        else if (!stopped && initial) setStatus('offline')
      } finally {
        busy = false
      }
    }
    const resume = () => void check()
    window.addEventListener('town:identity-expired', expired)
    window.addEventListener('focus', resume)
    const timer = window.setInterval(resume, 60000)
    void check(true)
    return () => {
      stopped = true
      window.clearInterval(timer)
      window.removeEventListener('focus', resume)
      window.removeEventListener('town:identity-expired', expired)
    }
  }, [])
  if (status === 'ready') return children
  if (status === 'checking') return <div role="status">PopTown…</div>
  const guest = previousTraveler()
  return (
    <main className="pt-login-gate">
      <section>
        <h2>
          {status === 'expired'
            ? zh
              ? '请重新登录'
              : 'Sign in again'
            : zh
              ? '暂时无法读取账号'
              : 'Account unavailable'}
        </h2>
        {status === 'expired' ? (
          <>
            <AccountPanel lang={zh ? 'zh' : 'en'} expired />
            {guest && (
              <button onClick={() => switchTraveler(guest, undefined, false, 'leave')}>
                {zh ? '回到本机游客身份' : 'Return to local guest'}
              </button>
            )}
            <button
              onClick={() => {
                if (
                  window.confirm(
                    zh
                      ? '清除本机的泡泡镇身份和草稿，重新以游客进入？'
                      : 'Clear local PopTown identities and drafts?',
                  )
                )
                  signOutHere()
              }}
            >
              {zh ? '清除本机记录并重新进镇' : 'Clear this device and start over'}
            </button>
          </>
        ) : (
          <button onClick={() => location.reload()}>{zh ? '重试' : 'Retry'}</button>
        )}
      </section>
    </main>
  )
}
