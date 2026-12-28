/**
 * Intimate procedural Solo Felt-Piano Web Audio engine:
 * Inspired by the gentle, nostalgic, water-still solo piano atmosphere of
 * "In the Pool" (composed as an original felt-piano piece with soft wooden
 * hammer transients, warm harmonic decay, breathing rubato spacing, and
 * spacious quiet room reverb — no harsh synths or loud chimes).
 */

interface PianoNote {
  time: number;     // seconds from phrase start
  midi: number;     // MIDI pitch
  vel: number;      // 0..1 softness
  dur: number;      // sustain duration in seconds
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Original tender solo felt-piano sequence synced to the 16.5s spell timeline:
 * Key of D major / B minor — warm, fragile, suspended maj7/add9 voicings
 * evoking stillness beside sunset water as blossoms quietly open.
 */
const OPENING_SCORE: PianoNote[] = [
  // Act I (0.0 – 4.0s): quiet single-hand reflections over a warm low root
  { time: 0.2, midi: 50, vel: 0.34, dur: 4.5 }, // D3
  { time: 0.65, midi: 66, vel: 0.28, dur: 3.6 }, // F#4
  { time: 1.35, midi: 69, vel: 0.30, dur: 3.4 }, // A4
  { time: 2.05, midi: 73, vel: 0.32, dur: 3.5 }, // C#5
  { time: 2.9, midi: 71, vel: 0.26, dur: 3.0 }, // B4
  { time: 3.45, midi: 69, vel: 0.24, dur: 2.8 }, // A4

  // Act II (4.0 – 7.5s): Bm9 arpeggio swelling gently as runes awaken
  { time: 4.05, midi: 47, vel: 0.38, dur: 4.2 }, // B2
  { time: 4.35, midi: 54, vel: 0.26, dur: 3.5 }, // F#3
  { time: 4.75, midi: 62, vel: 0.30, dur: 3.4 }, // D4
  { time: 5.2, midi: 69, vel: 0.34, dur: 3.2 }, // A4
  { time: 5.75, midi: 73, vel: 0.36, dur: 3.4 }, // C#5
  { time: 6.35, midi: 74, vel: 0.38, dur: 3.6 }, // D5
  { time: 6.95, midi: 76, vel: 0.32, dur: 3.0 }, // E5

  // Act III (7.5 – 12.6s): Gmaj9 → A6sus4 blooming upward across the valley
  { time: 7.55, midi: 43, vel: 0.44, dur: 4.8 }, // G2
  { time: 7.72, midi: 50, vel: 0.32, dur: 4.4 }, // D3
  { time: 7.9, midi: 59, vel: 0.34, dur: 4.2 }, // B3
  { time: 8.2, midi: 66, vel: 0.36, dur: 3.8 }, // F#4
  { time: 8.55, midi: 71, vel: 0.38, dur: 3.6 }, // B4
  { time: 8.95, midi: 74, vel: 0.40, dur: 3.4 }, // D5
  { time: 9.45, midi: 78, vel: 0.38, dur: 3.8 }, // F#5
  { time: 9.95, midi: 76, vel: 0.32, dur: 3.2 }, // E5

  { time: 10.35, midi: 45, vel: 0.40, dur: 4.4 }, // A2
  { time: 10.65, midi: 52, vel: 0.30, dur: 3.8 }, // E3
  { time: 11.0, midi: 62, vel: 0.34, dur: 3.6 }, // D4
  { time: 11.35, midi: 66, vel: 0.36, dur: 3.6 }, // F#4
  { time: 11.75, midi: 73, vel: 0.36, dur: 3.4 }, // C#5
  { time: 12.15, midi: 74, vel: 0.38, dur: 3.6 }, // D5

  // Act IV (12.6 – 16.5s): Tender suspended Dmaj9 reveal landing
  { time: 12.65, midi: 38, vel: 0.46, dur: 6.0 }, // D2
  { time: 12.82, midi: 50, vel: 0.36, dur: 5.5 }, // D3
  { time: 12.98, midi: 57, vel: 0.34, dur: 5.2 }, // A3
  { time: 13.15, midi: 64, vel: 0.36, dur: 5.0 }, // E4
  { time: 13.38, midi: 66, vel: 0.40, dur: 5.2 }, // F#4
  { time: 13.85, midi: 73, vel: 0.34, dur: 4.4 }, // C#5
  { time: 14.55, midi: 74, vel: 0.36, dur: 4.6 }, // D5
  { time: 15.35, midi: 69, vel: 0.28, dur: 4.2 }, // A4
];

// Serene looping ambient felt-piano nocturne after the reveal settles
const LOOP_DURATION = 16.0;
const LOOP_SCORE: PianoNote[] = [
  // Bar 1: Gmaj9
  { time: 0.2, midi: 43, vel: 0.32, dur: 4.5 },
  { time: 0.65, midi: 54, vel: 0.24, dur: 4.0 },
  { time: 1.25, midi: 62, vel: 0.26, dur: 3.8 },
  { time: 1.9, midi: 69, vel: 0.28, dur: 3.6 },
  { time: 2.75, midi: 66, vel: 0.24, dur: 3.2 },

  // Bar 2: A6sus4
  { time: 4.2, midi: 45, vel: 0.32, dur: 4.5 },
  { time: 4.7, midi: 57, vel: 0.24, dur: 3.8 },
  { time: 5.3, midi: 64, vel: 0.26, dur: 3.6 },
  { time: 6.1, midi: 66, vel: 0.28, dur: 3.6 },
  { time: 6.95, midi: 69, vel: 0.24, dur: 3.2 },

  // Bar 3: Bm9
  { time: 8.2, midi: 47, vel: 0.30, dur: 4.6 },
  { time: 8.75, midi: 54, vel: 0.24, dur: 3.8 },
  { time: 9.45, midi: 62, vel: 0.26, dur: 3.6 },
  { time: 10.2, midi: 69, vel: 0.28, dur: 3.6 },
  { time: 11.05, midi: 73, vel: 0.26, dur: 3.4 },

  // Bar 4: Dmaj9 resolving softly
  { time: 12.2, midi: 50, vel: 0.34, dur: 5.0 },
  { time: 12.7, midi: 57, vel: 0.24, dur: 4.4 },
  { time: 13.35, midi: 64, vel: 0.26, dur: 4.2 },
  { time: 14.1, midi: 66, vel: 0.28, dur: 4.0 },
  { time: 14.9, midi: 69, vel: 0.22, dur: 3.6 },
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private hammerBuffer: AudioBuffer | null = null;
  private isMuted = false;
  private started = false;
  private playedIndices = new Set<number>();
  private loopTimer = 0;

  public unlockAndStart(): void {
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.resetTimelineCues();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.isMuted ? 0 : 0.85, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    // Intimate warm wooden-room reverb tail
    this.reverbNode = this.createReverb(ctx, 3.6, 2.3);
    const reverbMix = ctx.createGain();
    reverbMix.gain.value = 0.44;
    this.reverbNode.connect(reverbMix);
    reverbMix.connect(master);

    // Pre-generate tiny soft felt hammer transient noise buffer
    this.hammerBuffer = this.createHammerNoiseBuffer(ctx);

    this.startMeadowBreeze(ctx, master);
    this.started = true;
    this.resetTimelineCues();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.08);
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public resetTimelineCues(): void {
    this.playedIndices.clear();
    if (this.loopTimer) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = 0;
    }
  }

