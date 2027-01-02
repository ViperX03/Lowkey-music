import React, { useState } from 'react';
import { Mic, MicOff, Send, Sparkles } from 'lucide-react';
import type { AIMessage } from '../types/music';
import { triggerTactileClick } from '../engine/tactile';

interface LowkeyAIViewProps {
  messages: AIMessage[];
  onSendPrompt: (prompt: string) => void;
}

const SUGGESTIONS = [
  'Turn on slowed and reverb',
  'Add rain sound',
  'Play 120+ bpm tracks',
  'Open desk console',
  'Play something similar to this song',
  'Make a chill playlist',
  'Open live radio',
  'Stop music after 30 minutes',
  'Reset effects',
];

export const LowkeyAIView: React.FC<LowkeyAIViewProps> = ({ messages, onSendPrompt }) => {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    triggerTactileClick();
    onSendPrompt(input.trim());
    setInput('');
  };

  const triggerPushToTalk = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicNote('Voice input requires Chrome/Android Web Speech API. Type your command below.');
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setMicNote(null);
      setListening(true);

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        setListening(false);
        if (transcript) onSendPrompt(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setMicNote('Microphone permission denied or unavailable.');
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setMicNote('Unable to start voice capture on this device.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            06 // ON-DEVICE COMMAND ENGINE (DSP · AMBIENT · BPM · LIBRARY)
          </div>
          <h1 className="lk-display-title">LOWKEY AI</h1>
        </div>
        <button
          className={`lk-btn ${listening ? 'lk-btn-accent' : 'lk-btn-primary'}`}
          onClick={triggerPushToTalk}
        >
          {listening ? <MicOff size={13} /> : <Mic size={13} />}
          {listening ? 'LISTENING (MIC ACTIVE)' : 'PUSH TO TALK'}
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 7,
          padding: '12px 28px',
          borderBottom: '1px solid var(--border-grid)',
        }}
      >
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            className="lk-btn"
            style={{ padding: '6px 10px', fontSize: 10.5 }}
            onClick={() => { triggerTactileClick(); onSendPrompt(s); }}
          >
            <Sparkles size={11} /> {s}
          </button>
        ))}
      </div>

      {micNote && (
        <div
          className="mono"
          style={{
            padding: '10px 28px',
            fontSize: 11,
            color: 'var(--accent-signal)',
            borderBottom: '1px solid var(--border-grid)',
          }}
        >
          MIC NOTICE // {micNote}
        </div>
      )}

      <div
        className="lk-section-pad"
        style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              maxWidth: 720,
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              border: '1px solid var(--border-grid)',
              padding: '13px 15px',
              background: m.role === 'user' ? 'var(--bg-inverse)' : 'var(--bg-surface)',
              color: m.role === 'user' ? 'var(--bg-canvas)' : 'var(--ink-primary)',
            }}
          >
            <div
              className="mono"
              style={{
                fontSize: 10,
                opacity: 0.7,
                marginBottom: 5,
                display: 'flex',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <span>{m.role === 'user' ? 'YOU' : 'LOWKEY AI // LOCAL'}</span>
              {m.actionSummary && (
                <span style={{ color: m.role === 'user' ? 'inherit' : 'var(--accent-signal)' }}>
                  {m.actionSummary}
                </span>
              )}
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>{m.text}</div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          gap: 8,
          padding: '14px 28px',
          borderTop: '1px solid var(--border-grid)',
          background: 'var(--bg-surface)',
        }}
      >
        <input
          className="lk-input"
          placeholder="Command LOWKEY (e.g. 'turn on slowed and reverb', 'add rain sound', 'play 120+ bpm')..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="lk-btn lk-btn-primary">
          <Send size={13} /> RUN
        </button>
      </form>
    </div>
  );
};

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}
