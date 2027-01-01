import { Capacitor } from '@capacitor/core';
import { MediaSession } from '@capgo/capacitor-media-session';
import type { Track } from '../types/music';

export interface MediaActionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekTo: (seconds: number) => void;
}

class MediaSessionBridge {
  private native = Capacitor.isNativePlatform();

  async registerHandlers(handlers: MediaActionHandlers): Promise<void> {
    if (this.native) {
      try {
        await MediaSession.setActionHandler({ action: 'play' }, () => handlers.onPlay());
        await MediaSession.setActionHandler({ action: 'pause' }, () => handlers.onPause());
        await MediaSession.setActionHandler({ action: 'nexttrack' }, () => handlers.onNext());
        await MediaSession.setActionHandler({ action: 'previoustrack' }, () => handlers.onPrev());
        await MediaSession.setActionHandler({ action: 'seekto' }, (details) => {
          if (typeof details.seekTime === 'number') handlers.onSeekTo(details.seekTime);
        });
      } catch (err) {
        console.warn('[LOWKEY] Native MediaSession handler warning:', err);
      }
    }

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', handlers.onPlay);
        navigator.mediaSession.setActionHandler('pause', handlers.onPause);
        navigator.mediaSession.setActionHandler('nexttrack', handlers.onNext);
        navigator.mediaSession.setActionHandler('previoustrack', handlers.onPrev);
        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (typeof details.seekTime === 'number') handlers.onSeekTo(details.seekTime);
        });
      } catch {
        // unsupported action in browser
      }
    }
  }

  async updateMetadata(track: Track): Promise<void> {
    const artwork =
      track.artworkUrl && track.artworkUrl.startsWith('http')
        ? [{ src: track.artworkUrl, sizes: '512x512', type: 'image/png' }]
        : [];

    if (this.native) {
      try {
        await MediaSession.setMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album,
          artwork,
        });
      } catch {
        // ignore native plugin errors on unsupported devices
      }
    }

    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album,
          artwork: track.artworkUrl
            ? [{ src: track.artworkUrl, sizes: '512x512', type: 'image/png' }]
            : [],
        });
      } catch {
        // ignore
      }
    }
  }

  async updatePlaybackState(state: 'playing' | 'paused' | 'none'): Promise<void> {
    if (this.native) {
      try {
        await MediaSession.setPlaybackState({ playbackState: state });
      } catch {
        // ignore
      }
    }
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = state;
    }
  }

  async updatePosition(duration: number, position: number, playbackRate = 1): Promise<void> {
    if (!Number.isFinite(duration) || duration <= 0) return;
    const safePos = Math.max(0, Math.min(duration, position));

    if (this.native) {
      try {
        await MediaSession.setPositionState({ duration, position: safePos, playbackRate });
      } catch {
        // ignore
      }
    }
    if ('mediaSession' in navigator && navigator.mediaSession.setPositionState) {
      try {
        navigator.mediaSession.setPositionState({ duration, position: safePos, playbackRate });
      } catch {
        // ignore
      }
    }
  }
}

export const mediaSessionBridge = new MediaSessionBridge();
