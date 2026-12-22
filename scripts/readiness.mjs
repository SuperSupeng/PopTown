import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

// A hibernating room wakes up before its persisted recovery status is loaded.
// Poll the read-only endpoint briefly, without starting another recovery drill.
export async function readReady(read, requireRecovery, pause = sleep) {
  for (const delay of [0, 250, 500, 1000, 2000, 3000]) {
    if (delay) await pause(delay)
    const ready = await read()
    assert.ok(ready.ok && ready.store === 'ready', 'Storage unavailable')
    if (ready.recovery === 'pending') continue
    assert.notEqual(ready.recovery, 'failed', 'Recovery check failed')
    if (requireRecovery) assert.equal(ready.recovery, 'verified', 'Recovery must be verified')
    return ready
  }
  assert.fail('Recovery still pending')
}
