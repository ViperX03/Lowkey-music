import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Library,
  Disc3,
  AlignLeft,
  Sparkles,
  BarChart3,
  SlidersHorizontal,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import type {
  AIMessage,
  CustomStudioSettings,
  EQState,
  JournalEntry,
  ListeningEvent,
  LyricLine,
  NavTab,
  Playlist,
  RepeatMode,
  Track,
} from './types/music';
import { computeContrastGuardScrim, THEME_PRESETS } from './data/themes';
import { createDemoTracks } from './data/demoTracks';
import { audioEngine } from './engine/audioEngine';
import { mediaSessionBridge } from './engine/mediaSessionBridge';
import { parseAudioFileMetadata, parseLrc, probeAudioDuration } from './engine/metadataParser';
import {
  deleteTrackFromVault,
  loadLocalTracksFromVault,
  localStore,
  saveLocalTrackToVault,
  updateVaultTrackMeta,
} from './engine/storage';
import { executeLowkeyAICommand } from './engine/lowkeyAI';
import { TransportDeck } from './components/TransportDeck';
import { LibraryView } from './components/LibraryView';
import { NowPlayingView } from './components/NowPlayingView';
import { LyricsView } from './components/LyricsView';
import { LowkeyAIView } from './components/LowkeyAIView';
import { IntelligenceView } from './components/IntelligenceView';
import { StudioView } from './components/StudioView';
import { QueueDrawer } from './components/QueueDrawer';

