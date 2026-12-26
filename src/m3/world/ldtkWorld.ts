import { parseRoom } from './level';
import type { Rect, RoomLevel } from './level';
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
import type { StoryTriggerKey } from '../core/story';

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

export const ROOM_IDS: readonly RoomId[] = [
  'med_corridor',
  'central_hub',
  'greenhouse',
  'signal_shaft',
  'lower_cargo',
  'closure_workshop',
  'reactor_conduit',
  'command_deck',
  'training_room',
  'pipeway',
  'sunlit_west',
  'sunlit_bow',
  'prts_core',
];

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

const ROOM_THEMES: readonly string[] = [
  'infirmary',
  'interior',
  'hangar',
  'cargo',
  'workshop',
  'pipeway',
  'command',
  'greenhouse',
  'training',
  'sunlit',
  'prts_core',
];

export type ExitSide = 'left' | 'right' | 'top' | 'bottom';

const EXIT_SIDES: readonly string[] = ['left', 'right', 'top', 'bottom'];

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
  enemies?: readonly PatrolEnemySpawn[];
  drones?: readonly DroneSpawn[];
  mimics?: readonly MimicSpawn[];
  pranks?: PrankSpawns;
}>;

export type LdtkFieldValue = string | number | boolean | null;

export type LdtkRealEditorValue =
  | Readonly<{ id: string; params: readonly (string | number | boolean | null)[] }>
  | null;

export type LdtkFieldInstance = Readonly<{
  __identifier: string;
  __type: string;
  __value: LdtkFieldValue;
  __tile: null;
  defUid: number;
  realEditorValues: readonly LdtkRealEditorValue[];
}>;

export type LdtkFieldDef = Readonly<{
  identifier: string;
  doc: string | null;
  __type: string;
  uid: number;
  type: string;
  isArray: boolean;
  canBeNull: boolean;
  arrayMinLength: number | null;
  arrayMaxLength: number | null;
  editorDisplayMode: string;
  editorDisplayScale: number;
  editorDisplayPos: string;
  editorLinkStyle: string;
  editorDisplayColor: string | null;
  editorAlwaysShow: boolean;
  editorShowInWorld: boolean;
  editorCutLongValues: boolean;
  editorTextSuffix: string | null;
  editorTextPrefix: string | null;
  useForSmartColor: boolean;
  exportToToc: boolean;
  searchable: boolean;
  min: number | null;
  max: number | null;
  regex: string | null;
  acceptFileTypes: string | null;
  defaultOverride: unknown;
  textLanguageMode: string | null;
  symmetricalRef: boolean;
  autoChainRef: boolean;
  allowOutOfLevelRef: boolean;
  allowedRefs: string;
  allowedRefsEntityUid: number | null;
  allowedRefTags: readonly string[];
  tilesetUid: number | null;
}>;

export type LdtkEntityDef = Readonly<{
  identifier: string;
  uid: number;
  tags: readonly string[];
  exportToToc: boolean;
  allowOutOfBounds: boolean;
  doc: string | null;
  width: number;
  height: number;
  resizableX: boolean;
  resizableY: boolean;
  minWidth: number | null;
  maxWidth: number | null;
  minHeight: number | null;
  maxHeight: number | null;
  keepAspectRatio: boolean;
  tileOpacity: number;
  fillOpacity: number;
  lineOpacity: number;
  hollow: boolean;
  color: string;
  renderMode: string;
  showName: boolean;
  tilesetId: number | null;
  tileRenderMode: string;
  tileRect: null;
  uiTileRect: null;
  nineSliceBorders: readonly number[];
  maxCount: number;
  limitScope: string;
  limitBehavior: string;
  pivotX: number;
  pivotY: number;
  fieldDefs: readonly LdtkFieldDef[];
}>;

export type LdtkIntGridValueDef = Readonly<{
  value: number;
  identifier: string;
  color: string;
  tile: null;
  groupUid: number;
}>;

export type LdtkLayerDef = Readonly<{
  __type: string;
  identifier: string;
  type: string;
  uid: number;
  doc: string | null;
  uiColor: string;
  gridSize: number;
  guideGridWid: number;
  guideGridHei: number;
  displayOpacity: number;
  inactiveOpacity: number;
  hideInList: boolean;
  hideFieldsWhenInactive: boolean;
  canSelectWhenInactive: boolean;
  renderInWorldView: boolean;
  pxOffsetX: number;
  pxOffsetY: number;
  parallaxFactorX: number;
  parallaxFactorY: number;
  parallaxScaling: boolean;
  requiredTags: readonly string[];
  excludedTags: readonly string[];
  autoTilesKilledByOtherLayerUid: number | null;
  uiFilterTags: readonly string[];
  useAsyncRender: boolean;
  intGridValues: readonly LdtkIntGridValueDef[];
  intGridValuesGroups: readonly unknown[];
  autoRuleGroups: readonly unknown[];
  autoSourceLayerDefUid: number | null;
  tilesetDefUid: number | null;
  tilePivotX: number;
  tilePivotY: number;
  biomeFieldUid: number | null;
}>;

export type LdtkEntityInstance = Readonly<{
  __identifier: string;
  __grid: readonly [number, number];
  __pivot: readonly [number, number];
  __tags: readonly string[];
  __tile: null;
  __smartColor: string;
  iid: string;
  width: number;
  height: number;
  defUid: number;
  px: readonly [number, number];
  fieldInstances: readonly LdtkFieldInstance[];
  __worldX: number;
  __worldY: number;
}>;

export type LdtkLayerInstance = Readonly<{
  __identifier: string;
  __type: string;
  __cWid: number;
  __cHei: number;
  __gridSize: number;
  __opacity: number;
  __pxTotalOffsetX: number;
  __pxTotalOffsetY: number;
  __tilesetDefUid: number | null;
  __tilesetRelPath: string | null;
  iid: string;
  levelId: number;
  layerDefUid: number;
  pxOffsetX: number;
  pxOffsetY: number;
  visible: boolean;
  optionalRules: readonly unknown[];
  intGridCsv: readonly number[];
  autoLayerTiles: readonly unknown[];
  seed: number;
  overrideTilesetUid: number | null;
  gridTiles: readonly unknown[];
  entityInstances: readonly LdtkEntityInstance[];
}>;

export type LdtkLevel = Readonly<{
  identifier: string;
  iid: string;
  uid: number;
  worldX: number;
  worldY: number;
  worldDepth: number;
  pxWid: number;
  pxHei: number;
  __bgColor: string;
  bgColor: string | null;
  useAutoIdentifier: boolean;
  bgRelPath: string | null;
  bgPos: null;
  bgPivotX: number;
  bgPivotY: number;
  __smartColor: string;
  __bgPos: null;
  externalRelPath: string | null;
  fieldInstances: readonly LdtkFieldInstance[];
  layerInstances: readonly LdtkLayerInstance[];
  __neighbours: readonly unknown[];
}>;

