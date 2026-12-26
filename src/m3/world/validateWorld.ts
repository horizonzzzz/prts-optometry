import type { InputFrame } from '../core/input';
import { createMovement, decideMovement, type Movement, type MovementOptions } from '../core/movement';
import { RULES } from '../core/rules';
import { overlaps, type Rect } from './level';
import {
  INITIAL_ROOM_ID,
  WORLD_ROOMS,
  WORLD_ROOM_LIST,
  WORLD_ROOM_ROW_MAP,
  type MovingPlatformDef,
  type RoomExit,
  type RoomId,
  type WorldRoom,
} from './worldMap';

export type CapabilityTier = 'base' | 'dj' | 'dash';

export type CapabilityFlags = Readonly<{
  tier: CapabilityTier;
  hasDoubleJump: boolean;
  hasDash: boolean;
}>;

export const CAPABILITIES: Readonly<Record<CapabilityTier, CapabilityFlags>> = {
  base: { tier: 'base', hasDoubleJump: false, hasDash: false },
  dj: { tier: 'dj', hasDoubleJump: true, hasDash: false },
  dash: { tier: 'dash', hasDoubleJump: true, hasDash: true },
};

export type MovementEnvelope = Readonly<{
  singleJumpRisePx: number;
  singleJumpFlatPx: number;
  shortHopRisePx: number;
  doubleJumpRisePx: number;
  doubleJumpFlatPx: number;
  dashJumpFlatPx: number;
  dashJumpHeadwindFlatPx: number;
  springRisePx: number;
  springDoubleJumpRisePx: number;
}>;

export type LintSeverity = 'error' | 'warning';

export type LintCode =
  | 'FAKE_DECOY'
  | 'DENSE_PLATFORM_STACK'
  | 'WIDE_SPIKED_PIT'
  | 'FLOATING_CONVEYOR'
  | 'FLOATING_SPRING'
  | 'UNSUPPORTED_ENTITY'
  | 'MOVING_PLATFORM_COLLISION'
  | 'EXIT_BLOCKED'
  | 'SPAWN_INVALID'
  | 'DEAD_PLATFORM'
  | 'UNREACHABLE_PLATFORM'
  | 'SOFTLOCK'
  | 'UNREACHABLE_ENTITY'
  | 'GATE_LEAK'
  | 'GATE_UNREACHABLE'
  | 'TOPOLOGY_MISMATCH';

export type ValidationIssue = Readonly<{
  severity: LintSeverity;
  code: LintCode;
  roomId: RoomId;
  message: string;
  tile?: Readonly<{ col: number; row: number; colEnd?: number }>;
  tier?: CapabilityTier;
}>;

export type SurfaceKind = 'solid' | 'platform' | 'decoy';

export type SurfaceNode = Readonly<{
  id: string;
  kind: SurfaceKind;
  row: number;
  colStart: number;
  colEnd: number;
  y: number;
  xMin: number;
  xMax: number;
}>;

export type RegionNode = Readonly<{
  id: string;
  kind: 'vine' | 'updraft' | 'spring' | 'moving';
  rect: Rect;
  movingDef?: MovingPlatformDef;
}>;

export type EntityKind =
  | 'spawn'
  | 'goal'
  | 'elysium'
  | 'closure'
  | 'thorns'
  | 'fakeGoal'
  | 'prtsCore'
  | 'checkpoint'
  | 'originite'
  | 'lmd'
  | 'sanity'
  | 'shield';

export type EntityNode = Readonly<{
  id: string;
  kind: EntityKind;
  rect: Rect;
  col: number;
  row: number;
}>;

export type RoomGraph = Readonly<{
  roomId: RoomId;
  surfaces: readonly SurfaceNode[];
  regions: readonly RegionNode[];
  entities: readonly EntityNode[];
  exits: readonly RoomExit[];
}>;

export type WorldValidationReport = Readonly<{
  envelope: MovementEnvelope;
  issues: readonly ValidationIssue[];
  errors: readonly ValidationIssue[];
  warnings: readonly ValidationIssue[];
  reachableRoomsByTier: Readonly<Record<CapabilityTier, readonly RoomId[]>>;
  reachableSurfacesByRoom: Readonly<Record<RoomId, Readonly<Record<CapabilityTier, readonly string[]>>>>;
  softlockedSurfacesByRoom: Readonly<Record<RoomId, Readonly<Record<CapabilityTier, readonly string[]>>>>;
  deadPlatformsByRoom: Readonly<Record<RoomId, readonly string[]>>;
  graphs: Readonly<Record<RoomId, RoomGraph>>;
}>;

const IDLE_INPUT: InputFrame = {
  left: false, right: false, up: false, down: false,
  jump: false, pressed: false, released: false,
  dash: false, dashPressed: false,
  attack: false, attackPressed: false,
};

function simulateOpenJump(opts: {
  hold1?: number;
  secondJumpAt?: number | null;
  dashAt?: number | null;
  hasDoubleJump?: boolean;
  hasDash?: boolean;
  windVx?: number;
  initialVy?: number;
  frames?: number;
}) {
  const hold1 = opts.hold1 ?? 20;
  const secondJumpAt = opts.secondJumpAt ?? null;
  const dashAt = opts.dashAt ?? null;
  const hasDoubleJump = opts.hasDoubleJump ?? false;
  const hasDash = opts.hasDash ?? false;
  const windVx = opts.windVx ?? 0;
  const frames = opts.frames ?? 240;

  let state = createMovement();
  let x = 0;
  let y = 0;
  let vy = opts.initialVy ?? 0;
  let minY = 0;
  let flatX = 0;
  let passedApex = false;

  if (opts.initialVy !== undefined) {
    state.hold = RULES.holdFrames;
    state.cut = true;
  }

  for (let frame = 0; frame < frames; frame += 1) {
    const startGround = opts.initialVy === undefined && frame === 0;
    const isSecond = secondJumpAt !== null && frame === secondJumpAt;
    const jumpHeld = (opts.initialVy === undefined && frame < hold1)
      || (secondJumpAt !== null && frame >= secondJumpAt && frame < secondJumpAt + 20);
    const released = (opts.initialVy === undefined && frame === hold1)
      || (secondJumpAt !== null && frame === secondJumpAt + 20);
    const dashPressed = dashAt !== null && frame === dashAt;
    const input: InputFrame = {
      ...IDLE_INPUT,
      right: true,
      jump: jumpHeld,
      pressed: startGround || isSecond,
      released,
      dash: dashPressed,
      dashPressed,
    };
    const res = decideMovement(state, input, startGround, vy, hasDoubleJump, { hasDash, windVx });
    state = res.state;
    if (res.dashing) {
      vy = 0;
    } else {
      vy = Math.min(res.vy + RULES.gravity * 60, RULES.maxFall * 60);
      y += vy / 60;
    }
    x += res.vx / 60;
    if (y < minY) minY = y;
    else if (vy > 0) passedApex = true;
    if (passedApex && y >= 0) {
      flatX = x;
      break;
    }
  }
  return { risePx: -minY, flatPx: flatX };
}

