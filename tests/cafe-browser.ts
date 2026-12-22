// Web Crypto can finish after setImmediate. Wait for the actual outstanding
// digests before observing the café DOM or manually advancing a timer.
export function cafeBrowser(randomUUID: () => string) {
  const pending: Promise<ArrayBuffer>[] = []
  return {
    crypto: {
      randomUUID,
      subtle: {
        digest(algorithm: string, data: BufferSource) {
          const work = globalThis.crypto.subtle.digest(algorithm, data)
          pending.push(work)
          return work
        },
      },
    },
    async tick() {
      await Promise.resolve()
      await Promise.all(pending.splice(0))
      await new Promise<void>((resolve) => setImmediate(resolve))
    },
  }
}
