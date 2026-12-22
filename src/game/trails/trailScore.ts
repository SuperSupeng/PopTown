// One score is two bars. Only note numbers travel between the record shop,
// stage and campfire. The audio graph and microphone samples remain local.
export type Venue = 'vinyl' | 'stage' | 'camp'
export type Part = 'notes' | 'beat' | 'harmony'
export type Score = Record<Part, number[]> & {
  kind: 'melody'
  bpm: number
  tone: 'record' | 'stage' | 'camp'
}

export const bars = 16
export const silent = () => Array<number>(bars).fill(0)
const scale = [0, 2, 4, 5, 7, 9, 11, 12]
export const interval = (n: number) => 30000 / n
export const pitch = (n: number) => 440 * 2 ** ((scale[n - 1] - 9) / 12)

export function accompaniment(notes: number[], part: Part) {
  if (part === 'beat') return [1, 0, 3, 0, 2, 0, 3, 3, 1, 0, 1, 0, 2, 3, 0, 3]
  if (part === 'notes') return [1, 0, 3, 5, 6, 5, 3, 0, 5, 0, 3, 2, 3, 0, 1, 0]
  return notes.map((note, i) => (i % 2 || !note ? 0 : note < 6 ? note + 2 : note - 2))
}

export function scoreFor(site: Venue, input?: Record<string, unknown>): Score {
  const read = (key: Part) => {
    const layer = input?.[key]
    if (!Array.isArray(layer)) return silent()
    return silent().map((_, i) => {
      const v = layer[i]
      return Number.isInteger(v) && v >= 0 && v <= (key === 'beat' ? 3 : 8) ? v : 0
    })
  }
  const score: Score = {
    kind: 'melody',
    notes: read('notes'),
    beat: read('beat'),
    harmony: read('harmony'),
    tone: site === 'vinyl' ? 'record' : site,
    bpm:
      typeof input?.bpm === 'number' && Number.isFinite(input.bpm)
        ? Math.max(64, Math.min(136, Math.round(input.bpm)))
        : site === 'camp'
          ? 76
          : site === 'stage'
            ? 110
            : 96,
  }
  if (!score.notes.some(Boolean) && !score.beat.some(Boolean) && !score.harmony.some(Boolean)) {
    score.notes = accompaniment([], 'notes')
    if (input) {
      // Different non-musical keepsakes inspire different pentatonic phrases.
      const motif = JSON.stringify(input)
      let state = 0
      for (const ch of motif) state = (state * 31 + ch.charCodeAt(0)) >>> 0
      score.notes = score.notes.map((note, i) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        return i === 14 ? 1 : note ? [1, 2, 3, 5, 6, 8][state % 6] : 0
      })
    }
    if (site === 'stage') score.beat = accompaniment(score.notes, 'beat')
    if (site === 'camp') score.harmony = accompaniment(score.notes, 'harmony')
  }
  return score
}

// Normalized autocorrelation, selecting the first strong period to avoid
// interpreting two periods of one sustained note as an octave below.
export function humNote(samples: Float32Array, rate: number) {
  const count = samples.length >> 1
  let energy = 0
  for (let i = 0; i < count; i++) energy += samples[i] ** 2
  if (energy / count < 0.00009) return 0
  const maxLag = Math.min(Math.ceil(rate / 74), count - 1)
  let previous = 0,
    lag = 0,
    best = 0,
    foundTrough = false
  for (let t = Math.floor(rate / 730); t <= maxLag; t++) {
    let cross = 0,
      other = 0
    for (let i = 0; i < count; i += 2) {
      cross += samples[i] * samples[i + t]
      other += samples[i + t] ** 2
    }
    const similarity = (2 * cross) / (energy * 0.5 + other)
    if (similarity < 0.6) foundTrough = true
    if (!foundTrough) continue
    if (previous > 0.8 && previous > similarity) {
      lag = t - 1
      break
    }
    if (similarity > best) {
      best = similarity
      lag = t
    }
    previous = similarity
  }
  if (best < 0.74 || !lag) return 0
  let tone = 12 * Math.log2(rate / lag / pitch(1))
  while (tone < -0.5) tone += 12
  while (tone > 12.5) tone -= 12
  let nearest = 0
  for (let i = 1; i < scale.length; i++) if (Math.abs(tone - scale[i]) < Math.abs(tone - scale[nearest])) nearest = i
  return nearest + 1
}

export function sound(ctx: AudioContext, score: Score, part: Part, n: number, at = ctx.currentTime) {
  if (!n) return
  const env = ctx.createGain()
  env.connect(ctx.destination)
  env.gain.setValueAtTime(0, at)
  const drum = part === 'beat'
  const duration = drum ? [0, 0.22, 0.13, 0.055][n] : score.tone === 'camp' ? 0.9 : 0.49
  env.gain.linearRampToValueAtTime(drum ? 0.12 : 0.095, at + 0.009)
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  if (drum && n > 1) {
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
    const channel = noise.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    filter.type = n === 2 ? 'bandpass' : 'highpass'
    filter.frequency.value = n === 2 ? 1450 : 5700
    source.buffer = noise
    source.connect(filter).connect(env)
    source.start(at)
    return
  }
  const osc = ctx.createOscillator()
  osc.type = drum || score.tone === 'camp' || part === 'harmony' ? 'sine' : 'triangle'
  osc.frequency.setValueAtTime(drum ? 155 : pitch(n) * (part === 'harmony' ? 0.5 : 1), at)
  if (drum) osc.frequency.exponentialRampToValueAtTime(46, at + 0.16)
  osc.connect(env)
  osc.start(at)
  osc.stop(at + duration)
}