/** 直接基于 decideMovement 标定角色在不同能力组合下的物理运动包络。 */
export function computeMovementEnvelope(): MovementEnvelope {
  const single = simulateOpenJump({});
  const shortHop = simulateOpenJump({ hold1: 1 });
  let djRise = 0;
  let djFlat = 0;
  for (let t = 8; t <= 48; t += 1) {
    const sim = simulateOpenJump({ hasDoubleJump: true, secondJumpAt: t });
    if (sim.risePx > djRise) djRise = sim.risePx;
    if (sim.flatPx > djFlat) djFlat = sim.flatPx;
  }
  let dashFlat = 0;
  let dashWindFlat = 0;
  const windVx = -RULES.windForce * 60;
  for (let t = 18; t <= 40; t += 2) {
    for (let d = t + 10; d <= t + 28; d += 2) {
      const s1 = simulateOpenJump({ hasDoubleJump: true, hasDash: true, secondJumpAt: t, dashAt: d });
      const s2 = simulateOpenJump({ hasDoubleJump: true, hasDash: true, secondJumpAt: t, dashAt: d, windVx });
      if (s1.flatPx > dashFlat) dashFlat = s1.flatPx;
      if (s2.flatPx > dashWindFlat) dashWindFlat = s2.flatPx;
    }
  }
  const springSingle = simulateOpenJump({ initialVy: -RULES.springJump * 60 });
  let springDjRise = 0;
  for (let t = 16; t <= 40; t += 1) {
    const sim = simulateOpenJump({ initialVy: -RULES.springJump * 60, hasDoubleJump: true, secondJumpAt: t });
    if (sim.risePx > springDjRise) springDjRise = sim.risePx;
  }
  return {
    singleJumpRisePx: Math.round(single.risePx * 10) / 10,
    singleJumpFlatPx: Math.round(single.flatPx * 10) / 10,
    shortHopRisePx: Math.round(shortHop.risePx * 10) / 10,
    doubleJumpRisePx: Math.round(djRise * 10) / 10,
    doubleJumpFlatPx: Math.round(djFlat * 10) / 10,
    dashJumpFlatPx: Math.round(dashFlat * 10) / 10,
    dashJumpHeadwindFlatPx: Math.round(dashWindFlat * 10) / 10,
    springRisePx: Math.round(springSingle.risePx * 10) / 10,
    springDoubleJumpRisePx: Math.round(springDjRise * 10) / 10,
  };
}

function tileAt(rows: readonly string[], row: number, col: number): string {
  if (row < 0 || row >= rows.length) return '.';
  const line = rows[row];
  if (col < 0 || col >= line.length) return '#';
  return line[col];
}

function isSurfaceChar(ch: string): boolean {
  return ch === '#' || ch === '=' || ch === 'B';
}

/** 从房间 ASCII 行构建表面段、攀爬/气流/弹簧/移动平台区域与实体锚点。 */
export function buildRoomGraph(room: WorldRoom, rows: readonly string[]): RoomGraph {
  const numRows = rows.length;
  const numCols = rows[0]?.length ?? 0;
  const surfaces: SurfaceNode[] = [];

  for (let r = 1; r < numRows; r += 1) {
    let curKind: SurfaceKind | null = null;
    let startCol = -1;

    const flush = (endCol: number) => {
      if (curKind !== null && startCol >= 0) {
        surfaces.push({
          id: `s:${curKind}:r${r}:c${startCol}-${endCol}`,
          kind: curKind,
          row: r,
          colStart: startCol,
          colEnd: endCol,
          y: r * RULES.tile,
          xMin: startCol * RULES.tile,
          xMax: (endCol + 1) * RULES.tile,
        });
      }
      curKind = null;
      startCol = -1;
    };

    for (let c = 0; c < numCols; c += 1) {
      const ch = rows[r][c];
      const above1 = tileAt(rows, r - 1, c);
      const above2 = tileAt(rows, r - 2, c);
      let kind: SurfaceKind | null = null;
      if (ch === '#' && above1 !== '#' && above1 !== '^' && above2 !== '#') {
        kind = 'solid';
      } else if (ch === '=' && above1 !== '#' && above1 !== '^' && above2 !== '#') {
        kind = 'platform';
      } else if (ch === 'B' && above1 !== '#' && above1 !== '^' && above2 !== '#') {
        kind = 'decoy';
      }
      if (kind !== curKind) {
        flush(c - 1);
        if (kind !== null) {
          curKind = kind;
          startCol = c;
        }
      }
    }
    flush(numCols - 1);
  }

  const regions: RegionNode[] = [];

  // 合并同列连续藤蔓 V
  for (let c = 0; c < numCols; c += 1) {
    let rStart = -1;
    for (let r = 0; r <= numRows; r += 1) {
      const isVine = r < numRows && rows[r][c] === 'V';
      if (isVine && rStart < 0) rStart = r;
      if (!isVine && rStart >= 0) {
        regions.push({
          id: `vine:c${c}:r${rStart}-${r - 1}`,
          kind: 'vine',
          rect: {
            x: c * RULES.tile,
            y: rStart * RULES.tile,
            width: RULES.tile,
            height: (r - rStart) * RULES.tile,
          },
        });
        rStart = -1;
      }
    }
  }

  // 合并连通的气流矩形块 U（按连通分量计算包围盒）
  const visitedU = new Set<string>();
  for (let r = 0; r < numRows; r += 1) {
    for (let c = 0; c < numCols; c += 1) {
      const key = `${r},${c}`;
      if (rows[r][c] !== 'U' || visitedU.has(key)) continue;
      let minR = r;
      let maxR = r;
      let minC = c;
      let maxC = c;
      const queue: Array<[number, number]> = [[r, c]];
      visitedU.add(key);
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        minR = Math.min(minR, cr);
        maxR = Math.max(maxR, cr);
        minC = Math.min(minC, cc);
        maxC = Math.max(maxC, cc);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          const nk = `${nr},${nc}`;
          if (nr >= 0 && nr < numRows && nc >= 0 && nc < numCols && rows[nr][nc] === 'U' && !visitedU.has(nk)) {
            visitedU.add(nk);
            queue.push([nr, nc]);
          }
        }
      }
      regions.push({
        id: `updraft:c${minC}-${maxC}:r${minR}-${maxR}`,
        kind: 'updraft',
        rect: {
          x: minC * RULES.tile,
          y: minR * RULES.tile,
          width: (maxC - minC + 1) * RULES.tile,
          height: (maxR - minR + 1) * RULES.tile,
        },
      });
    }
  }

  // 弹簧 P
  room.level.springs.forEach((sp, idx) => {
    regions.push({
      id: `spring:${idx}`,
      kind: 'spring',
      rect: { x: sp.x - 2, y: sp.y + 2, width: sp.width + 4, height: sp.height },
    });
  });

  // 移动平台轨迹包围盒
  room.movingPlatforms.forEach((mp, idx) => {
    const xMin = mp.axis === 'x' ? mp.x - mp.range : mp.x;
    const xMax = mp.axis === 'x' ? mp.x + mp.range + mp.width : mp.x + mp.width;
    const yMin = mp.axis === 'y' ? mp.y - mp.range : mp.y;
    const yMax = mp.axis === 'y' ? mp.y + mp.range + 6 : mp.y + 6;
    regions.push({
      id: `moving:${idx}`,
      kind: 'moving',
      rect: { x: xMin, y: yMin, width: xMax - xMin, height: yMax - yMin },
      movingDef: mp,
    });
  });

  // 实体锚点
  const entities: EntityNode[] = [];
  const addEntity = (id: string, kind: EntityKind, rect: Rect) => {
    entities.push({
      id,
      kind,
      rect,
      col: Math.floor(rect.x / RULES.tile),
      row: Math.floor(rect.y / RULES.tile),
    });
  };
  if (room.level.spawn) {
    addEntity('spawn', 'spawn', {
      x: room.level.spawn.x,
      y: room.level.spawn.y,
      width: RULES.bodyWidth,
      height: RULES.bodyHeight,
    });
  }
  if (room.level.goal) addEntity('goal', 'goal', expandZone(room.level.goal, 12, 26, 24, 32));
  if (room.level.elysium) addEntity('elysium', 'elysium', expandZone(room.level.elysium, 14, 24, 28, 36));
  if (room.level.closure) addEntity('closure', 'closure', expandZone(room.level.closure, 24, 36, 48, 40));
  if (room.level.thorns) addEntity('thorns', 'thorns', expandZone(room.level.thorns, 32, 32, 64, 40));
  if (room.level.fakeGoal) addEntity('fakeGoal', 'fakeGoal', expandZone(room.level.fakeGoal, 18, 34, 36, 38));
  if (room.level.prtsCore) addEntity('prtsCore', 'prtsCore', expandZone(room.level.prtsCore, 64, 64, 128, 128));
  room.level.checkpoints.forEach((r, i) => addEntity(`cp:${i}`, 'checkpoint', expandZone(r, 10, 24, 20, 28)));
  room.level.originitePickups.forEach((r, i) => addEntity(`originite:${i}`, 'originite', expandZone(r, 4, 8, 8, 10)));
  room.level.lmdPickups.forEach((r, i) => addEntity(`lmd:${i}`, 'lmd', expandZone(r, 4, 8, 8, 10)));
  room.level.sanityPickups.forEach((r, i) => addEntity(`sanity:${i}`, 'sanity', expandZone(r, 4, 8, 8, 10)));
  room.level.shieldPickups.forEach((r, i) => addEntity(`shield:${i}`, 'shield', expandZone(r, 4, 8, 8, 10)));

  return { roomId: room.id, surfaces, regions, entities, exits: room.exits };
}

