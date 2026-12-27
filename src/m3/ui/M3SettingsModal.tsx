import { useEffect, useRef } from 'react';
import type { M3Settings, TouchControlsMode } from '../core/settings';

type Props = Readonly<{
  settings: M3Settings;
  onChange: (next: M3Settings) => void;
  onClose: () => void;
}>;

const TOUCH_OPTIONS: readonly Readonly<{ value: TouchControlsMode; label: string }>[] = [
  { value: 'auto', label: '自动' },
  { value: 'always', label: '始终显示' },
  { value: 'hidden', label: '隐藏' },
];

export function M3SettingsModal({ settings, onChange, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  const bgmPct = Math.round(settings.bgmVolume * 100);
  const sfxPct = Math.round(settings.sfxVolume * 100);

  return (
    <div
      className="m3-overlay m3-settings-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="m3-settings-title"
      onKeyDown={(event) => {
        if (event.code === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="m3-overlay__panel m3-settings-panel">
        <div className="m3-settings-head">
          <div>
            <span className="m3-eyebrow">PRTS // SYSTEM CONFIG</span>
            <h2 id="m3-settings-title">设置</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="m3-action m3-settings-close"
            onClick={onClose}
          >
            关闭
          </button>
        </div>

        <div className="m3-settings-list">
          <label className="m3-setting-row">
            <span className="m3-setting-label">
              背景音乐音量 <strong>{bgmPct}%</strong>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={bgmPct}
              aria-label="背景音乐音量"
              onChange={(event) => onChange({ ...settings, bgmVolume: Number(event.target.value) / 100 })}
            />
          </label>

          <label className="m3-setting-row">
            <span className="m3-setting-label">
              音效音量 <strong>{sfxPct}%</strong>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={sfxPct}
              aria-label="音效音量"
              onChange={(event) => onChange({ ...settings, sfxVolume: Number(event.target.value) / 100 })}
            />
          </label>

          <div className="m3-setting-row m3-setting-row--inline">
            <span className="m3-setting-label">静音</span>
            <button
              type="button"
              className={`m3-setting-toggle ${settings.muted ? 'm3-setting-toggle--on' : ''}`}
              aria-pressed={settings.muted}
              onClick={() => onChange({ ...settings, muted: !settings.muted })}
            >
              {settings.muted ? '已静音' : '开启声音'}
            </button>
          </div>

          <div className="m3-setting-row m3-setting-row--inline">
            <span className="m3-setting-label">触控按键</span>
            <div className="m3-setting-seg" role="group" aria-label="触控按键显示模式">
              {TOUCH_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`m3-setting-seg__btn ${settings.touchControls === opt.value ? 'm3-setting-seg__btn--on' : ''}`}
                  aria-pressed={settings.touchControls === opt.value}
                  onClick={() => onChange({ ...settings, touchControls: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
