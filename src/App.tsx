import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Library,
  Disc3,
  AlignLeft,
  Radio,
  Compass,
  Sparkles,
  BarChart3,
  SlidersHorizontal,
  Monitor,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import type {
  AIMessage,
  AmbientState,
  CustomStudioSettings,
  EQState,
  FXState,
  JournalEntry,
  ListeningEvent,
  LyricLine,
  NavTab,
  Playlist,
  QueueSlot,
  QueueSlotId,
  RadioStation,
  RepeatMode,
  Track,
} from './types/music';
import { computeContrastGuardScrim, THEME_PRESETS } from './data/themes';
import { createDemoTracks } from './data/demoTracks';
import { audioEngine } from './engine/audioEngine';
import { ambientEngine } from './engine/ambientEngine';
import { mediaSessionBridge } from './engine/mediaSessionBridge';
import { setTactileEnabled, triggerTactileClick } from './engine/tactile';
import {
  analyzeLocalAudioFile,
  parseAudioFileMetadata,
  parseLrc,
  probeAudioDuration,
} from './engine/metadataParser';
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
import { RadioView } from './components/RadioView';
import { DiscoverView } from './components/DiscoverView';
import { LowkeyAIView } from './components/LowkeyAIView';
import { IntelligenceView } from './components/IntelligenceView';
import { StudioView } from './components/StudioView';
import { QueueDrawer } from './components/QueueDrawer';
import { DeskConsoleModal } from './components/DeskConsoleModal';