export type LdtkProject = Readonly<{
  __header__: Readonly<{
    fileType: string;
    app: string;
    doc: string;
    schema: string;
    appAuthor: string;
    appVersion: string;
    url: string;
  }>;
  iid: string;
  jsonVersion: string;
  appBuildId: number;
  nextUid: number;
  identifierStyle: string;
  toc: readonly unknown[];
  worldLayout: string;
  worldGridWidth: number;
  worldGridHeight: number;
  defaultLevelWidth: number;
  defaultLevelHeight: number;
  defaultPivotX: number;
  defaultPivotY: number;
  defaultGridSize: number;
  defaultEntityWidth: number;
  defaultEntityHeight: number;
  bgColor: string;
  defaultLevelBgColor: string;
  minifyJson: boolean;
  externalLevels: boolean;
  exportTiled: boolean;
  simplifiedExport: boolean;
  imageExportMode: string;
  exportLevelBg: boolean;
  pngFilePattern: string | null;
  backupOnSave: boolean;
  backupLimit: number;
  backupRelPath: string | null;
  levelNamePattern: string;
  tutorialDesc: string | null;
  customCommands: readonly unknown[];
  flags: readonly string[];
  worlds: readonly unknown[];
  dummyWorldIid: string;
  defs: Readonly<{
    layers: readonly LdtkLayerDef[];
    entities: readonly LdtkEntityDef[];
    tilesets: readonly unknown[];
    enums: readonly unknown[];
    externalEnums: readonly unknown[];
    levelFields: readonly LdtkFieldDef[];
  }>;
  levels: readonly LdtkLevel[];
}>;

export type LoadedLdtkWorld = Readonly<{
  rooms: Readonly<Record<RoomId, WorldRoom>>;
  rowMap: Readonly<Record<RoomId, readonly string[]>>;
}>;

const TILE = 16;
const GRID_ROWS = 27;
const WORLD_X_STEP = 920;
const WORLD_Y_STEP = 520;
const PROJECT_BG_COLOR = '#1B222C';
const DEFAULT_LEVEL_BG_COLOR = '#141A22';

const TERRAIN_VALUES: Readonly<Record<string, number>> = {
  '#': 1,
  '=': 2,
  B: 3,
  '^': 4,
  V: 5,
  U: 6,
  '>': 7,
  '<': 8,
  I: 9,
};

const INT_GRID_CHARS: readonly string[] = ['', '#', '=', 'B', '^', 'V', 'U', '>', '<', 'I'];

const INT_GRID_VALUE_DEFS: readonly LdtkIntGridValueDef[] = [
  { value: 1, identifier: 'Solid', color: '#4A5868', tile: null, groupUid: 0 },
  { value: 2, identifier: 'Platform', color: '#7BA4C7', tile: null, groupUid: 0 },
  { value: 3, identifier: 'Decoy', color: '#D98C36', tile: null, groupUid: 0 },
  { value: 4, identifier: 'Hazard', color: '#E03E4E', tile: null, groupUid: 0 },
  { value: 5, identifier: 'Vine', color: '#48B86A', tile: null, groupUid: 0 },
  { value: 6, identifier: 'Updraft', color: '#56CCF2', tile: null, groupUid: 0 },
  { value: 7, identifier: 'ConveyorRight', color: '#F2C94C', tile: null, groupUid: 0 },
  { value: 8, identifier: 'ConveyorLeft', color: '#F2994A', tile: null, groupUid: 0 },
  { value: 9, identifier: 'Invisible', color: '#B388FF', tile: null, groupUid: 0 },
];

type FieldDefSpec = Readonly<{
  identifier: string;
  uid: number;
  type: 'F_String' | 'F_Int' | 'F_Float' | 'F_Bool';
  canBeNull?: boolean;
}>;

const FIELD_INSTANCE_TYPES: Readonly<Record<FieldDefSpec['type'], string>> = {
  F_String: 'String',
  F_Int: 'Int',
  F_Float: 'Float',
  F_Bool: 'Bool',
};

function makeFieldDef(spec: FieldDefSpec): LdtkFieldDef {
  return {
    identifier: spec.identifier,
    doc: null,
    __type: FIELD_INSTANCE_TYPES[spec.type],
    uid: spec.uid,
    type: spec.type,
    isArray: false,
    canBeNull: spec.canBeNull ?? false,
    arrayMinLength: null,
    arrayMaxLength: null,
    editorDisplayMode: 'NameAndValue',
    editorDisplayScale: 1,
    editorDisplayPos: 'Above',
    editorLinkStyle: 'StraightArrow',
    editorDisplayColor: null,
    editorAlwaysShow: false,
    editorShowInWorld: true,
    editorCutLongValues: true,
    editorTextSuffix: null,
    editorTextPrefix: null,
    useForSmartColor: false,
    exportToToc: false,
    searchable: false,
    min: null,
    max: null,
    regex: null,
    acceptFileTypes: null,
    defaultOverride: null,
    textLanguageMode: null,
    symmetricalRef: false,
    autoChainRef: false,
    allowOutOfLevelRef: true,
    allowedRefs: 'OnlySame',
    allowedRefsEntityUid: null,
    allowedRefTags: [],
    tilesetUid: null,
  };
}

function makeFieldInstance(def: LdtkFieldDef, value: LdtkFieldValue): LdtkFieldInstance {
  let realEditorValues: readonly LdtkRealEditorValue[] = [];
  if (value !== null) {
    if (def.__type === 'String') realEditorValues = [{ id: 'V_String', params: [String(value)] }];
    else if (def.__type === 'Int') realEditorValues = [{ id: 'V_Int', params: [Number(value)] }];
    else if (def.__type === 'Float') realEditorValues = [{ id: 'V_Float', params: [Number(value)] }];
    else realEditorValues = [{ id: 'V_Bool', params: [Boolean(value)] }];
  }
  return {
    __identifier: def.identifier,
    __type: def.__type,
    __value: value,
    __tile: null,
    defUid: def.uid,
    realEditorValues,
  };
}

function findFieldDef(defs: readonly LdtkFieldDef[], identifier: string): LdtkFieldDef {
  const def = defs.find((item) => item.identifier === identifier);
  if (!def) throw new Error(`缺少字段定义：${identifier}`);
  return def;
}

const MOVING_PLATFORM_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'axis', uid: 30, type: 'F_String' }),
  makeFieldDef({ identifier: 'range', uid: 31, type: 'F_Int' }),
  makeFieldDef({ identifier: 'speed', uid: 32, type: 'F_Float' }),
  makeFieldDef({ identifier: 'phase', uid: 33, type: 'F_Float' }),
];

const EXIT_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'exitId', uid: 34, type: 'F_String' }),
  makeFieldDef({ identifier: 'side', uid: 35, type: 'F_String' }),
  makeFieldDef({ identifier: 'targetRoom', uid: 36, type: 'F_String' }),
  makeFieldDef({ identifier: 'targetSpawnX', uid: 37, type: 'F_Int' }),
  makeFieldDef({ identifier: 'targetSpawnY', uid: 38, type: 'F_Int' }),
  makeFieldDef({ identifier: 'hint', uid: 39, type: 'F_String', canBeNull: true }),
  makeFieldDef({ identifier: 'requiresDash', uid: 40, type: 'F_Bool' }),
  makeFieldDef({ identifier: 'hidden', uid: 41, type: 'F_Bool' }),
];

