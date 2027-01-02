import type {
  AmbientState,
  CustomStudioSettings,
  EQState,
  FXState,
  JournalEntry,
  ListeningEvent,
  Playlist,
  RadioStation,
  Track,
  TrackMarker,
} from '../types/music';
import {
  DEFAULT_AMBIENT_STATE,
  DEFAULT_FX_STATE,
  DEFAULT_STUDIO_SETTINGS,
} from '../data/themes';

const DB_NAME = 'lowkey_vault_v1';
const STORE_TRACKS = 'tracks';

export interface StoredTrackRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  duration: number;
  format: string;
  fileSize?: number;
  bpm?: number;
  energy?: Track['energy'];
  mood?: Track['mood'];
  lyrics: Track['lyrics'];
  markers?: TrackMarker[];
  waveformPeaks?: number[];
  addedAt: number;
  playCount: number;
  lastPlayedAt?: number;
  isFavorite?: boolean;
  audioBlob: Blob;
  artworkDataUrl?: string;
}

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalTrackToVault(record: StoredTrackRecord): Promise<void> {
  try {
    const db = await openVault();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[LOWKEY] IndexedDB save skipped:', err);
  }
}

export async function loadLocalTracksFromVault(): Promise<Track[]> {
  try {
    const db = await openVault();
    const records = await new Promise<StoredTrackRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).getAll();
      req.onsuccess = () => resolve((req.result as StoredTrackRecord[]) || []);
      req.onerror = () => reject(req.error);
    });

    return records.map((r) => ({
      id: r.id,
      source: 'local',
      title: r.title,
      artist: r.artist,
      album: r.album,
      year: r.year,
      genre: r.genre,
      duration: r.duration,
      format: r.format,
      fileSize: r.fileSize,
      bpm: r.bpm,
      energy: r.energy,
      mood: r.mood,
      artworkUrl: r.artworkDataUrl,
      audioUrl: URL.createObjectURL(r.audioBlob),
      lyrics: r.lyrics || [],
      markers: r.markers || [],
      waveformPeaks: r.waveformPeaks,
      isFavorite: r.isFavorite,
      addedAt: r.addedAt,
      playCount: r.playCount || 0,
      lastPlayedAt: r.lastPlayedAt,
    }));
  } catch {
    return [];
  }
}

export async function deleteTrackFromVault(id: string): Promise<void> {
  try {
    const db = await openVault();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function updateVaultTrackMeta(
  id: string,
  patch: Partial<
    Pick<
      StoredTrackRecord,
      | 'title'
      | 'artist'
      | 'album'
      | 'year'
      | 'genre'
      | 'artworkDataUrl'
      | 'isFavorite'
      | 'playCount'
      | 'lastPlayedAt'
      | 'lyrics'
      | 'markers'
      | 'bpm'
      | 'energy'
      | 'waveformPeaks'
    >
  >
): Promise<void> {
  try {
    const db = await openVault();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      const store = tx.objectStore(STORE_TRACKS);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredTrackRecord | undefined;
        if (existing) {
          store.put({ ...existing, ...patch });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

const KEYS = {
  playlists: 'lowkey_playlists_v1',
  events: 'lowkey_events_v1',
  journal: 'lowkey_journal_v1',
  studio: 'lowkey_studio_v1',
  eq: 'lowkey_eq_v1',
  fx: 'lowkey_fx_v2',
  ambient: 'lowkey_ambient_v2',
  radioFavs: 'lowkey_radio_favs_v2',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const localStore = {
  getPlaylists: (): Playlist[] => readJson<Playlist[]>(KEYS.playlists, []),
  savePlaylists: (v: Playlist[]) => localStorage.setItem(KEYS.playlists, JSON.stringify(v)),

  getEvents: (): ListeningEvent[] => readJson<ListeningEvent[]>(KEYS.events, []),
  saveEvents: (v: ListeningEvent[]) => localStorage.setItem(KEYS.events, JSON.stringify(v.slice(-5000))),

  getJournal: (): JournalEntry[] => readJson<JournalEntry[]>(KEYS.journal, []),
  saveJournal: (v: JournalEntry[]) => localStorage.setItem(KEYS.journal, JSON.stringify(v)),

  getStudio: (): CustomStudioSettings => ({
    ...DEFAULT_STUDIO_SETTINGS,
    ...readJson<Partial<CustomStudioSettings>>(KEYS.studio, {}),
  }),
  saveStudio: (v: CustomStudioSettings) => localStorage.setItem(KEYS.studio, JSON.stringify(v)),

  getEQ: (): EQState =>
    readJson<EQState>(KEYS.eq, {
      preset: 'Flat',
      bands: [0, 0, 0, 0, 0],
      replayGain: true,
      crossfadeSec: 0,
    }),
  saveEQ: (v: EQState) => localStorage.setItem(KEYS.eq, JSON.stringify(v)),

  getFX: (): FXState => ({
    ...DEFAULT_FX_STATE,
    ...readJson<Partial<FXState>>(KEYS.fx, {}),
  }),
  saveFX: (v: FXState) => localStorage.setItem(KEYS.fx, JSON.stringify(v)),

  getAmbient: (): AmbientState => ({
    ...DEFAULT_AMBIENT_STATE,
    ...readJson<Partial<AmbientState>>(KEYS.ambient, {}),
  }),
  saveAmbient: (v: AmbientState) => localStorage.setItem(KEYS.ambient, JSON.stringify(v)),

  getRadioFavs: (): RadioStation[] => readJson<RadioStation[]>(KEYS.radioFavs, []),
  saveRadioFavs: (v: RadioStation[]) => localStorage.setItem(KEYS.radioFavs, JSON.stringify(v)),

  wipeHistory: () => {
    localStorage.removeItem(KEYS.events);
  },
};
