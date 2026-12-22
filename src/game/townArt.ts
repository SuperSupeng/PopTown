import { weather, air } from './street/streetWeather'
import { StreetCrowd } from './street/streetCrowd'
import { drawFrog } from './street/streetSurprises'
import { getCupArt } from './keepsakes'
import type { TimeOfDay } from '../../shared/street'
import { TOWN_SIZE } from '../packs/harbor-town'
import { distance, type Point } from '../packs/walk-map'
import { exits, paths, trailSign, zoneNames, type Zone } from '../packs/districts'
import { residentScale, seated, type Resident, type Neighbor } from './townLife'
import {
  drawPlayer,
  foreground,
  glimmer,
  picture,
  type Context,
  type StreetPainter,
} from './street/streetActors'

const { width, height } = TOWN_SIZE

// Render the color grade once per lighting change. The window cutouts
// restore original details beneath the pools of warm lamplight.
const windows = new Path2D(
  'M834 125h34v35h-34z M711 248h33v34h-33z M966 248h27v33h-27z ' +
    'M161 301h65v26h-65z M472 330h73v23h-73z M107 550h45v26h-45z M1261 312h32v28h-32z ' +
    'M1441 302h26v41h-26z M1531 551h19v34h-19z M1544 671h57v24h-57z M1157 536h35v36h-35z',
)
function litTown(scene: HTMLImageElement, phase: TimeOfDay, area: Zone): CanvasImageSource {
  if (phase === 'day') return scene
  const layer = document.createElement('canvas')
  layer.width = width
  layer.height = height
  const ctx = layer.getContext('2d')!
  ctx.drawImage(scene, 0, 0)
  const night = phase === 'night'
  ctx.globalCompositeOperation = 'multiply'
  const wash = ctx.createLinearGradient(0, 0, width * 0.6, height)
  wash.addColorStop(0, night ? '#4d478e' : '#ffdf96')
  wash.addColorStop(1, night ? '#6363b6' : '#d08eaa')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = night ? '#20246342' : '#ff73251a'
  ctx.fillRect(0, 0, width, height)
  if (area === 'bay') {
    ctx.save()
    ctx.clip(windows)
    ctx.drawImage(scene, 0, 0)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'screen'
  // prettier-ignore
  const lights = area==='commons'
    ? [[394,222,240,147],[1313,242,194,115],[457,689,184,104],[1232,686,229,122],[606,676,61],[836,97,75]]
    :area==='valley'
      ? [[837,220,192,104],[854,503,68],[1445,323,144,90],[135,418,114],[808,783,122]]
      :[[192,307,116,86],[523,323,96],[122,557,70],[436,561,66],[851,139,66],[837,287,171,88],
        [1279,333,89],[1428,304,68],[1187,536,91],[1493,542,112],[838,495,74],[1581,684,110],
        [724,708,74],[931,708,74],[181,814,113],[1453,107,156,91],[660,428,66],[1368,258,55]]
  for (const [x, y, r, h] of lights) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, h ? h / r : 1)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    const color = y === 495 ? '#44d9ff' : x === 1493 ? '#ff75cf' : '#ffac3c'
    light.addColorStop(0, color + (h || !night ? '80' : 'de'))
    light.addColorStop(0.5, color + '36')
    light.addColorStop(1, color + '00')
    ctx.fillStyle = light
    ctx.fillRect(-r, -r, r * 2, r * 2)
    ctx.restore()
  }
  return layer
}

const feet = {
  trades: [273, 548, 826, 1100, 1373],
  shore: [259, 534, 808, 1083, 1367],
  garden: [271, 547, 821, 1100, 1372],
  stage: [257, 536, 811, 1079, 1354],
  residents: [244, 500, 757, 1014, 1267, 1521],
}

