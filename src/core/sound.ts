/**
 * Opt-in Web Audio Chiptune & Cozy Lo-Fi Synthesizer for Nightbreeze Vinyl & micro-SFX.
 * 100% muted until the user explicitly presses Play! Zero audio asset files needed.
 */

export type VinylTrackId = 'harbor_lofi' | 'pixel_citypop' | 'sakura_waltz'

export type VinylTrackMeta = {
  id: VinylTrackId
  bpm: number
  title: { en: string; zh: string }
  vibe: { en: string; zh: string }
  color: string
  notes: number[]
  bass: number[]
  wave: OscillatorType
}

export const VINYL_TRACKS: readonly VinylTrackMeta[] = [
  {
    id: 'harbor_lofi',
    bpm: 84,
    title: { en: 'Harbor Sunset Lo-Fi', zh: '海湾落日 Lo-Fi' },
    vibe: { en: 'Warm electric keys & slow harbor breeze', zh: '温柔电钢与慢节拍海风' },
    color: '#F98AB9',
    notes: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66],
    bass: [130.81, 130.81, 174.61, 174.61, 164.81, 164.81, 146.83, 196.0],
    wave: 'triangle',
  },
  {
    id: 'pixel_citypop',
    bpm: 112,
    title: { en: 'Pixel City Pop 1986', zh: '像素城市流行 1986' },
    vibe: { en: 'Bright chiptune synth & neon streetwalk', zh: '元气复古合成器与霓虹漫步' },
    color: '#00B3FA',
    notes: [392.0, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 523.25],
    bass: [174.61, 196.0, 164.81, 220.0, 146.83, 196.0, 130.81, 196.0],
    wave: 'square',
  },
  {
    id: 'sakura_waltz',
    bpm: 92,
    title: { en: 'Sakura Lantern Waltz', zh: '樱花灯笼圆舞曲' },
    vibe: { en: 'Music-box chimes beneath falling petals', zh: '樱花树下的八音盒微光' },
    color: '#DFFF2F',
    notes: [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392.0],
    bass: [261.63, 220.0, 174.61, 196.0, 261.63, 220.0, 146.83, 196.0],
    wave: 'sine',
  },
] as const

class PopTownSoundEngine {
  private ctx: AudioContext | null = null
  private timer: number | null = null
  private step = 0
  private activeTrack: VinylTrackId | null = null

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  getPlayingTrack(): VinylTrackId | null {
    return this.activeTrack
  }

  playTrack(trackId: VinylTrackId) {
    const track = VINYL_TRACKS.find((t) => t.id === trackId)
    if (!track) return
    this.stopTrack()
    const ctx = this.ensureContext()
    if (!ctx) return

    this.activeTrack = trackId
    this.step = 0

    const intervalMs = Math.round((60 / track.bpm) * 500)
    const tick = () => {
      if (!this.ctx || this.activeTrack !== trackId) return
      const now = this.ctx.currentTime
      const idx = this.step % track.notes.length
      this.triggerNote(track.notes[idx], track.wave, 0.045, 0.36, now)
      if (this.step % 2 === 0) {
        this.triggerNote(track.bass[idx], 'sine', 0.055, 0.55, now)
      }
      this.step += 1
    }

    tick()
    this.timer = window.setInterval(tick, intervalMs)
  }

  stopTrack() {
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    this.activeTrack = null
  }

  playPopSfx(freq = 660) {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    this.triggerNote(freq, 'triangle', 0.06, 0.11, now)
    this.triggerNote(freq * 1.25, 'sine', 0.04, 0.14, now + 0.05)
  }

  private triggerNote(freq: number, type: OscillatorType, gainPeak: number, dur: number, startTime: number) {
    if (!this.ctx) return
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, startTime)
    gain.gain.setValueAtTime(0.0001, startTime)
    gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur)
    osc.connect(gain)
    gain.connect(this.ctx.destination)
    osc.start(startTime)
    osc.stop(startTime + dur + 0.03)
  }
}

export const soundEngine = new PopTownSoundEngine()
