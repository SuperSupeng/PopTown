import type { TiltFrame } from './tiltSerial'

export const wingSteps = ['平放手柄，LED 朝上', '轻压左翼，停半秒', '轻压右翼，停半秒'] as const
export type WingKey = 'a' | 'b' | 'both'
export type WingCalibration = ReturnType<typeof newWing>
export function newWing() {
  return { marks: [] as number[], steady: [] as number[], buttons: 0, value: 0.5, last: -Infinity }
}

export const STALE_MS = 600
const sampleCount = 10

// Learn the user's actual range in three poses. This works with mirrored axes
// and controllers that have different travel to the left and to the right.
export function wingValue([mid, left, right]: number[], x: number) {
  if (![mid, left, right, x].every(Number.isFinite) || left === mid || right === mid) return 0.5
  const delta = (x - mid) * Math.sign(right - mid)
  const dx = Math.abs(delta)
  const travel = Math.abs((delta < 0 ? left : right) - mid)
  const dead = Math.min(40, travel * 0.14)
  if (dx <= dead) return 0.5
  const ratio = (dx - dead) / (travel * 0.86 - dead)
  return 0.5 + Math.sign(delta) * Math.min(1, ratio) * 0.5
}
export function updateWing(state: WingCalibration, frame: TiltFrame, now: number) {
  const { x, y, a, b } = frame
  let key: WingKey | undefined
  if (now - state.last > STALE_MS) {
    state.steady = []
    state.buttons = 0
    state.value = 0.5
  }
  state.last = now
  const held = Number(a) + 2 * Number(b)
  if (held) {
    // Emit single presses on release. A staggered A+B is a chord, not a pause
    // immediately followed by a mode change.
    state.buttons |= held
  } else if (state.buttons) {
    key = state.buttons === 3 ? 'both' : state.buttons === 1 ? 'a' : 'b'
    state.buttons = 0
  }
  if (key === 'both') {
    state.marks = []
    state.steady = []
    state.value = 0.5
  }
  const stage = state.marks.length
  if (stage < 3) {
    const [mid, left] = state.marks
    const valid =
      !held &&
      Math.abs(y) < 650 &&
      Math.abs(x) < 1100 &&
      (stage === 0
        ? Math.abs(x) <= 150
        : stage === 1
          ? Math.abs(x - mid) >= 210
          : Math.sign(x - mid) !== Math.sign(left - mid) && Math.abs(x - mid) >= 210)
    if (!valid) state.steady = []
    else {
      state.steady.push(x)
      while (Math.max(...state.steady) - Math.min(...state.steady) > 85) state.steady.shift()
      if (state.steady.length >= sampleCount) {
        state.marks.push(Math.round(state.steady.reduce((a, b) => a + b, 0) / state.steady.length))
        state.steady = []
      }
    }
  }
  if (state.marks.length === 3) state.value += (wingValue(state.marks, x) - state.value) * 0.48
  return {
    key: stage === 3 || key === 'both' ? key : undefined,
    progress: state.steady.length / sampleCount,
    stage: state.marks.length,
    value: state.value,
  }
}

// The keepsake is intentionally a design, not a record of a person's motion.
export function wingBadge(fly: boolean) {
  const pigment: Record<string, string> = {
    '.': '',
    x: '#3F314C',
    s: fly ? '#57ACD1' : '#74BB72',
    h: fly ? '#A6EDFF' : '#C3F992',
    g: '#FFCD66',
    r: '#FF7560',
    w: '#FFF7D6',
  }
  const grid = [
    '............',
    '.....xx.....',
    '....xggx....',
    'xx.xxxxxx.xx',
    'xhxxggggxxhx',
    'xhsxwxxwxshx',
    '.xsxwxxwxsx.',
    '..sxgrrgxs..',
    '...xgssgx...',
    '....xxxx....',
    '....x..x....',
    '............',
  ]
    .join('')
    .split('')
    .map((v) => pigment[v])
  return {
    title: fly ? '蓝翼号 · 飞行邮差' : '青翼号 · 浮台信使',
    text: '我用一双纸板机翼穿过了海湾。轮到你了，给它换一件外套吧！',
    data: { kind: 'beads', grid },
  }
}
