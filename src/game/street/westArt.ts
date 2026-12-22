import type { TownActor, TimeOfDay } from '../../../shared/street'
import { WEST_SIZE, type Point } from '../../packs/west-street'
import { picture, actor, drawPlayer, foreground, glimmer, type Context, type Player } from './streetActors'
type Art = {
  scene: HTMLImageElement
  cast: HTMLImageElement
  lights?: { phase: TimeOfDay; layer: HTMLCanvasElement }
}
const { width, height } = WEST_SIZE

export async function loadWestArt(): Promise<Art> {
  const scene = picture('/assets/west/courtyard.webp')
  const cast = picture('/assets/west/cast.webp')
  await Promise.all([scene.decode(), cast.decode()])
  return { scene, cast }
}

const blossoms = new Path2D('M578 467 L598 408 L645 369 L664 341 L733 322 L758 297 L823 288 L858 313 L876 368 L901 372 L949 439 L899 500 L641 514 Z')
const kiosk = new Path2D('M206 626 L270 561 L274 519 L381 515 L388 560 L418 559 L446 616 L438 777 L215 779 Z')
const bridge = new Path2D('M1047 263 L1050 192 L1068 166 L1107 151 L1147 158 L1149 133 L1168 136 L1175 206 L1092 260 Z')

function stream(ctx: Context, time: number) {
  const pools = [[1470,886,350,94], [1135,912,245,38], [1142,241,81,26], [831,176,129,46], [1352,173,180,24]]
  for (let i = 0; i < 48; i++) {
    const [cx,cy,w,h] = pools[i % pools.length]
    const phase = (time * 0.55 + 0.387 * i) % 1
    const x = Math.round(cx + w * ((i * 0.6573) % 1 - 0.5) + phase * 16)
    const y = Math.round(cy + h * ((i * 0.415) % 1 - 0.5))
    ctx.globalAlpha = Math.sin(phase * Math.PI) ** 4
    glimmer(ctx, x, y, 3 + i % 5)
  }
  ctx.globalAlpha = 1
  // Iridescent bubbles under the fishing platform.
  for (let i = 0; i < 3; i++) {
    const f = (time * 0.18 + i * 0.26 + 0.14) % 1
    const x = 1468 - f * 48 + Math.sin(i + f * 7) * 15
    const y = 874 - f * 80
    const r = [8, 10, 16][i]
    const bubble = ctx.createLinearGradient(x, y-r, x, y+r)
    bubble.addColorStop(0, '#caffffa8')
    bubble.addColorStop(0.4, '#abecff44')
    bubble.addColorStop(0.8, '#ffb4e599')
    bubble.addColorStop(1, '#fffed8')
    ctx.globalAlpha = Math.min(1, Math.sin(f * Math.PI) * 2)
    ctx.fillStyle = bubble
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fffeeb'
    ctx.lineWidth = 1.8
    ctx.stroke()
    glimmer(ctx, x - r * 0.54, y - r * 0.56, r / 3)
  }
  ctx.globalAlpha = 1
}

function petals(ctx: Context, time: number) {
  for (let i = 0; i < 39; i++) {
    const f = (time * (0.078 + i % 5 * 0.008) + i * 0.618) % 1
    const x = (i % 4 ? 602 + i * 115 % 360 : i * 71 % width) - f * 200 + 32 * Math.sin(f*9 + i)
    const y = (i % 4 ? 366 : 55) + f * (309 + i * 41 % 185)
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.rotate(Math.round((f * 5 + i) * 4) / 4)
    ctx.globalAlpha = Math.min(0.94, Math.sin(f * Math.PI) * 3)
    ctx.fillStyle = '#ff78a0'
    ctx.fillRect(-4, -1, 7, 4)
    ctx.fillStyle = i % 3 === 0 ? '#fff4ed' : '#ffcee2'
    ctx.fillRect(-2, -2, 7, 3)
    ctx.restore()
  }
}

