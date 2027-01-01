export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  duration: number; // seconds
  format: string; // e.g., 'FLAC', 'MP3', 'WAV', 'SYNTH WAV'
  sampleRate?: string;
  bitrate?: string;
  fileSize?: number;
  bpm?: number;
  mood?: 'dark' | 'energetic' | 'chill' | 'cinematic' | 'minimal';
  artworkUrl?: string;
  audioUrl: string;
  lyrics: LyricLine[];
  isDemo?: boolean;
  isFavorite?: boolean;
  addedAt: number;
  playCount: number;
  lastPlayedAt?: number;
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
  userName: string;
  userHandle: string;
  userBio: string;
}

export type EQPresetName =
  | 'Flat'
  | 'Bass Boost'
  | 'Vocal'
  | 'Acoustic'
  | 'Classical'
  | 'Electronic'
  | 'Custom';

export interface EQState {
  preset: EQPresetName;
  bands: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz (-12 to +12 dB)
  replayGain: boolean;
  crossfadeSec: number;
}

export type NavTab =
  | 'library'
  | 'now-playing'
  | 'lyrics'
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
