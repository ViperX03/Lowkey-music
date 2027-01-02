import React, { useEffect, useState } from 'react';
import { Radio, Search, Heart, Play, Globe, Disc3, RefreshCw } from 'lucide-react';
import type { RadioStation, Track } from '../types/music';
import { radioStationToTrack, searchRadioStations } from '../engine/onlineServices';
import { triggerTactileClick } from '../engine/tactile';

interface RadioViewProps {
  currentTrackId: string | null;
  isPlaying: boolean;
  favoriteStations: RadioStation[];
  localTracks: Track[];
  onPlayRadioStation: (track: Track) => void;
  onToggleFavoriteStation: (station: RadioStation) => void;
  onStartLocalSeamlessRadio: (seedTrack: Track) => void;
}

const COUNTRIES = [
  { code: '', label: 'GLOBAL' },
  { code: 'IN', label: 'INDIA' },
  { code: 'JP', label: 'JAPAN' },
  { code: 'GB', label: 'UK' },
  { code: 'US', label: 'USA' },
  { code: 'DE', label: 'GERMANY' },
];

const GENRE_TAGS = ['lofi', 'phonk', 'electronic', 'bollywood', 'jazz', 'classical', 'synthwave', 'rock', 'ambient'];

export const RadioView: React.FC<RadioViewProps> = ({
  currentTrackId,
  isPlaying,
  favoriteStations,
  localTracks,
  onPlayRadioStation,
  onToggleFavoriteStation,
  onStartLocalSeamlessRadio,
}) => {
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [activeTag, setActiveTag] = useState('lofi');
  const [showFavsOnly, setShowFavsOnly] = useState(false);

  const loadStations = async (opts: { q?: string; tag?: string; country?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const list = await searchRadioStations({
        query: opts.q,
        tag: opts.tag,
        countryCode: opts.country,
        limit: 28,
      });
      setStations(list);
      if (list.length === 0) setError('No active stations matched this filter.');
    } catch {
      setError('Unable to reach Radio Browser directory. Check internet connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStations({ tag: 'lofi' });
  }, []);

  const favIds = new Set(favoriteStations.map((s) => s.stationuuid));
  const displayed = showFavsOnly ? favoriteStations : stations;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowFavsOnly(false);
    void loadStations({ q: query, tag: activeTag, country: countryCode });
  };

  return (
    <div>
      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            04 // LIVE GLOBAL BROADCASTS (RADIO BROWSER) & SEAMLESS RADIO
          </div>
          <h1 className="lk-display-title">RADIO</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`lk-btn ${showFavsOnly ? 'lk-btn-accent' : ''}`}
            onClick={() => setShowFavsOnly((s) => !s)}
          >
            <Heart size={13} fill={showFavsOnly ? 'currentColor' : 'none'} /> SAVED ({favoriteStations.length})
          </button>
          {localTracks.length > 0 && (
            <button
              className="lk-btn lk-btn-primary"
              onClick={() => {
                triggerTactileClick('heavy');
                const seed = localTracks[Math.floor(Math.random() * localTracks.length)];
                onStartLocalSeamlessRadio(seed);
              }}
            >
              <Disc3 size={13} /> LOCAL SEAMLESS RADIO
            </button>
          )}
        </div>
      </div>

      {/* Country + Genre Filter Controls */}
      <div style={{ padding: '14px 28px', borderBottom: '1px solid var(--border-grid)', display: 'grid', gap: 12 }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
          <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--ink-secondary)' }} />
            <input
              className="lk-input"
              style={{ paddingLeft: 34 }}
              placeholder="Search live stations worldwide (e.g. BBC, Radio Mirchi, Lofi Girl, SomaFM)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="lk-btn lk-btn-primary">
            {loading ? <RefreshCw size={13} /> : 'TUNE'}
          </button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <Globe size={13} className="lk-muted" />
          {COUNTRIES.map((c) => (
            <button
              key={c.label}
              className={`lk-btn mono ${countryCode === c.code && !showFavsOnly ? 'lk-btn-primary' : ''}`}
              style={{ padding: '5px 9px', fontSize: 10 }}
              onClick={() => {
                setShowFavsOnly(false);
                setCountryCode(c.code);
                void loadStations({ q: query, tag: activeTag, country: c.code });
              }}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            className={`lk-btn mono ${activeTag === '' && !showFavsOnly ? 'lk-btn-accent' : ''}`}
            style={{ padding: '5px 9px', fontSize: 10 }}
            onClick={() => {
              setShowFavsOnly(false);
              setActiveTag('');
              void loadStations({ q: query, tag: '', country: countryCode });
            }}
          >
            TOP CHARTS
          </button>
          {GENRE_TAGS.map((tag) => (
            <button
              key={tag}
              className={`lk-btn mono ${activeTag === tag && !showFavsOnly ? 'lk-btn-accent' : ''}`}
              style={{ padding: '5px 9px', fontSize: 10 }}
              onClick={() => {
                setShowFavsOnly(false);
                setActiveTag(tag);
                void loadStations({ q: query, tag, country: countryCode });
              }}
            >
              #{tag.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Station Grid */}
      {error && !showFavsOnly && (
        <div className="lk-section-pad mono" style={{ fontSize: 12, color: 'var(--accent-signal)' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="lk-section-pad mono lk-muted" style={{ fontSize: 12 }}>
          SCANNING GLOBAL FREQUENCIES...
        </div>
      ) : displayed.length === 0 ? (
        <div className="lk-section-pad lk-muted" style={{ fontSize: 13 }}>
          {showFavsOnly ? 'No saved stations yet. Tap the heart icon on any radio station to bookmark it.' : 'No stations found.'}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          }}
        >
          {displayed.map((station) => {
            const trackId = `radio-${station.stationuuid}`;
            const active = currentTrackId === trackId;
            const isFav = favIds.has(station.stationuuid);

            return (
              <div
                key={station.stationuuid}
                style={{
                  borderRight: '1px solid var(--border-grid)',
                  borderBottom: '1px solid var(--border-grid)',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                  background: active ? 'var(--bg-inverse)' : 'var(--bg-canvas)',
                  color: active ? 'var(--bg-canvas)' : 'var(--ink-primary)',
                }}
              >
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      flexShrink: 0,
                      border: '1px solid var(--border-grid)',
                      background: 'var(--bg-surface)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {station.favicon ? (
                      <img
                        src={station.favicon}
                        alt=""
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <Radio size={18} style={{ color: 'var(--accent-signal)' }} />
                    )}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.25 }}>
                      {station.name.trim() || 'Unnamed Station'}
                    </div>
                    <div className="mono" style={{ fontSize: 10, opacity: 0.72, marginTop: 4 }}>
                      {station.country || 'GLOBAL'} · {station.codec || 'STREAM'} {station.bitrate ? `${station.bitrate}k` : ''}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <button
                    className={`lk-btn ${active ? 'lk-btn-accent' : 'lk-btn-primary'}`}
                    style={{ flex: 1, padding: '8px 10px' }}
                    onClick={() => {
                      triggerTactileClick('heavy');
                      onPlayRadioStation(radioStationToTrack(station));
                    }}
                  >
                    {active && isPlaying ? (
                      <>
                        <span className="lk-live-dot" style={{ background: '#FFFFFF' }} /> ON AIR
                      </>
                    ) : (
                      <>
                        <Play size={12} /> TUNE IN
                      </>
                    )}
                  </button>
                  <button
                    className="lk-icon-btn"
                    style={{ background: active ? 'var(--bg-canvas)' : undefined, color: active ? 'var(--ink-primary)' : undefined }}
                    onClick={() => { triggerTactileClick(); onToggleFavoriteStation(station); }}
                    title="Save Station"
                  >
                    <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