const LEVEL_FIELD_SPECS: readonly FieldDefSpec[] = [
  { identifier: 'title', uid: 50, type: 'F_String' },
  { identifier: 'shortLabel', uid: 51, type: 'F_String' },
  { identifier: 'theme', uid: 52, type: 'F_String' },
  { identifier: 'gridX', uid: 53, type: 'F_Int' },
  { identifier: 'gridY', uid: 54, type: 'F_Int' },
  { identifier: 'gridW', uid: 55, type: 'F_Int' },
  { identifier: 'gridH', uid: 56, type: 'F_Int' },
  { identifier: 'hasWind', uid: 57, type: 'F_Bool' },
  { identifier: 'secret', uid: 58, type: 'F_Bool' },
  { identifier: 'enterStory', uid: 59, type: 'F_String', canBeNull: true },
];
const LEVEL_FIELD_DEFS: readonly LdtkFieldDef[] = LEVEL_FIELD_SPECS.map(makeFieldDef);

type SingleTileEntitySpec = Readonly<{ char: string; identifier: string; uid: number; color: string }>;

const SINGLE_TILE_ENTITIES: readonly SingleTileEntitySpec[] = [
  { char: 'S', identifier: 'Spawn', uid: 10, color: '#4ADE80' },
  { char: 'G', identifier: 'Goal', uid: 11, color: '#F2C94C' },
  { char: 'E', identifier: 'Elysium', uid: 12, color: '#38B6FF' },
  { char: 'C', identifier: 'Closure', uid: 13, color: '#C084FC' },
  { char: 'T', identifier: 'Thorns', uid: 14, color: '#F97316' },
  { char: 'D', identifier: 'FakeDoctor', uid: 15, color: '#FB7185' },
  { char: 'R', identifier: 'PrtsCore', uid: 16, color: '#E85D75' },
  { char: 'K', identifier: 'Checkpoint', uid: 17, color: '#22C55E' },
  { char: 'O', identifier: 'Originite', uid: 18, color: '#FFD802' },
  { char: '$', identifier: 'LMD', uid: 19, color: '#7DD3FC' },
  { char: 'H', identifier: 'Sanity', uid: 20, color: '#34D399' },
  { char: 'A', identifier: 'Shield', uid: 21, color: '#60A5FA' },
  { char: 'P', identifier: 'Spring', uid: 22, color: '#EAB308' },
  { char: 'F', identifier: 'FallingTrap', uid: 23, color: '#FB7185' },
  { char: 'L', identifier: 'Lamp', uid: 24, color: '#FEF08A' },
];

type EntityDefSpec = Readonly<{
  identifier: string;
  uid: number;
  width: number;
  height: number;
  color: string;
  tags?: readonly string[];
  resizableX?: boolean;
  resizableY?: boolean;
  fieldDefs?: readonly LdtkFieldDef[];
}>;

function makeEntityDef(spec: EntityDefSpec): LdtkEntityDef {
  return {
    identifier: spec.identifier,
    uid: spec.uid,
    tags: spec.tags ?? [],
    exportToToc: false,
    allowOutOfBounds: false,
    doc: null,
    width: spec.width,
    height: spec.height,
    resizableX: spec.resizableX ?? false,
    resizableY: spec.resizableY ?? false,
    minWidth: null,
    maxWidth: null,
    minHeight: null,
    maxHeight: null,
    keepAspectRatio: false,
    tileOpacity: 1,
    fillOpacity: 0.34,
    lineOpacity: 0.77,
    hollow: false,
    color: spec.color,
    renderMode: 'Rectangle',
    showName: true,
    tilesetId: null,
    tileRenderMode: 'FitInside',
    tileRect: null,
    uiTileRect: null,
    nineSliceBorders: [],
    maxCount: 0,
    limitScope: 'PerLevel',
    limitBehavior: 'MoveLastOne',
    pivotX: 0,
    pivotY: 0,
    fieldDefs: spec.fieldDefs ?? [],
  };
}

const SINGLE_TILE_ENTITY_DEFS: readonly LdtkEntityDef[] = SINGLE_TILE_ENTITIES.map((spec) =>
  makeEntityDef({ identifier: spec.identifier, uid: spec.uid, width: TILE, height: TILE, color: spec.color }),
);

const MOVING_PLATFORM_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'MovingPlatform',
  uid: 25,
  width: 64,
  height: TILE,
  color: '#F2C94C',
  resizableX: true,
  resizableY: false,
  fieldDefs: MOVING_PLATFORM_FIELD_DEFS,
});

const EXIT_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'Exit',
  uid: 26,
  width: TILE,
  height: 48,
  color: '#4ADE80',
  resizableX: true,
  resizableY: true,
  fieldDefs: EXIT_FIELD_DEFS,
});

const ENEMY_PATROL_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'kind', uid: 42, type: 'F_String' }),
  makeFieldDef({ identifier: 'patrolMinX', uid: 43, type: 'F_Int' }),
  makeFieldDef({ identifier: 'patrolMaxX', uid: 44, type: 'F_Int' }),
];

const CLOSURE_DRONE_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'patrolMinX', uid: 61, type: 'F_Int' }),
  makeFieldDef({ identifier: 'patrolMaxX', uid: 62, type: 'F_Int' }),
  makeFieldDef({ identifier: 'hoverAmp', uid: 63, type: 'F_Int' }),
  makeFieldDef({ identifier: 'fireIntervalFrames', uid: 64, type: 'F_Int' }),
];

const KILLER_PROP_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'style', uid: 67, type: 'F_String' }),
];

const POPUP_SPIKE_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'triggerPadX', uid: 69, type: 'F_Int' }),
  makeFieldDef({ identifier: 'triggerPadTop', uid: 70, type: 'F_Int' }),
];

const FLYING_SPIKE_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'dir', uid: 72, type: 'F_String' }),
  makeFieldDef({ identifier: 'speed', uid: 73, type: 'F_Int' }),
  makeFieldDef({ identifier: 'triggerX', uid: 74, type: 'F_Int' }),
  makeFieldDef({ identifier: 'triggerY', uid: 75, type: 'F_Int' }),
  makeFieldDef({ identifier: 'triggerW', uid: 76, type: 'F_Int' }),
  makeFieldDef({ identifier: 'triggerH', uid: 77, type: 'F_Int' }),
];

const MIMIC_FIELD_DEFS: readonly LdtkFieldDef[] = [
  makeFieldDef({ identifier: 'kind', uid: 79, type: 'F_String' }),
  makeFieldDef({ identifier: 'minX', uid: 80, type: 'F_Int' }),
  makeFieldDef({ identifier: 'maxX', uid: 81, type: 'F_Int' }),
];

const ENEMY_PATROL_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'EnemyPatrol',
  uid: 27,
  width: TILE,
  height: TILE,
  color: '#E85D75',
  tags: ['combat'],
  fieldDefs: ENEMY_PATROL_FIELD_DEFS,
});

const CLOSURE_DRONE_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'ClosureDrone',
  uid: 60,
  width: 26,
  height: 18,
  color: '#38BDF8',
  tags: ['combat'],
  fieldDefs: CLOSURE_DRONE_FIELD_DEFS,
});

const DROP_FLOOR_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'DropFloor',
  uid: 65,
  width: 48,
  height: TILE,
  color: '#F59E0B',
  tags: ['prank'],
  resizableX: true,
});

