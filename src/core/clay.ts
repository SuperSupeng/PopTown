import type { ClaySticker, Lang } from '../../shared/street'

export const CLAY_POINTS = 24

export const CLAY_COLORS = [
  { hex: '#E38B62', nameEn: 'Warm Terracotta', nameZh: '暖陶土橘' },
  { hex: '#F6E8D5', nameEn: 'Cream Porcelain', nameZh: '奶油白瓷' },
  { hex: '#FFA6CB', nameEn: 'Sakura Clay', nameZh: '樱花粉泥' },
  { hex: '#8FD694', nameEn: 'Matcha Celadon', nameZh: '抹茶青瓷' },
  { hex: '#88D4F5', nameEn: 'Sky Glaze', nameZh: '晴空蓝釉' },
  { hex: '#FFE074', nameEn: 'Butter Clay', nameZh: '黄油奶黄' },
  { hex: '#C7A2F2', nameEn: 'Taro Lilac', nameZh: '香芋淡紫' },
] as const

export const CLAY_PRESETS: Record<string, { emoji: string; name: { en: string; zh: string }; radii: number[] }> = {
  blob: {
    emoji: '⚪',
    name: { en: 'Soft Ball', zh: '圆泥团' },
    radii: Array.from({ length: CLAY_POINTS }, () => 0.92),
  },
  cat: {
    emoji: '🐱',
    name: { en: 'Cat Ears', zh: '猫耳陶偶' },
    radii: Array.from({ length: CLAY_POINTS }, (_, i) => {
      // Top is around index 18 (angle = -PI/2); ears at 16 and 20
      if (i === 16 || i === 20) return 1.28
      if (i === 15 || i === 21) return 1.04
      if (i >= 4 && i <= 8) return 0.86
      return 0.94
    }),
  },
  vase: {
    emoji: '🏺',
    name: { en: 'Vase', zh: '胖肚花瓶' },
    radii: Array.from({ length: CLAY_POINTS }, (_, i) => {
      const a = (i / CLAY_POINTS) * Math.PI * 2
      const sinY = Math.sin(a)
      if (sinY < -0.65) return 0.68 // narrow neck
      if (sinY > 0.45) return 0.85 // flat-ish bottom
      return 1.12 // plump belly
    }),
  },
  ghost: {
    emoji: '👻',
    name: { en: 'Cozy Blob', zh: '波浪小怪' },
    radii: Array.from({ length: CLAY_POINTS }, (_, i) => {
      const a = (i / CLAY_POINTS) * Math.PI * 2
      if (Math.sin(a) > 0.35) return 0.9 + (i % 2 === 0 ? 0.16 : -0.1)
      return 0.95
    }),
  },
}

export function createDefaultClayRadii(): number[] {
  return [...CLAY_PRESETS.cat.radii]
}

