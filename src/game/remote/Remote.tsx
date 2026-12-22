import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/street'
import { games, newCode, usePeer, type Control, type Game } from './remotePad'
import RemoteQR from './RemoteQR'
import { RemoteGames } from './RemoteGames'
import './remote.css'

export default function Remote({ lang, close }: { lang: Lang; close: () => void }) {
  const en = lang === 'en'
  const [code, reset] = useState(newCode)
  const [mode, select] = useState<Game>('flight')
  const [cells, setCells] = useState('')
  const [copy, copied] = useState<'ok' | 'manual'>()
  const controller = useRef<(value: Control | null) => void>(() => {})
  const { state, send, disconnect } = usePeer('host', code, (packet) => {
    if (document.hidden) return
    if (packet.type === 'input' && packet.mode === mode) controller.current(packet)
    if (packet.type === 'rest') controller.current(null)
    if (packet.type === 'beads' && mode === 'beads') setCells(packet.cells)
  })
  const paired = state === 'paired'
  useEffect(() => {
    controller.current(null)
    if (paired) send({ type: 'mode', mode })
  }, [paired, mode, send])
  useEffect(() => {
    const hide = () => {
      if (document.hidden) controller.current(null)
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])
  const url = location.origin + '/remote?lang=' + lang + '#' + code
  const localOnly = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const label = en ? 'Scan to pair your phone' : '手机扫码配对'
  function rotate() {
    copied(undefined)
    reset(newCode())
  }
  return (
    <section className="rp-host rp-flow">
      {state === 'waiting' ? (
        <div className="rp-pair">
          <RemoteQR url={url} label={label} />
          <div className="rp-flow">
            <strong className="rp-name">{label}</strong>
            <small>{en ? 'Private to this screen for 30 minutes. Keep this panel open. Share the link only with your own phone.' : '本屏专用，30 分钟有效。请保持此面板开启，配对链接只发给自己的手机。'}</small>
            <div className="rp-row">
              <button className="rp-action" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url)
                  copied('ok')
                } catch {
                  copied('manual')
                }
              }}>{copy === 'ok' ? en ? 'Copied' : '已复制' : en ? 'Copy link' : '复制链接'}</button>
              <button onClick={rotate}>{en ? 'New code' : '换码'}</button>
              <a href={url} target="_blank" rel="noreferrer">{en ? 'Test in a tab' : '新标签试用'} ↗</a>
            </div>
            {copy === 'manual' && <input aria-label={label} readOnly onFocus={(e) => e.target.select()} value={url} />}
            {localOnly && <small>{en ? 'Loopback address. Another device needs a reachable HTTPS site.' : '当前为本机地址。跨设备请用手机可访问的 HTTPS 站点。'}</small>}
          </div>
        </div>
      ) : (
        <div className="rp-row">
          <strong role="status">{paired ? en ? '● Phone linked' : '● 手柄已连接'
            : state === 'connecting' ? en ? 'Preparing code…' : '正在准备配对码…'
              : en ? 'Disconnected' : '已断开'}</strong>
          {paired ? <button onClick={disconnect}>{en ? 'Disconnect' : '断开手柄'}</button>
            : state !== 'connecting' && <button onClick={rotate}>{en ? 'Pair again' : '重新配对'}</button>}
        </div>
      )}
      <div className="rp-row">
        {(Object.keys(games) as Game[]).map((game) => (
          <button key={game} aria-pressed={game === mode} onClick={() => select(game)}>{games[game][Number(en)]}</button>
        ))}
      </div>
      <RemoteGames key={mode} {...{ controller, mode, en, close, cells, setCells, send }} />
    </section>
  )
}
