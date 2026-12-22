import assert from 'node:assert/strict'
import test from 'node:test'
import { readReady } from '../scripts/readiness.mjs'

const report = (recovery) => ({ ok: true, store: 'ready', recovery })
const noDelay = async () => {}

test('a cold room can finish checking its existing recovery record without restarting the probe', async () => {
  const statuses = ['pending', 'pending', 'verified']
  const waits = []
  const ready = await readReady(
    () => report(statuses.shift()),
    true,
    async (ms) => waits.push(ms),
  )
  assert.equal(ready.recovery, 'verified')
  assert.equal(waits.length, 2)
  assert.ok(waits[0] > 0 && waits[0] < 1000)
})

test('failed recovery and unavailable storage fail immediately, pending cannot pass indefinitely', async () => {
  let polls = 0
  for (const state of [report('failed'), { ...report('pending'), store: 'offline' }]) {
    await assert.rejects(
      readReady(
        () => state,
        false,
        async () => polls++,
      ),
      /Recovery|Storage/,
    )
  }
  assert.equal(polls, 0)
  await assert.rejects(
    readReady(
      () => report('pending'),
      true,
      async () => polls++,
    ),
    /pending/,
  )
  assert.ok(polls > 0 && polls <= 6)
})

test('production requires explicit recovery confirmation, local installations can opt out', async () => {
  for (const status of ['disabled', undefined]) {
    await readReady(() => report(status), false, noDelay)
    await assert.rejects(
      readReady(() => report(status), true, noDelay),
      /verified/,
    )
  }
})
