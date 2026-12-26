import { RULES } from '../core/rules';

export type Rect = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Level = Readonly<{
  solids: readonly Rect[];
  platforms: readonly Rect[];
  hazards: readonly Rect[];
  spawn: Readonly<{ x: number; y: number }>;
  goal: Rect;
  width: number;
  height: number;
  lamps: readonly Rect[];
  decoys: readonly Rect[];
  elysium?: Rect;
  thorns?: Rect;
  closure?: Rect;
  fakeGoal?: Rect;
  invisibles: readonly Rect[];
  fallingTraps: readonly Rect[];
  checkpoints: readonly Rect[];
  sanityPickups: readonly Rect[];
  shieldPickups: readonly Rect[];
  originitePickups: readonly Rect[];
}>;

/** 验证场只接受已实现的字符，避免将未来陷阱静默解析为空地。 */
export function parseLevel(rows: readonly string[]): Level {
  const gridRows = RULES.height / RULES.tile;
  const minCols = RULES.width / RULES.tile;
  const invalidShape = () => new Error(`关卡必须为 ${minCols} × ${gridRows} 格（或更宽的等宽行）`);
  if (rows.length !== gridRows) throw invalidShape();
  const gridCols = rows[0]?.length ?? 0;
  if (gridCols < minCols || rows.some((row) => row.length !== gridCols)) throw invalidShape();
  const solids: Rect[] = [];
  const platforms: Rect[] = [];
  const hazards: Rect[] = [];
  const lamps: Rect[] = [];
  const decoys: Rect[] = [];
  const invisibles: Rect[] = [];
  const fallingTraps: Rect[] = [];
  const checkpoints: Rect[] = [];
  const sanityPickups: Rect[] = [];
  const shieldPickups: Rect[] = [];
  const originitePickups: Rect[] = [];
  let spawn: Level['spawn'] | undefined;
  let goal: Rect | undefined;
  let elysium: Rect | undefined;
  let thorns: Rect | undefined;
  let closure: Rect | undefined;
  let fakeGoal: Rect | undefined;
  rows.forEach((row, y) => [...row].forEach((tile, x) => {
    const rect = { x: x * RULES.tile, y: y * RULES.tile, width: RULES.tile, height: RULES.tile };
    switch (tile) {
      case '.': break;
      case '#': solids.push(rect); break;
      case '=': platforms.push({ ...rect, height: 4 }); break;
      case '^': hazards.push(rect); break;
      case 'L': lamps.push(rect); break;
      case 'B': decoys.push(rect); break;
      case 'I': invisibles.push(rect); break;
      case 'F': fallingTraps.push(rect); break;
      case 'K': checkpoints.push(rect); break;
      case 'H': sanityPickups.push(rect); break;
      case 'A': shieldPickups.push(rect); break;
      case 'O': originitePickups.push(rect); break;
      case 'E':
        if (elysium) throw new Error('极境救援点必须唯一');
        elysium = rect;
        break;
      case 'T':
        if (thorns) throw new Error('棘刺彩蛋点必须唯一');
        thorns = rect;
        break;
      case 'C':
        if (closure) throw new Error('可露希尔互动点必须唯一');
        closure = rect;
        break;
      case 'D':
        if (fakeGoal) throw new Error('假博士立牌必须唯一');
        fakeGoal = rect;
        break;
      case 'S':
        if (spawn) throw new Error('出生点必须唯一');
        spawn = {
          x: rect.x + (RULES.tile - RULES.bodyWidth) / 2,
          y: rect.y + RULES.tile - RULES.bodyHeight,
        };
        break;
      case 'G':
        if (goal) throw new Error('终点必须唯一');
        goal = rect;
        break;
      default: throw new Error(`未实现的关卡字符：${tile} (${x}, ${y})`);
    }
  }));
  if (!spawn || !goal) throw new Error('关卡必须有出生点和终点');
  const spawnBody = { ...spawn, width: RULES.bodyWidth, height: RULES.bodyHeight };
  const goalRect = goal;
  if (solids.some((rect) => overlaps(spawnBody, rect) || overlaps(goalRect, rect))) {
    throw new Error('出生点和终点不能与实体砖重叠');
  }
  checkpoints.sort((a, b) => a.x - b.x);
  return {
    solids,
    platforms,
    hazards,
    spawn,
    goal,
    width: gridCols * RULES.tile,
    height: gridRows * RULES.tile,
    lamps,
    decoys,
    invisibles,
    fallingTraps,
    checkpoints,
    sanityPickups,
    shieldPickups,
    originitePickups,
    ...(elysium ? { elysium } : {}),
    ...(thorns ? { thorns } : {}),
    ...(closure ? { closure } : {}),
    ...(fakeGoal ? { fakeGoal } : {}),
  };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
