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
  Monitor,
  Radio,
} from 'lucide-react';
import type { QueueSlotId, RepeatMode, Track } from '../types/music';
import { triggerTactileClick } from '../engine/tactile';

interface TransportDeckProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  sleepLabel: string | null;
  activeSlotLabel: string;
  activeSlotId: QueueSlotId;
  fxActive: boolean;
  ambientActive: boolean;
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
  onOpenDeskConsole: () => void;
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
  activeSlotLabel,
  fxActive,
  ambientActive,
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
  onOpenDeskConsole,
  onToggleFavorite,
}) => {
  const isLive = Boolean(currentTrack?.isLive);
  const pct = !isLive && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : isLive && isPlaying ? 100 : 0;

  const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isLive || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <footer className="lk-transport">
      {/* Top 4px precision seek rail */}
      <div className="lk-transport-progress-top" onClick={handleBarClick} title={isLive ? 'Live Stream' : 'Click to seek'}>
        <div className="lk-transport-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      {/* Left: Track Info */}
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, cursor: 'pointer' }}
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
          ) : isLive ? (
            <Radio size={20} style={{ color: 'var(--accent-signal)' }} />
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
              fontSize: 13.5,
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
              gap: 6,
              fontSize: 11.5,
              color: 'var(--ink-secondary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginTop: 2,
            }}
          >
            {isLive && (
              <span className="lk-badge lk-badge-accent">
                <span className="lk-live-dot" /> ON AIR
              </span>
            )}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {currentTrack ? currentTrack.artist : 'Import audio or open Radio'}
            </span>
            {currentTrack && !isLive && (
              <span className="lk-badge lk-hide-mobile">{currentTrack.format}</span>
            )}
          </div>
        </div>

        {currentTrack && !isLive && (
          <button
            className={`lk-icon-btn lk-hide-mobile ${currentTrack.isFavorite ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              triggerTactileClick();
              onToggleFavorite(currentTrack.id);
            }}
            title="Favourite"
          >
            <Heart size={14} fill={currentTrack.isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Mobile compact buttons */}
      <div className="lk-mobile-only-controls">
        <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onPrev(); }} aria-label="Previous">
          <SkipBack size={15} />
        </button>
        <button className="lk-icon-btn active" onClick={() => { triggerTactileClick('heavy'); onTogglePlay(); }} aria-label="Play or Pause">
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onNext(); }} aria-label="Next">
          <SkipForward size={15} />
        </button>
        <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onOpenDeskConsole(); }} aria-label="Desk Console">
          <Monitor size={15} />
        </button>
        <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onToggleQueue(); }} aria-label="Queue">
          <ListMusic size={15} />
        </button>
      </div>

      {/* Desktop Center: Transport + Scrubber */}
      <div
        className="lk-transport-center-desktop"
        style={{ display: 'flex', flexDirection: 'column', gap: 7, alignItems: 'center' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <button
            className={`lk-icon-btn ${shuffle ? 'active' : ''}`}
            onClick={() => { triggerTactileClick(); onToggleShuffle(); }}
            title="Shuffle"
          >
            <Shuffle size={13} />
          </button>
          <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onPrev(); }} title="Previous">
            <SkipBack size={14} />
          </button>
          <button
            className="lk-btn lk-btn-primary"
            style={{ width: 44, height: 34, padding: 0 }}
            onClick={() => { triggerTactileClick('heavy'); onTogglePlay(); }}
            title="Play / Pause (Space)"
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onNext(); }} title="Next">
            <SkipForward size={14} />
          </button>
          <button
            className={`lk-icon-btn ${repeatMode !== 'off' ? 'active' : ''}`}
            onClick={() => { triggerTactileClick(); onCycleRepeat(); }}
            title={`Repeat: ${repeatMode}`}
          >
            {repeatMode === 'one' ? <Repeat1 size={13} /> : <Repeat size={13} />}
          </button>
          {(fxActive || ambientActive) && (
            <button
              className="lk-badge lk-badge-accent"
              style={{ marginLeft: 6 }}
              onClick={onOpenNowPlaying}
              title="Audio DSP or Ambient active — click to inspect in Deck"
            >
              {fxActive ? 'FX' : ''}{fxActive && ambientActive ? '+' : ''}{ambientActive ? 'AMB' : ''}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', maxWidth: 460 }}>
          <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-secondary)', width: 42 }}>
            {isLive ? 'LIVE' : formatTime(currentTime)}
          </span>
          <input
            type="range"
            className="lk-range"
            min={0}
            max={isLive ? 1 : duration || 1}
            step={0.1}
            disabled={isLive}
            value={isLive ? 1 : Math.min(currentTime, duration || 1)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            style={{ flex: 1, opacity: isLive ? 0.5 : 1 }}
          />
          <span
            className="mono"
            style={{ fontSize: 10.5, color: 'var(--ink-secondary)', width: 42, textAlign: 'right' }}
          >
            {isLive ? '∞' : formatTime(duration)}
          </span>
        </div>
      </div>

      {/* Desktop Right: Sleep, Desk Console, Lyrics, Multi-Queue, Volume */}
      <div
        className="lk-transport-right-desktop"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}
      >
        {sleepLabel && (
          <span className="lk-badge lk-badge-accent">
            <Clock size={10} /> {sleepLabel}
          </span>
        )}
        <button
          className="lk-icon-btn"
          onClick={() => { triggerTactileClick(); onOpenDeskConsole(); }}
          title="Desk Console / Standby Mode"
        >
          <Monitor size={14} />
        </button>
        <button className="lk-icon-btn" onClick={() => { triggerTactileClick(); onOpenLyrics(); }} title="Lyrics">
          <AlignLeft size={14} />
        </button>
        <button
          className="lk-btn mono"
          style={{ height: 34, padding: '0 9px', fontSize: 10 }}
          onClick={() => { triggerTactileClick(); onToggleQueue(); }}
          title="Multi-Queue Manager & Sleep Timer"
        >
          <ListMusic size={13} /> {activeSlotLabel}
        </button>
        <button
          className="lk-icon-btn"
          onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
          title="Mute / Unmute"
        >
          {volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
        <input
          type="range"
          className="lk-range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          style={{ width: 68 }}
          aria-label="Volume"
        />
      </div>
    </footer>
  );
};
