import React, { useEffect, useState } from 'react';
import {
  Sliders,
  BookOpen,
  Disc,
  Trash2,
  Waves,
  BookmarkPlus,
  Repeat,
  CloudRain,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import type {
  AmbientState,
  EQPresetName,
  EQState,
  FXState,
  JournalEntry,
  Track,
} from '../types/music';
import { DEFAULT_AMBIENT_STATE, DEFAULT_FX_STATE, EQ_FREQUENCIES, EQ_PRESETS } from '../data/themes';
import { audioEngine } from '../engine/audioEngine';
import { triggerTactileClick } from '../engine/tactile';
import { formatTime } from './TransportDeck';

interface NowPlayingViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  eq: EQState;
  fx: FXState;
  ambient: AmbientState;
  loopA: number | null;
  loopB: number | null;
  journalEntries: JournalEntry[];
  onSeek: (sec: number) => void;
  onChangeEQ: (next: EQState) => void;
  onChangeFX: (next: FXState) => void;
  onChangeAmbient: (next: AmbientState) => void;
  onSetLoopA: (sec: number | null) => void;
  onSetLoopB: (sec: number | null) => void;
  onAddMarker: (trackId: string, time: number, label: string) => void;
  onDeleteMarker: (trackId: string, markerId: string) => void;
  onAddJournalNote: (trackId: string, note: string) => void;
  onDeleteJournalNote: (entryId: string) => void;
}

