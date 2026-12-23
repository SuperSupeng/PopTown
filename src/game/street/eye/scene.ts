import type { TimeOfDay, TownActor } from '../../../../shared/street'
import { displayAnchor, zoneNames, type Zone } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'
import { getCupArt } from '../../keepsakes'
import { drawPet, resident, readySheet, cast, peerLabel } from '../../townArt'
import type { TownLife } from '../../townLife'
import { drawPlayer, picture, type Context } from '../streetActors'
import { seasonalColor, type Season } from '../climate'
import { liteDistrict } from '../streetDetail'
import { atmosphere } from '../streetWeather'
import type { StreetFrame } from '../streetFrame'
import { drawDisplays, type Display } from '../streetShowcase'
import { relativeMotion, residentScale, walkerHeight } from '../walkCycle'
import { bunting, detail, glow, grade, heldCup, stars, eyeLighting } from './details'
import { facade } from './facades'
import { gateArt } from './gate'
import { scenery, frames, type Frame, type Model } from './layout'
import { nearShops } from './nearShops'
import { billboard, project, unproject, wallSlices, scaleAt, relativeFacing, type Lens } from './projection'
import { landscape, surface } from './terrain'
import { cutout, frontmost, visibleTags, type NameTag, type Face, type Hit, type Texture } from './visibility'
import { shopWindows } from './window'

export type { Hit } from './visibility'
type Draw = { depth: number; paint: () => void } | (Face & { texture: Texture })

async function texture(name: string) {
  const img = picture('/assets/town/eye-' + name + '.webp')
  await img.decode()
  return img
}

