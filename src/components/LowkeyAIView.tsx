import React, { useState } from 'react';
import { Mic, MicOff, Send, Sparkles } from 'lucide-react';
import type { AIMessage } from '../types/music';

interface LowkeyAIViewProps {
  messages: AIMessage[];
  onSendPrompt: (prompt: string) => void;
}

const SUGGESTIONS = [
  'Play something energetic',
  'Play something similar to this song',
  'Make a chill playlist',
  'Find songs I haven\'t listened to',
  'Stop music after 30 minutes',
  'What song is currently playing?',
];

export const LowkeyAIView: React.FC<LowkeyAIViewProps> = ({ messages, onSendPrompt }) => {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendPrompt(input.trim());
    setInput('');
  };

  const triggerPushToTalk = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicNote('Voice input requires Chrome/Android Web Speech API support. Type your command below.');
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
        if (transcript) {
          onSendPrompt(transcript);
        }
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
            04 // LOCAL ON-DEVICE COMMAND ENGINE (ZERO CLOUD TRACKING)
          </div>
          <h1 className="lk-display-title">LOWKEY AI</h1>
        </div>
        <button
          className={`lk-btn ${listening ? 'lk-btn-accent' : 'lk-btn-primary'}`}
          onClick={triggerPushToTalk}
        >
          {listening ? <MicOff size={14} /> : <Mic size={14} />}
          {listening ? 'LISTENING (MIC ACTIVE)' : 'PUSH TO TALK'}
        </button>
      </div>

      {/* Prompt suggestions */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          padding: '14px 28px',
          borderBottom: '1px solid var(--border-grid)',
        }}
      >
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            className="lk-btn"
            style={{ padding: '7px 11px', fontSize: 11 }}
            onClick={() => onSendPrompt(s)}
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

      {/* Message log */}
      <div
        className="lk-section-pad"
        style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              maxWidth: 720,
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              border: '1px solid var(--border-grid)',
              padding: '14px 16px',
              background: m.role === 'user' ? 'var(--bg-inverse)' : 'var(--bg-surface)',
              color: m.role === 'user' ? 'var(--bg-canvas)' : 'var(--ink-primary)',
            }}
          >
            <div
              className="mono"
              style={{
                fontSize: 10,
                opacity: 0.7,
                marginBottom: 6,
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
            <div style={{ fontSize: 14, lineHeight: 1.45 }}>{m.text}</div>
          </div>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          gap: 8,
          padding: '16px 28px',
          borderTop: '1px solid var(--border-grid)',
          background: 'var(--bg-surface)',
        }}
      >
        <input
          className="lk-input"
          placeholder="Command your library (e.g. 'play bass tracks', 'stop after 20 minutes')..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="lk-btn lk-btn-primary">
          <Send size={14} /> RUN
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
