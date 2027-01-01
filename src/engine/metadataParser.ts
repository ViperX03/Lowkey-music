import type { LyricLine } from '../types/music';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  artworkUrl?: string;
  format: string;
}

export function parseLrc(lrcText: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(rawLine)) !== null) {
      const mins = parseInt(match[1], 10);
      const secs = parseInt(match[2], 10);
      const msStr = match[3] || '0';
      const ms = parseInt(msStr.padEnd(3, '0').slice(0, 3), 10);
      timestamps.push(mins * 60 + secs + ms / 1000);
    }
    const text = rawLine.replace(regex, '').trim();
    if (text && timestamps.length > 0) {
      for (const time of timestamps) {
        lines.push({ time, text });
      }
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 1 || encoding === 2) {
      return new TextDecoder('utf-16').decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function extractApicDataUrl(bytes: Uint8Array): string | undefined {
  if (bytes.length < 10) return undefined;
  const encoding = bytes[0];
  let idx = 1;
  let mime = '';
  while (idx < bytes.length && bytes[idx] !== 0) {
    mime += String.fromCharCode(bytes[idx]);
    idx++;
  }
  idx++; // skip null terminator after MIME
  idx++; // skip picture type byte

  // skip description string
  if (encoding === 1 || encoding === 2) {
    while (idx + 1 < bytes.length && !(bytes[idx] === 0 && bytes[idx + 1] === 0)) {
      idx += 2;
    }
    idx += 2;
  } else {
    while (idx < bytes.length && bytes[idx] !== 0) {
      idx++;
    }
    idx++;
  }

  if (idx >= bytes.length) return undefined;
  const imgBytes = bytes.slice(idx);
  const safeMime = mime && mime.includes('/') ? mime : 'image/jpeg';
  const blob = new Blob([imgBytes], { type: safeMime });
  return URL.createObjectURL(blob);
}

export async function parseAudioFileMetadata(file: File): Promise<ParsedAudioMeta> {
  const ext = (file.name.split('.').pop() || 'AUDIO').toUpperCase();
  const cleanFileName = file.name.replace(/\.[^.]+$/, '');
  const splitName = cleanFileName.split(' - ');

  const meta: ParsedAudioMeta = {
    title: splitName.length > 1 ? splitName.slice(1).join(' - ').trim() : cleanFileName,
    artist: splitName.length > 1 ? splitName[0].trim() : 'Unknown Artist',
    album: 'Local Library',
    year: new Date(file.lastModified || Date.now()).getFullYear().toString(),
    genre: 'Local Import',
    format: ext,
  };

  try {
    // Inspect first 512KB for ID3v2 header
    const slice = await file.slice(0, 524288).arrayBuffer();
    const bytes = new Uint8Array(slice);

    if (bytes.length > 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      const version = bytes[3]; // 3 or 4
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);

      let offset = 10;
      const limit = Math.min(bytes.length, 10 + tagSize);

      while (offset + 10 < limit) {
        const frameId = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

        const frameSize =
          version === 4
            ? ((bytes[offset + 4] & 0x7f) << 21) |
              ((bytes[offset + 5] & 0x7f) << 14) |
              ((bytes[offset + 6] & 0x7f) << 7) |
              (bytes[offset + 7] & 0x7f)
            : (bytes[offset + 4] << 24) |
              (bytes[offset + 5] << 16) |
              (bytes[offset + 6] << 8) |
              bytes[offset + 7];

        if (frameSize <= 0 || offset + 10 + frameSize > bytes.length) break;
        const payload = bytes.slice(offset + 10, offset + 10 + frameSize);

        if (frameId === 'TIT2') {
          const v = decodeTextFrame(payload);
          if (v) meta.title = v;
        } else if (frameId === 'TPE1') {
          const v = decodeTextFrame(payload);
          if (v) meta.artist = v;
        } else if (frameId === 'TALB') {
          const v = decodeTextFrame(payload);
          if (v) meta.album = v;
        } else if (frameId === 'TYER' || frameId === 'TDRC') {
          const v = decodeTextFrame(payload).slice(0, 4);
          if (v) meta.year = v;
        } else if (frameId === 'TCON') {
          const v = decodeTextFrame(payload).replace(/^\(\d+\)/, '').trim();
          if (v) meta.genre = v;
        } else if (frameId === 'APIC' && !meta.artworkUrl) {
          meta.artworkUrl = extractApicDataUrl(payload);
        }

        offset += 10 + frameSize;
      }
    }
  } catch {
    // Gracefully keep filename-derived metadata
  }

  return meta;
}

export function probeAudioDuration(audioUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const done = (val: number) => {
      audio.src = '';
      resolve(Number.isFinite(val) && val > 0 ? val : 0);
    };
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(0);
    audio.src = audioUrl;
  });
}
