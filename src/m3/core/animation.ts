export type CatAnimKey =
  | 'idle'
  | 'run'
  | 'jump_rise'
  | 'jump_apex'
  | 'jump_fall'
  | 'land'
  | 'air_jump'
  | 'cheer'
  | 'attack'
  | 'pogo';

export type CatAnimState = Readonly<{
  anim: CatAnimKey;
  facing: 1 | -1;
  landTimer: number;
  airJumpTimer: number;
}>;

export type CatAnimInput = Readonly<{
  vx: number;
  vy: number;
  grounded: boolean;
  justLanded: boolean;
  justAirJumped: boolean;
  completed: boolean;
  dtMs: number;
  attackDir?: 'left' | 'right' | 'down' | null;
}>;

const AIR_JUMP_MS = 260;
const LAND_MS = 140;
const RUN_THRESHOLD = 10;
const RISE_THRESHOLD = 90;

export function createCatAnimState(): CatAnimState {
  return { anim: 'idle', facing: 1, landTimer: 0, airJumpTimer: 0 };
}

/** 半像素动作状态机：速度单位为 px/s，计时器以渲染帧毫秒推进。 */
export function updateCatAnim(prev: CatAnimState, input: CatAnimInput): CatAnimState {
  const { vx, vy, grounded, justLanded, justAirJumped, completed, dtMs, attackDir } = input;
  let facing: 1 | -1 = prev.facing;
  if (vx > RUN_THRESHOLD) facing = 1;
  else if (vx < -RUN_THRESHOLD) facing = -1;
  if (completed) {
    return { anim: 'cheer', facing, landTimer: 0, airJumpTimer: 0 };
  }
  const landTimer = Math.max(0, prev.landTimer - dtMs);
  const airJumpTimer = Math.max(0, prev.airJumpTimer - dtMs);
  if (attackDir === 'down') {
    return { anim: 'pogo', facing, landTimer: 0, airJumpTimer };
  }
  if (attackDir === 'left' || attackDir === 'right') {
    return { anim: 'attack', facing: attackDir === 'right' ? 1 : -1, landTimer: 0, airJumpTimer };
  }
  if (justAirJumped) {
    return { anim: 'air_jump', facing, landTimer, airJumpTimer: AIR_JUMP_MS };
  }
  if (justLanded) {
    return {
      anim: Math.abs(vx) > RUN_THRESHOLD ? 'run' : 'land',
      facing,
      landTimer: LAND_MS,
      airJumpTimer: 0,
    };
  }
  if (!grounded) {
    if (airJumpTimer > 0) {
      return { anim: 'air_jump', facing, landTimer, airJumpTimer };
    }
    let anim: CatAnimKey = 'jump_apex';
    if (vy < -RISE_THRESHOLD) anim = 'jump_rise';
    else if (vy > RISE_THRESHOLD) anim = 'jump_fall';
    return { anim, facing, landTimer, airJumpTimer };
  }
  if (landTimer > 0) {
    return {
      anim: Math.abs(vx) > RUN_THRESHOLD ? 'run' : 'land',
      facing,
      landTimer,
      airJumpTimer,
    };
  }
  return { anim: Math.abs(vx) > RUN_THRESHOLD ? 'run' : 'idle', facing, landTimer, airJumpTimer };
}
