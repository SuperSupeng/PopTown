import { StreetCrowd } from './street/streetCrowd'
import { drawFrog } from './street/streetSurprises'
import { getCupArt } from './keepsakes'
import type { TimeOfDay } from '../../shared/street'
import { TOWN_SIZE } from '../packs/harbor-town'
import { distance, type Point } from '../packs/walk-map'
import { exits, paths, type Zone } from '../packs/districts'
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
  'M815 107h41v39h-41z M815 205h41v39h-41z M690 243h23v42h-23z M955 243h23v42h-23z ' +
    'M138 310h93v33h-93z M479 415h93v49h-93z M105 565h60v41h-60z M1231 328h37v24h-37z ' +
    'M1461 340h104v32h-104z M1177 547h43v52h-43z M1533 686h37v23h-37z ' +
    'M1395 545L1432 493H1498L1538 545Z M1510 538H1554V545H1510Z ' +
    'M1383 566h39v25h-39z M1534 567h42v23h-42z M1507 501a14 14 0 1 0 28 0a14 14 0 1 0 -28 0',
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
  const lights =
    area === 'commons'
      ? [
          [448, 284, 350, 172],
          [1220, 285, 340, 143],
          [466, 652, 350, 170],
          [1232, 663, 348, 164],
          [840, 463, 102],
        ]
      : area === 'valley'
        ? [
            [851, 331, 286, 160],
            [267, 469, 252, 95],
            [1344, 429, 230, 151],
            [868, 761, 160],
          ]
        : [
            [102, 309, 43],
            [190, 330, 80],
            [446, 443, 49],
            [527, 441, 68],
            [85, 591, 39],
            [142, 582, 52],
            [480, 563, 42],
            [835, 125, 61],
            [835, 291, 92],
            [756, 288, 45],
            [913, 288, 45],
            [637, 238, 35],
            [1033, 239, 37],
            [684, 411, 45],
            [982, 408, 47],
            [727, 743, 42],
            [935, 743, 42],
            [831, 718, 48],
            [1133, 365, 68],
            [1249, 348, 63],
            [1186, 566, 72],
            [1517, 353, 103],
            [1458, 551, 82],
            [1521, 501, 34],
            [1279, 87, 48],
            [1498, 83, 48],
            [1382, 42, 62],
            [208, 791, 87],
            [1552, 699, 82],
            [835, 370, 130, 42],
            [1230, 457, 108, 37],
            [192, 393, 94, 47],
            [1472, 635, 128, 46],
            [445, 502, 105, 40],
            [832, 819, 162, 39],
            [837, 476, 167, 104],
          ]
  for (const [x, y, r, h] of lights) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, h ? h / r : 1)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    const color = y === 476 ? '#44d9ff' : x === 1458 ? '#ff75cf' : '#ffac3c'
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

