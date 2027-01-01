import { EQ_FREQUENCIES } from '../data/themes';
import type { EQState } from '../types/music';

class LowkeyAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array | null = null;
  private eqState: EQState = {
    preset: 'Flat',
    bands: [0, 0, 0, 0, 0],
    replayGain: true,
    crossfadeSec: 0,
  };
  private baseVolume = 0.85;

  constructor() {
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'auto';
  }

  private ensureContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.source = this.ctx.createMediaElementSource(this.audio);
    this.gainNode = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.filters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = this.ctx!.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.1;
      f.gain.value = this.eqState.bands[idx];
      return f;
    });

    let node: AudioNode = this.source;
    for (const filter of this.filters) {
      node.connect(filter);
      node = filter;
    }
    node.connect(this.gainNode);
    this.gainNode.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.applyGain();
  }

  private applyGain(): void {
    const normFactor = this.eqState.replayGain ? 0.88 : 1.0;
    const effective = Math.max(0, Math.min(1, this.baseVolume * normFactor));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.04);
      this.audio.volume = 1;
    } else {
      this.audio.volume = effective;
    }
  }

  get element(): HTMLAudioElement {
    return this.audio;
  }

  async loadAndPlay(url: string, fadeInSec = 0): Promise<void> {
    this.ensureContext();
    if (this.audio.src !== url) {
      this.audio.src = url;
    }
    if (fadeInSec > 0 && this.gainNode && this.ctx) {
      const target = Math.max(0.001, this.baseVolume * (this.eqState.replayGain ? 0.88 : 1.0));
      this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
      this.gainNode.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.gainNode.gain.linearRampToValueAtTime(target, this.ctx.currentTime + fadeInSec);
    }
    await this.audio.play();
  }

  async play(): Promise<void> {
    this.ensureContext();
    await this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  seek(seconds: number): void {
    if (Number.isFinite(seconds)) {
      this.audio.currentTime = Math.max(0, Math.min(this.audio.duration || seconds, seconds));
    }
  }

  setVolume(vol: number): void {
    this.baseVolume = Math.max(0, Math.min(1, vol));
    this.applyGain();
  }

  setPlaybackRate(rate: number): void {
    this.audio.playbackRate = rate;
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

  getFrequencyBars(count = 24): number[] {
    if (!this.analyser || !this.freqData) {
      return new Array(count).fill(0);
    }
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
}

export const audioEngine = new LowkeyAudioEngine();
