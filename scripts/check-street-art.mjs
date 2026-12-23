// Optional offscreen checks for both renderers. Supply @napi-rs/canvas on
// NODE_PATH. This script reads local assets only and never opens a room.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const { createCanvas, Image, Path2D, loadImage } = createRequire(import.meta.url)('@napi-rs/canvas')
const requests = new Map()
globalThis.Image = class extends Image {
  set src(url) {
    assert.match(url, /^\/assets\/(town|west)\/[a-z0-9-]+\.webp$/)
    super.src = readFileSync('public' + url)
    requests.set(url, this)
  }
  get src() {
    return super.src
  }
}
globalThis.Path2D = Path2D
globalThis.document = { createElement: () => createCanvas(1, 1) }
globalThis.window = {}
await import('../public/cup/pottery.js')
const vite = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { areaSites, displayAnchor, sites } = await vite.ssrLoadModule('/src/packs/districts.ts')
  const { placeSite } = await vite.ssrLoadModule('/src/packs/siteCompiler.ts')
  const { TownLife } = await vite.ssrLoadModule('/src/game/townLife.ts')
  const { composeTown } = await vite.ssrLoadModule('/src/game/street/townLayers.ts')
  const { lens, project } = await vite.ssrLoadModule('/src/game/street/eye/projection.ts')
  const { loadScene } = await vite.ssrLoadModule('/src/game/street/eye/scene.ts')
  const { loadTownPainter } = await vite.ssrLoadModule('/src/game/townArt.ts')
  const life = new TownLife()
  const me = { avatar: 'hacker_lime' }
  let count = 0
  for (const [area, items] of Object.entries(areaSites)) {
    await loadTownPainter(area)
    assert(!requests.has('/assets/town/' + area + '-ground.webp'))
    const scene = await loadScene(area)
    life.area = area
    if (area === 'bay') {
      const { x, y } = sites.gate.model
      const frame = {
        area,
        player: { x, y, step: 0, facing: 'right' },
        residents: [],
        peers: [],
        displays: [],
        places: [],
      }
      for (const [width, height] of [
        [1280, 720],
        [1680, 720],
        [390, 844],
      ]) {
        const ctx = createCanvas(width, height).getContext('2d')
        // Sample the same spot inside the yellow flag, including a turn
        // that puts the other post beyond the edge of the frame.
        for (const yaw of [0, 0.85]) {
          const view = lens({ x, y: y + 87 }, yaw, 0.1, width, height)
          scene.draw(ctx, view, 1, 'day', life, me, undefined, frame)
          const flag = project(view, { x: x + 23, y: y + 7.7 }, 83)
          const yellow = Array.from(ctx.getImageData(flag.x, flag.y, 1, 1).data)
          assert.deepEqual(yellow, [235, 188, 89, 255], 'flag detached at ' + width + ' / ' + yaw)
        }
        for (const side of [-1, 1]) {
          const view = lens({ x, y }, (side * Math.PI) / 2, 0, width, height)
          scene.draw(ctx, view, 1, 'day', life, me, undefined, frame)
          // Looking directly along the beam, the flat face has zero width.
          // Both timbers must still have a solid, clickable side.
          for (const offset of [-0.03, 0, 0.03]) {
            const hit = scene.pick({ x: width / 2 + offset * view.f, y: view.horizon })
            assert.equal(hit?.stop, 'gate', 'missing side of gate at ' + width + ' / ' + side)
            count++
          }
          const through = lens({ x, y: y + side * 90 }, side === 1 ? 0 : Math.PI, 0, width, height)
          scene.draw(ctx, through, 1, 'day', life, me, undefined, frame)
          assert.notEqual(scene.pick({ x: width / 2, y: through.horizon })?.stop, 'gate', 'blocked gate')
          count++
        }
      }
    }
    for (const { key, model, stop } of items.filter((site) => site.model.thickness)) {
      const yaw = Math.atan2(model.x - stop.x, stop.y - model.y)
      const player = { x: stop.x, y: stop.y, facing: 'up', step: 0 }
      const art = { id: 'art', kind: 'melody', key, ...displayAnchor(key, 'melody'), notes: [2, 6, 4, 3] }
      const sign = { id: 'business', kind: 'place', key, ...displayAnchor(key, 'place') }
      for (const [w, h] of [
        [1280, 720],
        [1680, 720],
        [844, 390],
        [768, 768],
        [390, 844],
      ]) {
        const frame = {
          area,
          player,
          sequence: 1,
          peers: [],
          residents: [],
          pets: new Map(),
          displays: [art],
          places: [sign],
        }
        const ctx = createCanvas(w, h).getContext('2d')
        const view = lens(player, yaw, 0, w, h)
        const draw = () => scene.draw(ctx, view, 0, 'day', life, me, undefined, frame)
        const tap = (item) =>
          scene.pick(project(view, displayAnchor(key, item.kind, 'eye'), Math.min(42, model.h * 0.28)))
        const label = area + '/' + key + ' ' + w + 'x' + h
        draw()
        await Promise.all([...requests.values()].map((image) => image.decode()))
        draw()
        assert.equal(scene.pick(project(view, model, 43))?.stop, key, label + ' door')
        assert.equal(tap(art)?.display?.id, art.id, label + ' exhibit')
        assert.equal(tap(sign)?.display?.id, sign.id, label + ' sign')
        frame.displays = []
        draw()
        assert(!tap(art)?.display, label + ' withdrawn art')
        count += 4
        if (key === 'coffee') {
          const mug = { id: 'blue', shape: { rim: 27, belly: 31, tall: 48, glaze: 0, stamp: 0 } }
          frame.displays = [{ key, kind: 'shelf', id: mug.id, mug, ...displayAnchor(key, 'shelf') }]
          draw()
          const shelf = project(view, displayAnchor(key, 'shelf', 'eye'), 51)
          const door = project(view, { x: model.x - 45, y: model.y }, 43)
          assert.equal(scene.pick(shelf)?.display?.id, mug.id, label + ' cup')
          assert.equal(scene.pick(door)?.stop, key, label + ' cafe entrance')
          count += 2
        }
      }
    }
  }
  const details = [...requests.keys()].filter((url) => url.includes('/near-'))
  assert.equal(details.length, 14)
  console.log('PASS', count, 'street-level taps and', details.length, 'close-ups')
  // Check actual pixels at both addresses with the same source illustration
  // and mask used at runtime. No source painting is modified.
  for (const key of ['coffee', 'office', 'zen']) {
    const site = sites[key]
    const moved = placeSite(key, site.local, { x: 835, y: 680 })
    const url = 'public/assets/town/' + site.area
    const art = await loadImage(url + '-walk.webp')
    const ground = await loadImage(url + '-ground.webp')
    const ctx = createCanvas(1672, 941).getContext('2d')
    const pixel = (where) => Array.from(ctx.getImageData(where.x, where.y - 100, 1, 1).data)
    ctx.drawImage(ground, 0, 0)
    const empty = pixel(site.source)
    ctx.drawImage(art, 0, 0)
    const paint = pixel(site.source)
    assert.notDeepEqual(paint, empty)
    composeTown(ctx, art, ground, [moved])
    assert.deepEqual(pixel(site.source), empty, key + ' original plot')
    assert.deepEqual(pixel(moved.stop), paint, key + ' destination')
  }
  console.log('PASS building relocation and ground restoration in all three districts')
} finally {
  await vite.close()
}
