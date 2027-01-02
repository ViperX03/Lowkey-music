import type { LyricLine, RadioStation, Track } from '../types/music';
import { parseLrc } from './metadataParser';

/**
 * 1. LRCLIB Free Synced Lyrics API (https://lrclib.net/api)
 *    CORS-enabled, zero API key required.
 */
export async function fetchSyncedLyricsLRCLIB(track: {
  title: string;
  artist: string;
  album?: string;
  duration?: number;
}): Promise<{ lines: LyricLine[]; sourceLabel: string } | null> {
  const cleanTitle = track.title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim() || track.title;
  const cleanArtist = track.artist === 'Unknown Artist' ? '' : track.artist.trim();

  // Attempt exact /api/get first when artist is known
  if (cleanArtist) {
    try {
      const params = new URLSearchParams({
        track_name: cleanTitle,
        artist_name: cleanArtist,
      });
      if (track.album && track.album !== 'Local Library') params.set('album_name', track.album);
      if (track.duration && track.duration > 5) params.set('duration', String(Math.round(track.duration)));

      const resp = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
      if (resp.ok) {
        const data = (await resp.json()) as { syncedLyrics?: string; plainLyrics?: string };
        if (data.syncedLyrics) {
          const parsed = parseLrc(data.syncedLyrics);
          if (parsed.length > 0) return { lines: parsed, sourceLabel: 'LRCLIB EXACT SYNC' };
        }
        if (data.plainLyrics) {
          const plain = data.plainLyrics
            .split(/\r?\n/)
            .map((t) => t.trim())
            .filter(Boolean)
            .map((text, idx) => ({ time: idx * 3.5, text }));
          if (plain.length > 0) return { lines: plain, sourceLabel: 'LRCLIB PLAIN' };
        }
      }
    } catch {
      // Fall through to fuzzy search
    }
  }

  // Fallback: /api/search
  try {
    const q = `${cleanTitle} ${cleanArtist}`.trim();
    const resp = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`);
    if (!resp.ok) return null;
    const list = (await resp.json()) as Array<{ syncedLyrics?: string; plainLyrics?: string }>;
    if (!Array.isArray(list) || list.length === 0) return null;

    const syncedHit = list.find((r) => Boolean(r.syncedLyrics));
    if (syncedHit?.syncedLyrics) {
      const parsed = parseLrc(syncedHit.syncedLyrics);
      if (parsed.length > 0) return { lines: parsed, sourceLabel: 'LRCLIB SEARCH SYNC' };
    }
    const plainHit = list.find((r) => Boolean(r.plainLyrics));
    if (plainHit?.plainLyrics) {
      const plain = plainHit.plainLyrics
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text, idx) => ({ time: idx * 3.5, text }));
      if (plain.length > 0) return { lines: plain, sourceLabel: 'LRCLIB PLAIN' };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * 2. Radio Browser API (https://api.radio-browser.info)
 *    Multi-mirror failover, public domain, no API key required.
 */
const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://fi1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

export async function searchRadioStations(opts: {
  query?: string;
  tag?: string;
  countryCode?: string;
  limit?: number;
}): Promise<RadioStation[]> {
  const params = new URLSearchParams({
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: String(opts.limit || 28),
  });
  if (opts.query?.trim()) params.set('name', opts.query.trim());
  if (opts.tag?.trim()) params.set('tag', opts.tag.trim().toLowerCase());
  if (opts.countryCode?.trim()) params.set('countrycode', opts.countryCode.trim().toUpperCase());

  const path =
    opts.query || opts.tag || opts.countryCode
      ? `/json/stations/search?${params.toString()}`
      : `/json/stations/topclick/${opts.limit || 28}?hidebroken=true`;

  for (const mirror of RADIO_MIRRORS) {
    try {
      const resp = await fetch(`${mirror}${path}`);
      if (!resp.ok) continue;
      const raw = (await resp.json()) as RadioStation[];
      if (Array.isArray(raw)) {
        return raw.filter((s) => Boolean(s.url_resolved) && /^https?:\/\//i.test(s.url_resolved));
      }
    } catch {
      // try next mirror
    }
  }
  return [];
}

export function radioStationToTrack(station: RadioStation): Track {
  return {
    id: `radio-${station.stationuuid}`,
    source: 'radio',
    title: station.name.trim() || 'Live Radio Stream',
    artist: `${station.country || 'GLOBAL'} RADIO`,
    album: station.tags ? station.tags.split(',').slice(0, 3).join(' · ').toUpperCase() : 'LIVE BROADCAST',
    year: 'LIVE',
    genre: station.tags?.split(',')[0]?.trim() || 'Radio',
    duration: 0,
    format: station.codec ? `LIVE ${station.codec.toUpperCase()}` : 'LIVE STREAM',
    bitrate: station.bitrate ? `${station.bitrate} kbps` : 'LIVE',
    artworkUrl: station.favicon || undefined,
    audioUrl: station.url_resolved,
    lyrics: [],
    isLive: true,
    addedAt: Date.now(),
    playCount: 0,
    stationCountry: station.country,
    stationTags: station.tags,
  };
}

/**
 * 3. Audius Open Music Streaming API (https://api.audius.co/v1)
 *    Free, ad-free 320 kbps open catalog streaming.
 */
interface AudiusRawTrack {
  id: string;
  title: string;
  genre?: string;
  mood?: string;
  duration?: number;
  release_date?: string;
  artwork?: { '480x480'?: string; '150x150'?: string; '1000x1000'?: string };
  user?: { name?: string; handle?: string };
}

const AUDIUS_BASE = 'https://api.audius.co/v1';

function mapAudiusTrack(item: AudiusRawTrack, apiKey?: string): Track {
  const qs = new URLSearchParams({ app_name: 'LOWKEY' });
  if (apiKey?.trim()) qs.set('api_key', apiKey.trim());

  const year = item.release_date ? item.release_date.slice(0, 4) : String(new Date().getFullYear());
  const art = item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150'];

  return {
    id: `audius-${item.id}`,
    source: 'audius',
    title: item.title || 'Untitled Track',
    artist: item.user?.name || item.user?.handle || 'Audius Artist',
    album: 'AUDIUS OPEN CATALOG',
    year,
    genre: item.genre || 'Independent',
    duration: item.duration || 0,
    format: 'AUDIUS 320',
    bitrate: '320 kbps',
    mood:
      item.mood?.toLowerCase().includes('chill')
        ? 'chill'
        : item.mood?.toLowerCase().includes('dark')
        ? 'dark'
        : 'energetic',
    artworkUrl: art,
    audioUrl: `${AUDIUS_BASE}/tracks/${encodeURIComponent(item.id)}/stream?${qs.toString()}`,
    lyrics: [],
    addedAt: Date.now(),
    playCount: 0,
  };
}

export async function fetchAudiusTracks(opts: {
  mode: 'trending' | 'underground' | 'search';
  query?: string;
  genre?: string;
  apiKey?: string;
}): Promise<Track[]> {
  const params = new URLSearchParams({ app_name: 'LOWKEY', limit: '24' });
  if (opts.apiKey?.trim()) params.set('api_key', opts.apiKey.trim());

  let endpoint = `${AUDIUS_BASE}/tracks/trending`;
  if (opts.mode === 'underground') {
    endpoint = `${AUDIUS_BASE}/tracks/underground-trending`;
  } else if (opts.mode === 'search' && opts.query?.trim()) {
    endpoint = `${AUDIUS_BASE}/tracks/search`;
    params.set('query', opts.query.trim());
  } else if (opts.genre && opts.genre !== 'All') {
    params.set('genre', opts.genre);
  }

  const headers: HeadersInit = { Accept: 'application/json' };
  if (opts.apiKey?.trim()) {
    headers['x-api-key'] = opts.apiKey.trim();
  }

  const resp = await fetch(`${endpoint}?${params.toString()}`, { headers });
  if (!resp.ok) {
    throw new Error(`Audius API responded with HTTP ${resp.status}`);
  }
  const json = (await resp.json()) as { data?: AudiusRawTrack[] };
  return (json.data || []).map((item) => mapAudiusTrack(item, opts.apiKey));
}
