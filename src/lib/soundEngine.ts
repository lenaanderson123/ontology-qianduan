/**
 * Studio-Grade Celesta / Soft Rhodes UI Sound Engine
 * - Procedural silky stereo convolution reverb (zero external .wav files!)
 * - Subtle stereo panning gliding softly across stages 01 → 09
 * - Warm electric-piano harmonic decay (no drone hum, no harsh blips)
 * - Dreamy Cmaj9 / Fmaj9 arpeggio when the climax funnel card flashes
 */

const CELESTA_NOTES = [
  523.25, // 01 C5
  587.33, // 02 D5
  659.25, // 03 E5
  783.99, // 04 G5
  880.00, // 05 A5
  987.77, // 06 B5
  1046.50, // 07 C6
  1174.66, // 08 D6
  1318.51, // 09 E6
];

function createSilkyReverb(ctx: AudioContext, seconds = 1.65): ConvolverNode {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 2.8);
      // Soft filtered white noise -> lush airy hall tail
      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env * 0.65;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = impulse;
  return conv;
}

class TelemetrySoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private enabled = true;
  private lastTickAt = 0;

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = this.enabled ? 0.8 : 0.0001;
      master.connect(ctx.destination);

      const dry = ctx.createGain();
      dry.gain.value = 0.72;
      dry.connect(master);

      const wet = ctx.createGain();
      wet.gain.value = 0.42;
      const reverb = createSilkyReverb(ctx, 1.55);
      wet.connect(reverb);
      reverb.connect(master);

      this.ctx = ctx;
      this.masterGain = master;
      this.dryGain = dry;
      this.wetGain = wet;
    }
    return this.ctx;
  }

  private playBell(
    freq: number,
    delaySec: number,
    durSec: number,
    volume: number,
    pan = 0
  ) {
    if (!this.enabled || !this.ctx || !this.dryGain || !this.wetGain || this.ctx.state !== 'running') {
      return;
    }
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delaySec;

    // Gentle stereo placement (falls back cleanly if StereoPanner unsupported)
    const out: AudioNode = ctx.createStereoPanner
      ? (() => {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(Math.max(-0.7, Math.min(0.7, pan)), t0);
          p.connect(this.dryGain!);
          p.connect(this.wetGain!);
          return p;
        })()
      : this.dryGain;

    // 1) Warm sine fundamental body
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(freq, t0);
    bodyGain.gain.setValueAtTime(0.0001, t0);
    bodyGain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    body.connect(bodyGain);
    bodyGain.connect(out);

    // 2) Delicate sparkling celesta 2nd harmonic (decays faster for natural bell warmth!)
    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 2, t0);
    bellGain.gain.setValueAtTime(0.0001, t0);
    bellGain.gain.linearRampToValueAtTime(volume * 0.28, t0 + 0.008);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec * 0.42);
    bell.connect(bellGain);
    bellGain.connect(out);

    // 3) Subtle glassy shimmer 3rd harmonic whisper
    const glint = ctx.createOscillator();
    const glintGain = ctx.createGain();
    glint.type = 'sine';
    glint.frequency.setValueAtTime(freq * 3, t0);
    glintGain.gain.setValueAtTime(0.0001, t0);
    glintGain.gain.linearRampToValueAtTime(volume * 0.08, t0 + 0.006);
    glintGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec * 0.2);
    glint.connect(glintGain);
    glintGain.connect(out);

    body.start(t0);
    bell.start(t0);
    glint.start(t0);
    body.stop(t0 + durSec + 0.04);
    bell.stop(t0 + durSec + 0.04);
    glint.stop(t0 + durSec + 0.04);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on) this.unlock();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(on ? 0.8 : 0.0001, now, 0.05);
    }
  }

  setPlaying(_isPlaying: boolean) {
    // Pure silence between chimes — clean, airy, and restful
  }

  isEnabled() {
    return this.enabled;
  }

  unlock() {
    const ctx = this.ensureGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  /** Silky celesta note gliding subtly left-to-right across stages 01–09 */
  playStageTick(stageIdx: number, isBlocked = false) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastTickAt < 0.09) return;
    this.lastTickAt = now;

    const pan = ((stageIdx / 8) * 1.1) - 0.55;
    if (isBlocked) {
      // Soft velvety low minor third warning chime
      this.playBell(329.63, 0, 0.45, 0.06, pan);
      this.playBell(261.63, 0.14, 0.58, 0.055, pan);
      return;
    }

    const hz = CELESTA_NOTES[stageIdx % CELESTA_NOTES.length] || 659.25;
    this.playBell(hz, 0, 0.82, 0.058, pan);
  }

  /** Crisp tiny crystal dew-drop tap */
  playClick() {
    this.playBell(1318.51, 0, 0.14, 0.032, 0);
  }

  /** Friendly gentle rising fifth chime when tracing a fault */
  playSearchLaunch() {
    this.playBell(523.25, 0, 0.52, 0.052, -0.2);
    this.playBell(783.99, 0.08, 0.72, 0.052, 0.2);
  }

  /** Dreamy shimmering Cmaj9 harp arpeggio on the climax funnel card */
  playFunnelClimax() {
    const notes: Array<[number, number]> = [
      [523.25, -0.35],
      [659.25, -0.18],
      [783.99, 0.0],
      [987.77, 0.18],
      [1174.66, 0.35],
    ];
    notes.forEach(([hz, pan], i) => {
      this.playBell(hz, i * 0.06, 1.25, 0.042, pan);
    });
  }
}

export const soundEngine = new TelemetrySoundEngine();
