import React, { useEffect, useMemo, useRef } from 'react';
import { Upload } from 'lucide-react';
import type { LyricLine, Track } from '../types/music';
import { parseLrc } from '../engine/metadataParser';
import { formatTime } from './TransportDeck';

interface LyricsViewProps {
  currentTrack: Track | null;
  currentTime: number;
  onSeek: (sec: number) => void;
  onAttachLyrics: (trackId: string, lines: LyricLine[]) => void;
}

export const LyricsView: React.FC<LyricsViewProps> = ({
  currentTrack,
  currentTime,
  onSeek,
  onAttachLyrics,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const activeIdx = useMemo(() => {
    if (!currentTrack || currentTrack.lyrics.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < currentTrack.lyrics.length; i++) {
      if (currentTime >= currentTrack.lyrics[i].time) idx = i;
      else break;
    }
    return idx;
  }, [currentTrack, currentTime]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeIdx]);

  const handleLrcUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentTrack) return;
    const text = await file.text();
    const parsed = parseLrc(text);
    if (parsed.length > 0) {
      onAttachLyrics(currentTrack.id, parsed);
    }
    e.target.value = '';
  };

  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <input
        ref={inputRef}
        type="file"
        accept=".lrc,.txt"
        style={{ display: 'none' }}
        onChange={handleLrcUpload}
      />

      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            03 // SYNCHRONIZED EDITORIAL LYRICS
          </div>
          <h1 className="lk-display-title">
            {currentTrack ? currentTrack.title : 'LYRICS STAGE'}
          </h1>
        </div>
        {currentTrack && (
          <button className="lk-btn lk-btn-primary" onClick={() => inputRef.current?.click()}>
            <Upload size={14} /> ATTACH .LRC FILE
          </button>
        )}
      </div>

      <div className="lk-section-pad" style={{ flex: 1, maxWidth: 880 }}>
        {!currentTrack ? (
          <div className="lk-muted">Load any track to view time-synced lyrics.</div>
        ) : currentTrack.lyrics.length === 0 ? (
          <div style={{ border: '1px solid var(--border-grid)', padding: 28, background: 'var(--bg-surface)' }}>
            <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>
              NO SYNCHRONIZED LYRICS ATTACHED
            </div>
            <p className="lk-muted" style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 16 }}>
              Drop a matching <code>.lrc</code> file alongside your audio when importing, or tap{' '}
              <strong>ATTACH .LRC FILE</strong> above to bind time-coded lyrics permanently to this track.
            </p>
            <button className="lk-btn lk-btn-primary" onClick={() => inputRef.current?.click()}>
              <Upload size={14} /> LOAD .LRC SIDECAR
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingBottom: 80 }}>
            {currentTrack.lyrics.map((line, i) => {
              const isActive = i === activeIdx;
              return (
                <button
                  key={`${line.time}-${i}`}
                  ref={isActive ? activeRef : null}
                  onClick={() => onSeek(line.time)}
                  style={{
                    textAlign: 'left',
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr',
                    gap: 16,
                    alignItems: 'baseline',
                    padding: '10px 14px',
                    borderLeft: isActive ? '4px solid var(--accent-signal)' : '4px solid transparent',
                    background: isActive ? 'var(--bg-surface)' : 'transparent',
                    opacity: isActive ? 1 : i < activeIdx ? 0.42 : 0.68,
                    transition: 'opacity 180ms ease, background 180ms ease',
                  }}
                >
                  <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    {formatTime(line.time)}
                  </span>
                  <span
                    className="serif"
                    style={{
                      fontSize: isActive ? 'clamp(1.9rem, 3.6vw, 2.9rem)' : 'clamp(1.35rem, 2.4vw, 1.9rem)',
                      lineHeight: 1.12,
                      color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    {line.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
