export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface TrackMarker {
  id: string;
  time: number;
  label: string;
}

export type TrackSource = 'local' | 'demo' | 'audius' | 'radio';

export interface Track {
  id: string;
  source: TrackSource;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  duration: number; // seconds (0 for live radio)
  format: string; // FLAC, MP3, WAV, AUDIUS 320, LIVE STREAM
  sampleRate?: string;
  bitrate?: string;
  fileSize?: number;
  bpm?: number;
  energy?: 'low' | 'mid' | 'high';
  mood?: 'dark' | 'energetic' | 'chill' | 'cinematic' | 'minimal';
  artworkUrl?: string;
  audioUrl: string;
  lyrics: LyricLine[];
  markers?: TrackMarker[];
  waveformPeaks?: number[]; // 64 normalized 0..1 amplitude bars
  isDemo?: boolean;
  isLive?: boolean;
  isFavorite?: boolean;
  addedAt: number;
  playCount: number;
  lastPlayedAt?: number;
  stationCountry?: string;
  stationTags?: string;
}

export interface RadioStation {
  stationuuid: string;
  name: string;
  url_resolved: string;
  favicon: string;
  country: string;
  countrycode: string;
  tags: string;
  codec: string;
  bitrate: number;
  clickcount: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
}

export interface JournalEntry {
  id: string;
  trackId: string;
  note: string;
  createdAt: number;
}

export interface ListeningEvent {
  id: string;
  trackId: string;
  artist: string;
  title: string;
  genre: string;
  startedAt: number;
  secondsPlayed: number;
  completed: boolean;
  skipped: boolean;
}

export type ThemeId =
  | 'midnight'
  | 'paper'
  | 'concrete'
  | 'monochrome'
  | 'analog'
  | 'studio'
  | 'archive'
  | 'minimal';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  mode: 'dark' | 'light';
  canvas: string;
  surface: string;
  inverse: string;
  inkPrimary: string;
  inkSecondary: string;
  borderGrid: string;
  accent: string;
  reference: string;
}

export interface CustomStudioSettings {
  themeId: ThemeId;
  accentOverride: string | null;
  bgImageDataUrl: string | null;
  useArtworkAsBg: boolean;
  bgOpacity: number; // 0 to 0.45
  bgBlur: number; // 0 to 24px
  grainAmount: number; // 0 to 0.25
  tactileClicks: boolean;
  audiusApiKey: string;
  userName: string;
  userHandle: string;
  userBio: string;
}

export type EQPresetName =
  | 'Flat'
  | 'Laptop Speakers'
  | 'Earphones / IEM'
  | 'Bass Boost'
  | 'Vocal'
  | 'Acoustic'
  | 'Classical'
  | 'Electronic'
  | 'Custom';

export interface EQState {
  preset: EQPresetName;
  bands: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz (-12..+12 dB)
  replayGain: boolean;
  crossfadeSec: number;
}

export interface FXState {
  reverbMix: number; // 0..0.85
  bassExciter: number; // 0..1 (sub harmonic saturation)
  tapeWarmth: number; // 0..1 (analog lowpass roll-off)
  vinylPitchLink: boolean; // when true, preservesPitch = false (real slowed/nightcore pitch shift)
  playbackRate: number; // 0.65..1.45
}

export interface AmbientState {
  rain: number; // 0..1
  vinyl: number; // 0..1
  tapeHiss: number; // 0..1
  brownNoise: number; // 0..1
}

export type QueueSlotId = 'main' | 'hype' | 'late-night' | 'radio';

export interface QueueSlot {
  id: QueueSlotId;
  label: string;
  tracks: Track[];
  currentIndex: number;
}

export type NavTab =
  | 'library'
  | 'now-playing'
  | 'lyrics'
  | 'radio'
  | 'discover'
  | 'ai'
  | 'intelligence'
  | 'studio';

export type RepeatMode = 'off' | 'all' | 'one';

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  actionSummary?: string;
}