function resident(ctx: Context, sheet: HTMLImageElement, p: Resident, t: number) {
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

function ambient(ctx: Context, t: number, night: boolean, fishing: boolean, music: boolean) {
  // Sun glitter, bobber rings, streams under the clock tower.
  const water = [
    [766, 910, 1135, 54],
    [1052, 864, 247, 30],
    [99, 895, 170, 40],
    [667, 134, 69, 23],
    [996, 137, 60, 30],
    [1286, 214, 53, 10],
    [370, 193, 85, 12],
  ]
  for (let i = 0; i < 60; i++) {
    const [x, y, w, h] = water[i % water.length]
    const f = (t * 0.55 + i * 0.2411) % 1
    ctx.globalAlpha = Math.sin(f * Math.PI) ** 6 * 0.88
    glimmer(ctx, x + w * (((i * 0.3183) % 1) - 0.5) + f * 10, y + h * (((i * 0.464) % 1) - 0.5), 2 + (i % 4))
  }
  const f = (t * 0.6) % 1
  ctx.globalAlpha = fishing ? 1 - f : 0
  ctx.beginPath()
  ctx.ellipse(1228, 845, 8 + f * 22, 3 + f * 7, 0, 0, Math.PI * 2)
  ctx.strokeStyle = '#e8ffff'
  ctx.lineWidth = 1.6
  ctx.stroke()
  // Two tiers of water. Droplets fall straight down from the lip.
  for (let i = 0; i < 26; i++) {
    const f = (t * 1.9 + i * 0.271) % 1
    const x = 834 + (i % 2 ? 1 : -1) * ((i * 7) % 39)
    const y = 451 - (x - 834) ** 2 / 220 + f * f * 53
    ctx.globalAlpha = Math.sin(Math.PI * f) * 0.8
    ctx.fillStyle = i % 3 ? '#e4ffff' : '#54e6ff'
    ctx.fillRect(x, y, 2, 3 + 5 * f)
  }
  for (let i = 0; i < 20; i++) {
    const f = (t * 0.103 + i * 0.527) % 1
    const x = (i % 2 ? 217 : 250) + ((i * 41) % 139) - f * 98 + Math.sin(9 * f + i) * 17
    const y = (i % 2 ? 61 : 420) + f * (115 + (i % 8) * 12)
    ctx.globalAlpha = Math.min(1, 3 * Math.sin(f * Math.PI))
    ctx.fillStyle = '#ff91b4'
    ctx.fillRect(x, y, 4, 3)
    ctx.fillStyle = '#ffdeea'
    ctx.fillRect(x + 1, y - 1, 4, 2)
  }
  for (let i = 0; i < 12; i++) {
    const f = (t * 0.78 + i * 0.379) % 1
    ctx.globalAlpha = 1 - f
    ctx.fillStyle = i % 3 ? '#fff36d' : '#ff6d1f'
    ctx.fillRect(203 + Math.sin(i + f * 9) * 11, 797 - f * 47, 3, 4)
  }
  for (let i = 0; music && i < 3; i++) {
    const f = (t * 0.42 + i / 3) % 1
    const x = Math.round(1385 + Math.sin(f * 7 + i) * 19),
      y = Math.round(91 - f * 58)
    ctx.globalAlpha = Math.sin(f * Math.PI)
    ctx.fillStyle = '#fff5bc'
    ctx.fillRect(x, y, 6, 4)
    ctx.fillRect(x + 4, y - 8, 2, 10)
    ctx.fillRect(x + 6, y - 8, 4, 3)
  }
  if (night) {
    const f = Math.sin(t * 1.24)
    ctx.globalAlpha = 0.13
    ctx.fillStyle = '#ffef9d'
    ctx.beginPath()
    ctx.moveTo(1552, 698)
    ctx.lineTo(1552 + f * 240, 853)
    ctx.lineTo(1552 + f * 308 - 46, 899)
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

const arch = new Path2D(
  'M743 731 L742 697 L755 677 L766 702 L810 690 L832 678 L852 691 L900 702 L911 678 L924 719 L922 808 L896 808 L895 734 L868 752 L855 732 L832 745 L811 732 L794 753 L772 733 L772 810 L742 810 Z',
)
const cherry = new Path2D('M214 463 L241 417 L301 380 L370 406 L385 463 L319 492 L256 490 Z')
const tileRoof = new Path2D('M1091 545 L1143 450 L1188 486 L1267 489 L1285 543 Z')
const gumball = new Path2D('M443 569 Q432 522 479 515 Q523 514 514 572 Z')
const cameraRoof = new Path2D('M46 546L56 512H82V492H148V512H173L187 546V555H47Z')
const lantern = new Path2D('M675 489L678 432L672 425L673 409L683 393L693 409L690 425L683 432L687 489Z')

// Wait for the scene and player only. Resident sheets load on their first
// appearance and a broken optional sprite cannot block entry to town.
const sheets: Partial<Record<Resident['sheet'], HTMLImageElement>> = {}
function readySheet(key: Resident['sheet']) {
  const sheet = (sheets[key] ??= picture('/assets/town/' + key + '.webp'))
  return sheet.complete && sheet.naturalWidth ? sheet : undefined
}
const cast = picture('/assets/west/cast.webp')
export async function loadTownPainter(area: Zone = 'bay'): Promise<StreetPainter> {
  const crowd = new StreetCrowd(paths[area])
  const followers = new Map<string, Point>()
  let lastFrame = 0
  const scene = picture('/assets/town/' + (area === 'bay' ? 'empty-bay' : area) + '.webp')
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
    ctx.drawImage(layer, 0, 0, width + 1, height)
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
    life?.surprises.paint(ctx)
    if (area === 'bay')
      ambient(
        ctx,
        time,
        phase === 'night',
        people.some((p) => p.name === 'Kai' && seated(p)),
        people.some((p) => p.name === 'Leo' && seated(p)),
      )
    else
      for (let i = 0; i < 22; i++) {
        ctx.globalAlpha = 0.55 * Math.sin(i * 4 + time) ** 4
        glimmer(ctx, (i * 541 + time * 8) % width, 630 + ((i * 157) % 300) + Math.sin(i + time) * 12, 3)
      }
    ctx.globalAlpha = 1
    for (const point of Object.values(exits[area])) {
      const x = point.x,
        y = point.y - 9 + Math.round(3 * Math.sin(time * 3))
      ctx.fillStyle = '#42283b'
      ctx.fillRect(x - 11, y - 10, 22, 9)
      ctx.fillRect(x - 6, y - 1, 12, 6)
      ctx.fillStyle = '#ffdf8c'
      ctx.fillRect(x - 9, y - 8, 18, 5)
      ctx.fillRect(x - 4, y - 3, 8, 6)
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
    if (area === 'bay') {
      if ([player, ...people, ...peers].some((p) => p.y > 672 && p.y < 824 && p.x > 702 && p.x < 964))
        foreground(ctx, layer, arch, player.y < 793 ? 0.72 : 1)
      if (player.y < 483 && player.x > 169 && player.x < 417) foreground(ctx, layer, cherry, 0.68)
      if (player.y < 497 && player.x > 1060 && player.x < 1329) foreground(ctx, layer, tileRoof, 0.85)
      if (player.y < 574 && player.x > 413 && player.x < 556) foreground(ctx, layer, gumball, 0.84)
      if (player.y < 556 && player.x < 214) foreground(ctx, layer, cameraRoof, 0.78)
      if (player.y < 490 || people.some((p) => Math.abs(p.x - 681) < 28 && p.y < 489)) {
        foreground(ctx, layer, lantern, 0.93)
      }
    }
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
