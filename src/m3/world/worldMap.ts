import type { StoryTriggerKey } from '../core/story';
import { parseRoom } from './level';
import type { Rect, RoomLevel } from './level';

export type RoomId =
  | 'med_corridor'
  | 'central_hub'
  | 'greenhouse'
  | 'signal_shaft'
  | 'lower_cargo'
  | 'closure_workshop'
  | 'reactor_conduit'
  | 'command_deck'
  | 'training_room'
  | 'pipeway'
  | 'sunlit_west'
  | 'sunlit_bow'
  | 'prts_core';

export type RoomTheme =
  | 'infirmary'
  | 'interior'
  | 'hangar'
  | 'cargo'
  | 'workshop'
  | 'pipeway'
  | 'command'
  | 'greenhouse'
  | 'training'
  | 'sunlit'
  | 'prts_core';

export type ExitSide = 'left' | 'right' | 'top' | 'bottom';

export type RoomExit = Readonly<{
  id: string;
  side: ExitSide;
  zone: Rect;
  targetRoom: RoomId;
  targetSpawn: Readonly<{ x: number; y: number }>;
  hint?: string;
  requiresDash?: boolean;
  hidden?: boolean;
}>;

export type MovingPlatformDef = Readonly<{
  x: number;
  y: number;
  width: number;
  axis: 'x' | 'y';
  range: number;
  speed: number;
  phase?: number;
}>;
export type MovingPlatform = MovingPlatformDef;

export type WorldRoom = Readonly<{
  id: RoomId;
  title: string;
  shortLabel: string;
  theme: RoomTheme;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  hasWind: boolean;
  secret?: boolean;
  enterStory?: StoryTriggerKey;
  level: RoomLevel;
  movingPlatforms: readonly MovingPlatform[];
  exits: readonly RoomExit[];
}>;

/**
 * 辅助行构造器：确保每个房间均为精确 27 行等宽网格，便于按节拍表放置元素并交由 validateWorld.ts 物理校验。
 */
function buildAsciiRoom(cols: number, mutate: (grid: string[][]) => void): readonly string[] {
  const grid: string[][] = Array.from({ length: 27 }, () => Array.from({ length: cols }, () => '.'));
  mutate(grid);
  return grid.map((row) => row.join(''));
}

function fillRect(grid: string[][], r0: number, r1: number, c0: number, c1: number, ch: string) {
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      grid[r][c] = ch;
    }
  }
}

function put(grid: string[][], r: number, c: number, ch: string) {
  grid[r][c] = ch;
}

function addWallFrame(grid: string[][], opts: { leftDoor?: boolean; rightDoor?: boolean; openBottom?: boolean } = {}) {
  const cols = grid[0].length;
  // 左右侧墙（门洞留 rows 21..23）
  for (let r = 0; r < 24; r += 1) {
    if (!(opts.leftDoor && r >= 21 && r <= 23)) grid[r][0] = '#';
    if (!(opts.rightDoor && r >= 21 && r <= 23)) grid[r][cols - 1] = '#';
  }
  if (!opts.openBottom) {
    fillRect(grid, 24, 26, 0, cols - 1, '#');
  } else {
    fillRect(grid, 24, 25, 0, cols - 1, '#');
  }
}

function addLamps(grid: string[][], cols: readonly number[]) {
  for (const c of cols) grid[2][c] = 'L';
}

function carvePit(grid: string[][], c0: number, c1: number, spiked: boolean) {
  fillRect(grid, 24, 26, c0, c1, '.');
  if (spiked) fillRect(grid, 26, 26, c0, c1, '^');
}

// 1. MED-01 · 医务室逃脱廊 (72×27) — 教学单跳 + 8 格二段跳源石伏笔
const MED_CORRIDOR_ROWS: readonly string[] = buildAsciiRoom(72, (g) => {
  addWallFrame(g, { rightDoor: true });
  addLamps(g, [12, 32, 52]);
  put(g, 23, 3, 'S');
  // 2 格教学尖刺坑
  carvePit(g, 22, 23, true);
  // 2 格低矮医疗箱（单跳练习）
  fillRect(g, 22, 23, 30, 34, '#');
  // 1 块有意义的奖励单向台（4 格高，单跳拾取 LMD）
  fillRect(g, 20, 20, 46, 52, '=');
  put(g, 19, 49, '$');
  // 8 格高台源石 #1（单跳够不到，拿到二段跳后回头收取）
  fillRect(g, 16, 17, 6, 14, '#');
  put(g, 15, 10, 'O');
});

