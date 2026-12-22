import { useEffect, useState } from 'react'

type Encoder = typeof import('../../../public/cup/qr.js')
const qrModule = '/cup/qr.js'

export default function RemoteQR({ url, label }: { url: string; label: string }) {
  const [encoder, set] = useState<Encoder | null>()
  useEffect(() => {
    void import(/* @vite-ignore */ qrModule).then((mod: Encoder) => set(mod), () => set(null))
  }, [])
  if (encoder === undefined) return <span role="status">…</span>
  const rows = encoder?.qrMatrix(url)
  if (!rows) return <a href={url}>{label} ↗</a>
  const path = rows.map((row, y) =>
    row.map((v, x) => v ? 'M' + x + ' ' + y + 'h1v1h-1z' : '').join(''),
  ).join('')
  return (
    <svg role="img" aria-label={label} viewBox="-4 -4 45 45" width="180" height="180" shapeRendering="crispEdges">
      <rect x="-4" y="-4" width="45" height="45" fill="white" />
      <path d={path} fill="#1e1829" />
    </svg>
  )
}
