import type { TimeOfDay, TownActor } from '../../../../shared/street'
import { allStops, paths, zoneNames, type Zone } from '../../../packs/districts'
import type { Point } from '../../../packs/walk-map'
import { resident, readySheet, cast } from '../../townArt'
import type { TownLife, Resident } from '../../townLife'
import { drawPlayer, picture, type Context } from '../streetActors'
import { StreetCrowd } from '../streetCrowd'
import { drawDisplays } from '../streetShowcase'
import { bunting, detail, glow, grade } from './details'
import { scenery, frames, type Frame, type Model } from './layout'
import { project, unproject, wallSlices, heading, direction, type Lens } from './projection'
import { landscape } from './terrain'

type Hit =
  | { peer: string }
  | { stop: string }
  | { resident: Resident }
  | { display: Point }
  | { soap: Point }
  | { ground: Point }
type Action = { left: number; right: number; top: number; bottom: number; hit: Hit }
type Draw = { depth: number; paint: () => void }
async function texture(name: string) {
  const img = picture('/assets/town/eye-' + name + '.webp')
  await img.decode()
  return img
}
export type Scene = Awaited<ReturnType<typeof loadScene>>
export async function loadScene(area: Zone) {
  const [sky, ground, bay, hills, garden, river] = await Promise.all(
    ['sky', 'ground', 'bay', 'hills', 'garden', 'river'].map(texture),
  )
  const images = { bay, hills, garden, river }
  const objects = scenery(area)
  const backdrop = landscape(area, ground, sky, objects)
  const crowd = new StreetCrowd(paths[area])
  const actions: Action[] = []
  let last: Lens | undefined
  function pick(p: Point): Hit | undefined {
    for (let i = actions.length - 1; i >= 0; i--) {
      const a = actions[i]
      if (p.x >= a.left && p.x <= a.right && p.y >= a.top && p.y <= a.bottom) return a.hit
    }
    const ground = last && unproject(last, p)
    if (ground) return { ground }
  }
  function draw(
    c: Context,
    v: Lens,
    t: number,
    phase: TimeOfDay,
    life: TownLife,
    me: TownActor,
    target?: Point,
  ) {
    last = v
    actions.length = 0
    c.save()
    c.resetTransform()
    c.imageSmoothingEnabled = true
    backdrop(c, v)
    const layers: Draw[] = []
    function queue(depth: number, paint: () => void) {
      layers.push({ depth, paint })
    }
    function sprite(p: Point, w: number, h: number, paint: () => void, hit?: Hit, z = 0, fade = 0) {
      const pt = project(v, p, z)
      if (!pt || pt.depth < fade || pt.x + (pt.scale * w) / 2 < 0 || pt.x - (pt.scale * w) / 2 > v.width)
        return
      if (fade >= 14 && pt.scale * h > v.height * 0.84 && hit && ('resident' in hit || 'peer' in hit)) {
        pt.scale = (v.height * 0.84) / h
        pt.y = v.horizon + pt.scale * (v.eye - z)
      }
      queue(pt.depth, () => {
        c.save()
        c.translate(pt.x, pt.y)
        c.scale(pt.scale, pt.scale)
        if (fade) c.globalAlpha = Math.min(1, (pt.depth - fade) / 16)
        paint()
        c.restore()
        if (hit)
          actions.push({
            left: pt.x - pt.scale * w * 0.5,
            right: pt.x + pt.scale * w * 0.5,
            top: pt.y - h * pt.scale,
            bottom: pt.y,
            hit,
          })
      })
    }
    function wall(m: Model, kind: Frame, a: Point, b: Point, h: number) {
      const [sheet, x, y, w, height] = frames[kind]
      const slices = wallSlices(v, a, b)
      for (const { left, right, start, end, depth } of slices) {
        const scale = v.f / depth,
          floor = v.horizon + scale * v.eye
        queue(depth, () => {
          if (kind !== 'arch' && kind !== 'stage') {
            // Join the timbers behind transparent eaves at the corners.
            const post = end < 0.06 || start > 0.94
            c.fillStyle = post ? '#644128' : '#8d6342'
            c.fillRect(left, floor - scale * h * 0.6, right - left + 0.6, scale * h * 0.58)
            c.fillStyle = '#493128'
            c.fillRect(left, floor - scale * h * 0.62, right - left + 0.6, scale * h * 0.045)
          }
          c.drawImage(
            images[sheet],
            x + w * start,
            y,
            Math.max(0.001, (end - start) * w),
            height,
            left,
            floor - scale * h,
            right - left + 0.55,
            h * scale,
          )
          if (m.stop && (kind !== 'arch' || start < 0.23 || start > 0.77))
            actions.push({ left, right, top: floor - h * scale * 0.85, bottom: floor, hit: { stop: m.stop } })
        })
      }
    }
    function building(m: Model) {
      const x = m.x,
        y = m.y,
        d = m.thickness!,
        a = x - m.w / 2,
        b = x + m.w / 2
      if (v.y > y) wall(m, m.kind as Frame, { x: a, y }, { x: b, y }, m.h)
      if (v.y < y - d) wall(m, 'rear', { x: b, y: y - d }, { x: a, y: y - d }, m.h * 0.83)
      if (v.x < a) wall(m, 'rear', { x: a, y: y - d }, { x: a, y }, m.h * 0.79)
      if (v.x > b) wall(m, 'rear', { x: b, y }, { x: b, y: y - d }, m.h * 0.79)
    }
    for (const m of objects) {
      const kind = m.kind
      if (m.thickness) {
        building(m)
        continue
      }
      if (kind === 'arch') {
        const a = { x: m.x - m.w / 2, y: m.y },
          b = { x: m.x + m.w / 2, y: m.y }
        wall(m, 'arch', v.y > m.y ? a : b, v.y > m.y ? b : a, m.h)
        // Suspend the flags between the posts in world space.
        const l = project(v, { x: m.x - 50, y: m.y }, 86),
          r = project(v, { x: m.x + 50, y: m.y }, 86)
        if (l && r)
          queue((l.depth + r.depth) / 2 - 0.5, () => {
            c.save()
            const dx = (r.x - l.x) / 100,
              dy = (r.y - l.y) / 100,
              scale = (l.scale + r.scale) / 2
            c.transform(dx, dy, 0, scale, (l.x + r.x) / 2, (l.y + r.y) / 2 + 86 * scale)
            bunting(c, t)
            c.restore()
          })
        continue
      }
      const leaf = kind === 'flowers' || kind === 'oak' || kind === 'cherry'
      sprite(
        m,
        m.w,
        m.h,
        () => {
          if (kind in frames) {
            const [sheet, x, y, w, h] = frames[kind as Frame]
            c.drawImage(images[sheet], x, y, w, h, -m.w / 2, -m.h, m.w, m.h)
          }
          if (kind === 'mill') {
            c.save()
            c.translate(-65, -50)
            c.rotate(t * 0.55)
            c.drawImage(river, 22, 632, 588, 607, -52, -52, 104, 104)
            c.restore()
          }
          detail(c, m, t, kind === 'sign' ? zoneNames[m.stop!.slice(3) as Zone][life.lang] : (m.stop ?? ''))
        },
        m.stop ? { stop: m.stop } : undefined,
        kind === 'boat' ? Math.sin(t * 1.5 + m.x) * 2 : 0,
        leaf ? 15 : 7,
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
    for (const p of life.residents) {
      if (p.area !== area) continue
      const sheet = readySheet(p.sheet)
      if (sheet)
        sprite(
          p,
          35,
          54,
          () => {
            c.translate(-p.x, -p.y)
            resident(c, sheet, p, t)
          },
          { resident: p },
          0,
          14,
        )
    }
    const guests = [...life.neighbors, ...life.agents, ...(life.scout ? [life.scout] : [])].filter(
      (p) => p.area === area,
    )
    for (const p of crowd.frame(guests, v, performance.now())) {
      sprite(
        p,
        40,
        58,
        () => {
          c.scale(0.49, 0.49)
          drawPlayer(
            c,
            { cast },
            { ...p, x: 0, y: 0, facing: direction(heading(p.facing) - v.yaw) },
            p.actor ?? { ...me, avatar: p.avatar, equippedHandheld: undefined, equippedHat: undefined },
          )
          c.font = 'bold 15px system-ui'
          c.textAlign = 'center'
          c.lineWidth = 3
          c.strokeStyle = '#402d3b'
          c.fillStyle = '#fff1d5'
          c.strokeText(p.name, 0, -123, 140)
          c.fillText(p.name, 0, -123, 140)
        },
        life.neighbors.some((n) => n.id === p.id) ? { peer: p.id } : undefined,
        0,
        17,
      )
    }
    for (const p of [...life.places, ...life.displays]) {
      const stop = allStops[p.key]
      sprite(
        { x: stop.x + (p.kind === 'place' ? 37 : -37), y: stop.y - 13 },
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
    for (let i = 0; i < 130; i++) {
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
            : area === 'bay'
              ? '#ffc8ca'
              : '#fcf2bb'
        c.fillRect(pt.x, pt.y, pt.scale * (water ? 10 : 2.2), Math.max(1, pt.scale * 1.25))
        c.globalAlpha = 1
      })
    }
    layers.sort((a, b) => b.depth - a.depth)
    for (const layer of layers) layer.paint()
    grade(c, v, phase, t)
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
      if (!z || (phase === 'day' && m.kind !== 'fire')) continue
      const pt = project(v, m, z)
      if (!pt || pt.depth < 30 || pt.depth > 510) continue
      const radius = Math.min(v.height * 0.3, pt.scale * (m.thickness ? 52 : 32))
      if (pt.x < -radius || pt.x > v.width + radius) continue
      c.save()
      c.globalCompositeOperation = 'screen'
      c.globalAlpha = (phase === 'night' ? 0.9 : 0.51) + Math.sin(t * 4 + m.x) * 0.06
      glow(c, pt.x, pt.y, radius)
      c.restore()
    }
    c.restore()
  }
  return { draw, pick }
}
