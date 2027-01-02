let clickCtx: AudioContext | null = null;
let enabled = true;

export function setTactileEnabled(val: boolean): void {
  enabled = val;
}

export function triggerTactileClick(weight: 'light' | 'heavy' = 'light'): void {
  if (!enabled) return;

  // Android / Mobile haptics
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(weight === 'heavy' ? 14 : 7);
    } catch {
      // ignore unsupported
    }
  }

  // Crisp 6ms Braun-style mechanical switch tick
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!clickCtx) clickCtx = new AudioCtx();
    if (clickCtx.state === 'suspended') {
      void clickCtx.resume();
    }
    const now = clickCtx.currentTime;
    const osc = clickCtx.createOscillator();
    const gain = clickCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(weight === 'heavy' ? 520 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.008);
    gain.gain.setValueAtTime(weight === 'heavy' ? 0.05 : 0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.01);
    osc.connect(gain);
    gain.connect(clickCtx.destination);
    osc.start(now);
    osc.stop(now + 0.012);
  } catch {
    // ignore audio unlock errors before user gesture
  }
}