// 2. HUB-02 · 主枢纽气闸 (96×27) — CP-01 + 上行气流竖井通往温室
const CENTRAL_HUB_ROWS: readonly string[] = buildAsciiRoom(96, (g) => {
  addWallFrame(g, { leftDoor: true, rightDoor: true });
  addLamps(g, [14, 38, 62, 82]);
  put(g, 23, 18, 'K');
  put(g, 23, 28, 'H');
  put(g, 23, 72, '$');
  // 顶部出口（cols 46..49）下方单向落脚台（row 6，单跳即可进入顶口；从气流顶二段跳可达，无二段跳止步）
  fillRect(g, 6, 6, 44, 51, '=');
  fillRect(g, 10, 23, 34, 37, 'U');
});

// 3. GRN-03 · 温室种植区 (104×27) — 位于主枢纽正上方，底部安全返回，藤蔓 + 上升气流零软锁
const GREENHOUSE_ROWS: readonly string[] = buildAsciiRoom(104, (g) => {
  addWallFrame(g);
  addLamps(g, [12, 34, 56, 78, 94]);
  // 底部安全返回竖井（cols 48..51 -> central_hub）
  carvePit(g, 48, 51, false);
  // 底层补给
  put(g, 23, 30, '$');
  put(g, 23, 92, '$');
  // 左侧攀爬藤蔓 #1 -> 中层理智液平台
  fillRect(g, 6, 23, 24, 24, 'V');
  fillRect(g, 14, 14, 10, 18, '=');
  put(g, 13, 14, 'H');
  // 右侧花粉上升气流 -> 护盾高台（二段跳稳上）
  fillRect(g, 10, 23, 66, 68, 'U');
  fillRect(g, 12, 12, 74, 82, '=');
  put(g, 11, 78, 'A');
  // 中央高空藤蔓 #2 -> 顶棚源石 #2 主平台
  fillRect(g, 5, 19, 58, 58, 'V');
  fillRect(g, 6, 6, 36, 48, '=');
  put(g, 5, 42, 'O');
});

// 4. SIG-04 · 信号天线井 (104×27) — 隐形砖彩蛋 + 极境二段跳 + 弹簧源石高台 + 8 格二段跳隔墙
const SIGNAL_SHAFT_ROWS: readonly string[] = buildAsciiRoom(104, (g) => {
  addWallFrame(g, { leftDoor: true, rightDoor: true });
  addLamps(g, [14, 36, 58, 86]);
  // 3 格尖刺坑 + 隐形砖 I（短跳通过，满跳撞头）
  carvePit(g, 20, 22, true);
  put(g, 17, 21, 'I');
  // 极境救援点（解锁二段跳）
  put(g, 23, 32, 'E');
  // 底部竖井通往下层货舱（cols 44..47）
  carvePit(g, 44, 47, false);
  // 弹簧 P + 源石 #3 & 护盾高台（弹簧 + 二段跳留足 20% 裕量稳上）
  put(g, 23, 56, 'P');
  fillRect(g, 13, 13, 52, 62, '=');
  put(g, 12, 56, 'O');
  put(g, 12, 60, 'A');
  put(g, 23, 68, '$');
  // 8 格二段跳隔墙（阻挡未救极境的 base 玩家直接进入工坊，二段跳两侧轻松翻越）
  fillRect(g, 16, 24, 76, 78, '#');
});

// 5. CGO-05 · 下层货舱 (96×27) — CP-02 + 输送带 + 吊梁 + 升降梯返回信号井 + 左侧隐藏 PRTS 核心密道
const LOWER_CARGO_ROWS: readonly string[] = buildAsciiRoom(96, (g) => {
  addWallFrame(g, { leftDoor: true });
  addLamps(g, [12, 36, 60, 82]);
  // 顶部出口（cols 44..47）下方落脚台（升降梯紧邻其左侧，即使 base 也能无障碍返回）
  fillRect(g, 6, 6, 42, 50, '=');
  // 源石 #4 高空吊台（从顶台向右二段跳可达）
  fillRect(g, 9, 9, 64, 74, '=');
  put(g, 8, 69, 'O');
  // 底层检查点、输送带、吊梁与补给
  put(g, 23, 14, 'K');
  fillRect(g, 23, 23, 20, 26, '>');
  put(g, 23, 30, '$');
  put(g, 15, 58, 'F');
  fillRect(g, 23, 23, 60, 66, '<');
  put(g, 15, 74, 'F');
  put(g, 23, 80, 'A');
  put(g, 23, 88, '$');
});