export type Scene = Awaited<ReturnType<typeof loadScene>>
export async function loadScene(area: Zone) {
  const objects = scenery(area)
  const [sky, ground, bay, hills, garden, river, square] = await Promise.all([
    texture('sky'),
    texture('ground'),
    texture('bay'),
    texture('hills'),
    texture('garden'),
    area !== 'commons' ? texture('river') : undefined,
    area === 'bay' ? texture('square') : undefined,
  ])
  const lite = liteDistrict(area)
  const images = { bay, hills, garden, river, square }
  const foliage = new Map<Frame, Texture>()
  let gardenSeason: Season = 'spring'
  const textures = new Map<Frame, Texture>()
  const fronts = nearShops(area)
  const panes = shopWindows()
  let gate: ReturnType<typeof gateArt> | undefined
  const buildings = new Map<string, Model>()
  const sides = new Map<Model, ReturnType<typeof facade>>()
  for (const m of objects) {
    if (m.thickness && m.stop) {
      buildings.set(m.stop, m)
      sides.set(m, facade(m, images))
    }
  }
  const backdrop = landscape(area, ground, sky, objects)
  const faces: Face[] = []
  const lighting = eyeLighting()
  let last: Lens | undefined

  function region(kind: Frame, front = false) {
    const [sheet, x, y, width, height] = frames[kind]
    // Rasterize each plant once. A full tinted atlas is costly to sample
    // repeatedly on software-backed canvases, particularly on phones.
    if (gardenSeason !== 'spring' && (kind === 'oak' || kind === 'flowers' || kind === 'cherry')) {
      let leaf = foliage.get(kind)
      if (!leaf) {
        const c = surface(width, height)
        c.drawImage(garden, x, y, width, height, 0, 0, width, height)
        const pixels = c.getImageData(0, 0, width, height)
        seasonalColor(pixels.data, gardenSeason)
        c.canvas.width = width
        c.putImageData(pixels, 0, 0)
        leaf = cutout(c.canvas, 0, 0, width, height)
        foliage.set(kind, leaf)
      }
      return leaf
    }
    const upgrade = front ? fronts(kind) : undefined
    const packed = images[sheet]!
    const image = upgrade ?? packed
    let tex = textures.get(kind)
    if (tex?.image !== image) {
      tex = upgrade
        ? cutout(upgrade, 0, 0, upgrade.naturalWidth, upgrade.naturalHeight)
        : cutout(packed, x, y, width, height)
      textures.set(kind, tex)
    }
    return tex
  }

  function pick(p: Point): Hit | undefined {
    if (!last || p.x < 0 || p.y < 0 || p.x >= last.width || p.y >= last.height) return
    const face = frontmost(faces, p)
    if (face) return face.hit
    const ground = unproject(last, p)
    if (ground) return { ground }
  }
  function draw(
    c: Context,
    v: Lens,
    t: number,
    phase: TimeOfDay,
    life: TownLife,
    me: TownActor,
    target: Point | undefined,
    frame: StreetFrame,
  ) {
    last = v
    faces.length = 0
    c.save()
    c.resetTransform()
    c.imageSmoothingEnabled = true
    c.imageSmoothingQuality = 'low'
    const { climate } = frame
    const clear = !climate || climate.weather === 'clear'
    const season = climate?.season ?? 'spring'
    if (gardenSeason !== season) {
      gardenSeason = season
      foliage.clear()
    }
    backdrop(c, v, season)
    const light = lighting(phase, t)
    if (clear && light.night) {
      c.globalAlpha = light.night
      stars(c, v, t)
      c.globalAlpha = 1
    }
    const tags: NameTag[] = []
    const layers: Draw[] = []
    function queue(depth: number, paint: () => void) {
      layers.push({ depth, paint })
    }
    function sprite(
      p: Point,
      w: number,
      h: number,
      paint: (pt: NonNullable<ReturnType<typeof project>>) => void,
      hit?: Hit,
      z = 0,
      fade = 0,
      texture?: Texture,
      actor = false,
    ) {
      const person = actor || (hit && ('resident' in hit || 'peer' in hit))
      const limit = person ? Math.min((v.height * 0.55) / h, (v.width * 0.47) / w) : Infinity
      const pt = billboard(v, p, z, limit)
      if (!pt || pt.depth < fade || pt.x + (pt.scale * w) / 2 < 0 || pt.x - (pt.scale * w) / 2 > v.width)
        return
      if (pt.y < 0 || pt.y - h * pt.scale > v.height) return
      const alpha = fade ? Math.min(1, (pt.depth - fade) / 16) : 1
      queue(pt.depth, () => {
        c.save()
        c.translate(pt.x, pt.y)
        c.scale(pt.scale, pt.scale)
        if (fade) c.globalAlpha = alpha
        paint(pt)
        c.restore()
        if ((hit || texture || actor) && alpha > 0.32) {
          faces.push({
            depth: pt.depth,
            left: pt.x - pt.scale * w * 0.5,
            right: pt.x + pt.scale * w * 0.5,
            top: pt.y - h * pt.scale,
            bottom: pt.y,
            start: 0,
            end: 1,
            texture,
            hit,
          })
        }
      })
    }
    function wall(
      a: Point,
      b: Point,
      h: number,
      material: Frame | Texture | (() => Texture),
      hit?: Hit,
      z = 0,
      passable = false,
    ) {
      const slices = wallSlices(v, a, b, h + z, lite, passable)
      if (!slices.length) return
      // Decode high-detail art only when the facade actually enters view.
      const texture =
        typeof material === 'string'
          ? region(material, true)
          : typeof material === 'function'
            ? material()
            : material
      for (const { left, right, start, end, depth } of slices) {
        const scale = scaleAt(v, depth),
          bottom = v.horizon + scale * (v.eye - z)
        const top = bottom - h * scale
        if (top >= v.height || bottom <= 0) continue
        if (passable && texture.empty?.(start, end, -top / (bottom - top), (v.height - top) / (bottom - top)))
          continue
        layers.push({ texture, left, right, start, end, depth, top, bottom, hit })
      }
    }
    function building(m: Model) {
      const { l, r, h, back, side } = sides.get(m)!
      const x = m.x,
        y = m.y,
        rear = y - m.thickness!
      const hit = { stop: m.stop! }
      if (v.y > y) wall({ x: x - m.w / 2, y }, { x: x + m.w / 2, y }, m.h, m.kind as Frame, hit)
      if (v.y < rear) wall({ x: r, y: rear }, { x: l, y: rear }, h, back, hit)
      if (v.x < l) wall({ x: l, y: rear }, { x: l, y }, h, side, hit)
      if (v.x > r) wall({ x: r, y }, { x: r, y: rear }, h, side, hit)
    }
    for (const m of objects) {
      const kind = m.kind
      if (m.thickness) {
        building(m)
        continue
      }
      if (kind === 'arch') {
        const art = (gate ??= gateArt(m, region('arch')))
        const hit = { stop: m.stop! }
        const front = v.y + v.cos * v.setback >= m.y
        const x = ((front ? 1 : -1) * m.w) / 2
        const y = m.y + (front ? art.radius : -art.radius)
        wall({ x: m.x - x, y }, { x: m.x + x, y }, m.h, art.face, hit, 0, true)
        if (Math.abs(v.y + v.cos * v.setback - m.y) >= art.radius) bunting(c, v, t, m.x, y, queue)
        const eyeX = v.x - v.sin * v.setback
        for (const { l, r, z, h, texture } of art.posts) {
          if (eyeX >= l && eyeX <= r) continue
          const x = eyeX < l ? l : r
          const d = eyeX < l ? art.radius : -art.radius
          wall({ x, y: m.y - d }, { x, y: m.y + d }, h, texture, hit, z, true)
        }
        continue
      }
      const tex = kind in frames ? region(kind as Frame) : undefined
      const leaf = kind === 'flowers' || kind === 'oak' || kind === 'cherry'
      sprite(
        m,
        m.w,
        m.h,
        () => {
          if (tex) c.drawImage(tex.image, tex.x, tex.y, tex.width, tex.height, -m.w / 2, -m.h, m.w, m.h)
          if (kind === 'mill') {
            c.save()
            c.translate(-65, -50)
            c.rotate(t * 0.55)
            c.drawImage(river!, 22, 632, 588, 607, -52, -52, 104, 104)
            c.restore()
          }
          detail(c, m, t, kind === 'sign' ? zoneNames[m.stop!.slice(3) as Zone][life.lang] : (m.stop ?? ''))
        },
        m.stop ? { stop: m.stop } : undefined,
        kind === 'boat' ? Math.sin(t * 1.5 + m.x) * 2 : 0,
        leaf ? 15 : 7,
        tex,
      )
    }
    if (target)
      sprite(target, 36, 9, () => {
        c.beginPath()
        c.ellipse(0, 0, 17 + Math.sin(t * 5), 5, 0, 0, Math.PI * 2)
        c.strokeStyle = '#704537'
        c.lineWidth = 3
        c.stroke()
        c.strokeStyle = '#fff4ad'
        c.lineWidth = 1.6
        c.stroke()
      })
    for (const p of frame.residents) {
      const sheet = readySheet(p.sheet)
      if (sheet)
        sprite(
          p,
          35,
          walkerHeight(p.y) + 4,
          () => {
            c.translate(-p.x, -p.y)
            resident(
              c,
              sheet,
              { ...p, motion: relativeMotion(v, p, p.motion), heading8: undefined },
              t,
              relativeFacing(v, p, p.facing, p.motion),
            )
          },
          { resident: p },
          0,
          14,
        )
    }
    function pet(id: string, grid?: string[]) {
      const at = frame.pets.get(id)
      if (!at || !grid) return
      sprite(
        at,
        21,
        25,
        () => {
          c.scale(0.56, 0.56)
          drawPet(c, { x: 0, y: 0 }, grid, t, at.moving)
        },
        undefined,
        0,
        12,
      )
    }
    if (!life.scout && life.extras.pet) pet('self', life.extras.pet)
    for (const p of frame.peers) {
      if (p.pet) pet(p.id, p.pet)
      sprite(
        p,
        40,
        walkerHeight(p.y) + 8,
        (pt) => {
          const scale = 0.49 * residentScale(p.y)
          c.scale(scale, scale)
          const facing = relativeFacing(v, p, p.facing, p.motion)
          const cup = p.cup && getCupArt(p.cup)
          const person = p.actor ?? {
            ...me,
            avatar: p.avatar,
            equippedHandheld: undefined,
            equippedHat: undefined,
          }
          drawPlayer(
            c,
            { cast },
            {
              ...p,
              x: 0,
              y: 0,
              facing,
              idleTime: t,
              motion: relativeMotion(v, p, p.motion),
              heading8: undefined,
            },
            cup ? { ...person, equippedHandheld: undefined } : person,
          )
          if (cup)
            c.drawImage(cup, (facing === 'left' ? -26 : 26) - 24, -64 - (p.lift ?? p.step % 2) * 3, 48, 40)
          const size = scale * pt.scale
          tags.push({
            x: pt.x,
            y: pt.y - 123 * size,
            size: 15 * size,
            text: peerLabel(p),
            depth: pt.depth,
            alpha: c.globalAlpha,
          })
        },
        life.neighbors.some((n) => n.id === p.id) ? { peer: p.id } : undefined,
        0,
        17,
        undefined,
        true,
      )
    }
    function display(p: Display) {
      const point = displayAnchor(p.key, p.kind, 'eye')
      const m = buildings.get(p.key)
      if (m) {
        const { x, y } = point
        if (v.y <= y) return
        // A small cup fits on the higher shelf, clear of the table and door.
        const size = Math.min(p.mug ? 22 : 29, m.w * 0.21)
        const sill = (p.mug ? Math.min(51, m.h * 0.35) : Math.min(42, m.h * 0.28)) - size / 2
        wall({ x: x - size / 2, y }, { x: x + size / 2, y }, size, () => panes(p, t), { display: p }, sill)
        return
      }
      sprite(
        point,
        42,
        42,
        () => {
          c.translate(0, -20)
          c.scale(0.76, 0.76)
          drawDisplays(c, [{ ...p, x: 0, y: 0 }], t)
        },
        { display: p },
        0,
        14,
      )
    }
    frame.places.forEach(display)
    frame.displays.forEach(display)
    for (const p of life.surprises.bubbles)
      sprite(
        p,
        22,
        22,
        () => {
          c.beginPath()
          c.arc(0, -11, 10, 0, Math.PI * 2)
          c.fillStyle = p.ink + '85'
          c.fill()
          c.lineWidth = 0.8
          c.strokeStyle = '#fffcff'
          c.stroke()
          c.fillStyle = '#ffffff'
          c.fillRect(-5, -17, 4, 2)
        },
        { soap: p },
        36,
        14,
      )
    // Specks of reflected light on the water, petals by the trees and fireflies
    // in the grass are world points too, so they move past the lens as we walk.
    const specks = !clear ? 0 : season === 'winter' ? 67 : 130
    for (let i = 0; i < specks; i += lite ? 2 : 1) {
      const water = i < 67
      const x = water ? ((i * 139) % 1850) - 85 : ((i * 257) % 1640) + Math.sin(t + i) * 18
      const y = water ? 900 + ((i * 43) % 359) : (i * 197) % 886
      const z = water
        ? 0
        : phase === 'night'
          ? 37 + Math.sin(i + t * 2) * 14
          : 120 - ((t * 12 + i * 47) % 120)
      const pt = project(v, { x, y }, z)
      if (!pt || pt.depth < 32 || pt.x < 0 || pt.x > v.width) continue
      queue(pt.depth, () => {
        c.globalAlpha = 0.5 + 0.43 * Math.sin(i * 9 + t * 3)
        c.fillStyle = water
          ? '#e1fffb'
          : phase === 'night'
            ? '#fff994'
            : season === 'autumn'
              ? '#f69e36'
              : area === 'bay' && season === 'spring'
                ? '#ffc8ca'
                : '#fcf2bb'
        c.fillRect(pt.x, pt.y, pt.scale * (water ? 10 : 2.2), Math.max(1, pt.scale * 1.25))
        c.globalAlpha = 1
      })
    }
    layers.sort((a, b) => b.depth - a.depth)
    for (const layer of layers) {
      if ('paint' in layer) {
        layer.paint()
        continue
      }
      const { texture, start, end, left, right, top, bottom } = layer
      c.drawImage(
        texture.image,
        texture.x + texture.width * start,
        texture.y,
        Math.max(0.001, (end - start) * texture.width),
        texture.height,
        left,
        top,
        right - left,
        bottom - top,
      )
      faces.push(layer)
    }
    if (tags.length) {
      c.save()
      c.font = 'bold 15px system-ui'
      c.textAlign = 'center'
      c.lineWidth = 3
      c.strokeStyle = '#402d3b'
      c.fillStyle = '#fff1d5'
      for (const { x, y, size, text, alpha } of visibleTags(tags, faces)) {
        c.setTransform(size / 15, 0, 0, size / 15, x, y)
        c.globalAlpha = alpha
        c.strokeText(text, 0, 0, 165)
        c.fillText(text, 0, 0, 165)
      }
      c.restore()
    }
    if (!life.surprises.frogLeft) {
      const hand = heldCup(c, v, me, life.extras.cup, frame.player)
      if (hand) faces.push(hand)
    }
    grade(c, v, light)
    for (const m of objects) {
      const z =
        m.kind === 'lamp'
          ? m.h * 0.76
          : m.kind === 'lighthouse'
            ? m.h * 0.78
            : m.kind === 'fire'
              ? 28
              : m.thickness
                ? m.h * 0.32
                : 0
      if (m.thickness && v.y < m.y) continue
      if (!z || (!light.night && !light.sunset && m.kind !== 'fire')) continue
      const pt = m.thickness ? project(v, m, z) : billboard(v, m)
      if (!pt || pt.depth < 30 || pt.depth > 510) continue
      if (!m.thickness) pt.y -= z * pt.scale
      const radius = Math.min(v.height * 0.3, pt.scale * (m.thickness ? 52 : 32))
      if (pt.x < -radius || pt.x > v.width + radius) continue
      if (frontmost(faces, pt, pt.depth - 1)) continue
      c.save()
      c.globalCompositeOperation = 'screen'
      c.globalAlpha =
        Math.max(m.kind === 'fire' ? 0.51 : 0, 0.9 * light.night + 0.51 * light.sunset) *
        (1 + Math.sin(t * 4 + m.x) * 0.07)
      glow(c, pt.x, pt.y, radius)
      c.restore()
    }
    if (climate) atmosphere(c, climate, phase, t, lite, v.yaw, light.sunset)
    c.restore()
  }
  return { draw, pick }
}