const NAV_ITEMS: Array<{ id: NavTab; num: string; label: string; icon: React.ReactNode }> = [
  { id: 'library', num: '01', label: 'Library', icon: <Library size={15} /> },
  { id: 'now-playing', num: '02', label: 'Deck', icon: <Disc3 size={15} /> },
  { id: 'lyrics', num: '03', label: 'Lyrics', icon: <AlignLeft size={15} /> },
  { id: 'radio', num: '04', label: 'Radio', icon: <Radio size={15} /> },
  { id: 'discover', num: '05', label: 'Discover', icon: <Compass size={15} /> },
  { id: 'ai', num: '06', label: 'AI', icon: <Sparkles size={15} /> },
  { id: 'intelligence', num: '07', label: 'Rewind', icon: <BarChart3 size={15} /> },
  { id: 'studio', num: '08', label: 'Studio', icon: <SlidersHorizontal size={15} /> },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [tracks, setTracks] = useState<Track[]>(() => createDemoTracks());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => localStore.getPlaylists());
  const [journal, setJournal] = useState<JournalEntry[]>(() => localStore.getJournal());
  const [events, setEvents] = useState<ListeningEvent[]>(() => localStore.getEvents());
  const [studio, setStudio] = useState<CustomStudioSettings>(() => localStore.getStudio());
  const [eq, setEq] = useState<EQState>(() => localStore.getEQ());
  const [fx, setFx] = useState<FXState>(() => localStore.getFX());
  const [ambient, setAmbient] = useState<AmbientState>(() => localStore.getAmbient());
  const [radioFavs, setRadioFavs] = useState<RadioStation[]>(() => localStore.getRadioFavs());

  // Multi-Queue State (4 independent queues)
  const [slots, setSlots] = useState<Record<QueueSlotId, QueueSlot>>(() => ({
    main: { id: 'main', label: 'MAIN', tracks: [], currentIndex: -1 },
    hype: { id: 'hype', label: 'HYPE', tracks: [], currentIndex: -1 },
    'late-night': { id: 'late-night', label: 'NIGHT', tracks: [], currentIndex: -1 },
    radio: { id: 'radio', label: 'RADIO', tracks: [], currentIndex: -1 },
  }));
  const [activeSlotId, setActiveSlotId] = useState<QueueSlotId>('main');

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [deskConsoleOpen, setDeskConsoleOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepAtTrackEnd, setSleepAtTrackEnd] = useState(false);
  const [sleepTick, setSleepTick] = useState(0);

  const [aiMessages, setAiMessages] = useState<AIMessage[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      timestamp: Date.now(),
      text: 'LOWKEY AI v2.0 online. Control your local vault, trigger Slowed + Reverb, layer Rain/Vinyl soundscapes, launch Desk Console, or filter by auto-detected BPM — 100% on-device.',
      actionSummary: 'V2.0 READY',
    },
  ]);

  const sessionStartRef = useRef<{ track: Track; startedAt: number; startPos: number } | null>(null);

  const activeSlot = slots[activeSlotId];
  const currentTrack = useMemo(
    () =>
      activeSlot.currentIndex >= 0 && activeSlot.currentIndex < activeSlot.tracks.length
        ? activeSlot.tracks[activeSlot.currentIndex]
        : null,
    [activeSlot]
  );

  const activeTheme = THEME_PRESETS[studio.themeId];
  const effectiveAccent = studio.accentOverride || activeTheme.accent;

  // Apply CSS tokens + Android status bar + tactile setting
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bg-canvas', activeTheme.canvas);
    root.style.setProperty('--bg-surface', activeTheme.surface);
    root.style.setProperty('--bg-inverse', activeTheme.inverse);
    root.style.setProperty('--ink-primary', activeTheme.inkPrimary);
    root.style.setProperty('--ink-secondary', activeTheme.inkSecondary);
    root.style.setProperty('--border-grid', activeTheme.borderGrid);
    root.style.setProperty('--accent-signal', effectiveAccent);
    setTactileEnabled(studio.tactileClicks);

    if (Capacitor.isNativePlatform()) {
      StatusBar.setBackgroundColor({ color: activeTheme.canvas }).catch(() => {});
      StatusBar.setStyle({
        style: activeTheme.mode === 'dark' ? Style.Dark : Style.Light,
      }).catch(() => {});
    }
  }, [activeTheme, effectiveAccent, studio.tactileClicks]);

  // Load IndexedDB persisted local audio files
  useEffect(() => {
    let active = true;
    loadLocalTracksFromVault().then((saved) => {
      if (!active || saved.length === 0) return;
      setTracks((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        return [...saved.filter((s) => !existingIds.has(s.id)), ...prev];
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Seed main queue once
  useEffect(() => {
    if (slots.main.tracks.length === 0 && tracks.length > 0) {
      setSlots((prev) => ({
        ...prev,
        main: { ...prev.main, tracks, currentIndex: 0 },
      }));
    }
  }, [tracks, slots.main.tracks.length]);

  // Apply EQ, Live FX, and Ambient Soundscape layers
  useEffect(() => {
    audioEngine.applyEQ(eq);
    localStore.saveEQ(eq);
  }, [eq]);

  useEffect(() => {
    audioEngine.applyFX(fx);
    localStore.saveFX(fx);
  }, [fx]);

  useEffect(() => {
    ambientEngine.apply(ambient);
    localStore.saveAmbient(ambient);
  }, [ambient]);

  const flushListeningSession = useCallback((completed: boolean) => {
    const sess = sessionStartRef.current;
    if (!sess) return;
    const elapsed = Math.max(0, audioEngine.element.currentTime - sess.startPos);
    const secondsPlayed = completed && sess.track.duration > 0 ? Math.max(elapsed, sess.track.duration) : elapsed;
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
        skipped: !completed && !sess.track.isLive && secondsPlayed < Math.min(20, sess.track.duration * 0.5),
      };
      setEvents((prev) => {
        const next = [...prev, ev];
        localStore.saveEvents(next);
        return next;
      });
      setTracks((prev) =>
        prev.map((t) =>
          t.id === sess.track.id ? { ...t, playCount: t.playCount + 1, lastPlayedAt: Date.now() } : t
        )
      );
      if (sess.track.source === 'local') {
        void updateVaultTrackMeta(sess.track.id, {
          playCount: sess.track.playCount + 1,
          lastPlayedAt: Date.now(),
        });
      }
    }
    sessionStartRef.current = null;
  }, []);

  const startPlaybackInSlot = useCallback(
    async (slotId: QueueSlotId, list: Track[], idx: number) => {
      const target = list[idx];
      if (!target) return;
      flushListeningSession(false);
      setActiveSlotId(slotId);
      setSlots((prev) => ({
        ...prev,
        [slotId]: { ...prev[slotId], tracks: list, currentIndex: idx },
      }));
      setLoopA(null);
      setLoopB(null);
      setCurrentTime(0);
      setDuration(target.duration || 0);

      try {
        await audioEngine.loadAndPlay(target.audioUrl, {
          fadeInSec: target.isLive ? 0 : eq.crossfadeSec,
          forceDirect: Boolean(target.isLive),
        });
        setIsPlaying(true);
        sessionStartRef.current = { track: target, startedAt: Date.now(), startPos: 0 };
        await mediaSessionBridge.updateMetadata(target);
        await mediaSessionBridge.updatePlaybackState('playing');
      } catch (err) {
        console.warn('[LOWKEY] Playback failed:', err);
        setIsPlaying(false);
      }
    },
    [eq.crossfadeSec, flushListeningSession]
  );

  const handlePlayTrack = useCallback(
    (track: Track, list?: Track[]) => {
      const targetSlot: QueueSlotId = track.source === 'radio' ? 'radio' : activeSlotId === 'radio' ? 'main' : activeSlotId;
      const sourceList = list && list.length > 0 ? list : tracks;
      const idx = sourceList.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        void startPlaybackInSlot(targetSlot, sourceList, idx);
      } else {
        void startPlaybackInSlot(targetSlot, [track, ...sourceList], 0);
      }
    },
    [activeSlotId, startPlaybackInSlot, tracks]
  );

  const handleStartSeamlessRadio = useCallback(
    (seed: Track) => {
      const related = tracks.filter(
        (t) =>
          t.id !== seed.id &&
          (t.genre.toLowerCase() === seed.genre.toLowerCase() ||
            t.artist.toLowerCase() === seed.artist.toLowerCase() ||
            (seed.mood && t.mood === seed.mood) ||
            (seed.bpm && t.bpm && Math.abs(seed.bpm - t.bpm) <= 20))
      );
      const rest = tracks.filter((t) => t.id !== seed.id && !related.includes(t));
      const mix = [seed, ...related, ...rest];
      void startPlaybackInSlot('radio', mix, 0);
    },
    [startPlaybackInSlot, tracks]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) {
      if (tracks.length > 0) void startPlaybackInSlot('main', tracks, 0);
      return;
    }
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
      await mediaSessionBridge.updatePlaybackState('paused');
    } else {
      if (!audioEngine.element.src) {
        await startPlaybackInSlot(activeSlotId, activeSlot.tracks, activeSlot.currentIndex);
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
  }, [activeSlot.currentIndex, activeSlot.tracks, activeSlotId, currentTrack, isPlaying, startPlaybackInSlot, tracks]);

  const handleNext = useCallback(() => {
    const list = activeSlot.tracks;
    if (list.length === 0) return;
    if (shuffle && list.length > 1) {
      let rand = Math.floor(Math.random() * list.length);
      if (rand === activeSlot.currentIndex) rand = (rand + 1) % list.length;
      void startPlaybackInSlot(activeSlotId, list, rand);
      return;
    }
    const nextIdx = activeSlot.currentIndex + 1;
    if (nextIdx < list.length) {
      void startPlaybackInSlot(activeSlotId, list, nextIdx);
    } else if (repeatMode === 'all') {
      void startPlaybackInSlot(activeSlotId, list, 0);
    } else {
      audioEngine.pause();
      setIsPlaying(false);
      void mediaSessionBridge.updatePlaybackState('paused');
    }
  }, [activeSlot.currentIndex, activeSlot.tracks, activeSlotId, repeatMode, shuffle, startPlaybackInSlot]);

  const handlePrev = useCallback(() => {
    if (!currentTrack?.isLive && audioEngine.element.currentTime > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const list = activeSlot.tracks;
    if (list.length === 0) return;
    const prevIdx = activeSlot.currentIndex - 1 >= 0 ? activeSlot.currentIndex - 1 : list.length - 1;
    void startPlaybackInSlot(activeSlotId, list, prevIdx);
  }, [activeSlot.currentIndex, activeSlot.tracks, activeSlotId, currentTrack?.isLive, startPlaybackInSlot]);

  const handleSeek = useCallback(
    (sec: number) => {
      audioEngine.seek(sec);
      setCurrentTime(sec);
      void mediaSessionBridge.updatePosition(audioEngine.element.duration || duration, sec, fx.playbackRate);
    },
    [duration, fx.playbackRate]
  );

  // Audio timeupdate, A-B loop check, and track completion across both DSP & Direct elements
  useEffect(() => {
    const elements = audioEngine.allElements;
    const onTime = (e: Event) => {
      const el = e.target as HTMLAudioElement;
      if (el !== audioEngine.element) return;
      setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);

      // Seamless A-B Section Loop enforcement
      if (loopA !== null && loopB !== null && el.currentTime >= loopB) {
        el.currentTime = loopA;
      }
    };
    const onEnded = (e: Event) => {
      const el = e.target as HTMLAudioElement;
      if (el !== audioEngine.element) return;
      flushListeningSession(true);
      if (sleepAtTrackEnd) {
        setSleepAtTrackEnd(false);
        setIsPlaying(false);
        void mediaSessionBridge.updatePlaybackState('paused');
        return;
      }
      if (repeatMode === 'one' && currentTrack) {
        void startPlaybackInSlot(activeSlotId, activeSlot.tracks, activeSlot.currentIndex);
      } else {
        handleNext();
      }
    };

    elements.forEach((el) => {
      el.addEventListener('timeupdate', onTime);
      el.addEventListener('loadedmetadata', onTime);
      el.addEventListener('ended', onEnded);
    });
    return () => {
      elements.forEach((el) => {
        el.removeEventListener('timeupdate', onTime);
        el.removeEventListener('loadedmetadata', onTime);
        el.removeEventListener('ended', onEnded);
      });
    };
  }, [
    activeSlot.currentIndex,
    activeSlot.tracks,
    activeSlotId,
    currentTrack,
    flushListeningSession,
    handleNext,
    loopA,
    loopB,
    repeatMode,
    sleepAtTrackEnd,
    startPlaybackInSlot,
  ]);

  // Register Android / OS Lock-Screen MediaSession Controls
  useEffect(() => {
    void mediaSessionBridge.registerHandlers({
      onPlay: () => { if (!isPlaying) void handleTogglePlay(); },
      onPause: () => { if (isPlaying) void handleTogglePlay(); },
      onNext: handleNext,
      onPrev: handlePrev,
      onSeekTo: handleSeek,
    });
  }, [handleNext, handlePrev, handleSeek, handleTogglePlay, isPlaying]);

  // Sleep timer tick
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

  // Desktop keyboard shortcuts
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

  // Import local files with ID3 tags + .lrc pairing + Auto-BPM & Waveform Analysis
  const handleImportFiles = useCallback(async (fileList: FileList) => {
    const files = Array.from(fileList);
    const lrcMap = new Map<string, LyricLine[]>();

    for (const f of files) {
      if (f.name.toLowerCase().endsWith('.lrc')) {
        const base = f.name.replace(/\.[^.]+$/, '').toLowerCase();
        lrcMap.set(base, parseLrc(await f.text()));
      }
    }

    const audioFiles = files.filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|flac|wav|ogg|m4a|opus|aac)$/i.test(f.name)
    );

    const imported: Track[] = [];
    for (const file of audioFiles) {
      const meta = await parseAudioFileMetadata(file);
      const audioUrl = URL.createObjectURL(file);
      const [probedDuration, analysis] = await Promise.all([
        probeAudioDuration(audioUrl),
        analyzeLocalAudioFile(file),
      ]);
      const base = file.name.replace(/\.[^.]+$/, '').toLowerCase();
      const lyrics = lrcMap.get(base) || [];

      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const track: Track = {
        id,
        source: 'local',
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        year: meta.year,
        genre: meta.genre,
        duration: probedDuration,
        format: meta.format,
        fileSize: file.size,
        bpm: analysis?.bpm,
        energy: analysis?.energy,
        mood: analysis?.mood,
        waveformPeaks: analysis?.waveformPeaks,
        artworkUrl: meta.artworkUrl,
        audioUrl,
        lyrics,
        markers: [],
        addedAt: Date.now(),
        playCount: 0,
      };
      imported.push(track);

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
          // ignore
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
        bpm: track.bpm,
        energy: track.energy,
        mood: track.mood,
        waveformPeaks: track.waveformPeaks,
        lyrics: track.lyrics,
        markers: [],
        addedAt: track.addedAt,
        playCount: 0,
        audioBlob: file,
        artworkDataUrl,
      });
    }

    if (imported.length > 0) {
      setTracks((prev) => [...imported, ...prev]);
      setSlots((prev) => ({
        ...prev,
        main: { ...prev.main, tracks: [...imported, ...prev.main.tracks] },
      }));
    }
  }, []);

  const syncTrackUpdateAcrossSlots = useCallback((trackId: string, updater: (t: Track) => Track) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? updater(t) : t)));
    setSlots((prev) => {
      const next = { ...prev };
      (Object.keys(next) as QueueSlotId[]).forEach((slotKey) => {
        next[slotKey] = {
          ...next[slotKey],
          tracks: next[slotKey].tracks.map((t) => (t.id === trackId ? updater(t) : t)),
        };
      });
      return next;
    });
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
    if (sleepAtTrackEnd) return 'TRACK END';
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
      const userMsg: AIMessage = { id: `u-${Date.now()}`, role: 'user', text: prompt, timestamp: Date.now() };
      const result = executeLowkeyAICommand(prompt, {
        tracks,
        currentTrack,
        volume,
        fx,
        ambient,
        playTrack: handlePlayTrack,
        togglePlay: () => void handleTogglePlay(),
        nextTrack: handleNext,
        prevTrack: handlePrev,
        setVolume: (v) => { setVolume(v); audioEngine.setVolume(v); },
        setSleepTimer: handleSetSleepTimer,
        createPlaylist: handleCreatePlaylist,
        setFX: setFx,
        setAmbient,
        openTab: setActiveTab,
        openDeskConsole: () => setDeskConsoleOpen(true),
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
      ambient,
      currentTrack,
      fx,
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

  const fxActive = fx.reverbMix > 0.01 || fx.bassExciter > 0.01 || fx.tapeWarmth > 0.01 || fx.playbackRate !== 1;
  const ambientActive =
    ambient.rain > 0.01 || ambient.vinyl > 0.01 || ambient.tapeHiss > 0.01 || ambient.brownNoise > 0.01;

  const bgUrl = studio.useArtworkAsBg ? currentTrack?.artworkUrl || null : studio.bgImageDataUrl;
  const guard = computeContrastGuardScrim(activeTheme, studio.bgOpacity);

  return (
    <div
      className="lk-shell"
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) void handleImportFiles(e.dataTransfer.files);
      }}
    >
      {/* Background + Contrast Guard + Grain */}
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
          <div className="lk-scrim-layer" style={{ background: guard.scrimColor, opacity: guard.scrimOpacity }} />
        </>
      )}
      {studio.grainAmount > 0 && <div className="lk-grain-layer" style={{ opacity: studio.grainAmount }} />}

      {isDragging && (
        <div
          style={{
            position: 'fixed',
            inset: 16,
            zIndex: 100,
            border: '3px dashed var(--accent-signal)',
            background: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div className="lk-display-title">DROP AUDIO OR .LRC FILES</div>
          <div className="mono lk-muted">AUTO-ANALYZES BPM · BARCODE WAVEFORM · ID3 ARTWORK</div>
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
          <span className="mono" style={{ fontSize: 10, color: 'var(--accent-signal)' }}>V2.0</span>
        </div>

        <nav className="lk-nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`lk-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => { triggerTactileClick(); setActiveTab(item.id); }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="mono lk-nav-idx" style={{ fontSize: 10.5 }}>{item.num}</span>
                {item.label}
              </span>
              {item.icon}
            </button>
          ))}
        </nav>

        <div className="lk-sidebar-footer">
          <button
            className="lk-btn lk-btn-primary"
            style={{ width: '100%' }}
            onClick={() => { triggerTactileClick('heavy'); setDeskConsoleOpen(true); }}
          >
            <Monitor size={13} /> DESK CONSOLE
          </button>
          <div style={{ fontWeight: 700, fontSize: 12.5 }}>{studio.userName}</div>
          <div className="mono" style={{ fontSize: 9.5, color: 'var(--ink-secondary)' }}>
            THEME // {activeTheme.name.toUpperCase()}
          </div>
        </div>
      </aside>

      {/* Main Content Router */}
      <main className="lk-main">
        {activeTab === 'library' && (
          <LibraryView
            tracks={tracks}
            playlists={playlists}
            currentTrackId={currentTrack?.id || null}
            isPlaying={isPlaying}
            theme={activeTheme}
            userName={studio.userName}
            onImportFiles={handleImportFiles}
            onPlayTrack={handlePlayTrack}
            onStartSeamlessRadio={handleStartSeamlessRadio}
            onAddToQueue={(t) =>
              setSlots((prev) => ({
                ...prev,
                [activeSlotId]: { ...prev[activeSlotId], tracks: [...prev[activeSlotId].tracks, t] },
              }))
            }
            onToggleFavorite={(id) => {
              syncTrackUpdateAcrossSlots(id, (t) => {
                const nextFav = !t.isFavorite;
                if (t.source === 'local') void updateVaultTrackMeta(id, { isFavorite: nextFav });
                return { ...t, isFavorite: nextFav };
              });
            }}
            onDeleteTrack={(id) => {
              setTracks((prev) => prev.filter((t) => t.id !== id));
              setSlots((prev) => ({
                ...prev,
                main: { ...prev.main, tracks: prev.main.tracks.filter((t) => t.id !== id) },
              }));
              void deleteTrackFromVault(id);
            }}
            onEditTrackMeta={(id, patch) => {
              syncTrackUpdateAcrossSlots(id, (t) => ({ ...t, ...patch }));
              void updateVaultTrackMeta(id, {
                title: patch.title,
                artist: patch.artist,
                album: patch.album,
                year: patch.year,
                genre: patch.genre,
                artworkDataUrl: patch.artworkUrl,
              });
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
            currentTime={currentTime}
            duration={duration}
            eq={eq}
            fx={fx}
            ambient={ambient}
            loopA={loopA}
            loopB={loopB}
            journalEntries={journal}
            onSeek={handleSeek}
            onChangeEQ={setEq}
            onChangeFX={setFx}
            onChangeAmbient={setAmbient}
            onSetLoopA={setLoopA}
            onSetLoopB={setLoopB}
            onAddMarker={(trackId, time, label) => {
              const marker = { id: `mk-${Date.now()}`, time, label };
              syncTrackUpdateAcrossSlots(trackId, (t) => {
                const nextMarkers = [...(t.markers || []), marker].sort((a, b) => a.time - b.time);
                if (t.source === 'local') void updateVaultTrackMeta(trackId, { markers: nextMarkers });
                return { ...t, markers: nextMarkers };
              });
            }}
            onDeleteMarker={(trackId, markerId) => {
              syncTrackUpdateAcrossSlots(trackId, (t) => {
                const nextMarkers = (t.markers || []).filter((m) => m.id !== markerId);
                if (t.source === 'local') void updateVaultTrackMeta(trackId, { markers: nextMarkers });
                return { ...t, markers: nextMarkers };
              });
            }}
            onAddJournalNote={(trackId, note) => {
              const entry: JournalEntry = { id: `j-${Date.now()}`, trackId, note, createdAt: Date.now() };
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
              syncTrackUpdateAcrossSlots(trackId, (t) => ({ ...t, lyrics: lines }));
              void updateVaultTrackMeta(trackId, { lyrics: lines });
            }}
          />
        )}

        {activeTab === 'radio' && (
          <RadioView
            currentTrackId={currentTrack?.id || null}
            isPlaying={isPlaying}
            favoriteStations={radioFavs}
            localTracks={tracks}
            onPlayRadioStation={(stationTrack) => {
              void startPlaybackInSlot('radio', [stationTrack], 0);
            }}
            onToggleFavoriteStation={(station) => {
              setRadioFavs((prev) => {
                const exists = prev.some((s) => s.stationuuid === station.stationuuid);
                const next = exists
                  ? prev.filter((s) => s.stationuuid !== station.stationuuid)
                  : [station, ...prev];
                localStore.saveRadioFavs(next);
                return next;
              });
            }}
            onStartLocalSeamlessRadio={handleStartSeamlessRadio}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoverView
            audiusApiKey={studio.audiusApiKey}
            currentTrackId={currentTrack?.id || null}
            isPlaying={isPlaying}
            onPlayTrack={(track, list) => handlePlayTrack(track, list)}
            onAddToQueue={(t) =>
              setSlots((prev) => ({
                ...prev,
                [activeSlotId]: { ...prev[activeSlotId], tracks: [...prev[activeSlotId].tracks, t] },
              }))
            }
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
                version: '2.0',
                exportedAt: new Date().toISOString(),
                studio,
                eq,
                fx,
                playlists,
                journal,
                events,
                radioFavs,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'lowkey-archive-backup.json';
              a.click();
            }}
            onImportBackup={(jsonText) => {
              try {
                const parsed = JSON.parse(jsonText) as Partial<{
                  studio: CustomStudioSettings;
                  eq: EQState;
                  fx: FXState;
                  playlists: Playlist[];
                  journal: JournalEntry[];
                  events: ListeningEvent[];
                  radioFavs: RadioStation[];
                }>;
                if (parsed.studio) { setStudio(parsed.studio); localStore.saveStudio(parsed.studio); }
                if (parsed.eq) { setEq(parsed.eq); localStore.saveEQ(parsed.eq); }
                if (parsed.fx) { setFx(parsed.fx); localStore.saveFX(parsed.fx); }
                if (Array.isArray(parsed.playlists)) { setPlaylists(parsed.playlists); localStore.savePlaylists(parsed.playlists); }
                if (Array.isArray(parsed.journal)) { setJournal(parsed.journal); localStore.saveJournal(parsed.journal); }
                if (Array.isArray(parsed.events)) { setEvents(parsed.events); localStore.saveEvents(parsed.events); }
                if (Array.isArray(parsed.radioFavs)) { setRadioFavs(parsed.radioFavs); localStore.saveRadioFavs(parsed.radioFavs); }
                return true;
              } catch {
                return false;
              }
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
        activeSlotLabel={activeSlot.label}
        activeSlotId={activeSlotId}
        fxActive={fxActive}
        ambientActive={ambientActive}
        onTogglePlay={() => void handleTogglePlay()}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(v) => { setVolume(v); audioEngine.setVolume(v); }}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() => setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))}
        onToggleQueue={() => setQueueOpen((o) => !o)}
        onOpenLyrics={() => setActiveTab('lyrics')}
        onOpenNowPlaying={() => setActiveTab('now-playing')}
        onOpenDeskConsole={() => setDeskConsoleOpen(true)}
        onToggleFavorite={(id) => {
          syncTrackUpdateAcrossSlots(id, (t) => ({ ...t, isFavorite: !t.isFavorite }));
        }}
      />

      {/* Mobile Scrollable Bottom Navigation */}
      <nav className="lk-mobile-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            className={activeTab === item.id ? 'active' : ''}
            onClick={() => { triggerTactileClick(); setActiveTab(item.id); }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Multi-Queue + Sleep Timer Drawer */}
      <QueueDrawer
        open={queueOpen}
        slots={slots}
        activeSlotId={activeSlotId}
        sleepLabel={sleepLabel}
        onClose={() => setQueueOpen(false)}
        onSwitchSlot={(slotId) => {
          setActiveSlotId(slotId);
          const targetSlot = slots[slotId];
          if (targetSlot.tracks.length > 0 && targetSlot.currentIndex >= 0) {
            void startPlaybackInSlot(slotId, targetSlot.tracks, targetSlot.currentIndex);
          }
        }}
        onSelectIndex={(idx) => void startPlaybackInSlot(activeSlotId, activeSlot.tracks, idx)}
        onMoveItem={(from, to) => {
          setSlots((prev) => {
            const slot = prev[activeSlotId];
            const copy = [...slot.tracks];
            const [item] = copy.splice(from, 1);
            copy.splice(to, 0, item);
            return {
              ...prev,
              [activeSlotId]: { ...slot, tracks: copy, currentIndex: slot.currentIndex === from ? to : slot.currentIndex },
            };
          });
        }}
        onRemoveItem={(idx) => {
          setSlots((prev) => {
            const slot = prev[activeSlotId];
            const nextTracks = slot.tracks.filter((_, i) => i !== idx);
            const nextIndex = idx < slot.currentIndex ? slot.currentIndex - 1 : slot.currentIndex;
            return { ...prev, [activeSlotId]: { ...slot, tracks: nextTracks, currentIndex: nextIndex } };
          });
        }}
        onSetSleepTimer={handleSetSleepTimer}
      />

      {/* Full-Screen Braun Desk Console Standby Modal */}
      <DeskConsoleModal
        open={deskConsoleOpen}
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        theme={activeTheme}
        accentHex={effectiveAccent}
        onClose={() => setDeskConsoleOpen(false)}
        onTogglePlay={() => void handleTogglePlay()}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </div>
  );
};

export default App;
