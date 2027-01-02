import React, { useEffect, useState } from 'react';
import { Compass, Search, Play, ListPlus, Flame, Sparkles, RefreshCw } from 'lucide-react';
import type { Track } from '../types/music';
import { fetchAudiusTracks } from '../engine/onlineServices';
import { formatTime } from './TransportDeck';
import { triggerTactileClick } from '../engine/tactile';

interface DiscoverViewProps {
  audiusApiKey: string;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onAddToQueue: (track: Track) => void;
}

const AUDIUS_GENRES = ['All', 'Electronic', 'Hip-Hop/Rap', 'Phonk', 'Lo-Fi', 'Ambient', 'Synthwave', 'Rock', 'Pop'];

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  audiusApiKey,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onAddToQueue,
}) => {
  const [mode, setMode] = useState<'trending' | 'underground' | 'search'>('trending');
  const [genre, setGenre] = useState('All');
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (opts: { m: 'trending' | 'underground' | 'search'; g?: string; q?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAudiusTracks({
        mode: opts.m,
        genre: opts.g,
        query: opts.q,
        apiKey: audiusApiKey,
      });
      setTracks(list);
      if (list.length === 0) setError('No online tracks matched that query.');
    } catch (err) {
      setError(
        `Audius stream catalog unavailable right now (${err instanceof Error ? err.message : 'network error'}). If rate-limited, add a free Audius API key in 08 STUDIO.`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load({ m: 'trending', g: 'All' });
  }, [audiusApiKey]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setMode('search');
    void load({ m: 'search', q: query });
  };

  return (
    <div>
      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            05 // OPEN ONLINE STREAMING (AUDIUS 320 KBPS · AD-FREE)
          </div>
          <h1 className="lk-display-title">DISCOVER</h1>
        </div>

        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          <button
            className={`lk-btn ${mode === 'trending' ? 'lk-btn-primary' : ''}`}
            onClick={() => {
              setMode('trending');
              void load({ m: 'trending', g: genre });
            }}
          >
            <Flame size={13} /> TRENDING
          </button>
          <button
            className={`lk-btn ${mode === 'underground' ? 'lk-btn-primary' : ''}`}
            onClick={() => {
              setMode('underground');
              void load({ m: 'underground' });
            }}
          >
            <Sparkles size={13} /> UNDERGROUND
          </button>
        </div>
      </div>

      {/* Search + Genre Strip */}
      <div style={{ padding: '14px 28px', borderBottom: '1px solid var(--border-grid)', display: 'grid', gap: 10 }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
          <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--ink-secondary)' }} />
            <input
              className="lk-input"
              style={{ paddingLeft: 34 }}
              placeholder="Search free online tracks, phonk, electronic, beats, remixes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="lk-btn lk-btn-primary">
            {loading ? <RefreshCw size={13} /> : 'SEARCH'}
          </button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {AUDIUS_GENRES.map((g) => (
            <button
              key={g}
              className={`lk-btn mono ${mode === 'trending' && genre === g ? 'lk-btn-accent' : ''}`}
              style={{ padding: '5px 9px', fontSize: 10 }}
              onClick={() => {
                setMode('trending');
                setGenre(g);
                void load({ m: 'trending', g });
              }}
            >
              {g.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="lk-section-pad mono" style={{ fontSize: 12, color: 'var(--accent-signal)' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="lk-section-pad mono lk-muted" style={{ fontSize: 12 }}>
          LOADING OPEN AUDIO CATALOG...
        </div>
      ) : (
        <div>
          {tracks.map((track, idx) => {
            const active = track.id === currentTrackId;
            return (
              <div
                key={track.id}
                className={`lk-track-row ${active ? 'playing' : ''}`}
                onClick={() => { triggerTactileClick('heavy'); onPlayTrack(track, tracks); }}
              >
                <span className="mono" style={{ fontSize: 11 }}>
                  {active && isPlaying ? '▶' : String(idx + 1).padStart(2, '0')}
                </span>
                <div
                  className="lk-hide-mobile"
                  style={{
                    width: 34,
                    height: 34,
                    border: '1px solid var(--border-grid)',
                    background: 'var(--bg-canvas)',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {track.artworkUrl ? (
                    <img src={track.artworkUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <Compass size={15} className="lk-muted" />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {track.title}
                  </div>
                  <div className="lk-muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {track.artist}
                  </div>
                </div>
                <div className="lk-muted lk-hide-mobile" style={{ fontSize: 11.5 }}>
                  {track.genre}
                </div>
                <div className="lk-hide-mobile">
                  <span className="lk-badge lk-badge-accent">320K</span>
                </div>
                <span className="mono" style={{ fontSize: 11.5 }}>{formatTime(track.duration)}</span>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                  <button
                    className="lk-icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => { triggerTactileClick(); onPlayTrack(track, tracks); }}
                    title="Stream Now"
                  >
                    <Play size={12} />
                  </button>
                  <button
                    className="lk-icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => { triggerTactileClick(); onAddToQueue(track); }}
                    title="Add to active queue"
                  >
                    <ListPlus size={12} />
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
