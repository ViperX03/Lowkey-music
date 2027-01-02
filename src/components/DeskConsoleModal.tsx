import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Play, Pause, SkipBack, SkipForward, Disc3 } from 'lucide-react';
import type { ThemePreset, Track } from '../types/music';
import { audioEngine } from '../engine/audioEngine';
import { formatTime } from './TransportDeck';

interface DeskConsoleModalProps {
  open: boolean;
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  theme: ThemePreset;
  accentHex: string;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export const DeskConsoleModal: React.FC<DeskConsoleModalProps> = ({
  open,
  track,
  isPlaying,
  currentTime,
  duration,
  theme,
  accentHex,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
}) => {
  const [clock, setClock] = useState(() => new Date());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setClock(new Date()), 1000);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = theme.surface;
          ctx.fillRect(0, 0, w, h);

          // Center reference hairline
          ctx.strokeStyle = theme.borderGrid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          // Live Oscilloscope wave
          const samples = isPlaying ? audioEngine.getTimeDomainSamples() : new Array(96).fill(0);
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          samples.forEach((s, i) => {
            const x = (i / (samples.length - 1)) * w;
            const y = h / 2 + s * (h * 0.42);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [open, isPlaying, theme, accentHex]);

  const currentLyric = useMemo(() => {
    if (!track || track.lyrics.length === 0) return null;
    let line: string | null = null;
    for (const l of track.lyrics) {
      if (currentTime >= l.time) line = l.text;
      else break;
    }
    return line;
  }, [track, currentTime]);

  if (!open) return null;

  const hh = String(clock.getHours()).padStart(2, '0');
  const mm = String(clock.getMinutes()).padStart(2, '0');
  const ss = String(clock.getSeconds()).padStart(2, '0');

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'var(--bg-canvas)',
        color: 'var(--ink-primary)',
        display: 'grid',
        gridTemplateRows: '64px 1fr 96px',
      }}
    >
      {/* Top Instrument Strip */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '0 28px',
          borderBottom: '1px solid var(--border-grid)',
        }}
      >
        <div className="mono" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="lk-live-dot" style={{ opacity: isPlaying ? 1 : 0.3 }} />
          LOWKEY // DESK CONSOLE STANDBY MODE
        </div>
        <button className="lk-btn" onClick={onClose}>
          <X size={14} /> EXIT CONSOLE (ESC)
        </button>
      </div>

      {/* Center Braun Hardware Split */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          alignItems: 'center',
          gap: 32,
          padding: '28px 40px',
          overflowY: 'auto',
        }}
      >
        {/* Left: Oversized Tabular Clock + Live Oscilloscope */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            className="mono"
            style={{
              fontSize: 'clamp(3.6rem, 9vw, 7.5rem)',
              fontWeight: 700,
              lineHeight: 0.9,
              letterSpacing: '-0.05em',
            }}
          >
            {hh}:{mm}
            <span style={{ fontSize: '0.35em', color: 'var(--accent-signal)', marginLeft: 8 }}>{ss}</span>
          </div>
          <div className="mono lk-muted" style={{ fontSize: 12 }}>
            {clock.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()}
          </div>

          <div style={{ border: '1px solid var(--border-grid)' }}>
            <canvas ref={canvasRef} width={560} height={110} style={{ width: '100%', height: 110, display: 'block' }} />
          </div>

          {currentLyric && (
            <div className="serif" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.5rem)', lineHeight: 1.15 }}>
              “{currentLyric}”
            </div>
          )}
        </div>

        {/* Right: Framed Album Sleeve + Track Title */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 'min(340px, 68vw)',
              aspectRatio: '1 / 1',
              border: '1px solid var(--border-grid)',
              background: 'var(--bg-surface)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {track?.artworkUrl ? (
              <img src={track.artworkUrl} alt={track.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <Disc3 size={64} className="lk-muted" />
            )}
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.03em' }}>
              {track ? track.title : 'STANDBY'}
            </div>
            <div className="mono lk-muted" style={{ fontSize: 12, marginTop: 4 }}>
              {track ? `${track.artist} // ${track.format}` : 'NO ACTIVE SIGNAL'}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Minimal Transport */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 32px',
          borderTop: '1px solid var(--border-grid)',
          background: 'var(--bg-surface)',
        }}
      >
        <span className="mono" style={{ fontSize: 12 }}>
          {track?.isLive ? 'LIVE BROADCAST' : `${formatTime(currentTime)} / ${formatTime(duration)}`}
        </span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="lk-icon-btn" onClick={onPrev}><SkipBack size={16} /></button>
          <button className="lk-btn lk-btn-primary" style={{ width: 56, height: 36 }} onClick={onTogglePlay}>
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button className="lk-icon-btn" onClick={onNext}><SkipForward size={16} /></button>
        </div>
        <span className="mono lk-muted lk-hide-mobile" style={{ fontSize: 11 }}>
          PRESS SPACE TO PLAY/PAUSE
        </span>
      </div>
    </div>
  );
};
