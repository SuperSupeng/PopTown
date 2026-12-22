import { afterEach, expect, it, vi } from 'vitest'
import { connectTilt, serialSupported, type TiltFrame } from '../src/game/motion/tiltSerial'

afterEach(() => vi.unstubAllGlobals())

// A real readable stream exercises pending reads and lock ownership. No device
// picker, navigator port enumeration or physical serial device is used.
function harness() {
  const encoder = new TextEncoder()
  const cancel = vi.fn()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const stream = new ReadableStream<Uint8Array>({
    start(channel) {
      controller = channel
    },
    cancel,
  })
  const lockedAtClose: boolean[] = []
  const port = Object.assign(new EventTarget(), {
    readable: stream as ReadableStream<Uint8Array> | null,
    open: vi.fn(async (_options: { baudRate: number }) => {}),
    close: vi.fn(async () => {
      lockedAtClose.push(stream.locked)
    }),
  })
  Object.defineProperty(port, 'writable', {
    get() {
      throw new Error('Attempted to use the write side')
    },
  })
  const requestPort = vi.fn(async () => port)
  const getPorts = vi.fn()
  vi.stubGlobal('navigator', { serial: { requestPort, getPorts } })
  const frames: TiltFrame[] = []
  const lost = vi.fn()
  const open = () => connectTilt((f) => frames.push(f), lost)
  const send = (data: string | Uint8Array) =>
    controller.enqueue(typeof data === 'string' ? encoder.encode(data) : data)
  return { port, send, open, requestPort, getPorts, stream, controller, cancel, frames, lost, lockedAtClose }
}
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

it('detects availability without choosing a port and rejects unsupported contexts', async () => {
  vi.stubGlobal('navigator', {})
  expect(serialSupported()).toBe(false)
  await expect(connectTilt(vi.fn(), vi.fn())).rejects.toThrow('不支持')
  const h = harness()
  expect(serialSupported()).toBe(true)
  expect(h.requestPort).not.toHaveBeenCalled()
  vi.stubGlobal('isSecureContext', false)
  expect(serialSupported()).toBe(false)
  await expect(h.open()).rejects.toThrow('HTTPS')
  expect(h.requestPort).not.toHaveBeenCalled()
  expect(h.getPorts).not.toHaveBeenCalled()
})

it('opens only the user-picked port immediately at 115200 and reads fragmented LF and CRLF frames', async () => {
  const h = harness()
  const connection = h.open()
  expect(h.requestPort).toHaveBeenCalledTimes(1)
  expect(h.getPorts).not.toHaveBeenCalled()
  const close = await connection
  expect(h.port.open).toHaveBeenCalledWith({ baudRate: 115200 })
  expect(h.stream.locked).toBe(true)
  for (const char of 'PT1,-8192,-8192,1,1\r') h.send(char)
  await flush()
  expect(h.frames).toHaveLength(0)
  h.send('\nPT1,8192,0,1,0\nPT1,2')
  h.send('0,-35,0,1\r\nPT1,0,0,0,0\nPT1,20,20,0,1')
  await flush()
  expect(h.frames).toEqual([
    { x: -8192, y: -8192, a: true, b: true },
    { x: 8192, y: 0, a: true, b: false },
    { x: 20, y: -35, a: false, b: true },
    { x: 0, y: 0, a: false, b: false },
  ])
  await Promise.all([close(), close()])
  h.port.dispatchEvent(new Event('disconnect'))
  await close()
  expect(h.lost).not.toHaveBeenCalled()
  expect(h.cancel).toHaveBeenCalledTimes(1)
  expect(h.port.close).toHaveBeenCalledTimes(1)
  expect(h.lockedAtClose).toEqual([false])
})

