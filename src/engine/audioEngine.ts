import { EQ_FREQUENCIES, DEFAULT_FX_STATE } from '../data/themes';
import type { EQState, FXState } from '../types/music';

type PitchAudio = HTMLAudioElement & {
  preservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
  mozPreservesPitch?: boolean;
};

function createHallImpulse(ctx: AudioContext, seconds = 2.6, decay = 2.8): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      channelData[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

function makeExciterCurve(amount: number): Float32Array {
  const samples = 1024;
  const curve = new Float32Array(samples);
  const k = amount * 28;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

class LowkeyAudioEngine {
  private dspAudio: PitchAudio;
  private directAudio: PitchAudio;
  private activeMode: 'dsp' | 'direct' = 'dsp';

  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private tapeLowpass: BiquadFilterNode | null = null;
  private exciter: WaveShaperNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array | null = null;
  private timeData: Uint8Array | null = null;

  private eqState: EQState = {
    preset: 'Flat',
    bands: [0, 0, 0, 0, 0],
    replayGain: true,
    crossfadeSec: 0,
  };
  private fxState: FXState = { ...DEFAULT_FX_STATE };
  private baseVolume = 0.85;

  constructor() {
    this.dspAudio = new Audio() as PitchAudio;
    this.dspAudio.crossOrigin = 'anonymous';
    this.dspAudio.preload = 'auto';

    // Secondary non-CORS audio element for live internet radio servers that omit CORS headers
    this.directAudio = new Audio() as PitchAudio;
    this.directAudio.preload = 'none';
  }

  private ensureContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.source = this.ctx.createMediaElementSource(this.dspAudio);

    this.filters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = this.ctx!.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.1;
      f.gain.value = this.eqState.bands[idx];
      return f;
    });

    this.exciter = this.ctx.createWaveShaper();
    this.exciter.oversample = '2x';
    this.exciter.curve = makeExciterCurve(this.fxState.bassExciter);

    this.tapeLowpass = this.ctx.createBiquadFilter();
    this.tapeLowpass.type = 'lowpass';
    this.tapeLowpass.frequency.value = 20000;

    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.value = 1;

    this.wetGain = this.ctx.createGain();
    this.wetGain.gain.value = 0;

    this.convolver = this.ctx.createConvolver();
    this.convolver.buffer = createHallImpulse(this.ctx, 2.5, 2.6);

    this.masterGain = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.fftSize);

    // Chain: source -> 5 EQ bands -> exciter -> tapeLowpass -> (dry + convolver wet) -> masterGain -> analyser -> destination
    let node: AudioNode = this.source;
    for (const filter of this.filters) {
      node.connect(filter);
      node = filter;
    }
    node.connect(this.exciter);
    this.exciter.connect(this.tapeLowpass);

    this.tapeLowpass.connect(this.dryGain);
    this.dryGain.connect(this.masterGain);

    this.tapeLowpass.connect(this.convolver);
    this.convolver.connect(this.wetGain);
    this.wetGain.connect(this.masterGain);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.applyFX(this.fxState);
    this.applyGain();
  }

  private applyGain(): void {
    const normFactor = this.eqState.replayGain ? 0.88 : 1.0;
    const effective = Math.max(0, Math.min(1, this.baseVolume * normFactor));

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.04);
      this.dspAudio.volume = 1;
    } else {
      this.dspAudio.volume = effective;
    }
    this.directAudio.volume = effective;
  }

  get element(): HTMLAudioElement {
    return this.activeMode === 'direct' ? this.directAudio : this.dspAudio;
  }

  get allElements(): [HTMLAudioElement, HTMLAudioElement] {
    return [this.dspAudio, this.directAudio];
  }

  get isDirectMode(): boolean {
    return this.activeMode === 'direct';
  }

  async loadAndPlay(url: string, options: { fadeInSec?: number; forceDirect?: boolean } = {}): Promise<void> {
    const { fadeInSec = 0, forceDirect = false } = options;

    this.dspAudio.pause();
    this.directAudio.pause();

    if (forceDirect) {
      this.activeMode = 'direct';
      this.directAudio.src = url;
      this.applyGain();
      await this.directAudio.play();
      return;
    }

    this.activeMode = 'dsp';
    this.ensureContext();
    if (this.dspAudio.src !== url) {
      this.dspAudio.src = url;
    }
    this.applyPitchAndRate();

    if (fadeInSec > 0 && this.masterGain && this.ctx) {
      const target = Math.max(0.001, this.baseVolume * (this.eqState.replayGain ? 0.88 : 1.0));
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + fadeInSec);
    }

    try {
      await this.dspAudio.play();
    } catch {
      // Fallback for external streams without CORS headers
      this.dspAudio.pause();
      this.activeMode = 'direct';
      this.directAudio.src = url;
      this.applyGain();
      await this.directAudio.play();
    }
  }

  async play(): Promise<void> {
    if (this.activeMode === 'dsp') {
      this.ensureContext();
      await this.dspAudio.play();
    } else {
      await this.directAudio.play();
    }
  }

  pause(): void {
    this.dspAudio.pause();
    this.directAudio.pause();
  }

  seek(seconds: number): void {
    const el = this.element;
    if (Number.isFinite(seconds) && Number.isFinite(el.duration) && el.duration > 0) {
      el.currentTime = Math.max(0, Math.min(el.duration, seconds));
    }
  }

  setVolume(vol: number): void {
    this.baseVolume = Math.max(0, Math.min(1, vol));
    this.applyGain();
  }

  private applyPitchAndRate(): void {
    const preserve = !this.fxState.vinylPitchLink;
    this.dspAudio.preservesPitch = preserve;
    this.dspAudio.webkitPreservesPitch = preserve;
    this.dspAudio.mozPreservesPitch = preserve;
    this.dspAudio.playbackRate = this.fxState.playbackRate;
  }

  applyEQ(eq: EQState): void {
    this.eqState = eq;
    if (this.filters.length === 5 && this.ctx) {
      eq.bands.forEach((db, idx) => {
        this.filters[idx].gain.setTargetAtTime(db, this.ctx!.currentTime, 0.03);
      });
    }
    this.applyGain();
  }

  applyFX(fx: FXState): void {
    this.fxState = fx;
    this.applyPitchAndRate();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    if (this.wetGain && this.dryGain) {
      const wet = Math.max(0, Math.min(0.85, fx.reverbMix));
      this.wetGain.gain.setTargetAtTime(wet, now, 0.05);
      this.dryGain.gain.setTargetAtTime(1 - wet * 0.45, now, 0.05);
    }
    if (this.exciter) {
      this.exciter.curve = makeExciterCurve(fx.bassExciter);
    }
    if (this.tapeLowpass) {
      // 0 = 20kHz transparent, 1 = 2.8kHz warm vintage cassette roll-off
      const cutoff = 20000 - fx.tapeWarmth * 17200;
      this.tapeLowpass.frequency.setTargetAtTime(Math.max(2200, cutoff), now, 0.05);
    }
  }

  getFrequencyBars(count = 24): number[] {
    if (this.activeMode === 'direct') {
      // Gentle simulated broadcast meter for CORS-restricted live radio
      const t = performance.now() / 180;
      return Array.from({ length: count }, (_, i) => {
        const wave = 0.28 + 0.24 * Math.sin(t + i * 0.55) + 0.14 * Math.cos(t * 1.4 - i * 0.3);
        return Math.max(0.08, Math.min(0.88, wave));
      });
    }
    if (!this.analyser || !this.freqData) return new Array(count).fill(0);
    this.analyser.getByteFrequencyData(this.freqData);
    const bars: number[] = [];
    const step = Math.max(1, Math.floor((this.freqData.length * 0.72) / count));
    for (let i = 0; i < count; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) {
        sum += this.freqData[Math.min(this.freqData.length - 1, i * step + j)] || 0;
      }
      bars.push(sum / (step * 255));
    }
    return bars;
  }

  getTimeDomainSamples(): number[] {
    if (!this.analyser || !this.timeData || this.activeMode === 'direct') {
      const t = performance.now() / 220;
      return Array.from({ length: 96 }, (_, i) => Math.sin(t + i * 0.22) * 0.25);
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    const out: number[] = [];
    const step = Math.max(1, Math.floor(this.timeData.length / 96));
    for (let i = 0; i < 96; i++) {
      const raw = this.timeData[Math.min(this.timeData.length - 1, i * step)] ?? 128;
      out.push((raw - 128) / 128);
    }
    return out;
  }
}

export const audioEngine = new LowkeyAudioEngine();