function expandZone(rect: Rect, dx: number, dy: number, dw: number, dh: number): Rect {
  return { x: rect.x - dx, y: rect.y - dy, width: rect.width + dw, height: rect.height + dh };
}

/** 第 2 层：静态元素审查，捕捉假 B 平台、密集无用 = 堆叠与非法机关摆放。 */
export function lintRoomStatic(room: WorldRoom, rows: readonly string[], graph: RoomGraph): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const numRows = rows.length;
  const numCols = rows[0]?.length ?? 0;

  // 1. 假可破坏平台 B：整段 B 下方 1~2 格存在实心 # 或单向 = 支撑且中间没有危险 ^
  for (const s of graph.surfaces) {
    if (s.kind !== 'decoy') continue;
    let allSupportedDirectly = true;
    for (let c = s.colStart; c <= s.colEnd; c += 1) {
      let colHasSafeFloor = false;
      for (let dr = 1; dr <= 2; dr += 1) {
        const below = tileAt(rows, s.row + dr, c);
        if (below === '^') break;
        if (below === '#' || below === '=') {
          colHasSafeFloor = true;
          break;
        }
      }
      if (!colHasSafeFloor) {
        allSupportedDirectly = false;
        break;
      }
    }
    if (allSupportedDirectly) {
      issues.push({
        severity: 'error',
        code: 'FAKE_DECOY',
        roomId: room.id,
        tile: { col: s.colStart, row: s.row, colEnd: s.colEnd },
        message: `假可破坏平台 B (row=${s.row}, cols=${s.colStart}..${s.colEnd})：正下方 1~2 格直接有不可破坏表面支撑，踩碎无后果`,
      });
    }
  }

  // 2. 密集重叠的无用单向平台 =：水平重叠 >= 35%、垂直间距 <= 3 格，且两侧均不承载实体/机关也不衔接出口
  const platSurfaces = graph.surfaces.filter((s) => s.kind === 'platform');
  const hasEntityOn = (s: SurfaceNode): boolean => {
    const band: Rect = { x: s.xMin - 8, y: s.y - 36, width: s.xMax - s.xMin + 16, height: 38 };
    if (graph.entities.some((e) => overlaps(band, e.rect))) return true;
    if (graph.regions.some((r) => (r.kind === 'spring' || r.kind === 'vine') && overlaps(band, r.rect))) return true;
    if (room.exits.some((e) => overlaps({ x: s.xMin - 24, y: s.y - 64, width: s.xMax - s.xMin + 48, height: 80 }, e.zone))) return true;
    return false;
  };
  for (let i = 0; i < platSurfaces.length; i += 1) {
    for (let j = i + 1; j < platSurfaces.length; j += 1) {
      const a = platSurfaces[i];
      const b = platSurfaces[j];
      const dy = Math.abs(a.row - b.row);
      if (dy === 0 || dy > 3) continue;
      const overlapStart = Math.max(a.colStart, b.colStart);
      const overlapEnd = Math.min(a.colEnd, b.colEnd);
      const overlapLen = overlapEnd - overlapStart + 1;
      if (overlapLen <= 0) continue;
      const minLen = Math.min(a.colEnd - a.colStart + 1, b.colEnd - b.colStart + 1);
      if (overlapLen / minLen >= 0.35) {
        const upper = a.row < b.row ? a : b;
        const lower = a.row < b.row ? b : a;
        if (!hasEntityOn(upper) && !hasEntityOn(lower)) {
          issues.push({
            severity: 'error',
            code: 'DENSE_PLATFORM_STACK',
            roomId: room.id,
            tile: { col: upper.colStart, row: upper.row, colEnd: upper.colEnd },
            message: `密集重叠的单向平台 = (row=${upper.row} 与 row=${lower.row}，间距仅 ${dy} 格且无实体/出口承载)`,
          });
        }
      }
    }
  }

  // 2.5 宽尖刺深坑检查：连续 >= 10 格底层尖刺（上方无 B 桥）会让玩家借护盾/受伤击退弹跳逃课，应改为无底深渊或缩短
  for (let r = 0; r < numRows; r += 1) {
    let runStart = -1;
    for (let c = 0; c <= numCols; c += 1) {
      const isPitSpike = c < numCols && rows[r][c] === '^' && r >= numRows - 2;
      if (isPitSpike && runStart < 0) runStart = c;
      if (!isPitSpike && runStart >= 0) {
        const len = c - runStart;
        if (len >= 10) {
          let hasBridgeAbove = false;
          for (let bc = runStart; bc < c; bc += 1) {
            if (tileAt(rows, r - 2, bc) === 'B' || tileAt(rows, r - 1, bc) === 'B') {
              hasBridgeAbove = true;
              break;
            }
          }
          if (!hasBridgeAbove) {
            issues.push({
              severity: 'error',
              code: 'WIDE_SPIKED_PIT',
              roomId: room.id,
              tile: { col: runStart, row: r, colEnd: c - 1 },
              message: `过宽的底层尖刺坑 (row=${r}, cols=${runStart}..${c - 1}, 宽 ${len} 格)：触刺击退与护盾会形成弹跳逃课，宽断崖应改为无底深渊`,
            });
          }
        }
        runStart = -1;
      }
    }
  }

  // 3. 悬空输送带 / 悬空弹簧 / 无支撑核心实体
  for (let r = 0; r < numRows; r += 1) {
    for (let c = 0; c < numCols; c += 1) {
      const ch = rows[r][c];
      const below1 = tileAt(rows, r + 1, c);
      const below2 = tileAt(rows, r + 2, c);
      if ((ch === '>' || ch === '<') && !isSurfaceChar(below1)) {
        issues.push({
          severity: 'error',
          code: 'FLOATING_CONVEYOR',
          roomId: room.id,
          tile: { col: c, row: r },
          message: `悬空输送带 '${ch}' (row=${r}, col=${c}) 下方无实体/平台支撑`,
        });
      }
      if (ch === 'P' && !isSurfaceChar(below1)) {
        issues.push({
          severity: 'error',
          code: 'FLOATING_SPRING',
          roomId: room.id,
          tile: { col: c, row: r },
          message: `悬空弹簧 'P' (row=${r}, col=${c}) 下方无实体/平台支撑`,
        });
      }
      if ('KETCDGR'.includes(ch) && !isSurfaceChar(below1) && !isSurfaceChar(below2)) {
        issues.push({
          severity: 'error',
          code: 'UNSUPPORTED_ENTITY',
          roomId: room.id,
          tile: { col: c, row: r },
          message: `关键实体 '${ch}' (row=${r}, col=${c}) 下方 1~2 格内缺少落脚面`,
        });
      }
    }
  }

  // 4. 移动平台越界或撞墙/撞刺
  for (const mp of room.movingPlatforms) {
    for (let step = 0; step <= 20; step += 1) {
      const offset = Math.sin(step * 0.4 + (mp.phase ?? 0)) * mp.range;
      const rect: Rect = {
        x: mp.x + (mp.axis === 'x' ? offset : 0),
        y: mp.y + (mp.axis === 'y' ? offset : 0),
        width: mp.width,
        height: 16,
      };
      if (
        rect.x < 0 || rect.y < 0
        || rect.x + rect.width > room.level.width
        || rect.y + rect.height > room.level.height
        || room.level.solids.some((s) => overlaps(rect, s))
        || room.level.hazards.some((h) => overlaps(rect, h))
      ) {
        issues.push({
          severity: 'error',
          code: 'MOVING_PLATFORM_COLLISION',
          roomId: room.id,
          message: `移动平台 (x=${mp.x}, y=${mp.y}, axis=${mp.axis}, range=${mp.range}) 轨迹越界或撞击障碍`,
        });
        break;
      }
    }
  }

  // 5. 出口与目标落点校验
  for (const exit of room.exits) {
    if (room.level.solids.some((s) => overlaps(s, exit.zone))) {
      issues.push({
        severity: 'error',
        code: 'EXIT_BLOCKED',
        roomId: room.id,
        message: `出口 ${exit.id} (${exit.side}) 被实体砖遮挡`,
      });
    }
    const target = WORLD_ROOMS[exit.targetRoom];
    const spawnRect: Rect = {
      x: exit.targetSpawn.x,
      y: exit.targetSpawn.y,
      width: RULES.bodyWidth,
      height: RULES.bodyHeight,
    };
    const spawnBlocked = target.level.solids.some((s) => overlaps(spawnRect, s))
      || target.level.hazards.some((h) => overlaps(spawnRect, h));
    const feet = spawnRect.y + spawnRect.height;
    const hasSupport = [...target.level.solids, ...target.level.platforms, ...target.level.decoys].some((s) => (
      s.x < spawnRect.x + spawnRect.width && s.x + s.width > spawnRect.x
      && s.y >= feet - 1 && s.y <= feet + 48
    ));
    if (spawnBlocked || !hasSupport) {
      issues.push({
        severity: 'error',
        code: 'SPAWN_INVALID',
        roomId: room.id,
        message: `出口 ${exit.id} -> ${exit.targetRoom} 的目标落点 (${exit.targetSpawn.x}, ${exit.targetSpawn.y}) 不安全或悬空`,
      });
    }
  }

  return issues;
}

