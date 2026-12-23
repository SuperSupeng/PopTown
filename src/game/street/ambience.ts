import type { TimeOfDay } from '../../../shared/street'
import type { Zone } from '../../packs/districts'
import { propByKey } from '../../packs/sceneProps'
import { sites } from '../../packs/siteLayout'
import type { Point } from '../../packs/walk-map'
import type { Climate } from './climate'

// Use the same right vector as the camera. Near the listener, fade towards
// centre to avoid an abrupt left/right jump when crossing a sound source.
export function acoustics(listener: Point, source: Point, yaw: number, radius: number) {
  const dx = source.x - listener.x,
    dy = source.y - listener.y
  const distance = Math.hypot(dx, dy)
  return {
    pan: Math.max(-1, Math.min(1, (dx * Math.cos(yaw) + dy * Math.sin(yaw)) / Math.max(28, distance))),
    level: Math.max(0, 1 - distance / radius) ** 2,
  }
}

type Sound = 'wind' | 'rain' | 'water' | 'surf' | 'fire' | 'bells' | 'birds'
type Site = [sound: Sound, at: Point, radius: number]
const sources: Record<Zone, Site[]> = {
  bay: [
    ['water', sites.fountain.model, 320],
    ['surf', sites.pier.model, 570],
    ['fire', sites.camp.model, 210],
    ['bells', sites.vinyl.model, 240],
  ],
  commons: [
    ['birds', propByKey.oak.model, 550],
    ['surf', sites.library.stop, 280],
  ],
  valley: [
    ['water', propByKey.mill.model, 400],
    ['bells', sites.zen.model, 330],
    ['birds', sites.zen.stop, 560],
  ],
}

const sampleRate = 22050
// One small mono loop per timbre, generated lazily. The two low-pass
// filters separate the soft rustle of air from splashes and fire crackles.
function synth(ctx: AudioContext, kind: Sound) {
  const buffer = ctx.createBuffer(1, sampleRate * (kind === 'birds' || kind === 'bells' ? 8 : 4), sampleRate)
  const data = buffer.getChannelData(0)
  let seed = 3607,
    low = 0,
    high = 0,
    crackle = 0
  const chord = [330, 494, 659, 587, 392, 494, 440, 294]
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate
    const noise = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
    low += (noise - low) * 0.035
    high += (noise - high) * 0.4
    let value: number
    switch (kind) {
      case 'bells': {
        const u = t % 1
        const phase = 2 * Math.PI * chord[Math.floor(t)] * u
        value =
          (Math.sin(phase) + 0.3 * Math.sin(phase * 2.01)) * 0.42 * Math.exp(-4 * u) * Math.min(1, u * 80)
        break
      }
      case 'birds': {
        const u = t % 2.65,
          note = u % 0.24
        value =
          u < 0.48
            ? Math.sin(2 * Math.PI * note * (1370 + u * 1300 - note * 2200)) *
              Math.sin((Math.PI * note) / 0.24) ** 4 *
              0.22
            : 0
        break
      }
      case 'fire':
        crackle = noise > 0.997 ? 0.9 : crackle * 0.98
        value = 0.5 * low + crackle * high
        break
      case 'rain':
        value = high * 0.61 + noise * 0.13
        break
      case 'water':
        value = low + (noise - high) * (0.22 + 0.1 * Math.sin(15.7 * t))
        break
      case 'surf':
        value = (low * 1.4 + high * 0.22) * (0.65 + 0.32 * Math.sin(Math.PI * t * 0.5))
        break
      case 'wind':
        value = low * (0.7 + 0.23 * Math.sin(Math.PI * t * 0.5))
        break
    }
    data[i] = value * Math.min(1, i / 440, (data.length - i - 1) / 440)
  }
  return buffer
}

type Voice = {
  source: AudioBufferSourceNode
  gain: GainNode
  stereo: StereoPannerNode
  level: number
  pan: number
}

export class StreetAmbience {
  private ctx?: AudioContext
  private area?: Zone
  private buffers = new Map<Sound, AudioBuffer>()
  private live = new Map<Sound, Voice>()
  private onVisibility = () => {
    if (document.hidden) this.pause()
  }

  // Called directly by the sound button, never by the render loop.
  async enable() {
    if (typeof AudioContext === 'undefined') return false
    let ctx: AudioContext | undefined
    try {
      ctx = this.ctx ?? new AudioContext()
      this.ctx = ctx
      await ctx.resume()
      if (this.ctx !== ctx) return false
      if (ctx.state !== 'running' || !ctx.createStereoPanner) {
        this.disable()
        return false
      }
      globalThis.document?.addEventListener('visibilitychange', this.onVisibility)
      return true
    } catch {
      if (this.ctx === ctx) this.disable()
      return false
    }
  }

  private release(key: Sound, voice: Voice) {
    voice.source.stop()
    voice.source.disconnect()
    voice.gain.disconnect()
    voice.stereo.disconnect()
    this.live.delete(key)
  }
  pause() {
    for (const [key, voice] of this.live) this.release(key, voice)
    this.area = undefined
  }
  disable() {
    this.pause()
    this.buffers.clear()
    globalThis.document?.removeEventListener('visibilitychange', this.onVisibility)
    const ctx = this.ctx
    this.ctx = undefined
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  }

  private mix(ctx: AudioContext, kind: Sound, level: number, pan = 0) {
    let voice = this.live.get(kind)
    if (level < 0.0001) {
      if (voice) this.release(kind, voice)
      return
    }
    if (!voice) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        stereo = ctx.createStereoPanner()
      let buffer = this.buffers.get(kind)
      if (!buffer) {
        buffer = synth(ctx, kind)
        this.buffers.set(kind, buffer)
      }
      source.buffer = buffer
      source.loop = true
      gain.gain.value = 0
      stereo.pan.value = pan
      source.connect(gain)
      gain.connect(stereo)
      stereo.connect(ctx.destination)
      source.start()
      voice = { source, gain, stereo, level: 0, pan }
      this.live.set(kind, voice)
    }
    if (Math.abs(voice.level - level) > 0.00001) {
      voice.level = level
      voice.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.09)
    }
    if (Math.abs(voice.pan - pan) > 0.002) {
      voice.pan = pan
      voice.stereo.pan.setTargetAtTime(pan, ctx.currentTime, 0.06)
    }
  }

  update(
    area: Zone,
    player: Point,
    phase: TimeOfDay,
    climate: Climate | undefined,
    paused: boolean,
    yaw = 0,
  ) {
    const ctx = this.ctx
    if (!ctx) return
    if (paused || !climate || globalThis.document?.hidden || ctx.state !== 'running') {
      this.pause()
      return
    }
    if (area !== this.area) {
      this.pause()
      this.area = area
    }
    const clear = climate.weather === 'clear'
    this.mix(ctx, 'wind', climate.season === 'winter' ? 0.093 : 0.055)
    this.mix(ctx, 'rain', climate.weather === 'rain' ? 0.075 : 0)
    for (const [kind, position, radius] of sources[area]) {
      const { pan, level } = acoustics(player, position, yaw, radius)
      const silent = kind === 'birds' && (!clear || phase === 'night' || climate.season === 'winter')
      this.mix(ctx, kind, silent ? 0 : level * 0.16, pan)
    }
  }
}
