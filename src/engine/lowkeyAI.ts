import type { AmbientState, FXState, NavTab, Playlist, Track } from '../types/music';
import { DEFAULT_AMBIENT_STATE, DEFAULT_FX_STATE } from '../data/themes';

export interface AIExecutionContext {
  tracks: Track[];
  currentTrack: Track | null;
  volume: number;
  fx: FXState;
  ambient: AmbientState;
  playTrack: (track: Track, customQueue?: Track[]) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (v: number) => void;
  setSleepTimer: (minutes: number | 'track-end' | null) => void;
  createPlaylist: (name: string, description: string, trackIds: string[]) => Playlist;
  setFX: (next: FXState) => void;
  setAmbient: (next: AmbientState) => void;
  openTab: (tab: NavTab) => void;
  openDeskConsole: () => void;
}

export interface AIResponse {
  text: string;
  actionSummary?: string;
}

export function executeLowkeyAICommand(rawPrompt: string, ctx: AIExecutionContext): AIResponse {
  const q = rawPrompt.trim();
  const lower = q.toLowerCase();

  // 1. Live FX commands (Slowed + Reverb, Nightcore, Bass Exciter, Reset)
  if (lower.includes('slowed') || (lower.includes('reverb') && !lower.includes('off'))) {
    ctx.setFX({
      ...ctx.fx,
      playbackRate: 0.85,
      vinylPitchLink: true,
      reverbMix: 0.48,
      tapeWarmth: 0.25,
    });
    return {
      text: 'Slowed + Reverb engaged: 0.85x pitch-linked speed, 48% hall reverb, and warm tape roll-off.',
      actionSummary: 'FX // SLOWED + REVERB',
    };
  }
  if (lower.includes('nightcore') || lower.includes('sped up')) {
    ctx.setFX({
      ...ctx.fx,
      playbackRate: 1.2,
      vinylPitchLink: true,
      reverbMix: 0.12,
      tapeWarmth: 0,
    });
    return {
      text: 'Sped-up / Nightcore FX engaged at 1.20x pitch-linked speed.',
      actionSummary: 'FX // SPED UP 1.2X',
    };
  }
  if (lower.includes('reset fx') || lower.includes('reset effect') || lower.includes('normal speed')) {
    ctx.setFX({ ...DEFAULT_FX_STATE });
    return {
      text: 'Audio FX Rack reset to transparent reference signal (1.0x, 0% reverb).',
      actionSummary: 'FX // BYPASSED',
    };
  }

  // 2. Ambient soundscape layering
  if (lower.includes('rain')) {
    const off = lower.includes('off') || lower.includes('stop');
    ctx.setAmbient({ ...ctx.ambient, rain: off ? 0 : 0.45 });
    return {
      text: off ? 'Rain soundscape muted.' : 'Layered subtle rain ambience at 45% underneath your music.',
      actionSummary: off ? 'AMBIENT // RAIN OFF' : 'AMBIENT // RAIN 45%',
    };
  }
  if (lower.includes('vinyl') || lower.includes('crackle')) {
    const off = lower.includes('off') || lower.includes('stop');
    ctx.setAmbient({ ...ctx.ambient, vinyl: off ? 0 : 0.4 });
    return {
      text: off ? 'Vinyl crackle muted.' : 'Analog vinyl crackle layered at 40%.',
      actionSummary: off ? 'AMBIENT // VINYL OFF' : 'AMBIENT // VINYL 40%',
    };
  }
  if (lower.includes('ambient off') || lower.includes('mute ambient')) {
    ctx.setAmbient({ ...DEFAULT_AMBIENT_STATE });
    return { text: 'All ambient soundscape layers muted.', actionSummary: 'AMBIENT // OFF' };
  }

  // 3. Desk console & navigation shortcuts
  if (lower.includes('desk console') || lower.includes('standby') || lower.includes('clock mode')) {
    ctx.openDeskConsole();
    return { text: 'Entering full-screen Braun Desk Console mode.', actionSummary: 'VIEW // DESK CONSOLE' };
  }
  if (lower.includes('open radio') || lower.includes('live radio')) {
    ctx.openTab('radio');
    return { text: 'Switched to 04 RADIO — pick any global station or launch Local Seamless Radio.', actionSummary: 'VIEW // RADIO' };
  }
  if (lower.includes('discover') || lower.includes('online music') || lower.includes('audius')) {
    ctx.openTab('discover');
    return { text: 'Opened 05 DISCOVER (Audius 320 kbps open streaming catalog).', actionSummary: 'VIEW // DISCOVER' };
  }

  // 4. Sleep timer
  const timerMatch = lower.match(/(?:stop|sleep|pause).*?(?:in|after)\s+(\d+)\s*(?:min|minute|m\b)/);
  if (timerMatch) {
    const mins = Math.max(1, parseInt(timerMatch[1], 10));
    ctx.setSleepTimer(mins);
    return {
      text: `Smart sleep timer armed. Playback will halt cleanly in ${mins} minutes.`,
      actionSummary: `SLEEP TIMER // ${mins}M`,
    };
  }
  if (lower.includes('end of') && lower.includes('track')) {
    ctx.setSleepTimer('track-end');
    return {
      text: 'Playback will stop automatically when the current track finishes.',
      actionSummary: 'SLEEP TIMER // TRACK END',
    };
  }

  // 5. Direct transport & volume
  if (/^(skip|next)/.test(lower) || lower.includes('skip this song')) {
    ctx.nextTrack();
    return { text: 'Skipped to the next track in your active queue.', actionSummary: 'TRANSPORT // NEXT' };
  }
  if (/^(prev|previous|back)/.test(lower)) {
    ctx.prevTrack();
    return { text: 'Stepped back to the previous track.', actionSummary: 'TRANSPORT // PREV' };
  }
  if (lower === 'pause' || lower === 'stop' || lower.includes('pause music')) {
    ctx.togglePlay();
    return { text: 'Toggled transport state.', actionSummary: 'TRANSPORT // TOGGLE' };
  }
  if ((lower.includes('increase') && lower.includes('volume')) || lower.includes('volume up')) {
    const next = Math.min(1, Number((ctx.volume + 0.15).toFixed(2)));
    ctx.setVolume(next);
    return { text: `Output gain raised to ${Math.round(next * 100)}%.`, actionSummary: `GAIN // ${Math.round(next * 100)}%` };
  }
  if ((lower.includes('decrease') && lower.includes('volume')) || lower.includes('volume down')) {
    const next = Math.max(0.05, Number((ctx.volume - 0.15).toFixed(2)));
    ctx.setVolume(next);
    return { text: `Output gain lowered to ${Math.round(next * 100)}%.`, actionSummary: `GAIN // ${Math.round(next * 100)}%` };
  }

  // 6. BPM query (e.g. "120+ bpm" or "fast bpm")
  const bpmMatch = lower.match(/(\d{2,3})\s*\+?\s*bpm/);
  if (bpmMatch) {
    const targetBpm = parseInt(bpmMatch[1], 10);
    const matches = ctx.tracks.filter((t) => (t.bpm || 0) >= targetBpm);
    if (matches.length === 0) {
      return { text: `No indexed tracks at or above ${targetBpm} BPM yet. Import more local audio to auto-detect BPM.` };
    }
    ctx.playTrack(matches[0], matches);
    return {
      text: `Found ${matches.length} track(s) at ${targetBpm}+ BPM. Playing "${matches[0].title}" (${matches[0].bpm} BPM).`,
      actionSummary: `BPM >= ${targetBpm} // ${matches.length} TRACKS`,
    };
  }

  // 7. What is currently playing
  if (lower.includes('what song') || lower.includes('currently playing') || lower.includes('track dna')) {
    if (!ctx.currentTrack) {
      return { text: 'Nothing is currently loaded on the deck.' };
    }
    const t = ctx.currentTrack;
    return {
      text: `Now playing "${t.title}" by ${t.artist} (${t.album}, ${t.year}) — ${t.format}${t.bpm ? `, ${t.bpm} BPM` : ''}.`,
      actionSummary: `DECK // ${t.format}`,
    };
  }

  // 8. Similar / Seamless Radio
  if ((lower.includes('similar') || lower.includes('seamless radio')) && ctx.currentTrack) {
    const cur = ctx.currentTrack;
    const candidates = ctx.tracks.filter(
      (t) =>
        t.id !== cur.id &&
        (t.genre.toLowerCase() === cur.genre.toLowerCase() ||
          t.artist.toLowerCase() === cur.artist.toLowerCase() ||
          (cur.mood && t.mood === cur.mood) ||
          (cur.bpm && t.bpm && Math.abs(cur.bpm - t.bpm) <= 18))
    );
    const pool = candidates.length > 0 ? candidates : ctx.tracks.filter((t) => t.id !== cur.id);
    if (pool.length === 0) {
      return { text: 'Import more tracks into your library so I can build a similarity queue.' };
    }
    ctx.playTrack(pool[0], pool);
    return {
      text: `Seamless Radio locked onto "${cur.title}". Queued ${pool.length} matching tracks starting with "${pool[0].title}".`,
      actionSummary: `SEAMLESS RADIO // ${pool.length} TRACKS`,
    };
  }

  // 9. Favourites
  if (lower.includes('favourite') || lower.includes('favorite')) {
    const favs = ctx.tracks.filter((t) => t.isFavorite);
    if (favs.length === 0) {
      return { text: 'You have not starred any favourite tracks yet.' };
    }
    ctx.playTrack(favs[0], favs);
    return {
      text: `Playing your ${favs.length} favourited tracks, starting with "${favs[0].title}".`,
      actionSummary: `FAVOURITES // ${favs.length} TRACKS`,
    };
  }

  // 10. Unplayed / forgotten tracks
  if (lower.includes("haven't listened") || lower.includes('unplayed') || lower.includes('forgotten')) {
    const neglected = [...ctx.tracks].sort((a, b) => a.playCount - b.playCount).slice(0, 12);
    if (neglected.length === 0) return { text: 'Your library is empty.' };
    ctx.playTrack(neglected[0], neglected);
    return {
      text: `Pulled ${neglected.length} least-played tracks from your archive. Leading with "${neglected[0].title}".`,
      actionSummary: `ARCHIVE DIG // ${neglected.length} TRACKS`,
    };
  }

  // 11. Create a playlist
  if (lower.includes('playlist') || lower.includes('road trip') || lower.includes('mix')) {
    const moodFilter =
      lower.includes('relax') || lower.includes('chill') || lower.includes('sleep')
        ? 'chill'
        : lower.includes('energetic') || lower.includes('workout') || lower.includes('bass')
        ? 'energetic'
        : lower.includes('dark') || lower.includes('night')
        ? 'dark'
        : null;

    let selected = moodFilter
      ? ctx.tracks.filter((t) => t.mood === moodFilter || t.genre.toLowerCase().includes(moodFilter))
      : ctx.tracks;
    if (selected.length === 0) selected = ctx.tracks;

    const title = moodFilter
      ? `AI // ${moodFilter.toUpperCase()} SESSION`
      : `AI // ${q.slice(0, 22).toUpperCase()}`;
    const pl = ctx.createPlaylist(
      title,
      `Generated locally by LOWKEY AI from prompt: "${q}"`,
      selected.map((t) => t.id)
    );
    if (selected.length > 0) ctx.playTrack(selected[0], selected);
    return {
      text: `Created playlist "${pl.name}" with ${selected.length} verified tracks from your library and started playback.`,
      actionSummary: `PLAYLIST // ${selected.length} TRACKS`,
    };
  }

  // 12. Year filter
  const yearMatch = lower.match(/\b(19\d{2}|20\d{2})\b/);
  if (yearMatch) {
    const yr = yearMatch[1];
    const matched = ctx.tracks.filter((t) => t.year === yr);
    if (matched.length === 0) {
      return { text: `No tracks tagged with release year ${yr} were found in your library.` };
    }
    ctx.playTrack(matched[0], matched);
    return {
      text: `Found ${matched.length} track(s) from ${yr}. Playing "${matched[0].title}".`,
      actionSummary: `YEAR ${yr} // ${matched.length} FOUND`,
    };
  }

  // 13. Free-text local library match
  const keywords = lower
    .replace(/\b(play|find|some|something|songs|music|tracks|me|for|the|a|an)\b/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const scored = ctx.tracks
    .map((t) => {
      const hay = `${t.title} ${t.artist} ${t.album} ${t.genre} ${t.mood || ''}`.toLowerCase();
      let score = 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) score += 2;
        if (kw === 'relaxing' && t.mood === 'chill') score += 3;
        if ((kw === 'bass' || kw === 'heavy' || kw === 'energetic') && t.mood === 'energetic') score += 3;
        if ((kw === 'night' || kw === 'dark' || kw === 'late') && t.mood === 'dark') score += 3;
      }
      return { track: t, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    const list = scored.map((s) => s.track);
    ctx.playTrack(list[0], list);
    return {
      text: `Matched ${list.length} track(s) in your archive. Starting "${list[0].title}" by ${list[0].artist}.`,
      actionSummary: `MATCHED // ${list.length} TRACKS`,
    };
  }

  return {
    text: `No exact local match for "${q}". Try: "turn on slowed and reverb", "add rain sound", "open desk console", "play 120+ bpm", "open radio", or "stop music after 30 minutes".`,
  };
}
