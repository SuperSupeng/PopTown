import { seasonalMap } from './street/climate'
import { weather, air } from './street/streetWeather'
import { siteWindows, siteLights } from '../packs/siteLayout'
import type { StreetFrame } from './street/streetFrame'
import { townLayers } from './street/townLayers'
import { drawFrog } from './street/streetSurprises'
import { getCupArt } from './keepsakes'
import type { TimeOfDay } from '../../shared/street'
import { TOWN_SIZE } from '../packs/harbor-town'
import type { Point } from '../packs/walk-map'
import { exits, trailSign, zoneNames, type Zone } from '../packs/districts'
import { idleResident } from './street/residentIdle'
import { residentScale, walkerHeight, walkOctant } from './street/walkCycle'
import { residentFeet, walkingResident } from './street/residentWalk'
import { seated, type Resident, type Neighbor } from './townLife'
import { drawPlayer, glimmer, picture, type Context, type StreetPainter } from './street/streetActors'

const { width, height } = TOWN_SIZE

// Render the color grade once per lighting change. The window cutouts
// restore original details beneath the pools of warm lamplight.
function litTown(scene: CanvasImageSource, phase: TimeOfDay, area: Zone): CanvasImageSource {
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
  const boxes = siteWindows(area)
  if (boxes.length) {
    const windows = new Path2D()
    for (const box of boxes) windows.rect(...box)
    ctx.save()
    ctx.clip(windows)
    ctx.drawImage(scene, 0, 0)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'screen'
  for (const [x, y, r, h, color = '#ffac3c'] of siteLights(area)) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, h ? h / r : 1)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    light.addColorStop(0, color + (h || !night ? '80' : 'de'))
    light.addColorStop(0.5, color + '36')
    light.addColorStop(1, color + '00')
    ctx.fillStyle = light
    ctx.fillRect(-r, -r, r * 2, r * 2)
    ctx.restore()
  }
  return layer
}

export function resident(
  ctx: Context,
  sheet: HTMLImageElement,
  p: Resident,
  t: number,
  facing = p.facing,
  scale = residentScale(p.y),
) {
  const walking = p.route.length > 0 && !p.chatting
  const foot = residentFeet(p)
  const flip = walking ? walkOctant(p, facing) > 4 : p.flip
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(flip ? -scale : scale, scale)
  ctx.fillStyle = '#38193477'
  ctx.beginPath()
  ctx.ellipse(-2, -2, 17, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  if (walking) walkingResident(ctx, p, facing, sheet, readySheet('walk-north'), foot, scale)
  else if (p.indoor && facing === 'up' && readySheet('walk-north')) {
    const sx = (p.id % 5) * 216 + 108
    const sy = Math.floor(p.id / 5) * 212 + 204
    const bob = 0.5 * Math.sin(t * 2.45 + p.id)
    ctx.drawImage(
      readySheet('walk-north')!,
      sx - 98,
      sy - 202,
      196,
      207,
      -29.4,
      -60.6 - bob,
      58.8,
      62.1 + bob,
    )
  } else
    idleResident(ctx, sheet, p, t, foot, seated(p), cast.complete && cast.naturalWidth ? cast : undefined)
  ctx.restore()
}

export function peerLabel(p: StreetFrame['peers'][number]) {
  const agent = p.actor
  const line =
    agent?.bubbleText && (agent.bubbleUntil ?? 0) > Date.now() ? agent.bubbleText.slice(0, 26) : null
  const name = (agent ? '✦ ' : p.end > Date.now() ? '◷ ' : '') + p.name
  return (line ?? name) + (p.grouped ? ' +' + p.grouped : '')
}

type Occupied = { left: number; right: number; top: number; bottom: number }
function bubble(ctx: Context, p: Point, line: string, occupied: Occupied[], peer = false, priority = false) {
  ctx.save()
  ctx.font = 'bold 16px system-ui,sans-serif'
  const w = Math.ceil(ctx.measureText(line).width / 2) + 11
  const x = Math.max(w + 3, Math.min(width - w - 3, p.x)),
    y = Math.max(36, p.y - (peer ? 72 : 67) * residentScale(p.y))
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

// Wait for the scene and player only. Resident sheets load on their first
// appearance and a broken optional sprite cannot block entry to town.
type Sheet = Resident['sheet'] | 'walk-north'
const sheets: Partial<Record<Sheet, HTMLImageElement>> = {}
export function readySheet(key: Sheet) {
  const sheet = (sheets[key] ??= picture('/assets/town/' + key + '.webp'))
  return sheet.complete && sheet.naturalWidth ? sheet : undefined
}
export const cast = picture('/assets/west/cast.webp')
export async function loadTownPainter(area: Zone = 'bay', classic = false): Promise<StreetPainter> {
  const source = picture('/assets/town/' + area + '-walk.webp')
  await Promise.all([source, cast].map((img) => img.decode()))
  const { scene, occlude } = await townLayers(area, source, classic)
  const seasonal = seasonalMap(scene)
  let base = scene
  readySheet('walk-north')
  let lighting: TimeOfDay = 'day',
    layer: CanvasImageSource = scene
  let previous: CanvasImageSource | undefined,
    fadeStart = 0
  return (ctx, me, player, time, phase, target, life, frame) => {
    const next = seasonal(frame?.climate?.season)
    if (lighting !== phase || next !== base) {
      previous = time > 0 && frame?.sequence !== 1 ? layer : undefined
      fadeStart = time
      base = next
      layer = litTown(base, phase, area)
      lighting = phase
    }
    ctx.drawImage(layer, 0, 0, width, height)
    if (previous && time - fadeStart < 0.75 && time > 0) {
      ctx.globalAlpha = 1 - (time - fadeStart) / 0.75
      ctx.drawImage(previous, 0, 0)
      ctx.globalAlpha = 1
    } else previous = undefined
    const people = frame?.residents ?? []
    const peers = frame?.peers ?? []
    weather(ctx, area, time, phase, frame?.climate)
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
    const actors = [...people, ...peers, player].sort((a, b) => a.y - b.y)
    const coverUntil = occlude(ctx, layer, actors, player)
    for (const p of actors) {
      coverUntil(p.y)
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
        const pet = frame?.pets.get(peer?.id ?? 'self')
        if (extra?.pet && pet) {
          ctx.save()
          drawPet(ctx, pet, extra.pet, time, pet.moving)
          ctx.restore()
        }
        ctx.translate(p.x, p.y)
        const scale = 0.49 * residentScale(p.y)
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
            { ...p, x: 0, y: 0, idleTime: time },
            peer?.actor ?? (cup ? { ...person, equippedHandheld: undefined } : person),
          )
        if (cup)
          ctx.drawImage(cup, (p.facing === 'left' ? -26 : 26) - 24, -64 - (p.lift ?? p.step % 2) * 3, 48, 40)
      }
      ctx.restore()
    }
    coverUntil(Infinity)
    air(ctx, area, time, phase, frame?.climate)
    // Keep nameplates clear of faces and prioritize the local prompt.
    const occupied = actors.map((p) => ({
      left: p.x - 17,
      right: p.x + 17,
      top: p.y - walkerHeight(p.y),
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
      const count = p.grouped ? '+' + p.grouped : ''
      const shown = bubble(ctx, p, peerLabel(p), occupied, true)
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
export function drawPet(ctx: Context, at: Point, grid: string[], time: number, moving: boolean) {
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
