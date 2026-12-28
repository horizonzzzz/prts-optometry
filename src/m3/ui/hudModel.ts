import { RULES } from '../core/rules';

export const ABILITY_DURATION_MS = 4400;
export const BOSS_PHASES = ['', 'PHASE 01 · 防卫', 'PHASE 02 · 重构', 'OVERWRITE · 乱序'];
export const TOOL_SIZE = 34;
export const TOOL_GAP = 4;
export const MAP_SIZE = { width: 144, height: 54 };

export function hudLayout(width: number, height: number, left: number, right: number, top: number) {
  const sx = width / RULES.width;
  const sy = height / RULES.height;
  const x = Math.max(8, Math.ceil(left / sx));
  const y = Math.max(8, Math.ceil(top / sy));
  const edge = RULES.width - Math.max(8, Math.ceil(right / sx));
  const start = x + 5 * TOOL_SIZE + 4 * TOOL_GAP + 6;
  const end = edge - 218 - 6;
  const battleWidth = Math.min(252, end - start);
  const battleX = Math.max(start, Math.min(258, end - battleWidth));
  const storyX = Math.min(238, end - 292);
  return { x, y, right: edge, mapY: y + TOOL_SIZE + 6, sx, sy, battleX, battleWidth, storyX };
}
export function dashCooldownProgress(hasDash: boolean, cooldownFrames: number, totalFrames: number) {
  if (!hasDash || totalFrames <= 0) return 1;
  return Math.round(Math.max(0, Math.min(1, 1 - cooldownFrames / totalFrames)) * 24) / 24;
}