type SimPlan = Readonly<{
  dir: -1 | 0 | 1;
  jumpAt0: boolean;
  hold1: number;
  secondJumpAt: number | null;
  dashAt: number | null;
  upHeld?: boolean;
  frames: number;
}>;

function buildPlansForCap(cap: CapabilityFlags, allowGroundJump: boolean): SimPlan[] {
  const plans: SimPlan[] = [];
  const dirs: ReadonlyArray<-1 | 0 | 1> = [-1, 1, 0];

  for (const dir of dirs) {
    if (dir !== 0) {
      // 自由落体/走下边缘
      plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: null, dashAt: null, frames: 95 });
    }
    if (allowGroundJump) {
      // 短跳与满跳
      plans.push({ dir, jumpAt0: true, hold1: 1, secondJumpAt: null, dashAt: null, frames: 95 });
      plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: null, dashAt: null, frames: 110 });
      if (cap.hasDoubleJump) {
        plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 16, dashAt: null, frames: 135 });
        if (dir !== 0) {
          plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 28, dashAt: null, frames: 145 });
          plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 40, dashAt: null, frames: 155 });
        }
      }
      if (cap.hasDash && dir !== 0) {
        // 低净空冲刺通道：走离边缘即冲刺、短跳后早冲刺、常规单跳+冲刺
        plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: null, dashAt: 2, frames: 110 });
        plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: null, dashAt: 6, frames: 115 });
        plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: null, dashAt: 16, frames: 120 });
        if (cap.hasDoubleJump) {
          plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 18, dashAt: 6, frames: 140 });
          plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 18, dashAt: 34, frames: 155 });
          plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 28, dashAt: 48, frames: 165 });
          plans.push({ dir, jumpAt0: true, hold1: 20, secondJumpAt: 36, dashAt: 54, frames: 170 });
        }
      }
    } else {
      // 空中起手（如气流顶、弹簧起飞后）
      if (cap.hasDoubleJump) {
        plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: 2, dashAt: null, frames: 115 });
        plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: 20, dashAt: null, frames: 130 });
        if (dir !== 0) {
          plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: 14, dashAt: null, frames: 125 });
          plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: 28, dashAt: null, frames: 135 });
        }
      }
      if (cap.hasDash && dir !== 0) {
        plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: null, dashAt: 2, frames: 110 });
        if (cap.hasDoubleJump) {
          plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: 14, dashAt: 30, frames: 140 });
          plans.push({ dir, jumpAt0: false, hold1: 0, secondJumpAt: 24, dashAt: 42, frames: 150 });
        }
      }
    }
  }
  return plans;
}

type FastRoomGrid = Readonly<{
  rows: number;
  cols: number;
  solid: Uint8Array;
  hazard: Uint8Array;
  oneWay: Uint8Array;
  updraft: Uint8Array;
  vine: Uint8Array;
  conveyorRight: Uint8Array;
  conveyorLeft: Uint8Array;
  surfaceByCell: Int32Array;
  regionByCell: Int32Array;
}>;

function compileFastGrid(rows: readonly string[], graph: RoomGraph): FastRoomGrid {
  const numRows = rows.length;
  const numCols = rows[0]?.length ?? 0;
  const size = numRows * numCols;
  const solid = new Uint8Array(size);
  const hazard = new Uint8Array(size);
  const oneWay = new Uint8Array(size);
  const updraft = new Uint8Array(size);
  const vine = new Uint8Array(size);
  const conveyorRight = new Uint8Array(size);
  const conveyorLeft = new Uint8Array(size);
  const surfaceByCell = new Int32Array(size).fill(-1);
  const regionByCell = new Int32Array(size).fill(-1);

  for (let r = 0; r < numRows; r += 1) {
    for (let c = 0; c < numCols; c += 1) {
      const idx = r * numCols + c;
      const ch = rows[r][c];
      if (ch === '#') solid[idx] = 1;
      else if (ch === '^') hazard[idx] = 1;
      else if (ch === '=' || ch === 'B') oneWay[idx] = 1;
      else if (ch === 'U') updraft[idx] = 1;
      else if (ch === 'V') vine[idx] = 1;
      else if (ch === '>') conveyorRight[idx] = 1;
      else if (ch === '<') conveyorLeft[idx] = 1;
    }
  }

  graph.surfaces.forEach((s, sIdx) => {
    for (let c = s.colStart; c <= s.colEnd; c += 1) {
      surfaceByCell[s.row * numCols + c] = sIdx;
    }
  });
  graph.regions.forEach((reg, rIdx) => {
    if (reg.kind !== 'vine' && reg.kind !== 'updraft') return;
    const c0 = Math.max(0, Math.floor(reg.rect.x / RULES.tile));
    const c1 = Math.min(numCols - 1, Math.floor((reg.rect.x + reg.rect.width - 1) / RULES.tile));
    const r0 = Math.max(0, Math.floor(reg.rect.y / RULES.tile));
    const r1 = Math.min(numRows - 1, Math.floor((reg.rect.y + reg.rect.height - 1) / RULES.tile));
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        regionByCell[r * numCols + c] = rIdx;
      }
    }
  });

  return {
    rows: numRows,
    cols: numCols,
    solid,
    hazard,
    oneWay,
    updraft,
    vine,
    conveyorRight,
    conveyorLeft,
    surfaceByCell,
    regionByCell,
  };
}

function rectHitsMask(grid: FastRoomGrid, mask: Uint8Array, x: number, y: number, w: number, h: number): boolean {
  const c0 = Math.max(0, Math.floor(x / RULES.tile));
  const c1 = Math.min(grid.cols - 1, Math.floor((x + w - 0.01) / RULES.tile));
  const r0 = Math.max(0, Math.floor(y / RULES.tile));
  const r1 = Math.min(grid.rows - 1, Math.floor((y + h - 0.01) / RULES.tile));
  for (let r = r0; r <= r1; r += 1) {
    const rowOff = r * grid.cols;
    for (let c = c0; c <= c1; c += 1) {
      if (mask[rowOff + c]) return true;
    }
  }
  return false;
}

type SimResult = {
  landedSurfaceIds: Set<string>;
  touchedRegionIds: Set<string>;
  touchedExitIds: Set<string>;
  touchedEntityIds: Set<string>;
};

