import React, { useRef } from 'react';
import { Upload, ShieldCheck, Download, RotateCcw } from 'lucide-react';
import type { CustomStudioSettings, ThemeId } from '../types/music';
import { computeContrastGuardScrim, DEFAULT_STUDIO_SETTINGS, THEME_PRESETS } from '../data/themes';

interface StudioViewProps {
  settings: CustomStudioSettings;
  onUpdate: (next: CustomStudioSettings) => void;
  onExportBackup: () => void;
}

export const StudioView: React.FC<StudioViewProps> = ({ settings, onUpdate, onExportBackup }) => {
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const currentTheme = THEME_PRESETS[settings.themeId];
  const guard = computeContrastGuardScrim(currentTheme, settings.bgOpacity);

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdate({ ...settings, bgImageDataUrl: reader.result, useArtworkAsBg: false });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div>
      <input
        ref={bgInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleBgUpload}
      />

      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            06 // DESIGN SYSTEM, ENVIRONMENTS & PROFILE
          </div>
          <h1 className="lk-display-title">STUDIO</h1>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="lk-btn" onClick={onExportBackup}>
            <Download size={14} /> EXPORT DATA JSON
          </button>
          <button className="lk-btn" onClick={() => onUpdate(DEFAULT_STUDIO_SETTINGS)}>
            <RotateCcw size={14} /> RESET DEFAULTS
          </button>
        </div>
      </div>

      <div className="lk-section-pad" style={{ display: 'grid', gap: 28 }}>
        {/* 8 Built-in Brutalist Theme Presets */}
        <section>
          <div className="mono" style={{ fontSize: 11, marginBottom: 14 }}>
            8 CURATED ARCHITECTURAL PRESETS
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 12,
            }}
          >
            {(Object.keys(THEME_PRESETS) as ThemeId[]).map((id) => {
              const t = THEME_PRESETS[id];
              const selected = settings.themeId === id;
              return (
                <button
                  key={id}
                  onClick={() => onUpdate({ ...settings, themeId: id, accentOverride: null })}
                  style={{
                    textAlign: 'left',
                    padding: 16,
                    border: selected ? `2px solid ${t.accent}` : '1px solid var(--border-grid)',
                    background: t.canvas,
                    color: t.inkPrimary,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontWeight: 800, fontSize: 15, textTransform: 'uppercase' }}>{t.name}</span>
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        background: t.accent,
                        border: `1px solid ${t.inkPrimary}`,
                      }}
                    />
                  </div>
                  <div style={{ fontSize: 12, color: t.inkSecondary, lineHeight: 1.35 }}>{t.reference}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Background + Contrast Guard */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 20, background: 'var(--bg-surface)' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              marginBottom: 18,
            }}
          >
            <div className="mono" style={{ fontSize: 12 }}>
              CUSTOM LISTENING ENVIRONMENT
            </div>
            <span className="lk-badge lk-badge-accent">
              <ShieldCheck size={12} /> CONTRAST GUARD: {guard.status} (SCRIM {Math.round(guard.scrimOpacity * 100)}%)
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
            <button className="lk-btn lk-btn-primary" onClick={() => bgInputRef.current?.click()}>
              <Upload size={14} /> UPLOAD BACKGROUND IMAGE
            </button>
            <button
              className={`lk-btn ${settings.useArtworkAsBg ? 'lk-btn-accent' : ''}`}
              onClick={() =>
                onUpdate({
                  ...settings,
                  useArtworkAsBg: !settings.useArtworkAsBg,
                  bgImageDataUrl: null,
                })
              }
            >
              ALBUM ARTWORK AS BACKGROUND: {settings.useArtworkAsBg ? 'ON' : 'OFF'}
            </button>
            {(settings.bgImageDataUrl || settings.useArtworkAsBg) && (
              <button
                className="lk-btn"
                onClick={() => onUpdate({ ...settings, bgImageDataUrl: null, useArtworkAsBg: false })}
              >
                CLEAR BACKGROUND
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 8 }}>
                BACKGROUND OPACITY ({Math.round(settings.bgOpacity * 100)}%)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0}
                max={0.45}
                step={0.01}
                value={settings.bgOpacity}
                onChange={(e) => onUpdate({ ...settings, bgOpacity: parseFloat(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 8 }}>
                SURFACE BLUR ({settings.bgBlur}px)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0}
                max={24}
                step={1}
                value={settings.bgBlur}
                onChange={(e) => onUpdate({ ...settings, bgBlur: parseInt(e.target.value, 10) })}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 8 }}>
                ANALOG FILM GRAIN ({Math.round(settings.grainAmount * 100)}%)
              </label>
              <input
                type="range"
                className="lk-range"
                min={0}
                max={0.25}
                step={0.01}
                value={settings.grainAmount}
                onChange={(e) => onUpdate({ ...settings, grainAmount: parseFloat(e.target.value) })}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 8 }}>
                SIGNAL ACCENT OVERRIDE
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {['#FF4429', '#1D4ED8', '#D97706', '#10B981', '#F43F5E', '#FFFFFF'].map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdate({ ...settings, accentOverride: hex })}
                    style={{
                      width: 24,
                      height: 24,
                      background: hex,
                      border:
                        settings.accentOverride === hex
                          ? '2px solid var(--ink-primary)'
                          : '1px solid var(--border-grid)',
                    }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Personal Archivist Profile */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 20 }}>
          <div className="mono" style={{ fontSize: 12, marginBottom: 14 }}>
            PERSONAL ARCHIVE PROFILE (LOCAL ONLY)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                DISPLAY NAME
              </label>
              <input
                className="lk-input"
                value={settings.userName}
                onChange={(e) => onUpdate({ ...settings, userName: e.target.value })}
              />
            </div>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                HANDLE
              </label>
              <input
                className="lk-input"
                value={settings.userHandle}
                onChange={(e) => onUpdate({ ...settings, userHandle: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                BIOGRAPHY
              </label>
              <input
                className="lk-input"
                value={settings.userBio}
                onChange={(e) => onUpdate({ ...settings, userBio: e.target.value })}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
