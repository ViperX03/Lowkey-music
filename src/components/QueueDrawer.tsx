import React from 'react';
import { X, Clock, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import type { QueueSlot, QueueSlotId } from '../types/music';
import { formatTime } from './TransportDeck';
import { triggerTactileClick } from '../engine/tactile';

interface QueueDrawerProps {
  open: boolean;
  slots: Record<QueueSlotId, QueueSlot>;
  activeSlotId: QueueSlotId;
  sleepLabel: string | null;
  onClose: () => void;
  onSwitchSlot: (id: QueueSlotId) => void;
  onSelectIndex: (idx: number) => void;
  onMoveItem: (from: number, to: number) => void;
  onRemoveItem: (idx: number) => void;
  onSetSleepTimer: (mode: number | 'track-end' | null) => void;
}

const SLOT_ORDER: QueueSlotId[] = ['main', 'hype', 'late-night', 'radio'];

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  open,
  slots,
  activeSlotId,
  sleepLabel,
  onClose,
  onSwitchSlot,
  onSelectIndex,
  onMoveItem,
  onRemoveItem,
  onSetSleepTimer,
}) => {
  if (!open) return null;
  const activeSlot = slots[activeSlotId];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <aside
        style={{
          width: 'min(420px, 94vw)',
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
            padding: '16px 18px',
            borderBottom: '1px solid var(--border-grid)',
          }}
        >
          <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
            MULTI-QUEUE DECK ({activeSlot.tracks.length})
          </span>
          <button className="lk-icon-btn" onClick={onClose}><X size={15} /></button>
        </div>

        {/* Independent Queue Slots */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            borderBottom: '1px solid var(--border-grid)',
          }}
        >
          {SLOT_ORDER.map((id) => {
            const slot = slots[id];
            const selected = id === activeSlotId;
            return (
              <button
                key={id}
                className="mono"
                onClick={() => { triggerTactileClick(); onSwitchSlot(id); }}
                style={{
                  padding: '10px 6px',
                  fontSize: 9.5,
                  fontWeight: 700,
                  borderRight: '1px solid var(--border-grid)',
                  background: selected ? 'var(--bg-inverse)' : 'var(--bg-surface)',
                  color: selected ? 'var(--bg-canvas)' : 'var(--ink-secondary)',
                }}
              >
                {slot.label} ({slot.tracks.length})
              </button>
            );
          })}
        </div>

        {/* Smart Sleep Timer */}
        <div
          style={{
            padding: '12px 18px',
            borderBottom: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
          }}
        >
          <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, marginBottom: 8 }}>
            <Clock size={12} /> SMART SLEEP TIMER {sleepLabel ? `// ACTIVE: ${sleepLabel}` : ''}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            <button className="lk-btn mono" style={{ padding: '5px 8px', fontSize: 10 }} onClick={() => onSetSleepTimer(null)}>OFF</button>
            <button className="lk-btn mono" style={{ padding: '5px 8px', fontSize: 10 }} onClick={() => onSetSleepTimer(15)}>15M</button>
            <button className="lk-btn mono" style={{ padding: '5px 8px', fontSize: 10 }} onClick={() => onSetSleepTimer(30)}>30M</button>
            <button className="lk-btn mono" style={{ padding: '5px 8px', fontSize: 10 }} onClick={() => onSetSleepTimer(60)}>60M</button>
            <button className="lk-btn mono" style={{ padding: '5px 8px', fontSize: 10 }} onClick={() => onSetSleepTimer('track-end')}>TRACK END</button>
          </div>
        </div>

        {/* Queue Items */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {activeSlot.tracks.length === 0 ? (
            <div className="lk-section-pad lk-muted" style={{ fontSize: 12.5 }}>
              This queue slot is empty. Play tracks or add songs from Library, Radio, or Discover while this slot is active.
            </div>
          ) : (
            activeSlot.tracks.map((track, idx) => {
              const active = idx === activeSlot.currentIndex;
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
                    <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {track.title}
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>
                      {track.artist} · {track.isLive ? 'LIVE' : formatTime(track.duration)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 3 }} onClick={(e) => e.stopPropagation()}>
                    {idx > 0 && (
                      <button className="lk-icon-btn" style={{ width: 25, height: 25 }} onClick={() => onMoveItem(idx, idx - 1)}>
                        <ArrowUp size={11} />
                      </button>
                    )}
                    {idx < activeSlot.tracks.length - 1 && (
                      <button className="lk-icon-btn" style={{ width: 25, height: 25 }} onClick={() => onMoveItem(idx, idx + 1)}>
                        <ArrowDown size={11} />
                      </button>
                    )}
                    <button className="lk-icon-btn" style={{ width: 25, height: 25 }} onClick={() => onRemoveItem(idx)}>
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
