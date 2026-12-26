import { parseRoom } from './level';
import type { LdtkEntityInstance, LdtkFieldInstance, LdtkLayerInstance, LdtkLevel, LdtkProject, MovingPlatformDef, WorldRoom } from './ldtkWorld';
import type { DroneSpawn, PatrolEnemyKind, PatrolEnemySpawn } from '../core/combat';
import type { MimicKind, MimicSpawn } from '../core/mimics';
import type {
  DropFloorDef,
  FlyingSpikeDef,
  FlyingSpikeDir,
  KillerPropDef,
  KillerPropStyle,
  PopupSpikeDef,
  PrankSpawns,
} from '../core/pranks';
import gymWarehouseRaw from './gym-warehouse.ldtk?raw';

export type GymZoneDef = Readonly<{
  id: string;
  label: string;
  desc: string;
  x: number;
  y: number;
}>;

export type GymRoomData = Readonly<{
  room: WorldRoom;
  rows: readonly string[];
  enemies: readonly PatrolEnemySpawn[];
  drones: readonly DroneSpawn[];
  mimics: readonly MimicSpawn[];
  pranks: PrankSpawns;
  zones: readonly GymZoneDef[];
}>;

export const GYM_ZONES: readonly GymZoneDef[] = Object.freeze([
  { id: 'A1', label: 'A1 单跳标尺', desc: '五格柱体与 LMD 奖励，校准单跳高度。', x: 62, y: 358 },
  { id: 'A2', label: 'A2 二段跳墙', desc: '八格高墙，右侧有阶梯回落。', x: 350, y: 358 },
  { id: 'A3', label: 'A3 低空冲刺门', desc: '四格低净空与十一格无刺深渊。', x: 542, y: 358 },
  { id: 'A4', label: 'A4 长风冲刺坑', desc: '十四格无刺深渊，练习长距离冲刺。', x: 862, y: 358 },
  { id: 'B1', label: 'B1 弹簧高台', desc: '弹簧单弹直上八格高台（130.2px）与源石。', x: 1198, y: 358 },
  { id: 'B2', label: 'B2 碎桥冲刺', desc: '七格可破坏桥面，跨越缺口。', x: 1390, y: 358 },
  { id: 'B3', label: 'B3 传送带节奏', desc: '双向传送带与两格箱体组合。', x: 1598, y: 358 },
  { id: 'B4', label: 'B4 藤蔓上升气流', desc: '藤蔓、上升气流与水平移动平台。', x: 1870, y: 358 },
  { id: 'C1', label: 'C1 源石虫下劈', desc: '两只巡逻源石虫与高台，练习下劈弹跳。', x: 2142, y: 358 },
  { id: 'T1', label: 'T1 整活坑三连', desc: '隐形砖阴人坑 + 违章吊梁 + 纸板假博士。', x: 2478, y: 358 },
  { id: 'C2', label: 'C2 无人机+自爆虫', desc: '高能自爆源石虫 + 可露希尔失控无人机弹反/下劈。', x: 2846, y: 358 },
  { id: 'T2', label: 'T2 猫里奥四连坑', desc: '塌陷地板 + 翻脸安全牌 + 诱饵突刺 + 横飞/冲天刺。', x: 3310, y: 358 },
  { id: 'C3', label: 'C3 伪装整活怪', desc: '长腿源石箱 + 逃跑假理智液 + 火箭假检查点。', x: 3790, y: 358 },
]);

const TILE = 16;
const INT_GRID_CHARS: readonly string[] = ['', '#', '=', 'B', '^', 'V', 'U', '>', '<', 'I'];

const ENTITY_CHAR_BY_IDENTIFIER: Readonly<Record<string, string>> = {
  Spawn: 'S',
  Goal: 'G',
  Elysium: 'E',
  Closure: 'C',
  Thorns: 'T',
  FakeDoctor: 'D',
  PrtsCore: 'R',
  Checkpoint: 'K',
  Originite: 'O',
  LMD: '$',
  Sanity: 'H',
  Shield: 'A',
  Spring: 'P',
  FallingTrap: 'F',
  Lamp: 'L',
};

