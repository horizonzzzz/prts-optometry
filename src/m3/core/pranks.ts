import { overlaps } from '../world/level';
import type { Rect } from '../world/level';

export const PRANK_RULES = Object.freeze({
  dropFloorShakeFrames: 9,
  dropFloorGravity: 1200,
  dropFloorMaxVy: 560,
  killerPropRevealFrames: 18,
  popupSpikeArmFrames: 4,
  defaultFlyingSpikeSpeed: 340,
});

export const FAKE_DOCTOR_TRAP_RULES = Object.freeze({
  armFrames: 9,
  punchFrames: 24,
  retractFrames: 18,
  maxReachPx: 54,
  gloveWidthPx: 22,
  gloveHeightPx: 24,
  knockbackVx: 4.8,
});

export type FakeDoctorTrapState = Readonly<{
  anchorX: number;
  anchorY: number;
  state: 'armed' | 'arming' | 'punching' | 'retracting' | 'spent';
  dir: 1 | -1;
  timerFrames: number;
  reachPx: number;
  hitPlayer: boolean;
}>;

export type FakeDoctorTrapStep = Readonly<{
  trap: FakeDoctorTrapState;
  justPunched: boolean;
  hitPlayerNow: boolean;
  damageSourceX: number | null;
}>;

export function createFakeDoctorTrap(fakeGoalRect: Rect): FakeDoctorTrapState {
  return {
    anchorX: fakeGoalRect.x + fakeGoalRect.width / 2,
    anchorY: fakeGoalRect.y + fakeGoalRect.height - 14,
    state: 'armed',
    dir: -1,
    timerFrames: 0,
    reachPx: 0,
    hitPlayer: false,
  };
}

export function triggerFakeDoctorTrap(
  trap: FakeDoctorTrapState,
  playerCenterX: number,
): { trap: FakeDoctorTrapState; justTriggered: boolean } {
  if (trap.state !== 'armed') return { trap, justTriggered: false };
  const dir: 1 | -1 = playerCenterX <= trap.anchorX ? -1 : 1;
  return {
    trap: {
      ...trap,
      state: 'arming',
      dir,
      timerFrames: FAKE_DOCTOR_TRAP_RULES.armFrames,
      reachPx: 6,
      hitPlayer: false,
    },
    justTriggered: true,
  };
}

export function getFakeDoctorGloveRect(trap: FakeDoctorTrapState): Rect | null {
  if (trap.state !== 'punching' && trap.state !== 'retracting') return null;
  const cx = trap.anchorX + trap.dir * trap.reachPx;
  const w = FAKE_DOCTOR_TRAP_RULES.gloveWidthPx;
  const h = FAKE_DOCTOR_TRAP_RULES.gloveHeightPx;
  return {
    x: cx - w / 2,
    y: trap.anchorY - h / 2,
    width: w,
    height: h,
  };
}

export function stepFakeDoctorTrap(
  trap: FakeDoctorTrapState,
  playerRect: Rect,
): FakeDoctorTrapStep {
  if (trap.state === 'armed' || trap.state === 'spent') {
    return { trap, justPunched: false, hitPlayerNow: false, damageSourceX: null };
  }
  if (trap.state === 'arming') {
    const timerFrames = trap.timerFrames - 1;
    if (timerFrames <= 0) {
      const next: FakeDoctorTrapState = {
        ...trap,
        state: 'punching',
        timerFrames: FAKE_DOCTOR_TRAP_RULES.punchFrames,
        reachPx: 20,
      };
      return { trap: next, justPunched: true, hitPlayerNow: false, damageSourceX: null };
    }
    return {
      trap: { ...trap, timerFrames, reachPx: 5 + (timerFrames % 2) * 2 },
      justPunched: false,
      hitPlayerNow: false,
      damageSourceX: null,
    };
  }
  if (trap.state === 'punching') {
    const elapsed = FAKE_DOCTOR_TRAP_RULES.punchFrames - trap.timerFrames + 1;
    const t = Math.min(1, elapsed / 5);
    const overshoot = elapsed >= 5 && elapsed <= 10 ? Math.sin((elapsed - 5) * 1.1) * 5 : 0;
    const reachPx = Math.round(14 + (FAKE_DOCTOR_TRAP_RULES.maxReachPx - 14) * t + overshoot);
    const timerFrames = trap.timerFrames - 1;
    let next: FakeDoctorTrapState = timerFrames <= 0
      ? { ...trap, state: 'retracting', timerFrames: FAKE_DOCTOR_TRAP_RULES.retractFrames, reachPx }
      : { ...trap, timerFrames, reachPx };

    let hitPlayerNow = false;
    let damageSourceX: number | null = null;
    if (!next.hitPlayer) {
      const gloveRect = getFakeDoctorGloveRect(next);
      // 同时覆盖弹簧连杆前端，防止玩家贴身站在立牌正中心漏判
      const sweepLeft = Math.min(next.anchorX, next.anchorX + next.dir * next.reachPx) - 10;
      const sweepRight = Math.max(next.anchorX, next.anchorX + next.dir * next.reachPx) + 10;
      const sweepRect: Rect = {
        x: sweepLeft,
        y: next.anchorY - FAKE_DOCTOR_TRAP_RULES.gloveHeightPx / 2,
        width: sweepRight - sweepLeft,
        height: FAKE_DOCTOR_TRAP_RULES.gloveHeightPx,
      };
      if ((gloveRect && overlaps(playerRect, gloveRect)) || overlaps(playerRect, sweepRect)) {
        next = { ...next, hitPlayer: true };
        hitPlayerNow = true;
        damageSourceX = next.anchorX - next.dir * 8;
      }
    }
    return { trap: next, justPunched: false, hitPlayerNow, damageSourceX };
  }

  // retracting
  const timerFrames = trap.timerFrames - 1;
  if (timerFrames <= 0) {
    return {
      trap: { ...trap, state: 'spent', timerFrames: 0, reachPx: 10 },
      justPunched: false,
      hitPlayerNow: false,
      damageSourceX: null,
    };
  }
  const ratio = timerFrames / FAKE_DOCTOR_TRAP_RULES.retractFrames;
  const reachPx = Math.round(10 + (FAKE_DOCTOR_TRAP_RULES.maxReachPx - 10) * ratio);
  return {
    trap: { ...trap, timerFrames, reachPx },
    justPunched: false,
    hitPlayerNow: false,
    damageSourceX: null,
  };
}