function shadeHex(hex: string, factor: number): string {
  const s = hex.replace('#', '')
  const r = Math.max(0, Math.min(255, Math.round(Number.parseInt(s.slice(0, 2), 16) * factor)))
  const g = Math.max(0, Math.min(255, Math.round(Number.parseInt(s.slice(2, 4), 16) * factor)))
  const b = Math.max(0, Math.min(255, Math.round(Number.parseInt(s.slice(4, 6), 16) * factor)))
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * Draws a smooth, squishy 3D-shaded clay sculpture with optional glossy kiln glaze & stamped decorations.
 */
export function drawClayPiece(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number
    cy: number
    baseRadius: number
    radii: number[]
    colorHex: string
    glazeFired: boolean
    stickers: ClaySticker[]
    showWheel?: boolean
  },
) {
  const { cx, cy, baseRadius, radii, colorHex, glazeFired, stickers, showWheel } = opts

  // Pottery wheel / studio pedestal beneath clay
  if (showWheel) {
    ctx.fillStyle = 'rgba(37, 26, 19, 0.16)'
    ctx.beginPath()
    ctx.ellipse(cx, cy + baseRadius * 1.18, baseRadius * 1.15, baseRadius * 0.25, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#D9C5A3'
    ctx.strokeStyle = '#251A13'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(cx, cy + baseRadius * 1.06, baseRadius * 1.05, baseRadius * 0.22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // Contact shadow directly under clay lump
  ctx.fillStyle = 'rgba(37, 26, 19, 0.22)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + baseRadius * 0.98, baseRadius * 0.82, baseRadius * 0.17, 0, 0, Math.PI * 2)
  ctx.fill()

  const pts = radii.map((rad, i) => {
    const angle = (i / radii.length) * Math.PI * 2
    const clamped = Math.max(0.45, Math.min(1.42, rad))
    return {
      x: cx + Math.cos(angle) * baseRadius * clamped,
      y: cy + Math.sin(angle) * baseRadius * clamped,
    }
  })

  // Smooth closed quadratic Bezier curve through midpoints
  const traceOutline = () => {
    ctx.beginPath()
    const n = pts.length
    const firstMidX = (pts[n - 1].x + pts[0].x) / 2
    const firstMidY = (pts[n - 1].y + pts[0].y) / 2
    ctx.moveTo(firstMidX, firstMidY)
    for (let i = 0; i < n; i += 1) {
      const next = pts[(i + 1) % n]
      const midX = (pts[i].x + next.x) / 2
      const midY = (pts[i].y + next.y) / 2
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY)
    }
    ctx.closePath()
  }

  // Warm 3D studio radial clay gradient
  const grad = ctx.createRadialGradient(
    cx - baseRadius * 0.34,
    cy - baseRadius * 0.38,
    baseRadius * 0.12,
    cx,
    cy,
    baseRadius * 1.35,
  )
  grad.addColorStop(0, shadeHex(colorHex, glazeFired ? 1.24 : 1.14))
  grad.addColorStop(0.55, colorHex)
  grad.addColorStop(1, shadeHex(colorHex, 0.72))

  traceOutline()
  ctx.fillStyle = grad
  ctx.fill()

  // Crisp cozy ink outline
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = Math.max(2.5, baseRadius * 0.045)
  ctx.stroke()

  // Glossy ceramic kiln glaze reflections!
  ctx.save()
  traceOutline()
  ctx.clip()

  ctx.fillStyle = glazeFired ? 'rgba(255, 255, 255, 0.56)' : 'rgba(255, 255, 255, 0.18)'
  ctx.beginPath()
  ctx.ellipse(
    cx - baseRadius * 0.35,
    cy - baseRadius * 0.32,
    baseRadius * (glazeFired ? 0.18 : 0.24),
    baseRadius * (glazeFired ? 0.34 : 0.16),
    -0.45,
    0,
    Math.PI * 2,
  )
  ctx.fill()

  if (glazeFired) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
    ctx.beginPath()
    ctx.ellipse(
      cx - baseRadius * 0.44,
      cy - baseRadius * 0.46,
      baseRadius * 0.06,
      baseRadius * 0.11,
      -0.4,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }
  ctx.restore()

  // Draw stamped clay stickers (eyes, blush, smile, flower, star, crown)
  for (const st of stickers) {
    const sx = cx + st.x * baseRadius
    const sy = cy + st.y * baseRadius
    const unit = baseRadius * 0.14
    if (st.kind === 'eyes') {
      ctx.fillStyle = '#251A13'
      ctx.beginPath()
      ctx.arc(sx - unit * 1.1, sy, unit * 0.55, 0, Math.PI * 2)
      ctx.arc(sx + unit * 1.1, sy, unit * 0.55, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#FFFDF6'
      ctx.beginPath()
      ctx.arc(sx - unit * 1.25, sy - unit * 0.18, unit * 0.18, 0, Math.PI * 2)
      ctx.arc(sx + unit * 0.95, sy - unit * 0.18, unit * 0.18, 0, Math.PI * 2)
      ctx.fill()
    } else if (st.kind === 'blush') {
      ctx.fillStyle = 'rgba(255, 110, 155, 0.55)'
      ctx.beginPath()
      ctx.ellipse(sx - unit * 1.6, sy, unit * 0.7, unit * 0.4, 0, 0, Math.PI * 2)
      ctx.ellipse(sx + unit * 1.6, sy, unit * 0.7, unit * 0.4, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (st.kind === 'smile') {
      ctx.strokeStyle = '#251A13'
      ctx.lineWidth = Math.max(2, unit * 0.25)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(sx, sy - unit * 0.15, unit * 0.85, 0.2 * Math.PI, 0.8 * Math.PI)
      ctx.stroke()
    } else if (st.kind === 'flower') {
      ctx.fillStyle = '#FF78AE'
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2
        ctx.beginPath()
        ctx.arc(sx + Math.cos(a) * unit * 0.65, sy + Math.sin(a) * unit * 0.65, unit * 0.45, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#FFE66D'
      ctx.beginPath()
      ctx.arc(sx, sy, unit * 0.4, 0, Math.PI * 2)
      ctx.fill()
    } else if (st.kind === 'star') {
      ctx.fillStyle = '#DFFF2F'
      ctx.strokeStyle = '#251A13'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let p = 0; p < 10; p += 1) {
        const r = p % 2 === 0 ? unit * 1.05 : unit * 0.45
        const a = (p / 10) * Math.PI * 2 - Math.PI / 2
        if (p === 0) ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r)
        else ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    } else if (st.kind === 'crown') {
      ctx.fillStyle = '#FFB830'
      ctx.strokeStyle = '#251A13'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(sx - unit * 1.1, sy + unit * 0.5)
      ctx.lineTo(sx - unit * 1.1, sy - unit * 0.7)
      ctx.lineTo(sx - unit * 0.4, sy - unit * 0.1)
      ctx.lineTo(sx, sy - unit * 0.9)
      ctx.lineTo(sx + unit * 0.4, sy - unit * 0.1)
      ctx.lineTo(sx + unit * 1.1, sy - unit * 0.7)
      ctx.lineTo(sx + unit * 1.1, sy + unit * 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
}

/**
 * Renders a studio-lit ceramic photo card PNG (`540×620`) for saving & sharing!
 */
export function renderClayPhotoPng(opts: {
  title: string
  makers: string[]
  radii: number[]
  colorHex: string
  stickers: ClaySticker[]
  lang: Lang
}): string {
  const W = 540
  const H = 620
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#FFF6E6')
  bg.addColorStop(1, '#F0DEC2')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, W - 28, H - 28)

  drawClayPiece(ctx, {
    cx: W / 2,
    cy: 250,
    baseRadius: 132,
    radii: opts.radii,
    colorHex: opts.colorHex,
    glazeFired: true,
    stickers: opts.stickers,
    showWheel: true,
  })

  // Studio nameplate footer
  ctx.fillStyle = '#251A13'
  ctx.fillRect(32, H - 112, W - 64, 76)
  ctx.fillStyle = '#FFB830'
  ctx.fillRect(32, H - 112, W - 64, 5)

  ctx.fillStyle = '#FFFDF6'
  ctx.font = 'bold 23px "IBM Plex Sans", "Noto Sans SC", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(opts.title || (opts.lang === 'zh' ? '手工陶土小怪兽' : 'Handmade Clay Buddy'), 48, H - 72, 420)

  ctx.fillStyle = '#DFFF2F'
  ctx.font = 'bold 13px "Chakra Petch", "Noto Sans SC", monospace'
  const byText = opts.makers.join(' + ')
  ctx.fillText(`SCULPTED BY ${byText} · COZY CLAY STUDIO · POPTOWN`, 48, H - 48, 444)

  return canvas.toDataURL('image/png')
}