/** 带有真实瓦片碰撞、尖刺判定与气流/藤蔓/出口检测的固定步长物理轨迹模拟。 */
function simulateInRoom(
  room: WorldRoom,
  grid: FastRoomGrid,
  graph: RoomGraph,
  startX: number,
  startY: number,
  startVy: number,
  groundedStart: boolean,
  initState: Movement,
  plan: SimPlan,
  cap: CapabilityFlags,
  windVx: number,
  out: SimResult,
) {
  let x = startX;
  let y = startY;
  let vy = startVy;
  let state: Movement = { ...initState };
  if (plan.dir !== 0) state.facing = plan.dir;
  let grounded = groundedStart;
  const bw = RULES.bodyWidth;
  const bh = RULES.bodyHeight;
  const levelW = room.level.width;
  const levelH = room.level.height;

  const checkTouches = (px: number, py: number, curVy: number, prevFeet: number) => {
    const body: Rect = { x: px, y: py, width: bw, height: bh };
    for (const exit of graph.exits) {
      if (overlaps(body, exit.zone)) out.touchedExitIds.add(`exit:${exit.id}`);
    }
    for (const ent of graph.entities) {
      if (overlaps(body, ent.rect)) out.touchedEntityIds.add(`ent:${ent.id}`);
    }
    for (const reg of graph.regions) {
      if (reg.kind === 'vine' || reg.kind === 'updraft') {
        if (overlaps(body, reg.rect)) out.touchedRegionIds.add(reg.id);
      } else if (reg.kind === 'spring') {
        if (curVy >= -60 && overlaps(body, reg.rect)) out.touchedRegionIds.add(reg.id);
      } else if (reg.kind === 'moving' && reg.movingDef) {
        // 如果下降经过移动平台的任意合法位置，则视为可安全落上该移动平台
        const mp = reg.movingDef;
        const xMin = mp.axis === 'x' ? mp.x - mp.range : mp.x;
        const xMax = mp.axis === 'x' ? mp.x + mp.range + mp.width : mp.x + mp.width;
        const yMin = mp.axis === 'y' ? mp.y - mp.range : mp.y;
        const yMax = mp.axis === 'y' ? mp.y + mp.range : mp.y;
        const curFeet = py + bh;
        if (curVy >= 0 && px + bw > xMin + 2 && px < xMax - 2 && prevFeet <= yMax + 6 && curFeet >= yMin - 2 && curFeet <= yMax + 16) {
          out.touchedRegionIds.add(reg.id);
        }
      }
    }
  };

  checkTouches(x, y, vy, y + bh);

  for (let frame = 0; frame < plan.frames; frame += 1) {
    const inUpdraft = rectHitsMask(grid, grid.updraft, x, y, bw, bh);
    let conveyorVx = 0;
    if (grounded) {
      if (rectHitsMask(grid, grid.conveyorRight, x + 2, y + bh - 8, bw - 4, 10)) {
        conveyorVx = RULES.conveyorSpeed * 60;
      } else if (rectHitsMask(grid, grid.conveyorLeft, x + 2, y + bh - 8, bw - 4, 10)) {
        conveyorVx = -RULES.conveyorSpeed * 60;
      }
    }

    const isJump0 = plan.jumpAt0 && frame === 0;
    const isSecond = plan.secondJumpAt !== null && frame === plan.secondJumpAt;
    const jumpHeld = (plan.jumpAt0 && frame < plan.hold1)
      || (plan.secondJumpAt !== null && frame >= plan.secondJumpAt && frame < plan.secondJumpAt + 20);
    const released = (plan.jumpAt0 && frame === plan.hold1)
      || (plan.secondJumpAt !== null && frame === plan.secondJumpAt + 20);
    const dashPressed = plan.dashAt !== null && frame === plan.dashAt;

    const input: InputFrame = {
      ...IDLE_INPUT,
      left: plan.dir === -1,
      right: plan.dir === 1,
      up: Boolean(plan.upHeld),
      jump: jumpHeld,
      pressed: isJump0 || isSecond,
      released,
      dash: dashPressed,
      dashPressed,
    };
    const opts: MovementOptions = {
      hasDash: cap.hasDash,
      windVx,
      inUpdraft,
      conveyorVx,
    };
    const res = decideMovement(state, input, grounded, vy, cap.hasDoubleJump, opts);
    state = res.state;
    const prevFeet = y + bh;

    // 水平移动 + 实心砖碰撞
    const dx = res.vx / 60;
    let nextX = Math.max(0, Math.min(levelW - bw, x + dx));
    if (rectHitsMask(grid, grid.solid, nextX, y + 1, bw, bh - 2)) {
      if (dx > 0) {
        const hitCol = Math.floor((nextX + bw - 0.01) / RULES.tile);
        nextX = hitCol * RULES.tile - bw;
      } else if (dx < 0) {
        const hitCol = Math.floor(nextX / RULES.tile);
        nextX = (hitCol + 1) * RULES.tile;
      }
    }
    x = nextX;

    // 垂直移动 + 实心砖/单向平台碰撞
    if (res.dashing) {
      vy = 0;
    } else {
      vy = Math.min(res.vy + RULES.gravity * 60, RULES.maxFall * 60);
    }
    let nextY = y + vy / 60;
    grounded = false;

    if (vy < 0) {
      if (rectHitsMask(grid, grid.solid, x + 1, nextY, bw - 2, bh)) {
        const hitRow = Math.floor(nextY / RULES.tile);
        nextY = (hitRow + 1) * RULES.tile;
        vy = 0;
        state.cut = true;
        state.hold = RULES.holdFrames;
      }
    } else if (vy >= 0) {
      const nextFeet = nextY + bh;
      // 检查实心顶面与单向平台顶面
      const footRow = Math.floor((nextFeet - 0.01) / RULES.tile);
      const c0 = Math.max(0, Math.floor((x + 1) / RULES.tile));
      const c1 = Math.min(grid.cols - 1, Math.floor((x + bw - 1.01) / RULES.tile));
      let landedRow = -1;
      if (footRow >= 0 && footRow < grid.rows) {
        const rowOff = footRow * grid.cols;
        const tileTop = footRow * RULES.tile;
        for (let c = c0; c <= c1; c += 1) {
          if (grid.solid[rowOff + c] && prevFeet <= tileTop + 2) {
            landedRow = footRow;
            break;
          }
          if (grid.oneWay[rowOff + c] && prevFeet <= tileTop + 2) {
            landedRow = footRow;
            break;
          }
        }
      }
      if (landedRow >= 0) {
        nextY = landedRow * RULES.tile - bh;
        vy = 0;
        grounded = true;
      }
    }
    y = nextY;

    // 优先检测出口与实体（与 createM3Scene.ts 一致：底部出口先于深渊判定）
    checkTouches(x, y, vy, prevFeet);

    // 坠入非通道深渊或触碰尖刺 -> 该条轨迹失败中止
    if (y > levelH - 4) break;
    if (rectHitsMask(grid, grid.hazard, x + 2, y + 2, bw - 4, bh - 4)) break;

    if (grounded && frame > 0) {
      const footRow = Math.floor((y + bh + 1) / RULES.tile);
      const midCol = Math.max(0, Math.min(grid.cols - 1, Math.floor((x + bw / 2) / RULES.tile)));
      const c0 = Math.max(0, Math.floor((x + 1) / RULES.tile));
      const c1 = Math.min(grid.cols - 1, Math.floor((x + bw - 1.01) / RULES.tile));
      if (footRow >= 0 && footRow < grid.rows) {
        const rowOff = footRow * grid.cols;
        const sIdx = grid.surfaceByCell[rowOff + midCol] >= 0
          ? grid.surfaceByCell[rowOff + midCol]
          : (grid.surfaceByCell[rowOff + c0] >= 0 ? grid.surfaceByCell[rowOff + c0] : grid.surfaceByCell[rowOff + c1]);
        if (sIdx >= 0) {
          out.landedSurfaceIds.add(graph.surfaces[sIdx].id);
        }
      }
      break;
    }
  }
}

function sampleTakeoffXs(xMin: number, xMax: number, interestXs: readonly number[]): number[] {
  const bw = RULES.bodyWidth;
  const lo = Math.max(0, xMin - 4);
  const hi = Math.max(lo, xMax - bw + 4);
  const pts = new Set<number>([
    Math.round(lo),
    Math.round(hi),
    Math.round((lo + hi) / 2),
  ]);
  for (let x = lo; x <= hi; x += 64) pts.add(Math.round(x));
  for (const ix of interestXs) {
    if (ix >= lo - 48 && ix <= hi + 48) {
      pts.add(Math.round(Math.max(lo, Math.min(hi, ix))));
    }
  }
  return [...pts];
}