export type DropFloorDef = { id: string; x: number; y: number; width: number; height: number };
export type DropFloorState = DropFloorDef & {
  baseY: number;
  state: 'intact' | 'shaking' | 'falling' | 'gone';
  timerFrames: number;
  vy: number;
  scarShown: boolean;
};

export type KillerPropStyle = 'safe_sign' | 'lamp_bot';
export type KillerPropDef = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style: KillerPropStyle;
};
export type KillerPropState = KillerPropDef & {
  state: 'innocent' | 'revealed';
  revealFrames: number;
};

export type PopupSpikeDef = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  triggerPadX?: number;
  triggerPadTop?: number;
};
export type PopupSpikeState = PopupSpikeDef & {
  state: 'hidden' | 'arming' | 'extended';
  timerFrames: number;
  extendRatio: number;
};

export type FlyingSpikeDir = 'left' | 'right' | 'up';
export type FlyingSpikeDef = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dir: FlyingSpikeDir;
  speed?: number;
  triggerRect: Rect;
};
export type FlyingSpikeState = Omit<FlyingSpikeDef, 'speed'> & {
  speed: number;
  baseX: number;
  baseY: number;
  state: 'idle' | 'flying' | 'gone';
};

export type PrankSpawns = {
  dropFloors: readonly DropFloorDef[];
  killerProps: readonly KillerPropDef[];
  popupSpikes: readonly PopupSpikeDef[];
  flyingSpikes: readonly FlyingSpikeDef[];
};

export type PrankWorldState = {
  dropFloors: readonly DropFloorState[];
  killerProps: readonly KillerPropState[];
  popupSpikes: readonly PopupSpikeState[];
  flyingSpikes: readonly FlyingSpikeState[];
};

export type PrankStepEvents = Readonly<{
  droppedFloorIds: readonly string[];
  revealedPropIds: readonly string[];
  armedPopupIds: readonly string[];
  extendedPopupIds: readonly string[];
  launchedFlyingIds: readonly string[];
  damageSourceX: number | null;
}>;

export function createPrankWorldState(spawns: PrankSpawns): PrankWorldState {
  return {
    dropFloors: spawns.dropFloors.map((def): DropFloorState => ({
      ...def,
      baseY: def.y,
      state: 'intact',
      timerFrames: 0,
      vy: 0,
      scarShown: false,
    })),
    killerProps: spawns.killerProps.map((def): KillerPropState => ({
      ...def,
      state: 'innocent',
      revealFrames: 0,
    })),
    popupSpikes: spawns.popupSpikes.map((def): PopupSpikeState => ({
      ...def,
      state: 'hidden',
      timerFrames: 0,
      extendRatio: 0,
    })),
    flyingSpikes: spawns.flyingSpikes.map((def): FlyingSpikeState => ({
      ...def,
      speed: def.speed ?? PRANK_RULES.defaultFlyingSpikeSpeed,
      baseX: def.x,
      baseY: def.y,
      state: 'idle',
      triggerRect: { ...def.triggerRect },
    })),
  };
}

export function triggerDropFloor(
  state: PrankWorldState,
  id: string,
): { state: PrankWorldState; justTriggered: boolean } {
  let justTriggered = false;
  const dropFloors = state.dropFloors.map((floor): DropFloorState => {
    if (floor.id !== id || floor.state !== 'intact') return floor;
    justTriggered = true;
    return {
      ...floor,
      state: 'shaking',
      timerFrames: PRANK_RULES.dropFloorShakeFrames,
      scarShown: true,
    };
  });
  if (!justTriggered) return { state, justTriggered: false };
  return { state: { ...state, dropFloors }, justTriggered: true };
}

