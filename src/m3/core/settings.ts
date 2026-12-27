export type TouchControlsMode = 'auto' | 'always' | 'hidden';

export type M3Settings = Readonly<{
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  touchControls: TouchControlsMode;
}>;

export const M3_SETTINGS_STORAGE_KEY = 'prts-m3-settings-v1';

export function createDefaultM3Settings(): M3Settings {
  return {
    bgmVolume: 0.85,
    sfxVolume: 0.9,
    muted: false,
    touchControls: 'auto',
  };
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

export function normalizeM3Settings(input: Partial<M3Settings> | null | undefined): M3Settings {
  const defaults = createDefaultM3Settings();
  if (!input || typeof input !== 'object') return defaults;
  const touchControls: TouchControlsMode = input.touchControls === 'always' || input.touchControls === 'hidden'
    ? input.touchControls
    : 'auto';
  return {
    bgmVolume: typeof input.bgmVolume === 'number' ? clampVolume(input.bgmVolume) : defaults.bgmVolume,
    sfxVolume: typeof input.sfxVolume === 'number' ? clampVolume(input.sfxVolume) : defaults.sfxVolume,
    muted: Boolean(input.muted),
    touchControls,
  };
}

export function loadM3Settings(): M3Settings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createDefaultM3Settings();
    const raw = window.localStorage.getItem(M3_SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultM3Settings();
    return normalizeM3Settings(JSON.parse(raw) as Partial<M3Settings>);
  } catch {
    return createDefaultM3Settings();
  }
}

export function saveM3Settings(settings: M3Settings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(M3_SETTINGS_STORAGE_KEY, JSON.stringify(normalizeM3Settings(settings)));
  } catch {
    // 隐私模式或存储受限时静默忽略
  }
}