export function resident(ctx: Context, sheet: HTMLImageElement, p: Resident, t: number) {
  const classic = p.sheet === 'residents'
  // Column zero in the workshop sheets faces the viewer. Only the two
  // profile poses belong in the walk cycle. Keep the shadow planted.
  const walking = p.route.length > 0
  const gait = p.stride / (classic ? 10 : 14)
  const frame = !walking ? (seated(p) ? 3 : 0) : classic ? Math.floor(gait) % 4 : 1 + (Math.floor(gait) % 2)
  const foot = feet[p.sheet][p.row]
  const cx = (classic ? [163, 401, 630, 870] : [157, 426, 687, 948])[frame]
  const bob = walking
    ? 1.5 * Math.sin((gait * Math.PI) / (classic ? 2 : 1)) ** 2
    : 0.5 + 0.5 * Math.sin(t * 3 + p.id)
  const scale = residentScale(p.y)
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(p.flip ? -scale : scale, scale)
  ctx.fillStyle = '#38193477'
  ctx.beginPath()
  ctx.ellipse(-2, -2, 17, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  if (classic) ctx.drawImage(sheet, cx - 96, foot - 243, 192, 249, -24, -61 - bob, 48, 62)
  else ctx.drawImage(sheet, cx - 131, foot - 252, 262, 259, -33, -63 - bob, 66, 65)
  // Visitors carry the objects they are using at the counter.
  if (!p.route.length && !seated(p)) {
    const y = -20 - bob
    if (p.goal === 'coffee' || p.goal === 'tea') {
      ctx.fillStyle = '#733842'
      ctx.fillRect(5, y, 12, 11)
      ctx.fillStyle = '#fff2c9'
      ctx.fillRect(5, y - 2, 12, 4)
      ctx.fillRect(7, y + 2, 8, 7)
      ctx.globalAlpha *= 0.7
      ctx.fillRect(10 + Math.round(Math.sin(t * 3)), y - 7 - (Math.floor(t * 6) % 6), 2, 4)
    } else if (p.goal === 'library') {
      ctx.fillStyle = '#782c36'
      ctx.fillRect(0, y - 1, 20, 14)
      ctx.fillStyle = '#fff6cd'
      ctx.fillRect(1, y, 8, 10)
      ctx.fillRect(11, y, 8, 10)
    } else if (p.goal === 'vinyl') {
      ctx.fillStyle = '#3b253d'
      ctx.beginPath()
      ctx.arc(12, y + 4, 9, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = '#ff9273'
      ctx.fillRect(10, y + 2, 4, 4)
    } else if (['gacha', 'beads', 'photo', 'clay'].includes(p.goal)) {
      ctx.fillStyle = '#733842'
      ctx.fillRect(8, y + 4, 10, 7)
      ctx.fillStyle = '#ffc271'
      ctx.fillRect(10, y + 6, 6, 6)
      ctx.fillRect(6, y + 9, 14, 14)
      ctx.fillStyle = '#d55d55'
      ctx.fillRect(11, y + 13, 4, 4)
    }
  }
  ctx.restore()
}

type Occupied = { left: number; right: number; top: number; bottom: number }
function bubble(ctx: Context, p: Point, line: string, occupied: Occupied[], peer = false, priority = false) {
  ctx.save()
  ctx.font = 'bold 16px system-ui,sans-serif'
  const w = Math.ceil(ctx.measureText(line).width / 2) + 11
  const x = Math.max(w + 3, Math.min(width - w - 3, p.x)),
    y = Math.max(36, p.y - (peer ? 73 : 67 * residentScale(p.y)))
  const left = x - w - 4,
    right = x + w + 4,
    top = y - 34,
    bottom = y + 4
  if (
    !priority &&
    occupied.some((b) => left < b.right && right > b.left && top < b.bottom && bottom > b.top)
  ) {
    ctx.restore()
    return false
  }
  occupied.push({ left, right, top, bottom })
  ctx.fillStyle = '#412539'
  ctx.fillRect(x - w - 2, y - 31, w * 2 + 4, 32)
  ctx.fillRect(x - 5, y, 10, 5)
  ctx.fillStyle = peer ? '#acffdc' : '#fff3cf'
  ctx.fillRect(x - w, y - 29, w * 2, 28)
  ctx.fillRect(x - 3, y - 1, 6, 4)
  ctx.fillStyle = '#412539'
  ctx.textAlign = 'center'
  ctx.fillText(line, x, y - 9)
  ctx.restore()
  return true
}

// Foreground silhouettes are drawn again only when a walker passes behind.
const arch = new Path2D(
  'M716 674L741 652L766 656L824 652L898 658L939 664L941 725L921 724L920 809H884V715L866 695L833 710L775 695L762 709V809H735V722L708 719Z',
)
const cherry = new Path2D(
  'M121 466L159 422L217 395L269 389L322 400L375 421L423 469L397 503L356 517L315 513L282 538L261 573L232 584L255 524L209 509L180 512Z',
)
const oak = new Path2D(
  'M802 332L847 277L839 248L883 190L929 196L970 153L1027 174L1068 210L1113 279L1167 296L1193 354L1125 377L1070 364L1000 373L992 427L954 441L959 366L900 375L864 355Z',
)
const sign = new Path2D('M957 412L967 398L1057 405L1061 418L1053 500L956 492Z')
const lantern = new Path2D(
  'M633 536V395L618 379L635 374L639 363L650 374L672 380L669 424L659 433L649 396L647 535Z',
)

// Wait for the scene and player only. Resident sheets load on their first
// appearance and a broken optional sprite cannot block entry to town.
const sheets: Partial<Record<Resident['sheet'], HTMLImageElement>> = {}
export function readySheet(key: Resident['sheet']) {
  const sheet = (sheets[key] ??= picture('/assets/town/' + key + '.webp'))
  return sheet.complete && sheet.naturalWidth ? sheet : undefined
}
export const cast = picture('/assets/west/cast.webp')
export async function loadTownPainter(area: Zone = 'bay'): Promise<StreetPainter> {
  const crowd = new StreetCrowd(paths[area])
  const followers = new Map<string, Point>()
  let lastFrame = 0
  const scene = picture('/assets/town/' + area + '-walk.webp')
  await Promise.all([scene, cast].map((img) => img.decode()))
  let lighting: TimeOfDay = 'day',
    layer: CanvasImageSource = scene
  let previous: CanvasImageSource | undefined,
    fadeStart = 0
  return (ctx, me, player, time, phase, target, life) => {
    if (lighting !== phase) {
      previous = time > 0 ? layer : undefined
      fadeStart = time
      layer = litTown(scene, phase, area)
      lighting = phase
    }
    ctx.drawImage(layer, 0, 0, width, height)
    if (previous && time - fadeStart < 0.75 && time > 0) {
      ctx.globalAlpha = 1 - (time - fadeStart) / 0.75
      ctx.drawImage(previous, 0, 0)
      ctx.globalAlpha = 1
    } else previous = undefined
    const people = life?.residents.filter((p) => p.area === area) ?? []
    const peers = crowd.frame(
      [...(life?.neighbors ?? []), ...(life?.agents ?? []), ...(life?.scout ? [life.scout] : [])].filter(
        (p) => p.area === area,
      ),
      player,
      performance.now(),
    )
    weather(ctx, area, time, phase)
    life?.surprises.paint(ctx)
    for (const [key, point] of Object.entries(exits[area])) {
      const x = point.x,
        y = point.y
      const text = zoneNames[key as Zone][life?.lang ?? 'zh']
      const dir = y > 750 ? 1 : -1
      ctx.save()
      const { x: sx, y: sy } = trailSign(point)
      ctx.font = 'bold 15px system-ui,sans-serif'
      const w = ctx.measureText(text).width / 2 + 18
      ctx.textAlign = 'center'
      ctx.fillStyle = '#36251ee8'
      ctx.fillRect(sx - w, sy - 19, 2 * w, 28)
      ctx.fillStyle = '#ffdfa3'
      ctx.fillText(text, sx, sy)
      ctx.fillStyle = '#fff3b8'
      ctx.strokeStyle = '#513824'
      ctx.lineWidth = 2
      ctx.translate(x, y + dir * 3 * Math.sin(time * 3))
      ctx.scale(1, dir)
      ctx.beginPath()
      ctx.moveTo(-12, -6)
      ctx.lineTo(0, 4)
      ctx.lineTo(12, -6)
      ctx.lineTo(12, 1)
      ctx.lineTo(0, 12)
      ctx.lineTo(-12, 1)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    if (target) {
      ctx.beginPath()
      ctx.ellipse(target.x, target.y, 16 + Math.sin(time * 5) * 2, 6, 0, 0, Math.PI * 2)
      ctx.strokeStyle = '#8a483f'
      ctx.lineWidth = 5
      ctx.stroke()
      ctx.strokeStyle = '#fff6af'
      ctx.lineWidth = 2.5
      ctx.stroke()
    }
    const dt = Math.max(0, time - lastFrame)
    lastFrame = time
    const owners = new Set<string>()
    const actors = [...people, ...peers, player].sort((a, b) => a.y - b.y)
    for (const p of actors) {
      ctx.save()
      if (p !== player && p.y >= player.y) {
        const separation = Math.hypot((p.x - player.x) / 42, (p.y - player.y) / 60)
        if (separation < 1) ctx.globalAlpha = 0.35 + 0.65 * separation ** 2
      }
      if ('sheet' in p) {
        const sheet = readySheet(p.sheet)
        if (sheet) resident(ctx, sheet, p, time)
      } else {
        const peer = p === player ? undefined : (p as Neighbor)
        const extra = peer ?? life?.extras
        if (extra?.pet && (peer || !life?.scout)) {
          const id = peer?.id ?? 'self'
          owners.add(id)
          const side = p.facing === 'left' ? 1 : -1
          const target = { x: p.x + side * 38, y: p.y + 10 }
          const old = followers.get(id) ?? target
          const d = distance(target, old)
          const alpha = d > 165 || dt === 0 ? 1 : 1 - Math.exp(-dt * 6.3)
          old.x += (target.x - old.x) * alpha
          old.y += (target.y - old.y) * alpha
          followers.set(id, old)
          drawPet(ctx, old, extra.pet, time, d > 3)
        }
        ctx.translate(p.x, p.y)
        const scale = peer ? 0.49 : 0.55
        ctx.scale(scale, scale)
        const person =
          'avatar' in p
            ? {
                ...me,
                avatar: p.avatar as typeof me.avatar,
                equippedHandheld: undefined,
                equippedHat: undefined,
              }
            : me
        const cup = extra?.cup && getCupArt(extra.cup)
        if (!peer && life?.surprises.frogLeft) drawFrog(ctx, p, time)
        else
          drawPlayer(
            ctx,
            { cast },
            { ...p, x: 0, y: 0 },
            peer?.actor ?? (cup ? { ...person, equippedHandheld: undefined } : person),
          )
        if (cup)
          ctx.drawImage(cup, (p.facing === 'left' ? -26 : 26) - 24, -64 - (p.lift ?? p.step % 2) * 3, 48, 40)
      }
      ctx.restore()
    }
    const behind = (x: number, y: number, w: number, h: number, path: Path2D) => {
      const overlaps = (p: Point) => Math.abs(p.x - x) < w && p.y > y - h && p.y < y
      if (actors.some(overlaps)) foreground(ctx, layer, path, overlaps(player) ? 0.45 : 1)
    }
    if (area === 'bay') {
      behind(828, 806, 129, 168, arch)
      behind(270, 577, 154, 176, cherry)
      behind(1010, 498, 64, 97, sign)
      behind(643, 535, 28, 151, lantern)
    } else if (area === 'commons') behind(982, 437, 188, 264, oak)
    air(ctx, area, time, phase)
    for (const id of followers.keys()) if (!owners.has(id)) followers.delete(id)
    // Keep nameplates clear of faces and prioritize the local prompt.
    const occupied = actors.map((p) => ({
      left: p.x - 17,
      right: p.x + 17,
      top: p.y - (p === player ? 65 : 'sheet' in p ? 60 * residentScale(p.y) : 57),
      bottom: p.y,
    }))
    if (life?.surprises.notice) {
      const { caught, frogLeft } = life.surprises
      const zh = life.lang === 'zh'
      bubble(
        ctx,
        player,
        frogLeft
          ? zh
            ? '呱！变成青蛙 18 秒'
            : 'Ribbit! Frog for 18s'
          : (zh ? '彩泡泡 ' : 'Bubble ') + caught + '/3',
        occupied,
        true,
        true,
      )
    } else if (life?.focusing && !player.step && area === 'commons' && player.x < 710 && player.y < 410) {
      bubble(ctx, player, life.lang === 'zh' ? '专注中' : 'Focusing', occupied, true, true)
    }
    for (const p of people)
      if (p.talk > 0 && p.talk <= 2.5 && p.line && readySheet(p.sheet)) bubble(ctx, p, p.line, occupied)
    for (const p of peers) {
      const agent = p.actor
      const line =
        agent?.bubbleText && (agent.bubbleUntil ?? 0) > Date.now() ? agent.bubbleText.slice(0, 26) : null
      const name = (agent ? '✦ ' : p.end > Date.now() ? '◷ ' : '') + p.name
      const count = p.grouped ? '+' + p.grouped : ''
      const shown = bubble(ctx, p, (line ?? name) + (count ? ' ' + count : ''), occupied, true)
      // The count stays visible even when a full name would cover a face.
      if (!shown && count) {
        ctx.save()
        ctx.font = 'bold 14px system-ui,sans-serif'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#412539'
        ctx.fillRect(p.x - 17, p.y - 9, 34, 20)
        ctx.fillStyle = '#acffdc'
        ctx.fillText(count, p.x, p.y + 6)
        ctx.restore()
      }
    }
    if (phase === 'night') {
      ctx.fillStyle = '#1e244f21'
      ctx.fillRect(0, 0, width, height)
    }
  }
}

const petImages = new Map<string, HTMLCanvasElement>()
function drawPet(ctx: Context, at: Point, grid: string[], time: number, moving: boolean) {
  const x = Math.round(at.x),
    y = Math.round(at.y)
  const hop = Math.round(Math.abs(Math.sin(time * (moving ? 10 : 2.5))) * (moving ? 8 : 2))
  ctx.fillStyle = '#502b3466'
  ctx.beginPath()
  ctx.ellipse(x, y, 15 - hop * 0.38, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  const key = grid.join(',')
  let pet = petImages.get(key)
  if (!pet) {
    pet = document.createElement('canvas')
    pet.width = pet.height = 12
    const art = pet.getContext('2d')!
    grid.forEach((c, i) => {
      if (!c) return
      art.fillStyle = c
      art.fillRect(i % 12, Math.floor(i / 12), 1, 1)
    })
    if (petImages.size > 64) petImages.clear()
    petImages.set(key, pet)
  }
  ctx.fillStyle = '#653746'
  ctx.fillRect(x - 8, y - 7 - hop, 5, 7)
  ctx.fillRect(x + 3, y - 7 - hop, 5, 7)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(pet, x - 18, y - 37 - hop, 36, 36)
  if (!moving && time % 6 < 1) glimmer(ctx, x + 15, y - 26, 3)
}