export const NowPlayingView: React.FC<NowPlayingViewProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  eq,
  fx,
  ambient,
  loopA,
  loopB,
  journalEntries,
  onSeek,
  onChangeEQ,
  onChangeFX,
  onChangeAmbient,
  onSetLoopA,
  onSetLoopB,
  onAddMarker,
  onDeleteMarker,
  onAddJournalNote,
  onDeleteJournalNote,
}) => {
  const [bars, setBars] = useState<number[]>(() => new Array(24).fill(0.08));
  const [noteInput, setNoteInput] = useState('');
  const [markerLabel, setMarkerLabel] = useState('');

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
          Select a track from Library, Radio, or Discover to activate real-time PCM metering, Live FX, Ambient Mixer, and Track DNA.
        </p>
      </div>
    );
  }

  const isLive = Boolean(currentTrack.isLive);
  const trackNotes = journalEntries.filter((j) => j.trackId === currentTrack.id);
  const peaks =
    currentTrack.waveformPeaks && currentTrack.waveformPeaks.length > 0
      ? currentTrack.waveformPeaks
      : Array.from({ length: 64 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.42 + currentTrack.title.length)));

  const progressRatio = !isLive && duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const applyPreset = (name: Exclude<EQPresetName, 'Custom'>) => {
    triggerTactileClick();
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

  const submitMarker = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLive) return;
    onAddMarker(currentTrack.id, currentTime, markerLabel.trim().toUpperCase() || 'DROP MARKER');
    triggerTactileClick('heavy');
    setMarkerLabel('');
  };

  return (
    <div className="lk-split-12">
      {/* Left 5 Columns: Artwork + Live Meter + Track DNA */}
      <div className="lk-col-5" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)' }}>
          02 // SIGNAL MONITOR & TRACK DNA
        </div>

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
            {currentTrack.format} {currentTrack.bpm ? `// ${currentTrack.bpm} BPM` : ''}
          </div>
        </div>

        {/* Live PCM Spectrum */}
        <div style={{ border: '1px solid var(--border-grid)', padding: 12, background: 'var(--bg-surface)' }}>
          <div
            className="mono"
            style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--ink-secondary)', marginBottom: 8 }}
          >
            <span>{audioEngine.isDirectMode ? 'DIRECT STREAM METER' : 'LIVE PCM SPECTRUM'}</span>
            <span>{isPlaying ? 'SIGNAL ACTIVE' : 'STANDBY'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 50 }}>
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
            ['SOURCE', currentTrack.source.toUpperCase()],
            ['GENRE / YEAR', `${currentTrack.genre} · ${currentTrack.year}`],
            ['TEMPO / ENERGY', currentTrack.bpm ? `${currentTrack.bpm} BPM · ${(currentTrack.energy || 'mid').toUpperCase()}` : 'N/A'],
            ['CODEC / RATE', `${currentTrack.format}${currentTrack.bitrate ? ` · ${currentTrack.bitrate}` : ''}`],
            ['PLAY COUNT', String(currentTrack.playCount)],
          ].map(([k, v]) => (
            <div
              key={k}
              style={{
                display: 'grid',
                gridTemplateColumns: '115px 1fr',
                padding: '7px 11px',
                borderBottom: '1px solid var(--border-grid)',
                fontSize: 12,
              }}
            >
              <span className="mono lk-muted" style={{ fontSize: 10 }}>{k}</span>
              <span style={{ fontWeight: 600, wordBreak: 'break-word' }}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right 7 Columns: Barcode Waveform + Markers/A-B Loop + Live FX Rack + EQ + Ambient Mixer + Journal */}
      <div className="lk-col-7" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div>
          <h1 className="lk-display-title" style={{ marginBottom: 6 }}>{currentTrack.title}</h1>
          <div style={{ fontSize: 17, color: 'var(--ink-secondary)', fontWeight: 500 }}>
            {currentTrack.artist} — <span className="serif" style={{ fontStyle: 'italic' }}>{currentTrack.album}</span>
          </div>
        </div>

        {/* True Barcode Waveform Scrubber + Drop Markers + A-B Section Loop */}
        {!isLive && (
          <section style={{ border: '1px solid var(--border-grid)', padding: 16, background: 'var(--bg-surface)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <span className="mono" style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Waves size={13} /> BARCODE WAVEFORM SCRUBBER
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  className={`lk-btn mono ${loopA !== null ? 'lk-btn-accent' : ''}`}
                  style={{ padding: '5px 8px', fontSize: 10 }}
                  onClick={() => { triggerTactileClick(); onSetLoopA(loopA !== null ? null : currentTime); }}
                >
                  <Repeat size={11} /> {loopA !== null ? `A: ${formatTime(loopA)}` : 'SET LOOP A'}
                </button>
                <button
                  className={`lk-btn mono ${loopB !== null ? 'lk-btn-accent' : ''}`}
                  style={{ padding: '5px 8px', fontSize: 10 }}
                  disabled={loopA === null}
                  onClick={() => {
                    triggerTactileClick();
                    onSetLoopB(loopB !== null ? null : Math.max((loopA || 0) + 1, currentTime));
                  }}
                >
                  {loopB !== null ? `B: ${formatTime(loopB)}` : 'SET LOOP B'}
                </button>
                {(loopA !== null || loopB !== null) && (
                  <button
                    className="lk-btn mono"
                    style={{ padding: '5px 8px', fontSize: 10 }}
                    onClick={() => { onSetLoopA(null); onSetLoopB(null); }}
                  >
                    CLEAR LOOP
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Barcode Bars */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                height: 68,
                cursor: 'pointer',
                padding: '6px 0',
              }}
              onClick={(e) => {
                if (!duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                triggerTactileClick();
                onSeek(ratio * duration);
              }}
            >
              {loopA !== null && loopB !== null && duration > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${(loopA / duration) * 100}%`,
                    width: `${Math.max(1, ((loopB - loopA) / duration) * 100)}%`,
                    background: 'color-mix(in srgb, var(--accent-signal) 22%, transparent)',
                    borderLeft: '2px solid var(--accent-signal)',
                    borderRight: '2px solid var(--accent-signal)',
                    pointerEvents: 'none',
                  }}
                />
              )}
              {peaks.map((amp, i) => {
                const barPos = i / peaks.length;
                const played = barPos <= progressRatio;
                return (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: `${Math.max(14, Math.round(amp * 100))}%`,
                      background: played ? 'var(--accent-signal)' : 'var(--ink-secondary)',
                      opacity: played ? 1 : 0.48,
                    }}
                  />
                );
              })}
            </div>

            {/* Drop Markers Row */}
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-grid)' }}>
              <form onSubmit={submitMarker} style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                <input
                  className="lk-input"
                  style={{ padding: '7px 10px', fontSize: 12 }}
                  placeholder={`Pin marker at ${formatTime(currentTime)} (e.g. DROP, GUITAR SOLO)...`}
                  value={markerLabel}
                  onChange={(e) => setMarkerLabel(e.target.value)}
                />
                <button type="submit" className="lk-btn lk-btn-primary">
                  <BookmarkPlus size={13} /> PIN
                </button>
              </form>
              {currentTrack.markers && currentTrack.markers.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {currentTrack.markers.map((m) => (
                    <div key={m.id} style={{ display: 'inline-flex' }}>
                      <button
                        className="lk-btn mono"
                        style={{ padding: '5px 9px', fontSize: 10 }}
                        onClick={() => { triggerTactileClick(); onSeek(m.time); }}
                      >
                        {formatTime(m.time)} // {m.label}
                      </button>
                      <button
                        className="lk-btn"
                        style={{ borderLeft: 'none', padding: '5px 6px' }}
                        onClick={() => onDeleteMarker(currentTrack.id, m.id)}
                        title="Remove marker"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Live Audio FX Rack (Slowed + Reverb, Bass Exciter, Tape Warmth) */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 16, background: 'var(--bg-surface)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <span className="mono" style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} /> LIVE AUDIO FX RACK {audioEngine.isDirectMode ? '(LOCAL / CORS TRACKS)' : ''}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                className="lk-btn lk-btn-accent mono"
                style={{ padding: '5px 9px', fontSize: 10 }}
                onClick={() => {
                  triggerTactileClick('heavy');
                  onChangeFX({ playbackRate: 0.85, vinylPitchLink: true, reverbMix: 0.48, bassExciter: 0.2, tapeWarmth: 0.28 });
                }}
              >
                SLOWED + REVERB
              </button>
              <button
                className="lk-btn mono"
                style={{ padding: '5px 9px', fontSize: 10 }}
                onClick={() => {
                  triggerTactileClick('heavy');
                  onChangeFX({ playbackRate: 1.2, vinylPitchLink: true, reverbMix: 0.12, bassExciter: 0.25, tapeWarmth: 0 });
                }}
              >
                SPED UP 1.2X
              </button>
              <button
                className="lk-btn mono"
                style={{ padding: '5px 9px', fontSize: 10 }}
                onClick={() => {
                  triggerTactileClick();
                  onChangeFX({ ...DEFAULT_FX_STATE });
                }}
              >
                <RotateCcw size={11} /> BYPASS
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                SPEED ({fx.playbackRate.toFixed(2)}x)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0.65}
                max={1.45}
                step={0.01}
                value={fx.playbackRate}
                onChange={(e) => onChangeFX({ ...fx, playbackRate: parseFloat(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                HALL REVERB ({Math.round(fx.reverbMix * 100)}%)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0}
                max={0.85}
                step={0.01}
                value={fx.reverbMix}
                onChange={(e) => onChangeFX({ ...fx, reverbMix: parseFloat(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                BASS EXCITER ({Math.round(fx.bassExciter * 100)}%)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0}
                max={1}
                step={0.02}
                value={fx.bassExciter}
                onChange={(e) => onChangeFX({ ...fx, bassExciter: parseFloat(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                TAPE WARMTH ({Math.round(fx.tapeWarmth * 100)}%)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0}
                max={1}
                step={0.02}
                value={fx.tapeWarmth}
                onChange={(e) => onChangeFX({ ...fx, tapeWarmth: parseFloat(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              className={`lk-btn mono ${fx.vinylPitchLink ? 'lk-btn-primary' : ''}`}
              style={{ fontSize: 10, padding: '6px 10px' }}
              onClick={() => { triggerTactileClick(); onChangeFX({ ...fx, vinylPitchLink: !fx.vinylPitchLink }); }}
            >
              VINYL PITCH LINK: {fx.vinylPitchLink ? 'ON (DEEP PITCH)' : 'OFF (TIME-STRETCH)'}
            </button>
          </div>
        </section>

        {/* 5-Band Parametric Equalizer + Per-Device Profiles */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 16, background: 'var(--bg-surface)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
              <Sliders size={13} /> 5-BAND EQ & DEVICE PROFILES ({eq.preset.toUpperCase()})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {(Object.keys(EQ_PRESETS) as Array<Exclude<EQPresetName, 'Custom'>>).map((preset) => (
                <button
                  key={preset}
                  className={`lk-btn mono ${eq.preset === preset ? 'lk-btn-primary' : ''}`}
                  style={{ padding: '4px 8px', fontSize: 10 }}
                  onClick={() => applyPreset(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {EQ_FREQUENCIES.map((freq, idx) => (
              <div
                key={freq}
                style={{
                  border: '1px solid var(--border-grid)',
                  padding: '10px 6px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  background: 'var(--bg-canvas)',
                }}
              >
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--accent-signal)' }}>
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
                <span className="mono lk-muted" style={{ fontSize: 9.5 }}>
                  {freq >= 1000 ? `${(freq / 1000).toFixed(1)}kHz` : `${freq}Hz`}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border-grid)',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <button
              className={`lk-btn ${eq.replayGain ? 'lk-btn-primary' : ''}`}
              style={{ fontSize: 10, padding: '6px 10px' }}
              onClick={() => onChangeEQ({ ...eq, replayGain: !eq.replayGain })}
            >
              REPLAYGAIN (-14 LUFS): {eq.replayGain ? 'ON' : 'OFF'}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="mono lk-muted" style={{ fontSize: 10 }}>CROSSFADE:</span>
              {[0, 2, 4, 6].map((sec) => (
                <button
                  key={sec}
                  className={`lk-btn mono ${eq.crossfadeSec === sec ? 'lk-btn-accent' : ''}`}
                  style={{ padding: '5px 8px', fontSize: 10 }}
                  onClick={() => onChangeEQ({ ...eq, crossfadeSec: sec })}
                >
                  {sec === 0 ? 'OFF' : `${sec}S`}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Ambient Soundscape Layering Mixer */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 16, background: 'var(--bg-surface)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="mono" style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>
              <CloudRain size={13} /> AMBIENT SOUNDSCAPE LAYER MIXER
            </span>
            <button
              className="lk-btn mono"
              style={{ padding: '4px 8px', fontSize: 10 }}
              onClick={() => onChangeAmbient({ ...DEFAULT_AMBIENT_STATE })}
            >
              MUTE ALL
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
            {(
              [
                ['rain', 'RAIN'],
                ['vinyl', 'VINYL CRACKLE'],
                ['tapeHiss', 'TAPE HISS'],
                ['brownNoise', 'BROWN NOISE'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                  {label} ({Math.round(ambient[key] * 100)}%)
                </label>
                <input
                  type="range"
                  className="lk-range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient[key]}
                  onChange={(e) => onChangeAmbient({ ...ambient, [key]: parseFloat(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Personal Music Journal */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 16 }}>
          <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, marginBottom: 12 }}>
            <BookOpen size={13} /> PERSONAL MUSIC JOURNAL ({trackNotes.length})
          </div>
          <form onSubmit={submitNote} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <input
              className="lk-input"
              placeholder="Attach a memory, production note, or listening context..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
            <button type="submit" className="lk-btn lk-btn-primary">LOG</button>
          </form>
          {trackNotes.length === 0 ? (
            <div className="lk-muted" style={{ fontSize: 12.5 }}>
              No journal notes archived for this track yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {trackNotes.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    border: '1px solid var(--border-grid)',
                    padding: 11,
                    background: 'var(--bg-surface)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <div className="serif" style={{ fontSize: 19, lineHeight: 1.25 }}>“{entry.note}”</div>
                    <div className="mono lk-muted" style={{ fontSize: 10, marginTop: 4 }}>
                      {new Date(entry.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button className="lk-icon-btn" onClick={() => onDeleteJournalNote(entry.id)} title="Delete">
                    <Trash2 size={12} />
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