it('discards malformed lines as a whole and recovers only at the following LF', async () => {
  const h = harness()
  const close = await h.open()
  h.send(
    [
      '',
      'booting…',
      'PT2,0,0,1,1',
      'PT1,0,0,1',
      'PT1,1,2,0,1,3',
      'PT1, 0,0,1,1',
      'PT1,1e2,0,1,0',
      'PT1,1.0,0,1,1',
      'PT1,8193,10,1,1',
      'PT1,0,-8193,0,1',
      'PT1,2,1,0,2',
      'PT1,2,1,-1,1',
      'PT1,0,0,1,1\r\r',
      'PT1,0,0,1,1\0',
      'PT1,0,0,0,1 PT1,0,0,0,1',
      '',
    ].join('\n'),
  )
  h.send(new Uint8Array([0xff]))
  h.send('PT1,1,1,1,1\n' + 'X'.repeat(100000))
  h.send('PT1,1,1,1,1\nPT1,-12,45,1,0\n')
  await flush()
  expect(h.frames).toEqual([{ x: -12, y: 45, a: true, b: false }])
  expect(h.lost).not.toHaveBeenCalled()
  await close()
})

it.each(['event', 'eof', 'error'])(
  'notifies once on %s, discards incomplete input and unlocks before closing',
  async (how) => {
    const h = harness()
    const close = await h.open()
    h.send('PT1,123,45,1,0')
    await flush()
    h.port.close.mockImplementation(async () => {
      h.lockedAtClose.push(h.stream.locked)
      throw new Error('OS already disconnected')
    })
    if (how === 'event') h.port.dispatchEvent(new Event('disconnect'))
    if (how === 'eof') h.controller.close()
    if (how === 'error') h.controller.error(new Error('I/O interrupted'))
    await flush()
    h.port.dispatchEvent(new Event('disconnect'))
    await close()
    expect(h.frames).toEqual([])
    expect(h.lost).toHaveBeenCalledTimes(1)
    expect(h.lost.mock.calls[0][0]).toMatch(/断开|中断/)
    expect(h.port.close).toHaveBeenCalledTimes(1)
    expect(h.lockedAtClose).toEqual([false])
  },
)

it('keeps dismissal and blocked picker errors local, and does not close a port it did not open', async () => {
  const h = harness()
  h.requestPort.mockRejectedValueOnce(new DOMException('none', 'NotFoundError'))
  await expect(h.open()).rejects.toThrow('未选择串口')
  h.requestPort.mockRejectedValueOnce(new DOMException('gesture', 'SecurityError'))
  await expect(h.open()).rejects.toThrow('授权')
  expect(h.port.open).not.toHaveBeenCalled()
  h.port.open.mockRejectedValueOnce(new DOMException('busy', 'InvalidStateError'))
  await expect(h.open()).rejects.toThrow('使用中')
  expect(h.port.close).not.toHaveBeenCalled()
  h.port.readable = null
  await expect(h.open()).rejects.toThrow('读取通道')
  expect(h.port.close).toHaveBeenCalledTimes(1)
  expect(h.lost).not.toHaveBeenCalled()
})

it('stops dispatching immediately on explicit close even inside a multi-frame chunk', async () => {
  const h = harness()
  const close = await connectTilt((f) => {
    h.frames.push(f)
    void close()
  }, h.lost)
  h.send('PT1,1,1,0,0\nPT1,2,2,0,0\n')
  await flush()
  await close()
  expect(h.frames).toHaveLength(1)
  expect(h.lost).not.toHaveBeenCalled()
  expect(h.lockedAtClose).toEqual([false])
})

it('drives the actual calibration and flight round from a fragmented serial stream', async () => {
  const { newWing, updateWing } = await import('../src/game/motion/wingControl')
  const { initialRound, advance } = await import('../src/game/motion/motionRound')
  const round = initialRound('pushup', 'tide', ['A', 'B', 'C', 'D'])
  const state = newWing(),
    h = harness()
  let ms = 0
  const close = await connectTilt((sample) => {
    const { value, stage } = updateWing(state, sample, (ms += 50))
    if (stage !== 3) return
    round.frame.paused = false
    for (let f = 0; f < 3; f++) advance(round, value, 1 / 60)
  }, h.lost)
  const bytes =
    'MicroPython ready\r\n' +
    [0, -410, 520, -410, 520, -410, 520].map((x) => ('PT1,' + x + ',4,0,0\n').repeat(20)).join('')
  for (let k = 0; k < bytes.length; k += 23) h.send(bytes.slice(k, k + 23))
  await flush()
  expect(state.marks).toEqual([0, -410, 520])
  expect(round.frame.score).toEqual(4)
  await close()
  expect(h.lost).not.toHaveBeenCalled()
})