const KILLER_PROP_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'KillerProp',
  uid: 66,
  width: 24,
  height: 20,
  color: '#4ADE80',
  tags: ['prank'],
  fieldDefs: KILLER_PROP_FIELD_DEFS,
});

const POPUP_SPIKE_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'PopupSpike',
  uid: 68,
  width: 32,
  height: TILE,
  color: '#FB7185',
  tags: ['prank'],
  resizableX: true,
  fieldDefs: POPUP_SPIKE_FIELD_DEFS,
});

const FLYING_SPIKE_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'FlyingSpike',
  uid: 71,
  width: TILE,
  height: TILE,
  color: '#EF4444',
  tags: ['prank'],
  fieldDefs: FLYING_SPIKE_FIELD_DEFS,
});

const MIMIC_ENTITY_DEF: LdtkEntityDef = makeEntityDef({
  identifier: 'MimicCreature',
  uid: 78,
  width: 20,
  height: 20,
  color: '#FBBF24',
  tags: ['combat', 'prank'],
  fieldDefs: MIMIC_FIELD_DEFS,
});

const COMBAT_ENTITY_DEFS: readonly LdtkEntityDef[] = [
  ENEMY_PATROL_ENTITY_DEF,
  makeEntityDef({ identifier: 'Turret', uid: 28, width: TILE, height: TILE, color: '#E85D75', tags: ['combat'] }),
  makeEntityDef({ identifier: 'ArenaGate', uid: 29, width: TILE, height: TILE, color: '#E85D75', tags: ['combat'] }),
  CLOSURE_DRONE_ENTITY_DEF,
  DROP_FLOOR_ENTITY_DEF,
  KILLER_PROP_ENTITY_DEF,
  POPUP_SPIKE_ENTITY_DEF,
  FLYING_SPIKE_ENTITY_DEF,
  MIMIC_ENTITY_DEF,
];

const ALL_ENTITY_DEFS: readonly LdtkEntityDef[] = [
  ...SINGLE_TILE_ENTITY_DEFS,
  MOVING_PLATFORM_ENTITY_DEF,
  EXIT_ENTITY_DEF,
  ...COMBAT_ENTITY_DEFS,
];

function findSingleTileDef(char: string): LdtkEntityDef | undefined {
  const index = SINGLE_TILE_ENTITIES.findIndex((spec) => spec.char === char);
  return index >= 0 ? SINGLE_TILE_ENTITY_DEFS[index] : undefined;
}

function findSingleTileSpecByIdentifier(identifier: string): SingleTileEntitySpec | undefined {
  return SINGLE_TILE_ENTITIES.find((spec) => spec.identifier === identifier);
}

function makeLayerDef(params: {
  uid: number;
  identifier: string;
  type: 'Entities' | 'IntGrid';
  uiColor: string;
  hideFieldsWhenInactive: boolean;
  intGridValues: readonly LdtkIntGridValueDef[];
}): LdtkLayerDef {
  return {
    __type: params.type,
    identifier: params.identifier,
    type: params.type,
    uid: params.uid,
    doc: null,
    uiColor: params.uiColor,
    gridSize: TILE,
    guideGridWid: 0,
    guideGridHei: 0,
    displayOpacity: 1,
    inactiveOpacity: 1,
    hideInList: false,
    hideFieldsWhenInactive: params.hideFieldsWhenInactive,
    canSelectWhenInactive: true,
    renderInWorldView: true,
    pxOffsetX: 0,
    pxOffsetY: 0,
    parallaxFactorX: 0,
    parallaxFactorY: 0,
    parallaxScaling: true,
    requiredTags: [],
    excludedTags: [],
    autoTilesKilledByOtherLayerUid: null,
    uiFilterTags: [],
    useAsyncRender: false,
    intGridValues: params.intGridValues,
    intGridValuesGroups: [],
    autoRuleGroups: [],
    autoSourceLayerDefUid: null,
    tilesetDefUid: null,
    tilePivotX: 0,
    tilePivotY: 0,
    biomeFieldUid: null,
  };
}

const COMBAT_LAYER_DEF: LdtkLayerDef = makeLayerDef({
  uid: 3,
  identifier: 'Combat_Reserved',
  type: 'Entities',
  uiColor: '#E85D75',
  hideFieldsWhenInactive: true,
  intGridValues: [],
});

const ENTITIES_LAYER_DEF: LdtkLayerDef = makeLayerDef({
  uid: 2,
  identifier: 'Entities',
  type: 'Entities',
  uiColor: '#38B6FF',
  hideFieldsWhenInactive: false,
  intGridValues: [],
});

const TERRAIN_LAYER_DEF: LdtkLayerDef = makeLayerDef({
  uid: 1,
  identifier: 'Terrain',
  type: 'IntGrid',
  uiColor: '#63707E',
  hideFieldsWhenInactive: true,
  intGridValues: INT_GRID_VALUE_DEFS,
});

const LAYER_DEFS: readonly LdtkLayerDef[] = [COMBAT_LAYER_DEF, ENTITIES_LAYER_DEF, TERRAIN_LAYER_DEF];

