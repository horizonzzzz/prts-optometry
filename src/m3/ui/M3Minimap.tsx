import type { Run } from '../core/progress';
import {
  NORMAL_ROOM_COUNT,
  WORLD_ROOMS,
  WORLD_ROOM_LIST,
  type RoomId,
  type RoomTheme,
  type WorldRoom,
} from '../world/worldMap';

export type M3MinimapProps = Readonly<{
  run?: Run;
  playerNorm?: Readonly<{ x: number; y: number }>;
  expanded: boolean;
  unlockedCheckpointRooms?: readonly RoomId[];
  onFastTravel?: (roomId: RoomId) => void;
  onRestartFull?: () => void;
  onToggleExpand: () => void;
}>;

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

function renderMapSvg(
  run: Run,
  playerNorm: Readonly<{ x: number; y: number }>,
  expanded: boolean,
) {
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
  // 购买 PRTS 全舰探矿芯片后，显示所有未探索的普通区域（隐藏核心房仍保持秘密！）
  const radarRevealed = new Set<RoomId>();
  if (run.hasRadar) {
    for (const room of WORLD_ROOM_LIST) {
      if (!room.secret && !visited.has(room.id)) {
        radarRevealed.add(room.id);
      }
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
    const roomVisible = visited.has(room.id) || radarRevealed.has(room.id);
    if (!roomVisible) continue;
    const a = boxOf(room);
    for (const exit of room.exits) {
      const target = WORLD_ROOMS[exit.targetRoom];
      if ((exit.hidden || target.secret) && !visited.has(exit.targetRoom)) continue;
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

  const normalVisitedCount = run.visitedRooms.filter((id) => !WORLD_ROOMS[id].secret).length;

  return (
    <svg
      className={expanded ? 'm3-map-svg m3-map-svg--expanded' : 'm3-map-svg'}
      viewBox={`0 0 ${totalW} ${totalH}`}
      role="img"
      aria-label={`罗德岛舰内战术地图：当前位于 ${run.sectionTitle}，已探索 ${normalVisitedCount} / ${NORMAL_ROOM_COUNT} 个区域`}
    >
      {connectors.map((c) => (
        <line
          key={c.key}
          x1={c.x1}
          y1={c.y1}
          x2={c.x2}
          y2={c.y2}
          stroke={c.secret ? '#d93848' : c.known ? '#7dd3fc' : '#f5b82e'}
          strokeWidth={expanded ? 3 : 1.8}
          strokeDasharray={c.known ? undefined : '2 2'}
          opacity={c.known ? 0.85 : 0.65}
        />
      ))}

      {/* 未探索普通区域（相邻迷雾或 PRTS 探矿雷达标出） */}
      {WORLD_ROOM_LIST.filter((room) => !visited.has(room.id) && (adjacentUnknown.has(room.id) || radarRevealed.has(room.id))).map((room) => {
        const b = boxOf(room);
        const scanned = radarRevealed.has(room.id);
        const hasOrigin = scanned && hasUncollectedOriginite(room, run.collectedOriginiteIds);
        const hasOp = scanned && hasPendingOperator(room, run);
        return (
          <g key={`unknown-${room.id}`}>
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={expanded ? 3 : 1.5}
              fill={scanned ? '#0e1d2b' : '#0c141d'}
              fillOpacity={0.78}
              stroke={scanned ? '#38bdf8' : '#64748b'}
              strokeWidth={expanded ? 1.5 : 1}
              strokeDasharray={expanded ? '4 3' : '2 2'}
            />
            <text
              x={b.x + b.w / 2}
              y={b.y + b.h / 2 + (expanded ? 4 : 3)}
              textAnchor="middle"
              fill={scanned ? '#7dd3fc' : '#94a3b8'}
              fontSize={expanded ? (scanned ? 10 : 13) : 7.5}
              fontWeight="700"
              fontFamily="Bender, 'Source Han Sans SC', sans-serif"
            >
              {expanded && scanned ? room.shortLabel : '?'}
            </text>
            {hasOrigin && (
              <polygon
                points={expanded
                  ? `${b.x + b.w - 13},${b.y + 8} ${b.x + b.w - 8},${b.y + 13} ${b.x + b.w - 13},${b.y + 18} ${b.x + b.w - 18},${b.y + 13}`
                  : `${b.x + b.w - 5},${b.y + 2} ${b.x + b.w - 2.5},${b.y + 4.5} ${b.x + b.w - 5},${b.y + 7} ${b.x + b.w - 7.5},${b.y + 4.5}`}
                fill="#ffd802"
              />
            )}
            {hasOp && (
              <circle
                cx={b.x + b.w - (expanded ? 13 : 5)}
                cy={b.y + b.h - (expanded ? 10 : 4.5)}
                r={expanded ? 4 : 2}
                fill={room.level.closure ? '#fb7185' : room.level.thorns ? '#f0d878' : '#38bdf8'}
              />
            )}
          </g>
        );
      })}

      {/* 已探索房间 */}
      {WORLD_ROOM_LIST.filter((room) => visited.has(room.id)).map((room) => {
        const b = boxOf(room);
        const isCurrent = room.id === run.currentRoomId;
        const hasOrigin = hasUncollectedOriginite(room, run.collectedOriginiteIds);
        const hasCheckpoint = room.level.checkpoints.length > 0;
        const isActiveCp = run.checkpointRoomId === room.id;
        const pendingOp = hasPendingOperator(room, run);
        const hasGoal = Boolean(room.level.goal);

        return (
          <g key={room.id}>
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={expanded ? 3 : 1.5}
              fill={THEME_FILL[room.theme]}
              fillOpacity={isCurrent ? 0.96 : 0.8}
              stroke={isCurrent ? '#edf2f1' : THEME_STROKE[room.theme]}
              strokeWidth={isCurrent ? (expanded ? 2.4 : 1.7) : (expanded ? 1.4 : 1)}
            />

            {expanded && (
              <text
                x={b.x + b.w / 2}
                y={b.y + (room.gridH > 1 ? 22 : 16)}
                textAnchor="middle"
                fill={room.secret ? '#ff8a95' : '#edf2f1'}
                fontSize={10.5}
                fontWeight="700"
                fontFamily="Bender, 'Source Han Sans SC', sans-serif"
              >
                {room.shortLabel}
              </text>
            )}

            {hasCheckpoint && (
              <rect
                x={b.x + (expanded ? 7 : 2.5)}
                y={b.y + b.h - (expanded ? 12 : 5.5)}
                width={expanded ? 6.5 : 3}
                height={expanded ? 6.5 : 3}
                fill={isActiveCp ? '#4ade80' : '#f5b82e'}
              />
            )}

            {hasOrigin && (
              <polygon
                points={expanded
                  ? `${b.x + b.w - 13},${b.y + 8} ${b.x + b.w - 8},${b.y + 13} ${b.x + b.w - 13},${b.y + 18} ${b.x + b.w - 18},${b.y + 13}`
                  : `${b.x + b.w - 5},${b.y + 2} ${b.x + b.w - 2.5},${b.y + 4.5} ${b.x + b.w - 5},${b.y + 7} ${b.x + b.w - 7.5},${b.y + 4.5}`}
                fill="#ffd802"
              />
            )}

            {pendingOp && (
              <circle
                cx={b.x + b.w - (expanded ? 13 : 5)}
                cy={b.y + b.h - (expanded ? 10 : 4.5)}
                r={expanded ? 4 : 2}
                fill={room.level.closure ? '#fb7185' : room.level.thorns ? '#f0d878' : '#38bdf8'}
              />
            )}

            {hasGoal && (
              <circle
                cx={b.x + b.w - (expanded ? 14 : 5.5)}
                cy={b.y + b.h / 2}
                r={expanded ? 5 : 2.4}
                fill="none"
                stroke="#ffd802"
                strokeWidth={expanded ? 2 : 1.2}
              />
            )}

            {isCurrent && (
              <g className="m3-map-player">
                <circle
                  cx={b.x + 4 + playerNorm.x * Math.max(4, b.w - 8)}
                  cy={b.y + 4 + playerNorm.y * Math.max(4, b.h - 8)}
                  r={expanded ? 6 : 3}
                  fill="#4ade80"
                  fillOpacity={0.32}
                />
                <circle
                  cx={b.x + 4 + playerNorm.x * Math.max(4, b.w - 8)}
                  cy={b.y + 4 + playerNorm.y * Math.max(4, b.h - 8)}
                  r={expanded ? 3.5 : 1.9}
                  fill="#4ade80"
                  stroke="#0b1016"
                  strokeWidth={1}
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function M3Minimap({
  run,
  playerNorm,
  expanded,
  unlockedCheckpointRooms,
  onFastTravel,
  onRestartFull,
  onToggleExpand,
}: M3MinimapProps) {
  if (!run) return null;
  const pos = playerNorm ?? { x: 0.2, y: 0.8 };
  const normalVisited = run.visitedRooms.filter((id) => !WORLD_ROOMS[id].secret).length;
  const foundSecret = run.visitedRooms.includes('prts_core');
  const fastTravelRooms = (unlockedCheckpointRooms ?? []).filter((id) => WORLD_ROOMS[id].level.checkpoints.length > 0);

  return (
    <>
      {!expanded && (
        <button
          type="button"
          className="m3-minimap"
          onClick={onToggleExpand}
          aria-label="展开罗德岛战术地图（快捷键 M）"
          title="点击或按 M 展开战术地图"
        >
          <div className="m3-minimap__head">
            <span>PRTS // MAP</span>
            <span>{normalVisited}/{NORMAL_ROOM_COUNT}{foundSecret ? '+1' : ''}</span>
          </div>
          {renderMapSvg(run, pos, false)}
          <span className="m3-minimap__hint">{run.hasRadar ? 'RADAR ON · M' : 'M 展开'}</span>
        </button>
      )}

      {expanded && (
        <div className="m3-overlay m3-map-modal" role="dialog" aria-modal="true" aria-label="罗德岛舰内战术地图">
          <div className="m3-overlay__panel m3-map-modal__panel">
            <div className="m3-map-modal__head">
              <div className="m3-map-modal__title-group">
                <span className="m3-eyebrow">PRTS // RHODES ISLAND TACTICAL MAP</span>
                <h2>{run.sectionTitle}</h2>
              </div>
              <div className="m3-map-modal__actions">
                {onRestartFull && (
                  <button type="button" className="m3-action m3-action--ghost m3-map-modal__close" onClick={onRestartFull}>
                    从头开始
                  </button>
                )}
                <button type="button" className="m3-action m3-action--ghost m3-map-modal__close" onClick={onToggleExpand}>
                  关闭 (M)
                </button>
              </div>
            </div>

            <div className="m3-map-canvas-wrap">
              {renderMapSvg(run, pos, true)}
            </div>

            {fastTravelRooms.length > 0 && onFastTravel && (
              <div className="m3-map-warp" role="group" aria-label="PRTS 检查点快速传送">
                <span className="m3-map-warp__label">检查点快速传送（满血+护盾）：</span>
                <div className="m3-map-warp__list">
                  {fastTravelRooms.map((cpRoomId, idx) => (
                    <button
                      key={cpRoomId}
                      type="button"
                      className={`m3-map-warp__btn ${cpRoomId === run.currentRoomId ? 'm3-map-warp__btn--here' : ''}`}
                      onClick={() => onFastTravel(cpRoomId)}
                    >
                      CP-0{idx + 1} · {WORLD_ROOMS[cpRoomId].shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="m3-map-legend">
              <span><i className="m3-dot m3-dot--player" />M3 当前位置</span>
              <span><i className="m3-dot m3-dot--unknown" />未探索岔路</span>
              <span><i className="m3-dot m3-dot--originite" />未收集源石</span>
              <span><i className="m3-dot m3-dot--cp" />PRTS 检查点</span>
              <span><i className="m3-dot m3-dot--npc" />待汇合干员</span>
            </div>

            <div className="m3-result m3-map-stats">
              <span>区域探索 <strong>{normalVisited}/{NORMAL_ROOM_COUNT}{foundSecret ? ' (+1未知区)' : ''}</strong></span>
              <span>至纯源石 <strong>{run.originiteCount}/{run.totalOriginite}</strong></span>
              <span>龙门币 <strong>{run.lmd}</strong></span>
              <span>二段跳 <strong>{run.hasDoubleJump ? '已上线' : '未获取'}</strong></span>
              <span>冲刺器 <strong>{run.hasDash ? '已配发' : '未获取'}</strong></span>
              <span>至高之术 <strong>{run.metThorns ? '已领悟' : '未领悟'}</strong></span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
