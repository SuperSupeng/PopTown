import { expect, test } from 'vitest'
import { restoreSample, verifyRestore } from '../worker/recovery'

function fixture(restore = true) {
  let value = ''
  let snapshot = ''
  let requested = false
  const storage = {
    async put(_: string, next: string) {
      value = next
    },
    async get() {
      return value
    },
    async getCurrentBookmark() {
      snapshot = value
      return 'sample-point'
    },
    async onNextSessionRestoreBookmark(key: string) {
      expect(value).toBe('changed')
      expect(key).toBe('sample-point')
      requested = true
      return 'undo'
    },
  }
  let count = 0
  return {
    storage,
    stub: () => {
      const serial = ++count
      return {
        async stageSample(nonce: string) {
          return restoreSample(true, storage, nonce)
        },
        async restartSample() {
          if (restore && requested) value = snapshot
          throw Error('Restart')
        },
        async readSample() {
          expect(serial).toBe(2)
          return value
        },
      }
    },
  }
}

test('a real room cannot be used as a restore canary', async () => {
  const { storage } = fixture()
  await expect(restoreSample(false, storage, 'sample')).rejects.toThrow('canary only')
  expect(await storage.get()).toBe('')
})
test('a fresh stub must read back the pre-mutation value after restart', async () => {
  expect(await verifyRestore(fixture().stub)).toBe(true)
  expect(await verifyRestore(fixture(false).stub)).toBe(false)
})
test('a failed staging write cannot be mistaken for a successful restart', async () => {
  const { storage, stub } = fixture()
  storage.getCurrentBookmark = async () => {
    throw Error('unavailable')
  }
  await expect(verifyRestore(stub)).rejects.toThrow('unavailable')
})