function fnvHash(text: string, initial: number): number {
  let hash = initial >>> 0;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function deterministicIid(seed: string): string {
  const a = fnvHash(seed, 0x811c9dc5);
  const b = fnvHash(seed, 0x9e3779b9);
  const hex = `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`.slice(0, 12);
  return `00000000-0000-4000-8000-${hex}`;
}

function stableSeed(seed: string): number {
  return fnvHash(seed, 0x165667b1) % 1_000_000;
}

function makeEntityInstance(params: {
  def: LdtkEntityDef;
  x: number;
  y: number;
  width: number;
  height: number;
  fields: readonly LdtkFieldInstance[];
  worldX: number;
  worldY: number;
  iidSeed: string;
}): LdtkEntityInstance {
  const { def, x, y, width, height, fields, worldX, worldY, iidSeed } = params;
  return {
    __identifier: def.identifier,
    __grid: [Math.round(x / TILE), Math.round(y / TILE)],
    __pivot: [def.pivotX, def.pivotY],
    __tags: def.tags,
    __tile: null,
    __smartColor: def.color,
    iid: deterministicIid(iidSeed),
    width,
    height,
    defUid: def.uid,
    px: [x, y],
    fieldInstances: fields,
    __worldX: worldX + x,
    __worldY: worldY + y,
  };
}

function makeLayerInstance(params: {
  def: LdtkLayerDef;
  levelId: number;
  cols: number;
  rows: number;
  iidSeed: string;
  intGridCsv: readonly number[];
  entityInstances: readonly LdtkEntityInstance[];
}): LdtkLayerInstance {
  const { def, levelId, cols, rows, iidSeed, intGridCsv, entityInstances } = params;
  return {
    __identifier: def.identifier,
    __type: def.type,
    __cWid: cols,
    __cHei: rows,
    __gridSize: TILE,
    __opacity: 1,
    __pxTotalOffsetX: 0,
    __pxTotalOffsetY: 0,
    __tilesetDefUid: null,
    __tilesetRelPath: null,
    iid: deterministicIid(iidSeed),
    levelId,
    layerDefUid: def.uid,
    pxOffsetX: 0,
    pxOffsetY: 0,
    visible: true,
    optionalRules: [],
    intGridCsv,
    autoLayerTiles: [],
    seed: stableSeed(iidSeed),
    overrideTilesetUid: null,
    gridTiles: [],
    entityInstances,
  };
}

function serializeRoom(room: WorldRoom, rows: readonly string[]): LdtkLevel {
  const roomIdx = ROOM_IDS.indexOf(room.id);
  if (roomIdx < 0) throw new Error(`未知房间：${room.id}`);
  // LDtk 工程全局共享 UID 序列：图层 1..3，实体 10..29，字段 30..59，关卡从 100 起避免冲突
  const levelUid = 100 + roomIdx;
  if (rows.length !== GRID_ROWS) throw new Error(`房间 ${room.id} 行数必须为 ${GRID_ROWS}`);
  const cols = rows[0]?.length ?? 0;
  if (cols === 0 || rows.some((row) => row.length !== cols)) {
    throw new Error(`房间 ${room.id} 网格必须为 ${cols} 列等宽行`);
  }

  const worldX = room.gridX * WORLD_X_STEP;
  const worldY = room.gridY * WORLD_Y_STEP;
  const intGridCsv: number[] = [];
  const entityInstances: LdtkEntityInstance[] = [];

  for (let row = 0; row < rows.length; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const char = rows[row][col];
      if (char === '.') {
        intGridCsv.push(0);
        continue;
      }
      const terrainValue = TERRAIN_VALUES[char];
      if (terrainValue !== undefined) {
        intGridCsv.push(terrainValue);
        continue;
      }
      const def = findSingleTileDef(char);
      if (!def) throw new Error(`房间 ${room.id} 存在未映射字符：${char} (${col}, ${row})`);
      intGridCsv.push(0);
      entityInstances.push(
        makeEntityInstance({
          def,
          x: col * TILE,
          y: row * TILE,
          width: TILE,
          height: TILE,
          fields: [],
          worldX,
          worldY,
          iidSeed: `entity:${room.id}:tile:${col}:${row}`,
        }),
      );
    }
  }

  room.movingPlatforms.forEach((platform, index) => {
    const fields = [
      makeFieldInstance(findFieldDef(MOVING_PLATFORM_FIELD_DEFS, 'axis'), platform.axis),
      makeFieldInstance(findFieldDef(MOVING_PLATFORM_FIELD_DEFS, 'range'), platform.range),
      makeFieldInstance(findFieldDef(MOVING_PLATFORM_FIELD_DEFS, 'speed'), platform.speed),
      makeFieldInstance(findFieldDef(MOVING_PLATFORM_FIELD_DEFS, 'phase'), platform.phase ?? 0),
    ];
    entityInstances.push(
      makeEntityInstance({
        def: MOVING_PLATFORM_ENTITY_DEF,
        x: platform.x,
        y: platform.y,
        width: platform.width,
        height: TILE,
        fields,
        worldX,
        worldY,
        iidSeed: `entity:${room.id}:movingPlatform:${index}`,
      }),
    );
  });

  room.exits.forEach((exit, index) => {
    const fields = [
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'exitId'), exit.id),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'side'), exit.side),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'targetRoom'), exit.targetRoom),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'targetSpawnX'), exit.targetSpawn.x),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'targetSpawnY'), exit.targetSpawn.y),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'hint'), exit.hint ?? null),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'requiresDash'), exit.requiresDash ?? false),
      makeFieldInstance(findFieldDef(EXIT_FIELD_DEFS, 'hidden'), exit.hidden ?? false),
    ];
    entityInstances.push(
      makeEntityInstance({
        def: EXIT_ENTITY_DEF,
        x: exit.zone.x,
        y: exit.zone.y,
        width: exit.zone.width,
        height: exit.zone.height,
        fields,
        worldX,
        worldY,
        iidSeed: `entity:${room.id}:exit:${index}`,
      }),
    );
  });

  const fieldInstances: LdtkFieldInstance[] = [
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'title'), room.title),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'shortLabel'), room.shortLabel),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'theme'), room.theme),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'gridX'), room.gridX),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'gridY'), room.gridY),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'gridW'), room.gridW),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'gridH'), room.gridH),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'hasWind'), room.hasWind),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'secret'), room.secret ?? false),
    makeFieldInstance(findFieldDef(LEVEL_FIELD_DEFS, 'enterStory'), room.enterStory ?? null),
  ];

  const combatInstances: LdtkEntityInstance[] = [];
  (room.enemies ?? []).forEach((enemy, index) => {
    combatInstances.push(
      makeEntityInstance({
        def: ENEMY_PATROL_ENTITY_DEF,
        x: enemy.x,
        y: enemy.y,
        width: TILE,
        height: TILE,
        fields: [
          makeFieldInstance(findFieldDef(ENEMY_PATROL_FIELD_DEFS, 'kind'), enemy.kind),
          makeFieldInstance(findFieldDef(ENEMY_PATROL_FIELD_DEFS, 'patrolMinX'), enemy.minX),
          makeFieldInstance(findFieldDef(ENEMY_PATROL_FIELD_DEFS, 'patrolMaxX'), enemy.maxX),
        ],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:enemy:${index}`,
      }),
    );
  });
  (room.drones ?? []).forEach((drone, index) => {
    combatInstances.push(
      makeEntityInstance({
        def: CLOSURE_DRONE_ENTITY_DEF,
        x: drone.x,
        y: drone.y,
        width: 26,
        height: 18,
        fields: [
          makeFieldInstance(findFieldDef(CLOSURE_DRONE_FIELD_DEFS, 'patrolMinX'), drone.minX),
          makeFieldInstance(findFieldDef(CLOSURE_DRONE_FIELD_DEFS, 'patrolMaxX'), drone.maxX),
          makeFieldInstance(findFieldDef(CLOSURE_DRONE_FIELD_DEFS, 'hoverAmp'), drone.hoverAmp ?? 10),
          makeFieldInstance(findFieldDef(CLOSURE_DRONE_FIELD_DEFS, 'fireIntervalFrames'), drone.fireIntervalFrames ?? 95),
        ],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:drone:${index}`,
      }),
    );
  });
  (room.mimics ?? []).forEach((mimic, index) => {
    const dim = mimic.kind === 'mimic_crate'
      ? { w: 20, h: 20 }
      : mimic.kind === 'runaway_sanity' ? { w: 16, h: 18 } : { w: 18, h: 32 };
    combatInstances.push(
      makeEntityInstance({
        def: MIMIC_ENTITY_DEF,
        x: mimic.x,
        y: mimic.y,
        width: dim.w,
        height: dim.h,
        fields: [
          makeFieldInstance(findFieldDef(MIMIC_FIELD_DEFS, 'kind'), mimic.kind),
          makeFieldInstance(findFieldDef(MIMIC_FIELD_DEFS, 'minX'), mimic.minX),
          makeFieldInstance(findFieldDef(MIMIC_FIELD_DEFS, 'maxX'), mimic.maxX),
        ],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:mimic:${index}`,
      }),
    );
  });
  (room.pranks?.dropFloors ?? []).forEach((floor, index) => {
    combatInstances.push(
      makeEntityInstance({
        def: DROP_FLOOR_ENTITY_DEF,
        x: floor.x,
        y: floor.y,
        width: floor.width,
        height: floor.height,
        fields: [],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:dropFloor:${index}`,
      }),
    );
  });
  (room.pranks?.killerProps ?? []).forEach((prop, index) => {
    combatInstances.push(
      makeEntityInstance({
        def: KILLER_PROP_ENTITY_DEF,
        x: prop.x,
        y: prop.y,
        width: prop.width,
        height: prop.height,
        fields: [makeFieldInstance(findFieldDef(KILLER_PROP_FIELD_DEFS, 'style'), prop.style)],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:killerProp:${index}`,
      }),
    );
  });
  (room.pranks?.popupSpikes ?? []).forEach((spike, index) => {
    combatInstances.push(
      makeEntityInstance({
        def: POPUP_SPIKE_ENTITY_DEF,
        x: spike.x,
        y: spike.y,
        width: spike.width,
        height: spike.height,
        fields: [
          makeFieldInstance(findFieldDef(POPUP_SPIKE_FIELD_DEFS, 'triggerPadX'), spike.triggerPadX ?? 14),
          makeFieldInstance(findFieldDef(POPUP_SPIKE_FIELD_DEFS, 'triggerPadTop'), spike.triggerPadTop ?? 28),
        ],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:popupSpike:${index}`,
      }),
    );
  });
  (room.pranks?.flyingSpikes ?? []).forEach((spike, index) => {
    combatInstances.push(
      makeEntityInstance({
        def: FLYING_SPIKE_ENTITY_DEF,
        x: spike.x,
        y: spike.y,
        width: spike.width,
        height: spike.height,
        fields: [
          makeFieldInstance(findFieldDef(FLYING_SPIKE_FIELD_DEFS, 'dir'), spike.dir),
          makeFieldInstance(findFieldDef(FLYING_SPIKE_FIELD_DEFS, 'speed'), spike.speed ?? 340),
          makeFieldInstance(findFieldDef(FLYING_SPIKE_FIELD_DEFS, 'triggerX'), spike.triggerRect.x),
          makeFieldInstance(findFieldDef(FLYING_SPIKE_FIELD_DEFS, 'triggerY'), spike.triggerRect.y),
          makeFieldInstance(findFieldDef(FLYING_SPIKE_FIELD_DEFS, 'triggerW'), spike.triggerRect.width),
          makeFieldInstance(findFieldDef(FLYING_SPIKE_FIELD_DEFS, 'triggerH'), spike.triggerRect.height),
        ],
        worldX,
        worldY,
        iidSeed: `combat:${room.id}:flyingSpike:${index}`,
      }),
    );
  });

  const layerInstances: LdtkLayerInstance[] = [
    makeLayerInstance({
      def: COMBAT_LAYER_DEF,
      levelId: levelUid,
      cols,
      rows: GRID_ROWS,
      iidSeed: `layer:${room.id}:combat`,
      intGridCsv: [],
      entityInstances: combatInstances,
    }),
    makeLayerInstance({
      def: ENTITIES_LAYER_DEF,
      levelId: levelUid,
      cols,
      rows: GRID_ROWS,
      iidSeed: `layer:${room.id}:entities`,
      intGridCsv: [],
      entityInstances,
    }),
    makeLayerInstance({
      def: TERRAIN_LAYER_DEF,
      levelId: levelUid,
      cols,
      rows: GRID_ROWS,
      iidSeed: `layer:${room.id}:terrain`,
      intGridCsv,
      entityInstances: [],
    }),
  ];

  return {
    identifier: room.id,
    iid: deterministicIid(`level:${room.id}`),
    uid: levelUid,
    worldX,
    worldY,
    worldDepth: 0,
    pxWid: cols * TILE,
    pxHei: GRID_ROWS * TILE,
    __bgColor: DEFAULT_LEVEL_BG_COLOR,
    bgColor: null,
    useAutoIdentifier: false,
    bgRelPath: null,
    bgPos: null,
    bgPivotX: 0.5,
    bgPivotY: 0.5,
    __smartColor: '#919B9E',
    __bgPos: null,
    externalRelPath: null,
    fieldInstances,
    layerInstances,
    __neighbours: [],
  };
}

