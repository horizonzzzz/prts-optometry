import { RULES } from './rules';
import type { InputFrame } from './input';

export type Movement = {
  coyote: number; buffer: number; hold: number; cut: boolean;
  airJumpUsed: boolean; wasGrounded: boolean;
  facing: 1 | -1; dashTimer: number; dashCooldown: number; airDashUsed: boolean; dashDir: 1 | -1;
  climbing: boolean;
};
export function createMovement(): Movement {
  return {
    coyote: 0, buffer: 0, hold: 0, cut: false, airJumpUsed: false, wasGrounded: false,
    facing: 1, dashTimer: 0, dashCooldown: 0, airDashUsed: false, dashDir: 1, climbing: false,
  };
}

/** 领悟棘刺「至高之术」后，工程冲刺持续期间进入无敌穿梭状态。 */
export function isDashInvulnerable(movement: Movement, metThorns: boolean): boolean {
  return metThorns && movement.dashTimer > 0;
}

export type MovementOptions = Readonly<{
  hasDash?: boolean;
  windVx?: number;
  dashCooldownFrames?: number;
  onVine?: boolean;
  inUpdraft?: boolean;
  conveyorVx?: number;
  speedMultiplier?: number;
}>;

/** 速度输入/输出为 px/s；计时器只在固定物理步调用时递进。 */
export function decideMovement(
  previous: Movement,
  input: InputFrame,
  grounded: boolean,
  velocityY: number,
  hasDoubleJump = false,
  options?: MovementOptions,
) {
  const state = { ...previous };
  if (input.right && !input.left) state.facing = 1;
  else if (input.left && !input.right) state.facing = -1;
  if (grounded) state.airDashUsed = false;
  state.dashCooldown = Math.max(0, state.dashCooldown - 1);

  if (!options?.onVine) state.climbing = false;
  if (options?.onVine && (input.up || input.down) && state.dashTimer === 0) {
    state.climbing = true;
    state.airJumpUsed = false;
    state.airDashUsed = false;
    state.coyote = 0;
    state.hold = 0;
    state.cut = false;
  }
  const canStartDash = Boolean(
    options?.hasDash && input.dashPressed && state.dashTimer === 0 && state.dashCooldown === 0
    && (grounded || !state.airDashUsed),
  );
  if (state.climbing) {
    if (canStartDash) {
      state.climbing = false;
    } else if (input.pressed) {
      state.climbing = false;
      state.hold = 0;
      state.cut = false;
      state.buffer = 0;
      const vx = (Number(input.right) - Number(input.left)) * RULES.runSpeed
        * (options?.speedMultiplier ?? 1) * 60 + (options?.windVx ?? 0);
      return { state, vx, vy: -RULES.jump * 60, dashing: false, climbing: false };
    } else {
      state.wasGrounded = false;
      const vx = (Number(input.right) - Number(input.left)) * RULES.climbHorizSpeed * 60;
      const vy = (Number(input.down) - Number(input.up)) * RULES.climbSpeed * 60;
      return { state, vx, vy, dashing: false, climbing: true };
    }
  }
  if (canStartDash) {
    state.dashTimer = RULES.dashFrames;
    state.dashCooldown = options?.dashCooldownFrames ?? RULES.dashCooldownFrames;
    state.dashDir = state.facing;
    if (!grounded) state.airDashUsed = true;
    state.hold = RULES.holdFrames;
    state.cut = true;
  }
  if (state.dashTimer > 0) {
    state.dashTimer -= 1;
    return { state, vx: state.dashDir * RULES.dashSpeed * 60, vy: 0, dashing: true, climbing: false };
  }

  if (grounded || state.wasGrounded) state.coyote = RULES.coyoteFrames;
  if (grounded) state.airJumpUsed = false;
  if (input.pressed) state.buffer = RULES.bufferFrames;
  const groundJump = grounded || state.coyote > 0;
  let vy = velocityY;
  if (state.buffer > 0 && (groundJump || (hasDoubleJump && !state.airJumpUsed))) {
    vy = -RULES.jump * 60;
    state.hold = 0;
    state.cut = false;
    state.buffer = 0;
    state.coyote = 0;
    if (!groundJump) state.airJumpUsed = true;
  }
  if (input.jump && vy < 0 && state.hold < RULES.holdFrames && !state.cut) {
    vy = Math.min(vy, -RULES.jump * 60);
    state.hold += 1;
  }
  // 松开跳跃键时按比例截断上升速度，实现随按键时长平滑变化的动态跳跃高度（不误截断气流与按住状态的二段跳）
  if (!input.jump && !options?.inUpdraft && vy < 0 && !state.cut) {
    vy = vy * RULES.jumpCutMultiplier;
    state.cut = true;
  }
  if (options?.inUpdraft && !input.down) {
    const maxRise = (input.jump || input.up ? RULES.updraftBoostRise : RULES.updraftMaxRise) * 60;
    vy = Math.max(vy - RULES.updraftAccel * 60, -maxRise);
  }
  state.coyote = Math.max(0, state.coyote - 1);
  state.buffer = Math.max(0, state.buffer - 1);
  state.wasGrounded = grounded && vy >= 0;
  const runMult = options?.speedMultiplier ?? 1;
  const vx = (Number(input.right) - Number(input.left)) * RULES.runSpeed * runMult * 60
    + (options?.windVx ?? 0) + (options?.conveyorVx ?? 0);
  return { state, vx, vy, dashing: false, climbing: false };
}
