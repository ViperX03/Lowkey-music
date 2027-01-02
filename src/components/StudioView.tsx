import React, { useRef, useState } from 'react';
import { Upload, ShieldCheck, Download, RotateCcw, KeyRound, Volume2 } from 'lucide-react';
import type { CustomStudioSettings, ThemeId } from '../types/music';
import { computeContrastGuardScrim, DEFAULT_STUDIO_SETTINGS, THEME_PRESETS } from '../data/themes';
import { triggerTactileClick } from '../engine/tactile';

interface StudioViewProps {
  settings: CustomStudioSettings;
  onUpdate: (next: CustomStudioSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
}

export const StudioView: React.FC<StudioViewProps> = ({
  settings,
  onUpdate,
  onExportBackup,
  onImportBackup,
}) => {
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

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

  const handleBackupImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    const ok = onImportBackup(txt);
    setSyncNotice(
      ok
        ? 'BACKUP RESTORED — PLAYLISTS, JOURNAL, RADIO SAVES, THEME & LOGS SYNCED.'
        : 'INVALID BACKUP FILE — SELECT A LOWKEY-ARCHIVE-BACKUP.JSON FILE.'
    );
    e.target.value = '';
  };

  return (
    <div>
      <input ref={bgInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBgUpload} />
      <input ref={backupInputRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleBackupImport} />

      <div className="lk-view-header">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-signal)', marginBottom: 8 }}>
            08 // DESIGN SYSTEM, HARDWARE FEEL & CROSS-DEVICE BACKUP
          </div>
          <h1 className="lk-display-title">STUDIO</h1>
        </div>

        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          <button className="lk-btn lk-btn-primary" onClick={onExportBackup}>
            <Download size={13} /> EXPORT SYNC JSON
          </button>
          <button className="lk-btn" onClick={() => backupInputRef.current?.click()}>
            <Upload size={13} /> RESTORE SYNC JSON
          </button>
          <button className="lk-btn" onClick={() => onUpdate(DEFAULT_STUDIO_SETTINGS)}>
            <RotateCcw size={13} /> RESET
          </button>
        </div>
      </div>

      {syncNotice && (
        <div
          className="mono"
          style={{
            padding: '10px 28px',
            fontSize: 11,
            color: 'var(--accent-signal)',
            borderBottom: '1px solid var(--border-grid)',
            background: 'var(--bg-surface)',
          }}
        >
          {syncNotice}
        </div>
      )}

      <div className="lk-section-pad" style={{ display: 'grid', gap: 24 }}>
        {/* 8 Built-in Brutalist Theme Presets */}
        <section>
          <div className="mono" style={{ fontSize: 11, marginBottom: 12 }}>8 CURATED ARCHITECTURAL PRESETS</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            {(Object.keys(THEME_PRESETS) as ThemeId[]).map((id) => {
              const t = THEME_PRESETS[id];
              const selected = settings.themeId === id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    triggerTactileClick();
                    onUpdate({ ...settings, themeId: id, accentOverride: null });
                  }}
                  style={{
                    textAlign: 'left',
                    padding: 14,
                    border: selected ? `2px solid ${t.accent}` : '1px solid var(--border-grid)',
                    background: t.canvas,
                    color: t.inkPrimary,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontWeight: 800, fontSize: 14, textTransform: 'uppercase' }}>{t.name}</span>
                    <span style={{ width: 14, height: 14, background: t.accent, border: `1px solid ${t.inkPrimary}` }} />
                  </div>
                  <div style={{ fontSize: 11.5, color: t.inkSecondary, lineHeight: 1.35 }}>{t.reference}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Background + Contrast Guard */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 18, background: 'var(--bg-surface)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div className="mono" style={{ fontSize: 11.5 }}>CUSTOM LISTENING ENVIRONMENT</div>
            <span className="lk-badge lk-badge-accent">
              <ShieldCheck size={12} /> CONTRAST GUARD: {guard.status} (SCRIM {Math.round(guard.scrimOpacity * 100)}%)
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            <button className="lk-btn lk-btn-primary" onClick={() => bgInputRef.current?.click()}>
              <Upload size={13} /> UPLOAD BACKGROUND
            </button>
            <button
              className={`lk-btn ${settings.useArtworkAsBg ? 'lk-btn-accent' : ''}`}
              onClick={() => onUpdate({ ...settings, useArtworkAsBg: !settings.useArtworkAsBg, bgImageDataUrl: null })}
            >
              ALBUM ARTWORK BG: {settings.useArtworkAsBg ? 'ON' : 'OFF'}
            </button>
            <button
              className={`lk-btn ${settings.tactileClicks ? 'lk-btn-primary' : ''}`}
              onClick={() => onUpdate({ ...settings, tactileClicks: !settings.tactileClicks })}
            >
              <Volume2 size={13} /> TACTILE HARDWARE CLICKS & HAPTICS: {settings.tactileClicks ? 'ON' : 'OFF'}
            </button>
            {(settings.bgImageDataUrl || settings.useArtworkAsBg) && (
              <button
                className="lk-btn"
                onClick={() => onUpdate({ ...settings, bgImageDataUrl: null, useArtworkAsBg: false })}
              >
                CLEAR BG
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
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
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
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
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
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
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 6 }}>
                SIGNAL ACCENT OVERRIDE
              </label>
              <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                {['#FF4429', '#1D4ED8', '#D97706', '#10B981', '#F43F5E', '#FFFFFF'].map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdate({ ...settings, accentOverride: hex })}
                    style={{
                      width: 24,
                      height: 24,
                      background: hex,
                      border: settings.accentOverride === hex ? '2px solid var(--ink-primary)' : '1px solid var(--border-grid)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Optional Audius API Key + Personal Archivist Profile */}
        <section style={{ border: '1px solid var(--border-grid)', padding: 18 }}>
          <div className="mono" style={{ fontSize: 11.5, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
            <KeyRound size={13} /> PERSONAL ARCHIVE PROFILE & OPTIONAL STREAMING KEY
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 5 }}>DISPLAY NAME</label>
              <input
                className="lk-input"
                value={settings.userName}
                onChange={(e) => onUpdate({ ...settings, userName: e.target.value })}
              />
            </div>
            <div>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 5 }}>HANDLE</label>
              <input
                className="lk-input"
                value={settings.userHandle}
                onChange={(e) => onUpdate({ ...settings, userHandle: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 5 }}>
                AUDIUS API KEY (OPTIONAL — FREE AT AUDIUS.CO/SETTINGS FOR HIGHER RATE LIMITS)
              </label>
              <input
                className="lk-input"
                type="password"
                placeholder="Leave blank for anonymous free tier..."
                value={settings.audiusApiKey}
                onChange={(e) => onUpdate({ ...settings, audiusApiKey: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="mono lk-muted" style={{ fontSize: 10, display: 'block', marginBottom: 5 }}>BIOGRAPHY</label>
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