export function serializeWorldToLdtk(
  rooms: readonly WorldRoom[],
  rowMap: Readonly<Record<RoomId, readonly string[]>>,
): LdtkProject {
  const levels = rooms.map((room) => serializeRoom(room, rowMap[room.id]));
  return {
    __header__: {
      fileType: 'LDtk Project JSON',
      app: 'LDtk',
      doc: 'https://ldtk.io/json',
      schema: 'https://ldtk.io/files/JSON_SCHEMA.json',
      appAuthor: "Sebastien 'deepnight' Benard",
      appVersion: '1.5.3',
      url: 'https://ldtk.io',
    },
    iid: deterministicIid('project'),
    jsonVersion: '1.5.3',
    appBuildId: 473702,
    nextUid: 200,
    identifierStyle: 'Free',
    toc: [],
    worldLayout: 'Free',
    worldGridWidth: 256,
    worldGridHeight: 256,
    defaultLevelWidth: 1664,
    defaultLevelHeight: 432,
    defaultPivotX: 0,
    defaultPivotY: 0,
    defaultGridSize: TILE,
    defaultEntityWidth: TILE,
    defaultEntityHeight: TILE,
    bgColor: PROJECT_BG_COLOR,
    defaultLevelBgColor: DEFAULT_LEVEL_BG_COLOR,
    minifyJson: false,
    externalLevels: false,
    exportTiled: false,
    simplifiedExport: false,
    imageExportMode: 'None',
    exportLevelBg: true,
    pngFilePattern: null,
    backupOnSave: true,
    backupLimit: 10,
    backupRelPath: null,
    levelNamePattern: 'Level_%idx',
    tutorialDesc: null,
    customCommands: [],
    flags: [],
    worlds: [],
    dummyWorldIid: deterministicIid('world'),
    defs: {
      layers: LAYER_DEFS,
      entities: ALL_ENTITY_DEFS,
      tilesets: [],
      enums: [],
      externalEnums: [],
      levelFields: LEVEL_FIELD_DEFS,
    },
    levels,
  };
}

function findLayer(level: LdtkLevel, identifier: string): LdtkLayerInstance {
  const layer = level.layerInstances.find((item) => item.__identifier === identifier);
  if (!layer) throw new Error(`LDtk 关卡 ${level.identifier} 缺少图层 ${identifier}`);
  return layer;
}

function requireField(
  fields: readonly LdtkFieldInstance[],
  owner: string,
  identifier: string,
): LdtkFieldValue {
  const field = fields.find((item) => item.__identifier === identifier);
  if (!field) throw new Error(`${owner} 缺少字段 ${identifier}`);
  return field.__value;
}

function requireString(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): string {
  const value = requireField(fields, owner, identifier);
  if (typeof value !== 'string') throw new Error(`${owner} 字段 ${identifier} 必须为字符串`);
  return value;
}