// 6. PRTS-00 · 底层核心 (72×27) — 纯氛围隐藏房，零奖励零危险
const PRTS_CORE_ROWS: readonly string[] = buildAsciiRoom(72, (g) => {
  addWallFrame(g, { rightDoor: true });
  addLamps(g, [10, 35, 60]);
  put(g, 22, 14, 'R');
});

// 7. SHP-06 · 可露希尔工坊 (104×27) — 可露希尔冲刺器 + 采购部商店 + 低矮防爆隔墙 11 格冲刺通道
const CLOSURE_WORKSHOP_ROWS: readonly string[] = buildAsciiRoom(104, (g) => {
  addWallFrame(g, { leftDoor: true, rightDoor: true });
  addLamps(g, [14, 38, 56, 86]);
  // 输送带助跑 + 可露希尔 + 补给
  fillRect(g, 23, 23, 12, 18, '>');
  put(g, 23, 32, 'C');
  put(g, 23, 40, 'H');
  // 弹簧跳板 -> 单一 LMD 奖励货架（7 格高，单次弹跳稳上，无多余阶梯堆叠）
  put(g, 23, 48, 'P');
  fillRect(g, 17, 17, 44, 52, '=');
  put(g, 16, 48, '$');
  // 舰舱防爆隔墙（rows 0..19，下方留 4 格净空 rows 20..23）+ 11 格无底冲刺深渊（cols 62..72，176px）
  // 纯二段跳在 4 格净空下最大水平距离仅 ~142.5px（绝不可过且无尖刺可借护盾弹跳逃课）；获得冲刺后单跳+冲刺即可轻松穿过
  fillRect(g, 0, 19, 60, 74, '#');
  carvePit(g, 62, 72, false);
});

// 8. STM-11 · 蒸汽管廊 (104×27) — 冲刺后首区：输送带 + 升降梯 + 蒸汽气流 + 源石 #5 + 下行通管路井
const PIPEWAY_ROWS: readonly string[] = buildAsciiRoom(104, (g) => {
  addWallFrame(g, { leftDoor: true, rightDoor: true });
  addLamps(g, [12, 34, 60, 88]);
  put(g, 23, 10, 'H');
  fillRect(g, 23, 23, 16, 23, '<');
  // 底部竖井通往反应堆管路井（cols 39..42）
  carvePit(g, 39, 42, false);
  fillRect(g, 23, 23, 48, 55, '>');
  put(g, 23, 60, '$');
  // 蒸汽深井（cols 65..84，开放深井无尖刺弹跳逃课）由左升降梯 + 中央蒸汽气流共同跨越，并向上延伸至源石 #5 高台
  carvePit(g, 65, 84, false);
  fillRect(g, 10, 25, 74, 77, 'U');
  fillRect(g, 9, 9, 54, 62, '=');
  put(g, 8, 58, 'O');
});

// 9. PIPE-10 · 反应堆管路井 (100×27) — CP-03 + 气流返程竖井 + 吊梁 + 升降梯源石 #6
const REACTOR_CONDUIT_ROWS: readonly string[] = buildAsciiRoom(100, (g) => {
  addWallFrame(g);
  addLamps(g, [12, 36, 64, 88]);
  // 顶部出口（cols 39..42 -> pipeway）下方落脚台 + 紧邻上升气流竖井（直达返回）
  fillRect(g, 6, 6, 37, 45, '=');
  fillRect(g, 6, 23, 47, 50, 'U');
  // 西侧检查点 + 输送带 + 吊梁
  put(g, 23, 10, 'K');
  fillRect(g, 23, 23, 18, 24, '>');
  put(g, 14, 28, 'F');
  put(g, 23, 32, '$');
  // 东侧反向输送带 + 吊梁 + 升降梯直上源石 #6 高台
  fillRect(g, 23, 23, 56, 62, '<');
  put(g, 14, 64, 'F');
  put(g, 23, 90, '$');
  fillRect(g, 10, 10, 82, 90, '=');
  put(g, 9, 86, 'O');
});

