import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  ListMusic,
  AlignLeft,
  Heart,
  Clock,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types/music';

interface TransportDeckProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  sleepLabel: string | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleQueue: () => void;
  onOpenLyrics: () => void;
  onOpenNowPlaying: () => void;
  onToggleFavorite: (id: string) => void;
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TransportDeck: React.FC<TransportDeckProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  shuffle,
  repeatMode,
  sleepLabel,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onCycleRepeat,
  onToggleQueue,
  onOpenLyrics,
  onOpenNowPlaying,
  onToggleFavorite,
}) => {
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <footer className="lk-transport">
      {/* Top 3px precision seek rail across entire width */}
      <div className="lk-transport-progress-top" onClick={handleBarClick} title="Click to seek">
        <div className="lk-transport-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      {/* Left: Track Info */}
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, cursor: 'pointer' }}
        onClick={onOpenNowPlaying}
      >
        <div
          style={{
            width: 48,
            height: 48,
            flexShrink: 0,
            border: '1px solid var(--border-grid)',
            background: 'var(--bg-canvas)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {currentTrack?.artworkUrl ? (
            <img
              src={currentTrack.artworkUrl}
              alt={currentTrack.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <span className="mono" style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>
              LK
            </span>
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: 14,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {currentTrack ? currentTrack.title : 'NO SIGNAL LOADED'}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--ink-secondary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <span>{currentTrack ? currentTrack.artist : 'Import local audio to begin'}</span>
            {currentTrack && (
              <span className="lk-badge lk-badge-accent lk-hide-mobile">{currentTrack.format}</span>
            )}
          </div>
        </div>

        {currentTrack && (
          <button
            className={`lk-icon-btn lk-hide-mobile ${currentTrack.isFavorite ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(currentTrack.id);
            }}
            title="Favourite"
          >
            <Heart size={15} fill={currentTrack.isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Mobile compact buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="lk-mobile-only-controls">
        <style>{`
          .lk-mobile-only-controls { display: none !important; }
          @media (max-width: 960px) {
            .lk-mobile-only-controls { display: flex !important; }
          }
        `}</style>
        <button className="lk-icon-btn" onClick={onPrev} aria-label="Previous">
          <SkipBack size={16} />
        </button>
        <button className="lk-icon-btn active" onClick={onTogglePlay} aria-label="Play or Pause">
          {isPlaying ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <button className="lk-icon-btn" onClick={onNext} aria-label="Next">
          <SkipForward size={16} />
        </button>
        <button className="lk-icon-btn" onClick={onToggleQueue} aria-label="Queue">
          <ListMusic size={16} />
        </button>
      </div>

      {/* Desktop Center: Precision Transport + Scrubber */}
      <div
        className="lk-transport-center-desktop"
        style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className={`lk-icon-btn ${shuffle ? 'active' : ''}`}
            onClick={onToggleShuffle}
            title="Shuffle"
          >
            <Shuffle size={14} />
          </button>
          <button className="lk-icon-btn" onClick={onPrev} title="Previous">
            <SkipBack size={15} />
          </button>
          <button
            className="lk-btn lk-btn-primary"
            style={{ width: 44, height: 36, padding: 0 }}
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button className="lk-icon-btn" onClick={onNext} title="Next">
            <SkipForward size={15} />
          </button>
          <button
            className={`lk-icon-btn ${repeatMode !== 'off' ? 'active' : ''}`}
            onClick={onCycleRepeat}
            title={`Repeat: ${repeatMode}`}
          >
            {repeatMode === 'one' ? <Repeat1 size={14} /> : <Repeat size={14} />}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', maxWidth: 460 }}>
          <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)', width: 40 }}>
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            className="lk-range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            style={{ flex: 1 }}
          />
          <span
            className="mono"
            style={{ fontSize: 11, color: 'var(--ink-secondary)', width: 40, textAlign: 'right' }}
          >
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* Desktop Right: Sleep, Lyrics, Queue, Volume */}
      <div
        className="lk-transport-right-desktop"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}
      >
        {sleepLabel && (
          <span className="lk-badge lk-badge-accent">
            <Clock size={11} /> {sleepLabel}
          </span>
        )}
        <button className="lk-icon-btn" onClick={onOpenLyrics} title="Lyrics">
          <AlignLeft size={15} />
        </button>
        <button className="lk-icon-btn" onClick={onToggleQueue} title="Queue & Sleep Timer">
          <ListMusic size={15} />
        </button>
        <button
          className="lk-icon-btn"
          onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
          title="Mute / Unmute"
        >
          {volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
        <input
          type="range"
          className="lk-range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          style={{ width: 82 }}
          aria-label="Volume"
        />
      </div>
    </footer>
  );
};
