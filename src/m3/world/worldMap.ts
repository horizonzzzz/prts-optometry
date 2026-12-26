import { loadLdtkWorld } from './ldtkWorld';
import type { RoomId, WorldRoom } from './ldtkWorld';
import rhodesWorldRaw from './rhodes-world.ldtk?raw';

export type {
  ExitSide,
  MovingPlatform,
  MovingPlatformDef,
  RoomExit,
  RoomId,
  RoomTheme,
  WorldRoom,
} from './ldtkWorld';

/**
 * 13 房世界单一数据源：直接从 LDtk 1.5.3 工程文件 rhodes-world.ldtk 加载。
 * 在 LDtk 桌面编辑器中调整地形、实体、移动平台或出口并保存后，Vite 开发模式会自动热更新。
 */
const LOADED_WORLD = loadLdtkWorld(rhodesWorldRaw);

export const WORLD_ROOMS: Readonly<Record<RoomId, WorldRoom>> = LOADED_WORLD.rooms;

export const WORLD_ROOM_ROW_MAP: Readonly<Record<RoomId, readonly string[]>> = LOADED_WORLD.rowMap;

export const WORLD_ROOM_LIST: readonly WorldRoom[] = Object.values(WORLD_ROOMS);

export const INITIAL_ROOM_ID: RoomId = 'med_corridor';

export const NORMAL_ROOM_COUNT = 12;
export const TOTAL_ORIGINITE_COUNT = 8;

export function getRoom(id: RoomId): WorldRoom {
  return WORLD_ROOMS[id];
}
