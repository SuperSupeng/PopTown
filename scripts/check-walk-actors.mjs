// Optional offline art check. Make @napi-rs/canvas available through NODE_PATH.
// node scripts/check-walk-actors.mjs [path/to/preview.png] [path/to/actions.png]
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const { createCanvas, loadImage } = createRequire(import.meta.url)('@napi-rs/canvas')
const vite = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { TownLife } = await vite.ssrLoadModule('/src/game/townLife.ts')
  const { idleResident } = await vite.ssrLoadModule('/src/game/street/residentIdle.ts')
  const { drawPlayer } = await vite.ssrLoadModule('/src/game/street/streetActors.ts')
  const { residentFeet, walkingResident } = await vite.ssrLoadModule('/src/game/street/residentWalk.ts')
  const { steps, playerStep, residentStep, residentScale } = await vite.ssrLoadModule(
    '/src/game/street/walkCycle.ts',
  )
  const residents = new TownLife().residents
  const sheets = new Map()
  for (const name of new Set(['walk-north', ...residents.map((p) => p.sheet)]))
    sheets.set(name, await loadImage('public/assets/town/' + name + '.webp'))
  const cast = await loadImage('public/assets/west/cast.webp')
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  const preview = createCanvas(8 * 144, 8 * 144)
  const page = preview.getContext('2d')
  const examples = ['player', 'Koji', 'Mina', 'Hana']
  let count = 0
  for (const zoom of [2, 4]) {
    const canvas = createCanvas(72 * zoom, 72 * zoom)
    const c = canvas.getContext('2d')
    for (const p of [...residents, undefined]) {
      const name = p?.name ?? 'player'
      for (const [dir, facing] of ['up', 'up', 'right', 'down', 'down', 'down', 'left', 'up'].entries()) {
        const heading8 = (dir * Math.PI) / 4
        const side = facing === 'left' || facing === 'right'
        for (let i = 0; i < 24; i++) {
          const stride = (1 + i / 24) * 2 * (p ? residentStep : playerStep)
          c.clearRect(0, 0, canvas.width, canvas.height)
          c.save()
          c.scale(zoom, zoom)
          c.translate(36, 66)
          if (p) {
            if (dir > 4) c.scale(-1, 1)
            walkingResident(
              c,
              { ...p, stride, heading8 },
              facing,
              sheets.get(p.sheet),
              sheets.get('walk-north'),
              residentFeet(p),
              residentScale(p.y),
            )
          } else {
            c.scale(0.49, 0.49)
            drawPlayer(
              c,
              { cast },
              { ...steps(stride), facing, heading8, x: 0, y: 0 },
              { avatar: 'hacker_lime' },
            )
          }
          c.restore()
          const label = [name, dir, facing, i, zoom].join(' ')
          const { width, height } = canvas
          const { data } = c.getImageData(0, 0, width, height)
          let top = -1
          let bottom = -1
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              // Omit the shadow. Empty rows between hat and sole indicate
              // a gap in a joint, a detached shoe or an adjacent atlas row.
              if (data[4 * (y * width + x) + 3] < 180) continue
              if (top === -1) top = y
              else assert.equal(bottom, y, 'Gap in ' + label)
              bottom = y + 1
              break
            }
          }
          assert(top > 0 && bottom - top > 40 * zoom, 'Missing or clipped ' + label)
          const drift = Math.abs(bottom / zoom - 66)
          assert(drift <= (p && side ? 0.5 : 2.5), 'Ground offset ' + drift + ' for ' + label)
          count++
          const row = examples.indexOf(name)
          if (zoom === 4 && row >= 0 && (i === 0 || i === 9)) {
            const x = dir * 144
            const y = (2 * row + Number(i !== 0)) * 144
            page.fillStyle = i % 2 ? '#cbd8b4' : '#efdab6'
            page.fillRect(x, y, 144, 144)
            page.drawImage(canvas, x, y, 144, 144)
            page.fillStyle = '#ac566a'
            page.fillRect(x, y + 132, 144, 1)
          }
        }
      }
    }
  }

  const examplesIdle = [
    ['player', 'sit'],
    ['player', 'drink'],
    ['player', 'read'],
    ['Koji', 'coffee', true],
    ['Mina', 'vinyl', true],
    ['Bo', 'hall', false],
    ['Noa', 'library', false],
    ['Theo', 'coffee', false],
    ['Ivy', 'tea', false],
    ['Ren', 'picnic', false],
    ['Mei', 'fountain', false],
  ]
  const actions = createCanvas(144 * 8, 144 * examplesIdle.length)
  const actionPage = actions.getContext('2d')
  for (const [row, [name, goal, special]] of examplesIdle.entries()) {
    const p = residents.find((r) => r.name === name)
    const seen = new Set()
    for (let i = 0; i < 8; i++) {
      const sample = createCanvas(216, 216)
      const ctx = sample.getContext('2d')
      const time = 108 + i * 0.56 - (p?.id ?? 0) * 1.43
      ctx.clearRect(0, 0, 216, 216)
      ctx.save()
      ctx.translate(108, 198)
      ctx.scale(3, 3)
      if (!p) {
        ctx.scale(0.49, 0.49)
        drawPlayer(
          ctx,
          { cast },
          { x: 0, y: 0, step: 0, facing: 'down', pose: goal, idleTime: time },
          { avatar: 'hacker_lime' },
        )
      } else
        idleResident(
          ctx,
          sheets.get(p.sheet),
          { ...p, goal, resting: i * 0.13, wait: 10 },
          time,
          residentFeet(p),
          special,
          cast,
        )
      ctx.restore()
      const { data } = ctx.getImageData(0, 0, 216, 216)
      let top = -1,
        bottom = -1
      for (let y = 0; y < 216; y++) {
        for (let x = 0; x < 216; x++) {
          if (data[4 * (y * 216 + x) + 3] < 160) continue
          if (top === -1) top = y
          bottom = y + 1
          break
        }
      }
      const label = name + ' ' + goal + ' ' + i
      assert(top > 0 && bottom - top > 40 * 3, 'Missing or clipped idle ' + label)
      assert(Math.abs(bottom / 3 - 66) < 3, 'Ground offset idle ' + label)
      seen.add(sample.toBuffer('image/png').toString('base64'))
      actionPage.fillStyle = i % 2 ? '#cbd8b4' : '#efdab6'
      actionPage.fillRect(i * 144, row * 144, 144, 144)
      actionPage.drawImage(sample, i * 144, row * 144, 144, 144)
    }
    assert(seen.size >= 4, name + ' missing activity frames')
  }
  if (process.argv[3]) writeFileSync(process.argv[3], actions.toBuffer('image/png'))
  if (process.argv[2]) writeFileSync(process.argv[2], preview.toBuffer('image/png'))
  console.log(
    'PASS',
    count,
    'actor poses across eight directions and two scales plus',
    examplesIdle.length * 8,
    'activity samples',
  )
} finally {
  await vite.close()
}
