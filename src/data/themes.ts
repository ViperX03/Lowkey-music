import type {
  AmbientState,
  CustomStudioSettings,
  EQPresetName,
  FXState,
  ThemeId,
  ThemePreset,
} from '../types/music';

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    mode: 'dark',
    canvas: '#0E0E0D',
    surface: '#161614',
    inverse: '#F2F0EA',
    inkPrimary: '#F2F0EA',
    inkSecondary: '#949188',
    borderGrid: '#272624',
    accent: '#FF4429',
    reference: 'Late-night mastering room console',
  },
  paper: {
    id: 'paper',
    name: 'Paper',
    mode: 'light',
    canvas: '#F4F2EC',
    surface: '#EAE7DF',
    inverse: '#111110',
    inkPrimary: '#111110',
    inkSecondary: '#5C5A54',
    borderGrid: '#D2CEC3',
    accent: '#E6331A',
    reference: 'Swiss archival print & vinyl liner notes',
  },
  concrete: {
    id: 'concrete',
    name: 'Concrete',
    mode: 'light',
    canvas: '#C8C6BE',
    surface: '#BDBAB0',
    inverse: '#141413',
    inkPrimary: '#141413',
    inkSecondary: '#47453F',
    borderGrid: '#9D9A90',
    accent: '#1D4ED8',
    reference: 'Raw brutalist architecture & blueprints',
  },
  monochrome: {
    id: 'monochrome',
    name: 'Monochrome',
    mode: 'dark',
    canvas: '#080808',
    surface: '#121212',
    inverse: '#FFFFFF',
    inkPrimary: '#FFFFFF',
    inkSecondary: '#9A9A9A',
    borderGrid: '#2A2A2A',
    accent: '#FFFFFF',
    reference: 'High-contrast 1-bit editorial starkness',
  },
  analog: {
    id: 'analog',
    name: 'Analog',
    mode: 'dark',
    canvas: '#1C1915',
    surface: '#26221C',
    inverse: '#EAE0CC',
    inkPrimary: '#EAE0CC',
    inkSecondary: '#A89B84',
    borderGrid: '#383229',
    accent: '#D97706',
    reference: 'Vintage tube amplifier & amber VU meters',
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    mode: 'dark',
    canvas: '#121417',
    surface: '#1A1D22',
    inverse: '#E5E7EB',
    inkPrimary: '#E5E7EB',
    inkSecondary: '#8B94A3',
    borderGrid: '#2A2F38',
    accent: '#10B981',
    reference: 'Broadcast monitor & digital workstation',
  },
  archive: {
    id: 'archive',
    name: 'Archive',
    mode: 'light',
    canvas: '#EBE3D3',
    surface: '#DFD5C2',
    inverse: '#241E18',
    inkPrimary: '#241E18',
    inkSecondary: '#665A4D',
    borderGrid: '#C4B7A0',
    accent: '#8C2D19',
    reference: 'Aged library catalog cards & museum folio',
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    mode: 'light',
    canvas: '#FFFFFF',
    surface: '#F6F6F6',
    inverse: '#000000',
    inkPrimary: '#000000',
    inkSecondary: '#595959',
    borderGrid: '#DCDCDC',
    accent: '#000000',
    reference: 'Pure gallery white cube — artwork is the only color',
  },
};

export const EQ_PRESETS: Record<Exclude<EQPresetName, 'Custom'>, [number, number, number, number, number]> = {
  Flat: [0, 0, 0, 0, 0],
  'Laptop Speakers': [4.0, 2.0, 1.5, 2.5, 2.0],
  'Earphones / IEM': [2.5, 0.5, -1.0, 2.0, 3.0],
  'Bass Boost': [7.0, 4.0, 0, 1.0, 1.5],
  Vocal: [-2.0, 1.0, 4.5, 3.5, 1.0],
  Acoustic: [2.5, 1.5, 1.0, 2.5, 3.0],
  Classical: [3.0, 1.5, -1.0, 2.0, 4.0],
  Electronic: [5.5, 2.5, -1.5, 3.0, 4.5],
};

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;

export const DEFAULT_FX_STATE: FXState = {
  reverbMix: 0,
  bassExciter: 0,
  tapeWarmth: 0,
  vinylPitchLink: false,
  playbackRate: 1.0,
};

export const DEFAULT_AMBIENT_STATE: AmbientState = {
  rain: 0,
  vinyl: 0,
  tapeHiss: 0,
  brownNoise: 0,
};

export const DEFAULT_STUDIO_SETTINGS: CustomStudioSettings = {
  themeId: 'midnight',
  accentOverride: null,
  bgImageDataUrl: null,
  useArtworkAsBg: false,
  bgOpacity: 0.22,
  bgBlur: 8,
  grainAmount: 0.08,
  tactileClicks: true,
  audiusApiKey: '',
  userName: 'Archivist',
  userHandle: '@lowkey.listener',
  userBio: 'Local lossless archive. Live radio. Zero algorithms.',
};

export function computeContrastGuardScrim(
  theme: ThemePreset,
  userOpacity: number
): { scrimColor: string; scrimOpacity: number; status: 'SAFE' | 'CLAMPED' } {
  const clampedBgOpacity = Math.min(0.45, Math.max(0, userOpacity));
  const minScrim = theme.mode === 'dark' ? 0.68 : 0.76;
  const computedScrim = Math.max(minScrim, 1 - clampedBgOpacity);
  return {
    scrimColor: theme.canvas,
    scrimOpacity: Number(computedScrim.toFixed(2)),
    status: userOpacity > 0.45 ? 'CLAMPED' : 'SAFE',
  };
}
