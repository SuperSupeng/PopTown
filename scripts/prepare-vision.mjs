import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, writeFileSync, renameSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cameraAssets } from './vision-assets.mjs'

const project = dirname(dirname(fileURLToPath(import.meta.url)))
const runtime = process.argv.includes('--runtime')
const verifyOnly = process.argv.includes('--verify')
const target = join(project, runtime ? 'dist' : 'public', 'cup/hands/vendor')
if (!lstatSync(target).isDirectory()) throw Error('Invalid camera asset directory')
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const temp = mkdtempSync(join(project, '.vision-'))
const pending = []
try {
  for (const [name, url, expected] of cameraAssets) {
    const dest = join(target, name)
    if (existsSync(dest)) {
      if (!lstatSync(dest).isFile() || digest(readFileSync(dest)) !== expected)
        throw Error('Unexpected camera file. Inspect before replacing: ' + name)
      continue
    }
    if (verifyOnly) throw Error('Missing camera asset: ' + name)
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90000) })
    if (!response.ok) throw Error('Camera download failed: ' + name + ' ' + response.status)
    const bytes = Buffer.from(await response.arrayBuffer())
    if (digest(bytes) !== expected) throw Error('Camera asset integrity mismatch: ' + name)
    writeFileSync(join(temp, name), bytes, { flag: 'wx' })
    pending.push(name)
  }
  for (const name of pending) renameSync(join(temp, name), join(target, name))
  console.log('Verified ' + cameraAssets.length + ' camera assets.')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