// 10. CMD-08 · 舰桥指挥甲板 (104×27) — 真实可破坏桥 B（下方尖刺坑）+ 隐形砖 + 弹簧与移动吊台上行训练室
const COMMAND_DECK_ROWS: readonly string[] = buildAsciiRoom(104, (g) => {
  addWallFrame(g, { leftDoor: true });
  addLamps(g, [14, 40, 68, 92]);
  put(g, 23, 14, 'H');
  // 真实可破坏桥 B（cols 28..33 悬空于尖刺坑正上方，踩碎真掉刺！）
  carvePit(g, 27, 34, true);
  fillRect(g, 24, 24, 28, 33, 'B');
  put(g, 22, 31, '$');
  // 3 格尖刺坑 + 隐形砖 I 彩蛋
  carvePit(g, 46, 48, true);
  put(g, 17, 47, 'I');
  // 弹簧 P -> 水平移动平台（row 14）-> 顶部出口落脚台（row 6，cols 70..78 -> training_room）
  put(g, 23, 62, 'P');
  put(g, 23, 90, '$');
  fillRect(g, 6, 6, 70, 78, '=');
});

// 11. TRN-09 · 至高之术训练室 (104×27) — 真实 B 桥 + 14 格无底冲刺考验 + 棘刺阳台（至高之术 + 源石 #7）
const TRAINING_ROOM_ROWS: readonly string[] = buildAsciiRoom(104, (g) => {
  addWallFrame(g, { rightDoor: true });
  addLamps(g, [14, 38, 64, 90]);
  // 底部入口/返回竖井（cols 6..9 -> command_deck）
  carvePit(g, 6, 9, false);
  put(g, 23, 18, '$');
  put(g, 23, 28, 'P');
  // 真实可破坏桥 B（cols 33..38 悬空于尖刺坑正上方）
  carvePit(g, 32, 39, true);
  fillRect(g, 24, 24, 33, 38, 'B');
  put(g, 23, 46, 'P');
  // 14 格无底冲刺训练断崖（cols 54..67，224px：常规二段跳+冲刺或单跳+冲刺双向稳过，无尖刺弹跳逃课）
  carvePit(g, 54, 67, false);
  put(g, 23, 94, '$');
  // 棘刺高台阳台（由垂直升降梯直达，无多余过渡平台）
  fillRect(g, 12, 13, 78, 96, '#');
  put(g, 11, 83, 'T');
  put(g, 11, 88, 'A');
  put(g, 11, 92, 'O');
});

// 12. UPPERDECK-08 · 露天阳光甲板 (112×27) — 逆风 + CP-04 + 假博士 D + 隐形砖 + 源石 #8 + 14 格逆风冲刺深渊
const SUNLIT_WEST_ROWS: readonly string[] = buildAsciiRoom(112, (g) => {
  addWallFrame(g, { leftDoor: true, rightDoor: true, openBottom: true });
  addLamps(g, [12, 36, 62, 88, 104]);
  put(g, 23, 10, 'K');
  put(g, 23, 18, 'H');
  put(g, 23, 26, 'D');
  put(g, 14, 30, 'F');
  // 垂直升降梯直达源石 #8 高台
  fillRect(g, 9, 9, 41, 49, '=');
  put(g, 8, 45, 'O');
  // 3 格高空缺口 + 隐形砖 I 彩蛋
  carvePit(g, 50, 52, false);
  put(g, 17, 51, 'I');
  put(g, 23, 58, '$');
  put(g, 14, 62, 'F');
  put(g, 23, 66, 'P');
  // 14 格逆风冲刺高空深渊（cols 74..87，224px：即使顶逆风二段跳+冲刺仍有 20%+ 裕量）
  carvePit(g, 74, 87, false);
  put(g, 14, 98, 'F');
});