/** 为单个房间在指定能力层与风场下构建真实物理有向可达图。 */
function buildRoomAdjacency(
  room: WorldRoom,
  rows: readonly string[],
  graph: RoomGraph,
  cap: CapabilityFlags,
  windVx: number,
): Map<string, Set<string>> {
  const grid = compileFastGrid(rows, graph);
  const adj = new Map<string, Set<string>>();
  const ensure = (id: string) => {
    let set = adj.get(id);
    if (!set) {
      set = new Set();
      adj.set(id, set);
    }
    return set;
  };
  const addEdge = (from: string, to: string) => {
    if (from === to) return;
    ensure(from).add(to);
  };

  const groundPlans = buildPlansForCap(cap, true);
  const airPlans = buildPlansForCap(cap, false);

  // 收集关键 X 坐标，确保起跳采样覆盖出口、高台边缘、藤蔓、气流、实体正下方
  const interestXs: number[] = [];
  for (const e of graph.exits) interestXs.push(e.zone.x + e.zone.width / 2 - RULES.bodyWidth / 2);
  for (const r of graph.regions) interestXs.push(r.rect.x + r.rect.width / 2 - RULES.bodyWidth / 2);
  for (const ent of graph.entities) interestXs.push(ent.rect.x + ent.rect.width / 2 - RULES.bodyWidth / 2);
  for (const s of graph.surfaces) {
    interestXs.push(s.xMin - 8, s.xMax - RULES.bodyWidth + 8);
  }

  // 1. 从每个表面段出发
  for (const surf of graph.surfaces) {
    const out: SimResult = {
      landedSurfaceIds: new Set(),
      touchedRegionIds: new Set(),
      touchedExitIds: new Set(),
      touchedEntityIds: new Set(),
    };
    const startY = surf.y - RULES.bodyHeight;

    // 站在表面段上即可直接接触的出口/实体/藤蔓/气流/弹簧（水平行走全段扫描）
    const walkBand: Rect = { x: surf.xMin, y: startY, width: surf.xMax - surf.xMin, height: RULES.bodyHeight };
    for (const exit of graph.exits) {
      if (overlaps(walkBand, exit.zone)) out.touchedExitIds.add(`exit:${exit.id}`);
    }
    for (const ent of graph.entities) {
      if (overlaps(walkBand, ent.rect)) out.touchedEntityIds.add(`ent:${ent.id}`);
    }
    for (const reg of graph.regions) {
      if (overlaps(walkBand, reg.rect)) out.touchedRegionIds.add(reg.id);
    }

    const xs = sampleTakeoffXs(surf.xMin, surf.xMax, interestXs);
    for (const sx of xs) {
      if (rectHitsMask(grid, grid.solid, sx + 1, startY + 1, RULES.bodyWidth - 2, RULES.bodyHeight - 2)) continue;
      for (const plan of groundPlans) {
        simulateInRoom(room, grid, graph, sx, startY, 0, true, createMovement(), plan, cap, windVx, out);
      }
    }

    for (const id of out.landedSurfaceIds) addEdge(surf.id, id);
    for (const id of out.touchedRegionIds) addEdge(surf.id, id);
    for (const id of out.touchedExitIds) addEdge(surf.id, id);
    for (const id of out.touchedEntityIds) addEdge(surf.id, id);
  }

  // 2. 从每个特殊区域出发（藤蔓、气流、弹簧、移动平台）
  for (const reg of graph.regions) {
    const out: SimResult = {
      landedSurfaceIds: new Set(),
      touchedRegionIds: new Set(),
      touchedExitIds: new Set(),
      touchedEntityIds: new Set(),
    };

    if (reg.kind === 'vine') {
      // 藤蔓可沿任意高度攀爬并重置二段跳与冲刺，按步长采样从藤蔓起跳/离开
      const vx = Math.max(0, Math.min(room.level.width - RULES.bodyWidth, reg.rect.x + (reg.rect.width - RULES.bodyWidth) / 2));
      const yStart = Math.max(0, reg.rect.y - 4);
      const yEnd = Math.min(room.level.height - RULES.bodyHeight, reg.rect.y + reg.rect.height - RULES.bodyHeight + 4);
      const sampleYs = new Set<number>([Math.round(yStart), Math.round(yEnd)]);
      for (let sy = yStart; sy <= yEnd; sy += 32) sampleYs.add(Math.round(sy));
      for (const sy of sampleYs) {
        if (rectHitsMask(grid, grid.solid, vx + 1, sy + 1, RULES.bodyWidth - 2, RULES.bodyHeight - 2)) continue;
        // 攀爬中触碰的出口/实体/相邻区域
        const body: Rect = { x: vx, y: sy, width: RULES.bodyWidth, height: RULES.bodyHeight };
        for (const exit of graph.exits) if (overlaps(body, exit.zone)) out.touchedExitIds.add(`exit:${exit.id}`);
        for (const ent of graph.entities) if (overlaps(body, ent.rect)) out.touchedEntityIds.add(`ent:${ent.id}`);
        for (const plan of groundPlans) {
          // 从藤蔓起跳等价于允许起跳并重置空中二段跳/冲刺
          simulateInRoom(room, grid, graph, vx, sy, 0, true, createMovement(), plan, cap, windVx, out);
        }
      }
    } else if (reg.kind === 'updraft') {
      // 气流托举：角色上升至气流顶部及中段时，带着 -updraftBoostRise*60 的上升初速向左右飞出（不可地跳，仅可用二段跳/冲刺！）
      const topY = Math.max(0, reg.rect.y - RULES.bodyHeight + 8);
      const midY = Math.min(room.level.height - RULES.bodyHeight, reg.rect.y + reg.rect.height / 2 - RULES.bodyHeight / 2);
      const leftX = Math.max(0, reg.rect.x - 2);
      const rightX = Math.min(room.level.width - RULES.bodyWidth, reg.rect.x + reg.rect.width - RULES.bodyWidth + 2);
      const midX = Math.round((leftX + rightX) / 2);
      const initAir: Movement = { ...createMovement(), hold: RULES.holdFrames, cut: true };
      const riseVy = -RULES.updraftBoostRise * 60;

      // 气流内部直达顶部接触检查
      const upBand: Rect = { x: reg.rect.x, y: Math.max(0, reg.rect.y - RULES.bodyHeight), width: reg.rect.width, height: reg.rect.height + RULES.bodyHeight };
      for (const exit of graph.exits) if (overlaps(upBand, exit.zone)) out.touchedExitIds.add(`exit:${exit.id}`);
      for (const ent of graph.entities) if (overlaps(upBand, ent.rect)) out.touchedEntityIds.add(`ent:${ent.id}`);

      for (const sy of [Math.round(topY), Math.round(midY)]) {
        for (const sx of [Math.round(leftX), midX, Math.round(rightX)]) {
          if (rectHitsMask(grid, grid.solid, sx + 1, sy + 1, RULES.bodyWidth - 2, RULES.bodyHeight - 2)) continue;
          for (const plan of airPlans) {
            simulateInRoom(room, grid, graph, sx, sy, riseVy, false, initAir, plan, cap, windVx, out);
          }
        }
      }
    } else if (reg.kind === 'spring') {
      // 弹簧弹射：重置二段跳与冲刺，赋予 -springJump*60 上升速度
      const sx = Math.max(0, Math.min(room.level.width - RULES.bodyWidth, reg.rect.x + (reg.rect.width - RULES.bodyWidth) / 2));
      const sy = Math.max(0, reg.rect.y - RULES.bodyHeight + 6);
      const initSpring: Movement = { ...createMovement(), hold: RULES.holdFrames, cut: true };
      const springVy = -RULES.springJump * 60;
      for (const plan of airPlans) {
        simulateInRoom(room, grid, graph, sx, sy, springVy, false, initSpring, plan, cap, windVx, out);
      }
    } else if (reg.kind === 'moving' && reg.movingDef) {
      const mp = reg.movingDef;
      const samples = mp.axis === 'x'
        ? [
          { x: mp.x - mp.range, y: mp.y },
          { x: mp.x, y: mp.y },
          { x: mp.x + mp.range, y: mp.y },
        ]
        : [
          { x: mp.x, y: mp.y - mp.range },
          { x: mp.x, y: mp.y },
          { x: mp.x, y: mp.y + mp.range },
        ];
      for (const pos of samples) {
        const sy = pos.y - RULES.bodyHeight;
        for (const sx of [Math.round(pos.x), Math.round(pos.x + mp.width - RULES.bodyWidth)]) {
          if (sx < 0 || sx + RULES.bodyWidth > room.level.width || sy < 0) continue;
          if (rectHitsMask(grid, grid.solid, sx + 1, sy + 1, RULES.bodyWidth - 2, RULES.bodyHeight - 2)) continue;
          for (const plan of groundPlans) {
            simulateInRoom(room, grid, graph, sx, sy, 0, true, createMovement(), plan, cap, windVx, out);
          }
        }
      }
    }

    for (const id of out.landedSurfaceIds) addEdge(reg.id, id);
    for (const id of out.touchedRegionIds) addEdge(reg.id, id);
    for (const id of out.touchedExitIds) addEdge(reg.id, id);
    for (const id of out.touchedEntityIds) addEdge(reg.id, id);
  }

  return adj;
}