// Light the scenery separately so a character can stand in front of a
// glowing window. Cache only the current lighting pass at native resolution.
function background(art: Art, phase: TimeOfDay) {
  if (phase === 'day') return art.scene
  if (art.lights?.phase === phase) return art.lights.layer
  const layer = art.lights?.layer ?? document.createElement('canvas')
  layer.width = width
  layer.height = height
  const ctx = layer.getContext('2d')!
  const night = phase === 'night'
  ctx.drawImage(art.scene, 0, 0)
  ctx.globalCompositeOperation = 'multiply'
  const wash = ctx.createLinearGradient(0, 0, width / 2, height)
  wash.addColorStop(0, night ? '#484590' : '#ffda96')
  wash.addColorStop(1, night ? '#676bb4' : '#cf82a6')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = night ? '#29256245' : '#ee55201f'
  ctx.fillRect(0, 0, width, height)
  // Relight the windows, then add diffused light on the nearby paving.
  ctx.save()
  ctx.clip(new Path2D('M236 193h34v37h-34z M326 204h174v44H326z M380 115h32v18h-32z M1308 289h44v34h-44z M1170 470h44v43h-44z M1262 405h164v59h-164z M249 665h40v44h-40z M316 685h111v40H316z'))
  ctx.drawImage(art.scene, 0, 0)
  ctx.restore()
  ctx.globalCompositeOperation = 'screen'
  for (const [x,y,r,h] of [[202,211,56],[363,216,70],[445,214,71],[582,186,53],
    [1131,468,57],[1195,456,70],[1296,425,82],[1391,427,78],[274,693,55],[362,698,66],
    [305,307,180,60],[1251,601,193,67],[295,791,134,51]]) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(1, h ? h/r : 1)
    const glow = ctx.createRadialGradient(0,0,0,0,0,r)
    glow.addColorStop(0, h ? '#ffab536d' : night ? '#ffbe54cf' : '#ffb0497f')
    glow.addColorStop(0.45, '#ff70352d')
    glow.addColorStop(1, '#ff7c3200')
    ctx.fillStyle = glow
    ctx.fillRect(-r,-r,r*2,r*2)
    ctx.restore()
  }
  art.lights = { phase, layer }
  return layer
}

export function drawWest(ctx: Context, art: Art, me: TownActor, player: Player, time: number, phase: TimeOfDay, target?: Point) {
  const layer = background(art, phase)
  ctx.drawImage(layer, 0, 0)
  stream(ctx, time)
  if (target) {
    ctx.beginPath()
    ctx.ellipse(target.x, target.y, 23 + Math.sin(time * 5) * 3, 8, 0, 0, Math.PI * 2)
    ctx.strokeStyle = '#a95646'
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.strokeStyle = '#fff7ca'
    ctx.lineWidth = 3
    ctx.stroke()
  }
  const sip = [0,0,0,0,0,0,0,0,1,2,2,2,3,0,0]
  const listen = [0,0,0,2,2,1,1,0,0,3,3,0]
  // Koji makes room on the top landing when a visitor approaches the stairs.
  const aside = Math.max(0, Math.min(1, (138 - Math.hypot(player.x - 376, player.y - 323)) / 82))
  actor(ctx, art, 376 + aside * 55, 323 - aside * 2, 3, sip[Math.floor(time * 3) % sip.length], 0.426)
  actor(ctx, art, 1412, 606, 4, listen[Math.floor(time * 2) % listen.length], 0.49)
  drawPlayer(ctx, art, player, me)
  if (player.y < 455 && player.x > 525 && player.x < 1005) foreground(ctx, layer, blossoms, 0.56)
  if (player.y < 776 && player.x < 501 && player.y > 480) foreground(ctx, layer, kiosk, 0.95)
  if (player.y < 273 && player.x > 990) foreground(ctx, layer, bridge, 1)
  petals(ctx, time)
  if (phase === 'night') {
    ctx.fillStyle = '#1b275422'
    ctx.fillRect(0, 0, width, height)
  }
}
