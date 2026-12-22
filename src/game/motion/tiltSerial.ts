export type TiltFrame = { x: number; y: number; a: boolean; b: boolean }

// The project's DOM library does not declare Web Serial. Keep this adapter
// restricted to the port picker and the readable side of the selected port.
type Port = {
  open(options: { baudRate: number }): Promise<void>
  readonly readable: ReadableStream<Uint8Array> | null
  close(): Promise<void>
  addEventListener(type: 'disconnect', listener: () => void): void
  removeEventListener(type: 'disconnect', listener: () => void): void
}
type Serial = { requestPort(): Promise<Port> }

function serialService(): Serial | undefined {
  if (typeof navigator === 'undefined' || globalThis.isSecureContext === false) return
  const service = (navigator as Navigator & { serial?: Serial }).serial
  if (typeof service?.requestPort === 'function') return service
}

export function serialSupported(): boolean {
  return serialService() !== undefined
}

// Parse bytes directly. Replacement characters or a partial UTF-8 sequence
// must never turn a damaged line into a valid sample.
function frame(line: string): TiltFrame | undefined {
  const parts = /^PT1,(-?[0-9]{1,4}),(-?[0-9]{1,4}),([01]),([01])\r?$/.exec(line)
  if (!parts) return
  const x = Number(parts[1]),
    y = Number(parts[2])
  if (Math.abs(x) > 8192 || Math.abs(y) > 8192) return
  return { x, y, a: parts[3] === '1', b: parts[4] === '1' }
}

function portError(error: unknown, selecting: boolean) {
  const name = error instanceof Error || error instanceof DOMException ? error.name : ''
  if (name === 'NotFoundError' && selecting) return new Error('未选择串口。需要连接时，再点一次连接按钮。')
  if (name === 'SecurityError' || name === 'NotAllowedError')
    return new Error('浏览器未允许选择串口。请在本机或 HTTPS 页面点按连接按钮并授权。')
  if (name === 'InvalidStateError') return new Error('串口已在使用中，请关闭占用它的串口工具后重试。')
  return new Error(
    selecting ? '未能选择串口，请重新连接设备后再试。' : '无法打开串口，请检查数据线或关闭其他串口工具。',
  )
}

export async function connectTilt(
  onFrame: (frame: TiltFrame) => void,
  onDisconnect: (reason: string) => void,
): Promise<() => Promise<void>> {
  const serial = serialService()
  if (!serial) throw new Error('当前页面不支持 Web Serial，请用支持串口的浏览器打开本机或 HTTPS 页面。')

  // This must be the first async operation, in the original button gesture.
  let port: Port
  try {
    port = await serial.requestPort()
  } catch (error) {
    throw portError(error, true)
  }
  try {
    await port.open({ baudRate: 115200 })
  } catch (error) {
    throw portError(error, false)
  }

  let reader: ReadableStreamDefaultReader<Uint8Array>
  try {
    const stream = port.readable
    if (!stream) throw new Error()
    reader = stream.getReader()
  } catch {
    await port.close().catch(() => {})
    throw new Error('串口没有可用的读取通道，请检查连接后重试。')
  }

  let closing: Promise<void> | undefined
  const disconnected = () => {
    void finish('设备已断开。接好数据线后可以重新连接。')
  }
  function finish(reason?: string): Promise<void> {
    if (closing) return closing
    port.removeEventListener('disconnect', disconnected)
    // Mark closed before cancelling: cancel() can resolve a pending read()
    // with done=true or cause the port to fire another disconnect event.
    closing = Promise.resolve().then(async () => {
      try {
        await reader.cancel()
      } catch {
        // A lost device can already have errored the read stream.
      } finally {
        reader.releaseLock()
      }
      try {
        await port.close()
      } catch {
        // A disconnected OS port may already be closed.
      }
      if (reason) onDisconnect(reason)
    })
    return closing
  }

  async function read() {
    let partial = ''
    let invalid = false
    const max = 'PT1,-8192,-8192,1,1\r'.length
    try {
      while (!closing) {
        const { value, done } = await reader.read()
        if (closing) return
        if (done) {
          disconnected()
          return
        }
        for (const byte of value) {
          if (closing) return
          if (byte === 10) {
            const sample = invalid ? undefined : frame(partial)
            partial = ''
            invalid = false
            if (sample) onFrame(sample)
          } else if (!invalid) {
            if (byte > 127 || partial.length >= max) invalid = true
            else partial += String.fromCharCode(byte)
          }
        }
      }
    } catch {
      if (!closing) void finish('串口读取中断，请检查设备连接后重试。')
    }
  }
  port.addEventListener('disconnect', disconnected)
  void read()
  return () => finish()
}