// 13. BOW-12 · 舰首晴空吊臂 (112×27) — 逆风终章：缆网藤蔓 + 真实悬空 B 桥 + 移动吊臂 + 14 格冲刺终跃救博士 G
const SUNLIT_BOW_ROWS: readonly string[] = buildAsciiRoom(112, (g) => {
  addWallFrame(g, { leftDoor: true, openBottom: true });
  addLamps(g, [12, 34, 58, 82, 102]);
  put(g, 23, 14, 'H');
  put(g, 14, 20, 'F');
  // 高空缆网藤蔓渡海（cols 26..47 开放深渊，双排缆网藤蔓直悬而下，零多余死平台）
  carvePit(g, 26, 47, false);
  fillRect(g, 5, 21, 31, 31, 'V');
  fillRect(g, 5, 21, 42, 42, 'V');
  // 真实悬空可破坏桥 B（cols 56..62 直接架在无底深渊上，上方配有水平移动吊臂可选高路）
  carvePit(g, 56, 62, false);
  fillRect(g, 24, 24, 56, 62, 'B');
  put(g, 14, 66, 'F');
  // 最终 14 格逆风冲刺深渊（cols 74..87，224px）-> 营救真博士 G！
  carvePit(g, 74, 87, false);
  put(g, 23, 103, 'G');
});

