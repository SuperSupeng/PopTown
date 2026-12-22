// Build from the same two runtime images as the official micro:bit Python Editor.
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { readFileSync, writeFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { MicropythonFsHex } = require('@microbit/microbit-fs')
const { microbitBoardId, isUniversalHex, separateUniversalHex } = require('@microbit/microbit-universal-hex')

const editor = '33282acb36fe4fe364b2b58f77ca117aedb17cfb'
const base = 'https://raw.githubusercontent.com/microbit-foundation/python-editor-v3/' + editor + '/src/micropython/'
const dir = resolve(__dirname, '../public/controller')
const script = readFileSync(resolve(dir, 'poptown.py'), 'utf8')
const notices = readFileSync(resolve(__dirname, 'firmware-licenses.txt'), 'utf8')

function runtime(boardId, filename, expected) {
  const image = execFileSync('curl', ['-fsSL', '--retry', '2', base + filename], { maxBuffer: 4 * 1024 * 1024 })
  assert.equal(createHash('sha256').update(image).digest('hex'), expected, filename)
  return { boardId, hex: image.toString('ascii') }
}

const images = [
  runtime(
    microbitBoardId.V1,
    'microbit-micropython-v1.hex',
    'd3686e669677d456ece9d206a44b8acbe73ddf73e1a3211ff89b93972b953152',
  ),
  runtime(
    microbitBoardId.V2,
    'main/microbit-micropython-v2.hex',
    '66fae07b71777e9e3a6b5122a27930b24cc0be5002ab9a67e92494c54a1645ef',
  ),
]
const fs = new MicropythonFsHex(images)
fs.write('main.py', script)
fs.write('LICENSE.txt', notices)
const universal = fs.getUniversalHex()
assert.ok(isUniversalHex(universal))
const targets = separateUniversalHex(universal)
assert.deepEqual(
  targets.map((t) => t.boardId),
  images.map((t) => t.boardId),
)
for (const { boardId, hex } of targets) {
  const unpacked = new MicropythonFsHex(images.find((i) => i.boardId === boardId).hex)
  unpacked.importFilesFromIntelHex(hex)
  assert.equal(unpacked.read('main.py'), script)
  assert.equal(unpacked.read('LICENSE.txt'), notices)
  console.log('Verified 0x' + boardId.toString(16), unpacked.ls(), unpacked.getStorageRemaining(), 'bytes free')
}
writeFileSync(resolve(dir, 'poptown.hex'), universal)
