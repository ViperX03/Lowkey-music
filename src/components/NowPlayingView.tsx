import React, { useEffect, useState } from 'react';
import { Sliders, BookOpen, Disc, Gauge, Trash2 } from 'lucide-react';
import type { EQPresetName, EQState, JournalEntry, Track } from '../types/music';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../data/themes';
import { audioEngine } from '../engine/audioEngine';
import { formatTime } from './TransportDeck';

interface NowPlayingViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  eq: EQState;
  playbackRate: number;
  journalEntries: JournalEntry[];
  onChangeEQ: (next: EQState) => void;
  onChangePlaybackRate: (rate: number) => void;
  onAddJournalNote: (trackId: string, note: string) => void;
  onDeleteJournalNote: (entryId: string) => void;
}

export const NowPlayingView: React.FC<NowPlayingViewProps> = ({
  currentTrack,
  isPlaying,
  eq,
  playbackRate,
  journalEntries,
  onChangeEQ,
  onChangePlaybackRate,
  onAddJournalNote,
  onDeleteJournalNote,
}) => {
  const [bars, setBars] = useState<number[]>(() => new Array(24).fill(0.08));
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (isPlaying) {
        setBars(audioEngine.getFrequencyBars(24));
      } else {
        setBars((prev) => prev.map((v) => Math.max(0.04, v * 0.86)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  if (!currentTrack) {
    return (
      <div className="lk-section-pad">
        <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
          02 // PRECISION DECK
        </div>
        <h1 className="lk-display-title">NO TRACK LOADED</h1>
        <p className="lk-muted" style={{ marginTop: 12 }}>
          Select a track from Library to activate real-time PCM metering, 5-band parametric EQ, and Track DNA.
        </p>
      </div>
    );
  }

  const trackNotes = journalEntries.filter((j) => j.trackId === currentTrack.id);

  const applyPreset = (name: Exclude<EQPresetName, 'Custom'>) => {
    onChangeEQ({ ...eq, preset: name, bands: [...EQ_PRESETS[name]] as EQState['bands'] });
  };

  const updateBand = (index: number, value: number) => {
    const nextBands = [...eq.bands] as EQState['bands'];
    nextBands[index] = value;
    onChangeEQ({ ...eq, preset: 'Custom', bands: nextBands });
  };

  const submitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    onAddJournalNote(currentTrack.id, noteInput.trim());
    setNoteInput('');
  };

  return (
    <div className="lk-split-12">
      {/* Left 5 Columns: Oversized Artwork + Real-Time Spectrum + Track DNA */}
      <div className="lk-col-5" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)' }}>
          02 // SIGNAL MONITOR & TRACK DNA
        </div>

        {/* Framed Square Artwork */}
        <div
          style={{
            width: '100%',
            aspectRatio: '1 / 1',
            border: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {currentTrack.artworkUrl ? (
            <img
              src={currentTrack.artworkUrl}
              alt={currentTrack.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <Disc size={72} style={{ color: 'var(--ink-secondary)' }} />
          )}
          <div
            className="mono"
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              padding: '4px 8px',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-grid)',
              fontSize: 10,
            }}
          >
            {currentTrack.format} {currentTrack.sampleRate ? `// ${currentTrack.sampleRate}` : ''}
          </div>
        </div>

        {/* Real-Time Brutalist Frequency Analyzer */}
        <div style={{ border: '1px solid var(--border-grid)', padding: 12, background: 'var(--bg-surface)' }}>
          <div
            className="mono"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10,
              color: 'var(--ink-secondary)',
              marginBottom: 8,
            }}
          >
            <span>LIVE PCM SPECTRUM</span>
            <span>{isPlaying ? 'SIGNAL ACTIVE' : 'STANDBY'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 52 }}>
            {bars.map((val, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${Math.max(8, Math.round(val * 100))}%`,
                  background: val > 0.72 ? 'var(--accent-signal)' : 'var(--ink-primary)',
                  transition: 'height 55ms linear',
                }}
              />
            ))}
          </div>
        </div>

        {/* Track DNA Table */}
        <div style={{ border: '1px solid var(--border-grid)' }}>
          {[
            ['TITLE', currentTrack.title],
            ['ARTIST', currentTrack.artist],
            ['ALBUM', currentTrack.album],
            ['RELEASE', currentTrack.year],
            ['GENRE', currentTrack.genre],
            ['DURATION', formatTime(currentTrack.duration)],
            ['CODEC / RATE', `${currentTrack.format}${currentTrack.bitrate ? ` · ${currentTrack.bitrate}` : ''}`],
            [
              'FILE SIZE',
              currentTrack.fileSize
                ? `${(currentTrack.fileSize / (1024 * 1024)).toFixed(2)} MB`
                : 'SYNTHESIZED MASTER',
            ],
            ['PLAY COUNT', String(currentTrack.playCount)],
          ].map(([k, v]) => (
            <div
              key={k}
              style={{
                display: 'grid',
                gridTemplateColumns: '115px 1fr',
                padding: '8px 12px',
                borderBottom: '1px solid var(--border-grid)',
                fontSize: 12,
              }}
            >
              <span className="mono lk-muted" style={{ fontSize: 10 }}>
                {k}
              </span>
              <span style={{ fontWeight: 600, wordBreak: 'break-word' }}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right 7 Columns: 5-Band Parametric EQ + Signal Chain + Personal Music Journal */}
      <div className="lk-col-7" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div>
          <h1 className="lk-display-title" style={{ marginBottom: 8 }}>
            {currentTrack.title}
          </h1>
          <div style={{ fontSize: 18, color: 'var(--ink-secondary)', fontWeight: 500 }}>
            {currentTrack.artist} — <span className="serif" style={{ fontStyle: 'italic' }}>{currentTrack.album}</span>
          </div>
        </div>

        {/* 5-Band Parametric Equalizer */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 18, background: 'var(--bg-surface)' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              marginBottom: 16,
            }}
          >
            <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <Sliders size={14} /> 5-BAND PARAMETRIC EQUALIZER ({eq.preset.toUpperCase()})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(Object.keys(EQ_PRESETS) as Array<Exclude<EQPresetName, 'Custom'>>).map((preset) => (
                <button
                  key={preset}
                  className={`lk-btn mono ${eq.preset === preset ? 'lk-btn-primary' : ''}`}
                  style={{ padding: '5px 9px', fontSize: 10 }}
                  onClick={() => applyPreset(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
            {EQ_FREQUENCIES.map((freq, idx) => (
              <div
                key={freq}
                style={{
                  border: '1px solid var(--border-grid)',
                  padding: '12px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 10,
                  background: 'var(--bg-canvas)',
                }}
              >
                <span className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)' }}>
                  {eq.bands[idx] > 0 ? `+${eq.bands[idx].toFixed(1)}` : eq.bands[idx].toFixed(1)} dB
                </span>
                <input
                  type="range"
                  className="lk-range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={eq.bands[idx]}
                  onChange={(e) => updateBand(idx, parseFloat(e.target.value))}
                  style={{ width: '100%' }}
                />
                <span className="mono lk-muted" style={{ fontSize: 10 }}>
                  {freq >= 1000 ? `${(freq / 1000).toFixed(1)}kHz` : `${freq}Hz`}
                </span>
              </div>
            ))}
          </div>

          {/* Signal Processing Strip */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid var(--border-grid)',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <button
              className={`lk-btn ${eq.replayGain ? 'lk-btn-primary' : ''}`}
              onClick={() => onChangeEQ({ ...eq, replayGain: !eq.replayGain })}
            >
              REPLAYGAIN (-14 LUFS): {eq.replayGain ? 'ON' : 'OFF'}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="mono lk-muted" style={{ fontSize: 10 }}>
                CROSSFADE:
              </span>
              {[0, 2, 4, 6].map((sec) => (
                <button
                  key={sec}
                  className={`lk-btn mono ${eq.crossfadeSec === sec ? 'lk-btn-accent' : ''}`}
                  style={{ padding: '6px 9px', fontSize: 10 }}
                  onClick={() => onChangeEQ({ ...eq, crossfadeSec: sec })}
                >
                  {sec === 0 ? 'OFF' : `${sec}S`}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Gauge size={13} className="lk-muted" />
              {[0.75, 1, 1.25, 1.5].map((rate) => (
                <button
                  key={rate}
                  className={`lk-btn mono ${playbackRate === rate ? 'lk-btn-primary' : ''}`}
                  style={{ padding: '6px 8px', fontSize: 10 }}
                  onClick={() => onChangePlaybackRate(rate)}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Personal Music Journal */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 18 }}>
          <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, marginBottom: 14 }}>
            <BookOpen size={14} /> PERSONAL MUSIC JOURNAL ({trackNotes.length})
          </div>

          <form onSubmit={submitNote} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <input
              className="lk-input"
              placeholder="Attach a memory, production note, or listening context to this track..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
            <button type="submit" className="lk-btn lk-btn-primary">
              LOG NOTE
            </button>
          </form>

          {trackNotes.length === 0 ? (
            <div className="lk-muted" style={{ fontSize: 13 }}>
              No journal notes archived for this track yet. Notes are stored privately on your device.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {trackNotes.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    border: '1px solid var(--border-grid)',
                    padding: 12,
                    background: 'var(--bg-surface)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div className="serif" style={{ fontSize: 20, lineHeight: 1.25 }}>
                      “{entry.note}”
                    </div>
                    <div className="mono lk-muted" style={{ fontSize: 10, marginTop: 6 }}>
                      ARCHIVED {new Date(entry.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    className="lk-icon-btn"
                    onClick={() => onDeleteJournalNote(entry.id)}
                    title="Delete entry"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
