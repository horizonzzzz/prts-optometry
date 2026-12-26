export const CHASE_RULES = Object.freeze({
  durationMs: 35_000,
  startOffsetPx: -130,
  baseSpeedPxS: 108,
  maxSpeedPxS: 158,
  rubberBandDistPx: 280,
  rubberBandSpeedPxS: 178,
  catchPadPx: 18,
});

export type ChaseState = Readonly<{
  active: boolean;
  chaseX: number;
  timeLeftMs: number;
  caught: boolean;
  timedOut: boolean;
}>;

export function createChaseState(playerStartX: number): ChaseState {
  return {
    active: true,
    chaseX: playerStartX + CHASE_RULES.startOffsetPx,
    timeLeftMs: CHASE_RULES.durationMs,
    caught: false,
    timedOut: false,
  };
}

/**
 * 终章「凯尔希大追捕」纯逻辑推进：
 * 追捕线保持低于玩家正常跑速（210px/s），避免不公平数值杀，
 * 仅在玩家停滞或踩坑拖延过久时追上，营造紧张又搞笑的冲刺节奏。
 */
export function stepChase(state: ChaseState, playerX: number, dtMs: number): ChaseState {
  if (!state.active || state.caught || state.timedOut) return state;
  const timeLeftMs = Math.max(0, state.timeLeftMs - dtMs);
  const progress = 1 - timeLeftMs / CHASE_RULES.durationMs;
  const scheduledSpeed = CHASE_RULES.baseSpeedPxS
    + (CHASE_RULES.maxSpeedPxS - CHASE_RULES.baseSpeedPxS) * progress;
  const gap = playerX - state.chaseX;
  const speed = gap > CHASE_RULES.rubberBandDistPx
    ? Math.max(scheduledSpeed, CHASE_RULES.rubberBandSpeedPxS)
    : scheduledSpeed;
  const chaseX = state.chaseX + speed * (dtMs / 1000);
  const caught = chaseX + CHASE_RULES.catchPadPx >= playerX;
  const timedOut = !caught && timeLeftMs <= 0;
  return {
    active: true,
    chaseX,
    timeLeftMs,
    caught,
    timedOut,
  };
}
