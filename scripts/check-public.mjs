import { execFileSync } from 'node:child_process'
import { cameraAsset } from './vision-assets.mjs'
import { version } from '../shared/version.mjs'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkWebTree, projectFiles, sourceFile } from './public-files.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
if (
  JSON.parse(readFileSync('package.json', 'utf8')).version !== version ||
  !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
  !readFileSync('CHANGELOG.md', 'utf8')
    .split('\n')
    .includes('## v' + version)
)
  throw Error('Manifest, runtime and changelog must agree')

// Check the working tree, including new files before the first commit. An
// unpacked source release has no .git directory and can still check itself.
function unpacked(dir = '') {
  const generated = new Set([
    'node_modules',
    '.wrangler',
    '.wrangler-logs',
    '.art-sources',
    '.private',
    '.agents',
    '.codex',
    'release',
    'dist',
    'cloudflare/pages/build',
  ])
  const result = []
  for (const item of readdirSync(dir || '.', { withFileTypes: true })) {
    const path = posix.join(dir, item.name)
    if (
      (path.startsWith('public/') && cameraAsset(path.slice(7))) ||
      generated.has(path) ||
      generated.has(item.name) ||
      item.name === '.DS_Store' ||
      item.name.endsWith('.tsbuildinfo') ||
      /^\.scene-\d+\.packing$/.test(item.name)
    )
      continue
    if (item.isDirectory()) result.push(...unpacked(path))
    else result.push(path)
  }
  return result
}

const files = new Set(
  existsSync('.git')
    ? execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
        encoding: 'utf8',
      })
        .split('\0')
        .filter(Boolean)
    : unpacked(),
)
const dirs = new Set(['.'])
const errors = []
for (const path of files) {
  if (!sourceFile(path)) {
    errors.push('File needs public review: ' + path)
    continue
  }
  // A tracked path may have been replaced with a link or removed on disk.
  for (let parent = posix.dirname(path); !dirs.has(parent); parent = posix.dirname(parent)) {
    if (!lstatSync(parent).isDirectory()) throw Error('Unexpected directory: ' + parent)
    dirs.add(parent)
  }
  if (!lstatSync(path).isFile()) throw Error('Expected regular file: ' + path)
}
for (const name of projectFiles) if (!files.has(name)) errors.push('Missing project file: ' + name)
if (errors.length) throw Error(errors.join('\n'))
checkWebTree('public')
for (const file of files) {
  if (
    !/\.(?:md|[cm]?js|tsx?|mts|jsonc?|yml|sh|py|html|css)$/.test(file) ||
    (file.includes('/vendor/') && !file.endsWith('.md'))
  )
    continue
  const text = readFileSync(file, 'utf8')
  // Report filenames only. This is a guard against accidental inclusion, not a secret scanner.
  if (
    /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:ghp_|github_pat_|sk-proj-|re_)[a-zA-Z0-9_-]{30,}|AKIA[A-Z0-9]{16}/.test(
      text,
    )
  )
    errors.push('Possible credential: ' + file)
  if (/\b[\w.+-]+@(?:gmail|outlook|icloud)\.com\b/i.test(text)) errors.push('Personal email in project: ' + file)
  if (!file.endsWith('.md')) continue
  if (/(?:\/Users\/[^/\s]+\/|[A-Za-z]:\\Users\\|\.private\/|\.art-sources\/)/.test(text))
    errors.push('Local reference: ' + file)
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(?:https?:|mailto:|#)/i.test(link)) continue
    const target = posix
      .normalize(posix.join(posix.dirname(file), decodeURIComponent(link.split(/[?#]/)[0])))
      .replace(/\/$/, '')
    if (!files.has(target) && !dirs.has(target))
      errors.push('Missing public link in ' + file + ' to ' + target)
  }
}
if (errors.length) throw Error(errors.join('\n'))
console.log('Public tree checked:', files.size, 'files')

if (process.argv.includes('--zip')) {
  mkdirSync('release', { recursive: true })
  const temp = mkdtempSync(join(root, 'release', 'source-'))
  try {
    for (const file of [...files].sort()) {
      const out = join(temp, 'PopTown', file)
      mkdirSync(dirname(out), { recursive: true })
      copyFileSync(file, out)
    }
    const archive = join(temp, 'source.zip')
    execFileSync('zip', ['-q', '-X', '-r', archive, 'PopTown'], { cwd: temp })
    const digest = createHash('sha256').update(readFileSync(archive)).digest('hex')
    const name = 'PopTown-v' + version + '-source-' + digest.slice(0, 12) + '.zip'
    renameSync(archive, join('release', name))
    writeFileSync(join('release', name + '.sha256'), digest + '  ' + name + '\n')
    console.log('Source: release/' + name)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}