function findSpawnSurface(graph: RoomGraph, spawn: Readonly<{ x: number; y: number }>): string | undefined {
  const feet = spawn.y + RULES.bodyHeight;
  const cx = spawn.x + RULES.bodyWidth / 2;
  let best: SurfaceNode | undefined;
  let bestDy = Number.POSITIVE_INFINITY;
  for (const s of graph.surfaces) {
    if (cx >= s.xMin - RULES.bodyWidth / 2 && cx <= s.xMax + RULES.bodyWidth / 2 && s.y >= feet - 2 && s.y <= feet + 64) {
      const dy = s.y - feet;
      if (dy < bestDy) {
        bestDy = dy;
        best = s;
      }
    }
  }
  return best?.id;
}

/** 校验整张多房间世界的静态规则、拓扑一致性、物理可达性、防软锁与门禁诚实性。 */
export function validateWorld(): WorldValidationReport {
  const envelope = computeMovementEnvelope();
  const issues: ValidationIssue[] = [];
  const graphs = {} as Record<RoomId, RoomGraph>;

  for (const room of WORLD_ROOM_LIST) {
    const rows = WORLD_ROOM_ROW_MAP[room.id];
    const graph = buildRoomGraph(room, rows);
    graphs[room.id] = graph;
    issues.push(...lintRoomStatic(room, rows, graph));
  }

  // 拓扑邻接检查（不再锁死 8x4，而是动态校验无重叠且每条出口精确邻接）
  for (const room of WORLD_ROOM_LIST) {
    for (const other of WORLD_ROOM_LIST) {
      if (other === room) continue;
      const ox = room.gridX < other.gridX + other.gridW && room.gridX + room.gridW > other.gridX;
      const oy = room.gridY < other.gridY + other.gridH && room.gridY + room.gridH > other.gridY;
      if (ox && oy) {
        issues.push({
          severity: 'error',
          code: 'TOPOLOGY_MISMATCH',
          roomId: room.id,
          message: `小地图网格与房间 ${other.id} 重叠`,
        });
      }
    }
    for (const exit of room.exits) {
      const target = WORLD_ROOMS[exit.targetRoom];
      const touches = (
        (exit.side === 'left' && target.gridX + target.gridW === room.gridX && target.gridY < room.gridY + room.gridH && target.gridY + target.gridH > room.gridY)
        || (exit.side === 'right' && target.gridX === room.gridX + room.gridW && target.gridY < room.gridY + room.gridH && target.gridY + target.gridH > room.gridY)
        || (exit.side === 'top' && target.gridY + target.gridH === room.gridY && target.gridX < room.gridX + room.gridW && target.gridX + target.gridW > room.gridX)
        || (exit.side === 'bottom' && target.gridY === room.gridY + room.gridH && target.gridX < room.gridX + room.gridW && target.gridX + target.gridW > room.gridX)
      );
      if (!touches) {
        issues.push({
          severity: 'error',
          code: 'TOPOLOGY_MISMATCH',
          roomId: room.id,
          message: `出口 ${exit.id} (${exit.side}) -> ${exit.targetRoom} 在小地图网格上未相邻接`,
        });
      }
    }
  }

  // 构建 3 档能力的全世界跨房间物理状态图
  const tiers: readonly CapabilityTier[] = ['base', 'dj', 'dash'];
  const reachableRoomsByTier = {} as Record<CapabilityTier, readonly RoomId[]>;
  const reachableSurfacesByRoom = {} as Record<RoomId, Record<CapabilityTier, readonly string[]>>;
  const softlockedSurfacesByRoom = {} as Record<RoomId, Record<CapabilityTier, readonly string[]>>;
  const adjByTier = {} as Record<CapabilityTier, Map<string, Set<string>>>;

  for (const room of WORLD_ROOM_LIST) {
    reachableSurfacesByRoom[room.id] = { base: [], dj: [], dash: [] };
    softlockedSurfacesByRoom[room.id] = { base: [], dj: [], dash: [] };
  }

  const initialRoom = WORLD_ROOMS[INITIAL_ROOM_ID];
  const initialSpawnSurface = findSpawnSurface(graphs[INITIAL_ROOM_ID], initialRoom.level.spawn!);
  const startGlobalNode = `${INITIAL_ROOM_ID}|${initialSpawnSurface}`;

  for (const tier of tiers) {
    const cap = CAPABILITIES[tier];
    const worldAdj = new Map<string, Set<string>>();
    const worldRev = new Map<string, Set<string>>();
    const addWorldEdge = (a: string, b: string) => {
      if (a === b) return;
      let s = worldAdj.get(a);
      if (!s) { s = new Set(); worldAdj.set(a, s); }
      s.add(b);
      let r = worldRev.get(b);
      if (!r) { r = new Set(); worldRev.set(b, r); }
      r.add(a);
    };

    for (const room of WORLD_ROOM_LIST) {
      const rows = WORLD_ROOM_ROW_MAP[room.id];
      const graph = graphs[room.id];
      // 露天风场是周期性的（3.8s 无风 / 2.7s 逆风），基础可达按无风窗口计算；下方还会额外检查逆风通航
      const localAdj = buildRoomAdjacency(room, rows, graph, cap, 0);
      for (const [from, tos] of localAdj.entries()) {
        const gFrom = `${room.id}|${from}`;
        for (const to of tos) {
          addWorldEdge(gFrom, `${room.id}|${to}`);
        }
      }
      for (const exit of room.exits) {
        const targetSurf = findSpawnSurface(graphs[exit.targetRoom], exit.targetSpawn);
        if (targetSurf) {
          addWorldEdge(`${room.id}|exit:${exit.id}`, `${exit.targetRoom}|${targetSurf}`);
        }
      }
    }

    adjByTier[tier] = worldAdj;

    // 1. 正向 BFS：从初始出生点出发在该能力下可达的所有节点
    const reached = new Set<string>([startGlobalNode]);
    const queue = [startGlobalNode];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const next of worldAdj.get(cur) ?? []) {
        if (!reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }

    // 2. 反向 BFS：能够安全返回主枢纽（或初始出生点）的所有节点
    const returnable = new Set<string>();
    const revQueue: string[] = [];
    for (const node of reached) {
      if (node.startsWith('central_hub|s:') || node === startGlobalNode) {
        returnable.add(node);
        revQueue.push(node);
      }
    }
    while (revQueue.length > 0) {
      const cur = revQueue.shift()!;
      for (const prev of worldRev.get(cur) ?? []) {
        if (reached.has(prev) && !returnable.has(prev)) {
          returnable.add(prev);
          revQueue.push(prev);
        }
      }
    }

    const reachedRooms = new Set<RoomId>();
    for (const room of WORLD_ROOM_LIST) {
      const rSurfs: string[] = [];
      const trappedSurfs: string[] = [];
      for (const s of graphs[room.id].surfaces) {
        const gId = `${room.id}|${s.id}`;
        if (reached.has(gId)) {
          reachedRooms.add(room.id);
          rSurfs.push(s.id);
          // 跳过 decoy 本身（踩碎后会自然落到其他表面，检查落点表面是否被困更有意义）
          if (s.kind !== 'decoy' && !returnable.has(gId)) {
            trappedSurfs.push(s.id);
            issues.push({
              severity: 'error',
              code: 'SOFTLOCK',
              roomId: room.id,
              tier,
              tile: { col: s.colStart, row: s.row, colEnd: s.colEnd },
              message: `软锁 [${tier}]：玩家落到表面 ${s.id} 后无法返回主枢纽或安全撤离`,
            });
          }
        }
      }
      reachableSurfacesByRoom[room.id][tier] = rSurfs;
      softlockedSurfacesByRoom[room.id][tier] = trappedSurfs;
    }
    reachableRoomsByTier[tier] = [...reachedRooms];

    // 3. 门禁诚实性检查：requiresDash 出口在 dj 下必须物理不可达，在 dash 下必须可达
    for (const room of WORLD_ROOM_LIST) {
      for (const exit of room.exits) {
        if (!exit.requiresDash) continue;
        const gExit = `${room.id}|exit:${exit.id}`;
        if (tier === 'dj' && reached.has(gExit)) {
          issues.push({
            severity: 'error',
            code: 'GATE_LEAK',
            roomId: room.id,
            tier,
            message: `冲刺门禁失效：声明 requiresDash 的出口 ${exit.id} (-> ${exit.targetRoom}) 在仅二段跳 [dj] 下即可到达`,
          });
        }
        if (tier === 'dash' && !reached.has(gExit)) {
          issues.push({
            severity: 'error',
            code: 'GATE_UNREACHABLE',
            roomId: room.id,
            tier,
            message: `冲刺门禁无法通过：出口 ${exit.id} (-> ${exit.targetRoom}) 在拥有二段跳+冲刺 [dash] 下仍不可达`,
          });
        }
      }
    }

    // 4. 分阶段核心实体可达性检查
    if (tier === 'base') {
      const elysiumRoom = WORLD_ROOM_LIST.find((r) => r.level.elysium);
      if (elysiumRoom && !reached.has(`${elysiumRoom.id}|ent:elysium`)) {
        issues.push({
          severity: 'error',
          code: 'UNREACHABLE_ENTITY',
          roomId: elysiumRoom.id,
          tier,
          message: '基础能力 [base] 下无法到达极境（二段跳解锁点）',
        });
      }
    } else if (tier === 'dj') {
      const closureRoom = WORLD_ROOM_LIST.find((r) => r.level.closure);
      if (closureRoom && !reached.has(`${closureRoom.id}|ent:closure`)) {
        issues.push({
          severity: 'error',
          code: 'UNREACHABLE_ENTITY',
          roomId: closureRoom.id,
          tier,
          message: '二段跳 [dj] 下无法到达可露希尔（冲刺解锁点）',
        });
      }
      // 温室中的所有源石也应在仅二段跳下可达，且进出无软锁
      const gh = graphs.greenhouse;
      for (const ent of gh.entities) {
        if (ent.kind === 'originite' && !reached.has(`greenhouse|ent:${ent.id}`)) {
          issues.push({
            severity: 'error',
            code: 'UNREACHABLE_ENTITY',
            roomId: 'greenhouse',
            tier,
            message: `二段跳 [dj] 下无法收集温室源石 ${ent.id}`,
          });
        }
      }
    } else if (tier === 'dash') {
      for (const room of WORLD_ROOM_LIST) {
        for (const ent of graphs[room.id].entities) {
          if (!reached.has(`${room.id}|ent:${ent.id}`)) {
            issues.push({
              severity: 'error',
              code: 'UNREACHABLE_ENTITY',
              roomId: room.id,
              tier,
              tile: { col: ent.col, row: ent.row },
              message: `全能力 [dash] 下无法到达实体 ${ent.kind} (${ent.id}, row=${ent.row}, col=${ent.col})`,
            });
          }
        }
      }

      // 逆风房常驻逆风通航检查：确保即使不等待无风窗口，正常冲刺跳跃也能抵达所有出口与实体
      const windVx = -RULES.windForce * 60;
      for (const room of WORLD_ROOM_LIST) {
        if (!room.hasWind) continue;
        const rows = WORLD_ROOM_ROW_MAP[room.id];
        const graph = graphs[room.id];
        const windAdj = buildRoomAdjacency(room, rows, graph, CAPABILITIES.dash, windVx);
        const entrySurfs: string[] = [];
        for (const other of WORLD_ROOM_LIST) {
          for (const ex of other.exits) {
            if (ex.targetRoom === room.id) {
              const s = findSpawnSurface(graph, ex.targetSpawn);
              if (s) entrySurfs.push(s);
            }
          }
        }
        const windReached = new Set<string>(entrySurfs);
        const wq = [...entrySurfs];
        while (wq.length > 0) {
          const cur = wq.shift()!;
          for (const nxt of windAdj.get(cur) ?? []) {
            if (!windReached.has(nxt)) {
              windReached.add(nxt);
              wq.push(nxt);
            }
          }
        }
        for (const ex of room.exits) {
          if (!windReached.has(`exit:${ex.id}`)) {
            issues.push({
              severity: 'error',
              code: 'GATE_UNREACHABLE',
              roomId: room.id,
              tier: 'dash',
              message: `逆风通航失败：开启持续逆风时无法到达出口 ${ex.id} (-> ${ex.targetRoom})`,
            });
          }
        }
        for (const ent of graph.entities) {
          if (!windReached.has(`ent:${ent.id}`)) {
            issues.push({
              severity: 'error',
              code: 'UNREACHABLE_ENTITY',
              roomId: room.id,
              tier: 'dash',
              tile: { col: ent.col, row: ent.row },
              message: `逆风通航失败：开启持续逆风时无法到达实体 ${ent.kind} (${ent.id})`,
            });
          }
        }
      }
    }
  }

  // 5. 死几何检测（Dead Geometry）：在全能力下检测悬空无用平台与不可达平台
  const deadPlatformsByRoom = {} as Record<RoomId, readonly string[]>;
  const dashAdj = adjByTier.dash;
  for (const room of WORLD_ROOM_LIST) {
    const graph = graphs[room.id];
    const reachedSet = new Set(reachableSurfacesByRoom[room.id].dash);
    const dead: string[] = [];

    for (const s of graph.surfaces) {
      if (s.kind !== 'platform') continue;
      if (!reachedSet.has(s.id)) {
        dead.push(s.id);
        issues.push({
          severity: 'error',
          code: 'UNREACHABLE_PLATFORM',
          roomId: room.id,
          tile: { col: s.colStart, row: s.row, colEnd: s.colEnd },
          message: `不可达单向平台 = (${s.id})：即使全能力也无法站上去`,
        });
        continue;
      }
      // 检查该平台是否有实质用途：承载实体/出口，或能通往更高处的表面/区域/出口/实体
      const gId = `${room.id}|${s.id}`;
      const outs = dashAdj.get(gId) ?? new Set<string>();
      let hasDirectValue = false;
      for (const target of outs) {
        if (!target.startsWith(`${room.id}|`)) continue;
        const local = target.slice(room.id.length + 1);
        if (local.startsWith('exit:') || local.startsWith('ent:') || local.startsWith('vine:') || local.startsWith('updraft:') || local.startsWith('moving:') || local.startsWith('spring:')) {
          hasDirectValue = true;
          break;
        }
        if (local.startsWith('s:')) {
          const targetSurf = graph.surfaces.find((x) => x.id === local);
          // 向上跳到更高台，或跨过缺口跳到另一个同高度/高台
          if (targetSurf && (targetSurf.row < s.row || targetSurf.row <= 22)) {
            hasDirectValue = true;
            break;
          }
        }
      }
      if (!hasDirectValue) {
        dead.push(s.id);
        issues.push({
          severity: 'warning',
          code: 'DEAD_PLATFORM',
          roomId: room.id,
          tile: { col: s.colStart, row: s.row, colEnd: s.colEnd },
          message: `无用死平台 = (${s.id})：不承载任何奖励/机关，也不通往任何更高落脚点或出口`,
        });
      }
    }
    deadPlatformsByRoom[room.id] = dead;
  }

  return {
    envelope,
    issues,
    errors: issues.filter((i) => i.severity === 'error'),
    warnings: issues.filter((i) => i.severity === 'warning'),
    reachableRoomsByTier,
    reachableSurfacesByRoom,
    softlockedSurfacesByRoom,
    deadPlatformsByRoom,
    graphs,
  };
}
