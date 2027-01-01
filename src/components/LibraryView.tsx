import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  FolderOpen,
  Search,
  Heart,
  Plus,
  Trash2,
  Play,
  ListPlus,
  Disc3,
} from 'lucide-react';
import type { Playlist, Track } from '../types/music';
import { formatTime } from './TransportDeck';

interface LibraryViewProps {
  tracks: Track[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onImportFiles: (files: FileList) => Promise<void>;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onAddToQueue: (track: Track) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onCreatePlaylist: (name: string, description: string, trackIds: string[]) => void;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  onImportFiles,
  onPlayTrack,
  onAddToQueue,
  onToggleFavorite,
  onDeleteTrack,
  onCreatePlaylist,
  onAddTrackToPlaylist,
  onDeletePlaylist,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'favorites' | string>('all');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [isImporting, setIsImporting] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const [showNewPl, setShowNewPl] = useState(false);
  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null);

  const formats = useMemo(() => {
    const set = new Set<string>(['ALL']);
    tracks.forEach((t) => set.add(t.format));
    return Array.from(set);
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    let list = tracks;
    if (filterMode === 'favorites') {
      list = list.filter((t) => t.isFavorite);
    } else if (filterMode !== 'all') {
      const pl = playlists.find((p) => p.id === filterMode);
      if (pl) {
        const set = new Set(pl.trackIds);
        list = list.filter((t) => set.has(t.id));
      }
    }

    if (formatFilter !== 'ALL') {
      list = list.filter((t) => t.format === formatFilter);
    }

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q) ||
          t.year.includes(q)
      );
    }
    return list;
  }, [tracks, playlists, filterMode, formatFilter, query]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setIsImporting(true);
    try {
      await onImportFiles(e.target.files);
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlName.trim()) return;
    onCreatePlaylist(newPlName.trim(), 'Personal brutalist collection', []);
    setNewPlName('');
    setShowNewPl(false);
  };

  return (
    <div>
      {/* Hidden native inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.flac,.wav,.ogg,.m4a,.opus,.aac,.lrc"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            01 // LOCAL AUDIO VAULT ({tracks.length} INDEXED)
          </div>
          <h1 className="lk-display-title">LIBRARY</h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            className="lk-btn lk-btn-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
          >
            <Upload size={14} /> {isImporting ? 'INDEXING...' : 'IMPORT AUDIO / .LRC'}
          </button>
          <button
            className="lk-btn lk-hide-mobile"
            onClick={() => folderInputRef.current?.click()}
            disabled={isImporting}
          >
            <FolderOpen size={14} /> IMPORT FOLDER
          </button>
          <button className="lk-btn" onClick={() => setShowNewPl((s) => !s)}>
            <Plus size={14} /> NEW PLAYLIST
          </button>
        </div>
      </div>

      {/* Optional New Playlist Creator */}
      {showNewPl && (
        <form
          onSubmit={handleCreatePlaylistSubmit}
          style={{
            display: 'flex',
            gap: 8,
            padding: '14px 28px',
            borderBottom: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
          }}
        >
          <input
            className="lk-input"
            placeholder="Playlist title (e.g., MIDNIGHT CONCRETE, GYM PHONK)..."
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            autoFocus
          />
          <button type="submit" className="lk-btn lk-btn-primary">
            CREATE
          </button>
        </form>
      )}

      {/* Playlists & Filter Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          padding: '14px 28px',
          borderBottom: '1px solid var(--border-grid)',
        }}
      >
        <button
          className={`lk-btn ${filterMode === 'all' ? 'lk-btn-primary' : ''}`}
          onClick={() => setFilterMode('all')}
        >
          ALL ({tracks.length})
        </button>
        <button
          className={`lk-btn ${filterMode === 'favorites' ? 'lk-btn-primary' : ''}`}
          onClick={() => setFilterMode('favorites')}
        >
          FAVOURITES ({tracks.filter((t) => t.isFavorite).length})
        </button>
        {playlists.map((pl) => (
          <div key={pl.id} style={{ display: 'inline-flex' }}>
            <button
              className={`lk-btn ${filterMode === pl.id ? 'lk-btn-primary' : ''}`}
              onClick={() => setFilterMode(pl.id)}
            >
              {pl.name} ({pl.trackIds.length})
            </button>
            <button
              className="lk-btn"
              style={{ borderLeft: 'none', padding: '10px 8px' }}
              onClick={() => {
                onDeletePlaylist(pl.id);
                if (filterMode === pl.id) setFilterMode('all');
              }}
              title="Delete playlist"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>

      {/* Search + Codec Filter Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: 12,
          padding: '14px 28px',
          borderBottom: '1px solid var(--border-grid)',
          alignItems: 'center',
        }}
      >
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: 12, color: 'var(--ink-secondary)' }}
          />
          <input
            className="lk-input"
            style={{ paddingLeft: 36 }}
            placeholder="Search by title, artist, album, genre, or release year..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {formats.map((fmt) => (
            <button
              key={fmt}
              className={`lk-btn mono ${formatFilter === fmt ? 'lk-btn-accent' : ''}`}
              style={{ padding: '8px 10px', fontSize: 11 }}
              onClick={() => setFormatFilter(fmt)}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Table Header */}
      <div
        className="lk-track-row mono"
        style={{
          fontSize: 10,
          color: 'var(--ink-secondary)',
          cursor: 'default',
          background: 'var(--bg-surface)',
        }}
      >
        <span>#</span>
        <span className="lk-hide-mobile">ART</span>
        <span>TITLE / ARTIST</span>
        <span className="lk-hide-mobile">ALBUM</span>
        <span className="lk-hide-mobile">FORMAT</span>
        <span>TIME</span>
        <span style={{ textAlign: 'right' }}>ACT</span>
      </div>

      {/* Track Rows */}
      {filteredTracks.length === 0 ? (
        <div className="lk-section-pad" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <Disc3 size={32} style={{ color: 'var(--ink-secondary)', marginBottom: 12 }} />
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>NO TRACKS MATCH FILTER</div>
          <div className="lk-muted" style={{ fontSize: 13 }}>
            Tap IMPORT AUDIO above or drag MP3, FLAC, WAV, or .LRC files anywhere onto the screen.
          </div>
        </div>
      ) : (
        filteredTracks.map((track, idx) => {
          const active = track.id === currentTrackId;
          return (
            <div key={track.id}>
              <div
                className={`lk-track-row ${active ? 'playing' : ''}`}
                onClick={() => onPlayTrack(track, filteredTracks)}
              >
                <span className="mono" style={{ fontSize: 11 }}>
                  {active && isPlaying ? '▶' : String(idx + 1).padStart(2, '0')}
                </span>

                <div
                  className="lk-hide-mobile"
                  style={{
                    width: 36,
                    height: 36,
                    border: '1px solid var(--border-grid)',
                    background: 'var(--bg-canvas)',
                    overflow: 'hidden',
                  }}
                >
                  {track.artworkUrl && (
                    <img
                      src={track.artworkUrl}
                      alt={track.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 14,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {track.title}
                  </div>
                  <div
                    className="lk-muted"
                    style={{
                      fontSize: 12,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {track.artist} {track.lyrics.length > 0 ? '· LRC' : ''}
                  </div>
                </div>

                <div
                  className="lk-muted lk-hide-mobile"
                  style={{
                    fontSize: 12,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {track.album}
                </div>

                <div className="lk-hide-mobile">
                  <span className="lk-badge">{track.format}</span>
                </div>

                <span className="mono" style={{ fontSize: 12 }}>
                  {formatTime(track.duration)}
                </span>

                <div
                  style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="lk-icon-btn"
                    style={{ width: 30, height: 30 }}
                    onClick={() => onToggleFavorite(track.id)}
                    title="Favourite"
                  >
                    <Heart size={13} fill={track.isFavorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    className="lk-icon-btn lk-hide-mobile"
                    style={{ width: 30, height: 30 }}
                    onClick={() => onAddToQueue(track)}
                    title="Add to queue"
                  >
                    <ListPlus size={13} />
                  </button>
                  {playlists.length > 0 && (
                    <button
                      className="lk-icon-btn lk-hide-mobile"
                      style={{ width: 30, height: 30 }}
                      onClick={() =>
                        setPlaylistMenuTrackId((prev) => (prev === track.id ? null : track.id))
                      }
                      title="Add to playlist"
                    >
                      <Plus size={13} />
                    </button>
                  )}
                  {!track.isDemo && (
                    <button
                      className="lk-icon-btn lk-hide-mobile"
                      style={{ width: 30, height: 30 }}
                      onClick={() => onDeleteTrack(track.id)}
                      title="Remove from local vault"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              {playlistMenuTrackId === track.id && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 28px',
                    background: 'var(--bg-surface)',
                    borderBottom: '1px solid var(--border-grid)',
                  }}
                >
                  <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    ADD TO PLAYLIST:
                  </span>
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      className="lk-btn"
                      style={{ padding: '5px 10px', fontSize: 11 }}
                      onClick={() => {
                        onAddTrackToPlaylist(pl.id, track.id);
                        setPlaylistMenuTrackId(null);
                      }}
                    >
                      <Play size={10} /> {pl.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