export const WORLD_ROOMS: Readonly<Record<RoomId, WorldRoom>> = {
  med_corridor: {
    id: 'med_corridor',
    title: 'MED-01 · 医务室逃脱廊',
    shortLabel: '医务室',
    theme: 'infirmary',
    gridX: 0, gridY: 1, gridW: 2, gridH: 1,
    hasWind: false,
    level: parseRoom(MED_CORRIDOR_ROWS),
    movingPlatforms: [],
    exits: [
      { id: 'east', side: 'right', zone: { x: 1136, y: 336, width: 16, height: 48 }, targetRoom: 'central_hub', targetSpawn: { x: 64, y: 358 }, hint: '主枢纽气闸' },
    ],
  },
  central_hub: {
    id: 'central_hub',
    title: 'HUB-02 · 主枢纽气闸',
    shortLabel: '主枢纽',
    theme: 'interior',
    gridX: 2, gridY: 1, gridW: 2, gridH: 1,
    hasWind: false,
    level: parseRoom(CENTRAL_HUB_ROWS),
    movingPlatforms: [],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'med_corridor', targetSpawn: { x: 1056, y: 358 }, hint: '医务室逃脱廊' },
      { id: 'north', side: 'top', zone: { x: 736, y: 0, width: 64, height: 20 }, targetRoom: 'greenhouse', targetSpawn: { x: 704, y: 358 }, hint: '温室种植区' },
      { id: 'east', side: 'right', zone: { x: 1520, y: 336, width: 16, height: 48 }, targetRoom: 'signal_shaft', targetSpawn: { x: 64, y: 358 }, hint: '信号天线井' },
    ],
  },
  greenhouse: {
    id: 'greenhouse',
    title: 'GRN-03 · 温室种植区',
    shortLabel: '温室',
    theme: 'greenhouse',
    gridX: 2, gridY: 0, gridW: 2, gridH: 1,
    hasWind: false,
    enterStory: 'greenhouse_enter',
    level: parseRoom(GREENHOUSE_ROWS),
    movingPlatforms: [],
    exits: [
      { id: 'south', side: 'bottom', zone: { x: 768, y: 410, width: 64, height: 22 }, targetRoom: 'central_hub', targetSpawn: { x: 752, y: 70 }, hint: '返回主枢纽' },
    ],
  },
  signal_shaft: {
    id: 'signal_shaft',
    title: 'SIG-04 · 信号天线井',
    shortLabel: '信号井',
    theme: 'hangar',
    gridX: 4, gridY: 1, gridW: 2, gridH: 1,
    hasWind: false,
    level: parseRoom(SIGNAL_SHAFT_ROWS),
    movingPlatforms: [],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'central_hub', targetSpawn: { x: 1440, y: 358 }, hint: '主枢纽气闸' },
      { id: 'south', side: 'bottom', zone: { x: 704, y: 410, width: 64, height: 22 }, targetRoom: 'lower_cargo', targetSpawn: { x: 720, y: 70 }, hint: '下层货舱' },
      { id: 'east', side: 'right', zone: { x: 1648, y: 336, width: 16, height: 48 }, targetRoom: 'closure_workshop', targetSpawn: { x: 64, y: 358 }, hint: '可露希尔工坊' },
    ],
  },
  lower_cargo: {
    id: 'lower_cargo',
    title: 'CGO-05 · 下层货舱',
    shortLabel: '下层货舱',
    theme: 'cargo',
    gridX: 4, gridY: 2, gridW: 2, gridH: 1,
    hasWind: false,
    level: parseRoom(LOWER_CARGO_ROWS),
    movingPlatforms: [
      { x: 560, y: 224, width: 64, axis: 'y', range: 112, speed: 1.25, phase: 0 },
    ],
    exits: [
      { id: 'north', side: 'top', zone: { x: 704, y: 0, width: 64, height: 20 }, targetRoom: 'signal_shaft', targetSpawn: { x: 640, y: 358 }, hint: '返回信号天线井' },
      { id: 'west_secret', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'prts_core', targetSpawn: { x: 1056, y: 358 }, hint: '隐藏的 PRTS 核心', hidden: true },
    ],
  },
  prts_core: {
    id: 'prts_core',
    title: 'PRTS-00 · 底层核心',
    shortLabel: 'PRTS 核心',
    theme: 'prts_core',
    gridX: 2, gridY: 2, gridW: 2, gridH: 1,
    secret: true,
    enterStory: 'prts_core_enter',
    hasWind: false,
    level: parseRoom(PRTS_CORE_ROWS),
    movingPlatforms: [],
    exits: [
      { id: 'east', side: 'right', zone: { x: 1136, y: 336, width: 16, height: 48 }, targetRoom: 'lower_cargo', targetSpawn: { x: 48, y: 358 }, hint: '下层货舱密道' },
    ],
  },
  closure_workshop: {
    id: 'closure_workshop',
    title: 'SHP-06 · 可露希尔工坊',
    shortLabel: '工坊',
    theme: 'workshop',
    gridX: 6, gridY: 1, gridW: 2, gridH: 1,
    hasWind: false,
    level: parseRoom(CLOSURE_WORKSHOP_ROWS),
    movingPlatforms: [],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'signal_shaft', targetSpawn: { x: 1568, y: 358 }, hint: '信号天线井' },
      { id: 'east', side: 'right', zone: { x: 1648, y: 336, width: 16, height: 48 }, targetRoom: 'pipeway', targetSpawn: { x: 64, y: 358 }, hint: '蒸汽管廊（需冲刺）', requiresDash: true },
    ],
  },
  pipeway: {
    id: 'pipeway',
    title: 'STM-11 · 蒸汽管廊',
    shortLabel: '蒸汽管廊',
    theme: 'pipeway',
    gridX: 8, gridY: 1, gridW: 2, gridH: 1,
    hasWind: false,
    level: parseRoom(PIPEWAY_ROWS),
    movingPlatforms: [
      { x: 1056, y: 240, width: 64, axis: 'y', range: 96, speed: 1.35, phase: 0 },
    ],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'closure_workshop', targetSpawn: { x: 1568, y: 358 }, hint: '可露希尔工坊' },
      { id: 'south', side: 'bottom', zone: { x: 624, y: 410, width: 64, height: 22 }, targetRoom: 'reactor_conduit', targetSpawn: { x: 640, y: 70 }, hint: '反应堆管路井' },
      { id: 'east', side: 'right', zone: { x: 1648, y: 336, width: 16, height: 48 }, targetRoom: 'command_deck', targetSpawn: { x: 64, y: 358 }, hint: '舰桥指挥甲板' },
    ],
  },
  reactor_conduit: {
    id: 'reactor_conduit',
    title: 'PIPE-10 · 反应堆管路井',
    shortLabel: '管路井',
    theme: 'pipeway',
    gridX: 8, gridY: 2, gridW: 2, gridH: 1,
    hasWind: false,
    enterStory: 'pipeway_enter',
    level: parseRoom(REACTOR_CONDUIT_ROWS),
    movingPlatforms: [
      { x: 1184, y: 240, width: 64, axis: 'y', range: 96, speed: 1.4, phase: 0 },
    ],
    exits: [
      { id: 'north', side: 'top', zone: { x: 624, y: 0, width: 64, height: 20 }, targetRoom: 'pipeway', targetSpawn: { x: 544, y: 358 }, hint: '返回蒸汽管廊' },
    ],
  },
  command_deck: {
    id: 'command_deck',
    title: 'CMD-08 · 舰桥指挥甲板',
    shortLabel: '指挥甲板',
    theme: 'command',
    gridX: 10, gridY: 1, gridW: 2, gridH: 1,
    hasWind: false,
    enterStory: 'command_enter',
    level: parseRoom(COMMAND_DECK_ROWS),
    movingPlatforms: [
      { x: 1120, y: 224, width: 64, axis: 'x', range: 96, speed: 1.35, phase: 0 },
    ],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'pipeway', targetSpawn: { x: 1568, y: 358 }, hint: '蒸汽管廊' },
      { id: 'north', side: 'top', zone: { x: 1152, y: 0, width: 64, height: 20 }, targetRoom: 'training_room', targetSpawn: { x: 176, y: 358 }, hint: '至高之术训练室' },
    ],
  },
  training_room: {
    id: 'training_room',
    title: 'TRN-09 · 至高之术训练室',
    shortLabel: '训练室',
    theme: 'training',
    gridX: 10, gridY: 0, gridW: 2, gridH: 1,
    hasWind: false,
    enterStory: 'training_enter',
    level: parseRoom(TRAINING_ROOM_ROWS),
    movingPlatforms: [
      { x: 1152, y: 272, width: 64, axis: 'y', range: 80, speed: 1.4, phase: 0 },
    ],
    exits: [
      { id: 'south', side: 'bottom', zone: { x: 96, y: 410, width: 64, height: 22 }, targetRoom: 'command_deck', targetSpawn: { x: 1168, y: 70 }, hint: '舰桥指挥甲板' },
      { id: 'east', side: 'right', zone: { x: 1648, y: 336, width: 16, height: 48 }, targetRoom: 'sunlit_west', targetSpawn: { x: 64, y: 358 }, hint: '露天阳光甲板' },
    ],
  },
  sunlit_west: {
    id: 'sunlit_west',
    title: 'UPPERDECK-08 · 露天阳光甲板',
    shortLabel: '阳光甲板',
    theme: 'sunlit',
    gridX: 12, gridY: 0, gridW: 2, gridH: 1,
    hasWind: true,
    enterStory: 'sunlit_deck',
    level: parseRoom(SUNLIT_WEST_ROWS),
    movingPlatforms: [
      { x: 560, y: 240, width: 64, axis: 'y', range: 80, speed: 1.35, phase: 0 },
    ],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'training_room', targetSpawn: { x: 1568, y: 358 }, hint: '至高之术训练室' },
      { id: 'east', side: 'right', zone: { x: 1776, y: 336, width: 16, height: 48 }, targetRoom: 'sunlit_bow', targetSpawn: { x: 64, y: 358 }, hint: '舰首晴空吊臂' },
    ],
  },
  sunlit_bow: {
    id: 'sunlit_bow',
    title: 'BOW-12 · 舰首晴空吊臂',
    shortLabel: '舰首吊臂',
    theme: 'sunlit',
    gridX: 14, gridY: 0, gridW: 2, gridH: 1,
    hasWind: true,
    level: parseRoom(SUNLIT_BOW_ROWS),
    movingPlatforms: [
      { x: 928, y: 256, width: 64, axis: 'x', range: 64, speed: 1.25, phase: 0 },
    ],
    exits: [
      { id: 'west', side: 'left', zone: { x: 0, y: 336, width: 16, height: 48 }, targetRoom: 'sunlit_west', targetSpawn: { x: 1696, y: 358 }, hint: '露天阳光甲板' },
    ],
  },
};

