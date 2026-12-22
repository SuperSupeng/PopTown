#!/usr/bin/env node
import { createHash } from 'node:crypto'
import {
  chmodSync,
  constants,
  copyFileSync,
  createReadStream,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const base = fileURLToPath(new URL('../', import.meta.url))
const DB = '.env.town.sqlite'
const CRAFTS = 'crafts.json'
const MANIFEST = 'manifest.json'
const usage =
  'node scripts/backup.mjs backup <备份目录>\nnode scripts/backup.mjs restore <备份目录> <新空数据目录>'
const stat = (path) => lstatSync(path, { throwIfNoEntry: false })

// Check the requested name and the real target of any existing ancestor.
// A symlink to the website must never turn a private snapshot into a download.
function outputDirectory(path) {
  const dest = resolve(path)
  function check(p) {
    if (p.split(sep).some((part) => /^(public|dist)$/i.test(part)))
      throw Error('输出目录不能位于 public 或 dist。')
  }
  check(dest)
  let ancestor = dest
  while (!stat(ancestor)) ancestor = dirname(ancestor)
  if (ancestor === dest && !stat(dest).isDirectory()) throw Error('目标必须是空目录，不能是文件或符号链接。')
  const real = realpathSync(ancestor)
  check(real)
  for (const root of ['dist', 'public']) {
    const web = resolve(base, root)
    if (!stat(web)) continue
    const target = realpathSync(web)
    if (real === target || real.startsWith(target + sep)) throw Error('输出目录不能位于网站资源目录。')
  }
  mkdirSync(dest, { recursive: true, mode: 0o700 })
  if (readdirSync(dest).length) throw Error('目标目录非空，拒绝覆盖。请指定一个新的空目录。')
  return dest
}

function file(path, optional = false) {
  const info = stat(path)
  if (!info && optional) return false
  if (!info?.isFile() || !info.size) throw Error('缺少有效的普通文件 ' + path)
  return true
}

function readJson(path, name) {
  const bytes = readFileSync(path)
  try {
    return { data: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), bytes }
  } catch {
    throw Error(name + ' 不是有效的 UTF-8 JSON。')
  }
}

function crafts(path) {
  const { data, bytes } = readJson(path, CRAFTS)
  if (!Array.isArray(data?.beadGallery) || !Array.isArray(data?.clayShelf)) throw Error('手作展柜格式无效。')
  return bytes
}

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

function quickCheck(path, snapshot = false) {
  const db = new DatabaseSync(path, { readOnly: !snapshot })
  try {
    db.exec('PRAGMA trusted_schema=OFF')
    // The backup should be portable without WAL or shared-memory sidecars.
    // Change journal mode on the new snapshot only, never on the live source.
    if (snapshot) db.exec('PRAGMA journal_mode=DELETE')
    const rows = db.prepare('PRAGMA quick_check').all()
    if (rows.length !== 1 || rows[0].quick_check !== 'ok') throw Error('SQLite quick_check 未通过。')
  } finally {
    db.close()
  }
}

async function save(stage) {
  const folder = resolve(process.env.POPTOWN_DATA_DIR || resolve(base, '.wrangler/state/poptown'))
  const live = resolve(process.env.POPTOWN_CUP_DB || join(folder, DB))
  const gallery = resolve(process.env.POPTOWN_CRAFT_FILE || join(folder, CRAFTS))
  file(live)
  const snapshot = join(stage, DB)
  const db = new DatabaseSync(live, { readOnly: true, timeout: 5000 })
  try {
    await backup(db, snapshot)
  } finally {
    db.close()
  }
  chmodSync(snapshot, 0o600)
  quickCheck(snapshot, true)
  const hashes = { [DB]: await sha256(snapshot) }
  if (file(gallery, true)) {
    const target = join(stage, CRAFTS)
    writeFileSync(target, crafts(gallery), { flag: 'wx', mode: 0o600 })
    hashes[CRAFTS] = await sha256(target)
  }
  const manifest = { version: 1, createdAt: new Date().toISOString(), sha256: hashes }
  writeFileSync(join(stage, MANIFEST), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  return [...Object.keys(hashes), MANIFEST]
}

async function restore(stage, source) {
  const manifest = resolve(source, MANIFEST)
  file(manifest)
  const { data } = readJson(manifest, MANIFEST)
  const hashes = data?.sha256
  if (
    data?.version !== 1 ||
    !hashes ||
    typeof hashes !== 'object' ||
    !Object.hasOwn(hashes, DB) ||
    Object.keys(hashes).some((name) => name !== DB && name !== CRAFTS)
  )
    throw Error('备份清单格式无效。')
  const names = [DB]
  if (Object.hasOwn(hashes, CRAFTS)) names.push(CRAFTS)
  else if (stat(resolve(source, CRAFTS))) throw Error('手作展柜与清单不符。')
  for (const name of names) {
    const from = resolve(source, name)
    file(from)
    const to = join(stage, name)
    copyFileSync(from, to, constants.COPYFILE_EXCL)
    chmodSync(to, 0o600)
    if ((await sha256(to)) !== hashes[name]) throw Error(name + ' 的 SHA-256 校验失败。')
    if (name === DB) quickCheck(to)
    else crafts(to)
  }
  return names
}

async function run(args) {
  const [action, source, target] = args
  if (action === '--help' || action === '-h') return console.log(usage)
  if (
    !(
      (action === 'backup' && args.length === 2 && source) ||
      (action === 'restore' && args.length === 3 && source && target)
    )
  )
    throw Error(usage)
  const dest = outputDirectory(target || source)
  const stage = mkdtempSync(join(dest, '.pending-'))
  const installed = []
  try {
    const files = action === 'backup' ? await save(stage) : await restore(stage, source)
    // Both names are on the same filesystem. linkSync fails rather than
    // replacing an existing file, even when a second job races this one.
    for (const name of files) {
      linkSync(join(stage, name), join(dest, name))
      installed.push(name)
    }
    console.log((action === 'backup' ? '备份' : '恢复') + '完成，SQLite quick_check 通过。')
    console.log(dest, files.join(', '))
  } catch (error) {
    for (const name of installed) {
      const actual = stat(join(dest, name))
      const mine = stat(join(stage, name))
      if (actual && actual.dev === mine.dev && actual.ino === mine.ino) unlinkSync(join(dest, name))
    }
    throw error
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

run(process.argv.slice(2)).catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
