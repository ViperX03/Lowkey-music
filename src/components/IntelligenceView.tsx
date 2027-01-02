import React, { useMemo, useState } from 'react';
import { Download, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ListeningEvent, ThemePreset, Track } from '../types/music';

interface IntelligenceViewProps {
  tracks: Track[];
  events: ListeningEvent[];
  theme: ThemePreset;
  userName: string;
  onWipeHistory: () => void;
}

export const IntelligenceView: React.FC<IntelligenceViewProps> = ({
  tracks,
  events,
  theme,
  userName,
  onWipeHistory,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);

  const stats = useMemo(() => {
    const totalSeconds = events.reduce((acc, e) => acc + e.secondsPlayed, 0);
    const totalPlays = events.length;
    const skips = events.filter((e) => e.skipped).length;

    const artistMap = new Map<string, number>();
    const trackMap = new Map<string, { title: string; artist: string; count: number }>();
    const genreMap = new Map<string, number>();
    const hourBuckets = new Array<number>(24).fill(0);

    for (const ev of events) {
      artistMap.set(ev.artist, (artistMap.get(ev.artist) || 0) + ev.secondsPlayed);
      genreMap.set(ev.genre, (genreMap.get(ev.genre) || 0) + 1);
      const prev = trackMap.get(ev.trackId) || { title: ev.title, artist: ev.artist, count: 0 };
      prev.count += 1;
      trackMap.set(ev.trackId, prev);
      const hr = new Date(ev.startedAt).getHours();
      hourBuckets[hr] += 1;
    }

    const topArtists = Array.from(artistMap.entries()).sort((a, b) => b[1] - a[1]);
    const topTracks = Array.from(trackMap.values()).sort((a, b) => b.count - a.count);
    const topGenres = Array.from(genreMap.entries()).sort((a, b) => b[1] - a[1]);
    const peakHour = hourBuckets.indexOf(Math.max(...hourBuckets));

    return {
      totalMinutes: Math.round(totalSeconds / 60),
      totalSeconds: Math.round(totalSeconds),
      totalPlays,
      skips,
      uniqueArtists: artistMap.size,
      topArtist: topArtists[0]?.[0] || null,
      topTrack: topTracks[0] || null,
      topGenre: topGenres[0]?.[0] || null,
      hourBuckets,
      peakHour,
    };
  }, [events]);

  const year = new Date().getFullYear();

  const slides = [
    {
      kicker: `LOWKEY REWIND // ${year}`,
      headline: `${stats.totalMinutes > 0 ? stats.totalMinutes : stats.totalSeconds} ${
        stats.totalMinutes > 0 ? 'MINUTES' : 'SECONDS'
      }`,
      sub:
        stats.totalPlays === 0
          ? 'No completed plays logged yet. Listen to tracks to build your real private archive.'
          : `Logged across ${stats.totalPlays} real playback sessions (${stats.uniqueArtists} unique artists).`,
    },
    {
      kicker: 'MOST PLAYED OBSESSION',
      headline: stats.topTrack ? stats.topTrack.title : 'INSUFFICIENT DATA',
      sub: stats.topTrack
        ? `${stats.topTrack.artist} · Replayed ${stats.topTrack.count} time(s).`
        : 'Play more tracks so LOWKEY REWIND can verify your #1 track honestly without fabricating stats.',
    },
    {
      kicker: 'SIGNATURE ARTIST & ERA',
      headline: stats.topArtist || 'STILL DISCOVERING',
      sub: stats.topGenre
        ? `Primary sonic territory: ${stats.topGenre}. Peak listening hour: ${String(stats.peakHour).padStart(2, '0')}:00.`
        : `Local vault holds ${tracks.length} indexed tracks.`,
    },
  ];

  const exportRewindPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = theme.canvas;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = theme.borderGrid;
    ctx.lineWidth = 4;
    ctx.strokeRect(64, 64, 952, 1792);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(108, 128, 36, 120);
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillRect(156, 168, 36, 80);
    ctx.fillRect(204, 200, 36, 48);

    ctx.font = '700 32px monospace';
    ctx.fillStyle = theme.inkSecondary;
    ctx.fillText(`LOWKEY REWIND // ${year}`, 108, 320);

    ctx.font = '800 120px sans-serif';
    ctx.fillStyle = theme.inkPrimary;
    const metricVal = stats.totalMinutes > 0 ? `${stats.totalMinutes} MIN` : `${stats.totalSeconds} SEC`;
    ctx.fillText(metricVal, 108, 520);

    ctx.strokeStyle = theme.borderGrid;
    ctx.beginPath();
    ctx.moveTo(64, 620);
    ctx.lineTo(1016, 620);
    ctx.stroke();

    ctx.font = '600 28px monospace';
    ctx.fillStyle = theme.accent;
    ctx.fillText('TOP ARTIST', 108, 720);
    ctx.font = '800 66px sans-serif';
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText((stats.topArtist || 'N/A').slice(0, 22), 108, 810);

    ctx.font = '600 28px monospace';
    ctx.fillStyle = theme.accent;
    ctx.fillText('MOST REPLAYED TRACK', 108, 980);
    ctx.font = '700 54px sans-serif';
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText((stats.topTrack?.title || 'N/A').slice(0, 28), 108, 1060);

    ctx.font = '600 28px monospace';
    ctx.fillStyle = theme.inkSecondary;
    ctx.fillText(`SESSIONS: ${stats.totalPlays}   //   ARTISTS: ${stats.uniqueArtists}`, 108, 1260);
    ctx.fillText(`PRIMARY GENRE: ${(stats.topGenre || 'LOCAL ARCHIVE').toUpperCase()}`, 108, 1320);

    ctx.fillStyle = theme.inkPrimary;
    ctx.font = '800 44px sans-serif';
    ctx.fillText('LOWKEY', 108, 1760);
    ctx.font = '500 26px monospace';
    ctx.fillStyle = theme.inkSecondary;
    ctx.fillText(`CURATED BY ${userName.toUpperCase()} // V2.0`, 310, 1758);

    const link = document.createElement('a');
    link.download = `LOWKEY-REWIND-${year}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const maxBucket = Math.max(1, ...stats.hourBuckets);

  return (
    <div>
      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            07 // LISTENING INTELLIGENCE & ANNUAL RECAP
          </div>
          <h1 className="lk-display-title">REWIND & LOGS</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="lk-btn lk-btn-primary" onClick={exportRewindPng}>
            <Download size={13} /> EXPORT 1080×1920 CARD
          </button>
          <button className="lk-btn" onClick={onWipeHistory}>
            <Trash2 size={13} /> WIPE HISTORY
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          borderBottom: '1px solid var(--border-grid)',
        }}
      >
        {[
          ['LOGGED PLAYS', String(stats.totalPlays)],
          ['TOTAL TIME', stats.totalMinutes > 0 ? `${stats.totalMinutes}m` : `${stats.totalSeconds}s`],
          ['UNIQUE ARTISTS', String(stats.uniqueArtists)],
          ['SKIPS', String(stats.skips)],
          ['LOCAL VAULT', `${tracks.length} TRK`],
        ].map(([label, val]) => (
          <div
            key={label}
            style={{
              padding: '18px 22px',
              borderRight: '1px solid var(--border-grid)',
              borderBottom: '1px solid var(--border-grid)',
            }}
          >
            <div className="mono lk-muted" style={{ fontSize: 10, marginBottom: 7 }}>{label}</div>
            <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em' }}>{val}</div>
          </div>
        ))}
      </div>

      <div className="lk-section-pad" style={{ display: 'grid', gap: 22 }}>
        <section
          style={{
            border: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
            padding: 26,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)' }}>
              {slides[slideIdx].kicker} ({slideIdx + 1}/{slides.length})
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="lk-icon-btn" onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}>
                <ChevronLeft size={14} />
              </button>
              <button className="lk-icon-btn" onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="serif" style={{ fontSize: 'clamp(2.1rem, 4.8vw, 3.8rem)', lineHeight: 0.98 }}>
            {slides[slideIdx].headline}
          </div>
          <div className="lk-muted" style={{ fontSize: 14.5, maxWidth: 620 }}>{slides[slideIdx].sub}</div>
        </section>

        <section style={{ border: '1px solid var(--border-grid)', padding: 18 }}>
          <div className="mono" style={{ fontSize: 11, marginBottom: 14 }}>
            LISTENING HOURS DISTRIBUTION (00:00 — 23:00)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(24, 1fr)', gap: 4, height: 92, alignItems: 'end' }}>
            {stats.hourBuckets.map((count, hr) => (
              <div
                key={hr}
                title={`${String(hr).padStart(2, '0')}:00 — ${count} play(s)`}
                style={{
                  height: `${Math.max(6, Math.round((count / maxBucket) * 100))}%`,
                  background: count > 0 ? 'var(--accent-signal)' : 'var(--border-grid)',
                }}
              />
            ))}
          </div>
          <div className="mono lk-muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginTop: 8 }}>
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </section>
      </div>
    </div>
  );
};