export const WORLD_ROOM_ROW_MAP: Readonly<Record<RoomId, readonly string[]>> = {
  med_corridor: MED_CORRIDOR_ROWS,
  central_hub: CENTRAL_HUB_ROWS,
  greenhouse: GREENHOUSE_ROWS,
  signal_shaft: SIGNAL_SHAFT_ROWS,
  lower_cargo: LOWER_CARGO_ROWS,
  closure_workshop: CLOSURE_WORKSHOP_ROWS,
  reactor_conduit: REACTOR_CONDUIT_ROWS,
  command_deck: COMMAND_DECK_ROWS,
  training_room: TRAINING_ROOM_ROWS,
  pipeway: PIPEWAY_ROWS,
  sunlit_west: SUNLIT_WEST_ROWS,
  sunlit_bow: SUNLIT_BOW_ROWS,
  prts_core: PRTS_CORE_ROWS,
};

export const WORLD_ROOM_LIST: readonly WorldRoom[] = Object.values(WORLD_ROOMS);

export const INITIAL_ROOM_ID: RoomId = 'med_corridor';

export const NORMAL_ROOM_COUNT = 12;
export const TOTAL_ORIGINITE_COUNT = 8;

export function getRoom(id: RoomId): WorldRoom {
  return WORLD_ROOMS[id];
}
