import { useRef, useState } from 'react'
import { care } from '../game/residentCare'
import { AccountError } from '../game/account'
import { space } from '../game/bayIdentity'

type Listing = { kind: string; id: string; label: string }
type Review = Listing & {
  item: string
  state: string
  affected: boolean
  revision: number
  reason: string
  note: string
  appeal?: string
  until: number
}
type Desk = {
  items: Listing[]
  mine: Review[]
  operator: boolean
  study: boolean
  queue?: Review[]
  totals?: Record<string, number>
}

export default function TownCare({ lang }: { lang: string }) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [desk, show] = useState<Desk>()
  const [note, write] = useState('')
  const [target, choose] = useState('')
  const [reason, category] = useState('spam')
  const [status, say] = useState('')
  const [busy, wait] = useState(false)
  const lock = useRef(false)
  const labels: Record<string, string> = {
    trail: t('作品', 'Work'),
    cup: t('杯子', 'Cup'),
    shop: t('小店', 'Shop'),
    spam: t('广告刷屏', 'Spam'),
    abuse: t('骚扰', 'Harassment'),
    privacy: t('隐私问题', 'Privacy'),
    other: t('其他', 'Other'),
    pending: t('待处理', 'Pending'),
    paused: t('暂停发布', 'Posting paused'),
    dismissed: t('已驳回', 'Dismissed'),
    appealed: t('申诉中', 'Appealed'),
    restored: t('已解除限制', 'Restored'),
    upheld: t('维持原处理', 'Upheld'),
  }
  async function run(msg?: Record<string, unknown>) {
    if (lock.current) return
    lock.current = true
    wait(true)
    say('')
    try {
      if (msg) await care(msg)
      show(await care<Desk>({ action: 'status' }))
      write('')
      choose('')
      if (msg) say(t('已处理，下方为最新状态。', 'Done. The latest status is shown below.'))
    } catch (err) {
      say(
        err instanceof AccountError
          ? t(err.message, 'Check your permissions or refresh and try again.')
          : t('无法连接，请稍后重试。', 'Connection lost. Try again.'),
      )
    } finally {
      lock.current = false
      wait(false)
    }
  }
  const metrics = desk?.totals
  const decide = (r: Review, result: string, label: string) => (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        if (window.confirm(label + ' · ' + r.id.slice(0, 8) + '?'))
          void run({ action: 'decide', id: r.id, revision: r.revision, result })
      }}
    >
      {label}
    </button>
  )
  return (
    <div className="pt-settings">
      <details>
        <summary>{t('隐私与小镇公约', 'Privacy and town rules')}</summary>
        <p>
          {t(
            '游客可以直接游玩。昵称、头像和发布的内容可被其他玩家看到。知道房间名的人都能加入。请尊重创作者，不要冒充、骚扰、刷屏或发布他人的隐私。',
            'Guests can play immediately. Your profile and public work are visible. Anyone with the room name may enter. Respect creators. No harassment, impersonation, spam or sharing private information.',
          )}
        </p>
        <p>
          {t(
            '邮箱用于身份验证。发信服务商会收到邮箱和验证码。小镇保存加密索引、遮盖后的邮箱及登录设备信息。验证码十分钟有效，设备登录最长三十天。',
            'The mail provider receives your email and code. The town stores a keyed index, masked address and device records. Codes last ten minutes and sessions up to thirty days.',
          )}
        </p>
        <p>
          {t(
            '运营方能读取服务器保存的资料和私信。账号资料在注销时清除，作品可自行撤下。房间记录、对方收到的消息和备份可能保留。共用电脑请退出登录。',
            'The operator can access stored records and private messages. Closing removes your account profile. You can withdraw work. Room history, delivered messages and backups may remain. Sign out on shared computers.',
          )}
        </p>
        <p>
          {t(
            '可以举报公开内容。经核实后可撤下作品并限制该身份在本房间发布七天。可在下方申诉。',
            'Report public content below. Reviews may lead to withdrawal and a seven-day posting restriction for this room identity. You can appeal here.',
          )}
        </p>
      </details>
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) void run()
        }}
      >
        <summary>
          {t('举报、申诉与体验测试', 'Reports, appeals and playtest')} · {space}
        </summary>
        <button type="button" disabled={busy} onClick={() => void run()}>
          {t('刷新', 'Refresh')}
        </button>
        {busy && <span role="status">{t('处理中…', 'Working…')}</span>}
        {status && <p role="status">{status}</p>}
        {desk && (
          <>
            <h4>{t('举报最近的公开内容', 'Report a recent public item')}</h4>
            {desk.items.length ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const item = desk.items.find((i) => i.id === target)
                  if (item) void run({ action: 'report', kind: item.kind, item: item.id, reason, note })
                }}
              >
                <select
                  className="hb-field"
                  aria-label={t('选择内容', 'Select item')}
                  required
                  value={target}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">{t('选择作品、杯子或小店', 'Select work, cup or shop')}</option>
                  {desk.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {labels[i.kind]} · {i.label} · {i.id.slice(0, 6)}
                    </option>
                  ))}
                </select>
                <select
                  className="hb-field"
                  aria-label={t('举报原因', 'Reason')}
                  value={reason}
                  onChange={(e) => category(e.target.value)}
                >
                  {['spam', 'abuse', 'privacy', 'other'].map((k) => (
                    <option key={k} value={k}>
                      {labels[k]}
                    </option>
                  ))}
                </select>
                <input
                  className="hb-field"
                  required
                  value={note}
                  onChange={(e) => write(e.target.value)}
                  maxLength={240}
                  placeholder={t('说明问题，请勿填写个人信息', 'Describe the issue. No personal details.')}
                />
                <button type="submit" disabled={busy}>
                  {t('提交举报', 'Report')}
                </button>
              </form>
            ) : (
              <small>{t('暂无其他人的公开内容。', 'No items available.')}</small>
            )}
            {desk.mine.map((r) => (
              <div className="pt-case" key={r.id}>
                <b>
                  {r.affected ? t('处理通知', 'Notice') : t('我的举报', 'My report')} · {r.id.slice(0, 8)}
                </b>
                <p>
                  {labels[r.kind]} · {labels[r.reason]} · {labels[r.state]}
                </p>
                {r.affected && r.state !== 'restored' && (
                  <small>
                    {t('限制截至 ', 'Restriction ends ')}
                    {new Date(r.until).toLocaleString()}
                  </small>
                )}
                {r.affected && r.state === 'paused' && Date.now() < r.until && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void run({
                        action: 'appeal',
                        id: r.id,
                        revision: r.revision,
                        note: new FormData(e.currentTarget).get('note'),
                      })
                    }}
                  >
                    <input
                      className="hb-field"
                      name="note"
                      maxLength={240}
                      placeholder={t('申诉说明', 'Appeal reason')}
                      required
                    />
                    <button type="submit" disabled={busy}>
                      {t('提交申诉', 'Appeal')}
                    </button>
                  </form>
                )}
              </div>
            ))}
            <h4>{t('自愿体验测试', 'Optional playtest')}</h4>
            <p>
              {t(
                '参与后，按房间统计首次创作、分享、互动、回执和开店。记录关联本房间身份，不记录内容，统计最近三十天。退出会清除这份记录。',
                'Opt in to count creation, sharing, interaction, receipt and shop milestones for this room identity over 30 days. No content is collected. Leaving deletes your record.',
              )}
            </p>
            {desk.study ? (
              <button type="button" disabled={busy} onClick={() => void run({ action: 'optOut' })}>
                {t('退出并删除统计', 'Leave and delete record')}
              </button>
            ) : (
              [false, true].map((coder) => (
                <button
                  key={String(coder)}
                  type="button"
                  disabled={busy}
                  onClick={() => void run({ action: 'participate', coder })}
                >
                  {coder
                    ? t('我会编程，参加', 'I code · join')
                    : t('我不会编程，参加', 'I don’t code · join')}
                </button>
              ))
            )}
            {desk.operator && metrics && (
              <>
                <h4>{t('本房间管理 · 近三十天', 'Room management · 30 days')}</h4>
                <dl>
                  {[
                    [t('一分钟内创作 / 参与', 'Created in 60s / joined'), 'quick', 'participants'],
                    [t('分享 / 创作者', 'Shared / creators'), 'shares', 'creators'],
                    [t('互动 / 参与', 'Interacted / joined'), 'interactions', 'participants'],
                    [t('稍后读回执 / 收到', 'Read later / received'), 'returns', 'recipients'],
                    [t('非程序员 / 店主', 'Non-coders / shop owners'), 'nonCoders', 'shops'],
                  ].map(([title, k, d]) => (
                    <div className="pt-device" key={k}>
                      <dt>{title}</dt>
                      <dd>
                        {metrics[k]} / {metrics[d]}
                      </dd>
                    </div>
                  ))}
                </dl>
                {desk.queue?.map((r) => (
                  <div className="pt-case" key={r.id}>
                    <b>
                      {labels[r.kind]} · {r.label || r.item.slice(0, 8)} · {labels[r.state]}
                    </b>
                    <p>
                      {labels[r.reason]} · {r.note}
                    </p>
                    {r.appeal && (
                      <p>
                        {t('申诉', 'Appeal')} · {r.appeal}
                      </p>
                    )}
                    {r.state === 'pending' ? (
                      <>
                        {decide(r, 'dismissed', t('驳回举报', 'Dismiss'))}
                        {decide(r, 'paused', t('撤下并限发七天', 'Withdraw and pause 7 days'))}
                      </>
                    ) : (
                      <>
                        {decide(r, 'restored', t('解除限制', 'Lift restriction'))}
                        {r.state === 'appealed' && decide(r, 'upheld', t('维持处理', 'Uphold'))}
                      </>
                    )}
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </details>
    </div>
  )
}
