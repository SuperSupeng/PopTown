import type { MotionFrame } from './motionArt'
import { space } from '../bayIdentity'

export type Mode = MotionFrame['mode']
export type Topic = MotionFrame['theme']
export function validCards(value: unknown): number[] {
  return Array.isArray(value) ? [...new Set(value.filter((n) => Number.isInteger(n) && n >= 0 && n < 4))] : []
}

export function collectLesson(topic: Topic, index: number) {
  const key = 'poptown.lessons.' + space + '.' + topic
  let cards: number[] = []
  try {
    cards = validCards(JSON.parse(localStorage.getItem(key) || '[]'))
  } catch {
    /* allow storage-free play */
  }
  cards = validCards([...cards, index])
  try {
    localStorage.setItem(key, JSON.stringify(cards))
  } catch {
    /* the current round still works */
  }
  return cards
}

export function initialRound(mode: Mode, theme: Topic, labels: string[]) {
  const targets = labels.slice(0, 4).map((label, i) => ({
    x: 192 + i * 156,
    y: mode === 'squat' ? [88, 71, 86, 67][i] : i % 2 ? 68 : 157,
    label,
    hit: false,
  }))
  const frame: MotionFrame = {
    mode,
    theme,
    targets,
    score: 0,
    time: 0,
    height: mode === 'squat' ? 0 : 1,
    duck: 0,
    paused: true,
  }
  return { frame, low: false, armed: false, flight: 0, cooldown: 0, pulse: 0 }
}

export type Round = ReturnType<typeof initialRound>
// A collected low stamp is a completed stroke. Losing the camera or pausing
// must not make the next "rise" instruction require another downward stroke.
export function interruptRound(round: Round) {
  round.low = round.frame.mode === 'pushup' && round.frame.score % 2 === 1
  round.armed = false
  round.pulse = 0
}

// All inputs, including optional motion controllers, use the same coordinate:
// 0 = low, 1 = high. An effort is recognized once per transition. Targets
// wait for the player, so nobody has to hold a pose or keep up with a timer.
export function advance(round: Round, value: number, dt: number) {
  const f = round.frame
  if (f.paused || !Number.isFinite(value) || f.score >= f.targets.length) return
  dt = Math.min(0.06, Math.max(0, dt))
  value = Math.min(1, Math.max(0, value))
  const target = f.targets[f.score]
  f.time += dt
  round.cooldown = Math.max(0, round.cooldown - dt)
  const squat = f.mode === 'squat'
  let moved = false
  if (round.flight > 0) {
    round.flight = Math.max(0, round.flight - dt)
    const phase = 1 - round.flight / 0.78
    f.height = 3.75 * phase * (1 - phase)
  } else if (squat) {
    f.height = 0
    f.duck += (1 - value - f.duck) * (1 - Math.exp(-dt * 17))
  } else {
    f.height += (value - f.height) * (1 - Math.exp(-dt * 14))
  }
  if (value > 0.62) round.armed = true
  if (round.armed && value < 0.37 && !round.low && round.flight <= 0) {
    round.low = true
    if (!squat && f.score % 2 === 0) moved = true
  }
  if (round.low && value > 0.62) {
    round.low = false
    if (squat) {
      round.flight = 0.78
      f.duck = 0
    } else if (f.score % 2 === 1) moved = true
  }
  if (moved) round.pulse = 0.54
  if (round.pulse > 0) round.pulse = Math.max(0, round.pulse - dt)
  const active = squat ? round.flight > 0 : round.pulse > 0
  const lead = active ? 96 : 158
  const slide = Math.max(0, target.x - lead) * (1 - Math.exp(-dt * (active ? 17 : 2)))
  f.targets.forEach((t) => {
    t.x -= t.hit ? dt * 180 : slide
  })
  if (target.x > 136 || round.cooldown > 0 || !active) return
  const y = 179 - f.height * 132
  if (Math.abs(y - target.y) > 32) return
  target.hit = true
  f.score++
  round.pulse = 0
  round.cooldown = squat ? 0.72 : 0.09
  return f.score - 1
}

export function controllerHeight(pad: Pick<Gamepad, 'axes' | 'buttons'>) {
  if (pad.buttons[0]?.pressed) return 0
  const y = pad.axes[1] ?? 0
  return Math.min(1, Math.max(0, 1 - y))
}