function requireNumber(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): number {
  const value = requireField(fields, owner, identifier);
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${owner} 字段 ${identifier} 必须为数字`);
  }
  return value;
}

function requireBool(fields: readonly LdtkFieldInstance[], owner: string, identifier: string): boolean {
  const value = requireField(fields, owner, identifier);
  if (typeof value !== 'boolean') throw new Error(`${owner} 字段 ${identifier} 必须为布尔值`);
  return value;
}

function parseMovingPlatform(entity: LdtkEntityInstance): MovingPlatform {
  const owner = `MovingPlatform(${entity.iid})`;
  const axis = requireString(entity.fieldInstances, owner, 'axis');
  if (axis !== 'x' && axis !== 'y') throw new Error(`${owner} 的 axis 无效：${axis}`);
  const rawPhase = requireField(entity.fieldInstances, owner, 'phase');
  const phase = rawPhase === null ? 0 : requireNumber(entity.fieldInstances, owner, 'phase');
  return {
    x: entity.px[0],
    y: entity.px[1],
    width: entity.width,
    axis,
    range: requireNumber(entity.fieldInstances, owner, 'range'),
    speed: requireNumber(entity.fieldInstances, owner, 'speed'),
    phase,
  };
}

function parseExit(entity: LdtkEntityInstance): RoomExit {
  const owner = `Exit(${entity.iid})`;
  const id = requireString(entity.fieldInstances, owner, 'exitId');
  const side = requireString(entity.fieldInstances, owner, 'side');
  if (!EXIT_SIDES.includes(side)) throw new Error(`${owner} 的 side 无效：${side}`);
  const targetRoom = requireString(entity.fieldInstances, owner, 'targetRoom');
  if (!ROOM_IDS.includes(targetRoom as RoomId)) {
    throw new Error(`${owner} 的 targetRoom 无效：${targetRoom}`);
  }
  const hint = requireField(entity.fieldInstances, owner, 'hint');
  if (hint !== null && typeof hint !== 'string') throw new Error(`${owner} 的 hint 必须为字符串或 null`);
  const cleanHint = typeof hint === 'string' && hint.trim().length > 0 ? hint : undefined;
  const requiresDash = requireBool(entity.fieldInstances, owner, 'requiresDash');
  const hidden = requireBool(entity.fieldInstances, owner, 'hidden');
  return {
    id,
    side: side as ExitSide,
    zone: { x: entity.px[0], y: entity.px[1], width: entity.width, height: entity.height },
    targetRoom: targetRoom as RoomId,
    targetSpawn: {
      x: requireNumber(entity.fieldInstances, owner, 'targetSpawnX'),
      y: requireNumber(entity.fieldInstances, owner, 'targetSpawnY'),
    },
    ...(cleanHint ? { hint: cleanHint } : {}),
    ...(requiresDash ? { requiresDash: true } : {}),
    ...(hidden ? { hidden: true } : {}),
  };
}

const ENEMY_KINDS: readonly PatrolEnemyKind[] = ['slug', 'prank_slug', 'bomb_slug'];
const MIMIC_KINDS: readonly MimicKind[] = ['mimic_crate', 'runaway_sanity', 'fake_checkpoint'];
const KILLER_PROP_STYLES: readonly KillerPropStyle[] = ['safe_sign', 'lamp_bot'];
const FLYING_SPIKE_DIRS: readonly FlyingSpikeDir[] = ['left', 'right', 'up'];

function parseCombatLayer(roomId: RoomId, layer: LdtkLayerInstance): {
  enemies: PatrolEnemySpawn[];
  drones: DroneSpawn[];
  mimics: MimicSpawn[];
  pranks: PrankSpawns;
} {
  const enemies: PatrolEnemySpawn[] = [];
  const drones: DroneSpawn[] = [];
  const mimics: MimicSpawn[] = [];
  const dropFloors: DropFloorDef[] = [];
  const killerProps: KillerPropDef[] = [];
  const popupSpikes: PopupSpikeDef[] = [];
  const flyingSpikes: FlyingSpikeDef[] = [];

  for (const entity of layer.entityInstances) {
    const owner = `${roomId}:${entity.__identifier}(${entity.iid})`;
    if (entity.__identifier === 'EnemyPatrol') {
      const kind = requireString(entity.fieldInstances, owner, 'kind');
      if (!ENEMY_KINDS.includes(kind as PatrolEnemyKind)) throw new Error(`${owner} kind 无效：${kind}`);
      const minX = requireNumber(entity.fieldInstances, owner, 'patrolMinX');
      const maxX = requireNumber(entity.fieldInstances, owner, 'patrolMaxX');
      if (minX > maxX) throw new Error(`${owner} patrolMinX 不能大于 patrolMaxX`);
      enemies.push({ id: `${roomId}_slug_${enemies.length + 1}`, kind: kind as PatrolEnemyKind, x: entity.px[0], y: entity.px[1], minX, maxX });
      continue;
    }
    if (entity.__identifier === 'ClosureDrone') {
      const minX = requireNumber(entity.fieldInstances, owner, 'patrolMinX');
      const maxX = requireNumber(entity.fieldInstances, owner, 'patrolMaxX');
      if (minX > maxX) throw new Error(`${owner} patrolMinX 不能大于 patrolMaxX`);
      drones.push({
        id: `${roomId}_drone_${drones.length + 1}`,
        x: entity.px[0],
        y: entity.px[1],
        minX,
        maxX,
        hoverAmp: requireNumber(entity.fieldInstances, owner, 'hoverAmp'),
        fireIntervalFrames: requireNumber(entity.fieldInstances, owner, 'fireIntervalFrames'),
      });
      continue;
    }
    if (entity.__identifier === 'MimicCreature') {
      const kind = requireString(entity.fieldInstances, owner, 'kind');
      if (!MIMIC_KINDS.includes(kind as MimicKind)) throw new Error(`${owner} kind 无效：${kind}`);
      const minX = requireNumber(entity.fieldInstances, owner, 'minX');
      const maxX = requireNumber(entity.fieldInstances, owner, 'maxX');
      if (minX > maxX) throw new Error(`${owner} minX 不能大于 maxX`);
      mimics.push({ id: `${roomId}_mimic_${mimics.length + 1}`, kind: kind as MimicKind, x: entity.px[0], y: entity.px[1], minX, maxX });
      continue;
    }
    if (entity.__identifier === 'DropFloor') {
      dropFloors.push({ id: `${roomId}_dfloor_${dropFloors.length + 1}`, x: entity.px[0], y: entity.px[1], width: entity.width, height: entity.height });
      continue;
    }
    if (entity.__identifier === 'KillerProp') {
      const style = requireString(entity.fieldInstances, owner, 'style');
      if (!KILLER_PROP_STYLES.includes(style as KillerPropStyle)) throw new Error(`${owner} style 无效：${style}`);
      killerProps.push({ id: `${roomId}_kprop_${killerProps.length + 1}`, x: entity.px[0], y: entity.px[1], width: entity.width, height: entity.height, style: style as KillerPropStyle });
      continue;
    }
    if (entity.__identifier === 'PopupSpike') {
      popupSpikes.push({
        id: `${roomId}_pspike_${popupSpikes.length + 1}`,
        x: entity.px[0],
        y: entity.px[1],
        width: entity.width,
        height: entity.height,
        triggerPadX: requireNumber(entity.fieldInstances, owner, 'triggerPadX'),
        triggerPadTop: requireNumber(entity.fieldInstances, owner, 'triggerPadTop'),
      });
      continue;
    }
    if (entity.__identifier === 'FlyingSpike') {
      const dir = requireString(entity.fieldInstances, owner, 'dir');
      if (!FLYING_SPIKE_DIRS.includes(dir as FlyingSpikeDir)) throw new Error(`${owner} dir 无效：${dir}`);
      flyingSpikes.push({
        id: `${roomId}_fspike_${flyingSpikes.length + 1}`,
        x: entity.px[0],
        y: entity.px[1],
        width: entity.width,
        height: entity.height,
        dir: dir as FlyingSpikeDir,
        speed: requireNumber(entity.fieldInstances, owner, 'speed'),
        triggerRect: {
          x: requireNumber(entity.fieldInstances, owner, 'triggerX'),
          y: requireNumber(entity.fieldInstances, owner, 'triggerY'),
          width: requireNumber(entity.fieldInstances, owner, 'triggerW'),
          height: requireNumber(entity.fieldInstances, owner, 'triggerH'),
        },
      });
      continue;
    }
    if (entity.__identifier === 'Turret' || entity.__identifier === 'ArenaGate') continue;
    throw new Error(`关卡 ${roomId} 存在未知战斗实体：${entity.__identifier}`);
  }

  return { enemies, drones, mimics, pranks: { dropFloors, killerProps, popupSpikes, flyingSpikes } };
}

function requireLevelString(level: LdtkLevel, identifier: string): string {
  return requireString(level.fieldInstances, `关卡 ${level.identifier}`, identifier);
}

function requireLevelNumber(level: LdtkLevel, identifier: string): number {
  return requireNumber(level.fieldInstances, `关卡 ${level.identifier}`, identifier);
}

function requireLevelBool(level: LdtkLevel, identifier: string): boolean {
  return requireBool(level.fieldInstances, `关卡 ${level.identifier}`, identifier);
}

export function loadLdtkWorld(raw: string | LdtkProject): LoadedLdtkWorld {
  const project =
    typeof raw === 'string' ? (JSON.parse(raw.replace(/^\uFEFF/, '')) as LdtkProject) : raw;
  if (project.jsonVersion !== '1.5.3') {
    throw new Error(`仅支持 LDtk 1.5.3 工程，当前为 ${project.jsonVersion}`);
  }
  if (!Array.isArray(project.levels)) throw new Error('LDtk 工程缺少 levels');

  const rooms: Partial<Record<RoomId, WorldRoom>> = {};
  const rowMap: Partial<Record<RoomId, readonly string[]>> = {};

  for (const level of project.levels) {
    const roomId = level.identifier as RoomId;
    if (!ROOM_IDS.includes(roomId)) throw new Error(`未知房间 ID：${level.identifier}`);
    if (rooms[roomId]) throw new Error(`重复房间 ID：${roomId}`);

    const terrainLayer = findLayer(level, 'Terrain');
    if (terrainLayer.__type !== 'IntGrid') {
      throw new Error(`关卡 ${roomId} 的 Terrain 图层必须为 IntGrid`);
    }
    const cols = terrainLayer.__cWid;
    const rowCount = terrainLayer.__cHei;
    if (cols <= 0 || rowCount <= 0) throw new Error(`关卡 ${roomId} 网格尺寸无效`);
    if (terrainLayer.intGridCsv.length !== cols * rowCount) {
      throw new Error(`关卡 ${roomId} 的 intGridCsv 长度与网格尺寸不匹配`);
    }

    const grid: string[][] = Array.from({ length: rowCount }, () =>
      Array.from({ length: cols }, () => '.'),
    );
    terrainLayer.intGridCsv.forEach((value, index) => {
      if (value === 0) return;
      const char = INT_GRID_CHARS[value];
      if (char === undefined) throw new Error(`关卡 ${roomId} 存在未知 IntGrid 值：${value}`);
      grid[Math.floor(index / cols)][index % cols] = char;
    });

    const entitiesLayer = findLayer(level, 'Entities');
    const movingPlatforms: MovingPlatform[] = [];
    const exits: RoomExit[] = [];
    for (const entity of entitiesLayer.entityInstances) {
      if (entity.__identifier === 'MovingPlatform') {
        movingPlatforms.push(parseMovingPlatform(entity));
        continue;
      }
      if (entity.__identifier === 'Exit') {
        exits.push(parseExit(entity));
        continue;
      }
      const spec = findSingleTileSpecByIdentifier(entity.__identifier);
      if (!spec) throw new Error(`关卡 ${roomId} 存在未知实体：${entity.__identifier}`);
      const col = Math.round(entity.px[0] / TILE);
      const row = Math.round(entity.px[1] / TILE);
      if (row < 0 || row >= rowCount || col < 0 || col >= cols) {
        throw new Error(`关卡 ${roomId} 的实体 ${entity.__identifier} 越界`);
      }
      grid[row][col] = spec.char;
    }

    const rows = grid.map((row) => row.join(''));
    const theme = requireLevelString(level, 'theme');
    if (!ROOM_THEMES.includes(theme)) throw new Error(`关卡 ${roomId} 的 theme 无效：${theme}`);
    const secret = requireLevelBool(level, 'secret');
    const enterStory = requireField(level.fieldInstances, `关卡 ${roomId}`, 'enterStory');
    if (enterStory !== null && typeof enterStory !== 'string') {
      throw new Error(`关卡 ${roomId} 的 enterStory 必须为字符串或 null`);
    }
    const cleanEnterStory = typeof enterStory === 'string' && enterStory.trim().length > 0 ? enterStory : undefined;

    const combatLayer = findLayer(level, 'Combat_Reserved');
    const combat = parseCombatLayer(roomId, combatLayer);
    const hasPranks = combat.pranks.dropFloors.length > 0
      || combat.pranks.killerProps.length > 0
      || combat.pranks.popupSpikes.length > 0
      || combat.pranks.flyingSpikes.length > 0;

    const room: WorldRoom = {
      id: roomId,
      title: requireLevelString(level, 'title'),
      shortLabel: requireLevelString(level, 'shortLabel'),
      theme: theme as RoomTheme,
      gridX: requireLevelNumber(level, 'gridX'),
      gridY: requireLevelNumber(level, 'gridY'),
      gridW: requireLevelNumber(level, 'gridW'),
      gridH: requireLevelNumber(level, 'gridH'),
      hasWind: requireLevelBool(level, 'hasWind'),
      ...(secret ? { secret: true } : {}),
      ...(cleanEnterStory ? { enterStory: cleanEnterStory as StoryTriggerKey } : {}),
      level: parseRoom(rows),
      movingPlatforms,
      exits,
      ...(combat.enemies.length > 0 ? { enemies: combat.enemies } : {}),
      ...(combat.drones.length > 0 ? { drones: combat.drones } : {}),
      ...(combat.mimics.length > 0 ? { mimics: combat.mimics } : {}),
      ...(hasPranks ? { pranks: combat.pranks } : {}),
    };

    rooms[roomId] = room;
    rowMap[roomId] = rows;
  }

  const missing = ROOM_IDS.filter((roomId) => !rooms[roomId]);
  if (missing.length > 0) throw new Error(`LDtk 工程缺少房间：${missing.join(', ')}`);

  return {
    rooms: rooms as Readonly<Record<RoomId, WorldRoom>>,
    rowMap: rowMap as Readonly<Record<RoomId, readonly string[]>>,
  };
}