  public updateTimeline(elapsed: number, phase: string): void {
    if (!this.ctx || !this.started || this.ctx.state !== 'running') return;

    if (this.windGain) {
      const targetWind = phase === 'bloom' ? 0.011 : phase === 'circle' ? 0.008 : 0.005;
      this.windGain.gain.setTargetAtTime(targetWind, this.ctx.currentTime, 0.6);
    }

    if (phase === 'idle') return;

    for (let i = 0; i < OPENING_SCORE.length; i++) {
      if (elapsed >= OPENING_SCORE[i].time && !this.playedIndices.has(i)) {
        this.playedIndices.add(i);
        const n = OPENING_SCORE[i];
        this.playFeltPianoNote(n.midi, n.vel, n.dur);
      }
    }

    // Start serene looping piano nocturne once the reveal settles
    if (phase === 'reveal' && elapsed >= 16.4 && !this.loopTimer) {
      this.scheduleLoopPhrase();
      this.loopTimer = window.setInterval(() => {
        if (this.ctx && this.ctx.state === 'running') {
          this.scheduleLoopPhrase();
        }
      }, LOOP_DURATION * 1000);
    }
  }

  private scheduleLoopPhrase(): void {
    if (!this.ctx) return;
    LOOP_SCORE.forEach((n) => {
      this.playFeltPianoNote(n.midi, n.vel, n.dur, n.time);
    });
  }

