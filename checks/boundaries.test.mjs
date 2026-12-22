import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { checkWebTree, sourceFile, webFile } from '../scripts/public-files.mjs'

test('imports follow the browser, shared rules and runtime boundaries', () => {
  const layers = {
    shared: ['shared'],
    src: ['src', 'shared', 'shops', 'public'],
    shops: ['shops', 'shared', 'src'],
    server: ['server', 'shared'],
    worker: ['worker', 'server', 'shared'],
    'cloudflare/pages': ['cloudflare', 'shared'],
  }
  for (const [dir, allowed] of Object.entries(layers)) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (!/\.(?:[cm]?[jt]sx?|mts)$/.test(file) || /^(?:\.|build[\\/])/.test(file)) continue
      const path = join(dir, file)
      const imports = ts.preProcessFile(readFileSync(path, 'utf8'), true, true).importedFiles
      for (const { fileName: name } of imports) {
        if (dir === 'shared') assert.ok(name.startsWith('.'), path + ' imports ' + name)
        if (['src', 'shops'].includes(dir)) assert.ok(!name.startsWith('node:'), path + ' imports ' + name)
        if (!name.startsWith('.')) continue
        const target = relative('.', resolve(path, '..', name)).split(sep)[0]
        assert.ok(allowed.includes(target), path + ' imports ' + name)
      }
    }
  }
})

test('release filters reject private notes, environment data, links and database files', (t) => {
  for (const file of [
    '.private/notes.md',
    'docs/notes.md',
    'server/.env',
    'src/.private/name.ts',
    'public/cup/notes.md',
    'worker/.dev.vars',
    'assets/data.sqlite-wal',
    'public/assets/a.js.map',
    'release/package.zip',
    'server/../other.mjs',
  ]) {
    assert.equal(sourceFile(file), false, file)
    assert.equal(webFile(file), false, file)
  }
  assert.ok(sourceFile('docs/HARBOR.md'))
  assert.ok(webFile('cup/hands/vendor/NOTICE.md'))
  const dir = mkdtempSync(join(tmpdir(), 'poptown-public-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'index.html'), 'ok')
  checkWebTree(dir)
  symlinkSync('index.html', join(dir, 'favicon.svg'))
  assert.throws(() => checkWebTree(dir), /Unexpected web asset/)
})
