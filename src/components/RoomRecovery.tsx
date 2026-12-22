import { useState } from 'react'
import './roomRecovery.css'

export function RoomRecovery() {
  const query = new URLSearchParams(location.search)
  const zh = query.get('lang') === 'zh' || (query.get('lang') !== 'en' && navigator.language.startsWith('zh'))
  const [value, setValue] = useState('')
  const valid = /^[a-zA-Z0-9_-]{1,48}$/.test(value)
  return (
    <main className="pt-crossroads">
      <section>
        <small>POP TOWN　/　{zh ? '海湾邮局' : 'BAY POST OFFICE'}</small>
        <h1>{zh ? '这张船票上的房间名有误' : 'Check the room on your ticket'}</h1>
        <p>
          {zh
            ? '还没有进入任何房间。请核对邀请链接，或填写 1 到 48 位字母、数字、短横线或下划线。'
            : 'No room was joined. Check your link or enter 1–48 letters, digits, hyphens or underscores.'}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!valid) return
            query.set('space', value)
            location.assign('/town?' + query.toString())
          }}
        >
          <label htmlFor="room-ticket">{zh ? '邀请上的房间名' : 'Room name'}</label>
          <input
            id="room-ticket"
            autoComplete="off"
            maxLength={48}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button type="submit" disabled={!valid}>
            {zh ? '进入这个房间' : 'Join this room'}
          </button>
        </form>
        <a href={'/town?lang=' + (zh ? 'zh' : 'en')}>
          {zh ? '另去公共小镇 →' : 'Go to the public town instead →'}
        </a>
      </section>
    </main>
  )
}