  /**
   * Warm solo felt-piano synthesizer:
   * - Soft fundamental + slightly detuned unison string + gentle 2nd/3rd harmonics
   * - Muted felt hammer thump noise burst
   * - Velocity-sensitive low-pass filter closing smoothly during sustain
   */
  private playFeltPianoNote(midi: number, velocity: number, duration: number, delay = 0): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const freq = midiToFreq(midi);
    const vol = velocity * 0.28;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, start);
    noteGain.gain.linearRampToValueAtTime(vol, start + 0.016);
    noteGain.gain.exponentialRampToValueAtTime(vol * 0.56, start + 0.28);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const openCutoff = Math.min(2600, freq * (2.6 + velocity * 2.2));
    const closedCutoff = Math.max(240, freq * 1.45);
    toneFilter.frequency.setValueAtTime(openCutoff, start);
    toneFilter.frequency.exponentialRampToValueAtTime(closedCutoff, start + duration * 0.8);
    toneFilter.Q.value = 0.6;

    // Slight stereo spread across the keyboard (low keys left, high keys right)
    const pan = Math.max(-0.55, Math.min(0.55, (midi - 62) / 36));
    let outputNode: AudioNode = noteGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, start);
      noteGain.connect(panner);
      outputNode = panner;
    }

    toneFilter.connect(noteGain);
    outputNode.connect(this.masterGain);
    if (this.reverbNode) outputNode.connect(this.reverbNode);

    // 1. Primary felt-piano fundamental sine
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, start);
    osc1.connect(toneFilter);

    // 2. Slightly detuned unison string for warm acoustic shimmer
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq, start);
    osc2.detune.setValueAtTime(2.2, start);
    const g2 = ctx.createGain();
    g2.gain.value = 0.26;
    osc2.connect(g2);
    g2.connect(toneFilter);

    // 3. Soft 2nd harmonic (warms mid-range without metallic harshness)
    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 2.002, start);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.18, start);
    g3.gain.exponentialRampToValueAtTime(0.01, start + Math.min(duration, 1.4));
    osc3.connect(g3);
    g3.connect(toneFilter);

    // 4. Delicate muted felt hammer transient burst
    if (this.hammerBuffer) {
      const hammer = ctx.createBufferSource();
      hammer.buffer = this.hammerBuffer;
      const hFilter = ctx.createBiquadFilter();
      hFilter.type = 'lowpass';
      hFilter.frequency.setValueAtTime(650 + velocity * 700, start);
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(vol * 0.09, start);
      hGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.026);
      hammer.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(noteGain);
      hammer.start(start);
      hammer.stop(start + 0.045);
    }

    const stopAt = start + duration + 0.08;
    osc1.start(start);
    osc2.start(start);
    osc3.start(start);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  private createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.045);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    }
    return buf;
  }

  private startMeadowBreeze(ctx: AudioContext, dest: AudioNode): void {
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      channel[i] = (b0 + b1 + b2 + white * 0.018) * 0.55;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.5;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.1;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.value = 0.005;
    this.windGain = gain;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    noise.start();
    lfo.start();
  }

  private createReverb(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  public dispose(): void {
    if (this.loopTimer) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = 0;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
