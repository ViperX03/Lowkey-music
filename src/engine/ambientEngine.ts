import type { AmbientState } from '../types/music';

interface LayerNodes {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

class AmbientSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private layers: Partial<Record<keyof AmbientState, LayerNodes>> = {};

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    return this.ctx;
  }

  private buildLayer(kind: keyof AmbientState, ctx: AudioContext): LayerNodes {
    const sr = ctx.sampleRate;
    const len = sr * 4; // 4-second seamless loop
    const buf = ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (kind === 'brownNoise') {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        } else if (kind === 'rain') {
          // Pink-ish filtered noise with occasional droplet transients
          lastOut = 0.86 * lastOut + 0.14 * white;
          const drop = Math.random() > 0.9982 ? (Math.random() * 0.9 - 0.45) : 0;
          data[i] = lastOut * 1.4 + drop;
        } else if (kind === 'vinyl') {
          // Subtle dust crackle + warm surface floor
          const pop = Math.random() > 0.99935 ? (Math.random() * 1.5 - 0.75) : 0;
          const tick = Math.random() > 0.996 ? (Math.random() * 0.25 - 0.125) : 0;
          data[i] = white * 0.025 + pop + tick;
        } else {
          // Tape hiss
          data[i] = white * 0.22;
        }
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (kind === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.55;
    } else if (kind === 'vinyl') {
      filter.type = 'highpass';
      filter.frequency.value = 650;
    } else if (kind === 'tapeHiss') {
      filter.type = 'bandpass';
      filter.frequency.value = 4600;
      filter.Q.value = 0.9;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
    }

    const gain = ctx.createGain();
    gain.gain.value = 0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    return { source, gain };
  }

  apply(state: AmbientState): void {
    const anyActive =
      state.rain > 0.01 || state.vinyl > 0.01 || state.tapeHiss > 0.01 || state.brownNoise > 0.01;
    if (!anyActive && !this.ctx) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const maxGains: Record<keyof AmbientState, number> = {
      rain: 0.34,
      vinyl: 0.26,
      tapeHiss: 0.14,
      brownNoise: 0.36,
    };

    (Object.keys(state) as Array<keyof AmbientState>).forEach((key) => {
      const level = state[key];
      if (level > 0.005 && !this.layers[key]) {
        this.layers[key] = this.buildLayer(key, ctx);
      }
      const node = this.layers[key];
      if (node) {
        node.gain.gain.setTargetAtTime(level * maxGains[key], ctx.currentTime, 0.08);
      }
    });
  }
}

export const ambientEngine = new AmbientSoundscapeEngine();
