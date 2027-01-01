import type { Playlist, Track } from '../types/music';

export interface AIExecutionContext {
  tracks: Track[];
  currentTrack: Track | null;
  volume: number;
  playTrack: (track: Track, customQueue?: Track[]) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (v: number) => void;
  setSleepTimer: (minutes: number | 'track-end' | null) => void;
  createPlaylist: (name: string, description: string, trackIds: string[]) => Playlist;
}

export interface AIResponse {
  text: string;
  actionSummary?: string;
}

export function executeLowkeyAICommand(rawPrompt: string, ctx: AIExecutionContext): AIResponse {
  const q = rawPrompt.trim();
  const lower = q.toLowerCase();

  // 1. Sleep timer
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

  // 2. Direct playback & volume controls
  if (/^(skip|next)/.test(lower) || lower.includes('skip this song')) {
    ctx.nextTrack();
    return { text: 'Skipped to the next track in your queue.', actionSummary: 'TRANSPORT // NEXT' };
  }
  if (/^(prev|previous|back)/.test(lower)) {
    ctx.prevTrack();
    return { text: 'Stepped back to the previous track.', actionSummary: 'TRANSPORT // PREV' };
  }
  if (lower === 'pause' || lower === 'stop' || lower.includes('pause music')) {
    ctx.togglePlay();
    return { text: 'Toggled transport state.', actionSummary: 'TRANSPORT // TOGGLE' };
  }
  if (lower.includes('increase') && lower.includes('volume') || lower.includes('volume up')) {
    const next = Math.min(1, Number((ctx.volume + 0.15).toFixed(2)));
    ctx.setVolume(next);
    return { text: `Output gain raised to ${Math.round(next * 100)}%.`, actionSummary: `GAIN // ${Math.round(next * 100)}%` };
  }
  if (lower.includes('decrease') && lower.includes('volume') || lower.includes('volume down')) {
    const next = Math.max(0.05, Number((ctx.volume - 0.15).toFixed(2)));
    ctx.setVolume(next);
    return { text: `Output gain lowered to ${Math.round(next * 100)}%.`, actionSummary: `GAIN // ${Math.round(next * 100)}%` };
  }

  // 3. What's currently playing
  if (lower.includes('what song') || lower.includes('currently playing') || lower.includes('track dna')) {
    if (!ctx.currentTrack) {
      return { text: 'Nothing is currently loaded on the deck. Select any track from your library to begin.' };
    }
    const t = ctx.currentTrack;
    return {
      text: `Now playing "${t.title}" by ${t.artist} from ${t.album} (${t.year}) — ${t.format}${t.bpm ? `, ${t.bpm} BPM` : ''}.`,
      actionSummary: `DECK // ${t.format}`,
    };
  }

  // 4. Context-aware "similar to this"
  if (lower.includes('similar') && ctx.currentTrack) {
    const cur = ctx.currentTrack;
    const candidates = ctx.tracks.filter(
      (t) =>
        t.id !== cur.id &&
        (t.genre.toLowerCase() === cur.genre.toLowerCase() ||
          t.artist.toLowerCase() === cur.artist.toLowerCase() ||
          (cur.mood && t.mood === cur.mood))
    );
    const pool = candidates.length > 0 ? candidates : ctx.tracks.filter((t) => t.id !== cur.id);
    if (pool.length === 0) {
      return { text: 'Import more tracks into your library so I can build a similarity queue.' };
    }
    ctx.playTrack(pool[0], pool);
    return {
      text: `Queued ${pool.length} tracks matching the sonic profile of "${cur.title}" (${cur.genre}). Starting with "${pool[0].title}".`,
      actionSummary: `SIMILAR QUEUE // ${pool.length} TRACKS`,
    };
  }

  // 5. Favourites
  if (lower.includes('favourite') || lower.includes('favorite')) {
    const favs = ctx.tracks.filter((t) => t.isFavorite);
    if (favs.length === 0) {
      return { text: 'You have not starred any favourite tracks yet. Mark tracks in Library or Now Playing first.' };
    }
    ctx.playTrack(favs[0], favs);
    return {
      text: `Playing your ${favs.length} favourited tracks, starting with "${favs[0].title}".`,
      actionSummary: `FAVOURITES // ${favs.length} TRACKS`,
    };
  }

  // 6. Unplayed / forgotten tracks
  if (lower.includes("haven't listened") || lower.includes('unplayed') || lower.includes('forgotten')) {
    const neglected = [...ctx.tracks].sort((a, b) => a.playCount - b.playCount).slice(0, 12);
    if (neglected.length === 0) return { text: 'Your library is empty.' };
    ctx.playTrack(neglected[0], neglected);
    return {
      text: `Pulled ${neglected.length} least-played tracks from your archive. Leading with "${neglected[0].title}" (${neglected[0].playCount} plays).`,
      actionSummary: `ARCHIVE DIG // ${neglected.length} TRACKS`,
    };
  }

  // 7. Create a playlist
  if (lower.includes('playlist') || lower.includes('road trip') || lower.includes('mix')) {
    const moodFilter = lower.includes('relax') || lower.includes('chill') || lower.includes('sleep')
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
      : `AI // ${q.slice(0, 24).toUpperCase()}`;
    const pl = ctx.createPlaylist(
      title,
      `Generated locally by LOWKEY AI from prompt: "${q}"`,
      selected.map((t) => t.id)
    );
    if (selected.length > 0) {
      ctx.playTrack(selected[0], selected);
    }
    return {
      text: `Created playlist "${pl.name}" with ${selected.length} verified tracks from your local library and loaded it onto the deck.`,
      actionSummary: `PLAYLIST CREATED // ${selected.length} TRACKS`,
    };
  }

  // 8. Year filter (e.g. "released in 2026")
  const yearMatch = lower.match(/\b(19\d{2}|20\d{2})\b/);
  if (yearMatch) {
    const yr = yearMatch[1];
    const matched = ctx.tracks.filter((t) => t.year === yr);
    if (matched.length === 0) {
      return { text: `No tracks tagged with release year ${yr} were found in your local library.` };
    }
    ctx.playTrack(matched[0], matched);
    return {
      text: `Found ${matched.length} track(s) from ${yr}. Playing "${matched[0].title}".`,
      actionSummary: `YEAR ${yr} // ${matched.length} FOUND`,
    };
  }

  // 9. Mood or free-text search across title/artist/album/genre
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
      text: `Matched ${list.length} track(s) in your local archive. Starting "${list[0].title}" by ${list[0].artist}.`,
      actionSummary: `MATCHED // ${list.length} TRACKS`,
    };
  }

  return {
    text: `No exact local match for "${q}". Try importing more tracks in Library, or ask me to "make a chill playlist", "play something energetic", "stop music after 30 minutes", or "play tracks I haven't listened to".`,
  };
}
