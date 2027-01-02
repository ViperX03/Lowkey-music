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
  LayoutGrid,
  List,
  Pencil,
  Radio,
  Download,
  X,
} from 'lucide-react';
import type { Playlist, ThemePreset, Track } from '../types/music';
import { formatTime } from './TransportDeck';
import { triggerTactileClick } from '../engine/tactile';

interface LibraryViewProps {
  tracks: Track[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  theme: ThemePreset;
  userName: string;
  onImportFiles: (files: FileList) => Promise<void>;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onStartSeamlessRadio: (seedTrack: Track) => void;
  onAddToQueue: (track: Track) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onEditTrackMeta: (
    id: string,
    patch: { title: string; artist: string; album: string; year: string; genre: string; artworkUrl?: string }
  ) => void;
  onCreatePlaylist: (name: string, description: string, trackIds: string[]) => void;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  theme,
  userName,
  onImportFiles,
  onPlayTrack,
  onStartSeamlessRadio,
  onAddToQueue,
  onToggleFavorite,
  onDeleteTrack,
  onEditTrackMeta,
  onCreatePlaylist,
  onAddTrackToPlaylist,
  onDeletePlaylist,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'favorites' | string>('all');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'albums'>('table');
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const [showNewPl, setShowNewPl] = useState(false);
  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null);

