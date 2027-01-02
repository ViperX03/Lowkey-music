import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Upload, Sparkles, Loader2 } from 'lucide-react';
import type { LyricLine, Track } from '../types/music';
import { parseLrc } from '../engine/metadataParser';
import { fetchSyncedLyricsLRCLIB } from '../engine/onlineServices';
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
  const [fetching, setFetching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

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

  useEffect(() => {
    setStatusMsg(null);
  }, [currentTrack?.id]);

  const handleLrcUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentTrack) return;
    const text = await file.text();
    const parsed = parseLrc(text);
    if (parsed.length > 0) {
      onAttachLyrics(currentTrack.id, parsed);
      setStatusMsg(`LOADED ${parsed.length} LINES FROM LOCAL .LRC`);
    }
    e.target.value = '';
  };

  const handleAutoFetchLRCLIB = async () => {
    if (!currentTrack) return;
    setFetching(true);
    setStatusMsg('QUERYING LRCLIB OPEN LYRICS ARCHIVE...');
    try {
      const res = await fetchSyncedLyricsLRCLIB({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        duration: currentTrack.duration,
      });
      if (res && res.lines.length > 0) {
        onAttachLyrics(currentTrack.id, res.lines);
        setStatusMsg(`SAVED ${res.lines.length} LINES (${res.sourceLabel}) TO LOCAL VAULT`);
      } else {
        setStatusMsg('NO MATCH ON LRCLIB — TIP: CHECK SONG TITLE/ARTIST IN TAG EDITOR OR UPLOAD .LRC');
      }
    } catch {
      setStatusMsg('NETWORK UNAVAILABLE — LRCLIB REQUIRES INTERNET FOR INITIAL FETCH');
    } finally {
      setFetching(false);
    }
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
            03 // SYNCHRONIZED EDITORIAL LYRICS (LOCAL .LRC + LRCLIB)
          </div>
          <h1 className="lk-display-title">
            {currentTrack ? currentTrack.title : 'LYRICS STAGE'}
          </h1>
        </div>
        {currentTrack && !currentTrack.isLive && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="lk-btn lk-btn-accent"
              onClick={() => void handleAutoFetchLRCLIB()}
              disabled={fetching}
            >
              {fetching ? <Loader2 size={13} /> : <Sparkles size={13} />}
              {fetching ? 'FETCHING...' : 'AUTO-FETCH SYNCED (LRCLIB)'}
            </button>
            <button className="lk-btn lk-btn-primary" onClick={() => inputRef.current?.click()}>
              <Upload size={13} /> UPLOAD .LRC
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div
          className="mono"
          style={{
            padding: '10px 28px',
            fontSize: 11,
            color: 'var(--accent-signal)',
            borderBottom: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
          }}
        >
          {statusMsg}
        </div>
      )}

      <div className="lk-section-pad" style={{ flex: 1, maxWidth: 880 }}>
        {!currentTrack ? (
          <div className="lk-muted">Load any track to view time-synced lyrics.</div>
        ) : currentTrack.isLive ? (
          <div className="lk-muted">Live radio broadcasts do not provide track-level synchronized lyrics.</div>
        ) : currentTrack.lyrics.length === 0 ? (
          <div style={{ border: '1px solid var(--border-grid)', padding: 26, background: 'var(--bg-surface)' }}>
            <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 8 }}>
              NO SYNCHRONIZED LYRICS ATTACHED YET
            </div>
            <p className="lk-muted" style={{ fontSize: 13.5, lineHeight: 1.5, marginBottom: 18 }}>
              Tap <strong>AUTO-FETCH SYNCED (LRCLIB)</strong> to automatically pull time-coded lyrics from the free open LRCLIB database and save them offline into your local vault, or load your own <code>.lrc</code> file.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="lk-btn lk-btn-accent" onClick={() => void handleAutoFetchLRCLIB()} disabled={fetching}>
                <Sparkles size={13} /> AUTO-FETCH FROM LRCLIB
              </button>
              <button className="lk-btn" onClick={() => inputRef.current?.click()}>
                <Upload size={13} /> LOAD LOCAL .LRC
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 80 }}>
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
                    padding: '9px 14px',
                    borderLeft: isActive ? '4px solid var(--accent-signal)' : '4px solid transparent',
                    background: isActive ? 'var(--bg-surface)' : 'transparent',
                    opacity: isActive ? 1 : i < activeIdx ? 0.42 : 0.7,
                    transition: 'opacity 180ms ease, background 180ms ease',
                  }}
                >
                  <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    {formatTime(line.time)}
                  </span>
                  <span
                    className="serif"
                    style={{
                      fontSize: isActive ? 'clamp(1.85rem, 3.6vw, 2.85rem)' : 'clamp(1.3rem, 2.3vw, 1.85rem)',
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