const ENEMY_KINDS: readonly PatrolEnemyKind[] = ['slug', 'prank_slug', 'bomb_slug'];
const MIMIC_KINDS: readonly MimicKind[] = ['mimic_crate', 'runaway_sanity', 'fake_checkpoint'];
const KILLER_PROP_STYLES: readonly KillerPropStyle[] = ['safe_sign', 'lamp_bot'];
const FLYING_SPIKE_DIRS: readonly FlyingSpikeDir[] = ['left', 'right', 'up'];

function readField(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): string | number | boolean | null {
  const field = fields.find((item) => item.__identifier === identifier);
  if (!field) throw new Error(`${owner} 缺少字段：${identifier}`);
  return field.__value;
}

function readString(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): string {
  const value = readField(fields, owner, identifier);
  if (typeof value !== 'string') throw new Error(`${owner} 的 ${identifier} 必须为字符串`);
  return value;
}

function readNumber(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): number {
  const value = readField(fields, owner, identifier);
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${owner} 的 ${identifier} 必须为数字`);
  }
  return value;
}

function readBool(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): boolean {
  const value = readField(fields, owner, identifier);
  if (typeof value !== 'boolean') throw new Error(`${owner} 的 ${identifier} 必须为布尔值`);
  return value;
}

function findLayer(level: LdtkLevel, identifier: string): LdtkLayerInstance {
  const layer = level.layerInstances.find((item) => item.__identifier === identifier);
  if (!layer) throw new Error(`关卡 ${level.identifier} 缺少图层：${identifier}`);
  return layer;
}

function parseMovingPlatform(entity: LdtkEntityInstance): MovingPlatformDef {
  const owner = `MovingPlatform(${entity.iid})`;
  const axis = readString(entity.fieldInstances, owner, 'axis');
  if (axis !== 'x' && axis !== 'y') throw new Error(`${owner} 的 axis 无效：${axis}`);
  const rawPhase = readField(entity.fieldInstances, owner, 'phase');
  const phase = rawPhase === null ? 0 : readNumber(entity.fieldInstances, owner, 'phase');
  return {
    x: entity.px[0],
    y: entity.px[1],
    width: entity.width,
    axis,
    range: readNumber(entity.fieldInstances, owner, 'range'),
    speed: readNumber(entity.fieldInstances, owner, 'speed'),
    phase,
  };
}

function parseEnemyPatrol(entity: LdtkEntityInstance, index: number): PatrolEnemySpawn {
  const owner = `EnemyPatrol(${entity.iid})`;
  const kind = readString(entity.fieldInstances, owner, 'kind');
  if (!ENEMY_KINDS.includes(kind as PatrolEnemyKind)) {
    throw new Error(`${owner} 的 kind 无效：${kind}`);
  }
  const minX = readNumber(entity.fieldInstances, owner, 'patrolMinX');
  const maxX = readNumber(entity.fieldInstances, owner, 'patrolMaxX');
  if (minX > maxX) throw new Error(`${owner} 的 patrolMinX 不能大于 patrolMaxX`);
  return {
    id: `slug_${index + 1}`,
    kind: kind as PatrolEnemyKind,
    x: entity.px[0],
    y: entity.px[1],
    minX,
    maxX,
  };
}

function parseClosureDrone(entity: LdtkEntityInstance, index: number): DroneSpawn {
  const owner = `ClosureDrone(${entity.iid})`;
  const minX = readNumber(entity.fieldInstances, owner, 'patrolMinX');
  const maxX = readNumber(entity.fieldInstances, owner, 'patrolMaxX');
  if (minX > maxX) throw new Error(`${owner} 的 patrolMinX 不能大于 patrolMaxX`);
  return {
    id: `drone_${index + 1}`,
    x: entity.px[0],
    y: entity.px[1],
    minX,
    maxX,
    hoverAmp: readNumber(entity.fieldInstances, owner, 'hoverAmp'),
    fireIntervalFrames: readNumber(entity.fieldInstances, owner, 'fireIntervalFrames'),
  };
}

function parseKillerProp(entity: LdtkEntityInstance, index: number): KillerPropDef {
  const owner = `KillerProp(${entity.iid})`;
  const style = readString(entity.fieldInstances, owner, 'style');
  if (!KILLER_PROP_STYLES.includes(style as KillerPropStyle)) {
    throw new Error(`${owner} 的 style 无效：${style}`);
  }
  return {
    id: `kprop_${index + 1}`,
    x: entity.px[0],
    y: entity.px[1],
    width: entity.width,
    height: entity.height,
    style: style as KillerPropStyle,
  };
}

function parsePopupSpike(entity: LdtkEntityInstance, index: number): PopupSpikeDef {
  const owner = `PopupSpike(${entity.iid})`;
  return {
    id: `pspike_${index + 1}`,
    x: entity.px[0],
    y: entity.px[1],
    width: entity.width,
    height: entity.height,
    triggerPadX: readNumber(entity.fieldInstances, owner, 'triggerPadX'),
    triggerPadTop: readNumber(entity.fieldInstances, owner, 'triggerPadTop'),
  };
}

function parseFlyingSpike(entity: LdtkEntityInstance, index: number): FlyingSpikeDef {
  const owner = `FlyingSpike(${entity.iid})`;
  const dir = readString(entity.fieldInstances, owner, 'dir');
  if (!FLYING_SPIKE_DIRS.includes(dir as FlyingSpikeDir)) {
    throw new Error(`${owner} 的 dir 无效：${dir}`);
  }
  return {
    id: `fspike_${index + 1}`,
    x: entity.px[0],
    y: entity.px[1],
    width: entity.width,
    height: entity.height,
    dir: dir as FlyingSpikeDir,
    speed: readNumber(entity.fieldInstances, owner, 'speed'),
    triggerRect: {
      x: readNumber(entity.fieldInstances, owner, 'triggerX'),
      y: readNumber(entity.fieldInstances, owner, 'triggerY'),
      width: readNumber(entity.fieldInstances, owner, 'triggerW'),
      height: readNumber(entity.fieldInstances, owner, 'triggerH'),
    },
  };
}

function parseMimicCreature(entity: LdtkEntityInstance, index: number): MimicSpawn {
  const owner = `MimicCreature(${entity.iid})`;
  const kind = readString(entity.fieldInstances, owner, 'kind');
  if (!MIMIC_KINDS.includes(kind as MimicKind)) {
    throw new Error(`${owner} 的 kind 无效：${kind}`);
  }
  const minX = readNumber(entity.fieldInstances, owner, 'minX');
  const maxX = readNumber(entity.fieldInstances, owner, 'maxX');
  if (minX > maxX) throw new Error(`${owner} 的 minX 不能大于 maxX`);
  return {
    id: `mimic_${index + 1}`,
    kind: kind as MimicKind,
    x: entity.px[0],
    y: entity.px[1],
    minX,
    maxX,
  };
}

/**
 * 从 LDtk 1.5.3 训练场工程解析实验大仓库。
 * 训练场为单关卡，地形来自 Terrain 图层，敌人来自 Combat_Reserved 图层。
 */
export function loadGymWarehouse(raw: string = gymWarehouseRaw): GymRoomData {
  const project = JSON.parse(raw.replace(/^\uFEFF/, '')) as LdtkProject;
  if (project.jsonVersion !== '1.5.3') {
    throw new Error(`仅支持 LDtk 1.5.3 工程，当前为 ${project.jsonVersion}`);
  }
  if (!Array.isArray(project.levels)) throw new Error('LDtk 工程缺少 levels');

  const level = project.levels.find((item) => item.identifier === 'training_room');
  if (!level) throw new Error('训练场工程缺少 training_room 关卡');

  const terrainLayer = findLayer(level, 'Terrain');
  if (terrainLayer.__type !== 'IntGrid') {
    throw new Error('训练场的 Terrain 图层必须为 IntGrid');
  }
  const cols = terrainLayer.__cWid;
  const rowCount = terrainLayer.__cHei;
  if (cols <= 0 || rowCount <= 0) throw new Error('训练场网格尺寸无效');
  if (terrainLayer.intGridCsv.length !== cols * rowCount) {
    throw new Error('训练场的 intGridCsv 长度与网格尺寸不匹配');
  }

  const grid: string[][] = Array.from({ length: rowCount }, () =>
    Array.from({ length: cols }, () => '.'),
  );
  terrainLayer.intGridCsv.forEach((value, index) => {
    if (value === 0) return;
    const char = INT_GRID_CHARS[value];
    if (char === undefined) throw new Error(`训练场存在未知 IntGrid 值：${value}`);
    grid[Math.floor(index / cols)][index % cols] = char;
  });

  const entitiesLayer = findLayer(level, 'Entities');
  const movingPlatforms: MovingPlatformDef[] = [];
  for (const entity of entitiesLayer.entityInstances) {
    if (entity.__identifier === 'MovingPlatform') {
      movingPlatforms.push(parseMovingPlatform(entity));
      continue;
    }
    const char = ENTITY_CHAR_BY_IDENTIFIER[entity.__identifier];
    if (!char) throw new Error(`训练场存在未知实体：${entity.__identifier}`);
    const col = Math.round(entity.px[0] / TILE);
    const row = Math.round(entity.px[1] / TILE);
    if (row < 0 || row >= rowCount || col < 0 || col >= cols) {
      throw new Error(`训练场的实体 ${entity.__identifier} 越界`);
    }
    grid[row][col] = char;
  }

  const combatLayer = findLayer(level, 'Combat_Reserved');
  const enemies: PatrolEnemySpawn[] = [];
  const drones: DroneSpawn[] = [];
  const mimics: MimicSpawn[] = [];
  const dropFloors: DropFloorDef[] = [];
  const killerProps: KillerPropDef[] = [];
  const popupSpikes: PopupSpikeDef[] = [];
  const flyingSpikes: FlyingSpikeDef[] = [];
  for (const entity of combatLayer.entityInstances) {
    if (entity.__identifier === 'EnemyPatrol') {
      enemies.push(parseEnemyPatrol(entity, enemies.length));
      continue;
    }
    if (entity.__identifier === 'ClosureDrone') {
      drones.push(parseClosureDrone(entity, drones.length));
      continue;
    }
    if (entity.__identifier === 'MimicCreature') {
      mimics.push(parseMimicCreature(entity, mimics.length));
      continue;
    }
    if (entity.__identifier === 'DropFloor') {
      dropFloors.push({
        id: `dfloor_${dropFloors.length + 1}`,
        x: entity.px[0],
        y: entity.px[1],
        width: entity.width,
        height: entity.height,
      });
      continue;
    }
    if (entity.__identifier === 'KillerProp') {
      killerProps.push(parseKillerProp(entity, killerProps.length));
      continue;
    }
    if (entity.__identifier === 'PopupSpike') {
      popupSpikes.push(parsePopupSpike(entity, popupSpikes.length));
      continue;
    }
    if (entity.__identifier === 'FlyingSpike') {
      flyingSpikes.push(parseFlyingSpike(entity, flyingSpikes.length));
      continue;
    }
    if (entity.__identifier === 'Turret' || entity.__identifier === 'ArenaGate') continue;
    throw new Error(`训练场存在未知战斗实体：${entity.__identifier}`);
  }

  const rows = grid.map((row) => row.join(''));
  const theme = readString(level.fieldInstances, `关卡 ${level.identifier}`, 'theme');
  if (theme !== 'training') throw new Error(`训练场 theme 必须为 training：${theme}`);
  const secret = readBool(level.fieldInstances, `关卡 ${level.identifier}`, 'secret');

  const room: WorldRoom = {
    id: 'training_room',
    title: readString(level.fieldInstances, `关卡 ${level.identifier}`, 'title'),
    shortLabel: readString(level.fieldInstances, `关卡 ${level.identifier}`, 'shortLabel'),
    theme: 'training',
    gridX: readNumber(level.fieldInstances, `关卡 ${level.identifier}`, 'gridX'),
    gridY: readNumber(level.fieldInstances, `关卡 ${level.identifier}`, 'gridY'),
    gridW: readNumber(level.fieldInstances, `关卡 ${level.identifier}`, 'gridW'),
    gridH: readNumber(level.fieldInstances, `关卡 ${level.identifier}`, 'gridH'),
    hasWind: readBool(level.fieldInstances, `关卡 ${level.identifier}`, 'hasWind'),
    ...(secret ? { secret: true } : {}),
    level: parseRoom(rows),
    movingPlatforms,
    exits: [],
  };

  return {
    room,
    rows,
    enemies,
    drones,
    mimics,
    pranks: { dropFloors, killerProps, popupSpikes, flyingSpikes },
    zones: GYM_ZONES,
  };
}

export const GYM_WAREHOUSE: GymRoomData = loadGymWarehouse();