  // Built-in Tag & Cover Art Editor Modal state
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editAlbum, setEditAlbum] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editGenre, setEditGenre] = useState('');
  const [editArtwork, setEditArtwork] = useState<string | undefined>(undefined);

  const openTagEditor = (track: Track) => {
    setEditingTrack(track);
    setEditTitle(track.title);
    setEditArtist(track.artist);
    setEditAlbum(track.album);
    setEditYear(track.year);
    setEditGenre(track.genre);
    setEditArtwork(track.artworkUrl);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setEditArtwork(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveTagEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack) return;
    onEditTrackMeta(editingTrack.id, {
      title: editTitle.trim() || editingTrack.title,
      artist: editArtist.trim() || editingTrack.artist,
      album: editAlbum.trim() || editingTrack.album,
      year: editYear.trim() || editingTrack.year,
      genre: editGenre.trim() || editingTrack.genre,
      artworkUrl: editArtwork,
    });
    triggerTactileClick('heavy');
    setEditingTrack(null);
  };

  const formats = useMemo(() => {
    const set = new Set<string>(['ALL']);
    tracks.forEach((t) => set.add(t.format));
    return Array.from(set);
  }, [tracks]);

  const activePlaylist = useMemo(
    () => (filterMode !== 'all' && filterMode !== 'favorites' ? playlists.find((p) => p.id === filterMode) || null : null),
    [filterMode, playlists]
  );

  const filteredTracks = useMemo(() => {
    let list = tracks;
    if (filterMode === 'favorites') {
      list = list.filter((t) => t.isFavorite);
    } else if (activePlaylist) {
      const set = new Set(activePlaylist.trackIds);
      list = list.filter((t) => set.has(t.id));
    }

    if (selectedAlbum) {
      list = list.filter((t) => t.album === selectedAlbum);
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
  }, [tracks, activePlaylist, filterMode, selectedAlbum, formatFilter, query]);

  // Grouped albums for Swiss Contact-Sheet Album Wall
  const albums = useMemo(() => {
    const map = new Map<string, { album: string; artist: string; year: string; artwork?: string; tracks: Track[] }>();
    for (const t of filteredTracks) {
      const key = t.album || 'Local Library';
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { album: key, artist: t.artist, year: t.year, artwork: t.artworkUrl, tracks: [t] });
      } else {
        existing.tracks.push(t);
        if (!existing.artwork && t.artworkUrl) existing.artwork = t.artworkUrl;
      }
    }
    return Array.from(map.values());
  }, [filteredTracks]);

  const exportMixtapePoster = (pl: Playlist) => {
    const plTracks = tracks.filter((t) => pl.trackIds.includes(t.id));
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = theme.canvas;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = theme.borderGrid;
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, 968, 1808);

    // Header bar
    ctx.fillStyle = theme.accent;
    ctx.fillRect(96, 108, 28, 84);
    ctx.fillStyle = theme.inkPrimary;
    ctx.font = '800 32px monospace';
    ctx.fillText('LOWKEY // MIXTAPE LINER SHEET', 144, 144);
    ctx.fillStyle = theme.inkSecondary;
    ctx.font = '500 24px monospace';
    ctx.fillText(`CURATED BY ${userName.toUpperCase()}  ·  ${plTracks.length} TRACKS`, 144, 186);

    ctx.font = '800 76px sans-serif';
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(pl.name.toUpperCase().slice(0, 20), 96, 305);

    ctx.strokeStyle = theme.borderGrid;
    ctx.beginPath();
    ctx.moveTo(56, 360);
    ctx.lineTo(1024, 360);
    ctx.stroke();

    // Tracklist rows
    let y = 430;
    plTracks.slice(0, 16).forEach((t, idx) => {
      ctx.font = '600 26px monospace';
      ctx.fillStyle = theme.accent;
      ctx.fillText(String(idx + 1).padStart(2, '0'), 96, y);

      ctx.font = '700 30px sans-serif';
      ctx.fillStyle = theme.inkPrimary;
      ctx.fillText(t.title.slice(0, 32), 165, y);

      ctx.font = '500 22px monospace';
      ctx.fillStyle = theme.inkSecondary;
      ctx.fillText(`${t.artist.slice(0, 28)}  //  ${t.format}`, 165, y + 32);

      ctx.textAlign = 'right';
      ctx.fillText(formatTime(t.duration), 980, y);
      ctx.textAlign = 'left';

      ctx.strokeStyle = theme.borderGrid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(96, y + 48);
      ctx.lineTo(980, y + 48);
      ctx.stroke();

      y += 80;
    });

    const totalSec = plTracks.reduce((a, b) => a + (b.duration || 0), 0);
    ctx.font = '700 26px monospace';
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(`TOTAL RUNTIME: ${formatTime(totalSec)}`, 96, 1790);
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accent;
    ctx.fillText('LOWKEY ARCHIVE V2.0', 980, 1790);

    const a = document.createElement('a');
    a.download = `LOWKEY-MIXTAPE-${pl.name.replace(/\s+/g, '-')}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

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
      {/* Hidden file inputs */}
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
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleCoverUpload}
      />

      {/* Header */}
      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            01 // LOCAL AUDIO VAULT ({tracks.length} INDEXED · AUTO-BPM & WAVEFORMS)
          </div>
          <h1 className="lk-display-title">
            {selectedAlbum ? selectedAlbum : activePlaylist ? activePlaylist.name : 'LIBRARY'}
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          <button
            className="lk-btn lk-btn-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
          >
            <Upload size={13} /> {isImporting ? 'ANALYZING...' : 'IMPORT AUDIO / .LRC'}
          </button>
          <button
            className="lk-btn lk-hide-mobile"
            onClick={() => folderInputRef.current?.click()}
            disabled={isImporting}
          >
            <FolderOpen size={13} /> FOLDER
          </button>
          <button className="lk-btn" onClick={() => setShowNewPl((s) => !s)}>
            <Plus size={13} /> PLAYLIST
          </button>
          <button
            className={`lk-icon-btn ${viewMode === 'table' ? 'active' : ''}`}
            onClick={() => { triggerTactileClick(); setViewMode('table'); setSelectedAlbum(null); }}
            title="Technical Table View"
          >
            <List size={15} />
          </button>
          <button
            className={`lk-icon-btn ${viewMode === 'albums' ? 'active' : ''}`}
            onClick={() => { triggerTactileClick(); setViewMode('albums'); setSelectedAlbum(null); }}
            title="Swiss Contact-Sheet Album Wall"
          >
            <LayoutGrid size={15} />
          </button>
        </div>
      </div>

      {/* Playlist Creator */}
      {showNewPl && (
        <form
          onSubmit={handleCreatePlaylistSubmit}
          style={{
            display: 'flex',
            gap: 8,
            padding: '12px 28px',
            borderBottom: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
          }}
        >
          <input
            className="lk-input"
            placeholder="Playlist title (e.g., NIGHT DRIVE, HEAVY PHONK)..."
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            autoFocus
          />
          <button type="submit" className="lk-btn lk-btn-primary">
            CREATE
          </button>
        </form>
      )}

      {/* Filter & Playlist Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 7,
          padding: '12px 28px',
          borderBottom: '1px solid var(--border-grid)',
        }}
      >
        <button
          className={`lk-btn ${filterMode === 'all' && !selectedAlbum ? 'lk-btn-primary' : ''}`}
          onClick={() => { setFilterMode('all'); setSelectedAlbum(null); }}
        >
          ALL ({tracks.length})
        </button>
        <button
          className={`lk-btn ${filterMode === 'favorites' ? 'lk-btn-primary' : ''}`}
          onClick={() => { setFilterMode('favorites'); setSelectedAlbum(null); }}
        >
          FAVOURITES ({tracks.filter((t) => t.isFavorite).length})
        </button>
        {playlists.map((pl) => (
          <div key={pl.id} style={{ display: 'inline-flex' }}>
            <button
              className={`lk-btn ${filterMode === pl.id ? 'lk-btn-primary' : ''}`}
              onClick={() => { setFilterMode(pl.id); setSelectedAlbum(null); }}
            >
              {pl.name} ({pl.trackIds.length})
            </button>
            <button
              className="lk-btn"
              style={{ borderLeft: 'none', padding: '9px 8px' }}
              onClick={() => exportMixtapePoster(pl)}
              title="Export Mixtape Liner-Note Poster (1080×1920 PNG)"
            >
              <Download size={12} />
            </button>
            <button
              className="lk-btn"
              style={{ borderLeft: 'none', padding: '9px 8px' }}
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
        {selectedAlbum && (
          <button className="lk-btn lk-btn-accent" onClick={() => setSelectedAlbum(null)}>
            <X size={12} /> EXIT ALBUM: {selectedAlbum}
          </button>
        )}
      </div>

      {/* Search + Format Filter */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: 10,
          padding: '12px 28px',
          borderBottom: '1px solid var(--border-grid)',
          alignItems: 'center',
        }}
      >
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--ink-secondary)' }} />
          <input
            className="lk-input"
            style={{ paddingLeft: 34 }}
            placeholder="Search title, artist, album, genre, or year..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {formats.map((fmt) => (
            <button
              key={fmt}
              className={`lk-btn mono ${formatFilter === fmt ? 'lk-btn-accent' : ''}`}
              style={{ padding: '7px 9px', fontSize: 10 }}
              onClick={() => setFormatFilter(fmt)}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* View Mode 1: Swiss Contact-Sheet Album Wall */}
      {viewMode === 'albums' && !selectedAlbum ? (
        <div className="lk-album-wall">
          {albums.map((alb) => (
            <div
              key={alb.album}
              className="lk-album-cell"
              onClick={() => { triggerTactileClick(); setSelectedAlbum(alb.album); }}
            >
              <div
                style={{
                  width: '100%',
                  aspectRatio: '1 / 1',
                  borderBottom: '1px solid var(--border-grid)',
                  background: 'var(--bg-surface)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {alb.artwork ? (
                  <img
                    src={alb.artwork}
                    alt={alb.album}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Disc3 size={48} style={{ color: 'var(--ink-secondary)' }} />
                )}
              </div>
              <div style={{ padding: '12px 14px' }}>
                <div style={{ fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {alb.album}
                </div>
                <div className="mono" style={{ fontSize: 10, opacity: 0.72, marginTop: 4 }}>
                  {alb.artist} · {alb.tracks.length} TRK · {alb.year}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Table Header */}
          <div
            className="lk-track-row mono"
            style={{ fontSize: 10, color: 'var(--ink-secondary)', cursor: 'default', background: 'var(--bg-surface)' }}
          >
            <span>#</span>
            <span className="lk-hide-mobile">ART</span>
            <span>TITLE / ARTIST</span>
            <span className="lk-hide-mobile">ALBUM</span>
            <span className="lk-hide-mobile">SPEC</span>
            <span>TIME</span>
            <span style={{ textAlign: 'right' }}>ACTIONS</span>
          </div>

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
                    onClick={() => { triggerTactileClick(); onPlayTrack(track, filteredTracks); }}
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
                      <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {track.title}
                      </div>
                      <div className="lk-muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {track.artist}
                        {track.bpm ? ` · ${track.bpm} BPM` : ''}
                        {track.lyrics.length > 0 ? ' · LRC' : ''}
                      </div>
                    </div>

                    <div className="lk-muted lk-hide-mobile" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {track.album}
                    </div>

                    <div className="lk-hide-mobile">
                      <span className="lk-badge">{track.format}</span>
                    </div>

                    <span className="mono" style={{ fontSize: 11.5 }}>
                      {formatTime(track.duration)}
                    </span>

                    <div
                      style={{ display: 'flex', justifyContent: 'flex-end', gap: 3 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="lk-icon-btn"
                        style={{ width: 28, height: 28 }}
                        onClick={() => { triggerTactileClick(); onToggleFavorite(track.id); }}
                        title="Favourite"
                      >
                        <Heart size={12} fill={track.isFavorite ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        className="lk-icon-btn"
                        style={{ width: 28, height: 28 }}
                        onClick={() => { triggerTactileClick(); onStartSeamlessRadio(track); }}
                        title="Start Local Seamless Radio from this song"
                      >
                        <Radio size={12} />
                      </button>
                      <button
                        className="lk-icon-btn lk-hide-mobile"
                        style={{ width: 28, height: 28 }}
                        onClick={() => openTagEditor(track)}
                        title="Edit Tags & Cover Art"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        className="lk-icon-btn lk-hide-mobile"
                        style={{ width: 28, height: 28 }}
                        onClick={() => { triggerTactileClick(); onAddToQueue(track); }}
                        title="Add to active queue"
                      >
                        <ListPlus size={12} />
                      </button>
                      {playlists.length > 0 && (
                        <button
                          className="lk-icon-btn lk-hide-mobile"
                          style={{ width: 28, height: 28 }}
                          onClick={() => setPlaylistMenuTrackId((prev) => (prev === track.id ? null : track.id))}
                          title="Add to playlist"
                        >
                          <Plus size={12} />
                        </button>
                      )}
                      {!track.isDemo && (
                        <button
                          className="lk-icon-btn lk-hide-mobile"
                          style={{ width: 28, height: 28 }}
                          onClick={() => onDeleteTrack(track.id)}
                          title="Delete from vault"
                        >
                          <Trash2 size={12} />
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
                      <span className="mono" style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>
                        ADD TO PLAYLIST:
                      </span>
                      {playlists.map((pl) => (
                        <button
                          key={pl.id}
                          className="lk-btn"
                          style={{ padding: '5px 9px', fontSize: 10 }}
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
        </>
      )}

      {/* Built-in Tag & Cover Art Editor Modal */}
      {editingTrack && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(0,0,0,0.68)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setEditingTrack(null)}
        >
          <form
            onSubmit={saveTagEdit}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(520px, 100%)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-grid)',
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="mono" style={{ fontSize: 12, color: 'var(--accent-signal)' }}>
                TAG & COVER ART EDITOR
              </span>
              <button type="button" className="lk-icon-btn" onClick={() => setEditingTrack(null)}>
                <X size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <div
                style={{
                  width: 84,
                  height: 84,
                  border: '1px solid var(--border-grid)',
                  background: 'var(--bg-surface)',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {editArtwork && (
                  <img src={editArtwork} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                )}
              </div>
              <button type="button" className="lk-btn" onClick={() => coverInputRef.current?.click()}>
                <Upload size={13} /> REPLACE COVER ART
              </button>
            </div>

            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 4 }}>TITLE</label>
              <input className="lk-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 4 }}>ARTIST</label>
                <input className="lk-input" value={editArtist} onChange={(e) => setEditArtist(e.target.value)} />
              </div>
              <div>
                <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 4 }}>ALBUM</label>
                <input className="lk-input" value={editAlbum} onChange={(e) => setEditAlbum(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 4 }}>GENRE</label>
                <input className="lk-input" value={editGenre} onChange={(e) => setEditGenre(e.target.value)} />
              </div>
              <div>
                <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 4 }}>YEAR</label>
                <input className="lk-input" value={editYear} onChange={(e) => setEditYear(e.target.value)} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
              <button type="button" className="lk-btn" onClick={() => setEditingTrack(null)}>CANCEL</button>
              <button type="submit" className="lk-btn lk-btn-primary">SAVE METADATA</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
