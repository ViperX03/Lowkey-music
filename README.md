# LOWKEY v2.0 — The Digital Brutalist Music Institution

**LOWKEY v2.0** combines a high-craft local lossless audio vault, live DSP sound design, synthesized ambient soundscapes, global live radio, ad-free Audius online streaming, auto-fetched synced lyrics, and a full-screen Braun-inspired Desk Console — compiling automatically to both a **Windows/Desktop PWA** and a native **Android APK** via GitHub Actions.

## What's Inside v2.0

- **01 LIBRARY:** Local FLAC/WAV/MP3/M4A/OGG/Opus vault (IndexedDB) with **Auto-BPM & Energy detection**, **Swiss Contact-Sheet Album Wall toggle**, **Built-In Tag & Cover Art Editor**, **Local Seamless Radio**, and **1080×1920 Mixtape Liner-Note Poster PNG export**.
- **02 DECK:** **True Barcode Waveform Scrubber**, **Drop Markers & A-B Section Looping**, **Live Audio FX Rack** (*Slowed + Reverb* via real Web Audio ConvolverNode + pitch-linked speed, *Sped Up*, *Bass Exciter*, *Tape Warmth*), **5-Band EQ with Per-Device Profiles** (*Laptop Speakers, Earphones/IEM, Bass Boost, Flat, Vocal, Acoustic, Classical, Electronic*), **Ambient Soundscape Layer Mixer** (*Rain, Vinyl Crackle, Tape Hiss, Brown Noise*), Track DNA, and Personal Music Journal.
- **03 LYRICS:** Click-to-seek editorial lyrics stage with **One-Tap Auto-Fetch Synced Lyrics via LRCLIB** (free, open, saved offline to your vault) + local `.lrc` upload.
- **04 RADIO:** **Global Live Internet Radio** via Radio Browser API (country & genre filters, multi-mirror failover, saved stations, live ON AIR indicator) + **Local Seamless Radio**.
- **05 DISCOVER:** **Free 320 kbps Online Streaming** via the open Audius API (Trending, Underground, Genre filters, Live Search).
- **06 LOWKEY AI:** On-device natural-language & Push-to-Talk command engine supporting Slowed + Reverb, Rain/Vinyl ambience, `120+ BPM` filters, Desk Console, Radio, Playlists, and Sleep Timer.
- **07 REWIND:** Private listening analytics, 24-hour distribution chart, interactive LOWKEY REWIND story, and 1080×1920 PNG export.
- **08 STUDIO:** 8 architectural themes (*Midnight, Paper, Concrete, Monochrome, Analog, Studio, Archive, Minimal*), custom backgrounds with **Contrast Guard**, **Tactile Hardware Clicks & Android Haptics**, optional Audius API key, and **Export/Restore Sync JSON** to sync playlists, journal, radio favorites, and stats between laptop and phone.
- **GLOBAL EXTRAS:** **Full-Screen Desk Console / Standby Mode** (tabular digital clock + live canvas oscilloscope) and **4 Independent Queue Slots** (*MAIN, HYPE, NIGHT, RADIO*).

## Updating Your Existing GitHub Repo

Extract `lowkey-app-v2.zip`, copy all files inside `lowkey-app-v2/` over your existing repo folder, and push to `main`. GitHub Actions will automatically:
1. Compile a fresh **`LOWKEY-Android.apk`** (via `.github/workflows/build-apk.yml`).
2. Redeploy your laptop web/PWA app to **GitHub Pages** (via `.github/workflows/deploy-web.yml`).
