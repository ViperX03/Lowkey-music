import type { Track } from '../types/music';

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function makeBrutalistCover(label: string, code: string, bg: string, fg: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
    <rect width="600" height="600" fill="${bg}"/>
    <rect x="28" y="28" width="544" height="544" fill="none" stroke="${fg}" stroke-opacity="0.22" stroke-width="2"/>
    <line x1="28" y1="420" x2="572" y2="420" stroke="${fg}" stroke-opacity="0.25" stroke-width="2"/>
    <rect x="56" y="76" width="120" height="240" fill="${fg}"/>
    <rect x="200" y="136" width="120" height="180" fill="${fg}" fill-opacity="0.72"/>
    <rect x="344" y="196" width="120" height="120" fill="${accent}"/>
    <text x="56" y="486" fill="${fg}" font-family="sans-serif" font-weight="800" font-size="44" letter-spacing="-1">${label}</text>
    <text x="56" y="534" fill="${fg}" fill-opacity="0.65" font-family="monospace" font-size="20" letter-spacing="3">${code}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function synthSubBassPulse(durationSec = 24, sampleRate = 22050): string {
  const len = durationSec * sampleRate;
  const data = new Float32Array(len);
  const bassNotes = [55, 55, 65.41, 49, 55, 55, 73.42, 61.74]; // A1, C2, G1, D2, B1
  const beatDur = 0.5; // 120 BPM

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const beatIdx = Math.floor(t / beatDur);
    const beatPos = (t % beatDur) / beatDur;
    const note = bassNotes[Math.floor(beatIdx / 2) % bassNotes.length];

    // Kick drum transient
    const kickEnv = Math.exp(-beatPos * 14);
    const kickFreq = 42 + 120 * Math.exp(-beatPos * 28);
    const kick = Math.sin(2 * Math.PI * kickFreq * t) * kickEnv * 0.45;

    // Distorted sub-bass
    const bassEnv = Math.exp(-beatPos * 3.5);
    const rawBass = Math.sin(2 * Math.PI * note * t) + 0.35 * Math.sin(4 * Math.PI * note * t);
    const bass = Math.tanh(rawBass * 1.8) * bassEnv * 0.36;

    // Metallic industrial hi-hat on off-beats
    const hatPos = ((t + beatDur * 0.5) % beatDur) / beatDur;
    const noise = Math.sin(i * 12.9898) * 43758.5453;
    const hat = ((noise - Math.floor(noise)) * 2 - 1) * Math.exp(-hatPos * 35) * 0.08;

    // Dark lead arp every 2nd bar
    const arpFreq = note * 4 * (beatIdx % 4 === 3 ? 1.5 : 1.0);
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * Math.exp(-beatPos * 6) * 0.14;

    const fade = Math.min(1, t / 0.4, (durationSec - t) / 1.2);
    data[i] = (kick + bass + hat + arp) * fade;
  }
  return URL.createObjectURL(encodeWav(data, sampleRate));
}

function synthConcreteAmbient(durationSec = 26, sampleRate = 22050): string {
  const len = durationSec * sampleRate;
  const data = new Float32Array(len);
  const chords = [
    [130.81, 196.0, 246.94, 293.66], // Cmaj9
    [110.0, 164.81, 220.0, 261.63],  // Am7
    [146.83, 220.0, 261.63, 329.63], // Dm9
    [98.0, 146.83, 196.0, 246.94],   // G6
  ];

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const chord = chords[Math.floor(t / 6.5) % chords.length];
    let sum = 0;
    for (let k = 0; k < chord.length; k++) {
      const detune = 1 + (k - 1.5) * 0.0025;
      const lfo = 0.75 + 0.25 * Math.sin(2 * Math.PI * (0.18 + k * 0.07) * t);
      sum += Math.sin(2 * Math.PI * chord[k] * detune * t) * lfo * 0.17;
    }
    // Gentle crystalline pulse
    const pulsePos = t % 1.625;
    const bell = Math.sin(2 * Math.PI * chord[3] * 2 * t) * Math.exp(-pulsePos * 3.2) * 0.12;
    const fade = Math.min(1, t / 1.2, (durationSec - t) / 1.8);
    data[i] = (sum + bell) * fade;
  }
  return URL.createObjectURL(encodeWav(data, sampleRate));
}

