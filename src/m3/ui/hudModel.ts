import type { M3SceneSnapshot } from '../createM3Scene';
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
  const start = x + 6 * TOOL_SIZE + 5 * TOOL_GAP + 6;
  const end = edge - 218 - 6;
  const battleWidth = Math.min(252, end - start);
  const battleX = Math.max(start, Math.min(258, end - battleWidth));
  const storyX = Math.min(238, end - 292);
  return { x, y, right: edge, mapY: y + TOOL_SIZE + 6, sx, sy, battleX, battleWidth, storyX };
}

export function hudLabels({ run, dashReady, windActive }: M3SceneSnapshot) {
  return [
    run.hasDoubleJump && '二段跳',
    run.hasDash && (dashReady ? '冲刺就绪' : '冲刺充能'),
    run.metThorns && '至高之术',
    windActive && '逆风',
    run.hasWindBoots && '磁力靴',
    run.hasClawAmp && '晶爪+伤',
    run.hasClawReach && '延伸刃',
    run.hasClawHaste && '高频攻速',
  ].filter((label): label is string => Boolean(label));
}
