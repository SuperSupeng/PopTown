// Run at the project root with @napi-rs/canvas on NODE_PATH. These are
// synchronous offscreen draw + readback times, not browser frame rates.
// No local server port, database writes, room joins or network traffic.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const { createCanvas, Image, Path2D } = createRequire(import.meta.url)('@napi-rs/canvas')
const requests = new Set()
globalThis.Image = class extends Image {
  set src(url) {
    assert.match(url, /^\/assets\/(town|west)\/[a-z0-9-]+\.webp$/)
    if (globalThis.location?.search === '?lite=all')
      assert(!url.includes('/near-'), 'low-detail mode loaded a close-up')
    super.src = readFileSync('public' + url)
    requests.add(this)
  }
  get src() {
    return super.src
  }
}
globalThis.Path2D = Path2D
globalThis.document = { createElement: () => createCanvas(1, 1) }
globalThis.window = {}
const ready = () => Promise.all([...requests].map((image) => image.decode()))
const vite = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})

const width = 1440,
  height = 900,
  area = 'bay'
const me = { avatar: 'hacker_lime' }
const report = []
function record(mode, scene, view, times) {
  times.sort((a, b) => a - b)
  const percentile = (p) => Number(times[Math.floor(times.length * p)].toFixed(2))
  report.push({ mode, scene, view, samples: times.length, p50: percentile(0.5), p95: percentile(0.95) })
}

try {
  const { TownLife } = await vite.ssrLoadModule('/src/game/townLife.ts')
  const { StreetFrames } = await vite.ssrLoadModule('/src/game/street/streetFrame.ts')
  const { districts } = await vite.ssrLoadModule('/src/game/street/streetMaps.ts')
  const { follow, streetZoom } = await vite.ssrLoadModule('/src/game/street/streetCamera.ts')
  const { loadScene } = await vite.ssrLoadModule('/src/game/street/eye/scene.ts')
  const { lens } = await vite.ssrLoadModule('/src/game/street/eye/projection.ts')
  const { loadTownPainter, readySheet } = await vite.ssrLoadModule('/src/game/townArt.ts')
  const district = districts[area]
  const player = { ...district.arrival, facing: 'up', step: 0 }
  for (const sheet of ['residents', 'garden', 'trades', 'shore', 'stage', 'walk-north']) readySheet(sheet)
  for (const mode of ['normal', 'lite']) {
    globalThis.location = { search: mode === 'lite' ? '?lite=all' : '' }
    const eye = await loadScene(area)
    const paint = await loadTownPainter(area)
    await ready()
    const canvas = createCanvas(width, height),
      ctx = canvas.getContext('2d')
    const cam = follow(player, district.size, canvas, streetZoom(width, height))
    function replay() {
      const life = new TownLife()
      const sim = new StreetFrames(area, district.paths)
      // One local player and 31 moving visitors. Reuse network positions
      // for six ticks, so the real interpolation and grouping code runs.
      life.neighbors = Array.from({ length: 31 }, (_, i) => ({
        id: 'friend' + i,
        name: 'Guest' + i,
        avatar: me.avatar,
        area,
        x: 830,
        y: 605,
        step: 0,
        facing: 'right',
      }))
      return (tick, phase, climate, view, yaw) => {
        const t = tick / 60
        if (tick % 6 === 0)
          life.neighbors.forEach((peer, k) => {
            peer.x = 830 + 116 * Math.sin(t * 0.8 + k * 0.17)
            peer.y = 600 + 20 * Math.sin(t + k * 0.17)
          })
        const frame = sim.advance(life, player, t * 1000, 1 / 60, phase, false, false, climate)
        assert.equal(
          frame.peers.reduce((sum, p) => sum + 1 + p.grouped, 1),
          32,
          'lost a visitor at tick ' + tick,
        )
        if (!view) return
        const start = performance.now()
        if (view === 'eye') {
          eye.draw(ctx, lens(player, yaw, 0, width, height), t, phase, life, me, undefined, frame)
        } else {
          ctx.setTransform(cam.scale, 0, 0, cam.scale, -cam.left * cam.scale, -cam.top * cam.scale)
          paint(ctx, me, frame.player, t, phase, undefined, life, frame)
        }
        const pixel = ctx.getImageData(0, 0, 1, 1)
        const elapsed = performance.now() - start
        assert(pixel.data[3] > 0, 'blank frame at tick ' + tick)
        return elapsed
      }
    }
    for (const motion of ['turn', 'still']) {
      for (const phase of ['day', 'night']) {
        const step = replay(),
          times = []
        const climate = { season: 'spring', weather: 'clear' }
        for (let i = 0; i < 38; i++) {
          const elapsed = step(i, phase, climate, 'eye', motion === 'turn' ? 0.7 * Math.sin((i * 4) / 60) : 0)
          if (i === 0) await ready()
          if (i >= 6) times.push(elapsed)
        }
        record(mode, motion + ' ' + phase, 'eye', times)
      }
    }
    // Drive a full simulated minute at 60 Hz. Draw one of the cameras on
    // every twelfth tick. Season swaps and lamp transitions count here.
    const step = replay(),
      samples = { map: [], eye: [] }
    for (let tick = 0; tick < 3600; tick++) {
      const t = tick / 60
      const phase = ['day', 'sunset', 'night'][Math.floor(t / 20)]
      const season = ['spring', 'summer', 'autumn', 'winter'][Math.floor(t / 15)]
      const weather = ['clear', 'rain', 'snow'][Math.floor(t / 10) % 3]
      const view = tick % 12 === 0 ? (tick % 24 === 0 ? 'map' : 'eye') : undefined
      const elapsed = step(tick, phase, { season, weather }, view, Math.sin(t / 2) * 0.7)
      if (view) samples[view].push(elapsed)
    }
    for (const view of ['map', 'eye']) {
      assert.equal(samples[view].length, 150)
      record(mode, '60s seasons', view, samples[view])
    }
    requests.clear()
  }
  console.log('PASS 32 participants, 1440 x 900. Draw + pixel readback in ms (offscreen).')
  console.table(report)
} finally {
  await vite.close()
}