function synthAnalogTape(durationSec = 22, sampleRate = 22050): string {
  const len = durationSec * sampleRate;
  const data = new Float32Array(len);
  const melody = [220, 261.63, 293.66, 329.63, 293.66, 261.63, 196.0, 220];

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const step = Math.floor(t / 1.375);
    const local = t % 1.375;
    const freq = melody[step % melody.length];
    const wow = 1 + 0.003 * Math.sin(2 * Math.PI * 0.6 * t);
    const env = Math.exp(-local * 2.1);

    const rhodes =
      (Math.sin(2 * Math.PI * freq * wow * t) +
        0.3 * Math.sin(4 * Math.PI * freq * wow * t) * Math.exp(-local * 6)) *
      env *
      0.34;
    const sub = Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.22 * (0.6 + 0.4 * env);
    const fade = Math.min(1, t / 0.8, (durationSec - t) / 1.4);
    data[i] = (rhodes + sub) * fade;
  }
  return URL.createObjectURL(encodeWav(data, sampleRate));
}

export function createDemoTracks(): Track[] {
  const now = Date.now();
  return [
    {
      id: 'demo-iron-monolith',
      title: 'Iron Monolith (Sub-Bass Test)',
      artist: 'LOWKEY LABS',
      album: 'REFERENCE ARCHIVE 01',
      year: '2027',
      genre: 'Dark Electronic',
      duration: 24,
      format: 'PCM WAV',
      sampleRate: '22.05 kHz',
      bitrate: '352 kbps',
      bpm: 120,
      mood: 'energetic',
      artworkUrl: makeBrutalistCover('MONOLITH', 'REF-01 // 120 BPM', '#111110', '#F2F0EA', '#FF4429'),
      audioUrl: synthSubBassPulse(),
      isDemo: true,
      isFavorite: true,
      addedAt: now - 3000,
      playCount: 0,
      lyrics: [
        { time: 0.5, text: 'Signal locked — PCM direct path active.' },
        { time: 4.0, text: 'Sub-bass pulse calibrated at 55 Hz.' },
        { time: 8.5, text: 'Open the 5-band EQ in Now Playing to sculpt the low end.' },
        { time: 13.0, text: 'Zero compression. Zero streaming middlemen.' },
        { time: 17.5, text: 'Import your own FLAC, WAV, or MP3 files in Library.' },
        { time: 21.0, text: 'LOWKEY // Reference Signal 01.' },
      ],
    },
    {
      id: 'demo-swiss-concrete',
      title: 'Swiss Concrete (Ambient Pad)',
      artist: 'ARCHIVAL GRID',
      album: 'BRUTALIST ROOMS',
      year: '2027',
      genre: 'Ambient',
      duration: 26,
      format: 'PCM WAV',
      sampleRate: '22.05 kHz',
      bitrate: '352 kbps',
      bpm: 74,
      mood: 'chill',
      artworkUrl: makeBrutalistCover('CONCRETE', 'REF-02 // 74 BPM', '#C8C6BE', '#141413', '#1D4ED8'),
      audioUrl: synthConcreteAmbient(),
      isDemo: true,
      isFavorite: false,
      addedAt: now - 2000,
      playCount: 0,
      lyrics: [
        { time: 1.0, text: 'Quiet architecture for intentional listening.' },
        { time: 6.5, text: 'Harmonic ninths suspended in negative space.' },
        { time: 13.0, text: 'Switch to Paper or Concrete theme inside Studio.' },
        { time: 19.5, text: 'Every hairline rule holds the silence in place.' },
      ],
    },
    {
      id: 'demo-analog-tape',
      title: 'Midnight Mastering Reel',
      artist: 'TAPE STUDY IV',
      album: 'ANALOG SESSIONS',
      year: '2026',
      genre: 'Lo-Fi / Cinematic',
      duration: 22,
      format: 'PCM WAV',
      sampleRate: '22.05 kHz',
      bitrate: '352 kbps',
      bpm: 87,
      mood: 'dark',
      artworkUrl: makeBrutalistCover('TAPE IV', 'REF-03 // 87 BPM', '#1C1915', '#EAE0CC', '#D97706'),
      audioUrl: synthAnalogTape(),
      isDemo: true,
      isFavorite: false,
      addedAt: now - 1000,
      playCount: 0,
      lyrics: [
        { time: 0.8, text: 'Warm tape wow drifting through midnight speakers.' },
        { time: 6.0, text: 'Attach memories to any track in Personal Journal.' },
        { time: 12.0, text: 'All play history stays 100% private on your device.' },
        { time: 17.5, text: 'End of reference reel.' },
      ],
    },
  ];
}
