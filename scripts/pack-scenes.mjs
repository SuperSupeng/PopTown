// Optimize the deployable copy only. Keep the source sheets and alpha channels intact.
// Building without libwebp still ships the original scenes and requires no network.
import { spawnSync } from 'node:child_process'
import { statSync, readdirSync, renameSync, rmSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const probe = spawnSync('cwebp', ['-version'])
if (probe.error?.code === 'ENOENT') {
  console.log('cwebp unavailable. Keeping original scene assets.')
  process.exit(0)
}
if (probe.status !== 0) throw Error('Unable to run cwebp')
let total = 0,
  packed = 0,
  opening = 0
for (const area of ['town', 'west']) {
  const dir = resolve(root, 'public/assets', area)
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.webp'))) {
    const src = resolve(dir, file),
      dest = resolve(root, 'dist/assets', area, file),
      tmp = resolve(root, 'dist', '.scene-' + process.pid + '.packing')
    const prev = statSync(src).size
    total += prev
    if (readFileSync(src).toString('ascii', 12, 16) === 'VP8L') {
      try {
        const job = spawnSync('cwebp', [
          '-quiet',
          '-q',
          '92',
          '-sharp_yuv',
          '-mt',
          '-m',
          '6',
          '-alpha_q',
          '100',
          src,
          '-o',
          tmp,
        ])
        if (job.status !== 0) throw Error(String(job.stderr))
        if (statSync(tmp).size < prev) renameSync(tmp, dest)
      } finally {
        rmSync(tmp, { force: true })
      }
    }
    const size = statSync(dest).size
    packed += size
    if (['cast.webp', 'empty-bay.webp'].includes(file)) opening += size
  }
}
console.log('Scenes ' + total + ' → ' + packed + ' bytes. Bay and player ' + opening + ' bytes.')