export function stepPrankWorld(
  state: PrankWorldState,
  playerRect: Rect,
  dtSec: number,
  worldWidth: number,
  worldHeight: number,
): { state: PrankWorldState; events: PrankStepEvents } {
  const droppedFloorIds: string[] = [];
  const revealedPropIds: string[] = [];
  const armedPopupIds: string[] = [];
  const extendedPopupIds: string[] = [];
  const launchedFlyingIds: string[] = [];
  let damageSourceX: number | null = null;

  const dropFloors = state.dropFloors.map((floor): DropFloorState => {
    if (floor.state === 'shaking') {
      const timerFrames = floor.timerFrames - 1;
      if (timerFrames <= 0) {
        droppedFloorIds.push(floor.id);
        return { ...floor, state: 'falling', timerFrames, vy: 90 };
      }
      return { ...floor, timerFrames };
    }
    if (floor.state === 'falling') {
      const vy = Math.min(
        PRANK_RULES.dropFloorMaxVy,
        floor.vy + PRANK_RULES.dropFloorGravity * dtSec,
      );
      const y = floor.y + vy * dtSec;
      return { ...floor, y, vy, state: y > worldHeight + 32 ? 'gone' : 'falling' };
    }
    return floor;
  });

  const killerProps = state.killerProps.map((prop): KillerPropState => {
    let next = prop;
    if (next.revealFrames > 0) {
      next = { ...next, revealFrames: next.revealFrames - 1 };
    }
    const hitRect: Rect = {
      x: prop.x + 2,
      y: prop.y + 2,
      width: Math.max(4, prop.width - 4),
      height: Math.max(4, prop.height - 4),
    };
    if (overlaps(playerRect, hitRect)) {
      if (next.state === 'innocent') {
        next = {
          ...next,
          state: 'revealed',
          revealFrames: PRANK_RULES.killerPropRevealFrames,
        };
        revealedPropIds.push(prop.id);
      }
      if (damageSourceX === null) damageSourceX = prop.x + prop.width / 2;
    }
    return next;
  });

  const popupSpikes = state.popupSpikes.map((spike): PopupSpikeState => {
    if (spike.state === 'hidden') {
      const padX = spike.triggerPadX ?? 14;
      const padTop = spike.triggerPadTop ?? 28;
      const triggerRect: Rect = {
        x: spike.x - padX,
        y: spike.y - padTop,
        width: spike.width + padX * 2,
        height: spike.height + padTop,
      };
      if (!overlaps(playerRect, triggerRect)) return spike;
      armedPopupIds.push(spike.id);
      return {
        ...spike,
        state: 'arming',
        timerFrames: PRANK_RULES.popupSpikeArmFrames,
        extendRatio: 0.25,
      };
    }
    if (spike.state === 'arming') {
      const timerFrames = spike.timerFrames - 1;
      if (timerFrames <= 0) {
        extendedPopupIds.push(spike.id);
        return { ...spike, state: 'extended', timerFrames, extendRatio: 1 };
      }
      return { ...spike, timerFrames };
    }
    const hitRect: Rect = {
      x: spike.x + 2,
      y: spike.y + 3,
      width: Math.max(4, spike.width - 4),
      height: Math.max(4, spike.height - 3),
    };
    if (overlaps(playerRect, hitRect) && damageSourceX === null) {
      damageSourceX = spike.x + spike.width / 2;
    }
    return spike;
  });

  const flyingSpikes = state.flyingSpikes.map((spike): FlyingSpikeState => {
    if (spike.state === 'idle') {
      if (!overlaps(playerRect, spike.triggerRect)) return spike;
      launchedFlyingIds.push(spike.id);
      return { ...spike, state: 'flying' };
    }
    if (spike.state === 'flying') {
      let nextX = spike.x;
      let nextY = spike.y;
      if (spike.dir === 'left') nextX -= spike.speed * dtSec;
      else if (spike.dir === 'right') nextX += spike.speed * dtSec;
      else nextY -= spike.speed * dtSec;
      if (nextX < -32 || nextX > worldWidth + 32 || nextY < -32 || nextY > worldHeight + 32) {
        return { ...spike, x: nextX, y: nextY, state: 'gone' };
      }
      const hitRect: Rect = {
        x: nextX + 2,
        y: nextY + 2,
        width: Math.max(4, spike.width - 4),
        height: Math.max(4, spike.height - 4),
      };
      if (overlaps(playerRect, hitRect) && damageSourceX === null) {
        damageSourceX = nextX + spike.width / 2;
      }
      return { ...spike, x: nextX, y: nextY };
    }
    return spike;
  });

  return {
    state: { dropFloors, killerProps, popupSpikes, flyingSpikes },
    events: {
      droppedFloorIds,
      revealedPropIds,
      armedPopupIds,
      extendedPopupIds,
      launchedFlyingIds,
      damageSourceX,
    },
  };
}
