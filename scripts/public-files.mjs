import { cameraAsset } from './vision-assets.mjs'
import { ordinary, webFile } from '../shared/web-files.mjs'
import { cpSync, lstatSync, readdirSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'

export { webFile }

// A new guide needs review before it can appear in a source archive.
export const publicGuides = [
  'README.md',
  'CHANGELOG.md',
  'README.zh-CN.md',
  'ARCHITECTURE.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'docs/LIVING_WORLD.md',
  'docs/TOWN_TRAILS.md',
  'docs/REMOTE.md',
  'docs/HARBOR.md',
  'docs/DEPLOYMENT.md',
  'docs/CLOUDFLARE.md',
  'docs/BACKUP.md',
  'hardware/README.md',
]
export const projectFiles = [
  ...publicGuides,
  'docs/images/poptown-en.webp',
  'docs/images/poptown-zh.webp',
  '.github/workflows/check.yml',
  '.github/workflows/monitor.yml',
  '.dockerignore',
  '.gitignore',
  'LICENSE',
  'Dockerfile',
  'index.html',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'tsconfig.worker.json',
  'vite.config.ts',
  'vitest.config.ts',
  'worker/wrangler.jsonc',
  'cloudflare/pages/wrangler.jsonc',
  'cloudflare/pages/entry.js',
  'cloudflare/pages/forward.js',
  'hardware/check-controller.py',
  'hardware/build-controller.cjs',
  'hardware/firmware-licenses.txt',
]

export function sourceFile(path) {
  if (projectFiles.includes(path)) return true
  if (!ordinary(path) || (path.startsWith('public/') && cameraAsset(path.slice(7)))) return false
  if (path.startsWith('public/')) return webFile(path.slice(7)) || /^public\/cup\/.+\.d\.ts$/.test(path)
  return (
    /^(src|shops|tests|worker)\/.+\.(?:tsx?|css)$/.test(path) ||
    /^(server|shared|checks|scripts)\/.+\.(?:mjs|d\.mts)$/.test(path) ||
    path === 'shared/street.ts' ||
    path === 'scripts/check-local-cloudflare.sh'
  )
}

// Both deployment targets get exactly this set. Never dereference links into
// the working directory or serve TypeScript declarations alongside the app.
export function checkWebTree(root) {
  function visit(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name)
      const name = relative(root, file).split(sep).join('/')
      if (entry.isDirectory() && ordinary(name)) {
        visit(file)
      } else if (
        !entry.isFile() ||
        !(
          webFile(name) ||
          entry.name === '.DS_Store' ||
          (ordinary(name) && name.startsWith('cup/') && name.endsWith('.d.ts'))
        )
      ) {
        throw Error('Unexpected web asset: ' + name)
      }
    }
  }
  if (!lstatSync(root).isDirectory()) throw Error('Expected a web directory')
  visit(root)
}

export function copyWeb(root, destination, { includeCamera = true } = {}) {
  checkWebTree(root)
  cpSync(root, destination, {
    recursive: true,
    filter(file) {
      if (!includeCamera && cameraAsset(relative(root, file).split(sep).join('/'))) return false
      const key = basename(file)
      return key !== '.DS_Store' && !key.endsWith('.d.ts')
    },
  })
}
