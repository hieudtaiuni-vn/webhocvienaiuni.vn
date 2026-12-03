/**
 * PROCEDURAL 4-LAYER WEB AUDIO API SPACE FLIGHT SOUND ENGINE — AIUNI (aiuni.edu.vn)
 * - 0 KB external audio files, 100% copyright-free, zero latency
 * - Layer 1: Cosmic Ambient Pad (Dadd9 breathing LFO lowpass, Interstellar-style)
 * - Layer 2: Reactive RS-25 Shuttle Engine Thrust Rumble (modulated by shuttle velocity)
 * - Layer 3: Interactive SFX (Planet chapter chime, 180° U-turn whoosh, ISS Docking Lock, Airlock Entry)
 * - Layer 4: Autoplay-safe gesture unlock + 1-tap Mute/Unmute toggle (sessionStorage)
 */

const MUTE_KEY = 'aiuni-space-audio-muted';

// Pentatonic / Lydian cosmic scale ascending across the 13 chapters
const CHAPTER_NOTES = [
  293.66, // D4  (0: Intro)
  329.63, // E4  (1: Milky Way)
  369.99, // F#4 (2: Sun)
  440.00, // A4  (3: Mercury)
  493.88, // B4  (4: Venus)
  554.37, // C#5 (5: Mars)
  587.33, // D5  (6: Jupiter)
  659.25, // E5  (7: Saturn)
  739.99, // F#5 (8: Uranus)
  880.00, // A5  (9: Neptune)
  987.77, // B5  (10: Moon)
  1108.73, // C#6 (11: Earth)
  1174.66, // D6  (12: ISS Docked)
];

class SpaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private started = false;
  private active = false;
  private muted = false;

  constructor() {
    try {
      this.muted = sessionStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): boolean {
    this.muted = mute;
    try {
      sessionStorage.setItem(MUTE_KEY, mute ? '1' : '0');
    } catch { /* ignore */ }
    if (!mute) {
      this.unlock();
      if (this.active) this.fadeInFlight();
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
    return this.muted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  private createBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.2;
    }
    return buffer;
  }

  /** Unlocks/creates AudioContext safely inside a user gesture */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const now = this.ctx.currentTime;

      // Master bus with gentle limiter
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, now);
      comp.ratio.setValueAtTime(4, now);
      comp.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, now);
      this.masterGain.connect(comp);

      this.noiseBuffer = this.createBrownNoiseBuffer(this.ctx);

      // LAYER 1: Cosmic Ambient Pad (D2 + A2 + E3 + F#3 breathing through slow LFO lowpass)
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(460, now);
      padFilter.Q.setValueAtTime(0.8, now);

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.075, now);
      lfoGain.gain.setValueAtTime(210, now);
      lfo.connect(lfoGain);
      lfoGain.connect(padFilter.frequency);
      lfo.start(now);

      this.padGain = this.ctx.createGain();
      this.padGain.gain.setValueAtTime(0, now);
      padFilter.connect(this.padGain);
      this.padGain.connect(this.masterGain);

      const padVoices: [number, OscillatorType, number, number][] = [
        [73.42, 'sine', 0, 0.34],       // D2 warm sub
        [110.0, 'triangle', -4, 0.16],  // A2 fifth
        [164.81, 'sine', 5, 0.14],      // E3 add9 shimmer
        [185.0, 'triangle', -6, 0.08],  // F#3 warm major color
        [293.66, 'sine', 3, 0.06],      // D4 airy high overtone
      ];
      for (const [freq, type, detune, vol] of padVoices) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(detune, now);
        g.gain.setValueAtTime(vol, now);
        osc.connect(g);
        g.connect(padFilter);
        osc.start(now);
      }

      // LAYER 2: Reactive RS-25 Shuttle Engine Thrust Rumble
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      noiseSrc.loop = true;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setValueAtTime(110, now);
      this.engineFilter.Q.setValueAtTime(1.4, now);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0, now);

      noiseSrc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      noiseSrc.start(now);

      this.started = true;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => { /* ignore */ });
    }
    if (this.active && !this.muted && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.68, this.ctx.currentTime, 0.5);
    }
  }

  public fadeInFlight(): void {
    this.active = true;
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => { /* ignore */ });
    }
    this.masterGain.gain.setTargetAtTime(0.68, this.ctx.currentTime, 0.6);
  }

  public fadeOutToStation(): void {
    this.active = false;
    if (!this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.45);
  }

  /** Smoothly modulates pad + RS-25 thruster rumble ONLY while shuttle is moving; silences cleanly when stopped */
  public setFlightState(speed: number, turning: boolean, docked: boolean): void {
    if (!this.started || !this.ctx || !this.padGain || !this.engineGain || !this.engineFilter || this.muted || !this.active) return;
    const now = this.ctx.currentTime;
    const moving = !docked && (turning || speed > 0.0015);
    const motion = !moving ? 0 : turning ? 0.85 : Math.min(1, speed * 9);

    if (moving) {
      const targetPad = 0.07 + motion * 0.12;
      const targetEngine = 0.02 + motion * 0.16;
      const targetFreq = 100 + motion * 240;
      this.padGain.gain.setTargetAtTime(targetPad, now, 0.18);
      this.engineGain.gain.setTargetAtTime(targetEngine, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
    } else {
      // Fade both ambient pad and engine completely to 0 when stationary or docked
      this.padGain.gain.setTargetAtTime(0, now, 0.28);
      this.engineGain.gain.setTargetAtTime(0, now, 0.22);
      this.engineFilter.frequency.setTargetAtTime(90, now, 0.22);
    }
  }

  /** Soft crystalline chime on each planet chapter transition */
  public playChapterChime(chapterIdx: number): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted || !this.active) return;
    const now = this.ctx.currentTime;
    const freq = CHAPTER_NOTES[Math.min(CHAPTER_NOTES.length - 1, Math.max(0, chapterIdx))];

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.5, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.055, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    osc.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.5);
    osc2.stop(now + 1.5);
  }

  /** Sweeping bandpass whoosh during physical 180-degree banking U-turn */
  public playUTurnWhoosh(): void {
    if (!this.started || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted || !this.active) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.4, now);
    filter.frequency.setValueAtTime(170, now);
    filter.frequency.exponentialRampToValueAtTime(860, now + 0.55);
    filter.frequency.exponentialRampToValueAtTime(190, now + 1.15);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.25);
  }

  /** Warm 2-note docking lock confirmation when shuttle reaches 100% at ISS */
  public playDockLock(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted || !this.active) return;
    const now = this.ctx.currentTime;
    const notes = [440, 587.33]; // A4 -> D5
    notes.forEach((f, idx) => {
      const t0 = now + idx * 0.16;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 1.25);
    });
  }

  /** Pressurized airlock whoosh when pressing SPACE to enter StationHub, followed by smooth fade-out */
  public playAirlockEnter(): void {
    if (!this.started || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      this.fadeOutToStation();
      return;
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.6, now);
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.85);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.95);

    window.setTimeout(() => this.fadeOutToStation(), 350);
  }
}

export const spaceAudio = new SpaceAudioEngine();
