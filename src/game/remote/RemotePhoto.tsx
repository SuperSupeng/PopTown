import { useRef, useState } from 'react'
import { decodeGrid, pixelate, samplePhoto } from './remotePixels'

export function PixelPreview({ grid }: { grid: string[] }) {
  return (
    <svg className="rp-pixels" role="img" aria-label="12 × 12" viewBox="0 0 12 12" shapeRendering="crispEdges">
      {grid.map((hex, i) => hex && <rect key={i} x={i % 12} y={Math.floor(i / 12)} width="1" height="1" fill={hex} />)}
    </svg>
  )
}

export default function RemotePhoto({ en, submit }: { en: boolean; submit: (cells: string) => boolean }) {
  const [pixels, sample] = useState<Uint8ClampedArray>()
  const [threshold, adjust] = useState(54)
  const [notice, tell] = useState('')
  const revision = useRef(0)
  const cells = pixels && pixelate(pixels, threshold)
  const grid = cells && decodeGrid(cells)
  async function pick(file: File) {
    const id = ++revision.current
    sample(undefined)
    tell(en ? 'Reading locally…' : '正在本机处理…')
    try {
      const value = await samplePhoto(file)
      if (revision.current !== id) return
      sample(value)
      tell('')
    } catch {
      if (revision.current === id)
        tell(en ? 'Try a JPG or PNG up to 16 MB.' : '无法读取，请试试 16 MB 以内的 JPG 或 PNG。')
    }
  }
  return (
    <div className="rp-flow">
      <strong>{en ? 'Center your drawing on plain paper' : '在素色背景上，把手作放在正中央'}</strong>
      <small>{en ? 'Only the middle square is sampled on this device. Your photo stays here.' : '仅在本机取正中方形区域。原图和照片信息不会上传。'}</small>
      <input type="file" aria-label={en ? 'Take or select a photo' : '拍照或选择照片'}
        accept="image/png,image/jpeg,image/heic,image/heif,image/avif,image/webp"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) void pick(file)
        }} />
      {pixels && <>
        {grid ? <PixelPreview grid={grid} /> : <small>{en ? 'Reduce cutout to recover the image.' : '把抠图强度调低试试。'}</small>}
        <label>{en ? 'Background removal' : '抠图强度'} · {threshold}
          <input type="range" min="0" max="140" value={threshold} onChange={(e) => {
            adjust(Number(e.target.value))
            tell('')
          }} />
        </label>
        <button className="rp-action" disabled={!grid} onClick={() => {
          const ok = !!cells && submit(cells)
          tell(ok ? en ? 'Preview sent to your screen.' : '已发送到大屏预览。' : en ? 'Try again.' : '请重试。')
        }}>{en ? 'Send only the 12 × 12 pattern' : '只发送 12 × 12 像素图案'}</button>
      </>}
      <small role="status">{notice}</small>
    </div>
  )
}
