import type { Run } from '../core/progress';
import {
  NORMAL_ROOM_COUNT,
  WORLD_ROOMS,
  type RoomId,
} from '../world/worldMap';

import { getMapLayout } from './mapLayout';

export type M3MinimapProps = Readonly<{
  run?: Run;
  playerNorm?: Readonly<{ x: number; y: number }>;
  expanded: boolean;
  unlockedCheckpointRooms?: readonly RoomId[];
  onFastTravel?: (roomId: RoomId) => void;
  onRestartFull?: () => void;
  onToggleExpand: () => void;
}>;

function renderMapSvg(run: Run, playerNorm: { x: number; y: number }) {
  const { totalW, totalH, rooms, connectors } = getMapLayout(run, true);
  const normalVisitedCount = run.visitedRooms.filter((id) => !WORLD_ROOMS[id].secret).length;

  return (
    <svg
      className="m3-map-svg m3-map-svg--expanded" shapeRendering="crispEdges"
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
          strokeWidth={3}
          strokeDasharray={c.known ? undefined : '2 2'}
          opacity={c.known ? 0.85 : 0.65}
        />
      ))}

      {rooms.map(({ room, x, y, w, h, known, scanned, signal, current, fill, stroke, operator, originite, checkpoint, goal }) => (
        <g key={room.id} transform={`translate(${x} ${y})`}>
          {signal && (
            <rect className="m3-map-signal-ring" x={-3} y={-3} width={w + 6} height={h + 6} fill="none" stroke="#ff5a68" strokeWidth={1.5} />
          )}
          <rect className={signal ? 'm3-map-signal' : undefined} width={w} height={h} fill={fill} fillOpacity={current ? 1 : 0.8}
            stroke={stroke} strokeWidth={signal || current ? 3 : 1.5} strokeDasharray={known || signal ? undefined : '4 3'} />
          <text x={w / 2} y={known ? (room.gridH > 1 ? 22 : 16) : h / 2 + 4}
            textAnchor="middle" fill={signal ? '#ffd1d6' : room.secret ? '#ff8a95' : known ? '#edf2f1' : '#94c8e0'}
            fontSize={signal ? 15 : known || scanned ? 11 : 13} fontWeight="700">
            {known || scanned ? room.shortLabel : '?'}
          </text>
          {checkpoint && <rect x={7} y={h - 12} width={7} height={7} fill={checkpoint} />}
          {originite && <path transform={`translate(${w - 9} 8)`} d="M0 -5 L5 0 0 5 -5 0Z" fill="#ffd802" />}
          {operator && <rect x={w - 15} y={h - 14} width={8} height={8} fill={operator} />}
          {goal && <rect x={w - 16} y={h / 2 - 5} width={10} height={10} fill="none" stroke="#ffd802" strokeWidth={2} />}
          {current && (
            <g className="m3-map-player" transform={`translate(${5 + playerNorm.x * (w - 10)} ${5 + playerNorm.y * (h - 10)})`}>
              <rect x={-6} y={-6} width={12} height={12} fill="#4ade80" fillOpacity={0.32} />
              <path d="M-2 -4H2V-2H4V2H2V4H-2V2H-4V-2H-2Z" fill="#4ade80" stroke="#0b1016" />
            </g>
          )}
        </g>
      ))}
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
          aria-label={`展开罗德岛战术地图（快捷键 M），${run.sectionTitle}，已探索 ${normalVisited}/${NORMAL_ROOM_COUNT}`}
          title="点击或按 M 展开战术地图"
        >
          <span className="m3-instructions">{run.sectionTitle}，已探索 {normalVisited}/{NORMAL_ROOM_COUNT}{foundSecret ? '+1' : ''}</span>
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
                <button autoFocus type="button" className="m3-action m3-action--ghost m3-map-modal__close" onClick={onToggleExpand}>
                  关闭 (M)
                </button>
              </div>
            </div>

            <div className="m3-map-canvas-wrap">
              {renderMapSvg(run, pos)}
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
              {run.hasRadar && !foundSecret && <span><i className="m3-dot m3-dot--signal" />异常信号</span>}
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
