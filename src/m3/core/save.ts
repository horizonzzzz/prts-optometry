import type { RoomId } from '../world/worldMap';
import type { Run } from './progress';

export type M3SaveData = Readonly<{
  version: 1;
  run: Run;
  activatedCheckpoints: readonly string[];
  unlockedCheckpointRooms: readonly RoomId[];
  collectedSanity: readonly string[];
  collectedShield: readonly string[];
  savedAt: number;
}>;

export const M3_SAVE_STORAGE_KEY = 'prts-m3-save-v1';

export function hasCheckpointSave(save: M3SaveData | null | undefined): save is M3SaveData {
  if (!save || save.version !== 1 || !save.run) return false;
  return Boolean(save.run.checkpointRoomId && save.run.checkpointPos);
}

export function loadM3Save(): M3SaveData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(M3_SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as M3SaveData;
    return hasCheckpointSave(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveM3Save(data: M3SaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!hasCheckpointSave(data)) return;
    window.localStorage.setItem(M3_SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 隐私模式或存储受限时静默忽略
  }
}

export function clearM3Save(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(M3_SAVE_STORAGE_KEY);
  } catch {
    // 隐私模式或存储受限时静默忽略
  }
}
