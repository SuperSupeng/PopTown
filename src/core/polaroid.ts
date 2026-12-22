import { getPocketItem } from './pocket'
import type { AvatarId, Lang } from '../../shared/street'

export type PolaroidBackdrop = 'main_street' | 'sunset_harbor' | 'sakura_night'

export type PolaroidOptions = {
  residentName: string
  residentAvatar: AvatarId
  equippedHat?: string
  equippedHandheld?: string
  buddyName?: string
  buddyAvatar?: AvatarId
  buddyHat?: string
  backdrop: PolaroidBackdrop
  caption: string
  lang: Lang
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Develops a genuine retro pixel Polaroid PNG (`560×680`) in-browser!
 * Draws sky/backdrop, pixel shops, the player's avatar + live equipped hat & handheld item,
 * optional strolling friend, date stamp, and handwritten-style caption.
 */
export async function renderPolaroidPng(opts: PolaroidOptions): Promise<string> {
  const W = 560
  const H = 680
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  // Vintage off-white Polaroid paper
  ctx.fillStyle = '#FFFBF2'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, W - 6, H - 6)

  // Photo frame bounds
  const fx = 34
  const fy = 34
  const fw = W - 68
  const fh = 472

  // Sky gradient by backdrop
  const grad = ctx.createLinearGradient(0, fy, 0, fy + fh)
  if (opts.backdrop === 'sunset_harbor') {
    grad.addColorStop(0, '#4A3D8F')
    grad.addColorStop(0.45, '#E9798F')
    grad.addColorStop(0.75, '#FFD07B')
    grad.addColorStop(1, '#369EC7')
  } else if (opts.backdrop === 'sakura_night') {
    grad.addColorStop(0, '#1B1B3A')
    grad.addColorStop(0.55, '#3E2D6B')
    grad.addColorStop(1, '#2D3A4F')
  } else {
    grad.addColorStop(0, '#8CE0FF')
    grad.addColorStop(0.62, '#FFF2CC')
    grad.addColorStop(1, '#E8C59B')
  }
  ctx.fillStyle = grad
  ctx.fillRect(fx, fy, fw, fh)

  // Pixel clouds / stars
  if (opts.backdrop === 'sakura_night') {
    ctx.fillStyle = '#FFF8CC'
    for (const [sx, sy] of [
      [78, 76],
      [148, 102],
      [230, 68],
      [340, 88],
      [428, 72],
      [476, 128],
    ]) {
      ctx.fillRect(sx, sy, 6, 6)
    }
  } else {
    ctx.fillStyle = 'rgba(255, 253, 245, 0.85)'
    ctx.fillRect(72, 74, 68, 18)
    ctx.fillRect(88, 62, 36, 14)
    ctx.fillRect(360, 86, 84, 18)
    ctx.fillRect(382, 74, 42, 14)
  }

  // Street floor or harbor pier
  if (opts.backdrop === 'sunset_harbor') {
    // Sparkling sun on water
    ctx.fillStyle = '#FFF4B8'
    ctx.fillRect(244, 248, 72, 72)
    // Wooden pier deck
    ctx.fillStyle = '#C98A55'
    ctx.fillRect(fx, fy + 340, fw, fh - 340)
    ctx.fillStyle = '#8F5930'
    for (let x = fx; x < fx + fw; x += 28) {
      ctx.fillRect(x, fy + 340, 3, fh - 340)
    }
  } else {
    // Warm sunlit plaza pavers
    ctx.fillStyle = opts.backdrop === 'sakura_night' ? '#49425C' : '#E7D1AE'
    ctx.fillRect(fx, fy + 336, fw, fh - 336)
    ctx.fillStyle = opts.backdrop === 'sakura_night' ? '#363046' : '#CBB28B'
    for (let y = fy + 344; y < fy + fh; y += 28) {
      ctx.fillRect(fx, y, fw, 3)
    }
  }

  // Pixel storefront / landmark background props!
  const [shopL, shopR, gate, sakura] = await Promise.all([
    loadImg('/assets/poptown/shop_coffee.png'),
    loadImg('/assets/poptown/shop_gacha.png'),
    loadImg('/assets/poptown/prop_welcome_gate.png'),
    loadImg('/assets/poptown/tree_sakura.png'),
  ])

  if (opts.backdrop === 'main_street') {
    if (shopL) ctx.drawImage(shopL, fx + 12, fy + 150, 210, 189)
    if (shopR) ctx.drawImage(shopR, fx + fw - 222, fy + 150, 210, 189)
  } else if (opts.backdrop === 'sunset_harbor') {
    if (gate) ctx.drawImage(gate, fx + 110, fy + 148, 272, 196)
  } else {
    if (sakura) {
      ctx.drawImage(sakura, fx + 16, fy + 146, 160, 196)
      ctx.drawImage(sakura, fx + fw - 176, fy + 146, 160, 196)
    }
    if (gate) ctx.drawImage(gate, fx + 114, fy + 164, 264, 188)
  }

  // Helper to draw a crisp 4x scaled front-facing avatar + equipped hat + handheld item!
  const drawCharacter = async (
    avatar: AvatarId,
    cx: number,
    baseY: number,
    hatId?: string,
    handheldId?: string,
  ) => {
    const sheet = await loadImg(`/assets/poptown/avatar_${avatar}.png`)
    const scale = 4
    const drawW = 32 * scale
    const drawH = 48 * scale
    const x0 = Math.round(cx - drawW / 2)
    const y0 = Math.round(baseY - drawH)
    if (sheet) {
      // Frame (0,0) = front-facing idle (32x48)
      ctx.drawImage(sheet, 0, 0, 32, 48, x0, y0, drawW, drawH)
    }
    const hat = getPocketItem(hatId)
    if (hat?.spriteKey) {
      const hatImg = await loadImg(`/assets/poptown/${hat.spriteKey}.png`)
      if (hatImg) {
        const offsetY = hat.id === 'pixel_shades' ? 20 : hat.id === 'tv_helmet' ? -4 : -24
        ctx.drawImage(hatImg, Math.round(cx - 56), y0 + offsetY, 112, 112)
      }
    }
    const item = getPocketItem(handheldId)
    if (item?.spriteKey) {
      const itemImg = await loadImg(`/assets/poptown/${item.spriteKey}.png`)
      if (itemImg) {
        ctx.drawImage(itemImg, Math.round(cx + 22), y0 + 74, 84, 84)
      }
    }
  }

  if (opts.buddyAvatar && opts.buddyName) {
    await drawCharacter(opts.residentAvatar, W / 2 - 84, fy + 448, opts.equippedHat, opts.equippedHandheld)
    await drawCharacter(opts.buddyAvatar, W / 2 + 86, fy + 448, opts.buddyHat)
  } else {
    await drawCharacter(opts.residentAvatar, W / 2, fy + 452, opts.equippedHat, opts.equippedHandheld)
  }

  // Falling sakura petals overlay for cozy texture
  ctx.fillStyle = '#FFA8CF'
  for (const [px, py] of [
    [92, 146],
    [188, 120],
    [320, 138],
    [454, 174],
    [134, 286],
    [418, 294],
  ]) {
    ctx.fillRect(px, py, 8, 5)
  }

  // Retro orange film date stamp bottom-right inside photo
  const now = new Date()
  const stamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
  ctx.fillStyle = 'rgba(28, 19, 14, 0.55)'
  ctx.fillRect(fx + fw - 134, fy + fh - 38, 122, 26)
  ctx.fillStyle = '#FFB84D'
  ctx.font = 'bold 16px "Chakra Petch", monospace'
  ctx.textAlign = 'right'
  ctx.fillText(stamp, fx + fw - 20, fy + fh - 20)

  // Inner photo crisp frame
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 4
  ctx.strokeRect(fx, fy, fw, fh)

  // Polaroid bottom caption area
  ctx.textAlign = 'left'
  ctx.fillStyle = '#251A13'
  ctx.font = 'bold 21px "IBM Plex Sans", "Noto Sans SC", sans-serif'
  const captionText =
    opts.caption.trim() ||
    (opts.lang === 'zh'
      ? `${opts.residentName} 在 PopTown 主街打卡 ✨`
      : `${opts.residentName} at PopTown Main Street ✨`)
  ctx.fillText(captionText.slice(0, 38), 38, 562, W - 128)

  ctx.fillStyle = '#7A6252'
  ctx.font = '600 15px "Chakra Petch", "Noto Sans SC", monospace'
  const sub = opts.buddyName
    ? `${opts.residentName} & ${opts.buddyName} · SNAPBOX POLAROID · POPTOWN`
    : `${opts.residentName} · SNAPBOX POLAROID · POPTOWN`
  ctx.fillText(sub, 38, 600)

  // PopTown 4-color pixel mosaic stamp bottom-right
  const mx = W - 78
  const my = H - 72
  ctx.fillStyle = '#DFFF2F'
  ctx.fillRect(mx, my, 16, 16)
  ctx.fillStyle = '#FF78AE'
  ctx.fillRect(mx + 18, my, 16, 16)
  ctx.fillStyle = '#00B3FA'
  ctx.fillRect(mx, my + 18, 16, 16)
  ctx.fillStyle = '#FFB830'
  ctx.fillRect(mx + 18, my + 18, 16, 16)
  ctx.strokeStyle = '#251A13'
  ctx.lineWidth = 2
  ctx.strokeRect(mx - 2, my - 2, 38, 38)

  return canvas.toDataURL('image/png')
}
