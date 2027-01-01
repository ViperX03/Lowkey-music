# LOWKEY — Local-First Digital Brutalist Music Platform

**LOWKEY** is a local-first music player engineered around **Swiss editorial grids**, **Digital Brutalism**, and a real **Web Audio PCM signal chain** — wrapped with **Capacitor 8** + **GitHub Actions** so you can build an installable **Android APK** in the cloud for free without installing Android Studio.

---

## Included Features

- **Digital Brutalist Design System:** 8 built-in architectural themes (*Midnight, Paper, Concrete, Monochrome, Analog, Studio, Archive, Minimal*), sharp 0px geometry, 1px hairline Swiss grids, tabular numerals, and an automatic **Contrast Guard** scrim for custom uploaded backgrounds.
- **Local Audio Vault (IndexedDB):** Import your own **FLAC, WAV, MP3, OGG, M4A, Opus** files and `.lrc` sidecars. Files persist across restarts with automatic ID3v2 tag + embedded album artwork parsing.
- **Precision Audio Engine:** Real 5-band parametric EQ (60Hz–14kHz) with 6 presets, real-time 24-bar PCM frequency visualizer, ReplayGain (`-14 LUFS`), crossfade, playback speed control, and Smart Sleep Timer.
- **Native Android Background Audio & Lock-Screen Controls:** Wired via `@capgo/capacitor-media-session` (Android foreground media playback service) + Web Media Session API fallback.
- **Synchronized Editorial Lyrics:** Click-to-seek `.lrc` playback with auto-scrolling serif stage.
- **LOWKEY AI (100% On-Device):** Natural-language library control + Push-to-Talk voice input with explicit mic indicator.
- **Listening Intelligence & LOWKEY REWIND:** Private local play logs, 24-hour listening histogram, interactive Rewind story, and a **1080×1920 PNG share card exporter**.
- **Personal Music Journal:** Attach timestamped notes and memories to any track.

---

## How to Get Your Downloadable Android APK (Zero Android Studio Needed)

1. **Create a new GitHub repository** (e.g., `lowkey-music`) and upload/push all files from this folder to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial LOWKEY v1.0 release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/lowkey-music.git
   git push -u origin main
   ```
2. **Open the `Actions` tab on GitHub.**
   The workflow **Build LOWKEY Android APK** starts automatically (or click **Run workflow** manually). It compiles the React/TypeScript app, scaffolds & patches Android via Capacitor 8, and runs `./gradlew assembleDebug` on GitHub's cloud servers (~3 minutes).
3. **Download & install your APK:**
   Click the completed workflow run → scroll to **Artifacts** → download **`LOWKEY-Android-APK`**, unzip `LOWKEY-Android.apk`, transfer it to your Android phone, and install.

*(Bonus: pushing a version tag like `git tag v1.0.0 && git push origin v1.0.0` automatically creates a GitHub Release with `LOWKEY-Android.apk` attached.)*

---

## Run Locally on Desktop / Web (Requires Node.js 22+)

```bash
npm install
npm run dev
```

Open the local URL in your browser to test immediately with the 3 built-in synthesized PCM WAV reference tracks or drop your own music folders onto the window.

### Optional: Build APK Locally (If You Have Android Studio + JDK 21)

```bash
npm install
npm run build
npm run cap:init
cd android && ./gradlew assembleDebug
```
The compiled APK will be at `android/app/build/outputs/apk/debug/app-debug.apk`.