const NAV_ITEMS: Array<{ id: NavTab; num: string; label: string; icon: React.ReactNode }> = [
  { id: 'library', num: '01', label: 'Library', icon: <Library size={16} /> },
  { id: 'now-playing', num: '02', label: 'Deck', icon: <Disc3 size={16} /> },
  { id: 'lyrics', num: '03', label: 'Lyrics', icon: <AlignLeft size={16} /> },
  { id: 'ai', num: '04', label: 'AI', icon: <Sparkles size={16} /> },
  { id: 'intelligence', num: '05', label: 'Rewind', icon: <BarChart3 size={16} /> },
  { id: 'studio', num: '06', label: 'Studio', icon: <SlidersHorizontal size={16} /> },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [tracks, setTracks] = useState<Track[]>(() => createDemoTracks());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => localStore.getPlaylists());
  const [journal, setJournal] = useState<JournalEntry[]>(() => localStore.getJournal());
  const [events, setEvents] = useState<ListeningEvent[]>(() => localStore.getEvents());
  const [studio, setStudio] = useState<CustomStudioSettings>(() => localStore.getStudio());
  const [eq, setEq] = useState<EQState>(() => localStore.getEQ());

  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [queueOpen, setQueueOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepAtTrackEnd, setSleepAtTrackEnd] = useState(false);
  const [sleepTick, setSleepTick] = useState(0);

  const [aiMessages, setAiMessages] = useState<AIMessage[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      timestamp: Date.now(),
      text: 'LOWKEY AI ready. Every command executes strictly against your indexed local music library — zero hallucinated tracks, zero cloud surveillance.',
      actionSummary: 'SYSTEM READY',
    },
  ]);

  const sessionStartRef = useRef<{ track: Track; startedAt: number; startPos: number } | null>(null);

  const currentTrack = useMemo(
    () => (queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null),
    [queue, queueIndex]
  );

  const activeTheme = THEME_PRESETS[studio.themeId];
  const effectiveAccent = studio.accentOverride || activeTheme.accent;

  // Apply CSS design tokens + native Android status bar color
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bg-canvas', activeTheme.canvas);
    root.style.setProperty('--bg-surface', activeTheme.surface);
    root.style.setProperty('--bg-inverse', activeTheme.inverse);
    root.style.setProperty('--ink-primary', activeTheme.inkPrimary);
    root.style.setProperty('--ink-secondary', activeTheme.inkSecondary);
    root.style.setProperty('--border-grid', activeTheme.borderGrid);
    root.style.setProperty('--accent-signal', effectiveAccent);

    if (Capacitor.isNativePlatform()) {
      StatusBar.setBackgroundColor({ color: activeTheme.canvas }).catch(() => {});
      StatusBar.setStyle({
        style: activeTheme.mode === 'dark' ? Style.Dark : Style.Light,
      }).catch(() => {});
    }
  }, [activeTheme, effectiveAccent]);

  // Load persisted IndexedDB local audio tracks on startup
  useEffect(() => {
    let active = true;
    loadLocalTracksFromVault().then((saved) => {
      if (!active || saved.length === 0) return;
      setTracks((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const merged = [...saved.filter((s) => !existingIds.has(s.id)), ...prev];
        return merged;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Initialize queue with demo tracks if empty
  useEffect(() => {
    if (queue.length === 0 && tracks.length > 0) {
      setQueue(tracks);
      setQueueIndex(0);
    }
  }, [tracks, queue.length]);

  // Apply EQ settings
  useEffect(() => {
    audioEngine.applyEQ(eq);
    localStore.saveEQ(eq);
  }, [eq]);

  // Record real listening event when switching or finishing tracks
  const flushListeningSession = useCallback((completed: boolean) => {
    const sess = sessionStartRef.current;
    if (!sess) return;
    const elapsed = Math.max(0, audioEngine.element.currentTime - sess.startPos);
    const secondsPlayed = completed ? Math.max(elapsed, sess.track.duration) : elapsed;
    if (secondsPlayed >= 3) {
      const ev: ListeningEvent = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trackId: sess.track.id,
        artist: sess.track.artist,
        title: sess.track.title,
        genre: sess.track.genre,
        startedAt: sess.startedAt,
        secondsPlayed: Math.round(secondsPlayed),
        completed,
        skipped: !completed && secondsPlayed < Math.min(20, sess.track.duration * 0.5),
      };
      setEvents((prev) => {
        const next = [...prev, ev];
        localStore.saveEvents(next);
        return next;
      });
      setTracks((prev) =>
        prev.map((t) =>
          t.id === sess.track.id
            ? { ...t, playCount: t.playCount + 1, lastPlayedAt: Date.now() }
            : t
        )
      );
      if (!sess.track.isDemo) {
        updateVaultTrackMeta(sess.track.id, {
          playCount: sess.track.playCount + 1,
          lastPlayedAt: Date.now(),
        });
      }
    }
    sessionStartRef.current = null;
  }, []);

  const startPlaybackAtIndex = useCallback(
    async (list: Track[], idx: number) => {
      const target = list[idx];
      if (!target) return;
      flushListeningSession(false);
      setQueue(list);
      setQueueIndex(idx);
      setCurrentTime(0);
      setDuration(target.duration || 0);

      try {
        await audioEngine.loadAndPlay(target.audioUrl, eq.crossfadeSec);
        audioEngine.setPlaybackRate(playbackRate);
        setIsPlaying(true);
        sessionStartRef.current = { track: target, startedAt: Date.now(), startPos: 0 };
        await mediaSessionBridge.updateMetadata(target);
        await mediaSessionBridge.updatePlaybackState('playing');
      } catch (err) {
        console.warn('[LOWKEY] Playback failed:', err);
        setIsPlaying(false);
      }
    },
    [eq.crossfadeSec, flushListeningSession, playbackRate]
  );

  const handlePlayTrack = useCallback(
    (track: Track, list?: Track[]) => {
      const sourceList = list && list.length > 0 ? list : tracks;
      const idx = sourceList.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        void startPlaybackAtIndex(sourceList, idx);
      } else {
        void startPlaybackAtIndex([track, ...sourceList], 0);
      }
    },
    [startPlaybackAtIndex, tracks]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) {
      if (tracks.length > 0) void startPlaybackAtIndex(tracks, 0);
      return;
    }
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
      await mediaSessionBridge.updatePlaybackState('paused');
    } else {
      if (!audioEngine.element.src) {
        await startPlaybackAtIndex(queue, queueIndex);
        return;
      }
      await audioEngine.play();
      setIsPlaying(true);
      if (!sessionStartRef.current) {
        sessionStartRef.current = {
          track: currentTrack,
          startedAt: Date.now(),
          startPos: audioEngine.element.currentTime,
        };
      }
      await mediaSessionBridge.updateMetadata(currentTrack);
      await mediaSessionBridge.updatePlaybackState('playing');
    }
  }, [currentTrack, isPlaying, queue, queueIndex, startPlaybackAtIndex, tracks]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      let rand = Math.floor(Math.random() * queue.length);
      if (rand === queueIndex) rand = (rand + 1) % queue.length;
      void startPlaybackAtIndex(queue, rand);
      return;
    }
    const nextIdx = queueIndex + 1;
    if (nextIdx < queue.length) {
      void startPlaybackAtIndex(queue, nextIdx);
    } else if (repeatMode === 'all') {
      void startPlaybackAtIndex(queue, 0);
    } else {
      audioEngine.pause();
      setIsPlaying(false);
      void mediaSessionBridge.updatePlaybackState('paused');
    }
  }, [queue, queueIndex, repeatMode, shuffle, startPlaybackAtIndex]);

  const handlePrev = useCallback(() => {
    if (audioEngine.element.currentTime > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = queueIndex - 1 >= 0 ? queueIndex - 1 : queue.length - 1;
    void startPlaybackAtIndex(queue, prevIdx);
  }, [queue, queueIndex, startPlaybackAtIndex]);

  const handleSeek = useCallback((sec: number) => {
    audioEngine.seek(sec);
    setCurrentTime(sec);
    void mediaSessionBridge.updatePosition(audioEngine.element.duration || duration, sec, playbackRate);
  }, [duration, playbackRate]);

  // Wire audio element events
  useEffect(() => {
    const el = audioEngine.element;
    const onTime = () => {
      setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };
    const onEnded = () => {
      flushListeningSession(true);
      if (sleepAtTrackEnd) {
        setSleepAtTrackEnd(false);
        setIsPlaying(false);
        void mediaSessionBridge.updatePlaybackState('paused');
        return;
      }
      if (repeatMode === 'one' && currentTrack) {
        void startPlaybackAtIndex(queue, queueIndex);
      } else {
        handleNext();
      }
    };

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onTime);
    el.addEventListener('ended', onEnded);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onTime);
      el.removeEventListener('ended', onEnded);
    };
  }, [
    currentTrack,
    flushListeningSession,
    handleNext,
    queue,
    queueIndex,
    repeatMode,
    sleepAtTrackEnd,
    startPlaybackAtIndex,
  ]);

  // Register Native Android / OS MediaSession handlers
  useEffect(() => {
    void mediaSessionBridge.registerHandlers({
      onPlay: () => {
        if (!isPlaying) void handleTogglePlay();
      },
      onPause: () => {
        if (isPlaying) void handleTogglePlay();
      },
      onNext: handleNext,
      onPrev: handlePrev,
      onSeekTo: handleSeek,
    });
  }, [handleNext, handlePrev, handleSeek, handleTogglePlay, isPlaying]);

  // Smart sleep timer tick
  useEffect(() => {
    if (!sleepEndAt) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= sleepEndAt) {
        setSleepEndAt(null);
        audioEngine.pause();
        setIsPlaying(false);
        void mediaSessionBridge.updatePlaybackState('paused');
      } else {
        setSleepTick((t) => t + 1);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [sleepEndAt]);

  // Keyboard shortcuts (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        handleNext();
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNext, handlePrev, handleTogglePlay]);

  // Import local audio + sidecar .lrc files
  const handleImportFiles = useCallback(async (fileList: FileList) => {
    const files = Array.from(fileList);
    const lrcMap = new Map<string, LyricLine[]>();

    for (const f of files) {
      if (f.name.toLowerCase().endsWith('.lrc')) {
        const base = f.name.replace(/\.[^.]+$/, '').toLowerCase();
        lrcMap.set(base, parseLrc(await f.text()));
      }
    }

    const audioFiles = files.filter((f) =>
      f.type.startsWith('audio/') || /\.(mp3|flac|wav|ogg|m4a|opus|aac)$/i.test(f.name)
    );

    const imported: Track[] = [];
    for (const file of audioFiles) {
      const meta = await parseAudioFileMetadata(file);
      const audioUrl = URL.createObjectURL(file);
      const probedDuration = await probeAudioDuration(audioUrl);
      const base = file.name.replace(/\.[^.]+$/, '').toLowerCase();
      const lyrics = lrcMap.get(base) || [];

      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const track: Track = {
        id,
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        year: meta.year,
        genre: meta.genre,
        duration: probedDuration,
        format: meta.format,
        fileSize: file.size,
        artworkUrl: meta.artworkUrl,
        audioUrl,
        lyrics,
        addedAt: Date.now(),
        playCount: 0,
      };
      imported.push(track);

      // Persist in IndexedDB so local files survive app restarts
      let artworkDataUrl: string | undefined;
      if (meta.artworkUrl && meta.artworkUrl.startsWith('blob:')) {
        try {
          const resp = await fetch(meta.artworkUrl);
          const blob = await resp.blob();
          artworkDataUrl = await new Promise<string>((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
            r.readAsDataURL(blob);
          });
        } catch {
          // skip
        }
      }

      await saveLocalTrackToVault({
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        year: track.year,
        genre: track.genre,
        duration: track.duration,
        format: track.format,
        fileSize: track.fileSize,
        lyrics: track.lyrics,
        addedAt: track.addedAt,
        playCount: 0,
        audioBlob: file,
        artworkDataUrl,
      });
    }

    if (imported.length > 0) {
      setTracks((prev) => [...imported, ...prev]);
      setQueue((prev) => [...imported, ...prev]);
    }
  }, []);

  const handleSetSleepTimer = useCallback((mode: number | 'track-end' | null) => {
    if (mode === null) {
      setSleepEndAt(null);
      setSleepAtTrackEnd(false);
    } else if (mode === 'track-end') {
      setSleepEndAt(null);
      setSleepAtTrackEnd(true);
    } else {
      setSleepAtTrackEnd(false);
      setSleepEndAt(Date.now() + mode * 60_000);
    }
  }, []);

  const sleepLabel = useMemo(() => {
    void sleepTick;
    if (sleepAtTrackEnd) return 'END OF TRACK';
    if (!sleepEndAt) return null;
    const mins = Math.max(1, Math.ceil((sleepEndAt - Date.now()) / 60_000));
    return `${mins}M`;
  }, [sleepAtTrackEnd, sleepEndAt, sleepTick]);

  const handleCreatePlaylist = useCallback((name: string, description: string, trackIds: string[]): Playlist => {
    const pl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      description,
      trackIds,
      createdAt: Date.now(),
    };
    setPlaylists((prev) => {
      const next = [pl, ...prev];
      localStore.savePlaylists(next);
      return next;
    });
    return pl;
  }, []);

  const handleSendAI = useCallback(
    (prompt: string) => {
      const userMsg: AIMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: prompt,
        timestamp: Date.now(),
      };
      const result = executeLowkeyAICommand(prompt, {
        tracks,
        currentTrack,
        volume,
        playTrack: handlePlayTrack,
        togglePlay: () => void handleTogglePlay(),
        nextTrack: handleNext,
        prevTrack: handlePrev,
        setVolume: (v) => {
          setVolume(v);
          audioEngine.setVolume(v);
        },
        setSleepTimer: handleSetSleepTimer,
        createPlaylist: handleCreatePlaylist,
      });
      const aiMsg: AIMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: result.text,
        actionSummary: result.actionSummary,
        timestamp: Date.now(),
      };
      setAiMessages((prev) => [...prev, userMsg, aiMsg]);
    },
    [
      currentTrack,
      handleCreatePlaylist,
      handleNext,
      handlePlayTrack,
      handlePrev,
      handleSetSleepTimer,
      handleTogglePlay,
      tracks,
      volume,
    ]
  );

  const bgUrl = studio.useArtworkAsBg ? currentTrack?.artworkUrl || null : studio.bgImageDataUrl;
  const guard = computeContrastGuardScrim(activeTheme, studio.bgOpacity);

  return (
    <div
      className="lk-shell"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          void handleImportFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Background & Contrast Guard Layers */}
      {bgUrl && (
        <>
          <div
            className="lk-bg-layer"
            style={{
              backgroundImage: `url("${bgUrl}")`,
              filter: `blur(${studio.bgBlur}px)`,
              transform: 'scale(1.06)',
            }}
          />
          <div
            className="lk-scrim-layer"
            style={{ background: guard.scrimColor, opacity: guard.scrimOpacity }}
          />
        </>
      )}
      {studio.grainAmount > 0 && (
        <div className="lk-grain-layer" style={{ opacity: studio.grainAmount }} />
      )}

      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div
          style={{
            position: 'fixed',
            inset: 16,
            zIndex: 100,
            border: '3px dashed var(--accent-signal)',
            background: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div className="lk-display-title">DROP AUDIO OR .LRC FILES</div>
          <div className="mono lk-muted">FLAC // WAV // MP3 // OGG // M4A // LRC</div>
        </div>
      )}

      {/* Desktop Swiss Sidebar */}
      <aside className="lk-sidebar">
        <div className="lk-brand">
          <div className="lk-wordmark">
            <div className="lk-meter-mark">
              <span />
              <span />
              <span />
            </div>
            LOWKEY
          </div>
          <span className="mono" style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>
            V1.0
          </span>
        </div>

        <nav className="lk-nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`lk-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="mono lk-nav-idx" style={{ fontSize: 11 }}>
                  {item.num}
                </span>
                {item.label}
              </span>
              {item.icon}
            </button>
          ))}
        </nav>

        <div className="lk-sidebar-footer">
          <div style={{ fontWeight: 700, fontSize: 13 }}>{studio.userName}</div>
          <div className="mono lk-muted" style={{ fontSize: 10 }}>
            {studio.userHandle}
          </div>
          <div className="mono" style={{ fontSize: 10, color: 'var(--accent-signal)' }}>
            THEME // {activeTheme.name.toUpperCase()}
          </div>
        </div>
      </aside>

      {/* Main View Router */}
      <main className="lk-main">
        {activeTab === 'library' && (
          <LibraryView
            tracks={tracks}
            playlists={playlists}
            currentTrackId={currentTrack?.id || null}
            isPlaying={isPlaying}
            onImportFiles={handleImportFiles}
            onPlayTrack={handlePlayTrack}
            onAddToQueue={(t) => setQueue((prev) => [...prev, t])}
            onToggleFavorite={(id) => {
              setTracks((prev) =>
                prev.map((t) => {
                  if (t.id !== id) return t;
                  const nextFav = !t.isFavorite;
                  if (!t.isDemo) void updateVaultTrackMeta(id, { isFavorite: nextFav });
                  return { ...t, isFavorite: nextFav };
                })
              );
              setQueue((prev) => prev.map((t) => (t.id === id ? { ...t, isFavorite: !t.isFavorite } : t)));
            }}
            onDeleteTrack={(id) => {
              setTracks((prev) => prev.filter((t) => t.id !== id));
              setQueue((prev) => prev.filter((t) => t.id !== id));
              void deleteTrackFromVault(id);
            }}
            onCreatePlaylist={handleCreatePlaylist}
            onAddTrackToPlaylist={(plId, trackId) => {
              setPlaylists((prev) => {
                const next = prev.map((pl) =>
                  pl.id === plId && !pl.trackIds.includes(trackId)
                    ? { ...pl, trackIds: [...pl.trackIds, trackId] }
                    : pl
                );
                localStore.savePlaylists(next);
                return next;
              });
            }}
            onDeletePlaylist={(plId) => {
              setPlaylists((prev) => {
                const next = prev.filter((p) => p.id !== plId);
                localStore.savePlaylists(next);
                return next;
              });
            }}
          />
        )}

        {activeTab === 'now-playing' && (
          <NowPlayingView
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            eq={eq}
            playbackRate={playbackRate}
            journalEntries={journal}
            onChangeEQ={setEq}
            onChangePlaybackRate={(rate) => {
              setPlaybackRate(rate);
              audioEngine.setPlaybackRate(rate);
            }}
            onAddJournalNote={(trackId, note) => {
              const entry: JournalEntry = {
                id: `j-${Date.now()}`,
                trackId,
                note,
                createdAt: Date.now(),
              };
              setJournal((prev) => {
                const next = [entry, ...prev];
                localStore.saveJournal(next);
                return next;
              });
            }}
            onDeleteJournalNote={(entryId) => {
              setJournal((prev) => {
                const next = prev.filter((j) => j.id !== entryId);
                localStore.saveJournal(next);
                return next;
              });
            }}
          />
        )}

        {activeTab === 'lyrics' && (
          <LyricsView
            currentTrack={currentTrack}
            currentTime={currentTime}
            onSeek={handleSeek}
            onAttachLyrics={(trackId, lines) => {
              setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, lyrics: lines } : t)));
              setQueue((prev) => prev.map((t) => (t.id === trackId ? { ...t, lyrics: lines } : t)));
              void updateVaultTrackMeta(trackId, { lyrics: lines });
            }}
          />
        )}

        {activeTab === 'ai' && <LowkeyAIView messages={aiMessages} onSendPrompt={handleSendAI} />}

        {activeTab === 'intelligence' && (
          <IntelligenceView
            tracks={tracks}
            events={events}
            theme={activeTheme}
            userName={studio.userName}
            onWipeHistory={() => {
              localStore.wipeHistory();
              setEvents([]);
            }}
          />
        )}

        {activeTab === 'studio' && (
          <StudioView
            settings={studio}
            onUpdate={(next) => {
              setStudio(next);
              localStore.saveStudio(next);
            }}
            onExportBackup={() => {
              const payload = {
                exportedAt: new Date().toISOString(),
                studio,
                playlists,
                journal,
                events,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'lowkey-archive-backup.json';
              a.click();
            }}
          />
        )}
      </main>

      {/* Persistent Transport Deck */}
      <TransportDeck
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        shuffle={shuffle}
        repeatMode={repeatMode}
        sleepLabel={sleepLabel}
        onTogglePlay={() => void handleTogglePlay()}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          audioEngine.setVolume(v);
        }}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
        }
        onToggleQueue={() => setQueueOpen((o) => !o)}
        onOpenLyrics={() => setActiveTab('lyrics')}
        onOpenNowPlaying={() => setActiveTab('now-playing')}
        onToggleFavorite={(id) => {
          setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, isFavorite: !t.isFavorite } : t)));
          setQueue((prev) => prev.map((t) => (t.id === id ? { ...t, isFavorite: !t.isFavorite } : t)));
        }}
      />

      {/* Mobile Bottom Navigation */}
      <nav className="lk-mobile-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            className={activeTab === item.id ? 'active' : ''}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Queue + Sleep Timer Drawer */}
      <QueueDrawer
        open={queueOpen}
        queue={queue}
        currentIndex={queueIndex}
        sleepLabel={sleepLabel}
        onClose={() => setQueueOpen(false)}
        onSelectIndex={(idx) => void startPlaybackAtIndex(queue, idx)}
        onMoveItem={(from, to) => {
          setQueue((prev) => {
            const copy = [...prev];
            const [item] = copy.splice(from, 1);
            copy.splice(to, 0, item);
            return copy;
          });
          if (queueIndex === from) setQueueIndex(to);
        }}
        onRemoveItem={(idx) => {
          setQueue((prev) => prev.filter((_, i) => i !== idx));
          if (idx < queueIndex) setQueueIndex((q) => q - 1);
        }}
        onSetSleepTimer={handleSetSleepTimer}
      />
    </div>
  );
};

export default App;
