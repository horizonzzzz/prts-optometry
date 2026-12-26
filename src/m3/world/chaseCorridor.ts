import type { MimicSpawn } from '../core/mimics';
import type { PrankSpawns } from '../core/pranks';
import { parseRoom } from './level';
import type { WorldRoom } from './ldtkWorld';

const COLS = 120;
const ROWS = 27;
const T = 16;

function buildChaseRows(): readonly string[] {
  const grid: string[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => '.'),
  );
  const set = (c: number, r: number, ch: string) => {
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) grid[r][c] = ch;
  };
  const fill = (c0: number, c1: number, r0: number, r1: number, ch: string) => {
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) set(c, r, ch);
    }
  };

  // 顶部封顶、左右封墙、主地面
  fill(0, COLS - 1, 0, 0, '#');
  fill(0, 0, 0, ROWS - 1, '#');
  fill(COLS - 1, COLS - 1, 0, ROWS - 1, '#');
  fill(1, COLS - 2, 24, 26, '#');

  // 起点
  set(5, 23, 'S');
  set(8, 23, 'A');

  // 第 1 坑：诈尸塌陷地板（3 格无底缺口 cols 24..26）
  fill(24, 26, 24, 26, '.');

  // 中段加速跳跃阶梯 + 第 2 坑：翻脸安全牌在 col 44 抛物线处
  fill(35, 38, 23, 23, '#');
  fill(48, 52, 24, 26, '.'); // 5 格爽快冲刺小断崖（80px）

  // 弹簧高路捷径（可跳过后段地面坑）
  set(56, 23, 'P');
  fill(60, 68, 18, 18, '=');
  set(64, 17, '$');

  // 第 3 坑：第二块塌陷地板（cols 66..68）+ 诱饵金币突刺（col 76）
  fill(66, 68, 24, 26, '.');
  set(76, 22, '$');

  // 终段 6 格冲刺坑（cols 86..91 = 96px）+ 阶梯逃生艇台
  fill(86, 91, 24, 26, '.');
  fill(110, 118, 23, 23, '#');
  fill(112, 118, 22, 22, '#');
  set(115, 21, 'G');

  return grid.map((row) => row.join(''));
}

const CHASE_PRANKS: PrankSpawns = {
  dropFloors: [
    { id: 'chase_dfloor_1', x: 24 * T, y: 24 * T, width: 48, height: 16 },
    { id: 'chase_dfloor_2', x: 66 * T, y: 24 * T, width: 48, height: 16 },
  ],
  killerProps: [],
  popupSpikes: [
    { id: 'chase_pspike_1', x: 75 * T, y: 23 * T, width: 32, height: 16, triggerPadX: 16, triggerPadTop: 32 },
  ],
  flyingSpikes: [
    {
      id: 'chase_fspike_1',
      x: 108 * T,
      y: 22 * T,
      width: 16,
      height: 16,
      dir: 'left',
      speed: 350,
      triggerRect: { x: 96 * T, y: 18 * T, width: 32, height: 96 },
    },
  ],
};

// 追捕中途放置 1 座伪装成真检查点的 THRM-EX，逃命途中心态拉满
const CHASE_MIMICS: readonly MimicSpawn[] = [
  { id: 'chase_mimic_1', kind: 'fake_checkpoint', x: 43 * T, y: 24 * T - 32, minX: 42 * T, maxX: 44 * T },
];

export type ChaseCorridorData = Readonly<{
  room: WorldRoom;
  rows: readonly string[];
}>;

const CHASE_ROWS = buildChaseRows();

export const CHASE_CORRIDOR: ChaseCorridorData = {
  rows: CHASE_ROWS,
  room: {
    id: 'sunlit_bow',
    title: 'CHASE-13 · 凯尔希大追捕逃脱通道',
    shortLabel: '逃脱通道',
    theme: 'command',
    gridX: 14,
    gridY: 0,
    gridW: 2,
    gridH: 1,
    hasWind: false,
    level: parseRoom(CHASE_ROWS),
    movingPlatforms: [],
    exits: [],
    mimics: CHASE_MIMICS,
    pranks: CHASE_PRANKS,
  },
};
