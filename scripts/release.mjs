import { version } from '../shared/version.mjs'
import { copyWeb, sourceFile } from './public-files.mjs'
// Build a portable, self-contained Node release from a strict list of inputs.
// Never copy the project root, local game state, raw artwork or environment files.
import {
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  renameSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const output = resolve(project, 'release')
mkdirSync(output, { recursive: true })
const temp = mkdtempSync(join(output, 'build-'))
const folder = join(temp, 'PopTown')
const put = (src, dest = src) => {
  const file = resolve(project, src)
  if (lstatSync(file).isSymbolicLink()) throw Error('Unexpected link: ' + src)
  cpSync(file, join(folder, dest), { recursive: true })
}
try {
  copyWeb(resolve(project, 'dist'), join(folder, 'dist'), { includeCamera: false })
  for (const dir of ['server', 'shared']) {
    if (!lstatSync(resolve(project, dir)).isDirectory()) throw Error('Expected directory: ' + dir)
    for (const name of readdirSync(resolve(project, dir))) {
      if (sourceFile(dir + '/' + name) && name.endsWith('.mjs') && name !== 'dev-server.mjs')
        put(dir + '/' + name)
    }
  }
  for (const file of [
    'LICENSE',
    'CHANGELOG.md',
    'docs/DEPLOYMENT.md',
    'docs/LIVING_WORLD.md',
    'docs/HARBOR.md',
    'docs/REMOTE.md',
    'docs/BACKUP.md',
    'hardware/firmware-licenses.txt',
    'scripts/backup.mjs',
    'scripts/vision-assets.mjs',
    'scripts/prepare-vision.mjs',
  ])
    put(file)
  writeFileSync(
    join(folder, 'README.md'),
    '# PopTown v' +
      version +
      '\n\nRun `node server/start.mjs` with Node.js 24. Open [the town](http://127.0.0.1:4173/town).\n\n' +
      '[Deployment](docs/DEPLOYMENT.md) · [Backup](docs/BACKUP.md) · [Resident guide](docs/LIVING_WORLD.md)\n',
  )
  const ws = dirname(require.resolve('ws/package.json'))
  put(ws, 'node_modules/ws')
  for (const [name, via] of [
    ['react'],
    ['react-dom'],
    ['phaser'],
    ['eventemitter3', 'phaser'],
    ['scheduler', 'react-dom'],
  ]) {
    const resolver = via ? createRequire(require.resolve(via)) : require
    const dir = dirname(resolver.resolve(name + '/package.json'))
    const license = readdirSync(dir).find((f) => /^license(\.md|\.txt)?$/i.test(f))
    if (!license) throw Error('Missing license for ' + name)
    put(join(dir, license), 'licenses/' + name + '.txt')
  }
  writeFileSync(
    join(folder, 'package.json'),
    JSON.stringify(
      {
        name: 'poptown',
        version,
        license: 'Apache-2.0',
        private: true,
        type: 'module',
        engines: { node: '>=24' },
        scripts: { start: 'node server/start.mjs' },
      },
      null,
      2,
    ) + '\n',
  )
  const archive = join(temp, 'PopTown.tar.gz')
  execFileSync('tar', ['-czf', archive, '-C', temp, 'PopTown'], {
    env: { ...process.env, COPYFILE_DISABLE: '1' },
  })
  const sum = createHash('sha256').update(readFileSync(archive)).digest('hex')
  const basename = 'PopTown-v' + version + '-node-' + sum.slice(0, 12) + '.tar.gz'
  renameSync(archive, join(output, basename))
  writeFileSync(join(output, basename + '.sha256'), sum + '  ' + basename + '\n')
  console.log('Release: release/' + basename)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
