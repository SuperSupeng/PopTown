// This name cannot be constructed from a player space. Never take a room,
// recovery target, or bookmark from the caller.
export const drillName = 'maintenance:restore-test:v1'
type Storage = {
  get(key: string): Promise<unknown>
  put(key: string, value: string): Promise<unknown>
  getCurrentBookmark(): Promise<string>
  onNextSessionRestoreBookmark(value: string): Promise<string>
}

export async function restoreSample(allowed: boolean, storage: Storage, nonce: string) {
  if (!allowed) throw Error('Recovery canary only')
  await storage.put('sample', nonce)
  const bookmark = await storage.getCurrentBookmark()
  await storage.put('sample', 'changed')
  if ((await storage.get('sample')) !== 'changed') throw Error('No sample mutation')
  await storage.onNextSessionRestoreBookmark(bookmark)
  return true
}

type Sample = {
  stageSample(nonce: string): Promise<boolean>
  restartSample(): Promise<void>
  readSample(): Promise<string | undefined>
}
export async function verifyRestore(stub: () => Sample) {
  const nonce = crypto.randomUUID()
  const current = stub()
  if (!(await current.stageSample(nonce))) return false
  try {
    await current.restartSample()
    return false
  } catch {
    // Aborting closes the old stub. Only an exact read from a new stub proves
    // the mutation was undone, and only after reaching the mutation step.
    return (await stub().readSample()) === nonce
  }
}
