import { care } from '../residentCare'
import { useEffect, useState } from 'react'
import type { Lang } from '../../../shared/street'
import type { ResidentPage } from '../../components/WelcomeModal'
import { rememberWelcome } from '../profile'
import { exchange } from '../harbor/harborClient'

export default function ResidentPrompt({
  lang,
  first,
  visible,
  hasValue,
  onOpen,
  onMake,
}: {
  lang: Lang
  first: boolean
  visible: boolean
  hasValue: boolean
  onOpen: (page: ResidentPage) => void
  onMake: () => void
}) {
  const l = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [invited, invite] = useState(
    () => first && new URLSearchParams(location.search).get('playtest') === '1',
  )
  const [joining, setJoining] = useState(false)
  const [failed, setFailed] = useState(false)
  async function join(coder: boolean) {
    if (joining) return
    setJoining(true)
    try {
      await care({ action: 'participate', coder })
      invite(false)
    } catch {
      setFailed(true)
    } finally {
      setJoining(false)
    }
  }
  const [initial, hide] = useState(first)
  const [valued, created] = useState(false)
  const [backup, ask] = useState(false)
  const [notice, dismiss] = useState(() => {
    try {
      return localStorage.getItem('poptown.passport.notice')
    } catch {
      return null
    }
  })
  useEffect(() => {
    const posted = () => created(true)
    window.addEventListener('town:work-saved', posted)
    return () => window.removeEventListener('town:work-saved', posted)
  }, [])
  useEffect(() => {
    if (!visible || notice || (!hasValue && !valued)) return
    try {
      if (localStorage.getItem('poptown.passport.reminded')) return
    } catch {
      return
    }
    let cancelled = false
    exchange<{ hasRecovery: boolean }>({ action: 'passport' })
      .then((status) => {
        if (cancelled) return
        if (!status.hasRecovery) ask(true)
        else {
          ask(false)
          localStorage.setItem('poptown.passport.reminded', '1')
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [hasValue, valued, notice, visible])
  const close = () => {
    hide(false)
    rememberWelcome()
    dismiss(null)
    ask(false)
    try {
      localStorage.removeItem('poptown.passport.notice')
      if (backup || notice === 'recovered') localStorage.setItem('poptown.passport.reminded', '1')
    } catch {
      /* no persistence */
    }
  }
  const welcome = initial && first && !notice && !backup
  const switched = notice === 'switched'
  if (!visible || (!welcome && !notice && !backup)) return null
  if (welcome && invited)
    return (
      <aside className="arrival-card">
        <strong>{l('愿意参加体验测试吗？', 'Join the playtest?')}</strong>
        <p>
          {l(
            '自愿参加。从加入起，按本房间身份统计首次创作、分享、互动、读回执、开店的时间和编程经验，不收集内容。统计期 30 天，可从「我的」的镇民护照退出并删除记录。',
            'Optional. For 30 days we count your coding experience and when you first create, share, interact, read receipts and open a shop in this room. No content. Leave and erase this record in Me → Passport.',
          )}
        </p>
        {failed && (
          <p role="status">
            {l('连接失败。可重试，也可直接游玩。', 'Could not connect. Retry or play without joining.')}
          </p>
        )}
        <div>
          <button disabled={joining} onClick={() => invite(false)}>
            {l('直接游玩，不参加', 'Play without joining')}
          </button>
          {[false, true].map((coder) => (
            <button disabled={joining} key={String(coder)} onClick={() => void join(coder)}>
              {coder ? l('我会编程，参加', 'I code · join') : l('我不会编程，参加', 'I don’t code · join')}
            </button>
          ))}
        </div>
      </aside>
    )
  return (
    <aside className="arrival-card">
      <button type="button" className="arrival-close" aria-label={l('收起提示', 'Dismiss')} onClick={close}>
        ×
      </button>
      <strong>
        {welcome
          ? l('欢迎来泡泡镇', 'Welcome to PopTown')
          : switched
            ? l('已切换身份', 'Identity switched')
            : notice
              ? l('已找回你的身份', 'Identity restored')
              : l('想留住这段旅程吗？', 'Keep your work safe')}
      </strong>
      <p>
        {welcome
          ? l(
              '无需注册。点地面散步，点店铺进去玩。右上角「我的」能改昵称、换头像。',
              'No sign-up. Tap to walk or enter a shop. Open Me to change your name and avatar.',
            )
          : switched
            ? l(
                '打开「我的」查看资料。请回到原来的房间查看作品和来信。',
                'Open Me for your profile. Return to the same room to see your work and letters.',
              )
            : notice
              ? l(
                  '已找回原来的作品和私信。现在可以绑定常用邮箱。',
                  'Your identity is restored. Link your email for future sign-ins.',
                )
              : l(
                  '绑定常用邮箱，换手机也能找回作品和私信。',
                  'Link your email to access your work and messages on other devices.',
                )}
      </p>
      <div>
        {welcome ? (
          <>
            <button
              onClick={() => {
                close()
                onMake()
              }}
            >
              {l('去捏杯子', 'Make a cup')}
            </button>
            <button
              onClick={() => {
                close()
                onOpen('profile')
              }}
            >
              {l('取个昵称', 'Pick a name')}
            </button>
            <button
              onClick={() => {
                close()
                onOpen('login')
              }}
            >
              {l('已有身份？登录', 'Sign in')}
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                close()
                onOpen(switched ? 'profile' : 'passport')
              }}
            >
              {switched ? l('查看资料', 'View profile') : l('保存身份', 'Save identity')}
            </button>
            <button onClick={close}>{l('继续逛逛', 'Keep exploring')}</button>
          </>
        )}
      </div>
    </aside>
  )
}
