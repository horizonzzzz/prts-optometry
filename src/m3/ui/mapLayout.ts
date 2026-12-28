import type { Run } from '../core/progress';
import {
  WORLD_ROOMS,
  WORLD_ROOM_LIST,
  type RoomId,
  type RoomTheme,
  type WorldRoom,
} from '../world/worldMap';

const THEME_FILL: Readonly<Record<RoomTheme, string>> = {
  infirmary: '#17344a',
  interior: '#1c3244',
  hangar: '#1b2c3d',
  cargo: '#38291d',
  workshop: '#3b1c2a',
  pipeway: '#16353d',
  command: '#1d263d',
  greenhouse: '#163b2d',
  training: '#2a2e42',
  sunlit: '#473c17',
  prts_core: '#2b0c16',
};

const THEME_STROKE: Readonly<Record<RoomTheme, string>> = {
  infirmary: '#7dd3fc',
  interior: '#38bdf8',
  hangar: '#60a5fa',
  cargo: '#f5b82e',
  workshop: '#fb7185',
  pipeway: '#22d3ee',
  command: '#818cf8',
  greenhouse: '#4ade80',
  training: '#f0d878',
  sunlit: '#ffd802',
  prts_core: '#d93848',
};

function hasUncollectedOriginite(room: WorldRoom, collectedIds: readonly string[]): boolean {
  return room.level.originitePickups.some((_, idx) => !collectedIds.includes(`${room.id}:${idx}`));
}

function hasPendingOperator(room: WorldRoom, run: Run): boolean {
  return Boolean(
    (room.level.elysium && !run.rescuedElysium)
    || (room.level.closure && !run.metClosure)
    || (room.level.thorns && !run.metThorns),
  );
}

export function getMapLayout(run: Run, expanded: boolean) {
  const maxGridX = Math.max(1, ...WORLD_ROOM_LIST.map((r) => r.gridX + r.gridW));
  const maxGridY = Math.max(1, ...WORLD_ROOM_LIST.map((r) => r.gridY + r.gridH));
  const cellW = expanded ? 46 : 13;
  const cellH = expanded ? 46 : 14;
  const gap = expanded ? 5 : 2;
  const pad = expanded ? 12 : 4;
  const totalW = pad * 2 + maxGridX * cellW + (maxGridX - 1) * gap;
  const totalH = pad * 2 + maxGridY * cellH + (maxGridY - 1) * gap;

  const visited = new Set<RoomId>(run.visitedRooms);
  const adjacentUnknown = new Set<RoomId>();
  for (const roomId of visited) {
    const room = WORLD_ROOMS[roomId];
    for (const exit of room.exits) {
      if (exit.hidden) continue;
      const target = WORLD_ROOMS[exit.targetRoom];
      if (!visited.has(exit.targetRoom) && !target.secret) {
        adjacentUnknown.add(exit.targetRoom);
      }
    }
  }
  // 探矿芯片显示未探索的普通区域，并把隐藏房间标成异常信号。
  const radarRevealed = new Set<RoomId>();
  const radarSignal = new Set<RoomId>();
  if (run.hasRadar) {
    for (const room of WORLD_ROOM_LIST) {
      if (visited.has(room.id)) continue;
      if (room.secret) radarSignal.add(room.id);
      else radarRevealed.add(room.id);
    }
  }

  const boxOf = (room: WorldRoom) => ({
    x: pad + room.gridX * (cellW + gap),
    y: pad + room.gridY * (cellH + gap),
    w: room.gridW * cellW + (room.gridW - 1) * gap,
    h: room.gridH * cellH + (room.gridH - 1) * gap,
  });

  const connectors: Array<{ key: string; x1: number; y1: number; x2: number; y2: number; known: boolean; secret: boolean }> = [];
  const seenPairs = new Set<string>();
  for (const room of WORLD_ROOM_LIST) {
    const roomVisible = visited.has(room.id) || radarRevealed.has(room.id) || radarSignal.has(room.id);
    if (!roomVisible) continue;
    const a = boxOf(room);
    for (const exit of room.exits) {
      const target = WORLD_ROOMS[exit.targetRoom];
      if ((exit.hidden || target.secret) && !visited.has(exit.targetRoom) && !radarSignal.has(exit.targetRoom)) continue;
      const pairKey = [room.id, exit.targetRoom].sort().join('--');
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      const b = boxOf(target);
      const known = visited.has(room.id) && visited.has(exit.targetRoom);
      const secret = Boolean(room.secret || target.secret);
      if (exit.side === 'left' || exit.side === 'right') {
        const yMin = Math.max(a.y, b.y);
        const yMax = Math.min(a.y + a.h, b.y + b.h);
        const y = (yMin + yMax) / 2;
        const leftBox = a.x < b.x ? a : b;
        const rightBox = a.x < b.x ? b : a;
        connectors.push({ key: pairKey, x1: leftBox.x + leftBox.w, y1: y, x2: rightBox.x, y2: y, known, secret });
      } else {
        const xMin = Math.max(a.x, b.x);
        const xMax = Math.min(a.x + a.w, b.x + b.w);
        const x = (xMin + xMax) / 2;
        const topBox = a.y < b.y ? a : b;
        const botBox = a.y < b.y ? b : a;
        connectors.push({ key: pairKey, x1: x, y1: topBox.y + topBox.h, x2: x, y2: botBox.y, known, secret });
      }
    }
  }

  const rooms = WORLD_ROOM_LIST.filter(room =>
    visited.has(room.id) || adjacentUnknown.has(room.id) || radarRevealed.has(room.id) || radarSignal.has(room.id),
  ).map(room => {
    const known = visited.has(room.id);
    const scanned = radarRevealed.has(room.id);
    const signal = radarSignal.has(room.id);
    const current = room.id === run.currentRoomId;
    return {
      room, ...boxOf(room), known, scanned, signal, current,
      fill: signal ? '#3a0f1c' : known ? THEME_FILL[room.theme] : scanned ? '#0e1d2b' : '#0c141d',
      stroke: signal ? '#ff5a68' : current ? '#edf2f1' : known ? THEME_STROKE[room.theme] : scanned ? '#38bdf8' : '#64748b',
      originite: (known || scanned) && hasUncollectedOriginite(room, run.collectedOriginiteIds),
      operator: (known || scanned) && hasPendingOperator(room, run)
        ? room.level.closure ? '#fb7185' : room.level.thorns ? '#f0d878' : '#38bdf8'
        : undefined,
      checkpoint: known && room.level.checkpoints.length > 0
        ? run.checkpointRoomId === room.id ? '#4ade80' : '#f5b82e'
        : undefined,
      goal: known && Boolean(room.level.goal),
    };
  });
  return { totalW, totalH, connectors, rooms };
}
