import React from 'react';
import { X, Clock, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import type { Track } from '../types/music';
import { formatTime } from './TransportDeck';

interface QueueDrawerProps {
  open: boolean;
  queue: Track[];
  currentIndex: number;
  sleepLabel: string | null;
  onClose: () => void;
  onSelectIndex: (idx: number) => void;
  onMoveItem: (from: number, to: number) => void;
  onRemoveItem: (idx: number) => void;
  onSetSleepTimer: (mode: number | 'track-end' | null) => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  open,
  queue,
  currentIndex,
  sleepLabel,
  onClose,
  onSelectIndex,
  onMoveItem,
  onRemoveItem,
  onSetSleepTimer,
}) => {
  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <aside
        style={{
          width: 'min(400px, 92vw)',
          height: '100%',
          background: 'var(--bg-canvas)',
          borderLeft: '1px solid var(--border-grid)',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '18px 20px',
            borderBottom: '1px solid var(--border-grid)',
          }}
        >
          <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
            PLAYBACK QUEUE ({queue.length})
          </span>
          <button className="lk-icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {/* Smart Sleep Timer */}
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
          }}
        >
          <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, marginBottom: 10 }}>
            <Clock size={12} /> SMART SLEEP TIMER {sleepLabel ? `// ACTIVE: ${sleepLabel}` : ''}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button className="lk-btn mono" style={{ padding: '6px 9px', fontSize: 10 }} onClick={() => onSetSleepTimer(null)}>
              OFF
            </button>
            <button className="lk-btn mono" style={{ padding: '6px 9px', fontSize: 10 }} onClick={() => onSetSleepTimer(15)}>
              15M
            </button>
            <button className="lk-btn mono" style={{ padding: '6px 9px', fontSize: 10 }} onClick={() => onSetSleepTimer(30)}>
              30M
            </button>
            <button className="lk-btn mono" style={{ padding: '6px 9px', fontSize: 10 }} onClick={() => onSetSleepTimer(60)}>
              60M
            </button>
            <button
              className="lk-btn mono"
              style={{ padding: '6px 9px', fontSize: 10 }}
              onClick={() => onSetSleepTimer('track-end')}
            >
              TRACK END
            </button>
          </div>
        </div>

        {/* Queue list */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {queue.map((track, idx) => {
            const active = idx === currentIndex;
            return (
              <div
                key={`${track.id}-${idx}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '28px 1fr auto',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 16px',
                  borderBottom: '1px solid var(--border-grid)',
                  background: active ? 'var(--bg-inverse)' : 'transparent',
                  color: active ? 'var(--bg-canvas)' : 'var(--ink-primary)',
                  cursor: 'pointer',
                }}
                onClick={() => onSelectIndex(idx)}
              >
                <span className="mono" style={{ fontSize: 10 }}>
                  {active ? '▶' : String(idx + 1).padStart(2, '0')}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 13,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {track.title}
                  </div>
                  <div style={{ fontSize: 11, opacity: 0.7 }}>
                    {track.artist} · {formatTime(track.duration)}
                  </div>
                </div>
                <div
                  style={{ display: 'flex', gap: 3 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {idx > 0 && (
                    <button
                      className="lk-icon-btn"
                      style={{ width: 26, height: 26 }}
                      onClick={() => onMoveItem(idx, idx - 1)}
                    >
                      <ArrowUp size={11} />
                    </button>
                  )}
                  {idx < queue.length - 1 && (
                    <button
                      className="lk-icon-btn"
                      style={{ width: 26, height: 26 }}
                      onClick={() => onMoveItem(idx, idx + 1)}
                    >
                      <ArrowDown size={11} />
                    </button>
                  )}
                  <button
                    className="lk-icon-btn"
                    style={{ width: 26, height: 26 }}
                    onClick={() => onRemoveItem(idx)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
