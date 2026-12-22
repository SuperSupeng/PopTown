import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

const DB = '.env.town.sqlite'
const CRAFTS = 'crafts.json'
const gallery = JSON.stringify({ beadGallery: [{ id: 'test-bead' }], clayShelf: [] })

function fixture(t) {
  // Copy the CLI so even the unconfigured default path is inside our fixture.
  const root = mkdtempSync(join(tmpdir(), 'poptown-backup-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const cli = join(root, 'scripts', 'backup.mjs')
  mkdirSync(dirname(cli))
  copyFileSync(new URL('../scripts/backup.mjs', import.meta.url), cli)
  const folder = join(root, '.wrangler', 'state', 'poptown')
  const archive = join(root, 'snap')
  const dest = join(root, 'restored')
  const env = { ...process.env, POPTOWN_DATA_DIR: '', POPTOWN_CUP_DB: '', POPTOWN_CRAFT_FILE: '' }
  function run(ok, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: root,
      env,
      encoding: 'utf8',
      timeout: 10000,
    })
    assert.ifError(result.error)
    assert.equal(result.status, ok ? 0 : 1, result.stdout + result.stderr)
    return result.stdout + result.stderr
  }
  return { root, folder, archive, dest, env, run }
}

function init(path) {
  mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec("CREATE TABLE stories(body TEXT); INSERT INTO stories VALUES ('first')")
  db.close()
}

function stories(path) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    assert.equal(db.prepare('PRAGMA quick_check').get().quick_check, 'ok')
    return db
      .prepare('SELECT body FROM stories ORDER BY rowid')
      .all()
      .map((row) => row.body)
  } finally {
    db.close()
  }
}

test('online WAL backup includes committed pages only, restores to a new private data directory', (t) => {
  const { env, folder, archive, dest, run } = fixture(t)
  const path = join(folder, DB)
  init(path)
  writeFileSync(join(folder, CRAFTS), gallery)
  const live = new DatabaseSync(path)
  try {
    live.exec(`PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;
      INSERT INTO stories VALUES ('committed');
      BEGIN IMMEDIATE; INSERT INTO stories VALUES ('private draft')`)
    assert.ok(existsSync(path + '-wal'))
    run(true, 'backup', archive)
    assert.equal(live.prepare('PRAGMA journal_mode').get().journal_mode, 'wal')
    live.exec('COMMIT')
  } finally {
    live.close()
  }
  assert.deepEqual(readdirSync(archive).sort(), [DB, CRAFTS, 'manifest.json'])
  assert.deepEqual(stories(join(archive, DB)), ['first', 'committed'])
  env.POPTOWN_CUP_DB = path
  env.POPTOWN_CRAFT_FILE = join(folder, CRAFTS)
  run(true, 'restore', archive, dest)
  assert.deepEqual(readdirSync(dest).sort(), [DB, CRAFTS])
  assert.deepEqual(stories(join(dest, DB)), ['first', 'committed'])
  assert.equal(readFileSync(join(dest, CRAFTS), 'utf8'), gallery)
  assert.deepEqual(stories(path), ['first', 'committed', 'private draft'])
  if (process.platform !== 'win32')
    for (const dir of [archive, dest])
      for (const name of readdirSync(dir)) assert.equal(statSync(join(dir, name)).mode & 0o077, 0)
})

test('accepts separate source paths, optional gallery and an existing empty restore directory', (t) => {
  const { env, root, archive, dest, run } = fixture(t)
  env.POPTOWN_DATA_DIR = join(root, 'alternate')
  const db = join(env.POPTOWN_DATA_DIR, DB)
  init(db)
  run(true, 'backup', archive)
  mkdirSync(dest)
  run(true, 'restore', archive, dest)
  assert.deepEqual(readdirSync(dest), [DB])
  env.POPTOWN_CUP_DB = 'db/alternate.sqlite'
  env.POPTOWN_CRAFT_FILE = 'exhibit.json'
  init(join(root, env.POPTOWN_CUP_DB))
  unlinkSync(db)
  writeFileSync(join(root, env.POPTOWN_CRAFT_FILE), gallery)
  run(true, 'backup', 'second')
  run(true, 'restore', 'second', 'second-restore')
  assert.equal(readFileSync(join(root, 'second-restore', CRAFTS), 'utf8'), gallery)
  assert.deepEqual(stories(join(root, 'second-restore', DB)), ['first'])
})

test('refuses existing output without touching its contents', (t) => {
  const { folder, archive, dest, run } = fixture(t)
  init(join(folder, DB))
  run(true, 'backup', archive)
  const original = readFileSync(join(archive, 'manifest.json'))
  run(false, 'backup', archive)
  assert.deepEqual(readFileSync(join(archive, 'manifest.json')), original)
  mkdirSync(dest)
  writeFileSync(join(dest, DB), 'keep')
  run(false, 'restore', archive, dest)
  assert.equal(readFileSync(join(dest, DB), 'utf8'), 'keep')
  assert.deepEqual(readdirSync(dest), [DB])
})

test('rejects website directories and aliases for both commands', (t) => {
  const { folder, root, archive, run } = fixture(t)
  init(join(folder, DB))
  run(true, 'backup', archive)
  mkdirSync(join(root, 'public'))
  symlinkSync(join(root, 'public'), join(root, 'alias'), 'junction')
  mkdirSync(join(root, 'assets'))
  symlinkSync(join(root, 'assets'), join(root, 'dist'), 'junction')
  for (const subdir of ['dist', 'public', 'alias', 'assets']) {
    const output = join(root, subdir, 'should-not-exist')
    run(false, 'backup', output)
    run(false, 'restore', archive, output)
    assert.equal(existsSync(output), false)
  }
})

test('fails closed on missing database or invalid gallery without publishing partial files', (t) => {
  const { folder, archive, run } = fixture(t)
  run(false, 'backup', archive)
  assert.equal(existsSync(join(folder, DB)), false)
  init(join(folder, DB))
  for (const bad of ['{"message":"never-log-this"', '{"beadGallery":[]}']) {
    writeFileSync(join(folder, CRAFTS), bad)
    assert.doesNotMatch(run(false, 'backup', archive), /never-log-this/)
    assert.deepEqual(readdirSync(archive), [])
  }
})

test('fails before publishing on missing files, checksums and unreadable SQLite with a matching checksum', (t) => {
  const { folder, archive, dest, run } = fixture(t)
  init(join(folder, DB))
  writeFileSync(join(folder, CRAFTS), gallery)
  run(true, 'backup', archive)
  unlinkSync(join(archive, CRAFTS))
  run(false, 'restore', archive, dest)
  assert.deepEqual(readdirSync(dest), [])
  writeFileSync(join(archive, CRAFTS), gallery)
  const corrupt = Buffer.alloc(1024, 71)
  writeFileSync(join(archive, DB), corrupt)
  assert.match(run(false, 'restore', archive, dest), /SHA-256/)
  const path = join(archive, 'manifest.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.sha256[DB] = createHash('sha256').update(corrupt).digest('hex')
  writeFileSync(path, JSON.stringify(manifest))
  assert.doesNotMatch(run(false, 'restore', archive, dest), /SHA-256/)
  assert.deepEqual(readdirSync(dest), [])
})
