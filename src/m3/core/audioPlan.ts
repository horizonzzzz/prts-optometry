import type { RoomTheme } from '../world/worldMap';

export type M3BgmTrackId =
  | 'rhodes'
  | 'greenhouse'
  | 'facility'
  | 'shop'
  | 'command'
  | 'sunlit'
  | 'boss_luanxu'
  | 'silence';

export const M3_CROSSFADE_MS = 850;
export const M3_SILENCE_FADE_MS = 950;
export const M3_DUCK_FACTOR = 0.35;

const THEME_TO_TRACK: Readonly<Record<RoomTheme, M3BgmTrackId>> = {
  infirmary: 'rhodes',
  interior: 'rhodes',
  hangar: 'rhodes',
  greenhouse: 'greenhouse',
  cargo: 'facility',
  pipeway: 'facility',
  workshop: 'shop',
  command: 'command',
  training: 'command',
  sunlit: 'sunlit',
  prts_core: 'silence',
};

const TRACK_BASE_VOLUME: Readonly<Record<M3BgmTrackId, number>> = {
  rhodes: 0.36,
  greenhouse: 0.38,
  facility: 0.34,
  shop: 0.34,
  command: 0.34,
  sunlit: 0.32,
  boss_luanxu: 0.42,
  silence: 0,
};

/** 将房间视觉主题映射到对应的罗德岛原版 BGM 分区。同分区切房不断音，跨分区自动交叉淡入淡出。 */
export function getRoomBgmTrack(theme: RoomTheme): M3BgmTrackId {
  return THEME_TO_TRACK[theme];
}

export function getTrackBaseVolume(track: M3BgmTrackId): number {
  return TRACK_BASE_VOLUME[track];
}

/**
 * 等响度（equal-power）交叉淡入淡出曲线：避免线性淡变在中段产生 -3dB 音量塌陷。
 */
export function computeCrossfadeGains(progress: number): Readonly<{ outGain: number; inGain: number }> {
  const t = Math.max(0, Math.min(1, progress));
  const angle = t * (Math.PI / 2);
  return {
    outGain: Math.cos(angle),
    inGain: Math.sin(angle),
  };
}
